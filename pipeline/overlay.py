"""Phần chung cho video giọng thật (quay thật, ghi âm, tin tức): nhóm phụ đề 2–4 chữ, giới hạn chữ nhấn/sticker mỗi phút,
đặt chữ nhấn/sticker tránh mặt + tránh phụ đề + vùng an toàn, gọi Claude Code viết file JSON, sửa chính tả theo bảng."""
from __future__ import annotations

import json
import re
import shutil
import subprocess
from pathlib import Path

from .config import ROOT

STICKER_NAMES = ["fire", "star", "heart", "check", "cross", "bulb", "money", "up", "down", "warning", "thumb", "clock",
                 "rocket", "question", "exclaim", "laugh", "sparkle", "target", "book", "phone", "brain", "water", "sun",
                 "house", "tree", "mountain", "wave", "rain", "wind", "snowflake", "lightning", "car", "plane", "leaf", "flower", "thermo", "umbrella", "gold", "stock", "coins", "bank", "fuel", "police", "gavel", "document", "license", "steering", "chart", "percent", "calendar", "school", "hospital", "factory", "globe", "megaphone"]


def group_words(words: list[dict], min_w: int = 2, max_w: int = 4, max_chars: int = 20, gap: float = 0.35) -> list[list[dict]]:
    """Nhóm 2–4 chữ: ngắt khi đủ chữ, quá dài, gặp dấu câu cuối, hoặc nghỉ > gap giây."""
    out, cur = [], []
    for i, w in enumerate(words):
        if cur:
            n_chars = len(" ".join(x["w"] for x in cur + [w]))
            pause = w["start"] - cur[-1]["end"]
            if len(cur) >= max_w or n_chars > max_chars or pause > gap or (len(cur) >= min_w and re.search(r"[.,!?;:…]$", cur[-1]["w"])):
                out.append(cur)
                cur = []
        cur.append(w)
    if cur:
        if out and len(cur) < min_w and len(out[-1]) + len(cur) <= max_w + 1 and cur[0]["start"] - out[-1][-1]["end"] < gap:
            out[-1] += cur
        else:
            out.append(cur)
    # chữ cuối câu lẻ loi đầu nhóm ("nhanh. Mẹo thứ hai") → trả về nhóm trước
    for k in range(1, len(out)):
        g = out[k]
        if len(g) > 1 and re.search(r"[.!?…]$", g[0]["w"]) and len(out[k - 1]) <= max_w:
            out[k - 1].append(g.pop(0))
    return [g for g in out if g]


def groups_to_frames(groups: list[list[dict]], fps: int, offset: float) -> list[dict]:
    f = lambda t: int(round((t + offset) * fps))  # noqa: E731
    res = []
    for k, g in enumerate(groups):
        end = g[-1]["end"] + 0.25
        if k + 1 < len(groups):
            nxt = groups[k + 1][0]["start"]
            end = nxt if nxt - g[-1]["end"] < 0.6 else min(end, nxt)  # khe ngắn: giữ phụ đề, không nháy trống
        res.append({"start": f(g[0]["start"]), "end": max(f(end), f(g[0]["start"]) + 4),
                    "words": [{"w": w["w"], "start": f(w["start"]), "end": f(w["end"])} for w in g]})
    return res


def limit_per_minute(items: list[dict], per_min: float, key: str = "t", min_gap: float = 4.0) -> tuple[list[dict], int]:
    """Giữ tối đa per_min mục trong mọi cửa sổ 60 s và cách nhau ≥ min_gap giây. Trả (giữ, số bỏ)."""
    kept: list[dict] = []
    for it in sorted(items, key=lambda x: x[key]):
        t = it[key]
        if kept and t - kept[-1][key] < min_gap:
            continue
        if sum(1 for k in kept if t - k[key] < 60) >= per_min:
            continue
        kept.append(it)
    return kept, len(items) - len(kept)


def _overlap(a, b) -> bool:
    return not (a[2] <= b[0] or b[2] <= a[0] or a[3] <= b[1] or b[3] <= a[1])


class Placer:
    """Chọn chỗ cho chữ nhấn/sticker: trong vùng an toàn, không đè mặt (nới 8%), không đè dải phụ đề, không đè mục đang hiện."""

    def __init__(self, W: int, H: int, safe: dict, face: dict | None, sub_band: tuple[float, float], zoom: float = 1.0):
        self.W, self.H = W, H
        self.x0, self.x1 = safe["left"] * W, (1 - safe["right"]) * W
        self.y0, self.y1 = safe["top"] * H, (1 - safe["bottom"]) * H
        self.block = []
        if face:
            # nới 8% + phần phóng to khi máy zoom (zoom quanh tâm mặt làm mặt to ra)
            # phía trên chừa thêm tóc (dò màu da không tính tóc)
            k = 0.08 + (zoom - 1) * 0.5
            mx, my = face["w"] * W * k, face["h"] * H * k
            hair = face["h"] * H * 0.2
            self.block.append((face["x"] * W - mx, face["y"] * H - my - hair, (face["x"] + face["w"]) * W + mx, (face["y"] + face["h"]) * H + my))
        self.block.append((0, sub_band[0], W, sub_band[1]))
        self.live: list[tuple[int, int, tuple]] = []  # (start, end, rect)
        self.turn = 0

    def place(self, w0: float, h0: float, start: int, end: int, scales=(1.0, 0.8, 0.62, 0.5)) -> tuple[float, float, float] | None:
        """Trả (x, y, tỉ lệ). Hết chỗ ở cỡ chuẩn (mặt quay sát) thì thu nhỏ dần."""
        for sc in scales:
            w, h = w0 * sc, h0 * sc
            xs = [self.x0 + w / 2 + 10, (self.x0 + self.x1) / 2, self.x1 - w / 2 - 10]
            ys = [self.y0 + h / 2 + 8, self.H * 0.24, self.H * 0.40, self.H * 0.52, self.H * 0.60]
            slots = [(x, y) for y in ys for x in xs]
            n = len(slots)
            for k in range(n):
                x, y = slots[(self.turn + k * 7) % n]
                r = (x - w / 2, y - h / 2, x + w / 2, y + h / 2)
                if r[0] < self.x0 - 1 or r[2] > self.x1 + 1 or r[1] < self.y0 or r[3] > self.y1:
                    continue
                if any(_overlap(r, b) for b in self.block):
                    continue
                if any(_overlap(r, lr) for s, e, lr in self.live if not (end <= s or e <= start)):
                    continue
                self.live.append((start, end, r))
                self.turn += 1
                return x, y, sc
        return None


def claude_json(prompt: str, path: Path, step: str, timeout: int = 900, tools: tuple[str, ...] = ("Read", "Write", "Edit")) -> dict | None:
    """Chạy Claude Code (claude -p, chỉ các công cụ cho phép) để viết file JSON. Trả None nếu không có Claude.
    Gọi GỌN (tiết kiệm token, `lean_args`): hướng dẫn hệ thống ngắn thay mặc định của Claude Code, chỉ khai báo đúng công cụ
    cần, không nạp máy chủ MCP / lệnh / skill, chạy ở thư mục tạm (không kèm CLAUDE.md dài) + --add-dir thư mục dự án;
    mô hình theo từng việc (config claude.models)."""
    exe = shutil.which("claude")
    if not exe:
        return None
    print(f"• Claude: {step}...", flush=True)
    from .claude_acct import run as claude_run

    import os

    os.environ["WOCA_STEP"] = step  # sổ mức dùng Claude ghi theo bước
    extra, cwd = lean_args(step, tools)
    r = claude_run(prompt, tools, timeout, extra=extra, cwd=cwd)
    if r.returncode != 0 and path.exists():  # vd hết lượt Claude ngay SAU khi đã ghi xong file → vẫn dùng nếu JSON hợp lệ
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            print(f"! Claude báo lỗi ở bước “{step}” nhưng đã ghi xong {path.name} — dùng file này.", flush=True)
            return data
        except (json.JSONDecodeError, OSError):
            pass
    if r.returncode != 0 or not path.exists():
        raise SystemExit(f"Lỗi ở bước “{step}”: Claude không tạo được {path}.\n{(r.stdout or '')[-600:]}\n{(r.stderr or '')[-600:]}")
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        raise SystemExit(f"Lỗi ở bước “{step}”: {path} không phải JSON hợp lệ ({e}).")


# hướng dẫn hệ thống NGẮN thay cho hướng dẫn mặc định (rất dài) của Claude Code — lời nhắc từng bước đã đủ luật
LEAN_SYSTEM = (
    "Bạn là trợ lý soạn nội dung cho WocaNews (công cụ cá nhân làm video tin tức dọc 9:16). Làm đúng yêu cầu trong tin nhắn: "
    "dùng các công cụ được phép để đọc file, tìm/đọc web (nếu có), rồi GHI đúng file JSON được yêu cầu bằng công cụ Write. "
    "Không chạy lệnh shell, không sửa file nào khác. Trả lời cuối thật ngắn (một dòng)."
)
# việc → khóa mô hình trong config claude.models
STEP_KINDS = (("tìm nguồn", "research"), ("viết bản", "localize"), ("câu kết", "ending"), ("hoạt cảnh", "hoatcanh"))


def step_kind(step: str) -> str:
    s = (step or "").lower()
    return next((k for key, k in STEP_KINDS if key in s), "other")


def lean_args(step: str, tools: tuple[str, ...]) -> tuple[list[str], str | None]:
    """Cờ dòng lệnh gọi Claude gọn cho một bước soạn nội dung. Tắt: config claude.lean: false (gọi như cũ)."""
    import tempfile

    from .config import ROOT, load_config

    C = load_config().raw.get("claude") or {}
    model = (C.get("models") or {}).get(step_kind(step)) or (C.get("models") or {}).get("other")
    extra = ["--model", model] if model else []
    if not C.get("lean", True):
        return extra, None
    extra += ["--tools", ",".join(tools), "--strict-mcp-config", "--disable-slash-commands", "--system-prompt", LEAN_SYSTEM,
              "--add-dir", str(ROOT)]
    return extra, tempfile.gettempdir()


def spell_fix(words: list[dict], mapping: dict) -> list[str]:
    """Sửa chính tả theo bảng cố định trong config (khớp nguyên từ, không phân biệt hoa thường, giữ dấu câu)."""
    low = {k.lower(): v for k, v in (mapping or {}).items()}
    done = []
    for w in words:
        m = re.match(r"^(\W*)(.*?)(\W*)$", w["w"])
        core = m.group(2) if m else w["w"]
        if core.lower() in low and core != low[core.lower()]:
            w["w"] = (m.group(1) if m else "") + low[core.lower()] + (m.group(3) if m else "")
            done.append(f"{core} → {low[core.lower()]}")
    return done


def pick_track(cfg, moods: list[str], seed: str) -> Path | None:
    """Chọn một bài FreePD (CC0) theo thư mục tâm trạng, cố định theo tên dự án."""
    import hashlib

    mdir = cfg.path("music_dir")
    try:  # nhạc ★ trong Thư Viện Âm Thanh được ưu tiên (mọi thể loại)
        from .amthanh import fav_music

        fav = sorted(fav_music(cfg))
    except Exception:  # noqa: BLE001
        fav = []
    pool = fav or sorted(f for m in moods for f in (mdir / m).glob("*.mp3"))
    if not pool:
        return None
    return pool[int(hashlib.sha1(seed.encode("utf-8")).hexdigest(), 16) % len(pool)]


def duck_music(cfg, voice, music: Path, work: Path, duck_db: float, pause_db: float, sr: int):
    """Nhạc nền chạy dưới giọng: có giọng → thấp (target + duck_db), nghỉ → nâng lên pause_db. Trả (mảng nhạc, nhạc thấp hơn giọng bao nhiêu dB)."""
    import numpy as np

    from . import media

    total = len(voice) / sr
    raw = work / "music_raw.wav"
    media.run(["ffmpeg", "-v", "error", "-y", "-stream_loop", "-1", "-i", str(music), "-t", f"{total:.3f}", "-ac", "1", "-ar", str(sr),
               "-af", f"afade=t=in:d=0.6,afade=t=out:st={max(0, total - 2):.3f}:d=2", str(raw)])
    norm = work / "music.wav"
    media.loudnorm_2pass(raw, norm, cfg.audio["target_lufs"] + duck_db, -6)
    mm = media.load_wav(norm, sr)[: len(voice)]
    mm = np.concatenate([mm, np.zeros(max(0, len(voice) - len(mm)), np.float32)])
    hop = int(sr * 0.01)
    frames = len(voice) // hop
    act = np.array([np.sqrt(np.mean(voice[k * hop : (k + 1) * hop] ** 2)) for k in range(frames)])
    active = 20 * np.log10(act + 1e-9) > -45
    boost = pause_db - duck_db
    g, cur = np.zeros(frames), boost
    for k in range(frames):
        tgt = 0.0 if active[k] else boost
        cur += (tgt - cur) * (0.15 if tgt < cur else 0.03)
        g[k] = cur
    gain = np.repeat(10 ** (g / 20), hop)
    gain = np.concatenate([gain, np.full(len(mm) - len(gain), gain[-1] if len(gain) else 1.0)])[: len(mm)]
    mm = mm * gain
    idx = np.repeat(active, hop)[: len(mm)]
    under = None
    if idx.any():
        v_db = 20 * np.log10(np.sqrt(np.mean(voice[: len(idx)][idx] ** 2)) + 1e-9)
        m_db = 20 * np.log10(np.sqrt(np.mean(mm[: len(idx)][idx] ** 2)) + 1e-9)
        under = round(float(v_db - m_db), 1)
    return mm.astype(np.float32), under


def words_listing(words: list[dict]) -> str:
    return " ".join(f"[{i}|{w['start']:.1f}]{w['w']}" for i, w in enumerate(words))


def write_seo(out: Path, ed: dict, extra: str = "", skill: str = "quay-that", lang: str = "vi") -> None:
    tags = ed.get("hashtags") or []
    (out / "seo.txt").write_text(
        f"HOOK (3 giây đầu):\n{ed.get('hook', '')}\n\nTIÊU ĐỀ:\n{ed.get('title', '')}\n\nMÔ TẢ:\n{ed.get('description', '')}\n\n"
        f"HASHTAG:\n{' '.join(tags)}\n{extra}", encoding="utf-8")
    from .seojson import write as write_seojson

    write_seojson(out, skill=skill, lang=lang, hook=ed.get("hook", ""), title=ed.get("title", ""), description=ed.get("description", ""),
                  hashtags=tags, thumb_title=ed.get("thumb_title", ""), caption=ed.get("caption", ""))


EDIT_FONTS = ["be-vietnam-pro/BeVietnamPro-Regular.ttf", "be-vietnam-pro/BeVietnamPro-Medium.ttf", "be-vietnam-pro/BeVietnamPro-SemiBold.ttf",
              "be-vietnam-pro/BeVietnamPro-Bold.ttf", "be-vietnam-pro/BeVietnamPro-Black.ttf", "montserrat/Montserrat-Bold.ttf",
              "montserrat/Montserrat-Black.ttf", "baloo2/Baloo2.ttf", "noto-sans-arabic/NotoSansArabic.ttf",
              "playfair-display/PlayfairDisplay.ttf", "playfair-display/PlayfairDisplay-Italic.ttf"]


def attach_editor(cfg, props: dict, work: Path, pub: Path) -> dict:
    """Tab "Tinh Chỉnh": nhúng lớp chỉnh tay (work/overrides.json) vào props + chép font (OFL) để render dùng được."""
    import json as _json

    ov_path = work / "overrides.json"
    ov = _json.loads(ov_path.read_text(encoding="utf-8")) if ov_path.exists() else None
    props["overrides"] = ov
    props["fontBase"] = "edfonts/"
    if ov or props.get("beats"):
        src = cfg.path("fonts_dir")
        for rel in EDIT_FONTS:
            dst = pub / "edfonts" / rel
            if (src / rel).exists() and not dst.exists():
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(src / rel, dst)
    return props


# ---------------------------------------------------------------- kho hình dùng chung (Thư Viện Hình)
def sticker_names(cfg, extra: set[str] | None = None) -> list[str]:
    """Hình dán hợp lệ: 23 hình dán gốc + hình đã GIỮ trong Thư Viện Hình (id h_<tên>) + hình MỚI vẽ trong video này."""
    from . import hinh

    return STICKER_NAMES + sorted(hinh.names(cfg) | (extra or set()))


NEW_ART_RULE = (' Không có hình nào hợp mà vật được nhắc rất cụ thể (vd xe đạp, cái ô, máy bay)? VẼ HÌNH MỚI: dùng name "h_<tên_tiếng_anh>" '
                'và khai báo ở GỐC file JSON mục "new_art": {"h_<tên>": {"vi": "tên tiếng Việt", "art": [3–9 hình cơ bản trong khung 200x200: '
                '{"t":"ellipse","cx":..,"cy":..,"rx":..,"ry":..,"fill":"#hex"} | {"t":"rect","x":..,"y":..,"w":..,"h":..,"r":..,"fill":"#hex"} | '
                '{"t":"poly","p":[[x,y],...],"fill":"#hex"}]}} — tối đa 5 hình mới mỗi video (cứ vẽ khi lời nói nhắc vật cụ thể chưa có hình), dễ nhận ra, KHÔNG chữ, KHÔNG logo, KHÔNG người thật. '
                'Hình mới được lưu vào Thư Viện Hình để video sau dùng lại.')


def register_new_art(cfg, data: dict | None, project: str, skill: str) -> set[str]:
    """Lưu các hình Claude vẽ MỚI (mục new_art) vào Thư Viện Hình (chờ duyệt) — dùng được ngay trong video này. Trả tập id."""
    from . import hinh

    out: set[str] = set()
    for k, v in list(((data or {}).get("new_art") or {}).items())[:5]:
        if not isinstance(v, dict):
            continue
        iid = hinh.add_art(cfg, str(k), v.get("art"), str(v.get("vi") or ""), project, skill)
        if iid:
            out.add(iid)
    if out:
        print(f"• Thư Viện Hình: {len(out)} hình mới từ video này ({', '.join(sorted(out))}) — chờ duyệt", flush=True)
    return out


def sticker_prompt(cfg) -> str:
    """Danh sách tên hình dán đưa vào lời nhắc Claude (kèm nghĩa tiếng Việt cho hình trong kho)."""
    from . import hinh

    extra = hinh.prompt_list(cfg)
    base = ", ".join(STICKER_NAMES)
    return base + (f"; hoặc hình trong Thư Viện Hình (CHỈ khi lời nói nhắc đúng vật đó): {extra}" if extra else "") + "." + NEW_ART_RULE


def attach_library(cfg, props: dict, cover: dict | None = None, extra: set[str] | None = None) -> dict:
    """Nhúng hình trong kho mà video dùng tới (hình dán, thẻ, đồ họa icons, ảnh bìa) vào props.library + cover.library."""
    import json as _json
    import re as _re

    from . import hinh

    used = _re.findall(r'"(h_[a-z0-9_]+)"', _json.dumps(props, ensure_ascii=False))
    lib = hinh.props_for(cfg, used, extra) or None
    props["library"] = lib
    if cover is not None:
        cover["library"] = lib
    return lib or {}


# ---------------------------------------------------------------- khoảng dừng cuối video
def end_hold(cfg) -> float:
    """Số giây dừng cuối video (config end_hold, giới hạn 0–8 s) — người xem kịp đọc câu chốt."""
    try:
        return max(0.0, min(8.0, float(cfg.raw.get("end_hold", 4))))
    except (TypeError, ValueError):
        return 4.0


def hold_last_group(gframes: list[dict], nframes: int) -> None:
    """Giữ nhóm phụ đề cuối (câu chốt) trên màn tới hết video."""
    if gframes:
        gframes[-1]["end"] = max(gframes[-1]["end"], nframes)


def hold_last_beat(beats: list[dict], nframes: int, fps: int, within: float = 6.0) -> None:
    """Câu chốt cuối video thường là màn đồ họa (cta "Bình luận", câu hỏi…): giữ màn đó tới hết khoảng dừng cuối
    thay vì quay về hình thường. Chỉ áp cho đồ họa kết thúc trong `within` giây cuối (là câu chốt thật)."""
    if not beats:
        return
    last = max(beats, key=lambda b: b.get("end", 0))
    if last.get("tpl") == "cta" or last.get("end", 0) >= nframes - int(within * fps):
        last["end"] = nframes


# ---------------------------------------------------------------- bảng màu đồ họa theo video (tránh mọi video giống nhau)
BRAND_PALETTES = [
    {"bg": "#F3EEE6", "ink": "#1D1A17", "accent": "#B5462E", "hi": "#FFD23F", "muted": "#8C857B", "card": "#FFFFFF", "dark": "#1B1B1D"},  # kem + đỏ gạch
    {"bg": "#E8F4EF", "ink": "#12302A", "accent": "#1E8C74", "hi": "#FFC93C", "muted": "#7A9A90", "card": "#FFFFFF", "dark": "#0F2421"},  # bạc hà
    {"bg": "#EAF1FA", "ink": "#14223A", "accent": "#2F6FD6", "hi": "#FFD23F", "muted": "#8393AA", "card": "#FFFFFF", "dark": "#101A2C"},  # trời xanh
    {"bg": "#F1ECF8", "ink": "#24183A", "accent": "#7A4FD6", "hi": "#FFC2E0", "muted": "#9488A8", "card": "#FFFFFF", "dark": "#1C1430"},  # tím oải hương
    {"bg": "#FBF0E2", "ink": "#2A1B0E", "accent": "#E07A1F", "hi": "#2FB3A0", "muted": "#A08A72", "card": "#FFFFFF", "dark": "#22160B"},  # cát cam
    {"bg": "#F8E9EC", "ink": "#2E1218", "accent": "#C23A5A", "hi": "#FFD23F", "muted": "#A68890", "card": "#FFFFFF", "dark": "#240E13"},  # hồng đậm
    {"bg": "#22252B", "ink": "#F4F1EA", "accent": "#FFB23F", "hi": "#FF5A36", "muted": "#8F949C", "card": "#2E3239", "dark": "#121418"},  # tối + vàng
]


def pick_brand(MG: dict, seed: str) -> dict:
    """Bảng màu màn đồ họa cho video này: cố định theo tên dự án, khác nhau giữa các video (config motion.vary_brand: false để tắt)."""
    if MG.get("vary_brand", True) is False:
        return MG.get("brand")
    import hashlib

    return BRAND_PALETTES[int(hashlib.sha1(seed.encode("utf-8")).hexdigest()[:6], 16) % len(BRAND_PALETTES)]

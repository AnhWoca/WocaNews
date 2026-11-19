"""Chia phụ đề thành cue (tối đa 2 dòng) và xuất .srt."""
from __future__ import annotations

PUNCT_END = (".", "!", "?", "…", ",", ";", ":")


def make_cues(words: list[dict], max_chars: int, fps: int) -> list[dict]:
    """words: [{w, start, end}] tính bằng giây. Trả cue với mốc KHUNG HÌNH cho Remotion."""
    cues: list[dict] = []
    cur: list[dict] = []

    def length(ws):
        return len(" ".join(w["w"] for w in ws))

    def flush():
        if not cur:
            return
        rows = _balanced_rows(cur, max_chars)
        cues.append(
            {
                "start": int(round(cur[0]["start"] * fps)),
                "end": int(round(cur[-1]["end"] * fps)),
                "lines": [" ".join(w["w"] for w in r) for r in rows],
                "words": [{"w": w["w"], "start": int(round(w["start"] * fps)), "end": int(round(w["end"] * fps))} for w in cur],
                "t0": cur[0]["start"],
                "t1": cur[-1]["end"],
            }
        )
        cur.clear()

    for w in words:
        if cur and length(cur + [w]) > max_chars * 2:
            flush()
        cur.append(w)
        # ngắt ở dấu câu khi cue đã đủ dài một dòng
        if w["w"].endswith(PUNCT_END) and length(cur) >= max_chars * 0.8:
            flush()
    flush()
    # nối liền cue trong cùng câu để chữ không nháy tắt
    for a, b in zip(cues, cues[1:]):
        if 0 < b["start"] - a["end"] <= 3:
            a["end"] = b["start"]
    return cues


def _balanced_rows(ws: list[dict], max_chars: int) -> list[list[dict]]:
    """Một dòng nếu vừa; không thì chia 2 dòng dài gần bằng nhau (tránh chữ lẻ loi ở dòng dưới)."""
    text_len = lambda xs: len(" ".join(w["w"] for w in xs))  # noqa: E731
    if text_len(ws) <= max_chars or len(ws) < 2:
        return [ws]
    best = min(range(1, len(ws)), key=lambda k: max(text_len(ws[:k]), text_len(ws[k:])))
    return [ws[:best], ws[best:]]


def _ts(t: float) -> str:
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


def to_srt(all_cues: list[dict]) -> str:
    out = []
    for i, c in enumerate(all_cues, 1):
        out.append(f"{i}\n{_ts(c['t0'])} --> {_ts(c['t1'])}\n" + "\n".join(c["lines"]) + "\n")
    return "\n".join(out)

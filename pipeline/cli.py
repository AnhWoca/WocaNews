"""anhwoca — dòng lệnh của WocaNews (chỉ làm video TIN TỨC – SỰ KIỆN dọc 9:16)."""
from __future__ import annotations

import argparse
import sys


def main(argv: list[str] | None = None) -> None:
    for s in (sys.stdout, sys.stderr):
        try:
            s.reconfigure(encoding="utf-8")
        except Exception:
            pass
    ap = argparse.ArgumentParser(prog="anhwoca", description="WocaNews — video tin tức")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("tintuc", help="video tin tức – sự kiện (CẦN MẠNG để tìm + đối chiếu nguồn)")
    ns = p.add_subparsers(dest="ncmd", required=True)
    q = ns.add_parser("research", help="Claude tìm 2–3 nguồn, lập claims.md, viết kịch bản (DỪNG để duyệt)")
    q.add_argument("--name", required=True)
    q.add_argument("--link", action="append", default=[], help="link bài báo (lặp lại được)")
    q.add_argument("--brief", default="", help="mô tả ngắn 1–3 câu khi không có link")
    q.add_argument("--video", default=None, help="video tham khảo (file): chép lời + đọc chữ trên khung hình → tìm nguồn chính thức → làm lại theo phong cách mình")
    q.add_argument("--duration", type=int, default=60, choices=[0, 30, 60, 120, 180, 300, 480, 600])
    q.add_argument("--lang", default="vi", choices=["vi", "en"])
    q.add_argument("--article", default="", help="NỘI DUNG bài báo (dán chữ) — Claude tìm thêm nguồn chính thức để đối chiếu, bổ sung")
    q.add_argument("--article-file", default=None, help="như --article nhưng đọc từ file .txt (UTF-8)")
    q.add_argument("--ending", default="", help="câu kết mong muốn (Claude viết lại cho hay, giữ ý)")
    q.add_argument("--context", default="", help="mô tả ngữ cảnh video để Claude đề xuất câu kết (dùng khi không có --ending)")
    q.add_argument("--image", action="append", default=[], help="ảnh đính kèm (lặp được): ảnh 1 = hook/thumbnail, các ảnh sau = ảnh phụ trong tin")
    q.add_argument("--image-credit", default="", help="dòng nguồn cho ảnh đính kèm, vd 'Cục CSGT'")
    q.add_argument("--image-rights", default="", help="căn cứ quyền dùng ảnh đính kèm: cua-toi | giay-phep-mo | duoc-phep | da-mua | chinh-phu-my | phat-tay | chua-ro")
    q.add_argument("--ref-photo", action="append", default=[], help="ảnh trong tin (tab Nguồn Tin) làm MẪU: Claude xem rồi vẽ lại cảnh bằng code — ảnh gốc không vào video")
    q.add_argument("--tone", default="trung-lap", choices=["trung-lap", "hai-nhe", "sieu-hai"])
    q.add_argument("--voice", action="append", default=[], metavar="LANG=GIỌNG",
                   help="giọng đọc theo ngôn ngữ, vd --voice vi=\"Mai Anh\" --voice en=af_heart (mặc định: giọng nam chính trong config)")
    q.add_argument("--style", default="cutout", choices=["cutout", "kawaii", "mascot"])
    q.add_argument("--force", action="store_true", help="tìm nguồn + viết lại")
    q.add_argument("--format", default="hoat-hinh", choices=["hoat-hinh", "ban-tin"],
                   help="phong cách tin: hoat-hinh = người dẫn hoạt hình (như cũ), ban-tin = bản tin ảnh (ảnh có giấy phép, thanh tên, thẻ số liệu)")
    q.add_argument("--also", action="append", default=[], choices=["vi", "en"],
                   help="thêm video ngôn ngữ khác CHUNG một tin (vd --lang vi --also en → dự án <tên> + <tên>-en)")
    q = ns.add_parser("localize", help="thêm bản ngôn ngữ khác cho tin đã có (cùng nguồn + claims, không tìm web lại)")
    q.add_argument("name")
    q.add_argument("--lang", required=True, choices=["vi", "en"])
    q.add_argument("--force", action="store_true")
    q = ns.add_parser("ending", help="Claude viết lại câu kết theo câu/ngữ cảnh bạn nhập (3 phương án, chọn rồi duyệt)")
    q.add_argument("name")
    q.add_argument("--ending", default="")
    q.add_argument("--context", default="")
    q = ns.add_parser("approve", help="duyệt claims + kịch bản")
    q.add_argument("name")
    q = ns.add_parser("build", help="đọc kịch bản + dựng video (--auto bỏ thông tin chưa kiểm chứng)")
    q.add_argument("name")
    q.add_argument("--style", choices=["cutout", "kawaii", "mascot"])
    q.add_argument("--auto", action="store_true")
    q.add_argument("--sfx", action="store_true", help="(không dùng cho tin tức)")
    q.add_argument("--props-only", action="store_true")
    q.add_argument("--format", choices=["hoat-hinh", "ban-tin"], help="đổi phong cách tin khi dựng (mặc định theo dự án)")

    p = sub.add_parser("hoatcanh", help="Thư Viện Hoạt Cảnh: tạo hoạt cảnh minh họa từ mô tả (Claude) / xem danh sách")
    p.add_argument("action", choices=["tao", "list"])
    p.add_argument("desc", nargs="?", default="")

    p = sub.add_parser("hinh", help="Thư Viện Hình: xem danh sách hình")
    p.add_argument("action", choices=["list"], nargs="?", default="list")

    p = sub.add_parser("ui", help="mở giao diện web tại http://127.0.0.1:5678")
    p.add_argument("--port", type=int, default=5678)
    p.add_argument("--no-browser", action="store_true")
    p.add_argument("--lan", action="store_true", help="mở cho máy khác trong mạng nội bộ (cần mã truy cập)")
    p.add_argument("--https", type=int, nargs="?", const=5443, default=None, metavar="CỔNG",
                   help="kèm --lan: thêm máy chủ HTTPS (mặc định cổng 5443) để cài ứng dụng trên điện thoại")
    p.add_argument("--online", action="store_true", help="cho phép truy cập từ internet qua đường hầm (chay_web_online.bat), cần mã online riêng")

    sub.add_parser("voices", help="liệt kê giọng VieNeu có sẵn")

    a = ap.parse_args(argv)
    from .config import load_config

    cfg = load_config()
    if a.cmd == "tintuc":
        import os

        from . import tintuc as tt

        if getattr(a, "name", None):
            os.environ["WOCA_PROJECT"] = a.name  # sổ mức dùng Claude theo dự án (project/<tên>/claude_usage.jsonl)

        if a.ncmd == "research":
            from pathlib import Path

            art = Path(a.article_file).read_text(encoding="utf-8") if a.article_file else a.article
            tt.research(cfg, a.name, a.link, a.brief, a.duration, a.lang, a.tone, a.style, a.force, a.format, a.also, a.video,
                        article=art, ending=a.ending, context=a.context, images=a.image, image_credit=a.image_credit, image_rights=a.image_rights,
                        ref_photos=a.ref_photo, voices=dict(v.split("=", 1) for v in a.voice if "=" in v))
        elif a.ncmd == "approve":
            tt.approve(cfg, a.name)
        elif a.ncmd == "ending":
            tt.rewrite_ending(cfg, a.name, a.ending, a.context)
        elif a.ncmd == "localize":
            tt.localize_existing(cfg, a.name, a.lang, a.force)
        else:
            tt.build(cfg, a.name, auto=a.auto, style=a.style, only_props=a.props_only, fmt=a.format)
    elif a.cmd == "hoatcanh":
        from . import hoatcanh

        if a.action == "tao":
            hoatcanh.create(cfg, a.desc)
        else:
            for it in hoatcanh.items(cfg):
                print(f"{it['status']:8} {it['id']:28} {it.get('vi', '')}")
    elif a.cmd == "hinh":
        from . import hinh

        for k, v in hinh.load(cfg).get("items", {}).items():
            print(f"{v['status']:8} {k:28} {v.get('vi') or v.get('en', '')}")
    elif a.cmd == "ui":
        from .web import serve

        serve(a.port, not a.no_browser, a.lan, a.https if a.lan else None, a.online)
    elif a.cmd == "voices":
        from .speech import tts_engine

        for label, vid in tts_engine(cfg).list_preset_voices():
            print(f"{vid:20} {label}")

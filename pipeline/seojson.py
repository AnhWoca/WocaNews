"""seo.json dùng chung MỌI skill: tiêu đề, mô tả, hashtag, hook, thumbnail + trường aiDisclosure (khai báo dùng AI).

aiDisclosure là KHUYẾN NGHỊ THẬN TRỌNG theo hướng chung của các nền tảng (nội dung tạo/chỉnh bằng AI trông/nghe như THẬT
cần gắn nhãn; hoạt hình rõ ràng không cần) — chính sách đổi thường xuyên, người đăng kiểm tra lại trước khi đăng.
"""
from __future__ import annotations

import json
from pathlib import Path

# câu khai báo ngắn để dán vào mô tả, theo ngôn ngữ video
LINE = {
    "vi": {"tts": "Video dùng giọng đọc tổng hợp (AI) và kịch bản có hỗ trợ AI; hình hoạt hình vẽ bằng code.",
           "real": "Video quay thật; AI chỉ hỗ trợ chép lời, phụ đề và biên tập.",
           "news": "Kịch bản tổng hợp từ các nguồn ghi ở cuối video, có hỗ trợ AI; giọng đọc tổng hợp (AI)."},
    "en": {"tts": "This video uses a synthetic (AI) voice and an AI-assisted script; animation is drawn with code.",
           "real": "Real footage; AI only assisted with transcription, captions and editing.",
           "news": "Script compiled from the sources listed at the end with AI assistance; synthetic (AI) voice."},
    "ar": {"tts": "يستخدم هذا الفيديو صوتًا اصطناعيًا (ذكاء اصطناعي) ونصًا بمساعدة الذكاء الاصطناعي؛ الرسوم مرسومة بالبرمجة.",
           "real": "تصوير حقيقي؛ استُخدم الذكاء الاصطناعي فقط للتفريغ والترجمة النصية والتحرير.",
           "news": "نص مُجمَّع من المصادر المذكورة في نهاية الفيديو بمساعدة الذكاء الاصطناعي؛ صوت اصطناعي."},
    "hi": {"tts": "इस वीडियो में कृत्रिम (AI) आवाज़ और AI की मदद से लिखी स्क्रिप्ट है; एनिमेशन कोड से बनाया गया है।",
           "real": "असली वीडियो; AI ने केवल ट्रांसक्रिप्शन, कैप्शन और एडिटिंग में मदद की।",
           "news": "स्क्रिप्ट वीडियो के अंत में दिए स्रोतों से AI की मदद से तैयार; कृत्रिम (AI) आवाज़।"},
}

# skill → dùng AI ở đâu + nên gắn nhãn ở đâu
PROFILE = {
    "parody": {"script": "Claude viết lại kịch bản theo nước", "voice": "giọng đọc tổng hợp (TTS offline)", "visuals": "hoạt hình 2D vẽ bằng code (không ảnh AI)", "kind": "tts"},
    "vocab": {"script": "Claude soạn bảng từ, ví dụ, bản dịch", "voice": "giọng đọc tổng hợp (TTS offline)", "visuals": "hoạt hình 2D vẽ bằng code (không ảnh AI)", "kind": "tts"},
    "quay-that": {"script": "lời nói thật; Claude sửa chính tả phụ đề, chọn chữ nhấn/sticker", "voice": "giọng thật của người quay", "visuals": "video quay thật + sticker vẽ bằng code (không chỉnh mặt/người)", "kind": "real"},
    "thu-am": {"script": "lời nói thật; Claude chia cảnh, viết thẻ chữ", "voice": "giọng thật trong file ghi âm", "visuals": "hoạt hình 2D vẽ bằng code (không ảnh AI)", "kind": "real"},
    "tin-tuc": {"script": "Claude tìm nguồn + viết kịch bản tin", "voice": "giọng đọc tổng hợp (TTS offline) đọc tin về sự kiện THẬT", "visuals": "người dẫn hoạt hình + thẻ thông tin vẽ bằng code (không chân dung người thật)", "kind": "news"},
}


def ai_disclosure(skill: str, lang: str) -> dict:
    p = PROFILE[skill]
    k = p["kind"]
    synth_voice = k in ("tts", "news")
    plat = {
        # YouTube: nhãn "nội dung bị thay đổi/tổng hợp" dành cho nội dung TRÔNG NHƯ THẬT; hoạt hình rõ ràng thì không bắt buộc
        "youtube": {"label": k == "news",
                    "note": "Tin về sự kiện thật đọc bằng giọng tổng hợp → nên bật “Nội dung đã bị thay đổi hoặc là nội dung tổng hợp”." if k == "news"
                    else "Hoạt hình rõ ràng/không làm giả người thật → thường không bắt buộc; vẫn ghi câu khai báo trong mô tả." if k == "tts"
                    else "Video thật, AI không thay đổi hình/giọng người → không cần nhãn."},
        # TikTok/Meta: âm thanh tổng hợp nghe như thật → khuyến nghị gắn nhãn AI
        "tiktok": {"label": synth_voice, "note": "Bật nhãn “Nội dung do AI tạo” vì có giọng đọc tổng hợp." if synth_voice else "Không cần nhãn AI (giọng + hình thật)."},
        "facebook_instagram": {"label": synth_voice, "note": "Bật “Thông tin AI”/nhãn AI vì có giọng đọc tổng hợp." if synth_voice else "Không cần nhãn AI."},
    }
    return {
        "recommended": any(v["label"] for v in plat.values()),
        "uses": {"script": p["script"], "voice": p["voice"], "visuals": p["visuals"], "music": "nhạc CC0 (FreePD) hoặc không có — không phải nhạc AI"},
        "platforms": plat,
        "descriptionLine": LINE.get(lang, LINE["en"])[k],
        "note": "Khuyến nghị thận trọng, không phải tư vấn pháp lý; chính sách nền tảng thay đổi thường xuyên — kiểm tra lại trước khi đăng.",
    }


def write(out: Path, *, skill: str, lang: str, hook: str = "", title: str = "", description: str = "", hashtags=None,
          thumb_title: str = "", caption: str = "", extra: dict | None = None) -> Path:
    tags = hashtags or {}
    if isinstance(tags, list):
        tags = {"all": tags}
    ai = ai_disclosure(skill, lang)
    data = {"skill": skill, "lang": lang, "hook": hook, "title": title, "description": description, "caption": caption,
            "hashtags": tags, "thumbTitle": thumb_title, "aiDisclosure": ai, **(extra or {})}
    p = out / "seo.json"
    p.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    # thêm dòng khai báo vào seo.txt (nếu có) để dán thẳng vào mô tả
    st = out / "seo.txt"
    if st.exists() and "KHAI BÁO AI" not in st.read_text(encoding="utf-8"):
        lab = ", ".join(k for k, v in ai["platforms"].items() if v["label"]) or "không bắt buộc"
        with st.open("a", encoding="utf-8") as f:
            f.write(f"\nKHAI BÁO AI (aiDisclosure — xem seo.json):\n{ai['descriptionLine']}\nNên bật nhãn AI trên: {lab}\n")
    return p

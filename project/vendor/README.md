# project/vendor — mã và tài nguyên bên thứ ba

Chép ngày 2026-11-12 từ `C:\Users\anhwo\Downloads\EDIT VIDEO CLAUDE` (bộ tham khảo, chỉ đọc). Chỉ lấy phần có giấy phép rõ ràng (MIT / SIL OFL 1.1). Không sửa nội dung khi chép; mọi chỉnh sửa về sau ghi vào bảng "Thay đổi" bên dưới.

| Thư mục | Nguồn | Giấy phép | Dùng để |
|---|---|---|---|
| `animate-kit/kit/core.js` | `SKILLS-AI/animate/kit/` (cth9191) | MIT, xem `animate-kit/LICENSE` | RNG có hạt giống, easing, lò xo, nét vẽ tay, camera: nền cho chuyển động stop-motion ~12 fps |
| `animate-kit/kit/score-head.js`, `score-tail.js` | như trên | MIT | Tham khảo bộ tổng hợp nhạc nền bằng code |
| `animate-kit/styles/cut-paper/` | `SKILLS-AI/animate/styles/cut-paper/` | MIT | Tham khảo style cắt giấy (mép xé, pattern). Style `cutout` của AnhWoca sẽ viết lại theo palette và bóng cứng riêng |
| `claude-motion-sfx/sfx/` | `TOOLS/skill-repos/claude-motion/sfx/` (whaleyxbt) | MIT, xem `claude-motion-sfx/LICENSE` | Tổng hợp SFX bằng Python thuần, mix, đo LUFS (BS.1770). Không cần mạng, không cần file mẫu |
| `fonts/be-vietnam-pro/` | `SKILLS-AI/edit-video-toan-dien/fonts/` | SIL OFL 1.1 (`OFL_BeVietnamPro.txt`) | Phụ đề/chữ tiếng Việt đủ dấu |
| `fonts/baloo2/` | github.com/google/fonts (ofl/baloo2), tải 2026-11-12 | SIL OFL 1.1 (`OFL.txt`) | Chữ tròn cho video trẻ em: Latin + tiếng Việt + Devanagari (Hindi) + IPA |
| `fonts/be-vietnam-pro/BeVietnamPro-{Regular,Medium,SemiBold}.ttf` | github.com/google/fonts (ofl/bevietnampro), tải 2026-11-12 | SIL OFL 1.1 | Chữ giao diện web |
| `fonts/noto-sans-arabic/` | github.com/google/fonts (ofl/notosansarabic), tải 2026-11-12 | SIL OFL 1.1 (`OFL.txt`) | Phụ đề tiếng Ả Rập |
| `fonts/montserrat/` | như trên | SIL OFL 1.1 (`OFL.txt`) | Chữ khối dự phòng |

Không chép: phần cần Remotion (`review-loop`, phần render của `sound-design`), skill không có file LICENSE (ví dụ `tao-video-nguoi-que`), font không rõ giấy phép (`DesignerVN-Poppins`), mô hình AI (dùng tại chỗ trong CACHE, không nhân bản).

## SHA-256 lúc chép

```
d791e21cdc1396d20bd7f1507a34693c64be9220a0d996cc4688149554967fc9  animate-kit/kit/core.js
2dc73db24872366c7225f734761629712ab354edf5af5c1e8302e7fed47a0262  animate-kit/kit/score-head.js
554c065624508bf23fcc0a55581c1ebf3a92df461b72a8ed115dd1defbca9f3e  animate-kit/kit/score-tail.js
fe0cbecb2244c397885aae6962df8a0b7d43805d663ee9cda344d05b87bd8625  animate-kit/LICENSE
f5791c4b6481407d4eba0eab69eca35d227481816b384967f6adf86c1ccd1a1e  animate-kit/styles/cut-paper/kit.js
378e45dadf1a42b9a6e96b6eddc7452ed1239f4da58aa77453c73ebd1ef45f4f  animate-kit/styles/cut-paper/sample.png
84a706921678d0288be4500efd5ca8170427333a4849b4848bf75ebad7603a6a  animate-kit/styles/cut-paper/STYLE.md
ca02fba63bfcc89f475a8672dd852a220005a17325fc05d7f2299f5adf7f10a4  claude-motion-sfx/LICENSE
528f80ffc7a8307dced607e92eb64ed30eda8149a3468c04469a63e83e153cf1  claude-motion-sfx/sfx/cues/effort.py
9ef82489ca92f2730778879224a7a0352a580badbb56f1041408f03599c63e86  claude-motion-sfx/sfx/dsp.py
884d6ec244a28f62cb26c28465dac31de3d783e2187a1ed8f2718e4be3885173  claude-motion-sfx/sfx/loudness.py
c6fb37d90546907a8fe149284bcdc183802fd79d8b6dff2480aeb86e2f9f1b34  claude-motion-sfx/sfx/mix.py
59f54a8f7dd4213f88596aab7d49901679482fc16ba8bd918bde9b005e0b63ac  claude-motion-sfx/sfx/synth.py
cababa88916deb9b2056d2dfc15c1fbee4ec702d18356b460abe6a08ea6daa80  claude-motion-sfx/sfx/__init__.py
3da2dc29d28f129d9e133b3fc2b178edff5f40cfc8a88f50ca30441e06885b46  claude-motion-sfx/sfx/__main__.py
dd0ec461782da7f4a58698b431a67c455ced7c09deb9c40d7b47e61975d3ffdb  fonts/be-vietnam-pro/BeVietnamPro-Black.ttf
7f738fe5c43c8872807b20e2d30d42163618de8a4daf7f48a939adac32c16847  fonts/be-vietnam-pro/BeVietnamPro-Bold.ttf
6b7f8f73609a25ea78c891e34cf37b06f8a676b7ea986e941e43b009110f2a85  fonts/be-vietnam-pro/OFL_BeVietnamPro.txt
ea67b37f8776eebea135cd1fe9adeaf6f9427683e8dc11ab8398b6be5f102c60  fonts/montserrat/Montserrat-Black.ttf
bc6e854971cea46b463be6f9eef4d9cd52f51cfc1fc0dd90c9d3e6483dc0ec61  fonts/montserrat/Montserrat-Bold.ttf
8b7141c03fa4f8d44e6345d5d4931709290f0f67875e452e95ac1fd3a027802e  fonts/montserrat/OFL.txt
```

## Thay đổi

| Ngày | Nguồn vendor | Dùng ở đâu | Thay đổi |
|---|---|---|---|
| 2026-11-12 | `animate-kit/kit/core.js` (MIT) | `studio/src/lib/kit.ts` | Chuyển sang TypeScript, giữ RNG/hash/easing/wobble/ellipse/rrect; đổi đầu ra sang SVG path, bỏ phần canvas/ctx, thêm `stepFrame` cho chuyển động on-twos. File gốc trong vendor giữ nguyên. |
| 2026-11-12 | `fonts/be-vietnam-pro/BeVietnamPro-Black.ttf` (OFL) | chép vào `studio/public/` và `project/<tên>/build/<nước>/public/` khi render | Không sửa font. |

Tài nguyên CC0 chép nguyên vào `assets/` (không thuộc vendor vì không phải mã): `assets/music-freepd/` (FreePD, `LICENSE-CC0.txt`), `assets/sfx-kenney/` (Kenney, `License.txt` từng gói). Mô hình chép vào `models/hf/`: faster-whisper-small (MIT), VieNeu-TTS-v3-Turbo (thư viện Apache-2.0; giấy phép trọng số chưa xác minh), MOSS-Audio-Tokenizer-Nano (chưa xác minh).

Mô hình giọng tiếng Ả Rập (ngoài vendor): `models/piper/ar_JO-kareem-medium.onnx` từ huggingface rhasspy/piper-voices — **giấy phép bộ dữ liệu giọng chưa rõ** (MODEL_CARD chỉ ghi "See URL", kho gốc không có LICENSE). Thư viện piper-tts 1.8.0: GPL-3.0. Kokoro-82M (Apache-2.0) ở `models/kokoro`.

- `fonts/playfair-display/` — Playfair Display (chữ có chân, dùng cho đồ họa kiểu tạp chí), SIL OFL 1.1, tải từ github.com/google/fonts (ofl/playfairdisplay) ngày 2026-11-13 theo đồng ý của người dùng. Giấy phép: `OFL.txt`.

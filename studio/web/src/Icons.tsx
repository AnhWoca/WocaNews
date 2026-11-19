import React from 'react';

// Bộ icon nét (vẽ bằng SVG, 24x24) dùng cho giao diện.
const P: Record<string, string> = {
  menu: 'M4 7h16M4 12h16M4 17h16',
  shapes: 'M7 3l4 7H3zM17.5 13.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM14 3h7v7h-7zM3 14h7v7H3z',
  library: 'M4 5h4v14H4zM10 5h4v14h-4zM16.5 5.6l3.8-1 3.2 13.6-3.8 1z',
  plus: 'M12 5v14M5 12h14',
  film: 'M4 4h16v16H4zM8 4v16M16 4v16M4 8h4M4 12h4M4 16h4M16 8h4M16 12h4M16 16h4',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h7M8 11h5',
  camera: 'M3 7h4l2-3h6l2 3h4v12H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  mic: 'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  news: 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5',
  play: 'M8 5l11 7-11 7z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chevron: 'M6 9l6 6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  upload: 'M12 20V9M7 14l5-5 5 5M5 4h14',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  folder: 'M3 6h6l2 2h10v11H3z',
  zap: 'M13 3L5 14h6l-1 7 8-11h-6z',
  doc: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z',
  ext: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  back: 'M15 6l-6 6 6 6',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  swap: 'M7 7h12l-3-3M17 17H5l3 3',
  login: 'M14 4h5v16h-5M10 8l4 4-4 4M14 12H3',
  logout: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H8',
  alert: 'M12 3l10 18H2zM12 10v4M12 17.5v.01',
  music: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  flame: 'M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.2 1-3.6 2.2-4.6.3 1.7 1 2.6 1.8 3.1C11 9.5 10.8 6.5 12 3z',
  refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
};

export const Icon: React.FC<{ name: keyof typeof P | string; size?: number; stroke?: number; className?: string }> = ({ name, size = 18, stroke = 2, className }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={P[name] ?? P.sparkle} />
  </svg>
);

export const SKILL_ICON: Record<string, string> = { parody: 'film', vocab: 'book', 'vocab-zh': 'book', 'quay-that': 'camera', 'thu-am': 'mic', 'tin-tuc': 'news' };
// màu skill "Học tiếng Trung" (các skill khác khai báo trong app.css): đặt ở đây để mọi chỗ dùng var(--skill-vocab-zh) đều có màu
if (typeof document !== 'undefined') document.documentElement.style.setProperty('--skill-vocab-zh', '#d8453b');
export const skillColor = (id: string) => `var(--skill-${id}, var(--accent))`;

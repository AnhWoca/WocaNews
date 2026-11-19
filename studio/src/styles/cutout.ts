// Style "cutout": giấy kem + halftone, mảnh phẳng chồng lớp, mép gợn nhẹ, bóng cứng không blur.
export const CUTOUT = {
  palette: {
    cream: '#EFE6D2',
    terra: '#D9694A',
    teal: '#2E8B8B',
    yellow: '#E8B341',
    navy: '#2B3A55',
    paper: '#F6F0E2',
    ink: '#1F2738',
  },
  // Bóng đổ cứng theo spec: dx 2.5, dy 3.5 (đơn vị thiết kế), nhân hệ số 3 cho khung 1080 px.
  shadow: { dx: 2.5 * 3, dy: 3.5 * 3, color: 'rgba(31,39,56,0.38)' },
  edge: 3.2, // biên độ mép gợn (px)
  boilEvery: 4, // đổi hình mép mỗi 4 khung (nhẹ, không rung mạnh)
};

/** Làm tối/sáng màu hex theo hệ số (-1..1). */
export function shade(hex: string, k: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  const t = k < 0 ? 0 : 255;
  const p = Math.abs(k);
  r = Math.round((t - r) * p + r);
  g = Math.round((t - g) * p + g);
  b = Math.round((t - b) * p + b);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

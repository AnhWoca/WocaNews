import { useEffect, useState } from 'react';

/** Đo chiều cao còn trống của một khung để khung xem dọc 9:16 vừa khít (không phải cuộn trang). */
export function useFitBox(el: HTMLElement | null, aspect = 9 / 16, reserve = 0, maxW = 420) {
  const [h, setH] = useState(640);
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(() => setH(el.clientHeight));
    ro.observe(el);
    setH(el.clientHeight);
    const onWin = () => setH(el.clientHeight);
    window.addEventListener('resize', onWin);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', onWin);
    };
  }, [el]);
  const hh = Math.max(240, h - reserve);
  const w = Math.min(maxW, Math.floor(hh * aspect));
  return { w, h: Math.floor(w / aspect) };
}

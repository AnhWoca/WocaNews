import React from 'react';
import { BoilContext } from '../components/Piece';
import { EZ, clamp } from '../lib/kit';
import { useStyle } from '../styles';
import { Sticker } from './Stickers';

/** Lớp phủ dùng chung cho video giọng thật (quay thật, ghi âm, tin tức): phụ đề kiểu TikTok, chữ nhấn, sticker. */

export interface Word {
  w: string;
  start: number; // khung
  end: number;
}
export interface Group {
  start: number;
  end: number;
  words: Word[];
}
export interface Emphasis {
  start: number;
  end: number;
  text: string;
  x: number; // tâm, px
  y: number;
  size: number;
  rot: number;
  /** chỉnh tay (tab Tinh Chỉnh) */
  font?: string;
  weight?: number;
  color?: string;
  bg?: string; // 'none' = chữ viền không nền
}
export interface StickerItem {
  start: number;
  end: number;
  name: string;
  x: number;
  y: number;
  size: number;
}

const pop = (age: number, left: number, inF = 7, outF = 6) => {
  const a = EZ.back(clamp(age / inF));
  const o = clamp(left / outF);
  return { s: Math.max(0, a) * (0.6 + 0.4 * o), o: Math.min(clamp(age / 3), o) };
};

/** Phụ đề 2–4 chữ/nhóm, chữ đang nói tô màu nổi (theo style) và nảy nhẹ. */
export const WordSubs: React.FC<{
  groups: Group[];
  frame: number;
  y: number; // tâm theo px
  size: number;
  font: string;
  width: number;
  safe: { left: number; right: number };
  rtl?: boolean;
  /** chỉnh tay: họ font, độ đậm, màu chữ, màu nền chữ đang đọc */
  look?: { font?: string; weight?: number; color?: string; active?: string; plain?: boolean };
  /** tâm ngang (px) — chỉnh tay; mặc định giữa vùng an toàn */
  x?: number;
}> = ({ groups, frame, y, size, font, width, safe, rtl, look, x }) => {
  const st = useStyle();
  const g = groups.find((x) => frame >= x.start && frame < x.end);
  if (!g) return null;
  const age = frame - g.start;
  const s = 0.82 + 0.18 * EZ.back(clamp(age / 5));
  const left = safe.left * width + (x != null ? x - width / 2 : 0);
  const boxW = width - left - safe.right * width;
  const S = st.subtitle;
  const stroke = st.name === 'kawaii' ? '#5A4A6A' : st.name === 'mascot' ? '#4A2F22' : '#111111';
  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      style={{
        position: 'absolute', left, width: boxW, top: y, transform: `translate(0,-50%) scale(${s})`, transformOrigin: 'center',
        display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: `${size * 0.12}px ${size * 0.22}px`,
        fontFamily: look?.font ? `'WF ${look.font}', '${font}', sans-serif` : `'${font}', 'Be Vietnam Pro', sans-serif`,
        fontWeight: look?.weight ?? 900, fontSize: size, lineHeight: 1.12, textAlign: 'center',
      }}
    >
      {g.words.map((w, i) => {
        const on = frame >= w.start && frame < Math.max(w.end, (g.words[i + 1]?.start ?? g.end));
        const done = frame >= w.end;
        const ws = on ? 1 + 0.08 * EZ.back(clamp((frame - w.start) / 4)) : 1;
        return (
          <span
            key={i}
            style={{
              display: 'inline-block', transform: `scale(${ws}) rotate(${on && st.name === 'cutout' ? -2 : 0}deg)`,
              padding: on ? `0 ${size * 0.14}px` : 0, borderRadius: on ? (S.radius ? size * 0.3 : 6) : 0,
              background: on ? look?.active ?? S.active : 'transparent',
              color: look?.color ?? (on ? '#FFFFFF' : done ? '#FFFFFF' : '#F4F4F4'),
              WebkitTextStroke: look?.plain ? '0px transparent' : on ? `${Math.round(size * 0.06)}px ${stroke}` : `${Math.round(size * 0.12)}px ${stroke}`,
              paintOrder: 'stroke fill',
              boxShadow: on && st.shadow ? `${st.shadow.dx}px ${st.shadow.dy}px 0 ${st.shadow.color}` : on && st.outline ? `0 0 0 4px ${st.outline.color}` : 'none',
              textShadow: on || look?.plain ? 'none' : `0 ${size * 0.06}px 0 rgba(0,0,0,0.35)`,
            }}
          >
            {w.w}
          </span>
        );
      })}
    </div>
  );
};

/** Chữ nhấn mạnh: thẻ màu theo style, bật vào rồi mờ ra. */
export const EmphasisLayer: React.FC<{ items: Emphasis[]; frame: number; font: string; rtl?: boolean }> = ({ items, frame, font, rtl }) => {
  const st = useStyle();
  return (
    <>
      {items
        .filter((e) => frame >= e.start && frame < e.end)
        .map((e, i) => {
          const { s, o } = pop(frame - e.start, e.end - frame);
          const plain = e.bg === 'none';
          return (
            <div
              key={i}
              dir={rtl ? 'rtl' : 'ltr'}
              style={{
                position: 'absolute', left: e.x, top: e.y, transform: `translate(-50%,-50%) rotate(${e.rot ?? 0}deg) scale(${s})`, opacity: o,
                background: plain ? 'transparent' : e.bg ?? st.hook.bg, color: e.color ?? (plain ? '#FFFFFF' : st.hook.text),
                fontFamily: e.font ? `'WF ${e.font}', '${font}', sans-serif` : `'${font}', 'Be Vietnam Pro', sans-serif`, fontWeight: e.weight ?? 900,
                fontSize: e.size, lineHeight: 1.05, padding: `${e.size * 0.18}px ${e.size * 0.36}px`, whiteSpace: 'nowrap',
                borderRadius: st.subtitle.radius ? e.size * 0.4 : 4,
                border: !plain && st.hook.border ? `5px solid ${st.hook.border}` : 'none',
                WebkitTextStroke: plain ? `${Math.round(e.size * 0.1)}px #111111` : undefined, paintOrder: 'stroke fill',
                boxShadow: plain ? 'none' : st.shadow ? `${st.shadow.dx * 1.5}px ${st.shadow.dy * 1.5}px 0 ${st.shadow.color}` : '0 8px 24px rgba(0,0,0,0.25)',
              }}
            >
              {e.text}
            </div>
          );
        })}
    </>
  );
};

/** Sticker vẽ bằng code, bật vào + nhún nhẹ; cutout đổi mép theo nhịp 2 khung. */
export const StickerLayer: React.FC<{ items: StickerItem[]; frame: number; fps: number; width: number; height: number }> = ({ items, frame, fps, width, height }) => {
  const st = useStyle();
  const vis = items.filter((e) => frame >= e.start && frame < e.end);
  if (!vis.length) return null;
  return (
    <BoilContext.Provider value={st.boil ? Math.floor(frame / 4) : 0}>
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0 }}>
        {vis.map((e, i) => {
          const { s, o } = pop(frame - e.start, e.end - frame, 8, 6);
          const t = (frame - e.start) / fps;
          // mỗi hình dán một kiểu chuyển động (chọn theo tên + thời điểm) để video không lặp một nhịp
          const kind = (e.name.length * 7 + e.start) % 5;
          let bob = Math.sin(t * 4 + i) * e.size * 0.03;
          let rot = Math.sin(t * 2.5 + i) * 6;
          let sx = 1;
          let sy = 1;
          if (kind === 1) {
            rot = Math.sin(t * 9) * 12 * Math.max(0.3, 1 - t / 1.5); // lắc mạnh rồi dịu
          } else if (kind === 2) {
            const j = Math.abs(Math.sin(t * 5)); // nảy
            bob = -j * e.size * 0.12;
            sy = 1 - (1 - j) * 0.12;
            sx = 1 + (1 - j) * 0.08;
          } else if (kind === 3) {
            rot = t < 0.4 ? -180 * (1 - t / 0.4) ** 2 : Math.sin(t * 2) * 4; // xoay vào
          } else if (kind === 4) {
            const b = 1 + 0.08 * Math.max(0, Math.sin(t * 7)) ** 6; // nhịp tim
            sx = b;
            sy = b;
          }
          return (
            <g key={i} opacity={o} transform={`translate(${e.x},${e.y + bob}) rotate(${rot}) scale(${(s * e.size * sx) / 200},${(s * e.size * sy) / 200}) translate(-100,-100)`}>
              <Sticker name={e.name} k={`st${e.name}${i}`} />
            </g>
          );
        })}
      </svg>
    </BoilContext.Provider>
  );
};

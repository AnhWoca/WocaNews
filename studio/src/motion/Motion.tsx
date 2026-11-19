import React, { useEffect, useState } from 'react';
import { Img, continueRender, delayRender, staticFile } from 'remotion';
import { EZ, clamp } from '../lib/kit';
import { Sticker } from '../real/Stickers';

/**
 * GÓI ĐỒ HỌA CHUYỂN ĐỘNG (giai đoạn A): các "beat" chen vào video người nói, kiểu video edit chuyên nghiệp.
 *  - mode "full": màn đồ họa TOÀN KHUNG thay hình người 1,5–5 s (giọng vẫn chạy liền), nền giấy + màu nhấn.
 *  - mode "panel": bảng nhỏ đè lên phía trên khung (tránh mặt), kiểu HUD "nói gì hiện nấy".
 * Mọi hình vẽ bằng code; font OFL có sẵn (Montserrat, Be Vietnam Pro). Không ảnh AI, không logo thương hiệu.
 */
export type Tpl = 'title' | 'counter' | 'steps' | 'compare' | 'quote' | 'bars' | 'icons' | 'chat' | 'terminal' | 'phones' | 'cta' | 'hud' | 'photo';
export interface Beat {
  id?: string;
  tpl: Tpl;
  mode: 'full' | 'panel';
  start: number; // khung
  end: number;
  y?: number; // panel: tâm theo px
  data: Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  hidden?: boolean;
}
export interface Brand {
  bg: string;
  ink: string;
  accent: string;
  hi: string;
  muted: string;
  card: string;
  dark: string;
}
export const BRAND: Brand = { bg: '#F3EEE6', ink: '#1D1A17', accent: '#B5462E', hi: '#FFD23F', muted: '#8C857B', card: '#FFFFFF', dark: '#1B1B1D' };

const HEAD = "'WF Montserrat', 'WF Be Vietnam Pro', sans-serif";
const BODY = "'WF Be Vietnam Pro', sans-serif";
const SERIF = "'WF Playfair', 'WF Be Vietnam Pro', serif";
const MONO = "Consolas, 'Cascadia Mono', 'Courier New', monospace";
/** nền tối (bảng màu Bản tin ảnh) → quầng sáng dùng màu thẻ, không trắng */
const isDark = (hex: string) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 90;
};
const isUrl = (p: string) => /^(https?:)?\//.test(p);

/** Nạp font cho đồ họa (Montserrat + Be Vietnam Pro) từ thư mục font của bản dựng. */
export function useMotionFonts(base: string | undefined, enabled: boolean) {
  const [h] = useState(() => (enabled ? delayRender('motion-fonts') : null));
  useEffect(() => {
    if (!enabled || !base) {
      if (h !== null) continueRender(h);
      return;
    }
    const files: Array<[string, string, string, string?]> = [
      ['WF Playfair', '400 900', 'playfair-display/PlayfairDisplay.ttf'],
      ['WF Playfair', '400 900', 'playfair-display/PlayfairDisplay-Italic.ttf', 'italic'],
      ['WF Montserrat', '700', 'montserrat/Montserrat-Bold.ttf'],
      ['WF Montserrat', '900', 'montserrat/Montserrat-Black.ttf'],
      ['WF Be Vietnam Pro', '500', 'be-vietnam-pro/BeVietnamPro-Medium.ttf'],
      ['WF Be Vietnam Pro', '700', 'be-vietnam-pro/BeVietnamPro-Bold.ttf'],
      ['WF Be Vietnam Pro', '900', 'be-vietnam-pro/BeVietnamPro-Black.ttf'],
    ];
    Promise.all(
      files.map(([fam, w, f, style]) =>
        new FontFace(fam, `url(${isUrl(base) ? base + f : staticFile(base + f)})`, { weight: w, style: style ?? 'normal' })
          .load()
          .then((x) => document.fonts.add(x))
          .catch(() => undefined),
      ),
    ).finally(() => h !== null && continueRender(h));
  }, [base, enabled]); // eslint-disable-line react-hooks/exhaustive-deps
}

type P = { b: Beat; age: number; dur: number; W: number; H: number; fps: number; br: Brand; asset: (s: string) => string };

const fitSize = (text: string, maxW: number, maxPx: number, ratio = 0.62) => Math.min(maxPx, maxW / Math.max(1, text.length * ratio));
const appear = (age: number, at: number, len = 8) => EZ.o3(clamp((age - at) / len));
const Label: React.FC<{ text: string; br: Brand; size: number; light?: boolean }> = ({ text, br, size, light }) => (
  <div style={{ fontFamily: MONO, fontSize: size, letterSpacing: size * 0.16, textTransform: 'uppercase', color: light ? '#ffffffb0' : br.muted, fontWeight: 700 }}>— {text}</div>
);

/* ---------------- 1. tiêu đề chữ động ---------------- */
const Title: React.FC<P> = ({ b, age, W, br }) => {
  const text: string = String(b.data.text ?? '').toUpperCase();
  const words = text.split(/\s+/).filter(Boolean);
  const size = fitSize(words.reduce((a, w) => (w.length > a.length ? w : a), ''), W * 0.82, b.mode === 'full' ? 190 : 96, 0.66);
  return (
    <div style={{ textAlign: 'center', width: W * 0.86 }}>
      {b.data.kicker && (
        <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontWeight: 700, fontSize: size * 0.42, color: br.accent, opacity: appear(age, 0), marginBottom: size * 0.1 }}>
          ✳ {b.data.kicker}
        </div>
      )}
      <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: size, lineHeight: 0.98, letterSpacing: -size * 0.02, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: size * 0.25 }}>
        {words.map((w, i) => {
          const a = appear(age, 2 + i * 3, 7);
          return (
            <span key={i} style={{ display: 'inline-block', transform: `translateY(${(1 - a) * size * 0.5}px)`, opacity: a, color: i === words.length - 1 ? br.accent : b.mode === 'full' ? br.ink : '#fff' }}>
              {w}
            </span>
          );
        })}
      </div>
      <div style={{ height: Math.max(6, size * 0.07), width: `${EZ.o3(clamp((age - 6) / 12)) * 46}%`, background: br.accent, margin: `${size * 0.16}px auto 0`, borderRadius: 4 }} />
    </div>
  );
};

/* ---------------- 2. bộ đếm số ---------------- */
const Counter: React.FC<P> = ({ b, age, dur, W, br }) => {
  const from = Number(b.data.from ?? 0);
  const to = Number(b.data.to ?? 100);
  const dec = Number(b.data.decimals ?? (Math.abs(to) < 10 && !Number.isInteger(to) ? 1 : 0));
  const t = EZ.o3(clamp(age / Math.max(8, dur * 0.6)));
  const v = from + (to - from) * t;
  const s = `${v.toLocaleString('vi-VN', { minimumFractionDigits: dec, maximumFractionDigits: dec })}${b.data.unit ? ' ' + b.data.unit : ''}`;
  const full = b.mode === 'full';
  const size = fitSize(s, W * (full ? 0.8 : 0.5), full ? 230 : 120, 0.6);
  const segs = 22;
  return (
    <div style={{ textAlign: 'center', width: W * 0.82 }}>
      <Label text={b.data.label ?? ''} br={br} size={full ? 30 : 22} light={!full} />
      <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: size, lineHeight: 1.05, color: full ? br.ink : '#fff', fontVariantNumeric: 'tabular-nums', letterSpacing: -size * 0.03 }}>{s}</div>
      {full && (
        <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginTop: 18 }}>
          {Array.from({ length: segs }, (_, i) => (
            <div key={i} style={{ width: 14 + ((i * 7) % 3) * 6, height: 64, background: i / segs < t ? (i % 5 === 3 ? br.accent : br.ink) : '#00000014', borderRadius: 2 }} />
          ))}
        </div>
      )}
    </div>
  );
};

/* ---------------- 3. danh sách bước ---------------- */
const Steps: React.FC<P> = ({ b, age, dur, W, br }) => {
  const items: string[] = (b.data.items ?? []).slice(0, 4);
  const full = b.mode === 'full';
  const fs = full ? 76 : 36;
  return (
    <div style={{ width: W * (full ? 0.84 : 0.6) }}>
      {b.data.title && <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: fs * 1.2, color: full ? br.ink : '#fff', marginBottom: fs * 0.5, opacity: appear(age, 0) }}>{b.data.title}</div>}
      {items.map((it, i) => {
        const at = 4 + (i * dur * 0.7) / Math.max(1, items.length);
        const a = appear(age, at, 8);
        return (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: fs * 0.45, marginBottom: fs * 0.38, opacity: a, transform: `translateX(${(1 - a) * -60}px)` }}>
            <span style={{ flex: 'none', width: fs * 1.15, height: fs * 1.15, borderRadius: fs * 0.3, background: age > at + 10 ? br.accent : full ? br.ink : '#ffffff30', color: '#fff', display: 'grid', placeItems: 'center', fontFamily: HEAD, fontWeight: 900, fontSize: fs * 0.6 }}>
              {age > at + 10 ? '✓' : i + 1}
            </span>
            <span style={{ fontFamily: BODY, fontWeight: 700, fontSize: fs, color: full ? br.ink : '#fff', lineHeight: 1.2 }}>{it}</span>
          </div>
        );
      })}
    </div>
  );
};

/* ---------------- 4. trước / sau ---------------- */
const Compare: React.FC<P> = ({ b, age, W, br }) => {
  const full = b.mode === 'full';
  const L = b.data.left ?? {};
  const R = b.data.right ?? {};
  const cw = W * (full ? 0.38 : 0.28);
  const card = (x: Record<string, string>, i: number, on: boolean) => {
    const a = appear(age, 2 + i * 8, 9);
    return (
      <div style={{ width: cw, padding: full ? 28 : 16, borderRadius: 22, background: on ? br.accent : full ? br.card : '#ffffff18', color: on ? '#fff' : full ? br.ink : '#fff', boxShadow: full ? '0 18px 40px #0000001f' : 'none', opacity: a, transform: `translateY(${(1 - a) * 40}px) rotate(${on ? 2 : -2}deg)` }}>
        <div style={{ fontFamily: MONO, fontSize: full ? 24 : 16, letterSpacing: 3, textTransform: 'uppercase', opacity: 0.75 }}>{x.label ?? (i ? 'Sau' : 'Trước')}</div>
        <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: fitSize(String(x.value ?? ''), cw - 40, full ? 92 : 52, 0.6), lineHeight: 1.05, marginTop: 8 }}>{x.value}</div>
      </div>
    );
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: full ? 28 : 14 }}>
      {card(L, 0, false)}
      <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: full ? 80 : 44, color: br.accent, opacity: appear(age, 8) }}>→</div>
      {card(R, 1, true)}
    </div>
  );
};

/* ---------------- 5. trích dẫn ---------------- */
const Quote: React.FC<P> = ({ b, age, dur, W, br }) => {
  const full = b.mode === 'full';
  const words = String(b.data.text ?? '').split(/\s+/);
  const shown = Math.ceil(words.length * clamp(age / Math.max(6, dur * 0.55)));
  const fs = fitSize(String(b.data.text ?? ''), W * 2.2, full ? 68 : 40, 0.5);
  return (
    <div style={{ width: W * 0.8, color: full ? br.ink : '#fff' }}>
      <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: fs * 3, color: br.accent, lineHeight: 0.6, height: fs * 1.6 }}>“</div>
      <div style={{ fontFamily: SERIF, fontStyle: 'italic', fontWeight: 600, fontSize: fs * 1.08, lineHeight: 1.3 }}>
        {words.map((w, i) => (
          <span key={i} style={{ opacity: i < shown ? 1 : 0.12 }}>{w} </span>
        ))}
      </div>
      {b.data.by && <div style={{ marginTop: fs * 0.6, fontFamily: MONO, fontSize: fs * 0.45, letterSpacing: 2, color: full ? br.muted : '#ffffffb0', opacity: appear(age, dur * 0.5) }}>— {b.data.by}</div>}
    </div>
  );
};

/* ---------------- 6. thanh so sánh ---------------- */
const Bars: React.FC<P> = ({ b, age, dur, W, br }) => {
  const full = b.mode === 'full';
  const items: Array<{ label: string; value: number }> = (b.data.items ?? []).slice(0, 4);
  const max = Math.max(1, ...items.map((x) => Number(x.value) || 0));
  const fs = full ? 54 : 26;
  return (
    <div style={{ width: W * (full ? 0.84 : 0.6) }}>
      {b.data.title && <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: fs * 1.3, color: full ? br.ink : '#fff', marginBottom: fs * 0.6 }}>{b.data.title}</div>}
      {items.map((x, i) => {
        const t = EZ.o3(clamp((age - 4 - i * 5) / Math.max(8, dur * 0.4)));
        return (
          <div key={i} style={{ marginBottom: fs * 0.5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontFamily: BODY, fontWeight: 700, fontSize: fs * 0.8, color: full ? br.ink : '#fff' }}>
              <span>{x.label}</span>
              <span style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.round((Number(x.value) || 0) * t)}{b.data.unit ?? ''}</span>
            </div>
            <div style={{ height: fs * 0.55, borderRadius: 99, background: full ? '#0000000f' : '#ffffff20', marginTop: 6 }}>
              <div style={{ height: '100%', borderRadius: 99, width: `${((Number(x.value) || 0) / max) * 100 * t}%`, background: i === 0 ? br.accent : full ? br.ink : '#fff' }} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* ---------------- 7. cụm biểu tượng ---------------- */
const Icons: React.FC<P> = ({ b, age, W, br }) => {
  const full = b.mode === 'full';
  const items: Array<{ icon: string; label?: string }> = (b.data.items ?? []).slice(0, 4);
  const sz = (full ? W * 0.86 : W * 0.5) / Math.max(2, items.length) - 24;
  return (
    <div style={{ textAlign: 'center' }}>
      {b.data.title && <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: full ? 84 : 36, lineHeight: 1.1, color: full ? br.ink : '#fff', marginBottom: 36, padding: '0 40px' }}>{b.data.title}</div>}
      <div style={{ display: 'flex', gap: 20, justifyContent: 'center' }}>
        {items.map((x, i) => {
          const a = EZ.back(clamp((age - 3 - i * 5) / 9));
          return (
            <div key={i} style={{ width: sz, transform: `scale(${a}) rotate(${(i % 2 ? 1 : -1) * 5 * (1 - a)}deg)` }}>
              <svg width={sz} height={sz} viewBox="0 0 200 200">
                <Sticker name={x.icon} k={'mg' + i + x.icon} />
              </svg>
              {x.label && <div style={{ fontFamily: BODY, fontWeight: 700, fontSize: full ? 42 : 20, lineHeight: 1.15, color: full ? br.ink : '#fff', marginTop: 10 }}>{x.label}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ---------------- 8. ô chat ---------------- */
const Chat: React.FC<P> = ({ b, age, dur, W, br }) => {
  const full = b.mode === 'full';
  const text = String(b.data.text ?? '');
  const n = Math.floor(text.length * clamp(age / Math.max(8, dur * 0.6)));
  const fs = full ? 40 : 26;
  const sent = age > dur * 0.68;
  return (
    <div style={{ width: W * (full ? 0.78 : 0.6) }}>
      {sent && (
        <div style={{ marginLeft: 'auto', width: 'fit-content', maxWidth: '85%', background: br.accent, color: '#fff', fontFamily: BODY, fontWeight: 700, fontSize: fs, padding: '14px 22px', borderRadius: '24px 24px 6px 24px', marginBottom: 16, transform: `scale(${EZ.back(clamp((age - dur * 0.68) / 8))})`, transformOrigin: 'right bottom' }}>
          {text}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: full ? br.card : '#ffffff', borderRadius: 22, padding: '16px 18px 16px 24px', boxShadow: '0 12px 30px #0000001c', border: `2px solid ${br.ink}12` }}>
        <span style={{ flex: 1, fontFamily: BODY, fontWeight: 500, fontSize: fs * 0.9, color: br.ink }}>
          {sent ? <span style={{ color: br.muted }}>{b.data.placeholder ?? 'Nhập tin nhắn…'}</span> : text.slice(0, n)}
          {!sent && <span style={{ opacity: Math.floor(age / 8) % 2 ? 1 : 0 }}>|</span>}
        </span>
        <span style={{ width: fs * 1.3, height: fs * 1.3, borderRadius: '50%', background: br.accent, color: '#fff', display: 'grid', placeItems: 'center', fontSize: fs * 0.7, transform: `scale(${sent ? 1.15 : 1})` }}>↑</span>
      </div>
    </div>
  );
};

/* ---------------- 9. cửa sổ lệnh ---------------- */
const Terminal: React.FC<P> = ({ b, age, dur, W, br }) => {
  const full = b.mode === 'full';
  const lines: string[] = (b.data.lines ?? [String(b.data.text ?? '')]).slice(0, 5);
  const all = lines.join('\n');
  const n = Math.floor(all.length * clamp(age / Math.max(8, dur * 0.75)));
  const typed = all.slice(0, n).split('\n');
  const fs = full ? 30 : 20;
  return (
    <div style={{ width: W * (full ? 0.82 : 0.62), background: br.dark, borderRadius: 18, boxShadow: '0 24px 60px #00000040', overflow: 'hidden' }}>
      <div style={{ display: 'flex', gap: 8, padding: '12px 16px', background: '#2a2a2d', alignItems: 'center' }}>
        {['#ff5f57', '#febc2e', '#28c840'].map((c) => (
          <span key={c} style={{ width: 12, height: 12, borderRadius: '50%', background: c }} />
        ))}
        <span style={{ marginLeft: 10, fontFamily: MONO, fontSize: fs * 0.6, color: '#ffffff80' }}>{b.data.title ?? 'woca-studio'}</span>
      </div>
      <div style={{ padding: '18px 22px 24px', fontFamily: MONO, fontSize: fs, color: '#e8e6e3', lineHeight: 1.5, minHeight: fs * 4 }}>
        {typed.map((l, i) => (
          <div key={i}>
            <span style={{ color: br.accent }}>›</span> {l}
            {i === typed.length - 1 && <span style={{ background: '#e8e6e3', marginLeft: 2, opacity: Math.floor(age / 8) % 2 ? 1 : 0 }}>&nbsp;</span>}
          </div>
        ))}
      </div>
    </div>
  );
};

/* ---------------- 10. thẻ điện thoại (khung hình thật từ video) ---------------- */
const Phones: React.FC<P> = ({ b, age, W, br, asset }) => {
  const imgs: string[] = (b.data.images ?? []).slice(0, 3);
  const pw = W * 0.3;
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ display: 'flex', gap: 22, justifyContent: 'center', alignItems: 'center' }}>
        {imgs.map((src, i) => {
          const a = EZ.back(clamp((age - 2 - i * 5) / 10));
          const mid = i === 1 || imgs.length === 1;
          return (
            <div key={i} style={{ width: mid ? pw * 1.1 : pw * 0.92, aspectRatio: '9 / 16', borderRadius: 26, overflow: 'hidden', border: `6px solid ${br.dark}`, boxShadow: '0 24px 50px #00000035', transform: `translateY(${(1 - a) * 120}px) rotate(${(i - 1) * 4}deg) scale(${0.9 + 0.1 * a})`, opacity: clamp(a * 2), background: '#000' }}>
              <Img src={asset(src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>
          );
        })}
      </div>
      {b.data.label && (
        <div style={{ display: 'inline-block', marginTop: 26, fontFamily: MONO, fontSize: 24, letterSpacing: 3, textTransform: 'uppercase', background: br.dark, color: '#fff', padding: '6px 14px', opacity: appear(age, 12) }}>{b.data.label}</div>
      )}
    </div>
  );
};

/* ---------------- 11. kêu gọi bình luận ---------------- */
const Cta: React.FC<P> = ({ b, age, dur, W, br }) => {
  const kw = String(b.data.keyword ?? '').toUpperCase();
  const n = Math.ceil(kw.length * clamp((age - 8) / Math.max(6, dur * 0.35)));
  const full = b.mode === 'full';
  // chữ in hoa có dấu (Ở, Ậ…) rộng hơn → hệ số 0.8; ô luôn nằm giữa, không tràn mép
  const fs = fitSize(kw || 'X', W * 0.62, full ? 140 : 80, 0.8);
  return (
    <div style={{ textAlign: 'center', width: '100%' }}>
      <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: full ? 64 : 36, color: full ? br.ink : '#fff', marginBottom: 18, opacity: appear(age, 0) }}>{b.data.title ?? 'Bình luận'}</div>
      <div>
        <div style={{ position: 'relative', display: 'inline-block', minWidth: W * 0.5, maxWidth: W * 0.84, boxSizing: 'border-box', whiteSpace: 'nowrap', padding: `${fs * 0.22}px ${fs * 0.4}px`, background: n > 0 ? br.accent : 'transparent', border: `5px solid ${n > 0 ? br.dark : br.muted}`, borderRadius: 22, transform: `scale(${0.9 + 0.1 * EZ.back(clamp(age / 8))})` }}>
          <span style={{ fontFamily: HEAD, fontWeight: 900, fontSize: fs, color: '#fff', letterSpacing: -1 }}>{kw.slice(0, n) || ' '}</span>
          <span style={{ position: 'absolute', left: 40, bottom: -26, width: 0, height: 0, borderLeft: '18px solid transparent', borderRight: '18px solid transparent', borderTop: `26px solid ${n > 0 ? br.dark : br.muted}` }} />
        </div>
      </div>
      {b.data.sub && (
        <div style={{ marginTop: 40 }}>
          <span style={{ display: 'inline-block', fontFamily: MONO, fontSize: 22, letterSpacing: 3, textTransform: 'uppercase', background: br.dark, color: '#fff', padding: '6px 14px', opacity: appear(age, dur * 0.5) }}>{b.data.sub}</span>
        </div>
      )}
    </div>
  );
};

/* ---------------- 12. HUD "hiệu ứng" (bảng nhỏ trên đầu) ---------------- */
const Hud: React.FC<P> = ({ b, age, W, br }) => {
  const n = String(b.data.n ?? '01').padStart(2, '0');
  const kind = b.data.kind ?? 'check';
  const viz = () => {
    if (kind === 'cuts')
      return (
        <div style={{ display: 'flex', gap: 10 }}>
          {[1, 1, 0.8, 0.4].map((w, i) => (
            <div key={i} style={{ width: 46 * w, height: 34, background: '#fff', borderRadius: 4, opacity: appear(age, 4 + i * 3) }} />
          ))}
        </div>
      );
    if (kind === 'zoom') {
      const z = Math.round(100 + 12 * EZ.o3(clamp(age / 24)));
      return <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 64, color: '#fff' }}>{z}%</div>;
    }
    if (kind === 'sound')
      return (
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', height: 60 }}>
          {Array.from({ length: 10 }, (_, i) => (
            <div key={i} style={{ width: 8, borderRadius: 4, background: i === 6 ? br.accent : '#fff', height: 12 + Math.abs(Math.sin(age / 4 + i)) * 46 }} />
          ))}
        </div>
      );
    return <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 56, color: br.hi }}>✓ {b.data.value ?? ''}</div>;
  };
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 26, width: W * 0.72 }}>
      <div style={{ fontFamily: HEAD, fontWeight: 900, fontSize: 120, color: '#fff', lineHeight: 0.9, textShadow: '0 6px 20px #00000060' }}>{n}</div>
      <div style={{ flex: 1, background: '#141416d9', borderRadius: 16, padding: '12px 18px 16px', backdropFilter: 'blur(6px)' }}>
        <div style={{ fontFamily: MONO, fontSize: 18, letterSpacing: 3, color: '#ffffffa0', textTransform: 'uppercase', marginBottom: 8 }}>
          <span style={{ background: br.accent, color: '#fff', padding: '2px 8px', marginRight: 10 }}>{b.data.tag ?? 'ĐÃ ÁP DỤNG'}</span>
          {b.data.label}
        </div>
        {viz()}
      </div>
    </div>
  );
};

/* ---------------- 13. ảnh thật có giấy phép (Ken Burns + chú thích + ghi nguồn) ---------------- */
const Photo: React.FC<P> = ({ b, age, dur, W, H, br, asset }) => {
  const full = b.mode === 'full';
  const w = W * (full ? 0.86 : 0.7);
  const h = full ? H * 0.44 : 400;
  const t = clamp(age / Math.max(1, dur));
  const a = EZ.o3(clamp(age / 9));
  return (
    <div style={{ width: w, transform: `rotate(${full ? -1.2 : 0}deg) translateY(${(1 - a) * 60}px)`, opacity: a }}>
      <div style={{ width: w, height: h, borderRadius: 18, overflow: 'hidden', border: `10px solid ${br.card}`, boxShadow: '0 26px 60px #00000040', background: '#111' }}>
        {b.data.image && (
          <Img src={asset(b.data.image)} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.05 + 0.1 * t}) translate(${(t - 0.5) * -2}%, ${(t - 0.5) * -1.5}%)` }} />
        )}
      </div>
      {b.data.caption && (
        <div style={{ marginTop: 16, fontFamily: SERIF, fontStyle: 'italic', fontWeight: 600, fontSize: full ? 46 : 30, lineHeight: 1.25, color: full ? br.ink : '#fff', textAlign: 'center', opacity: appear(age, 6) }}>
          {b.data.caption}
        </div>
      )}
      {b.data.credit && (
        <div style={{ marginTop: 8, fontFamily: MONO, fontSize: full ? 23 : 16, letterSpacing: 0.5, color: full ? br.muted : '#ffffffa0', textAlign: 'center', opacity: appear(age, 10) }}>{b.data.credit}</div>
      )}
    </div>
  );
};

const TPL: Record<Tpl, React.FC<P>> = { title: Title, counter: Counter, steps: Steps, compare: Compare, quote: Quote, bars: Bars, icons: Icons, chat: Chat, terminal: Terminal, phones: Phones, cta: Cta, hud: Hud, photo: Photo };
export const TEMPLATES = Object.keys(TPL) as Tpl[];

/** Lớp đồ họa: vẽ beat đang chạy. Full = nền giấy toàn khung; panel = bảng nhỏ ở vị trí y. */
export const MotionLayer: React.FC<{ beats: Beat[]; frame: number; fps: number; W: number; H: number; br?: Brand; asset: (s: string) => string; only: 'full' | 'panel' }> = ({ beats, frame, fps, W, H, br = BRAND, asset, only }) => {
  const b = beats.find((x) => !x.hidden && x.mode === only && frame >= x.start && frame < x.end);
  if (!b) return null;
  const C = TPL[b.tpl];
  if (!C) return null;
  const age = frame - b.start;
  const dur = b.end - b.start;
  const left = b.end - frame;
  const inA = EZ.o3(clamp(age / 6));
  const outA = clamp(left / 5);
  if (b.mode === 'full') {
    return (
      <div style={{ position: 'absolute', inset: 0, background: br.bg, opacity: Math.min(1, inA * 1.6) * (0.4 + 0.6 * outA), overflow: 'hidden' }}>
        {/* nền giấy: quầng sáng + chấm hạt */}
        <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(60% 40% at 50% 42%, ${isDark(br.bg) ? br.card : '#ffffff'} 0%, ${br.bg} 70%)` }} />
        <svg width={W} height={H} style={{ position: 'absolute', inset: 0, opacity: 0.06 }}>
          {Array.from({ length: 160 }, (_, i) => (
            <circle key={i} cx={(i * 263) % W} cy={(i * 547) % H} r={1.5 + (i % 3)} fill={br.ink} />
          ))}
        </svg>
        <div style={{ position: 'absolute', left: 0, right: 0, top: H * 0.1, height: H * 0.62, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${1.06 - 0.06 * inA}) translateY(${(1 - outA) * -30}px)` }}>
          <C b={b} age={age} dur={dur} W={W} H={H} fps={fps} br={br} asset={asset} />
        </div>
      </div>
    );
  }
  const y = b.y ?? H * 0.2;
  const a = EZ.back(clamp(age / 8));
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: y, transform: `translateY(-50%) scale(${0.85 + 0.15 * a})`, opacity: Math.min(clamp(age / 4), outA), display: 'flex', justifyContent: 'center' }}>
      <div style={{ background: b.tpl === 'hud' ? 'transparent' : '#141416e0', borderRadius: 22, padding: b.tpl === 'hud' ? 0 : '22px 26px', boxShadow: b.tpl === 'hud' ? 'none' : '0 16px 40px #00000050' }}>
        <C b={b} age={age} dur={dur} W={W} H={H} fps={fps} br={br} asset={asset} />
      </div>
    </div>
  );
};

/** Hiệu ứng chuyển cảnh trên video người nói quanh mỗi beat toàn khung: tách màu RGB + phóng to giật nhẹ. */
export const transitionAt = (beats: Beat[], frame: number) => {
  let glitch = 0;
  let punch = 0;
  for (const b of beats) {
    if (b.hidden || b.mode !== 'full') continue;
    const d1 = frame - (b.start - 3); // ngay trước khi vào màn đồ họa
    if (d1 >= 0 && d1 < 4) glitch = Math.max(glitch, 1 - d1 / 4);
    const d2 = frame - b.end; // vừa quay lại người nói
    if (d2 >= 0 && d2 < 4) glitch = Math.max(glitch, 1 - d2 / 4);
    if (d2 >= 0 && d2 < 10) punch = Math.max(punch, 1 - EZ.o3(d2 / 10));
  }
  return { glitch, punch };
};

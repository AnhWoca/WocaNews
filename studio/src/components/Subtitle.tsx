import React from 'react';
import { EZ, RNG, clamp } from '../lib/kit';
import { CUTOUT } from '../styles/cutout';
import { Line } from '../types';
import { useStyle } from '../styles';

const P = CUTOUT.palette;

/** Mép xé cho khối chữ (clip-path polygon), cố định theo khóa. */
function tornClip(key: string): string {
  const R = RNG('torn', key);
  const pts: string[] = [];
  const n = 14;
  for (let i = 0; i <= n; i++) pts.push(`${((i / n) * 100).toFixed(1)}% ${R.r(0, 7).toFixed(1)}%`);
  for (let i = n; i >= 0; i--) pts.push(`${((i / n) * 100).toFixed(1)}% ${(100 - R.r(0, 7)).toFixed(1)}%`);
  return `polygon(${pts.join(',')})`;
}

type SubProps = {
  lines: Line[];
  frame: number;
  font: string;
  rtl?: boolean;
  size: number;
  yCenter: number;
  safe: { top: number; bottom: number; left: number; right: number };
  width: number;
  height: number;
  speakerColor: (id: string) => string;
};

export const Subtitle: React.FC<SubProps> = ({ lines, frame, font, rtl, size, yCenter, safe, width, height, speakerColor }) => {
  let cur: { line: Line; cue: Line['cues'][number]; idx: number } | null = null;
  for (const line of lines)
    line.cues.forEach((cue, idx) => {
      if (frame >= cue.start && frame < cue.end) cur = { line, cue, idx };
    });
  if (!cur) return null;
  const { line, cue, idx } = cur as { line: Line; cue: Line['cues'][number]; idx: number };
  const st = useStyle();
  const S = st.subtitle;

  const left = safe.left * width;
  const right = width - safe.right * width;
  const boxW = right - left;
  const age = frame - cue.start;
  const s = 0.86 + 0.14 * EZ.back(clamp(age / 4));
  const punch = line.role === 'punchline';

  // gán từ cho từng dòng theo thứ tự
  let wi = 0;
  const rows = cue.lines.map((row) => {
    const n = row.split(/\s+/).filter(Boolean).length;
    const words = cue.words.slice(wi, wi + n);
    wi += n;
    return words.length ? words : row.split(/\s+/).map((w) => ({ w, start: cue.start, end: cue.end }));
  });

  const top = clamp(yCenter, safe.top + 0.05, 1 - safe.bottom - 0.08) * height;
  return (
    <div
      style={{
        position: 'absolute',
        left,
        width: boxW,
        top,
        transform: `translate(0,-50%) scale(${s}) rotate(${punch ? -2 : -1}deg)`,
        display: 'flex',
        justifyContent: 'center',
        filter: st.shadow ? `drop-shadow(${st.shadow.dx}px ${st.shadow.dy}px 0 ${st.shadow.color})` : undefined,
      }}
    >
      <div
        dir={rtl ? 'rtl' : 'ltr'}
        style={{
          background: punch ? S.punchBg : S.bg,
          clipPath: S.torn ? tornClip(line.id + '_' + idx) : undefined,
          borderRadius: S.radius,
          padding: `${size * 0.32}px ${size * 0.5}px`,
          borderLeft: `${size * 0.18}px solid ${st.color(speakerColor(line.speaker))}`,
          border: S.border ? `${st.name === 'mascot' ? 5 : 7}px solid ${S.border}` : undefined,
          boxShadow: st.name === 'kawaii' ? '0 10px 0 rgba(242,123,160,0.25)' : st.name === 'mascot' ? '0 6px 0 #5B3A29' : undefined,
          maxWidth: boxW,
        }}
      >
        {rows.map((ws, r) => (
          <div
            key={r}
            style={{
              fontFamily: font,
              fontWeight: 900,
              fontSize: size,
              lineHeight: 1.18,
              color: S.text,
              textAlign: 'center',
              whiteSpace: 'nowrap',
            }}
          >
            {ws.map((w, i) => {
              const active = frame >= w.start && frame < w.end;
              return (
                <span key={i} style={{ color: active ? (punch ? S.punchActive : S.active) : S.text }}>
                  {w.w}
                  {i < ws.length - 1 ? ' ' : ''}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

export const HookTitle: React.FC<{
  text: string;
  frame: number;
  end: number;
  font: string;
  rtl?: boolean;
  safe: { top: number; left: number; right: number };
  width: number;
  height: number;
}> = ({ text, frame, end, font, rtl, safe, width, height }) => {
  const st = useStyle();
  if (frame >= end) return null;
  const s = 0.7 + 0.3 * EZ.back(clamp(frame / 6));
  const out = clamp((end - frame) / 5);
  const left = safe.left * width;
  const boxW = width - left - safe.right * width;
  return (
    <div
      style={{
        position: 'absolute',
        left,
        width: boxW,
        top: (safe.top + 0.015) * height,
        display: 'flex',
        justifyContent: 'center',
        transform: `scale(${s * out}) rotate(${st.name === 'cutout' ? -3 : -1.5}deg)`,
        filter: st.shadow ? `drop-shadow(${st.shadow.dx}px ${st.shadow.dy}px 0 ${st.shadow.color})` : undefined,
      }}
    >
      <div
        style={{
          direction: rtl ? 'rtl' : 'ltr',
          background: st.hook.bg,
          color: st.hook.text,
          clipPath: st.subtitle.torn ? tornClip('hook') : undefined,
          borderRadius: st.subtitle.radius,
          border: st.hook.border ? `7px solid ${st.hook.border}` : undefined,
          fontFamily: font,
          fontWeight: 900,
          fontSize: 86,
          lineHeight: 1.12,
          textAlign: 'center',
          padding: '34px 44px',
          whiteSpace: 'pre-line',
        }}
      >
        {text}
      </div>
    </div>
  );
};

export const SafeZoneGuide: React.FC<{ safe: { top: number; bottom: number; left: number; right: number }; width: number; height: number }> = ({
  safe,
  width,
  height,
}) => (
  <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: safe.bottom * height, background: 'rgba(255,0,0,0.25)' }} />
    <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, width: safe.right * width, background: 'rgba(255,0,0,0.25)' }} />
  </div>
);

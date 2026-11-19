import React from 'react';
import { RNG } from '../lib/kit';

/**
 * Lớp HIỆU ỨNG THỜI TIẾT / KHÔNG KHÍ vẽ bằng code, chuyển động theo khung — đặt trên bối cảnh (và trên nhân vật cho mưa/tuyết):
 * rain (mưa), storm (giông: mưa to + chớp), snow (tuyết), wind (gió: vệt gió + lá bay), fire (lửa + tàn lửa), smoke (khói mù),
 * sun (nắng: tia nắng), fog (sương), leaves (lá rơi). Mọi vị trí theo seed của video → mỗi video một kiểu rơi khác nhau.
 */
export const FX_NAMES = ['rain', 'storm', 'snow', 'wind', 'fire', 'smoke', 'sun', 'fog', 'leaves'] as const;

export const Weather: React.FC<{ fx?: string | null; frame: number; W: number; H: number; seed?: string }> = ({ fx, frame, W, H, seed = '' }) => {
  if (!fx || fx === 'none') return null;
  const R = (n: string, i: number) => RNG('fx', seed, n, i);
  const loop = (v: number, m: number) => ((v % m) + m) % m;
  if (fx === 'rain' || fx === 'storm') {
    const n = fx === 'storm' ? 150 : 90;
    const flash = fx === 'storm' && (loop(frame + R('l', 0).i(0, 90), 110) < 3 || loop(frame + 7, 110) === 5);
    return (
      <g>
        <rect x={0} y={0} width={W} height={H} fill="#1C2638" opacity={fx === 'storm' ? 0.32 : 0.18} />
        {Array.from({ length: n }, (_, i) => {
          const r = R('r', i);
          const x0 = r.r(-200, W + 100);
          const sp = r.r(38, 60);
          const y = loop(r.r(0, H) + frame * sp, H + 200) - 100;
          const x = x0 + y * 0.18;
          return <line key={i} x1={x} y1={y} x2={x + 10} y2={y + 52} stroke="#CFE3F5" strokeWidth={r.r(2, 3.5)} opacity={0.75} strokeLinecap="round" />;
        })}
        {flash && <rect x={0} y={0} width={W} height={H} fill="#FFFFFF" opacity={0.55} />}
      </g>
    );
  }
  if (fx === 'snow') {
    return (
      <g>
        {Array.from({ length: 80 }, (_, i) => {
          const r = R('s', i);
          const y = loop(r.r(0, H) + frame * r.r(3, 7), H + 40) - 20;
          const x = r.r(0, W) + Math.sin(frame / 20 + i) * 30;
          return <circle key={i} cx={x} cy={y} r={r.r(5, 11)} fill="#FFFFFF" opacity={0.9} />;
        })}
      </g>
    );
  }
  if (fx === 'wind' || fx === 'leaves') {
    return (
      <g>
        {fx === 'wind' &&
          Array.from({ length: 14 }, (_, i) => {
            const r = R('w', i);
            const x = loop(r.r(0, W) + frame * r.r(28, 44), W + 400) - 200;
            const y = r.r(150, H * 0.75);
            return <path key={i} d={`M${x},${y} q60,-18 120,0 t120,0`} stroke="#FFFFFF" strokeWidth={5} fill="none" opacity={0.55} strokeLinecap="round" />;
          })}
        {Array.from({ length: fx === 'leaves' ? 26 : 14 }, (_, i) => {
          const r = R('lf', i);
          const x = loop(r.r(0, W) + frame * (fx === 'wind' ? r.r(14, 24) : r.r(1, 3)), W + 200) - 100;
          const y = loop(r.r(0, H) + frame * (fx === 'wind' ? r.r(1, 4) : r.r(3, 6)), H + 100) - 50;
          const c = r.pick(['#E8B341', '#D9694A', '#7BC67E', '#B5651D']);
          return <ellipse key={i} cx={x} cy={y} rx={16} ry={8} fill={c} transform={`rotate(${frame * r.r(4, 9) + i * 40},${x},${y})`} />;
        })}
      </g>
    );
  }
  if (fx === 'fire') {
    return (
      <g>
        <rect x={0} y={0} width={W} height={H} fill="#FF7A2C" opacity={0.12} />
        {Array.from({ length: 12 }, (_, i) => {
          const x = (i + 0.5) * (W / 12);
          const h = 120 + Math.abs(Math.sin(frame / 4 + i * 1.7)) * 120;
          return (
            <g key={i}>
              <path d={`M${x - 60},${H} Q${x - 30},${H - h * 0.6} ${x},${H - h} Q${x + 30},${H - h * 0.6} ${x + 60},${H} Z`} fill="#FF6B2C" opacity={0.85} />
              <path d={`M${x - 30},${H} Q${x - 12},${H - h * 0.4} ${x},${H - h * 0.65} Q${x + 12},${H - h * 0.4} ${x + 30},${H} Z`} fill="#FFD23F" opacity={0.9} />
            </g>
          );
        })}
        {Array.from({ length: 40 }, (_, i) => {
          const r = R('em', i);
          const y = H - loop(frame * r.r(4, 9) + r.r(0, H), H);
          const x = r.r(0, W) + Math.sin(frame / 10 + i) * 20;
          return <circle key={i} cx={x} cy={y} r={r.r(3, 6)} fill="#FFB23F" opacity={0.85} />;
        })}
      </g>
    );
  }
  if (fx === 'smoke' || fx === 'fog') {
    const c = fx === 'smoke' ? '#5A5250' : '#FFFFFF';
    return (
      <g>
        {Array.from({ length: 9 }, (_, i) => {
          const r = R('sm', i);
          const x = loop(r.r(0, W) + frame * r.r(0.8, 2), W + 600) - 300;
          return <ellipse key={i} cx={x} cy={r.r(H * 0.1, H * 0.85)} rx={r.r(260, 420)} ry={r.r(90, 160)} fill={c} opacity={fx === 'smoke' ? 0.28 : 0.22} />;
        })}
      </g>
    );
  }
  if (fx === 'sun') {
    return (
      <g>
        <rect x={0} y={0} width={W} height={H} fill="#FFE7A8" opacity={0.1} />
        {Array.from({ length: 10 }, (_, i) => {
          const a = ((i / 10) * Math.PI) / 2 + frame / 300;
          return <path key={i} d={`M${W},0 L${W - Math.cos(a - 0.04) * 2400},${Math.sin(a - 0.04) * 2400} L${W - Math.cos(a + 0.04) * 2400},${Math.sin(a + 0.04) * 2400} Z`} fill="#FFF3C4" opacity={0.12} />;
        })}
      </g>
    );
  }
  return null;
};

/** Thời điểm trong ngày: phủ màu nhẹ lên bối cảnh ngoài trời (sáng sớm / chiều tà / đêm). */
export const TOD_NAMES = ['day', 'morning', 'sunset', 'night'] as const;
export const TodTint: React.FC<{ tod?: string | null; W: number; H: number }> = ({ tod, W, H }) => {
  if (!tod || tod === 'day') return null;
  if (tod === 'morning') return <rect x={-60} y={-60} width={W + 120} height={H + 120} fill="#FFE2B0" opacity={0.16} />;
  if (tod === 'sunset')
    return (
      <g>
        <defs>
          <linearGradient id="tod-sunset" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF7A45" stopOpacity={0.42} />
            <stop offset="70%" stopColor="#FFB86B" stopOpacity={0.12} />
            <stop offset="100%" stopColor="#6A3A5A" stopOpacity={0.12} />
          </linearGradient>
        </defs>
        <rect x={-60} y={-60} width={W + 120} height={H + 120} fill="url(#tod-sunset)" />
      </g>
    );
  return <rect x={-60} y={-60} width={W + 120} height={H + 120} fill="#0B1530" opacity={0.42} />;
};

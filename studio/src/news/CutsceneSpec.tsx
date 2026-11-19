import React from 'react';
import { Background } from '../components/Background';
import { Ell, Poly, Rect } from '../components/Piece';
import { EZ, clamp, Pt } from '../lib/kit';
import { Sticker } from '../real/Stickers';

/**
 * HOẠT CẢNH TỪ CÔNG THỨC (Thư Viện Hoạt Cảnh — pipeline/hoatcanh.py): Claude viết dữ liệu, ở đây vẽ bằng code.
 * Khung 1080x1920, khung hình f (30 fps). Không chữ, không logo, không người thật.
 */
export type Shape = { t: 'rect' | 'ellipse' | 'poly'; x?: number; y?: number; w?: number; h?: number; r?: number; cx?: number; cy?: number; rx?: number; ry?: number; p?: Pt[]; fill: string };
export type Key = { f: number; x?: number; y?: number; s?: number; r?: number; o?: number };
export type Actor = { id?: string; sticker?: string; shapes?: Shape[]; size?: number; keys: Key[]; ease?: string; bob?: number; flip?: boolean };
export type Fx = { t: string; f: number; x?: number; y?: number; s?: number; len?: number; amp?: number; sticker?: string; n?: number };
export type CutSpec = {
  vi?: string;
  secs: number;
  scene?: string | null;
  bg?: { top?: string; bottom?: string; ground?: string | null; groundY?: number } | null;
  actors?: Actor[];
  fx?: Fx[];
  sfx?: Array<{ f: number; id: string; gain?: number }>;
};

const EASE: Record<string, (t: number) => number> = { lin: (t) => clamp(t), io: EZ.io, o3: EZ.o3, i2: EZ.i2, back: EZ.back };
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const star = (cx: number, cy: number, r: number, n = 10, inner = 0.5, rot = 0): Pt[] =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI * i) / n + rot;
    const rr = i % 2 ? r * inner : r;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as Pt;
  });

/** Nội suy thuộc tính theo các khung chính (giữ giá trị trước nếu khóa sau không có). */
const pose = (a: Actor, f: number) => {
  const ks = [...(a.keys ?? [])].sort((x, y) => x.f - y.f);
  const cur = { x: 540, y: 1200, s: 1, r: 0, o: 1 };
  const filled = ks.map((k) => {
    const v = { ...cur, ...Object.fromEntries(Object.entries(k).filter(([kk, vv]) => kk !== 'f' && typeof vv === 'number')) } as typeof cur;
    Object.assign(cur, v);
    return { f: k.f, ...v };
  });
  if (!filled.length) return { x: 540, y: 1200, s: 1, r: 0, o: 1 };
  if (f <= filled[0].f) return filled[0];
  for (let i = 1; i < filled.length; i++) {
    if (f <= filled[i].f) {
      const A = filled[i - 1];
      const B = filled[i];
      const t = (EASE[a.ease ?? 'io'] ?? EZ.io)((f - A.f) / Math.max(1, B.f - A.f));
      return { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t, s: A.s + (B.s - A.s) * t, r: A.r + (B.r - A.r) * t, o: A.o + (B.o - A.o) * t };
    }
  }
  return filled[filled.length - 1];
};

const ShapeView: React.FC<{ sh: Shape; k: string }> = ({ sh, k }) =>
  sh.t === 'rect' ? (
    <Rect x={sh.x ?? 0} y={sh.y ?? 0} w={sh.w ?? 50} h={sh.h ?? 50} r={sh.r ?? 8} fill={sh.fill} k={k} />
  ) : sh.t === 'ellipse' ? (
    <Ell cx={sh.cx ?? 0} cy={sh.cy ?? 0} rx={sh.rx ?? 30} ry={sh.ry ?? 30} fill={sh.fill} k={k} />
  ) : sh.p && sh.p.length >= 3 ? (
    <Poly p={sh.p} fill={sh.fill} k={k} />
  ) : null;

const Boom: React.FC<{ x: number; y: number; t: number; s: number; k: string }> = ({ x, y, t, s, k }) => {
  if (t <= 0 || t > 1.4) return null;
  const g = EZ.back(clamp(t * 2.2)) * s;
  return (
    <g opacity={1 - clamp((t - 0.7) / 0.7)}>
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        const d = 110 * s + t * 240 * s;
        return <Ell key={i} cx={x + Math.cos(a) * d} cy={y + Math.sin(a) * d * 0.7 - t * 110} rx={64 * s * (0.6 + t)} ry={54 * s * (0.6 + t)} fill="#8E8A86" k={k + 'sm' + i} shadow={false} />;
      })}
      <Poly p={star(x, y, 240 * g, 12, 0.55, t)} fill="#E8364F" k={k + 'b1'} />
      <Poly p={star(x, y, 170 * g, 10, 0.55, -t)} fill="#FF8A1F" k={k + 'b2'} shadow={false} />
      <Poly p={star(x, y, 100 * g, 9, 0.6, t * 2)} fill="#FFE14D" k={k + 'b3'} shadow={false} />
    </g>
  );
};

const FxView: React.FC<{ fx: Fx; f: number; W: number; H: number; i: number }> = ({ fx, f, W, H, i }) => {
  const k = 'fx' + i;
  const t = f - fx.f;
  const x = fx.x ?? W / 2;
  const y = fx.y ?? H / 2;
  const s = fx.s ?? 1;
  const len = fx.len ?? 30;
  if (t < 0) return null;
  switch (fx.t) {
    case 'boom':
      return <Boom x={x} y={y} t={t / 30} s={s} k={k} />;
    case 'flash':
      return t < 5 ? <rect width={W} height={H} fill="#FFFFFF" opacity={0.75 * (1 - t / 5)} /> : null;
    case 'stars':
      return t < len ? (
        <g>
          {[0, 1, 2].map((j) => {
            const a = f / 6 + (j * Math.PI * 2) / 3;
            return <Poly key={j} p={star(x + Math.cos(a) * 90 * s, y + Math.sin(a) * 30 * s, 26 * s, 5, 0.45)} fill="#FFD23F" k={k + j} />;
          })}
        </g>
      ) : null;
    case 'smoke':
      return t < len ? (
        <g opacity={clamp(1 - t / len)}>
          {[0, 1, 2].map((j) => <Ell key={j} cx={x + (j - 1) * 80 * s} cy={y - t * 4 - j * 30} rx={(50 + t) * s} ry={(40 + t * 0.8) * s} fill="#9A9692" k={k + j} shadow={false} />)}
        </g>
      ) : null;
    case 'sparkle':
      return t < len ? (
        <g>
          {Array.from({ length: fx.n ?? 8 }, (_, j) => {
            const tw = Math.max(0, Math.sin(f / 4 + j * 1.7));
            return <Poly key={j} p={star(x - 280 * s + rnd(j + i) * 560 * s, y - 200 * s + rnd(j + 4 + i) * 400 * s, 30 * tw * s + 4, 4, 0.25)} fill="#FFFFFF" k={k + j} shadow={false} />;
          })}
        </g>
      ) : null;
    case 'rain':
      return t < len ? (
        <g>
          {Array.from({ length: Math.min(30, fx.n ?? 16) }, (_, j) => {
            const t0 = rnd(j + i) * len * 0.6;
            const tt = (t - t0) / Math.max(10, len * 0.6);
            if (tt < 0 || tt > 1.2) return null;
            const sz = (0.5 + rnd(j + 3) * 0.4) * s;
            return (
              <g key={j} transform={`translate(${rnd(j + 7 + i) * W + Math.sin(f / 7 + j) * 50},${-150 + tt * (H * 0.85)}) rotate(${Math.sin(f / 5 + j) * 35}) scale(${sz}) translate(-100,-100)`}>
                <Sticker name={fx.sticker ?? 'money'} k={k + 'r' + j} />
              </g>
            );
          })}
        </g>
      ) : null;
    default:
      return null;
  }
};

/** Vẽ một hoạt cảnh từ công thức ở khung hình f. */
export const SpecCut: React.FC<{ spec: CutSpec; f: number; W: number; H: number; seed?: string }> = ({ spec, f, W, H, seed }) => {
  // rung khung: cộng các sự kiện "shake" đang chạy
  let sx = 0;
  let sy = 0;
  for (const fx of spec.fx ?? []) {
    if (fx.t !== 'shake') continue;
    const k = f - fx.f;
    const len = fx.len ?? 14;
    if (k >= 0 && k <= len) {
      const a = (fx.amp ?? 26) * (1 - k / len);
      sx += Math.sin(k * 2.9) * a;
      sy += Math.cos(k * 3.7) * a;
    }
  }
  const bg = spec.bg ?? {};
  return (
    <g transform={`translate(${sx},${sy})`}>
      {spec.scene ? (
        <Background setting={spec.scene} pal={{ wall: '#EFE6D2', floor: '#D9694A', accent: '#2E8B8B' }} seed={seed} />
      ) : (
        <>
          <defs>
            <linearGradient id="spec-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={bg.top ?? '#8FC3E8'} />
              <stop offset="100%" stopColor={bg.bottom ?? '#D6ECF7'} />
            </linearGradient>
          </defs>
          <rect width={W} height={H} fill="url(#spec-sky)" />
          {bg.ground && <Rect x={-40} y={bg.groundY ?? 1300} w={W + 80} h={H - (bg.groundY ?? 1300) + 40} r={0} fill={bg.ground} k="spec-gr" shadow={false} />}
        </>
      )}
      {(spec.actors ?? []).slice(0, 12).map((a, i) => {
        const p = pose(a, f);
        if (p.o <= 0.01) return null;
        const bob = a.bob ? Math.sin((f + i * 9) / 6) * a.bob : 0;
        const sc = p.s * (a.size ?? 1);
        return (
          <g key={i} opacity={clamp(p.o)} transform={`translate(${p.x},${p.y + bob}) rotate(${p.r}) scale(${sc * (a.flip ? -1 : 1)},${sc})`}>
            {a.sticker ? (
              <g transform="translate(-100,-100)">
                <Sticker name={a.sticker} k={'sa' + i + a.sticker} />
              </g>
            ) : (
              (a.shapes ?? []).slice(0, 40).map((sh, j) => <ShapeView key={j} sh={sh} k={`sh${i}-${j}`} />)
            )}
          </g>
        );
      })}
      {(spec.fx ?? []).slice(0, 20).map((fx, i) => (
        <FxView key={i} fx={fx} f={f} W={W} H={H} i={i} />
      ))}
    </g>
  );
};

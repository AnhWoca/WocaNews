import React, { createContext, useContext } from 'react';
import { useCurrentFrame } from 'remotion';
import { Ell, Poly, Rect } from './Piece';
import { shade } from '../styles/cutout';
import { Pt, RNG, clamp } from '../lib/kit';

/**
 * Bối cảnh vẽ theo CÔNG THỨC (danh sách lớp) — khung 1080x1920, mặt đất mặc định y = 1360.
 * Dùng cho 50 bối cảnh dựng sẵn (sceneSpecs.ts) VÀ bối cảnh Claude vẽ mới cho video (lưu ở Thư Viện Bối Cảnh, nhúng qua props.sceneLib).
 * Mọi vị trí ngẫu nhiên theo `seed` của video → cùng công thức nhưng mỗi video một bố cục.
 * Mặt trời / mặt trăng có chuyển động mọc (rise) / lặn (set) theo thời gian cảnh.
 */
export type Layer = { t: string; [k: string]: unknown };
export type SceneSpec = { layers: Layer[]; ground?: number };
/** bối cảnh vẽ mới (Thư Viện Bối Cảnh) mà video này dùng — nhúng vào props.sceneLib */
export const SceneLibContext = createContext<Record<string, SceneSpec>>({});
export const useSceneLib = () => useContext(SceneLibContext);

const W = 1080;
const H = 1920;
const num = (v: unknown, d: number) => (typeof v === 'number' && isFinite(v) ? v : d);
const col = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : d);
const cols = (v: unknown, d: string[]) => (Array.isArray(v) && v.length ? v.map((x) => col(x, d[0])) : d);
const rng2 = (v: unknown, d: [number, number]): [number, number] =>
  Array.isArray(v) && v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number' ? [v[0], v[1]] : d;

const roundTree = (x: number, base: number, s: number, c: string, k: string, trunk = '#6B4A2B') => (
  <g key={k}>
    <Rect x={x - 12 * s} y={base - 200 * s} w={24 * s} h={200 * s} r={5} fill={trunk} k={k + 't'} />
    <Ell cx={x} cy={base - 250 * s} rx={95 * s} ry={110 * s} fill={c} k={k + 'c'} />
    <Ell cx={x - 50 * s} cy={base - 190 * s} rx={60 * s} ry={55 * s} fill={shade(c, -0.08)} k={k + 'c2'} />
  </g>
);
const pineTree = (x: number, base: number, s: number, c: string, k: string) => (
  <g key={k}>
    <Rect x={x - 10 * s} y={base - 80 * s} w={20 * s} h={80 * s} r={4} fill="#5B3D24" k={k + 't'} />
    <Poly p={[[x, base - 420 * s], [x + 110 * s, base - 60 * s], [x - 110 * s, base - 60 * s]]} fill={c} k={k + 'p'} />
  </g>
);
const palmTree = (x: number, base: number, s: number, c: string, k: string) => (
  <g key={k}>
    <Poly p={[[x - 10 * s, base], [x + 4 * s, base - 380 * s], [x + 22 * s, base - 380 * s], [x + 14 * s, base]]} fill="#8A5B34" k={k + 't'} />
    {[-70, -25, 20, 65].map((a, i) => {
      const r = (a * Math.PI) / 180 - Math.PI / 2;
      const tx = x + 14 * s;
      const ty = base - 380 * s;
      return <Poly key={i} p={[[tx, ty], [tx + Math.cos(r - 0.25) * 200 * s, ty + Math.sin(r - 0.25) * 200 * s + 90 * s], [tx + Math.cos(r + 0.1) * 180 * s, ty + Math.sin(r + 0.1) * 180 * s + 110 * s]]} fill={c} k={k + 'l' + i} />;
    })}
  </g>
);

const LayerView: React.FC<{ L: Layer; i: number; seed: string; G: number; frame: number }> = ({ L, i, seed, G, frame }) => {
  const R = RNG('sc', seed, L.t, i);
  const k = `L${i}${L.t}`;
  switch (L.t) {
    case 'sky': {
      const top = col(L.top, '#9FD3E6');
      const bottom = col(L.bottom, top);
      const id = `skyg-${top.slice(1)}-${bottom.slice(1)}`; // mã riêng theo màu (nhiều bầu trời trên cùng trang không lẫn nhau)
      return (
        <g>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={top} />
              <stop offset="100%" stopColor={bottom} />
            </linearGradient>
          </defs>
          <rect x={-60} y={-60} width={W + 120} height={num(L.h, G) + 120} fill={`url(#${id})`} />
        </g>
      );
    }
    case 'sun':
    case 'moon': {
      // mọc: đi lên dần trong ~10 s; lặn: đi xuống dần
      const p = clamp(frame / 240);
      const motion = String(L.motion ?? 'none');
      const dy = motion === 'rise' ? (1 - p) * 260 : motion === 'set' ? p * 260 : 0;
      const x = num(L.x, R.r(200, 880));
      const y = num(L.y, 300) + dy;
      const r = num(L.r, L.t === 'sun' ? 100 : 80);
      const c = col(L.color, L.t === 'sun' ? '#FFD25E' : '#FFF3C4');
      return (
        <g>
          <circle cx={x} cy={y} r={r * 2.2} fill={c} opacity={0.18} />
          <Ell cx={x} cy={y} rx={r} ry={r} fill={c} k={k} shadow={false} />
          {L.t === 'moon' && L.phase === 'crescent' && <Ell cx={x + r * 0.45} cy={y - r * 0.25} rx={r * 0.9} ry={r * 0.9} fill={col(L.bg, '#141B33')} k={k + 'c'} shadow={false} />}
        </g>
      );
    }
    case 'stars':
      return (
        <g>
          {Array.from({ length: num(L.n, 40) }, (_, j) => {
            const r = RNG('st', seed, i, j);
            const tw = 0.5 + 0.5 * Math.abs(Math.sin(frame / 14 + j));
            return <circle key={j} cx={r.r(0, W)} cy={r.r(0, num(L.maxY, 900))} r={r.r(2, 5)} fill="#FFF6D8" opacity={tw} />;
          })}
        </g>
      );
    case 'clouds': {
      const [a, b] = rng2(L.y, [150, 450]);
      const c = col(L.color, '#FFFFFF');
      return (
        <g>
          {Array.from({ length: num(L.n, 3) }, (_, j) => {
            const r = RNG('cl', seed, i, j);
            const x = ((r.r(0, W) + frame * num(L.speed, 0.4)) % (W + 300)) - 150;
            const y = r.r(a, b);
            const s = r.r(0.7, 1.3);
            return (
              <g key={j} opacity={num(L.opacity, 0.95)}>
                <ellipse cx={x} cy={y} rx={90 * s} ry={42 * s} fill={c} />
                <ellipse cx={x - 60 * s} cy={y + 10 * s} rx={60 * s} ry={32 * s} fill={c} />
                <ellipse cx={x + 65 * s} cy={y + 12 * s} rx={55 * s} ry={30 * s} fill={c} />
              </g>
            );
          })}
        </g>
      );
    }
    case 'mountains': {
      const base = num(L.base, 1150);
      const [h0, h1] = rng2(L.h, [350, 650]);
      const n = num(L.n, 3);
      const c = col(L.color, '#6F8FA6');
      return (
        <g>
          {Array.from({ length: n }, (_, j) => {
            const cx = ((j + 0.5) / n) * W + R.r(-80, 80);
            const h = R.r(h0, h1);
            const w = R.r(260, 420);
            return (
              <g key={j}>
                <Poly p={[[cx - w, base], [cx, base - h], [cx + w, base]]} fill={shade(c, (j % 2) * -0.06)} k={k + j} />
                {L.snow ? <Poly p={[[cx - w * 0.22, base - h * 0.78], [cx, base - h], [cx + w * 0.22, base - h * 0.78], [cx, base - h * 0.82]]} fill="#FFFFFF" k={k + 's' + j} shadow={false} /> : null}
              </g>
            );
          })}
        </g>
      );
    }
    case 'hills': {
      const base = num(L.base, 1150);
      const amp = num(L.amp, 120);
      const pts: Pt[] = [[-40, base + 400]];
      for (let x = -40; x <= W + 40; x += 120) pts.push([x, base - Math.abs(Math.sin(x / 260 + R.r(0, 6))) * amp]);
      pts.push([W + 40, base + 400]);
      return <Poly p={pts} fill={col(L.color, '#78B07A')} k={k} />;
    }
    case 'water': {
      const y = num(L.y, 1100);
      const c = col(L.color, '#4FA3C7');
      return (
        <g>
          <Rect x={-40} y={y} w={W + 80} h={num(L.h, H - y + 40)} r={0} fill={c} k={k} shadow={false} />
          {Array.from({ length: num(L.waves, 6) }, (_, j) => {
            const r = RNG('wv', seed, i, j);
            const x = ((r.r(0, W) + frame * 1.2) % (W + 300)) - 150;
            return <Rect key={j} x={x} y={r.r(y + 20, y + num(L.h, 500) - 20)} w={r.r(100, 220)} h={10} r={5} fill={col(L.waveColor, '#FFFFFF')} k={k + 'w' + j} shadow={false} opacity={0.5} />;
          })}
        </g>
      );
    }
    case 'ground':
      return (
        <g>
          <Rect x={-40} y={num(L.y, G)} w={W + 80} h={H - num(L.y, G) + 40} r={0} fill={col(L.color, '#8CC07E')} k={k} shadow={false} />
          {L.edge ? <Rect x={-40} y={num(L.y, G) - 10} w={W + 80} h={30} r={0} fill={col(L.edge, '#6FA765')} k={k + 'e'} /> : null}
        </g>
      );
    case 'wall':
      return <Rect x={-40} y={-40} w={W + 80} h={num(L.h, G) + 60} r={0} fill={col(L.color, '#EFE6D2')} k={k} shadow={false} wob={0} />;
    case 'floor':
      return (
        <g>
          <Rect x={-40} y={num(L.y, G)} w={W + 80} h={H - num(L.y, G) + 40} r={0} fill={col(L.color, '#C08A54')} k={k} shadow={false} />
          {Array.from({ length: 4 }, (_, j) => <Rect key={j} x={-40} y={num(L.y, G) + 70 + j * 120} w={W + 80} h={8} r={2} fill={shade(col(L.color, '#C08A54'), -0.12)} k={k + j} shadow={false} />)}
        </g>
      );
    case 'trees': {
      const base = num(L.base, G);
      const [s0, s1] = rng2(L.size, [0.8, 1.2]);
      const cs = cols(L.colors, ['#5E9C63', '#4E8A55']);
      const kind = String(L.kind ?? 'round');
      const n = num(L.n, 4);
      return (
        <g>
          {Array.from({ length: n }, (_, j) => {
            const x = ((j + 0.5) / n) * W + R.r(-60, 60);
            const s = R.r(s0, s1);
            const c = R.pick(cs);
            return kind === 'pine' ? pineTree(x, base, s, c, k + j) : kind === 'palm' ? palmTree(x, base, s, c, k + j) : roundTree(x, base, s, c, k + j);
          })}
        </g>
      );
    }
    case 'buildings': {
      const base = num(L.base, G);
      const [h0, h1] = rng2(L.h, [450, 950]);
      const cs = cols(L.colors, ['#6C8BA8', '#8AA1B5', '#5C7896']);
      const n = num(L.n, 6);
      const lit = !!L.lit;
      return (
        <g>
          {Array.from({ length: n }, (_, j) => {
            const w = W / n + 20;
            const x = -30 + j * (W / n) + R.r(-10, 10);
            const h = R.r(h0, h1);
            return (
              <g key={j}>
                <Rect x={x} y={base - h} w={w - 14} h={h} r={4} fill={R.pick(cs)} k={k + j} />
                {Array.from({ length: Math.floor(h / 110) }, (_, m) => (
                  <Rect key={m} x={x + 18} y={base - h + 36 + m * 110} w={w - 50} h={42} r={4} fill={lit ? (R.f() < 0.6 ? '#FFE27A' : '#3D4F70') : '#D9EEF5'} k={k + j + 'w' + m} shadow={false} detail />
                ))}
              </g>
            );
          })}
        </g>
      );
    }
    case 'houses': {
      const base = num(L.base, G - 40);
      const s = num(L.s, 0.9);
      const walls = cols(L.walls, ['#F2D7A6', '#E8B341', '#F4F0E6', '#8FB7A6']);
      const roofs = cols(L.roofs, ['#B5583F', '#7A4E2D', '#2B3A55']);
      const n = num(L.n, 3);
      return (
        <g>
          {Array.from({ length: n }, (_, j) => {
            const x = ((j + 0.5) / n) * W + R.r(-30, 30);
            const wall = R.pick(walls);
            return (
              <g key={j}>
                <Rect x={x - 130 * s} y={base - 240 * s} w={260 * s} h={240 * s} r={6} fill={wall} k={k + j + 'w'} />
                <Poly p={[[x - 160 * s, base - 230 * s], [x, base - 380 * s], [x + 160 * s, base - 230 * s]]} fill={R.pick(roofs)} k={k + j + 'r'} />
                <Rect x={x - 30 * s} y={base - 130 * s} w={60 * s} h={130 * s} r={6} fill={shade(wall, -0.35)} k={k + j + 'd'} />
                <Rect x={x - 105 * s} y={base - 190 * s} w={55 * s} h={55 * s} r={6} fill={L.lit ? '#FFE27A' : '#BFE3EC'} k={k + j + 'wi'} shadow={false} />
              </g>
            );
          })}
        </g>
      );
    }
    case 'window': {
      const x = num(L.x, 640);
      const y = num(L.y, 300);
      const w = num(L.w, 360);
      const h = num(L.h, 460);
      return (
        <g>
          <Rect x={x} y={y} w={w} h={h} r={10} fill={col(L.frame, '#F6F0E2')} k={k} />
          <Rect x={x + 18} y={y + 18} w={w - 36} h={h - 36} r={6} fill={col(L.sky, '#BFE3EC')} k={k + 's'} shadow={false} />
          <Rect x={x + w / 2 - 6} y={y + 18} w={12} h={h - 36} r={2} fill={col(L.frame, '#F6F0E2')} k={k + 'v'} shadow={false} />
        </g>
      );
    }
    case 'shelves': {
      const x = num(L.x, 40);
      const y = num(L.y, 500);
      const w = num(L.w, 1000);
      const rows = num(L.rows, 4);
      const cs = cols(L.colors, ['#E8364F', '#FFC93C', '#4C8DF0', '#3CC27A', '#FF8A5B']);
      return (
        <g>
          {Array.from({ length: rows }, (_, j) => (
            <g key={j}>
              <Rect x={x} y={y + j * 170 + 120} w={w} h={18} r={4} fill={col(L.color, '#8A5B34')} k={k + 'sh' + j} />
              {Array.from({ length: Math.floor(w / 70) }, (_, m) => (
                <Rect key={m} x={x + 10 + m * 70} y={y + j * 170 + R.r(20, 50)} w={50} h={R.r(60, 100)} r={6} fill={R.pick(cs)} k={k + j + 'i' + m} />
              ))}
            </g>
          ))}
        </g>
      );
    }
    case 'lanterns': {
      const y = num(L.y, 500);
      const cs = cols(L.colors, ['#E8364F', '#FFB23F', '#FF6B2C']);
      const n = num(L.n, 8);
      return (
        <g>
          <path d={`M-40,${y} Q${W / 2},${y + 80} ${W + 40},${y}`} stroke="#2B2220" strokeWidth={4} fill="none" />
          {Array.from({ length: n }, (_, j) => {
            const x = ((j + 0.5) / n) * W;
            const yy = y + 80 * (1 - Math.pow((x - W / 2) / (W / 2), 2)) * 0.5 + 20;
            const sw = Math.sin(frame / 20 + j) * 4;
            return <Ell key={j} cx={x + sw} cy={yy + 30} rx={34} ry={42} fill={R.pick(cs)} k={k + j} />;
          })}
        </g>
      );
    }
    case 'road': {
      const y = num(L.y, G);
      return (
        <g>
          <Rect x={-40} y={y} w={W + 80} h={H - y + 40} r={0} fill={col(L.color, '#6E6E6A')} k={k} shadow={false} />
          {L.lines !== false && [0, 1, 2, 3].map((j) => <Rect key={j} x={40 + j * 280 - ((frame * 6) % 280)} y={y + 260} w={150} h={18} r={6} fill="#F6F0E2" k={k + j} shadow={false} />)}
        </g>
      );
    }
    case 'rails': {
      const y = num(L.y, G + 120);
      return (
        <g>
          {Array.from({ length: 14 }, (_, j) => <Rect key={j} x={j * 82 - 10} y={y - 16} w={30} h={70} r={4} fill="#6B4A2B" k={k + 's' + j} shadow={false} />)}
          <Rect x={-40} y={y} w={W + 80} h={10} r={3} fill="#9AA3AB" k={k + 'r1'} />
          <Rect x={-40} y={y + 30} w={W + 80} h={10} r={3} fill="#9AA3AB" k={k + 'r2'} />
        </g>
      );
    }
    case 'bridge': {
      const y = num(L.y, 1050);
      const c = col(L.color, '#B5583F');
      return (
        <g>
          <Rect x={-40} y={y} w={W + 80} h={36} r={4} fill={c} k={k} />
          <path d={`M-40,${y + 36} Q${W / 2},${y + 260} ${W + 40},${y + 36}`} stroke={c} strokeWidth={22} fill="none" />
          {Array.from({ length: 10 }, (_, j) => <Rect key={j} x={j * 115} y={y - 60} w={10} h={60} r={3} fill={c} k={k + 'p' + j} />)}
        </g>
      );
    }
    case 'boats': {
      const y = num(L.y, 1250);
      return (
        <g>
          {Array.from({ length: num(L.n, 2) }, (_, j) => {
            const x = R.r(120, 960) + Math.sin(frame / 30 + j) * 10;
            const c = R.pick(['#8A5B34', '#E8364F', '#2E8B8B', '#F4F0E6']);
            return (
              <g key={j} transform={`translate(${x},${y + j * 90 + Math.sin(frame / 15 + j) * 4})`}>
                <Poly p={[[-110, 0], [110, 0], [80, 40], [-80, 40]]} fill={c} k={k + j} />
                <Rect x={-6} y={-130} w={10} h={130} r={3} fill="#5B3D24" k={k + j + 'm'} />
                <Poly p={[[6, -125], [90, -30], [6, -30]]} fill="#F6F0E2" k={k + j + 's'} />
              </g>
            );
          })}
        </g>
      );
    }
    case 'waterfall': {
      const x = num(L.x, 420);
      const w = num(L.w, 240);
      const top = num(L.top, 300);
      const bottom = num(L.bottom, G);
      return (
        <g>
          <Rect x={x} y={top} w={w} h={bottom - top} r={20} fill="#9FD8F0" k={k} shadow={false} />
          {Array.from({ length: 8 }, (_, j) => <Rect key={j} x={x + 20 + j * (w / 8)} y={top + ((frame * 14 + j * 90) % (bottom - top))} w={8} h={120} r={4} fill="#FFFFFF" k={k + j} shadow={false} opacity={0.7} />)}
          <Ell cx={x + w / 2} cy={bottom} rx={w * 0.9} ry={50} fill="#FFFFFF" k={k + 'f'} shadow={false} opacity={0.8} />
        </g>
      );
    }
    case 'planet': {
      const x = num(L.x, 760);
      const y = num(L.y, 500);
      const r = num(L.r, 220);
      return (
        <g>
          <Ell cx={x} cy={y} rx={r} ry={r} fill={col(L.color, '#4C8DF0')} k={k} />
          {L.land ? <Poly p={[[x - r * 0.5, y - r * 0.3], [x, y - r * 0.6], [x + r * 0.3, y - r * 0.1], [x - r * 0.1, y + r * 0.3]]} fill="#3CC27A" k={k + 'l'} shadow={false} /> : null}
          {L.ring ? <ellipse cx={x} cy={y} rx={r * 1.7} ry={r * 0.35} fill="none" stroke="#F6D27A" strokeWidth={14} opacity={0.8} /> : null}
        </g>
      );
    }
    case 'stage': {
      const n = num(L.n, 5);
      return (
        <g>
          {Array.from({ length: n }, (_, j) => {
            const x = ((j + 0.5) / n) * W;
            const sw = Math.sin(frame / 25 + j) * 120;
            return <path key={j} d={`M${x},0 L${x + sw - 140},${G} L${x + sw + 140},${G} Z`} fill={R.pick(['#FFE27A', '#F27BA0', '#7FB3D8', '#A374E8'])} opacity={0.22} />;
          })}
          <Rect x={-40} y={G - 120} w={W + 80} h={140} r={0} fill={col(L.color, '#2B2220')} k={k} />
        </g>
      );
    }
    case 'frames': {
      const y = num(L.y, 450);
      const n = num(L.n, 3);
      return (
        <g>
          {Array.from({ length: n }, (_, j) => {
            const x = 80 + j * ((W - 160) / n);
            const w = (W - 160) / n - 50;
            return (
              <g key={j}>
                <Rect x={x} y={y} w={w} h={w * 1.2} r={6} fill={col(L.frame, '#C9A04A')} k={k + j} />
                <Rect x={x + 20} y={y + 20} w={w - 40} h={w * 1.2 - 40} r={4} fill={R.pick(['#7FB3D8', '#E8B341', '#8CC07E', '#F27BA0'])} k={k + j + 'a'} shadow={false} />
              </g>
            );
          })}
        </g>
      );
    }
    case 'rocks':
      return (
        <g>
          {Array.from({ length: num(L.n, 5) }, (_, j) => (
            <Ell key={j} cx={R.r(0, W)} cy={num(L.base, G) + R.r(-10, 30)} rx={R.r(40, 110)} ry={R.r(30, 70)} fill={shade(col(L.color, '#8A847A'), R.r(-0.1, 0.1))} k={k + j} />
          ))}
        </g>
      );
    case 'flowers': {
      const [a, b] = rng2(L.y, [G + 40, H - 80]);
      const cs = cols(L.colors, ['#F27BA0', '#FFD23F', '#FFFFFF', '#A374E8']);
      return (
        <g>
          {Array.from({ length: num(L.n, 18) }, (_, j) => (
            <Ell key={j} cx={R.r(0, W)} cy={R.r(a, b)} rx={R.r(14, 26)} ry={R.r(12, 20)} fill={R.pick(cs)} k={k + j} shadow={false} />
          ))}
        </g>
      );
    }
    case 'rect':
      return <Rect x={num(L.x, 0)} y={num(L.y, 0)} w={num(L.w, 100)} h={num(L.h, 100)} r={num(L.r, 8)} fill={col(L.fill, '#CCCCCC')} k={k} shadow={L.shadow !== false} />;
    case 'ellipse':
      return <Ell cx={num(L.cx, 540)} cy={num(L.cy, 900)} rx={num(L.rx, 100)} ry={num(L.ry, 100)} fill={col(L.fill, '#CCCCCC')} k={k} shadow={L.shadow !== false} />;
    case 'poly': {
      const p = Array.isArray(L.p) ? (L.p as unknown[]).filter((q): q is Pt => Array.isArray(q) && q.length === 2 && typeof q[0] === 'number' && typeof q[1] === 'number') : [];
      return p.length >= 3 ? <Poly p={p} fill={col(L.fill, '#CCCCCC')} k={k} shadow={L.shadow !== false} /> : null;
    }
    default:
      return null;
  }
};

export const SceneDraw: React.FC<{ spec: SceneSpec; seed?: string }> = ({ spec, seed = '' }) => {
  const frame = useCurrentFrame();
  const G = num(spec.ground, 1360);
  return (
    <g>
      {(spec.layers ?? []).slice(0, 60).map((L, i) => (
        <LayerView key={i} L={L} i={i} seed={seed} G={G} frame={frame} />
      ))}
    </g>
  );
};

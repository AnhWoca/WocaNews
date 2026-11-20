import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Ell, Poly, Rect } from '../components/Piece';
import { EZ, clamp, Pt } from '../lib/kit';

/**
 * ĐOẠN HOẠT HÌNH MINH HỌA (vẽ bằng code, hài nhẹ) chen vào tin sau câu nổi bật — pipeline/cutscenes.py chọn mẫu + dừng giọng.
 * Khung 1080x1920, mỗi đoạn ~3 s. Không chữ (trừ nhãn nhỏ "Minh họa"), không người thật, không logo.
 */
import { CutSpec, SpecCut } from './CutsceneSpec';

export type Cut = {
  start: number;
  end: number;
  tpl: string;
  seed?: number;
  spec?: CutSpec | null;
  /** tốc độ phát mẫu (hook mở đầu co giãn cho vừa 5–7 s) */
  rate?: number;
  /** chữ tóm tắt to trên cảnh (hook mở đầu) */
  caption?: string | null;
  /** thuộc chuỗi hook mở đầu: cảnh i / n — chỉ mở mống mắt ở cảnh đầu, đóng ở cảnh cuối, giữa các cảnh là cú cắt nhanh */
  intro?: { i: number; n: number };
};
type P = { f: number; D: number; W: number; H: number };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ramp = (f: number, a: number, b: number) => clamp((f - a) / Math.max(1, b - a));
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** rung khung khi va chạm: biên độ giảm dần trong `len` khung từ `at` */
const shake = (f: number, at: number, amp = 26, len = 14) => {
  const k = f - at;
  if (k < 0 || k > len) return { x: 0, y: 0 };
  const a = amp * (1 - k / len);
  return { x: Math.sin(k * 2.9) * a, y: Math.cos(k * 3.7) * a };
};
const star = (cx: number, cy: number, r: number, n = 10, inner = 0.5, rot = 0): Pt[] =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI * i) / n + rot;
    const rr = i % 2 ? r * inner : r;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as Pt;
  });

const Sky: React.FC<{ top: string; bottom: string; W: number; H: number; id: string }> = ({ top, bottom, W, H, id }) => (
  <>
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={top} />
        <stop offset="100%" stopColor={bottom} />
      </linearGradient>
    </defs>
    <rect width={W} height={H} fill={`url(#${id})`} />
  </>
);
/** Nổ kiểu truyện tranh: sao nhiều cánh đỏ-cam-vàng phình ra rồi tan thành khói. */
const Boom: React.FC<{ x: number; y: number; t: number; s?: number; k: string }> = ({ x, y, t, s = 1, k }) => {
  if (t <= 0 || t > 1.4) return null;
  const g = EZ.back(clamp(t * 2.2)) * s;
  const fade = 1 - clamp((t - 0.7) / 0.7);
  return (
    <g opacity={fade}>
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2 + 0.4;
        const d = 120 * s + t * 260 * s;
        return <Ell key={i} cx={x + Math.cos(a) * d} cy={y + Math.sin(a) * d * 0.7 - t * 120} rx={70 * s * (0.6 + t)} ry={60 * s * (0.6 + t)} fill="#8E8A86" k={k + 'sm' + i} shadow={false} />;
      })}
      <Poly p={star(x, y, 260 * g, 12, 0.55, t)} fill="#E8364F" k={k + 'b1'} />
      <Poly p={star(x, y, 190 * g, 10, 0.55, -t)} fill="#FF8A1F" k={k + 'b2'} shadow={false} />
      <Poly p={star(x, y, 110 * g, 9, 0.6, t * 2)} fill="#FFE14D" k={k + 'b3'} shadow={false} />
    </g>
  );
};
const Flash: React.FC<{ f: number; at: number; W: number; H: number }> = ({ f, at, W, H }) =>
  f >= at && f < at + 5 ? <rect width={W} height={H} fill="#FFFFFF" opacity={0.75 * (1 - (f - at) / 5)} /> : null;
const Stars: React.FC<{ x: number; y: number; f: number; k: string }> = ({ x, y, f, k }) => (
  <g>
    {[0, 1, 2].map((i) => {
      const a = f / 6 + (i * Math.PI * 2) / 3;
      return <Poly key={i} p={star(x + Math.cos(a) * 90, y + Math.sin(a) * 30, 26, 5, 0.45)} fill="#FFD23F" k={k + i} />;
    })}
  </g>
);

/* ---------------- 1. tên lửa bắn nổ xe tăng (xe tăng giơ cờ trắng) */
const Tank: React.FC<{ x: number; y: number; burnt: boolean; turretUp: number; k: string }> = ({ x, y, burnt, turretUp, k }) => {
  const c = burnt ? '#3B3632' : '#6B7B3A';
  const c2 = burnt ? '#26221F' : '#55632C';
  return (
    <g transform={`translate(${x},${y})`}>
      <Rect x={-210} y={40} w={420} h={80} r={40} fill="#2B2724" k={k + 'tr'} />
      {[-150, -75, 0, 75, 150].map((dx, i) => <Ell key={i} cx={dx} cy={80} rx={30} ry={30} fill="#5A544E" k={k + 'w' + i} shadow={false} />)}
      <Rect x={-190} y={-20} w={380} h={70} r={18} fill={c} k={k + 'hull'} />
      <g transform={`translate(0,${-turretUp * 520}) rotate(${turretUp * 540})`}>
        <Rect x={-90} y={-90} w={180} h={80} r={30} fill={c2} k={k + 'tu'} />
        <Rect x={-300} y={-66} w={220} h={26} r={12} fill={c2} k={k + 'gun'} />
      </g>
    </g>
  );
};
const MissileStrike: React.FC<P> = ({ f, W, H }) => {
  const hit = 38;
  const sh = shake(f, hit, 34, 18);
  const tm = ramp(f, 4, hit);
  const mx = lerp(-160, W * 0.66, EZ.io(tm));
  const my = lerp(520, 1260, tm * tm);
  const ang = (Math.atan2(1500 * tm - 0 + 1, 1300) * 180) / Math.PI + 18;
  const flag = ramp(f, hit + 34, hit + 46);
  return (
    <g transform={`translate(${sh.x},${sh.y})`}>
      <Sky top="#F3C27A" bottom="#F7E3B5" W={W} H={H} id="ms-sky" />
      <Ell cx={W * 0.2} cy={420} rx={90} ry={90} fill="#FFF3C4" k="ms-sun" shadow={false} />
      <Poly p={[[0, 1330], [260, 1250], [560, 1310], [860, 1240], [W, 1300], [W, H], [0, H]]} fill="#E2B56A" k="ms-dune" />
      <Rect x={0} y={1400} w={W} h={H - 1400} r={0} fill="#D39E52" k="ms-gr" shadow={false} />
      <Tank x={W * 0.68} y={1290} burnt={f >= hit} turretUp={EZ.o3(ramp(f, hit, hit + 30)) * (f < hit + 30 ? 1 : 1)} k="ms-tank" />
      {/* cờ trắng thò ra (hài) */}
      {flag > 0 && (
        <g transform={`translate(${W * 0.68},${1270 - 120 * EZ.back(flag)})`}>
          <Rect x={-4} y={0} w={8} h={130} r={3} fill="#5A4636" k="ms-pole" />
          <Poly p={[[4, 4], [84 + Math.sin(f / 3) * 8, 18], [4, 52]]} fill="#FFFFFF" k="ms-flag" />
        </g>
      )}
      {/* tên lửa + vệt khói */}
      {f < hit &&
        Array.from({ length: 10 }, (_, i) => {
          const tt = Math.max(0, tm - i * 0.04);
          return <Ell key={i} cx={lerp(-160, W * 0.66, EZ.io(tt)) - 40} cy={lerp(520, 1260, tt * tt)} rx={26 + i * 5} ry={22 + i * 4} fill="#F4F0E6" k={'ms-tr' + i} shadow={false} />;
        })}
      {f < hit && (
        <g transform={`translate(${mx},${my}) rotate(${ang})`}>
          <Rect x={-90} y={-22} w={170} h={44} r={20} fill="#D9DCE2" k="ms-m" />
          <Poly p={[[80, -22], [130, 0], [80, 22]]} fill="#E8364F" k="ms-nose" />
          <Poly p={[[-90, -22], [-120, -54], [-60, -22]]} fill="#E8364F" k="ms-f1" />
          <Poly p={[[-90, 22], [-120, 54], [-60, 22]]} fill="#E8364F" k="ms-f2" />
          <Poly p={star(-110, 0, 30 + (f % 3) * 6, 6, 0.5)} fill="#FF8A1F" k="ms-fire" shadow={false} />
        </g>
      )}
      <Boom x={W * 0.66} y={1230} t={(f - hit) / 30} s={1.3} k="ms-boom" />
    </g>
  );
};

/* ---------------- 2. đấu súng sau bao cát (mũ sắt bị bắn bay) */
const Soldier: React.FC<{ x: number; y: number; dir: 1 | -1; pop: number; helmetOff: number; f: number; k: string; fire: boolean }> = ({ x, y, dir, pop, helmetOff, f, k, fire }) => (
  <g transform={`translate(${x},${y - pop * 90}) scale(${dir},1)`}>
    <Rect x={30} y={-14} w={200} h={22} r={8} fill="#2B2724" k={k + 'gun'} />
    {fire && <Poly p={star(250, -3, 44 + (f % 2) * 14, 7, 0.45)} fill="#FFD23F" k={k + 'mz'} shadow={false} />}
    <Ell cx={0} cy={0} rx={62} ry={66} fill="#E9B98F" k={k + 'face'} />
    <Ell cx={22} cy={-6} rx={9} ry={11} fill="#2B2220" k={k + 'eye'} shadow={false} />
    <g transform={`translate(${helmetOff * -120},${-helmetOff * 380}) rotate(${helmetOff * -420})`}>
      <Poly p={[[-74, -20], [-66, -70], [-20, -100], [30, -100], [70, -70], [78, -20]]} fill="#5E7A3A" k={k + 'hel'} />
    </g>
  </g>
);
const Gunfight: React.FC<P> = ({ f, W, H }) => {
  const shots = [8, 16, 26, 34, 44, 52, 62, 72];
  const hitAt = 56;
  const sh = shake(f, hitAt, 14, 10);
  return (
    <g transform={`translate(${sh.x},${sh.y})`}>
      <Sky top="#9CB8C9" bottom="#D9E4E8" W={W} H={H} id="gf-sky" />
      <Poly p={[[0, 1200], [W * 0.5, 1150], [W, 1200], [W, H], [0, H]]} fill="#8A9A5B" k="gf-gr" />
      {/* lính trái + phải nấp sau bao cát, thò lên bắn xen kẽ */}
      <Soldier x={190} y={1150} dir={1} pop={Math.sin(f / 5) > 0 ? 1 : 0.3} helmetOff={0} f={f} k="gf-a" fire={shots.some((s) => f >= s && f < s + 3 && s % 2 === 0)} />
      <Soldier x={W - 190} y={1150} dir={-1} pop={f > hitAt ? 0.15 : Math.sin(f / 5 + 2) > 0 ? 1 : 0.3} helmetOff={EZ.o3(ramp(f, hitAt, hitAt + 22))} f={f} k="gf-b" fire={shots.some((s) => f >= s && f < s + 3 && s % 2 === 1) && f < hitAt} />
      {[0, 1].map((side) =>
        Array.from({ length: 4 }, (_, i) => (
          <Ell key={side + '-' + i} cx={side ? W - 320 + (i % 2) * 200 - 100 : 140 + (i % 2) * 200} cy={1230 + Math.floor(i / 2) * -60} rx={110} ry={44} fill="#C8A86A" k={'gf-sb' + side + i} />
        )),
      )}
      {/* đạn bay (vệt) */}
      {shots.map((s, i) => {
        const tt = (f - s) / 10;
        if (tt < 0 || tt > 1) return null;
        const l2r = i % 2 === 0;
        const x = l2r ? lerp(440, W - 260, tt) : lerp(W - 440, 260, tt);
        const y = 1060 + (rnd(i) - 0.5) * 80 - (l2r ? 0 : 0);
        return <Rect key={i} x={x - 50} y={y} w={100} h={10} r={5} fill="#FFE14D" k={'gf-bl' + i} shadow={false} />;
      })}
      {f >= hitAt && f < hitAt + 30 && <Stars x={W - 190} y={1000} f={f} k="gf-st" />}
    </g>
  );
};

/* ---------------- 3. hai ô tô va chạm */
const CarSide: React.FC<{ x: number; y: number; color: string; dir: 1 | -1; squash: number; k: string }> = ({ x, y, color, dir, squash, k }) => (
  <g transform={`translate(${x},${y}) scale(${dir * (1 - squash * 0.18)},${1 + squash * 0.08})`}>
    <Rect x={-200} y={-70} w={400} h={110} r={34} fill={color} k={k + 'b'} />
    <Rect x={-110} y={-150} w={210} h={96} r={30} fill={color} k={k + 't'} />
    <Rect x={-90} y={-134} w={80} h={62} r={10} fill="#BFE3EC" k={k + 'w1'} shadow={false} />
    <Rect x={6} y={-134} w={80} h={62} r={10} fill="#BFE3EC" k={k + 'w2'} shadow={false} />
    <Ell cx={-120} cy={44} rx={50} ry={50} fill="#2B2220" k={k + 'l'} />
    <Ell cx={120} cy={44} rx={50} ry={50} fill="#2B2220" k={k + 'r'} />
    <Ell cx={190} cy={-30} rx={16} ry={14} fill="#FFE14D" k={k + 'hl'} shadow={false} />
  </g>
);
const CarCrash: React.FC<P> = ({ f, W, H }) => {
  const hit = 34;
  const sh = shake(f, hit, 30, 16);
  const appr = EZ.i2(ramp(f, 0, hit));
  const back = EZ.o3(ramp(f, hit, hit + 18));
  const xa = f < hit ? lerp(-260, W / 2 - 205, appr) : W / 2 - 205 - back * 120;
  const xb = f < hit ? lerp(W + 260, W / 2 + 205, appr) : W / 2 + 205 + back * 120;
  const sq = f >= hit ? 1 - clamp((f - hit) / 10) * 0.6 : 0;
  const hub = ramp(f, hit + 4, 90);
  return (
    <g transform={`translate(${sh.x},${sh.y})`}>
      <Sky top="#8FC3E8" bottom="#D6ECF7" W={W} H={H} id="cc-sky" />
      {[0, 1, 2, 3].map((i) => <Rect key={i} x={i * 290 - 30} y={760 - (i % 2) * 120} w={220} h={520 + (i % 2) * 120} r={6} fill={['#C9D3DE', '#AFC0CF', '#BFCBD8', '#A9BBCB'][i]} k={'cc-bd' + i} shadow={false} />)}
      <Rect x={0} y={1260} w={W} h={H - 1260} r={0} fill="#4A4F57" k="cc-road" shadow={false} />
      {[0, 1, 2, 3, 4].map((i) => <Rect key={i} x={i * 240 + 30} y={1420} w={140} h={18} r={9} fill="#F4F0E6" k={'cc-ln' + i} shadow={false} />)}
      <CarSide x={xa} y={1300} color="#E8364F" dir={1} squash={sq} k="cc-a" />
      <CarSide x={xb} y={1300} color="#2E6FD6" dir={-1} squash={sq} k="cc-b" />
      {f >= hit && <Poly p={star(W / 2, 1250, 150 * EZ.back(ramp(f, hit, hit + 8)), 9, 0.5)} fill="#FFE14D" k="cc-bang" />}
      {f >= hit + 8 && <Stars x={W / 2} y={1050} f={f} k="cc-st" />}
      {/* ốp bánh lăn đi */}
      {hub > 0 && (
        <g transform={`translate(${W / 2 + hub * 520},${1350 - Math.abs(Math.sin(hub * 9)) * 80 * (1 - hub)}) rotate(${hub * 900})`}>
          <Ell cx={0} cy={0} rx={34} ry={34} fill="#C8CDD4" k="cc-hub" />
          <Rect x={-30} y={-5} w={60} h={10} r={5} fill="#8E98AB" k="cc-hub2" shadow={false} />
        </g>
      )}
      {f >= hit &&
        [0, 1, 2].map((i) => (
          <Ell key={i} cx={W / 2 + (i - 1) * 90} cy={1180 - (f - hit) * 4 - i * 30} rx={60 + (f - hit)} ry={50 + (f - hit) * 0.8} fill="#9A9692" k={'cc-sm' + i} shadow={false} opacity={clamp(1 - (f - hit) / 50)} />
        ))}
    </g>
  );
};

/* ---------------- 4. CSGT đuổi xe */
const PoliceChase: React.FC<P> = ({ f, W, H }) => {
  const stop = 66;
  const speed = f < stop ? 1 : clamp(1 - (f - stop) / 10);
  const scroll = (f * 38 * Math.min(1, speed + 0.2)) % 260;
  const gap = lerp(560, 300, EZ.io(ramp(f, 0, stop)));
  const lightOn = Math.floor(f / 4) % 2 === 0;
  return (
    <g>
      <Sky top="#6FA8DC" bottom="#CFE6F5" W={W} H={H} id="pc-sky" />
      {Array.from({ length: 6 }, (_, i) => {
        const x = ((i * 260 - f * 12) % (W + 260) + W + 260) % (W + 260) - 200;
        return <Rect key={i} x={x} y={820 - (i % 3) * 90} w={180} h={480 + (i % 3) * 90} r={6} fill={['#9FB3C8', '#B7C6D6', '#8EA4BB'][i % 3]} k={'pc-bd' + i} shadow={false} />;
      })}
      <Rect x={0} y={1260} w={W} h={H - 1260} r={0} fill="#4A4F57" k="pc-road" shadow={false} />
      {Array.from({ length: 6 }, (_, i) => <Rect key={i} x={i * 260 - scroll} y={1440} w={150} h={18} r={9} fill="#F4F0E6" k={'pc-ln' + i} shadow={false} />)}
      {/* vệt tốc độ */}
      {f < stop && [0, 1, 2, 3].map((i) => <Rect key={i} x={((i * 300 - f * 60) % W + W) % W} y={1180 + i * 40} w={160} h={8} r={4} fill="#FFFFFF" k={'pc-sp' + i} shadow={false} opacity={0.6} />)}
      <CarSide x={W / 2 + gap / 2 + 40} y={1320} color="#E8B341" dir={1} squash={0} k="pc-car" />
      <g>
        <CarSide x={W / 2 - gap / 2 - 60} y={1320} color="#F4F0E6" dir={1} squash={0} k="pc-pol" />
        <Rect x={W / 2 - gap / 2 - 260} y={1270} w={400} h={22} r={8} fill="#2E6FD6" k="pc-stripe" shadow={false} />
        <Rect x={W / 2 - gap / 2 - 110} y={1150} w={44} h={26} r={8} fill={lightOn ? '#E8364F' : '#7A1E2A'} k="pc-l1" shadow={false} />
        <Rect x={W / 2 - gap / 2 - 62} y={1150} w={44} h={26} r={8} fill={lightOn ? '#1F3A7A' : '#4C8DF6'} k="pc-l2" shadow={false} />
        <Ell cx={W / 2 - gap / 2 - 64} cy={1160} rx={130} ry={60} fill={lightOn ? '#E8364F' : '#4C8DF6'} k="pc-glow" shadow={false} opacity={0.18} />
      </g>
      {f >= stop + 4 && <Poly p={star(W / 2 + gap / 2 + 40, 1100, 70 * EZ.back(ramp(f, stop + 4, stop + 12)), 8, 0.5)} fill="#FFD23F" k="pc-ex" />}
      {f >= stop + 4 && <Rect x={W / 2 + gap / 2 + 34} y={1052} w={12} h={60} r={6} fill="#E8364F" k="pc-ex1" shadow={false} />}
      {f >= stop + 4 && <Ell cx={W / 2 + gap / 2 + 40} cy={1128} rx={8} ry={8} fill="#E8364F" k="pc-ex2" shadow={false} />}
    </g>
  );
};

/* ---------------- 5. mưa tiền */
const Note: React.FC<{ k: string }> = ({ k }) => (
  <g>
    <Rect x={-80} y={-40} w={160} h={80} r={8} fill="#4CAF6E" k={k + 'n'} />
    <Ell cx={0} cy={0} rx={24} ry={24} fill="#8FD9A8" k={k + 'c'} shadow={false} />
  </g>
);
const MoneyRain: React.FC<P> = ({ f, W, H }) => (
  <g>
    <Sky top="#1E2A44" bottom="#2E4A6B" W={W} H={H} id="mr-sky" />
    {Array.from({ length: 10 }, (_, i) => <Rect key={i} x={i * 120 - 20} y={300 + (i % 4) * 30} w={4} h={1100} r={2} fill="#FFFFFF" k={'mr-ray' + i} shadow={false} opacity={0.05} />)}
    {/* đống xu cao dần */}
    {Array.from({ length: Math.floor(ramp(f, 10, 80) * 9) }, (_, i) => (
      <g key={i}>
        <Ell cx={W / 2 + ((i % 3) - 1) * 150} cy={1500 - Math.floor(i / 3) * 34} rx={70} ry={22} fill="#E9A800" k={'mr-c' + i} />
        <Ell cx={W / 2 + ((i % 3) - 1) * 150} cy={1494 - Math.floor(i / 3) * 34} rx={70} ry={22} fill="#FFC23F" k={'mr-cc' + i} shadow={false} />
      </g>
    ))}
    {Array.from({ length: 22 }, (_, i) => {
      const t0 = rnd(i) * 40;
      const tt = (f - t0) / 50;
      if (tt < 0 || tt > 1.2) return null;
      const x = rnd(i + 7) * W + Math.sin(f / 7 + i) * 60;
      const y = lerp(-100, 1500, tt);
      return (
        <g key={i} transform={`translate(${x},${y}) rotate(${Math.sin(f / 5 + i) * 35}) scale(${0.8 + rnd(i + 3) * 0.6},${0.6 + Math.abs(Math.sin(f / 4 + i)) * 0.5})`}>
          <Note k={'mr-n' + i} />
        </g>
      );
    })}
  </g>
);

/* ---------------- 6–7. chứng khoán lao dốc / tăng vọt */
const Chart: React.FC<P & { up: boolean }> = ({ f, W, H, up }) => {
  const pts: Array<[number, number]> = up
    ? [[120, 1300], [260, 1220], [380, 1260], [520, 1080], [650, 1120], [790, 860], [900, 620]]
    : [[120, 760], [260, 820], [380, 760], [520, 900], [640, 860], [760, 1180], [860, 1560]];
  const prog = EZ.io(ramp(f, 4, 56));
  const n = 1 + prog * (pts.length - 1);
  const whole = Math.floor(n);
  const fr = n - whole;
  const shown = pts.slice(0, whole);
  if (whole < pts.length) {
    const a = pts[whole - 1];
    const b = pts[whole];
    shown.push([lerp(a[0], b[0], fr), lerp(a[1], b[1], fr)]);
  }
  const tip = shown[shown.length - 1];
  const crashAt = 58;
  const sh = up ? { x: 0, y: 0 } : shake(f, crashAt, 22, 14);
  const col = up ? '#3FB37A' : '#E8364F';
  const thick = shown.flatMap(([x, y], i) => (i ? [[x, y]] : [[x, y]])) as Pt[];
  return (
    <g transform={`translate(${sh.x},${sh.y})`}>
      <Sky top="#101828" bottom="#1E2A44" W={W} H={H} id={up ? 'su-sky' : 'sd-sky'} />
      {Array.from({ length: 8 }, (_, i) => <Rect key={i} x={80} y={560 + i * 120} w={W - 160} h={3} r={1} fill="#FFFFFF" k={'ch-g' + i} shadow={false} opacity={0.08} />)}
      {Array.from({ length: 9 }, (_, i) => {
        const h = 60 + rnd(i + (up ? 3 : 9)) * 160;
        return <Rect key={i} x={120 + i * 95} y={1500 - h} w={40} h={h} r={4} fill={rnd(i + 1) > 0.5 ? '#3FB37A' : '#E8364F'} k={'ch-c' + i} shadow={false} opacity={0.25} />;
      })}
      {!up && <Rect x={0} y={1500} w={W} h={H - 1500} r={0} fill="#2A2522" k="sd-floor" shadow={false} />}
      <polyline points={thick.map((p) => p.join(',')).join(' ')} fill="none" stroke={col} strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" />
      {/* đầu mũi tên / tên lửa */}
      {up ? (
        <g transform={`translate(${tip[0] + (f > 56 ? (f - 56) * 6 : 0)},${tip[1] - (f > 56 ? (f - 56) * 26 : 0)}) rotate(-35)`}>
          <Rect x={-30} y={-80} w={60} h={130} r={26} fill="#F4F0E6" k="su-r" />
          <Poly p={[[-30, -60], [0, -130], [30, -60]]} fill="#E8364F" k="su-n" />
          <Poly p={star(0, 70, 36 + (f % 3) * 8, 6, 0.5)} fill="#FF8A1F" k="su-f" shadow={false} />
        </g>
      ) : (
        <g transform={`translate(${tip[0]},${tip[1]})`}>
          <Poly p={[[-50, -40], [50, -40], [0, 60]]} fill={col} k="sd-arrow" />
          {/* giọt mồ hôi */}
          {[0, 1].map((i) => <Ell key={i} cx={-90 + i * 180} cy={-120 + ((f * 4 + i * 30) % 80)} rx={14} ry={20} fill="#7FC8F8" k={'sd-sw' + i} shadow={false} />)}
        </g>
      )}
      {!up && f >= crashAt && (
        <g>
          <polyline points="700,1500 780,1560 740,1620 830,1700 800,1780" fill="none" stroke="#120F0D" strokeWidth={10} />
          {[0, 1, 2, 3].map((i) => <Ell key={i} cx={860 + (i - 1.5) * 120} cy={1480 - (f - crashAt) * 3} rx={50 + (f - crashAt) * 1.5} ry={40 + (f - crashAt)} fill="#8E8A86" k={'sd-d' + i} shadow={false} opacity={clamp(1 - (f - crashAt) / 30)} />)}
        </g>
      )}
      {up && f > 56 && Array.from({ length: 8 }, (_, i) => <Poly key={i} p={star(160 + rnd(i) * 760, 400 + rnd(i + 5) * 600, 20 + rnd(i + 2) * 20, 5, 0.45)} fill="#FFD23F" k={'su-s' + i} shadow={false} opacity={0.5 + 0.5 * Math.sin(f / 3 + i)} />)}
    </g>
  );
};

/* ---------------- 8. vàng lấp lánh */
const GoldShine: React.FC<P> = ({ f, W, H }) => {
  const bars: Array<[number, number]> = [[W / 2 - 170, 1420], [W / 2 + 10, 1420], [W / 2 - 80, 1300], [W / 2 - 170, 1180], [W / 2 + 10, 1180]];
  return (
    <g>
      <Sky top="#2A1E0A" bottom="#4A3410" W={W} H={H} id="gs-sky" />
      <g transform={`translate(${W / 2},1260) rotate(${f * 1.2})`}>
        {Array.from({ length: 14 }, (_, i) => <Poly key={i} p={[[0, 0], [Math.cos((i / 14) * Math.PI * 2) * 900, Math.sin((i / 14) * Math.PI * 2) * 900], [Math.cos(((i + 0.4) / 14) * Math.PI * 2) * 900, Math.sin(((i + 0.4) / 14) * Math.PI * 2) * 900]]} fill="#FFD84D" k={'gs-r' + i} shadow={false} opacity={0.12} />)}
      </g>
      {bars.map(([x, y], i) => {
        const t0 = 6 + i * 9;
        const tt = EZ.o3(ramp(f, t0, t0 + 10));
        if (f < t0) return null;
        return (
          <g key={i} transform={`translate(0,${(1 - tt) * -900})`}>
            <Poly p={[[x, y + 100], [x + 30, y], [x + 150, y], [x + 180, y + 100]]} fill="#E9A800" k={'gs-b' + i} />
            <Poly p={[[x + 34, y + 12], [x + 146, y + 12], [x + 156, y + 46], [x + 24, y + 46]]} fill="#FFE07A" k={'gs-h' + i} shadow={false} />
          </g>
        );
      })}
      {Array.from({ length: 10 }, (_, i) => {
        const tw = Math.max(0, Math.sin(f / 4 + i * 1.7));
        return <Poly key={i} p={star(W / 2 - 300 + rnd(i) * 600, 1000 + rnd(i + 4) * 500, 30 * tw + 4, 4, 0.25)} fill="#FFFFFF" k={'gs-sp' + i} shadow={false} />;
      })}
    </g>
  );
};

/* ---------------- 9. xe cứu hỏa dập lửa */
const Flame: React.FC<{ x: number; y: number; s: number; f: number; k: string }> = ({ x, y, s, f, k }) =>
  s <= 0.02 ? null : (
    <g transform={`translate(${x},${y}) scale(${s * (1 + Math.sin(f / 2 + x) * 0.08)})`}>
      <Poly p={[[-50, 0], [-40, -70], [-12, -40], [0, -120], [16, -50], [40, -80], [50, 0]]} fill="#FF6A1F" k={k + 'a'} />
      <Poly p={[[-26, 0], [-18, -40], [0, -70], [18, -36], [26, 0]]} fill="#FFD23F" k={k + 'b'} shadow={false} />
    </g>
  );
const FireTruck: React.FC<P> = ({ f, W, H }) => {
  const arrive = EZ.o3(ramp(f, 0, 34));
  const spray = ramp(f, 36, 60);
  const out = ramp(f, 50, 90);
  const tx = lerp(-460, 230, arrive);
  return (
    <g>
      <Sky top="#4B3A52" bottom="#B07A6A" W={W} H={H} id="ft-sky" />
      <Rect x={540} y={700} w={420} h={600} r={10} fill="#C98F6A" k="ft-b" />
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i}>
          <Rect x={580 + (i % 2) * 190} y={760 + Math.floor(i / 2) * 170} w={150} h={110} r={6} fill={out < 1 ? '#FFB347' : '#3B4A5A'} k={'ft-w' + i} shadow={false} />
          <Flame x={655 + (i % 2) * 190} y={800 + Math.floor(i / 2) * 170} s={1 - out} f={f} k={'ft-f' + i} />
        </g>
      ))}
      {out > 0 && [0, 1, 2].map((i) => <Ell key={i} cx={650 + i * 130} cy={680 - out * 200 - i * 30} rx={70 + out * 40} ry={50 + out * 30} fill="#E6E2DC" k={'ft-st' + i} shadow={false} opacity={0.7 * out} />)}
      <Rect x={0} y={1300} w={W} h={H - 1300} r={0} fill="#4A4F57" k="ft-road" shadow={false} />
      <g transform={`translate(${tx},1340)`}>
        <Rect x={-200} y={-150} w={330} h={160} r={18} fill="#E8364F" k="ft-body" />
        <Rect x={110} y={-200} w={130} h={210} r={18} fill="#E8364F" k="ft-cab" />
        <Rect x={140} y={-180} w={80} h={70} r={8} fill="#BFE3EC" k="ft-win" shadow={false} />
        <Rect x={-180} y={-190} w={280} h={20} r={6} fill="#C8CDD4" k="ft-lad" />
        <Ell cx={-120} cy={20} rx={46} ry={46} fill="#2B2220" k="ft-wl" />
        <Ell cx={150} cy={20} rx={46} ry={46} fill="#2B2220" k="ft-wr" />
        <Rect x={170} y={-222} w={40} h={20} r={6} fill={Math.floor(f / 4) % 2 ? '#4C8DF6' : '#FFFFFF'} k="ft-lt" shadow={false} />
      </g>
      {/* vòi nước */}
      {spray > 0 &&
        Array.from({ length: 14 }, (_, i) => {
          const tt = ((f * 0.06 + i / 14) % 1) * spray;
          const x = lerp(tx + 80, 760, tt);
          const y = 1160 - Math.sin(tt * Math.PI) * 420 + tt * -120;
          return <Ell key={i} cx={x} cy={y} rx={30} ry={22} fill="#7FC8F8" k={'ft-wa' + i} shadow={false} opacity={0.85} />;
        })}
    </g>
  );
};

/* ---------------- 10. búa tòa đập */
const GavelSlam: React.FC<P> = ({ f, W, H }) => {
  const hit = 32;
  const up = f < hit ? EZ.o3(ramp(f, 0, 22)) : 0;
  const down = f < hit ? EZ.i2(ramp(f, 22, hit)) : 1;
  const ang = f < hit ? 55 * (up - down) : 0;
  const sh = shake(f, hit, 30, 14);
  return (
    <g transform={`translate(${sh.x},${sh.y})`}>
      <Sky top="#3B2A20" bottom="#6B4A34" W={W} H={H} id="gv-sky" />
      {[0, 1, 2, 3].map((i) => <Rect key={i} x={120 + i * 240} y={420} w={70} h={900} r={10} fill="#8A6A4E" k={'gv-col' + i} shadow={false} opacity={0.5} />)}
      <Rect x={0} y={1380} w={W} h={H - 1380} r={0} fill="#4A3424" k="gv-desk" shadow={false} />
      <Rect x={W / 2 - 170} y={1300} w={340} h={90} r={14} fill="#8A5A3B" k="gv-block" />
      {f >= hit && [0, 1, 2].map((i) => <ellipse key={i} cx={W / 2} cy={1300} rx={(f - hit) * (30 + i * 12)} ry={(f - hit) * (7 + i * 3)} fill="none" stroke="#FFE14D" strokeWidth={8} opacity={clamp(1 - (f - hit) / 20)} />)}
      {/* giấy bay */}
      {f >= hit &&
        Array.from({ length: 6 }, (_, i) => {
          const tt = (f - hit) / 40;
          return (
            <g key={i} transform={`translate(${W / 2 + (i - 2.5) * 140 * (0.4 + tt)},${1250 - Math.sin(Math.min(1, tt) * Math.PI) * (260 + i * 30)}) rotate(${tt * 300 * (i % 2 ? 1 : -1)})`}>
              <Rect x={-50} y={-64} w={100} h={128} r={4} fill="#F4F0E6" k={'gv-p' + i} />
            </g>
          );
        })}
      {/* búa: điểm cầm ở đầu cán bên phải, cán nằm ngang, đầu búa đứng thẳng — xoay quanh điểm cầm, mặt búa chạm khối gỗ lúc đập */}
      <g transform={`translate(${W / 2 + 410},1190) rotate(${ang})`}>
        <Rect x={-370} y={-18} w={400} h={36} r={16} fill="#6B4430" k="gv-h" />
        <Rect x={-470} y={-110} w={120} h={220} r={30} fill="#8A5A3B" k="gv-head" />
        <Rect x={-480} y={-96} w={140} h={26} r={10} fill="#C8963E" k="gv-b1" />
        <Rect x={-480} y={70} w={140} h={26} r={10} fill="#C8963E" k="gv-b2" />
      </g>
      <Flash f={f} at={hit} W={W} H={H} />
    </g>
  );
};

/* ---------------- 11. xe tông cột đèn (cột cong gập, khói, sao quay) */
const CrashPole: React.FC<P> = ({ f, W, H }) => {
  const hit = 31;
  const sh = shake(f, hit, 32, 16);
  const px = W * 0.74;
  const appr = EZ.i2(ramp(f, 0, hit));
  const cx = f < hit ? lerp(-320, px - 230, appr) : px - 230 - EZ.o3(ramp(f, hit, hit + 10)) * 40;
  const sq = f >= hit ? 1 - clamp((f - hit) / 12) * 0.5 : 0;
  const bend = EZ.back(ramp(f, hit, hit + 14)) * 24; // độ cong gập của thân cột (độ)
  const swing = f >= hit ? Math.sin((f - hit) / 3) * 10 * (1 - ramp(f, hit, hit + 50)) : 0;
  return (
    <g transform={`translate(${sh.x},${sh.y})`}>
      <Sky top="#E98A5B" bottom="#F6D2A2" W={W} H={H} id="cp-sky" />
      {[0, 1, 2, 3].map((i) => <Rect key={i} x={i * 280 - 40} y={700 - (i % 2) * 140} w={230} h={620 + (i % 2) * 140} r={6} fill={['#B98A86', '#9E7676', '#C29C8E', '#A88080'][i]} k={'cp-bd' + i} shadow={false} />)}
      {[0, 1, 2, 3].map((i) => [0, 1, 2].map((j) => <Rect key={i + '-' + j} x={i * 280 + 6 + j * 66} y={780 + (i % 2 ? -100 : 40)} w={44} h={60} r={6} fill="#FFE7A8" k={`cp-wn${i}${j}`} shadow={false} opacity={0.75} />))}
      <Rect x={0} y={1260} w={W} h={H - 1260} r={0} fill="#45494F" k="cp-road" shadow={false} />
      <Rect x={0} y={1250} w={W} h={34} r={0} fill="#8F8A84" k="cp-curb" shadow={false} />
      {[0, 1, 2, 3, 4].map((i) => <Rect key={i} x={i * 240 + 20 - ((f < hit ? f : hit) * 14) % 240} y={1450} w={140} h={18} r={9} fill="#F4F0E6" k={'cp-ln' + i} shadow={false} />)}
      {/* cột đèn: chân cố định, thân trên gập về sau khi bị tông */}
      <g transform={`translate(${px},1290)`}>
        <Rect x={-26} y={-80} w={52} h={90} r={10} fill="#3E4652" k="cp-base" />
        <g transform={`translate(0,-60) rotate(${bend}) translate(0,60)`}>
          <Rect x={-14} y={-760} w={28} h={700} r={10} fill="#56606E" k="cp-pole" />
          <g transform={`translate(0,-740) rotate(${swing})`}>
            <Rect x={-6} y={-6} w={180} h={20} r={8} fill="#56606E" k="cp-arm" />
            <Poly p={[[150, 10], [220, 10], [204, 58], [166, 58]]} fill="#3E4652" k="cp-lamp" />
            <Ell cx={185} cy={60} rx={20} ry={12} fill={f >= hit && Math.floor(f / 3) % 2 ? '#6B6B6B' : '#FFE14D'} k="cp-bulb" shadow={false} />
          </g>
        </g>
      </g>
      {/* vệt tốc độ trước va chạm */}
      {f < hit && [0, 1, 2].map((i) => <Rect key={i} x={cx - 520 - i * 60} y={1180 + i * 50} w={260} h={10} r={5} fill="#FFFFFF" k={'cp-sp' + i} shadow={false} opacity={0.65} />)}
      <CarSide x={cx} y={1320} color="#3A3F4A" dir={1} squash={sq} k="cp-car" />
      {f >= hit && <Poly p={star(px - 40, 1230, 170 * EZ.back(ramp(f, hit, hit + 8)), 9, 0.5)} fill="#FFE14D" k="cp-bang" />}
      {f >= hit + 10 && <Stars x={cx} y={1080} f={f} k="cp-st" />}
      {f >= hit &&
        [0, 1, 2, 3].map((i) => (
          <Ell key={i} cx={px - 120 + (i - 1.5) * 70} cy={1200 - (f - hit) * 5 - i * 40} rx={50 + (f - hit) * 1.2} ry={42 + (f - hit)} fill="#8E8A86" k={'cp-sm' + i} shadow={false} opacity={clamp(0.9 - (f - hit) / 60)} />
        ))}
      <Flash f={f} at={hit} W={W} H={H} />
    </g>
  );
};

/* ---------------- 12. bắt giữ + tang vật (còng tay, bàn tang vật, đèn chụp ảnh) — nhân vật hoạt hình, không người thật */
const Person: React.FC<{ x: number; y: number; body: string; cap?: string; skin: string; k: string; bow?: number; armsBack?: boolean }> = ({ x, y, body, cap, skin, k, bow = 0, armsBack }) => (
  <g transform={`translate(${x},${y}) rotate(${bow})`}>
    <Rect x={-60} y={150} w={44} h={170} r={16} fill="#2D3340" k={k + 'lg1'} />
    <Rect x={16} y={150} w={44} h={170} r={16} fill="#2D3340" k={k + 'lg2'} />
    <Rect x={-80} y={-30} w={160} h={210} r={40} fill={body} k={k + 'bd'} />
    {!armsBack && <Rect x={-112} y={-10} w={40} h={170} r={18} fill={body} k={k + 'a1'} />}
    {!armsBack && <Rect x={72} y={-10} w={40} h={170} r={18} fill={body} k={k + 'a2'} />}
    <Ell cx={0} cy={-100} rx={66} ry={72} fill={skin} k={k + 'hd'} />
    <Ell cx={-22} cy={-104} rx={8} ry={10} fill="#2B2220" k={k + 'e1'} shadow={false} detail />
    <Ell cx={22} cy={-104} rx={8} ry={10} fill="#2B2220" k={k + 'e2'} shadow={false} detail />
    {cap ? (
      <>
        <Rect x={-72} y={-178} w={144} h={58} r={20} fill={cap} k={k + 'cp'} />
        <Rect x={-80} y={-128} w={170} h={18} r={8} fill="#1C2333" k={k + 'cpb'} />
        <Ell cx={0} cy={-150} rx={14} ry={14} fill="#FFD23F" k={k + 'bdg'} shadow={false} />
      </>
    ) : (
      <Poly p={[[-74, -110], [-60, -176], [0, -196], [60, -176], [74, -110], [50, -150], [-50, -150]]} fill="#3B3B44" k={k + 'hood'} />
    )}
  </g>
);
const ArrestEvidence: React.FC<P> = ({ f, W, H }) => {
  const cuff = 16;
  const table = 40;
  const flashes = [64, 76];
  const walk = EZ.o3(ramp(f, 0, cuff));
  const tIn = EZ.back(ramp(f, table, table + 14));
  const bob = (i: number) => Math.sin(f / 5 + i) * 4;
  const sx = lerp(W * 0.2, W * 0.36, walk);
  return (
    <g>
      <Sky top="#2C3550" bottom="#5B6A8C" W={W} H={H} id="ae-sky" />
      {[0, 1, 2].map((i) => <Rect key={i} x={i * 380 - 40} y={640 - (i % 2) * 120} w={320} h={700 + (i % 2) * 120} r={6} fill={['#3E4A66', '#33405A', '#46537A'][i]} k={'ae-bd' + i} shadow={false} />)}
      <Rect x={0} y={1260} w={W} h={H - 1260} r={0} fill="#3A3E45" k="ae-road" shadow={false} />
      {/* xe nghi phạm móp đầu, bốc khói (phía sau) */}
      <g transform={`translate(${W * 0.58},1215) scale(0.72)`}>
        <CarSide x={0} y={0} color="#3A3F4A" dir={-1} squash={0.5} k="ae-car" />
      </g>
      {[0, 1].map((i) => {
        const u = (f * 3 + i * 80) % 160;
        return <Ell key={i} cx={W * 0.58 - 110 + i * 40} cy={1150 - u} rx={40 + u * 0.3} ry={34 + u * 0.25} fill="#7C7A78" k={'ae-sm' + i} shadow={false} opacity={0.6} />;
      })}
      {/* đèn xe cảnh sát nhấp nháy hắt lên tường */}
      <Ell cx={W * 0.82} cy={980} rx={300} ry={220} fill={Math.floor(f / 4) % 2 ? '#E8364F' : '#4C8DF6'} k="ae-glow" shadow={false} opacity={0.18} />
      {/* cảnh sát dẫn nghi phạm (còng tay ra sau) */}
      <Person x={sx} y={1180 + bob(1)} body="#7A7F8C" skin="#E2B48C" k="ae-sus" bow={6} armsBack />
      <Person x={lerp(-W * 0.04, W * 0.13, walk)} y={1170 + bob(2)} body="#1F4FA0" cap="#1F3A7A" skin="#E9B98F" k="ae-pol" />
      {f >= cuff && (
        <g transform={`translate(${sx},${1250 + bob(1)})`}>
          <ellipse cx={-28} cy={0} rx={24} ry={16} fill="none" stroke="#C9CED6" strokeWidth={9} />
          <ellipse cx={28} cy={0} rx={24} ry={16} fill="none" stroke="#C9CED6" strokeWidth={9} />
          {f < cuff + 8 && <Poly p={star(0, 0, 70 * EZ.back(ramp(f, cuff, cuff + 6)), 8, 0.5)} fill="#FFE14D" k="ae-click" shadow={false} />}
        </g>
      )}
      {/* bàn tang vật trượt vào: gói hàng quấn băng dính + túi tiền + thẻ vật chứng (không chữ) */}
      <g transform={`translate(${lerp(W + 420, W * 0.7, tIn)},1340)`}>
        <Rect x={-260} y={0} w={520} h={36} r={10} fill="#8A5A3B" k="ae-tb" />
        <Rect x={-230} y={36} w={26} h={200} r={8} fill="#6B4430" k="ae-tl1" />
        <Rect x={204} y={36} w={26} h={200} r={8} fill="#6B4430" k="ae-tl2" />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} transform={`translate(${-200 + (i % 3) * 110 + (i > 2 ? 55 : 0)},${i > 2 ? -128 : -66}) rotate(${i % 2 ? 4 : -3})`}>
            <Rect x={0} y={0} w={100} h={64} r={10} fill="#F2F0EA" k={'ae-pk' + i} />
            <Rect x={0} y={26} w={100} h={12} r={4} fill="#C8963E" k={'ae-tp' + i} shadow={false} />
          </g>
        ))}
        <g transform="translate(150,-120)">
          <Ell cx={0} cy={40} rx={80} ry={74} fill="#B58B4C" k="ae-bag" />
          <Poly p={[[-30, -26], [30, -26], [14, 2], [-14, 2]]} fill="#9C743C" k="ae-bagn" />
          <Ell cx={0} cy={50} rx={28} ry={28} fill="#5E8C3A" k="ae-bagm" shadow={false} />
        </g>
        <g transform={`translate(-250,-40) rotate(${-14 + Math.sin(f / 6) * 4})`}>
          <Rect x={0} y={0} w={86} h={54} r={8} fill="#FFD23F" k="ae-tag" />
          <Ell cx={14} cy={27} rx={8} ry={8} fill="#8A5A3B" k="ae-tagh" shadow={false} />
        </g>
      </g>
      {flashes.map((at) => <Flash key={at} f={f} at={at} W={W} H={H} />)}
    </g>
  );
};

/* ---------------- 13–14. mưa sao băng: nhìn từ vũ trụ (bụi sao chổi lao vào khí quyển Trái Đất) + từ mặt đất (vệt sáng xẹt qua trời đêm) */
const StarField: React.FC<{ f: number; W: number; H: number; n: number; seed: number; maxY?: number }> = ({ f, W, H, n, seed, maxY }) => (
  <g>
    {Array.from({ length: n }, (_, i) => {
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(f / 9 + i * 1.7));
      const r = 1.5 + rnd(i + seed) * 3.5;
      return <circle key={i} cx={rnd(i * 3 + seed) * W} cy={rnd(i * 7 + seed + 1) * (maxY ?? H)} r={r} fill="#FFFFFF" opacity={tw * (0.5 + rnd(i + 9) * 0.5)} />;
    })}
  </g>
);
/** Một vệt sao băng: đầu sáng + đuôi nhọn mờ dần, bay theo hướng (dx, dy) trong `life` khung từ khung t0. */
const Meteor: React.FC<{ f: number; t0: number; life: number; x: number; y: number; dx: number; dy: number; len: number; w: number; color?: string; id: string }> = ({ f, t0, life, x, y, dx, dy, len, w, color = '#FFF6D8', id }) => {
  const t = (f - t0) / life;
  if (t < 0 || t > 1) return null;
  const hx = x + dx * EZ.i2(t);
  const hy = y + dy * EZ.i2(t);
  const ang = Math.atan2(dy, dx);
  const L = len * Math.min(1, t * 3) * (1 - Math.max(0, t - 0.75) * 2);
  const tx = hx - Math.cos(ang) * L;
  const ty = hy - Math.sin(ang) * L;
  const nx = -Math.sin(ang) * w;
  const ny = Math.cos(ang) * w;
  const op = t < 0.8 ? 1 : (1 - t) * 5;
  return (
    <g opacity={op}>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={tx} y1={ty} x2={hx} y2={hy}>
          <stop offset="0%" stopColor={color} stopOpacity={0} />
          <stop offset="100%" stopColor={color} stopOpacity={0.95} />
        </linearGradient>
      </defs>
      <polygon points={`${tx},${ty} ${hx + nx},${hy + ny} ${hx - nx},${hy - ny}`} fill={`url(#${id})`} />
      <circle cx={hx} cy={hy} r={w * 2.6} fill={color} opacity={0.35} />
      <circle cx={hx} cy={hy} r={w * 1.2} fill="#FFFFFF" />
    </g>
  );
};
const MeteorSpace: React.FC<P> = ({ f, W, H }) => {
  const ex = W * 0.5;
  const er = W * 1.05;
  const ey = H * 0.7 + er; // tâm Trái Đất dưới mép khung → chỉ thấy vòm cong ở 30% dưới
  const rot = f * 0.08;
  const peak = 52;
  const sh = shake(f, peak, 10, 10);
  // mỗi hạt bụi: bay chéo xuống, cháy sáng khi chạm khí quyển (cách mặt đất ~40px)
  const pts = Array.from({ length: 16 }, (_, i) => {
    const t0 = Math.round(rnd(i + 3) * 70);
    const x0 = W * (0.2 + rnd(i * 5 + 1) * 1.0);
    return { t0, x0, y0: H * 0.1 + rnd(i + 7) * H * 0.25, life: 18 + Math.round(rnd(i + 11) * 10) };
  });
  return (
    <g transform={`translate(${sh.x},${sh.y})`}>
      <rect width={W} height={H} fill="#05060F" />
      <StarField f={f} W={W} H={H} n={70} seed={4} maxY={H * 0.7} />
      {/* sao chổi ở xa (nguồn bụi) */}
      <g transform={`translate(${W * 0.78 - f * 0.6},${H * 0.14}) rotate(-12)`}>
        <defs>
          <linearGradient id="ms-tail" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0%" stopColor="#CFEAFF" stopOpacity={0.75} />
            <stop offset="100%" stopColor="#7FC7FF" stopOpacity={0} />
          </linearGradient>
        </defs>
        <path d="M0,-10 Q-200,-60 -460,-40 Q-200,-10 0,10 Z" fill="url(#ms-tail)" />
        <path d="M0,-6 Q-180,10 -380,60 Q-160,20 0,8 Z" fill="url(#ms-tail)" opacity={0.6} />
        <circle r={34} fill="#BFE6FF" opacity={0.3} />
        <circle r={13} fill="#F2FAFF" />
      </g>
      {/* Trái Đất: vòm xanh + lục địa + mây + quầng khí quyển */}
      <circle cx={ex} cy={ey} r={er + 70} fill="#5FB4FF" opacity={0.18} />
      <circle cx={ex} cy={ey} r={er + 26} fill="#8FD3FF" opacity={0.35} />
      <circle cx={ex} cy={ey} r={er} fill="#1E5FB8" />
      <g clipPath="url(#ms-earth)">
        <defs>
          <clipPath id="ms-earth">
            <circle cx={ex} cy={ey} r={er} />
          </clipPath>
        </defs>
        <g transform={`rotate(${rot} ${ex} ${ey})`}>
          <Ell cx={ex - 300} cy={ey - er + 180} rx={260} ry={120} fill="#3E9B5A" k="ms-c1" shadow={false} />
          <Ell cx={ex + 260} cy={ey - er + 300} rx={200} ry={150} fill="#4AA866" k="ms-c2" shadow={false} />
          <Ell cx={ex + 40} cy={ey - er + 120} rx={140} ry={60} fill="#3E9B5A" k="ms-c3" shadow={false} />
          {[0, 1, 2, 3].map((i) => (
            <Ell key={i} cx={ex - 380 + i * 260} cy={ey - er + 80 + (i % 2) * 140} rx={130} ry={34} fill="#FFFFFF" k={'ms-cl' + i} shadow={false} opacity={0.55} />
          ))}
        </g>
      </g>
      {/* vệt sao băng: lao xuống, bừng cam khi vào khí quyển */}
      {pts.map((p, i) => {
        const dx = -260 - rnd(i + 2) * 200;
        const dy = H * 0.72 - p.y0;
        const t = (f - p.t0) / p.life;
        const burn = t > 0.6 && t < 1.05;
        return (
          <g key={i}>
            <Meteor f={f} t0={p.t0} life={p.life} x={p.x0} y={p.y0} dx={dx} dy={dy} len={340} w={7} color={t > 0.55 ? '#FFB347' : '#FFF6D8'} id={'msm' + i} />
            {burn && <circle cx={p.x0 + dx} cy={p.y0 + dy} r={30 + (t - 0.6) * 140} fill="#FF9A3C" opacity={Math.max(0, 0.55 - (t - 0.6) * 1.2)} />}
          </g>
        );
      })}
      {/* "đỉnh": quả cầu lửa lớn */}
      <Meteor f={f} t0={peak - 18} life={22} x={W * 0.95} y={H * 0.12} dx={-W * 0.5} dy={H * 0.6} len={620} w={14} color="#FFD27A" id="ms-big" />
      {f >= peak && f < peak + 12 && <circle cx={W * 0.45} cy={H * 0.72} r={60 + (f - peak) * 22} fill="#FFD27A" opacity={0.6 - (f - peak) * 0.05} />}
      <Flash f={f} at={peak} W={W} H={H} />
    </g>
  );
};
const MeteorSky: React.FC<P> = ({ f, W, H }) => {
  const rx = W * 0.2; // điểm "radiant" (chòm Sư Tử) — các vệt tỏa ra từ đây
  const ry = H * 0.16;
  const peak = 46;
  return (
    <g>
      <Sky top="#0B0F2E" bottom="#2B2F6B" W={W} H={H} id="msk-sky" />
      {/* dải Ngân Hà mờ */}
      <polygon points={`0,${H * 0.55} ${W},${H * 0.12} ${W},${H * 0.3} 0,${H * 0.72}`} fill="#9FA8FF" opacity={0.045} />
      <StarField f={f} W={W} H={H} n={110} seed={11} maxY={H * 0.68} />
      {/* chòm sao: vài sao nối nét mảnh */}
      <polyline points={`${rx - 90},${ry + 40} ${rx - 20},${ry} ${rx + 60},${ry + 30} ${rx + 120},${ry - 30}`} fill="none" stroke="#C9D2FF" strokeWidth={2} opacity={0.35} />
      {Array.from({ length: 14 }, (_, i) => {
        const a = 0.25 + rnd(i + 21) * 1.1; // góc tỏa xuống phải
        const d0 = 80 + rnd(i + 5) * 260;
        const t0 = Math.round(rnd(i + 13) * 80);
        return (
          <Meteor key={i} f={f} t0={t0} life={16 + Math.round(rnd(i + 2) * 10)} x={rx + Math.cos(a) * d0} y={ry + Math.sin(a) * d0}
            dx={Math.cos(a) * (420 + rnd(i) * 300)} dy={Math.sin(a) * (420 + rnd(i) * 300)} len={260} w={5} id={'msk' + i} />
        );
      })}
      <Meteor f={f} t0={peak - 14} life={24} x={rx + 60} y={ry + 40} dx={W * 0.65} dy={H * 0.32} len={700} w={12} color="#FFE7A8" id="msk-big" />
      {f >= peak && f < peak + 10 && <rect width={W} height={H} fill="#C9D6FF" opacity={0.18 * (1 - (f - peak) / 10)} />}
      {/* đồi + hàng cây + người đứng ngắm (bóng đen) */}
      <Poly p={[[0, H * 0.74], [W * 0.3, H * 0.69], [W * 0.62, H * 0.73], [W, H * 0.67], [W, H], [0, H]]} fill="#141833" k="msk-hill1" />
      <Poly p={[[0, H * 0.82], [W * 0.45, H * 0.78], [W, H * 0.84], [W, H], [0, H]]} fill="#0C0F22" k="msk-hill2" />
      {[0, 1, 2].map((i) => (
        <Poly key={i} p={[[W * (0.08 + i * 0.07), H * 0.75], [W * (0.11 + i * 0.07), H * 0.66], [W * (0.14 + i * 0.07), H * 0.75]]} fill="#0E1128" k={'msk-tr' + i} />
      ))}
      {[0, 1].map((i) => {
        const x = W * (0.62 + i * 0.1);
        const y = H * 0.79;
        const arm = i === 0 ? -40 - 20 * EZ.o3(ramp(f, peak, peak + 8)) : -25;
        return (
          <g key={i} transform={`translate(${x},${y})`}>
            <Ell cx={0} cy={-150} rx={26} ry={28} fill="#070914" k={'msk-h' + i} shadow={false} />
            <Rect x={-28} y={-122} w={56} h={92} r={20} fill="#070914" k={'msk-b' + i} shadow={false} />
            <Rect x={-24} y={-36} w={18} h={64} r={8} fill="#070914" k={'msk-l1' + i} shadow={false} />
            <Rect x={6} y={-36} w={18} h={64} r={8} fill="#070914" k={'msk-l2' + i} shadow={false} />
            <g transform={`translate(22,-112) rotate(${arm})`}>
              <Rect x={0} y={-8} w={70} h={16} r={8} fill="#070914" k={'msk-a' + i} shadow={false} />
            </g>
          </g>
        );
      })}
      {f >= peak + 4 && <Stars x={W * 0.67} y={H * 0.66} f={f} k="msk-st" />}
    </g>
  );
};

const TPL: Record<string, React.FC<P>> = {
  missile_strike: MissileStrike,
  gunfight: Gunfight,
  car_crash: CarCrash,
  police_chase: PoliceChase,
  money_rain: MoneyRain,
  stock_crash: (p) => <Chart {...p} up={false} />,
  stock_rise: (p) => <Chart {...p} up />,
  gold_shine: GoldShine,
  fire_truck: FireTruck,
  gavel_slam: GavelSlam,
  crash_pole: CrashPole,
  arrest_evidence: ArrestEvidence,
  meteor_space: MeteorSpace,
  meteor_sky: MeteorSky,
};
export const CUTSCENE_NAMES = Object.keys(TPL);

/** Một khung hình tĩnh của đoạn hoạt hình (ảnh bìa vẽ bằng code: ảnh của tin khi không có ảnh thật). Trả nhóm SVG 1080x1920. */
export const CutStill: React.FC<{ tpl: string; f: number; spec?: CutSpec | null; W: number; H: number; seed?: string }> = ({ tpl, f, spec, W, H, seed }) => {
  const C = TPL[tpl];
  if (spec) return <SpecCut spec={spec} f={f} W={W} H={H} seed={seed} />;
  return C ? <C f={f} D={f * 2} W={W} H={H} /> : null;
};

/** Lớp đoạn hoạt hình: phủ toàn khung trong [start, end), mở/đóng bằng mống mắt tròn, nhãn nhỏ "Minh họa" góc trên trái.
 *  Hook mở đầu (cut.intro): các cảnh nối nhau bằng cú cắt nhanh (lóe trắng + phóng giật), chữ tóm tắt to ở nửa dưới. */
export const CutsceneLayer: React.FC<{ cuts?: Cut[]; frame: number; W: number; H: number; label?: string }> = ({ cuts, frame, W, H, label }) => {
  const c = (cuts ?? []).find((x) => frame >= x.start && frame < x.end);
  if (!c) return null;
  const C = TPL[c.tpl];
  if (!C && !c.spec) return null; // mẫu vẽ sẵn hoặc hoạt cảnh từ công thức (Thư Viện Hoạt Cảnh)
  const rate = c.rate ?? 1;
  const g = frame - c.start; // khung trên video
  const f = Math.floor(g * rate); // khung của mẫu (hook mở đầu co giãn cho vừa 5–7 s)
  const D = Math.round((c.end - c.start) * rate);
  const it = c.intro;
  const open = it && it.i > 0 ? 1 : EZ.o3(clamp(g / 7));
  const close = it && it.i < it.n - 1 ? 1 : clamp((c.end - frame) / 6);
  const r = Math.hypot(W, H) * Math.min(open, close);
  const punch = it && it.i > 0 ? 1 + 0.08 * (1 - EZ.o3(clamp(g / 8))) : 1;
  const capIn = EZ.back(clamp((g - 3) / 9));
  const capOut = it && it.i < it.n - 1 ? 1 : clamp((c.end - frame) / 5);
  return (
    <AbsoluteFill style={{ zIndex: 70 }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <clipPath id={'cs-iris-' + c.start}>
            <circle cx={W / 2} cy={H / 2} r={r} />
          </clipPath>
        </defs>
        <g clipPath={`url(#cs-iris-${c.start})`}>
          <rect width={W} height={H} fill="#111" />
          {/* phóng nhẹ 6% để khi rung khung không lộ mép */}
          <g transform={`translate(${W / 2},${H / 2}) scale(${1.06 * punch}) translate(${-W / 2},${-H / 2})`}>
            {c.spec ? <SpecCut spec={c.spec} f={f} W={W} H={H} seed={String(c.seed ?? '')} /> : C && <C f={f} D={D} W={W} H={H} />}
          </g>
          {it && it.i > 0 && g < 4 && <rect width={W} height={H} fill="#FFFFFF" opacity={0.85 * (1 - g / 4)} />}
        </g>
      </svg>
      {label && (
        <div style={{ position: 'absolute', left: 24, top: 150, opacity: Math.min(open, close) * 0.85, background: 'rgba(0,0,0,0.55)', color: '#fff', fontFamily: "'Be Vietnam Pro', sans-serif", fontWeight: 700, fontSize: 24, padding: '6px 14px', borderRadius: 8 }}>
          {label}
        </div>
      )}
      {it && (
        <div style={{ position: 'absolute', left: 60, right: 60, top: 1500, display: 'flex', gap: 10, justifyContent: 'center', opacity: Math.min(open, close) }}>
          {Array.from({ length: it.n }, (_, j) => (
            <span key={j} style={{ width: j === it.i ? 54 : 18, height: 10, borderRadius: 6, background: j <= it.i ? '#FFD23F' : 'rgba(255,255,255,0.45)' }} />
          ))}
        </div>
      )}
      {c.caption && (
        <div
          style={{
            position: 'absolute', left: 60, right: 60, top: 1540, display: 'flex', justifyContent: 'center',
            transform: `translateY(${(1 - capIn) * 60}px) scale(${0.9 + 0.1 * capIn})`, opacity: Math.min(clamp(capIn * 1.4), capOut),
          }}
        >
          <span
            style={{
              background: '#FFD23F', color: '#14171F', fontFamily: "'Be Vietnam Pro', sans-serif", fontWeight: 900, fontSize: c.caption.length > 26 ? 46 : c.caption.length > 20 ? 52 : 62, lineHeight: 1.15,
              padding: '14px 30px', borderRadius: 18, textAlign: 'center', textTransform: 'uppercase', textWrap: 'balance', boxShadow: '0 12px 0 rgba(0,0,0,0.35)', maxWidth: 960,
            }}
          >
            {c.caption}
          </span>
        </div>
      )}
    </AbsoluteFill>
  );
};

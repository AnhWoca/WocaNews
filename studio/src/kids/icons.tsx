import React from 'react';
import { Ell, Poly, Rect } from '../components/Piece';
import { Pt } from '../lib/kit';

// Hình minh họa vẽ bằng code, khung 200x200 (tâm 100,100). Không dùng ảnh AI, không chữ.
type Icon = React.FC<{ k: string }>;

const leaf = (k: string, x: number, y: number, rot = -30, c = '#5DB35A') => (
  <g transform={`rotate(${rot},${x},${y})`}>
    <Ell cx={x} cy={y} rx={22} ry={11} fill={c} k={k + 'leaf'} />
  </g>
);

const Apple: Icon = ({ k }) => (
  <g>
    <Rect x={96} y={30} w={9} h={30} r={4} fill="#7A4E2D" k={k + 'st'} shadow={false} />
    {leaf(k, 122, 40)}
    <Ell cx={78} cy={112} rx={52} ry={58} fill="#E8473C" k={k + 'a1'} />
    <Ell cx={122} cy={112} rx={52} ry={58} fill="#E8473C" k={k + 'a2'} />
    <Ell cx={72} cy={92} rx={12} ry={20} fill="#FF8C7F" k={k + 'hi'} shadow={false} />
  </g>
);
const Banana: Icon = ({ k }) => (
  <g>
    <Poly p={[[40, 70], [70, 130], [120, 160], [170, 150], [178, 136], [130, 136], [90, 116], [62, 76]]} fill="#FFD23F" k={k + 'b'} />
    <Poly p={[[36, 62], [52, 58], [62, 76], [44, 80]]} fill="#7A5A2A" k={k + 'tip'} />
    <Poly p={[[70, 100], [100, 128], [140, 142], [100, 124]]} fill="#F2B705" k={k + 'sh'} shadow={false} />
  </g>
);
const Orange: Icon = ({ k }) => (
  <g>
    <Ell cx={100} cy={112} rx={66} ry={64} fill="#FF9B2E" k={k + 'o'} />
    {leaf(k, 118, 48, -20)}
    <Ell cx={100} cy={52} rx={6} ry={6} fill="#7A4E2D" k={k + 'n'} shadow={false} />
    <Ell cx={76} cy={90} rx={12} ry={18} fill="#FFC27A" k={k + 'hi'} shadow={false} />
  </g>
);
const Grapes: Icon = ({ k }) => {
  const pts: Pt[] = [[80, 70], [110, 70], [140, 72], [66, 100], [96, 100], [126, 100], [154, 102], [82, 130], [112, 130], [140, 132], [98, 160], [126, 160], [112, 186]];
  return (
    <g>
      <Rect x={106} y={30} w={8} h={32} r={3} fill="#6B4A2B" k={k + 'st'} shadow={false} />
      {leaf(k, 132, 44, -15)}
      {pts.map(([x, y], i) => (
        <Ell key={i} cx={x} cy={y} rx={17} ry={17} fill={i % 3 ? '#8E5BD6' : '#A374E8'} k={k + 'g' + i} />
      ))}
    </g>
  );
};
const Watermelon: Icon = ({ k }) => (
  <g>
    <Poly p={[[20, 80], [180, 80], [170, 120], [140, 158], [100, 172], [60, 158], [30, 120]]} fill="#3E9E4F" k={k + 'r'} />
    <Poly p={[[34, 80], [166, 80], [156, 114], [130, 144], [100, 156], [70, 144], [44, 114]]} fill="#FF5E6C" k={k + 'f'} />
    {[[70, 104], [100, 118], [130, 104], [86, 132], [116, 132]].map(([x, y], i) => (
      <Ell key={i} cx={x} cy={y} rx={4} ry={7} fill="#2B2B2B" k={k + 's' + i} shadow={false} />
    ))}
  </g>
);
const Strawberry: Icon = ({ k }) => (
  <g>
    <Poly p={[[48, 70], [152, 70], [146, 116], [124, 156], [100, 178], [76, 156], [54, 116]]} fill="#F0435A" k={k + 'b'} />
    <Poly p={[[60, 70], [80, 46], [100, 64], [120, 46], [140, 70], [100, 82]]} fill="#4CAF50" k={k + 'l'} />
    {[[76, 100], [100, 96], [124, 100], [88, 126], [112, 126], [100, 152]].map(([x, y], i) => (
      <Ell key={i} cx={x} cy={y} rx={3.5} ry={5} fill="#FFE07A" k={k + 's' + i} shadow={false} />
    ))}
  </g>
);
const Carrot: Icon = ({ k }) => (
  <g>
    <Poly p={[[70, 60], [130, 60], [104, 186], [96, 186]]} fill="#FF8A3D" k={k + 'c'} />
    {[[86, 52, -25], [100, 46, 0], [114, 52, 25]].map(([x, y, r], i) => (
      <g key={i} transform={`rotate(${r},${x},${y})`}>
        <Ell cx={x} cy={y - 14} rx={9} ry={24} fill="#4CAF50" k={k + 'l' + i} />
      </g>
    ))}
    <Rect x={84} y={92} w={22} h={5} r={2} fill="#E06B22" k={k + 'r1'} shadow={false} />
    <Rect x={94} y={124} w={16} h={5} r={2} fill="#E06B22" k={k + 'r2'} shadow={false} />
  </g>
);
const Tomato: Icon = ({ k }) => (
  <g>
    <Ell cx={100} cy={112} rx={68} ry={58} fill="#E8473C" k={k + 't'} />
    <Poly p={[[74, 64], [100, 52], [126, 64], [112, 70], [100, 62], [88, 70]]} fill="#4CAF50" k={k + 'l'} />
    <Ell cx={76} cy={96} rx={12} ry={16} fill="#FF8C7F" k={k + 'hi'} shadow={false} />
  </g>
);
const Corn: Icon = ({ k }) => (
  <g>
    <Ell cx={100} cy={100} rx={34} ry={74} fill="#FFD23F" k={k + 'c'} />
    {Array.from({ length: 5 }).map((_, i) => (
      <Rect key={i} x={70} y={50 + i * 22} w={60} h={4} r={2} fill="#E8B10C" k={k + 'r' + i} shadow={false} />
    ))}
    <Poly p={[[66, 120], [40, 186], [96, 160]]} fill="#5DB35A" k={k + 'l1'} />
    <Poly p={[[134, 120], [160, 186], [104, 160]]} fill="#4CAF50" k={k + 'l2'} />
  </g>
);
const Bread: Icon = ({ k }) => (
  <g>
    <Rect x={34} y={72} w={132} h={98} r={20} fill="#E3A15B" k={k + 'b'} />
    <Ell cx={100} cy={74} rx={70} ry={36} fill="#E3A15B" k={k + 't'} />
    <Rect x={46} y={80} w={108} h={80} r={14} fill="#FCE3B4" k={k + 'in'} shadow={false} />
    <Ell cx={100} cy={82} rx={56} ry={26} fill="#FCE3B4" k={k + 'in2'} shadow={false} />
  </g>
);
const Bowl: React.FC<{ k: string; color?: string }> = ({ k, color = '#3FB8AF' }) => (
  <g>
    <Poly p={[[24, 106], [176, 106], [160, 150], [130, 172], [70, 172], [40, 150]]} fill={color} k={k + 'bowl'} />
    <Rect x={70} y={170} w={60} h={12} r={5} fill={color} k={k + 'foot'} />
  </g>
);
const Rice: Icon = ({ k }) => (
  <g>
    <Ell cx={100} cy={102} rx={70} ry={42} fill="#FFFFFF" k={k + 'r'} />
    {[[70, 86], [92, 76], [118, 80], [140, 92], [84, 100], [112, 98]].map(([x, y], i) => (
      <Ell key={i} cx={x} cy={y} rx={6} ry={3.5} fill="#EDE6DA" k={k + 'g' + i} shadow={false} />
    ))}
    <Bowl k={k} color="#3FB8AF" />
    <Rect x={128} y={36} w={8} h={84} r={3} fill="#C99A62" k={k + 'cs1'} />
    <Rect x={142} y={30} w={8} h={88} r={3} fill="#C99A62" k={k + 'cs2'} />
  </g>
);
const Noodles: Icon = ({ k }) => (
  <g>
    <Ell cx={100} cy={102} rx={72} ry={34} fill="#F7D774" k={k + 'n'} />
    {[0, 1, 2, 3].map((i) => (
      <path key={i} d={`M${50 + i * 26},96 q10,-22 18,0 q8,22 16,0`} stroke="#E8B10C" strokeWidth={5} fill="none" />
    ))}
    <Ell cx={82} cy={92} rx={14} ry={8} fill="#FF8C7F" k={k + 'shr'} />
    <Bowl k={k} color="#FF8A5B" />
  </g>
);
const Egg: Icon = ({ k }) => (
  <g>
    <Ell cx={100} cy={106} rx={78} ry={60} fill="#FFFFFF" k={k + 'w'} />
    <Ell cx={100} cy={102} rx={32} ry={30} fill="#FFC93C" k={k + 'y'} />
    <Ell cx={90} cy={92} rx={9} ry={7} fill="#FFE38A" k={k + 'hi'} shadow={false} />
  </g>
);
const Glass: React.FC<{ k: string; fill: string; level?: number }> = ({ k, fill, level = 0.75 }) => (
  <g>
    <Poly p={[[52, 30], [148, 30], [136, 186], [64, 186]]} fill="#E6F4F7" k={k + 'gl'} />
    <Poly p={[[52 + 12 * (1 - level), 186 - 156 * level], [148 - 12 * (1 - level), 186 - 156 * level], [136, 186], [64, 186]]} fill={fill} k={k + 'lq'} shadow={false} />
    <Rect x={66} y={44} w={10} h={110} r={5} fill="#FFFFFF" opacity={0.7} k={k + 'shine'} shadow={false} />
  </g>
);
const Milk: Icon = ({ k }) => <Glass k={k} fill="#FFFFFF" level={0.8} />;
const Water: Icon = ({ k }) => <Glass k={k} fill="#9ED8F0" level={0.7} />;
const Juice: Icon = ({ k }) => (
  <g>
    <Glass k={k} fill="#FFA63D" level={0.75} />
    <Rect x={118} y={10} w={10} h={90} r={4} fill="#FF5E6C" k={k + 'straw'} />
    <Ell cx={146} cy={40} rx={22} ry={22} fill="#FF9B2E" k={k + 'slice'} />
  </g>
);
const Cheese: Icon = ({ k }) => (
  <g>
    <Poly p={[[24, 140], [176, 140], [176, 92], [24, 116]]} fill="#FFC93C" k={k + 'side'} />
    <Poly p={[[24, 116], [176, 92], [120, 56]]} fill="#FFDF6E" k={k + 'top'} />
    {[[60, 126, 9], [110, 122, 12], [150, 116, 7]].map(([x, y, r], i) => (
      <Ell key={i} cx={x} cy={y} rx={r} ry={r} fill="#E8B10C" k={k + 'h' + i} shadow={false} />
    ))}
  </g>
);
const Fish: Icon = ({ k }) => (
  <g>
    <Poly p={[[140, 100], [186, 64], [186, 136]]} fill="#3FA7D6" k={k + 't'} />
    <Ell cx={92} cy={100} rx={64} ry={42} fill="#59C3F0" k={k + 'b'} />
    <Ell cx={58} cy={92} rx={9} ry={9} fill="#FFFFFF" k={k + 'e'} shadow={false} />
    <Ell cx={58} cy={92} rx={4} ry={4} fill="#2B3A55" k={k + 'p'} shadow={false} />
    <Poly p={[[90, 62], [116, 50], [120, 70]]} fill="#3FA7D6" k={k + 'f'} />
  </g>
);
const Chicken: Icon = ({ k }) => (
  <g>
    <Ell cx={86} cy={88} rx={58} ry={50} fill="#C9763B" k={k + 'm'} />
    <Rect x={118} y={112} w={46} h={20} r={9} fill="#F4EAD8" k={k + 'bone'} />
    <Ell cx={168} cy={112} rx={12} ry={12} fill="#F4EAD8" k={k + 'k1'} />
    <Ell cx={168} cy={134} rx={12} ry={12} fill="#F4EAD8" k={k + 'k2'} />
    <Ell cx={70} cy={74} rx={16} ry={10} fill="#E0985A" k={k + 'hi'} shadow={false} />
  </g>
);
const Cake: Icon = ({ k }) => (
  <g>
    <Rect x={36} y={86} w={128} h={86} r={14} fill="#FFB3C7" k={k + 'b'} />
    <Rect x={36} y={86} w={128} h={26} r={12} fill="#FFFFFF" k={k + 'icing'} />
    <Rect x={36} y={136} w={128} h={10} r={4} fill="#FF7FA0" k={k + 'stripe'} shadow={false} />
    <Rect x={95} y={46} w={10} h={42} r={4} fill="#3FB8AF" k={k + 'candle'} />
    <Ell cx={100} cy={38} rx={8} ry={12} fill="#FFC93C" k={k + 'flame'} />
    <Ell cx={128} cy={78} rx={11} ry={11} fill="#E8473C" k={k + 'cherry'} />
  </g>
);
const Cookie: Icon = ({ k }) => (
  <g>
    <Ell cx={100} cy={102} rx={72} ry={70} fill="#D99A4E" k={k + 'c'} />
    {[[72, 76], [120, 70], [96, 108], [136, 118], [70, 128], [110, 146]].map(([x, y], i) => (
      <Ell key={i} cx={x} cy={y} rx={9} ry={8} fill="#5B3A29" k={k + 'ch' + i} shadow={false} />
    ))}
  </g>
);
const IceCream: Icon = ({ k }) => (
  <g>
    <Poly p={[[62, 100], [138, 100], [100, 190]]} fill="#E3A15B" k={k + 'cone'} />
    <Ell cx={100} cy={86} rx={44} ry={36} fill="#FFB3C7" k={k + 's1'} />
    <Ell cx={100} cy={50} rx={34} ry={30} fill="#9EE3D2" k={k + 's2'} />
    <Ell cx={112} cy={24} rx={10} ry={10} fill="#E8473C" k={k + 'cherry'} />
  </g>
);
const Soup: Icon = ({ k }) => (
  <g>
    <Ell cx={100} cy={102} rx={72} ry={30} fill="#FFB65C" k={k + 'soup'} />
    <Ell cx={78} cy={98} rx={12} ry={8} fill="#5DB35A" k={k + 'v1'} />
    <Ell cx={116} cy={104} rx={12} ry={8} fill="#FF8A3D" k={k + 'v2'} />
    <Bowl k={k} color="#7FB3E8" />
    {[70, 100, 130].map((x, i) => (
      <path key={i} d={`M${x},70 q-10,-14 0,-28 q10,-14 0,-28`} stroke="#FFFFFF" strokeWidth={6} fill="none" opacity={0.8} />
    ))}
  </g>
);
const Sandwich: Icon = ({ k }) => (
  <g>
    <Poly p={[[20, 140], [180, 140], [100, 40]]} fill="#E3A15B" k={k + 'b1'} />
    <Poly p={[[30, 132], [170, 132], [100, 52]]} fill="#FCE3B4" k={k + 'b2'} shadow={false} />
    <Rect x={26} y={138} w={148} h={14} r={6} fill="#5DB35A" k={k + 'lettuce'} />
    <Rect x={30} y={150} w={140} h={12} r={5} fill="#E8473C" k={k + 'tomato'} />
    <Rect x={24} y={160} w={152} h={18} r={8} fill="#E3A15B" k={k + 'b3'} />
  </g>
);

export const ICONS: Record<string, Icon> = {
  apple: Apple, banana: Banana, orange: Orange, grapes: Grapes, watermelon: Watermelon, strawberry: Strawberry,
  carrot: Carrot, tomato: Tomato, corn: Corn, bread: Bread, rice: Rice, noodles: Noodles, egg: Egg, milk: Milk,
  water: Water, juice: Juice, cheese: Cheese, fish: Fish, chicken: Chicken, cake: Cake, cookie: Cookie,
  ice_cream: IceCream, soup: Soup, sandwich: Sandwich,
};

export type ArtShape =
  | { t: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill: string }
  | { t: 'rect'; x: number; y: number; w: number; h: number; r?: number; fill: string }
  | { t: 'poly'; p: Pt[]; fill: string };

/** Hình do Claude mô tả bằng khối cơ bản (khi từ không có trong thư viện). */
export const Art: React.FC<{ shapes: ArtShape[]; k: string }> = ({ shapes, k }) => (
  <g>
    {shapes.map((s, i) =>
      s.t === 'ellipse' ? (
        <Ell key={i} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} fill={s.fill} k={k + i} />
      ) : s.t === 'rect' ? (
        <Rect key={i} x={s.x} y={s.y} w={s.w} h={s.h} r={s.r ?? 8} fill={s.fill} k={k + i} />
      ) : (
        <Poly key={i} p={s.p} fill={s.fill} k={k + i} />
      ),
    )}
  </g>
);

/** "count:N": N ngôi sao xếp lưới — dùng cho chủ đề số đếm. */
const starPts = (cx: number, cy: number, r: number): Pt[] =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 10 - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as Pt;
  });
const Count: React.FC<{ n: number; k: string }> = ({ n, k }) => {
  n = Math.max(1, Math.min(20, n));
  const cols = n <= 3 ? n : n <= 4 ? 2 : n <= 6 ? 3 : n <= 12 ? 4 : 5;
  const rows = Math.ceil(n / cols);
  const cell = Math.min(190 / cols, 190 / rows);
  const r = cell * 0.42;
  const colors = ['#FFC93C', '#FF8A5B', '#3FB8AF', '#A374E8', '#59C3F0'];
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const c = i % cols;
        const rr = Math.floor(i / cols);
        const inRow = rr === rows - 1 ? n - rr * cols : cols;
        const x = 100 + (c - (inRow - 1) / 2) * cell;
        const y = 100 + (rr - (rows - 1) / 2) * cell;
        return <Poly key={i} p={starPts(x, y, r)} fill={colors[Math.floor(i / 5) % colors.length]} k={k + 'st' + i} />;
      })}
    </g>
  );
};
/** "color:#hex": vết màu lớn — dùng cho chủ đề màu sắc. */
const ColorBlob: React.FC<{ c: string; k: string }> = ({ c, k }) => (
  <g>
    <Poly p={[[40, 70], [80, 30], [140, 36], [178, 80], [168, 140], [120, 176], [62, 168], [26, 120]]} fill={c} k={k + 'blob'} />
    <Ell cx={78} cy={70} rx={16} ry={10} fill="#FFFFFF" opacity={0.45} k={k + 'shine'} shadow={false} />
  </g>
);

export const Illustration: React.FC<{ icon?: string | null; art?: ArtShape[] | null; k: string }> = ({ icon, art, k }) => {
  const I = icon ? ICONS[icon] : undefined;
  if (I) return <I k={k} />;
  if (icon && icon.startsWith('count:')) return <Count n={parseInt(icon.slice(6), 10) || 1} k={k} />;
  if (icon && /^color:#[0-9a-fA-F]{6}$/.test(icon)) return <ColorBlob c={icon.slice(6)} k={k} />;
  if (art && art.length) return <Art shapes={art} k={k} />;
  // hình chung: ngôi sao
  return <Poly p={Array.from({ length: 10 }, (_, i) => { const a = (Math.PI * 2 * i) / 10 - Math.PI / 2; const r = i % 2 ? 36 : 80; return [100 + Math.cos(a) * r, 100 + Math.sin(a) * r] as Pt; })} fill="#FFC93C" k={k + 'star'} />;
};

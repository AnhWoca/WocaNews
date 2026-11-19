import React from 'react';
import { Ell, Poly, Rect } from '../components/Piece';
import { Pt } from '../lib/kit';
import { ArtShape, ICONS, Illustration } from '../kids/icons';

/**
 * Sticker vẽ bằng code (khung 200x200, tâm 100,100) cho video người thật / ghi âm / tin tức.
 * Tô qua Piece nên tự đổi theo style (cutout: mép gợn + bóng cứng · kawaii: pastel · mascot: gradient + viền nâu).
 * Không chữ, không ảnh, không logo.
 */
type S = React.FC<{ k: string }>;

const star = (cx: number, cy: number, R: number, r: number, n = 5, rot = -90): Pt[] =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    const rr = i % 2 ? r : R;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as Pt;
  });

const Fire: S = ({ k }) => (
  <g>
    <Poly p={[[100, 14], [138, 70], [160, 60], [168, 120], [150, 168], [100, 188], [50, 168], [32, 120], [44, 72], [66, 92], [72, 46]]} fill="#FF6B2C" k={k + 'f1'} />
    <Poly p={[[100, 70], [126, 112], [134, 150], [100, 176], [66, 150], [74, 112], [90, 120]]} fill="#FFC23F" k={k + 'f2'} shadow={false} />
    <Ell cx={100} cy={156} rx={18} ry={20} fill="#FFF1B8" k={k + 'f3'} shadow={false} />
  </g>
);
const Star: S = ({ k }) => (
  <g>
    <Poly p={star(100, 104, 86, 38)} fill="#FFD23F" k={k + 's'} />
    <Poly p={star(84, 84, 18, 8, 4, 0)} fill="#FFF6C9" k={k + 'sh'} shadow={false} />
  </g>
);
const Heart: S = ({ k }) => (
  <g>
    <Ell cx={70} cy={82} rx={42} ry={40} fill="#F0475E" k={k + 'h1'} />
    <Ell cx={130} cy={82} rx={42} ry={40} fill="#F0475E" k={k + 'h2'} />
    <Poly p={[[30, 92], [100, 176], [170, 92], [100, 100]]} fill="#F0475E" k={k + 'h3'} />
    <Ell cx={62} cy={72} rx={12} ry={8} fill="#FFB3BE" k={k + 'hh'} shadow={false} />
  </g>
);
const Check: S = ({ k }) => (
  <g>
    <Ell cx={100} cy={100} rx={84} ry={84} fill="#2FBF71" k={k + 'c'} />
    <Poly p={[[52, 102], [72, 82], [92, 104], [140, 56], [160, 76], [92, 144]]} fill="#FFFFFF" k={k + 'v'} shadow={false} />
  </g>
);
const Cross: S = ({ k }) => (
  <g>
    <Ell cx={100} cy={100} rx={84} ry={84} fill="#E8364F" k={k + 'c'} />
    <g transform="rotate(45,100,100)">
      <Rect x={88} y={46} w={24} h={108} r={8} fill="#FFFFFF" k={k + 'a'} shadow={false} />
      <Rect x={46} y={88} w={108} h={24} r={8} fill="#FFFFFF" k={k + 'b'} shadow={false} />
    </g>
  </g>
);
const Bulb: S = ({ k }) => (
  <g>
    <Ell cx={100} cy={84} rx={60} ry={62} fill="#FFE066" k={k + 'g'} />
    <Poly p={[[66, 120], [134, 120], [124, 150], [76, 150]]} fill="#FFE066" k={k + 'n'} />
    <Rect x={74} y={150} w={52} h={16} r={6} fill="#8A94A6" k={k + 'b1'} />
    <Rect x={80} y={168} w={40} h={14} r={6} fill="#6B7487" k={k + 'b2'} />
    <Ell cx={80} cy={66} rx={14} ry={20} fill="#FFF7CC" k={k + 'hl'} shadow={false} />
    {[-60, -20, 20, 60].map((a, i) => (
      <g key={i} transform={`rotate(${a},100,84)`}>
        <Rect x={96} y={-4} w={8} h={14} r={4} fill="#FFC23F" k={k + 'r' + i} shadow={false} />
      </g>
    ))}
  </g>
);
const Money: S = ({ k }) => (
  <g>
    <g transform="rotate(-10,100,100)">
      <Rect x={24} y={58} w={152} h={86} r={10} fill="#4CAF6E" k={k + 'm1'} />
      <Ell cx={100} cy={101} rx={26} ry={26} fill="#8FD9A8" k={k + 'm2'} shadow={false} />
      <Ell cx={46} cy={101} rx={8} ry={8} fill="#8FD9A8" k={k + 'm3'} shadow={false} />
      <Ell cx={154} cy={101} rx={8} ry={8} fill="#8FD9A8" k={k + 'm4'} shadow={false} />
    </g>
    <Ell cx={150} cy={150} rx={34} ry={34} fill="#FFC23F" k={k + 'coin'} />
    <Ell cx={150} cy={150} rx={20} ry={20} fill="#FFD966" k={k + 'coin2'} shadow={false} />
  </g>
);
const Up: S = ({ k }) => (
  <g>
    <Rect x={30} y={120} w={30} h={56} r={4} fill="#4C8DF0" k={k + 'b1'} />
    <Rect x={74} y={92} w={30} h={84} r={4} fill="#4C8DF0" k={k + 'b2'} />
    <Rect x={118} y={64} w={30} h={112} r={4} fill="#4C8DF0" k={k + 'b3'} />
    <Poly p={[[24, 104], [80, 62], [110, 82], [150, 36], [138, 26], [178, 18], [174, 58], [162, 48], [114, 104], [82, 84], [34, 120]]} fill="#2FBF71" k={k + 'ar'} />
  </g>
);
const Down: S = ({ k }) => (
  <g>
    <Rect x={30} y={64} w={30} h={112} r={4} fill="#8A94A6" k={k + 'b1'} />
    <Rect x={74} y={92} w={30} h={84} r={4} fill="#8A94A6" k={k + 'b2'} />
    <Rect x={118} y={120} w={30} h={56} r={4} fill="#8A94A6" k={k + 'b3'} />
    <Poly p={[[24, 40], [80, 82], [110, 62], [150, 128], [138, 138], [178, 150], [174, 108], [162, 118], [114, 40], [82, 60], [34, 24]]} fill="#E8364F" k={k + 'ar'} />
  </g>
);
const Warning: S = ({ k }) => (
  <g>
    <Poly p={[[100, 18], [184, 170], [16, 170]]} fill="#FFC23F" k={k + 't'} />
    <Rect x={90} y={66} w={20} h={60} r={8} fill="#2B2B2B" k={k + 'l'} shadow={false} />
    <Ell cx={100} cy={146} rx={11} ry={11} fill="#2B2B2B" k={k + 'd'} shadow={false} />
  </g>
);
const Thumb: S = ({ k }) => (
  <g>
    <Rect x={26} y={92} w={38} h={86} r={8} fill="#4C8DF0" k={k + 'cuff'} />
    <Poly p={[[64, 96], [96, 60], [104, 22], [124, 26], [126, 70], [168, 74], [176, 92], [170, 112], [172, 132], [164, 150], [160, 170], [64, 176]]} fill="#F2C29B" k={k + 'h'} />
    <Rect x={118} y={104} w={50} h={10} r={5} fill="#D9A27A" k={k + 'f1'} shadow={false} />
    <Rect x={118} y={128} w={50} h={10} r={5} fill="#D9A27A" k={k + 'f2'} shadow={false} />
  </g>
);
const Clock: S = ({ k }) => (
  <g>
    <Ell cx={100} cy={104} rx={80} ry={80} fill="#4C8DF0" k={k + 'o'} />
    <Ell cx={100} cy={104} rx={62} ry={62} fill="#FFFFFF" k={k + 'i'} shadow={false} />
    <Rect x={95} y={60} w={10} h={48} r={5} fill="#2B2B2B" k={k + 'h1'} shadow={false} />
    <g transform="rotate(60,100,104)">
      <Rect x={95} y={70} w={10} h={38} r={5} fill="#E8364F" k={k + 'h2'} shadow={false} />
    </g>
    <Ell cx={100} cy={104} rx={8} ry={8} fill="#2B2B2B" k={k + 'c'} shadow={false} />
  </g>
);
const Rocket: S = ({ k }) => (
  <g transform="rotate(35,100,100)">
    <Poly p={[[100, 10], [132, 60], [132, 140], [68, 140], [68, 60]]} fill="#EEF1F6" k={k + 'body'} />
    <Ell cx={100} cy={78} rx={16} ry={16} fill="#4C8DF0" k={k + 'win'} shadow={false} />
    <Poly p={[[68, 104], [40, 150], [68, 140]]} fill="#E8364F" k={k + 'w1'} />
    <Poly p={[[132, 104], [160, 150], [132, 140]]} fill="#E8364F" k={k + 'w2'} />
    <Poly p={[[78, 142], [122, 142], [100, 196]]} fill="#FF8A2C" k={k + 'fl'} />
  </g>
);
const Question: S = ({ k }) => (
  <g>
    <Ell cx={100} cy={100} rx={84} ry={84} fill="#7C5CFA" k={k + 'c'} />
    <Poly p={[[66, 76], [76, 50], [100, 40], [128, 48], [140, 72], [132, 96], [110, 110], [110, 128], [90, 128], [88, 104], [112, 88], [118, 72], [110, 60], [96, 60], [86, 80]]} fill="#FFFFFF" k={k + 'q'} shadow={false} />
    <Ell cx={100} cy={152} rx={12} ry={12} fill="#FFFFFF" k={k + 'd'} shadow={false} />
  </g>
);
const Exclaim: S = ({ k }) => (
  <g>
    <Ell cx={100} cy={100} rx={84} ry={84} fill="#FF6B2C" k={k + 'c'} />
    <Poly p={[[86, 36], [114, 36], [108, 124], [92, 124]]} fill="#FFFFFF" k={k + 'l'} shadow={false} />
    <Ell cx={100} cy={152} rx={13} ry={13} fill="#FFFFFF" k={k + 'd'} shadow={false} />
  </g>
);
const Laugh: S = ({ k }) => (
  <g>
    <Ell cx={100} cy={100} rx={84} ry={84} fill="#FFD23F" k={k + 'f'} />
    <Poly p={[[56, 76], [80, 66], [82, 74], [62, 84]]} fill="#5A3A1A" k={k + 'e1'} shadow={false} />
    <Poly p={[[144, 76], [120, 66], [118, 74], [138, 84]]} fill="#5A3A1A" k={k + 'e2'} shadow={false} />
    <Poly p={[[50, 104], [150, 104], [130, 150], [100, 160], [70, 150]]} fill="#7A2E2E" k={k + 'm'} shadow={false} />
    <Ell cx={100} cy={146} rx={22} ry={10} fill="#F0697A" k={k + 't'} shadow={false} />
    <Ell cx={40} cy={110} rx={10} ry={16} fill="#6EC6FF" k={k + 'tear1'} shadow={false} />
    <Ell cx={160} cy={110} rx={10} ry={16} fill="#6EC6FF" k={k + 'tear2'} shadow={false} />
  </g>
);
const Sparkle: S = ({ k }) => (
  <g>
    <Poly p={star(84, 104, 70, 16, 4, 0)} fill="#FFD23F" k={k + 'a'} />
    <Poly p={star(150, 54, 32, 8, 4, 0)} fill="#FFE98A" k={k + 'b'} />
    <Poly p={star(156, 152, 20, 5, 4, 0)} fill="#FFE98A" k={k + 'c'} />
  </g>
);
const Target: S = ({ k }) => (
  <g>
    <Ell cx={92} cy={108} rx={80} ry={80} fill="#E8364F" k={k + 'r1'} />
    <Ell cx={92} cy={108} rx={56} ry={56} fill="#FFFFFF" k={k + 'r2'} shadow={false} />
    <Ell cx={92} cy={108} rx={32} ry={32} fill="#E8364F" k={k + 'r3'} shadow={false} />
    <Poly p={[[92, 104], [168, 30], [176, 38], [100, 112]]} fill="#5A3A1A" k={k + 'ar'} />
    <Poly p={[[160, 22], [184, 16], [178, 40]]} fill="#2FBF71" k={k + 'fl'} />
  </g>
);
const Book: S = ({ k }) => (
  <g>
    <Poly p={[[100, 50], [176, 34], [176, 156], [100, 172]]} fill="#4C8DF0" k={k + 'r'} />
    <Poly p={[[100, 50], [24, 34], [24, 156], [100, 172]]} fill="#5FA0FF" k={k + 'l'} />
    <Poly p={[[100, 58], [166, 44], [166, 146], [100, 160]]} fill="#FFFFFF" k={k + 'pr'} shadow={false} />
    <Poly p={[[100, 58], [34, 44], [34, 146], [100, 160]]} fill="#F4F6FA" k={k + 'pl'} shadow={false} />
    {[70, 92, 114].map((y, i) => (
      <Rect key={i} x={46} y={y} w={40} h={6} r={3} fill="#C9D3E3" k={k + 'ln' + i} shadow={false} />
    ))}
  </g>
);
const Phone: S = ({ k }) => (
  <g>
    <Rect x={56} y={16} w={88} h={168} r={18} fill="#2B2F3A" k={k + 'p'} />
    <Rect x={64} y={34} w={72} h={124} r={6} fill="#6EC6FF" k={k + 's'} shadow={false} />
    <Ell cx={100} cy={170} rx={7} ry={7} fill="#8A94A6" k={k + 'b'} shadow={false} />
    <Ell cx={140} cy={36} rx={20} ry={20} fill="#E8364F" k={k + 'n'} />
  </g>
);
const Brain: S = ({ k }) => (
  <g>
    {[[70, 80, 40], [112, 70, 44], [140, 108, 36], [100, 120, 44], [60, 120, 36]].map(([x, y, r], i) => (
      <Ell key={i} cx={x} cy={y} rx={r} ry={r * 0.9} fill="#F49AC1" k={k + 'b' + i} />
    ))}
    <Rect x={90} y={146} w={22} h={36} r={8} fill="#E07FA8" k={k + 'st'} />
  </g>
);
const Water: S = ({ k }) => (
  <g>
    <Poly p={[[100, 14], [146, 92], [154, 124], [140, 160], [100, 182], [60, 160], [46, 124], [54, 92]]} fill="#4CB8F0" k={k + 'd'} />
    <Ell cx={78} cy={124} rx={10} ry={20} fill="#BFE9FF" k={k + 'h'} shadow={false} />
  </g>
);
const Sun: S = ({ k }) => (
  <g>
    {Array.from({ length: 8 }, (_, i) => (
      <g key={i} transform={`rotate(${i * 45},100,100)`}>
        <Poly p={[[92, 22], [108, 22], [100, 2]]} fill="#FFB52C" k={k + 'r' + i} />
      </g>
    ))}
    <Ell cx={100} cy={100} rx={62} ry={62} fill="#FFD23F" k={k + 's'} />
  </g>
);

/* ---- bổ sung 2026-11-14: hình dán theo bối cảnh/thời tiết ---- */
const HouseS: S = ({ k }) => (
  <g>
    <Rect x={40} y={90} w={120} h={92} r={6} fill="#F2D7A6" k={k + 'w'} />
    <Poly p={[[24, 98], [100, 28], [176, 98]]} fill="#D9694A" k={k + 'r'} />
    <Rect x={86} y={126} w={30} h={56} r={4} fill="#7A4E2D" k={k + 'd'} />
    <Rect x={52} y={110} w={24} h={24} r={4} fill="#BFE3EC" k={k + 'wi'} shadow={false} />
  </g>
);
const TreeS: S = ({ k }) => (
  <g>
    <Rect x={88} y={110} w={24} h={76} r={6} fill="#7A4E2D" k={k + 't'} />
    <Ell cx={100} cy={82} rx={66} ry={64} fill="#5E9C63" k={k + 'c'} />
    <Ell cx={72} cy={66} rx={20} ry={14} fill="#8CC07E" k={k + 'h'} shadow={false} />
  </g>
);
const MountainS: S = ({ k }) => (
  <g>
    <Poly p={[[10, 176], [80, 46], [150, 176]]} fill="#6F8FA6" k={k + 'a'} />
    <Poly p={[[70, 176], [140, 70], [192, 176]]} fill="#58778E" k={k + 'b'} />
    <Poly p={[[62, 80], [80, 46], [98, 80], [80, 72]]} fill="#FFFFFF" k={k + 's'} shadow={false} />
  </g>
);
const Wave: S = ({ k }) => (
  <g>
    <Poly p={[[10, 140], [40, 100], [80, 90], [120, 104], [150, 130], [120, 120], [100, 140], [190, 140], [190, 180], [10, 180]]} fill="#3FA7C9" k={k + 'w'} />
    <Poly p={[[40, 100], [80, 90], [120, 104], [96, 108], [70, 118]]} fill="#FFFFFF" k={k + 'f'} shadow={false} />
  </g>
);
const RainCloud: S = ({ k }) => (
  <g>
    <Ell cx={100} cy={78} rx={70} ry={42} fill="#9AA8B5" k={k + 'c1'} />
    <Ell cx={60} cy={92} rx={44} ry={30} fill="#9AA8B5" k={k + 'c2'} />
    <Ell cx={142} cy={94} rx={40} ry={28} fill="#9AA8B5" k={k + 'c3'} />
    {[50, 85, 120, 155].map((x, i) => (
      <Poly key={i} p={[[x, 132], [x + 8, 132], [x - 6, 176], [x - 14, 176]]} fill="#4C8DF0" k={k + 'd' + i} />
    ))}
  </g>
);
const Wind: S = ({ k }) => (
  <g>
    {[60, 100, 140].map((y, i) => (
      <Rect key={i} x={20 + i * 14} y={y} w={140 - i * 20} h={14} r={7} fill="#7FB3D8" k={k + 'w' + i} />
    ))}
    <Ell cx={168} cy={66} rx={16} ry={16} fill="#7FB3D8" k={k + 'c'} />
  </g>
);
const Snowflake: S = ({ k }) => (
  <g>
    {[0, 60, 120].map((a, i) => (
      <g key={i} transform={`rotate(${a},100,100)`}>
        <Rect x={92} y={20} w={16} h={160} r={8} fill="#7FC8F0" k={k + 'a' + i} />
      </g>
    ))}
    <Ell cx={100} cy={100} rx={24} ry={24} fill="#DFF2FC" k={k + 'c'} />
  </g>
);
const Lightning: S = ({ k }) => <Poly p={[[116, 10], [52, 108], [96, 108], [74, 190], [150, 80], [104, 80], [130, 10]]} fill="#FFD23F" k={k + 'b'} />;
const Car: S = ({ k }) => (
  <g>
    <Rect x={20} y={96} w={160} h={54} r={20} fill="#E8364F" k={k + 'b'} />
    <Rect x={56} y={60} w={90} h={46} r={16} fill="#E8364F" k={k + 't'} />
    <Rect x={68} y={70} w={30} h={26} r={6} fill="#BFE3EC" k={k + 'w1'} shadow={false} />
    <Rect x={104} y={70} w={30} h={26} r={6} fill="#BFE3EC" k={k + 'w2'} shadow={false} />
    <Ell cx={58} cy={152} rx={20} ry={20} fill="#2B2220" k={k + 'l'} />
    <Ell cx={142} cy={152} rx={20} ry={20} fill="#2B2220" k={k + 'r'} />
  </g>
);
const Plane: S = ({ k }) => (
  <g transform="rotate(-20,100,100)">
    <Ell cx={100} cy={100} rx={86} ry={20} fill="#F4F0E6" k={k + 'b'} />
    <Poly p={[[86, 100], [124, 100], [80, 168], [58, 168]]} fill="#4C8DF0" k={k + 'w'} />
    <Poly p={[[86, 100], [124, 100], [80, 34], [58, 34]]} fill="#4C8DF0" k={k + 'w2'} />
    <Poly p={[[20, 96], [36, 96], [24, 60], [10, 60]]} fill="#E8364F" k={k + 't'} />
  </g>
);
const Leaf: S = ({ k }) => (
  <g transform="rotate(-30,100,100)">
    <Ell cx={100} cy={100} rx={46} ry={84} fill="#5E9C63" k={k + 'l'} />
    <Rect x={97} y={30} w={6} h={150} r={3} fill="#3F7A4A" k={k + 'v'} shadow={false} />
  </g>
);
const Flower: S = ({ k }) => (
  <g>
    {Array.from({ length: 6 }, (_, i) => (
      <g key={i} transform={`rotate(${i * 60},100,90)`}>
        <Ell cx={100} cy={52} rx={22} ry={34} fill="#F27BA0" k={k + 'p' + i} />
      </g>
    ))}
    <Ell cx={100} cy={90} rx={22} ry={22} fill="#FFD23F" k={k + 'c'} />
    <Rect x={96} y={120} w={8} h={66} r={4} fill="#5E9C63" k={k + 's'} />
  </g>
);
const Thermo: S = ({ k }) => (
  <g>
    <Rect x={84} y={20} w={32} h={130} r={16} fill="#F4F0E6" k={k + 'b'} />
    <Rect x={92} y={60} w={16} h={96} r={8} fill="#E8364F" k={k + 'm'} shadow={false} />
    <Ell cx={100} cy={160} rx={28} ry={28} fill="#E8364F" k={k + 'u'} />
  </g>
);
const Umbrella: S = ({ k }) => (
  <g>
    <Poly p={[[20, 100], [40, 60], [100, 30], [160, 60], [180, 100]]} fill="#7A4FD6" k={k + 'c'} />
    <Rect x={96} y={96} w={8} h={76} r={4} fill="#2B3A55" k={k + 'h'} />
    <Rect x={78} y={164} w={26} h={8} r={4} fill="#2B3A55" k={k + 'j'} />
  </g>
);

/* ---- hình dán theo CHỦ ĐỀ TIN (2026-11-19): vàng, chứng khoán, tiền, ngân hàng, xăng, công an, pháp luật, giấy tờ, xe, trường, viện… */
const GoldBars: S = ({ k }) => {
  const bar = (x: number, y: number, i: number) => (
    <g key={i}>
      <Poly p={[[x, y + 40], [x + 14, y], [x + 70, y], [x + 84, y + 40]]} fill="#E9A800" k={k + 'g' + i} />
      <Poly p={[[x + 16, y + 6], [x + 68, y + 6], [x + 74, y + 22], [x + 10, y + 22]]} fill="#FFD84D" k={k + 'h' + i} shadow={false} />
    </g>
  );
  return (
    <g>
      {bar(14, 132, 0)}
      {bar(102, 132, 1)}
      {bar(58, 88, 2)}
      <Poly p={[[150, 40], [156, 58], [174, 64], [156, 70], [150, 88], [144, 70], [126, 64], [144, 58]]} fill="#FFF3B0" k={k + 'sp'} shadow={false} />
    </g>
  );
};
const Stock: S = ({ k }) => (
  <g>
    <Rect x={14} y={24} w={172} h={150} r={14} fill="#1E2A44" k={k + 'bg'} />
    {[[34, 110, 40, '#E8364F'], [62, 90, 46, '#3FB37A'], [90, 100, 34, '#E8364F'], [118, 66, 52, '#3FB37A'], [146, 46, 50, '#3FB37A']].map(([x, y, h, c], i) => (
      <g key={i}>
        <Rect x={(x as number) + 7} y={(y as number) - 12} w={4} h={(h as number) + 24} r={2} fill={c as string} k={k + 'w' + i} shadow={false} />
        <Rect x={x as number} y={y as number} w={18} h={h as number} r={3} fill={c as string} k={k + 'c' + i} shadow={false} />
      </g>
    ))}
    <Poly p={[[30, 150], [70, 128], [100, 138], [140, 96], [170, 70], [174, 76], [142, 104], [100, 146], [70, 136], [32, 158]]} fill="#FFD23F" k={k + 'ln'} shadow={false} />
  </g>
);
const Coins: S = ({ k }) => (
  <g>
    {[0, 1, 2, 3].map((i) => (
      <g key={i}>
        <Ell cx={78} cy={160 - i * 22} rx={52} ry={18} fill="#E9A800" k={k + 'a' + i} />
        <Ell cx={78} cy={154 - i * 22} rx={52} ry={18} fill="#FFC23F" k={k + 'b' + i} shadow={false} />
      </g>
    ))}
    <Ell cx={146} cy={92} rx={40} ry={40} fill="#FFC23F" k={k + 'c'} />
    <Ell cx={146} cy={92} rx={26} ry={26} fill="#FFD966" k={k + 'd'} shadow={false} />
    <Rect x={141} y={74} w={10} h={36} r={4} fill="#E9A800" k={k + 'e'} shadow={false} />
  </g>
);
const Bank: S = ({ k }) => (
  <g>
    <Poly p={[[100, 18], [184, 66], [16, 66]]} fill="#2E6FD6" k={k + 'roof'} />
    <Rect x={24} y={66} w={152} h={14} r={3} fill="#24518F" k={k + 'beam'} />
    {[0, 1, 2, 3].map((i) => (
      <Rect key={i} x={36 + i * 36} y={84} w={20} h={68} r={4} fill="#F4F0E6" k={k + 'p' + i} />
    ))}
    <Rect x={16} y={152} w={168} h={22} r={4} fill="#24518F" k={k + 'base'} />
    <Ell cx={100} cy={46} rx={10} ry={10} fill="#FFD23F" k={k + 'c'} shadow={false} />
  </g>
);
const Fuel: S = ({ k }) => (
  <g>
    <Rect x={40} y={30} w={86} h={146} r={12} fill="#E8364F" k={k + 'b'} />
    <Rect x={54} y={46} w={58} h={40} r={6} fill="#BFE3EC" k={k + 's'} shadow={false} />
    <Rect x={34} y={168} w={98} h={14} r={4} fill="#2B3A55" k={k + 'f'} />
    <Poly p={[[126, 70], [152, 76], [158, 140], [150, 150], [144, 142], [146, 86], [126, 82]]} fill="#2B3A55" k={k + 'h'} />
    <Rect x={140} y={138} w={20} h={16} r={4} fill="#2B3A55" k={k + 'n'} />
    <Poly p={[[83, 104], [96, 124], [90, 140], [76, 140], [70, 124]]} fill="#FFD23F" k={k + 'd'} shadow={false} />
  </g>
);
const Police: S = ({ k }) => (
  <g>
    <Poly p={[[100, 16], [170, 42], [162, 120], [100, 182], [38, 120], [30, 42]]} fill="#1F3A7A" k={k + 'sh'} />
    <Poly p={[[100, 32], [156, 52], [150, 116], [100, 164], [50, 116], [44, 52]]} fill="#E8364F" k={k + 'in'} shadow={false} />
    <Poly p={[[100, 62], [110, 88], [138, 88], [116, 104], [124, 130], [100, 114], [76, 130], [84, 104], [62, 88], [90, 88]]} fill="#FFD23F" k={k + 'st'} shadow={false} />
  </g>
);
const Gavel: S = ({ k }) => (
  <g>
    <g transform="rotate(-35,100,90)">
      <Rect x={56} y={44} w={88} h={40} r={10} fill="#8A5A3B" k={k + 'h'} />
      <Rect x={48} y={40} w={14} h={48} r={5} fill="#C8963E" k={k + 'b1'} />
      <Rect x={138} y={40} w={14} h={48} r={5} fill="#C8963E" k={k + 'b2'} />
      <Rect x={94} y={84} w={12} h={92} r={5} fill="#6B4430" k={k + 's'} />
    </g>
    <Rect x={40} y={158} w={120} h={22} r={6} fill="#8A5A3B" k={k + 'base'} />
  </g>
);
const Doc: S = ({ k }) => (
  <g>
    <Poly p={[[44, 18], [132, 18], [160, 46], [160, 182], [44, 182]]} fill="#F4F0E6" k={k + 'p'} />
    <Poly p={[[132, 18], [160, 46], [132, 46]]} fill="#D9D2C2" k={k + 'f'} shadow={false} />
    {[0, 1, 2, 3, 4].map((i) => (
      <Rect key={i} x={60} y={60 + i * 18} w={i % 2 ? 70 : 86} h={7} r={3} fill="#9AA3B2" k={k + 'l' + i} shadow={false} />
    ))}
    <Ell cx={128} cy={154} rx={22} ry={22} fill="#E8364F" k={k + 'st'} />
    <Ell cx={128} cy={154} rx={13} ry={13} fill="#F27B8A" k={k + 'st2'} shadow={false} />
  </g>
);
const License: S = ({ k }) => (
  <g>
    <Rect x={16} y={46} w={168} h={110} r={12} fill="#F4F0E6" k={k + 'c'} />
    <Rect x={16} y={46} w={168} h={24} r={8} fill="#2E6FD6" k={k + 'h'} shadow={false} />
    <Rect x={30} y={82} w={46} h={58} r={6} fill="#BFC7D6" k={k + 'ph'} shadow={false} />
    <Ell cx={53} cy={102} rx={12} ry={12} fill="#8E98AB" k={k + 'hd'} shadow={false} />
    {[0, 1, 2].map((i) => (
      <Rect key={i} x={88} y={88 + i * 18} w={i === 2 ? 54 : 80} h={8} r={3} fill="#9AA3B2" k={k + 'l' + i} shadow={false} />
    ))}
  </g>
);
const Steering: S = ({ k }) => (
  <g>
    <Ell cx={100} cy={100} rx={80} ry={80} fill="#2B2220" k={k + 'o'} />
    <Ell cx={100} cy={100} rx={62} ry={62} fill="#E8364F" k={k + 'i'} shadow={false} />
    <Ell cx={100} cy={100} rx={56} ry={56} fill="#FFF8EC" k={k + 'h'} shadow={false} />
    <Rect x={40} y={92} w={120} h={18} r={8} fill="#2B2220" k={k + 'sp1'} shadow={false} />
    <Rect x={91} y={100} w={18} h={58} r={8} fill="#2B2220" k={k + 'sp2'} shadow={false} />
    <Ell cx={100} cy={102} rx={22} ry={22} fill="#3A3330" k={k + 'c'} />
  </g>
);
const BarChart: S = ({ k }) => (
  <g>
    <Rect x={20} y={172} w={164} h={8} r={4} fill="#2B3A55" k={k + 'ax'} />
    {[[30, 110, '#7FB5FF'], [72, 80, '#4C8DF6'], [114, 50, '#2E6FD6'], [156, 20, '#E8364F']].map(([x, y, c], i) => (
      <Rect key={i} x={x as number} y={y as number} w={30} h={172 - (y as number)} r={5} fill={c as string} k={k + 'b' + i} />
    ))}
  </g>
);
const Percent: S = ({ k }) => (
  <g>
    <Ell cx={100} cy={100} rx={82} ry={82} fill="#7A4FD6" k={k + 'c'} />
    <Ell cx={70} cy={70} rx={18} ry={18} fill="#FFF8EC" k={k + 'a'} shadow={false} />
    <Ell cx={130} cy={130} rx={18} ry={18} fill="#FFF8EC" k={k + 'b'} shadow={false} />
    <Poly p={[[134, 50], [148, 62], [66, 150], [52, 138]]} fill="#FFF8EC" k={k + 's'} shadow={false} />
  </g>
);
const Calendar: S = ({ k }) => (
  <g>
    <Rect x={26} y={36} w={148} h={140} r={14} fill="#F4F0E6" k={k + 'p'} />
    <Rect x={26} y={36} w={148} h={36} r={12} fill="#E8364F" k={k + 'h'} shadow={false} />
    <Rect x={56} y={22} w={12} h={30} r={6} fill="#2B3A55" k={k + 'r1'} />
    <Rect x={132} y={22} w={12} h={30} r={6} fill="#2B3A55" k={k + 'r2'} />
    {Array.from({ length: 9 }, (_, i) => (
      <Rect key={i} x={44 + (i % 3) * 40} y={86 + Math.floor(i / 3) * 28} w={30} h={18} r={4} fill={i === 4 ? '#FFD23F' : '#D9D2C2'} k={k + 'd' + i} shadow={false} />
    ))}
  </g>
);
const School: S = ({ k }) => (
  <g>
    <Poly p={[[100, 20], [176, 70], [24, 70]]} fill="#E8364F" k={k + 'r'} />
    <Rect x={34} y={70} w={132} h={104} r={6} fill="#F2C98A" k={k + 'w'} />
    <Rect x={86} y={116} w={28} h={58} r={4} fill="#8A5A3B" k={k + 'd'} shadow={false} />
    <Rect x={46} y={88} w={26} h={22} r={3} fill="#BFE3EC" k={k + 'w1'} shadow={false} />
    <Rect x={128} y={88} w={26} h={22} r={3} fill="#BFE3EC" k={k + 'w2'} shadow={false} />
    <Ell cx={100} cy={52} rx={10} ry={10} fill="#FFF8EC" k={k + 'c'} shadow={false} />
  </g>
);
const Hospital: S = ({ k }) => (
  <g>
    <Rect x={30} y={40} w={140} h={136} r={10} fill="#F4F0E6" k={k + 'b'} />
    <Rect x={84} y={60} w={32} h={84} r={6} fill="#E8364F" k={k + 'v'} shadow={false} />
    <Rect x={58} y={86} w={84} h={32} r={6} fill="#E8364F" k={k + 'h'} shadow={false} />
    <Rect x={30} y={160} w={140} h={16} r={4} fill="#4C8DF6" k={k + 'f'} shadow={false} />
  </g>
);
const Factory: S = ({ k }) => (
  <g>
    <Rect x={128} y={30} w={24} h={80} r={4} fill="#8E98AB" k={k + 'ch'} />
    <Ell cx={146} cy={22} rx={18} ry={12} fill="#D9D2C2" k={k + 'sm'} shadow={false} />
    <Poly p={[[20, 176], [20, 100], [60, 76], [60, 100], [100, 76], [100, 100], [140, 76], [180, 100], [180, 176]]} fill="#C8963E" k={k + 'b'} />
    {[0, 1, 2].map((i) => (
      <Rect key={i} x={36 + i * 48} y={124} w={30} h={24} r={3} fill="#FFD23F" k={k + 'w' + i} shadow={false} />
    ))}
  </g>
);
const Globe: S = ({ k }) => (
  <g>
    <Ell cx={100} cy={100} rx={80} ry={80} fill="#2E8BD6" k={k + 's'} />
    <Poly p={[[52, 60], [92, 48], [104, 72], [82, 96], [96, 120], [70, 140], [50, 110]]} fill="#5E9C63" k={k + 'a'} shadow={false} />
    <Poly p={[[120, 50], [158, 72], [166, 110], [140, 130], [124, 100], [132, 78]]} fill="#5E9C63" k={k + 'b'} shadow={false} />
    <Poly p={[[104, 150], [134, 146], [120, 172]]} fill="#5E9C63" k={k + 'c'} shadow={false} />
  </g>
);
const Megaphone: S = ({ k }) => (
  <g>
    <Poly p={[[40, 82], [140, 34], [140, 166], [40, 118]]} fill="#E8364F" k={k + 'c'} />
    <Rect x={24} y={78} w={30} h={44} r={8} fill="#2B3A55" k={k + 'b'} />
    <Rect x={60} y={116} w={22} h={50} r={6} fill="#2B3A55" k={k + 'h'} />
    <Rect x={150} y={60} w={30} h={8} r={4} fill="#FFD23F" k={k + 's1'} shadow={false} />
    <Rect x={154} y={96} w={34} h={8} r={4} fill="#FFD23F" k={k + 's2'} shadow={false} />
    <Rect x={150} y={132} w={30} h={8} r={4} fill="#FFD23F" k={k + 's3'} shadow={false} />
  </g>
);

export const STICKERS: Record<string, S> = {
  fire: Fire, star: Star, heart: Heart, check: Check, cross: Cross, bulb: Bulb, money: Money, up: Up, down: Down,
  warning: Warning, thumb: Thumb, clock: Clock, rocket: Rocket, question: Question, exclaim: Exclaim, laugh: Laugh,
  sparkle: Sparkle, target: Target, book: Book, phone: Phone, brain: Brain, water: Water, sun: Sun,
  house: HouseS, tree: TreeS, mountain: MountainS, wave: Wave, rain: RainCloud, wind: Wind, snowflake: Snowflake,
  lightning: Lightning, car: Car, plane: Plane, leaf: Leaf, flower: Flower, thermo: Thermo, umbrella: Umbrella,
  gold: GoldBars, stock: Stock, coins: Coins, bank: Bank, fuel: Fuel, police: Police, gavel: Gavel, document: Doc, license: License,
  steering: Steering, chart: BarChart, percent: Percent, calendar: Calendar, school: School, hospital: Hospital, factory: Factory,
  globe: Globe, megaphone: Megaphone,
};
export const STICKER_NAMES = Object.keys(STICKERS);

/** Kho hình dùng chung (Thư Viện Hình): id "h_<tên>" → hình minh họa từ video từ vựng (icon vẽ tay hoặc art khối cơ bản).
 *  Composition nhận props.library rồi bọc <LibraryContext.Provider>. */
export type LibItem = { icon?: string | null; art?: ArtShape[] | null };
export const LibraryContext = React.createContext<Record<string, LibItem>>({});

export const Sticker: React.FC<{ name: string; k: string }> = ({ name, k }) => {
  const lib = React.useContext(LibraryContext);
  if (name && name.startsWith('h_')) {
    const it = lib[name];
    if (it) return <Illustration icon={it.icon} art={it.art} k={k} />;
    if (ICONS[name.slice(2)]) return <Illustration icon={name.slice(2)} k={k} />;
  }
  const C = STICKERS[name] ?? Sparkle;
  return <C k={k} />;
};

import React from 'react';
import { staticFile } from 'remotion';
import { Ell, Poly, Rect } from './Piece';
import { CUTOUT, shade } from '../styles/cutout';
import { RNG, Pt } from '../lib/kit';
import { Sticker } from '../real/Stickers';
import { useImgReady } from './useImgReady';

/**
 * Bối cảnh THEO CHỦ ĐỀ (vẽ bằng code, khung 1080x1920, mặt đất ở y = 1360) cho tin tức, thu âm, làm lại:
 * news_studio (trường quay, màn hình lớn bên trái hiện ảnh/hình minh họa của tin), night_sky, city, nature, beach,
 * classroom, hospital, finance, stadium, tech. Không chữ, không logo.
 */
const W = 1080;
const H = 1920;
const G = 1360; // mặt đất (= FLOOR_Y)
const P = CUTOUT.palette;
type Pal = { wall: string; floor: string; accent: string };
/** Nội dung màn hình lớn ở trường quay: ảnh thật có giấy phép (file trong public) hoặc hình dán/hình trong kho. */
export type ScreenContent = { image?: string | null; sticker?: string | null; credit?: string | null } | null;

const asset = (p: string) => (/^(https?:)?\//.test(p) ? p : staticFile(p));
const star = (cx: number, cy: number, r: number): Pt[] =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 10 - Math.PI / 2;
    const rr = i % 2 ? r * 0.42 : r;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as Pt;
  });
const Sky: React.FC<{ c: string; k: string }> = ({ c, k }) => <Rect x={-40} y={-40} w={W + 80} h={G + 60} r={0} fill={c} k={k} shadow={false} wob={0} />;
const Ground: React.FC<{ c: string; k: string; edge?: string }> = ({ c, k, edge }) => (
  <g>
    <Rect x={-40} y={G} w={W + 80} h={H - G + 40} r={0} fill={c} k={k} shadow={false} />
    {edge && <Rect x={-40} y={G - 10} w={W + 80} h={34} r={0} fill={edge} k={k + 'e'} />}
  </g>
);

const NewsStudio: React.FC<{ pal: Pal; screen?: ScreenContent }> = ({ screen }) => {
  const bg = '#1E2A44';
  useImgReady(screen?.image ? asset(screen.image) : null);
  return (
    <g>
      <Sky c={bg} k="ns-bg" />
      {/* dải đèn + vòm sáng */}
      <Ell cx={540} cy={420} rx={760} ry={520} fill={shade(bg, 0.12)} k="ns-glow" shadow={false} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Rect key={i} x={-20 + i * 190} y={70} w={120} h={18} r={9} fill="#FFE7A8" k={'ns-l' + i} shadow={false} />
      ))}
      {[0, 1, 2, 3].map((i) => (
        <Rect key={i} x={650 + (i % 2) * 210} y={300 + Math.floor(i / 2) * 260} w={180} h={220} r={10} fill={shade(bg, 0.22 + i * 0.03)} k={'ns-p' + i} />
      ))}
      {/* màn hình lớn bên trái */}
      <g>
        <Rect x={20} y={470} w={430} h={580} r={22} fill="#0E1424" k="ns-scr" />
        <defs>
          <clipPath id="ns-clip">
            <rect x={38} y={488} width={394} height={544} rx={14} />
          </clipPath>
        </defs>
        {screen?.image ? (
          <g clipPath="url(#ns-clip)">
            <image href={asset(screen.image)} x={38} y={488} width={394} height={544} preserveAspectRatio="xMidYMid slice" />
            <rect x={38} y={488} width={394} height={544} fill="url(#ns-shade)" />
          </g>
        ) : (
          <g clipPath="url(#ns-clip)">
            <rect x={38} y={488} width={394} height={544} fill="#2E8B8B" />
            {Array.from({ length: 8 }, (_, i) => (
              <rect key={i} x={38} y={488 + i * 80} width={394} height={40} fill="#FFFFFF" opacity={0.05} />
            ))}
            {screen?.sticker && (
              <g transform="translate(235,760) scale(1.6) translate(-100,-100)">
                <Sticker name={screen.sticker} k="ns-st" />
              </g>
            )}
          </g>
        )}
        <defs>
          <linearGradient id="ns-shade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="60%" stopColor="#000" stopOpacity={0} />
            <stop offset="100%" stopColor="#000" stopOpacity={0.45} />
          </linearGradient>
        </defs>
        {screen?.image && screen.credit && (
          <text x={54} y={1018} fontSize={17} fontFamily="'Be Vietnam Pro', sans-serif" fontWeight={600} fill="#FFFFFF" opacity={0.85}>
            {screen.credit.slice(0, 46)}
          </text>
        )}
        <Rect x={205} y={1050} w={60} h={140} r={6} fill="#0E1424" k="ns-stand" />
      </g>
      {/* sàn bóng + bàn dẫn */}
      <Ground c="#16203A" k="ns-floor" />
      <Rect x={-40} y={G - 4} w={W + 80} h={14} r={0} fill="#E8364F" k="ns-strip" shadow={false} />
      <Poly p={[[120, 1200], [960, 1200], [1000, 1380], [80, 1380]]} fill="#2B3A55" k="ns-desk" />
      <Rect x={80} y={1180} w={920} h={34} r={8} fill="#E8364F" k="ns-desk-top" />
    </g>
  );
};

const NightSky: React.FC<{ pal: Pal }> = () => (
  <g>
    <Sky c="#141B33" k="nk-sky" />
    <Ell cx={540} cy={1250} rx={900} ry={520} fill="#22305A" k="nk-haze" shadow={false} />
    {Array.from({ length: 46 }, (_, i) => {
      const R = RNG('nkstar', i);
      const x = R.r(-20, W + 20);
      const y = R.r(-20, 1050);
      return i % 5 ? <Ell key={i} cx={x} cy={y} rx={R.r(2.5, 5)} ry={R.r(2.5, 5)} fill="#FFF6D8" k={'nks' + i} shadow={false} detail /> : <Poly key={i} p={star(x, y, R.r(12, 20))} fill="#FFE27A" k={'nkb' + i} shadow={false} detail />;
    })}
    {/* sao băng */}
    {[0, 1, 2].map((i) => {
      const x = 260 + i * 300;
      const y = 180 + i * 150;
      return <Poly key={i} p={[[x, y], [x + 260, y - 120], [x + 268, y - 108], [x + 6, y + 12]]} fill="#FFFFFF" k={'nkm' + i} shadow={false} opacity={0.8} />;
    })}
    <Ell cx={860} cy={240} rx={96} ry={96} fill="#FFF3C4" k="nk-moon" />
    <Ell cx={900} cy={214} rx={84} ry={84} fill="#141B33" k="nk-moon2" shadow={false} />
    <Poly p={[[-40, 1180], [200, 1010], [420, 1150], [640, 980], [880, 1120], [1120, 1000], [1120, G + 20], [-40, G + 20]]} fill="#0E1426" k="nk-hill" />
    <Ground c="#1A2238" k="nk-ground" />
  </g>
);

const City: React.FC<{ pal: Pal }> = () => (
  <g>
    <Sky c="#9FD3E6" k="ct-sky" />
    <Ell cx={180} cy={240} rx={80} ry={80} fill={P.yellow} k="ct-sun" shadow={false} />
    {[0, 1, 2, 3, 4, 5, 6].map((i) => {
      const R = RNG('ctb', i);
      const w = R.r(140, 200);
      const h = R.r(480, 980);
      const x = -60 + i * 165;
      const c = ['#6C8BA8', '#8AA1B5', '#5C7896', '#9AB0C2', '#4F6B8A', '#7E98B0', '#6680A0'][i];
      return (
        <g key={i}>
          <Rect x={x} y={G - h} w={w} h={h} r={4} fill={c} k={'ctb' + i} />
          {Array.from({ length: Math.floor(h / 110) }, (_, j) => (
            <Rect key={j} x={x + 22} y={G - h + 40 + j * 110} w={w - 44} h={46} r={4} fill={(i + j) % 3 ? '#D9EEF5' : '#FFE7A8'} k={'ctw' + i + j} shadow={false} detail />
          ))}
        </g>
      );
    })}
    <Ground c="#8E8E8A" k="ct-road" edge="#C9C4BA" />
    {[0, 1, 2, 3].map((i) => (
      <Rect key={i} x={40 + i * 280} y={1640} w={150} h={18} r={6} fill="#F6F0E2" k={'ctl' + i} shadow={false} />
    ))}
  </g>
);

const Nature: React.FC<{ pal: Pal }> = () => (
  <g>
    <Sky c="#BFE3EC" k="nt-sky" />
    <Poly p={[[-40, 1000], [260, 520], [520, 980], [760, 600], [1120, 1040], [1120, G], [-40, G]]} fill="#7FA6B8" k="nt-mt" />
    <Poly p={[[200, 640], [260, 520], [320, 640], [290, 620], [260, 660], [230, 620]]} fill="#FFFFFF" k="nt-snow" shadow={false} />
    <Poly p={[[-40, 1160], [300, 980], [700, 1120], [1120, 960], [1120, G], [-40, G]]} fill="#78B07A" k="nt-hill" />
    {[0, 1, 2, 3, 4].map((i) => {
      const x = 60 + i * 240 + (i % 2) * 40;
      const s = 0.8 + (i % 3) * 0.2;
      return (
        <g key={i}>
          <Rect x={x - 12 * s} y={G - 220 * s} w={24 * s} h={220 * s} r={5} fill="#6B4A2B" k={'ntt' + i} />
          <Poly p={[[x, G - 520 * s], [x + 120 * s, G - 200 * s], [x - 120 * s, G - 200 * s]]} fill={i % 2 ? '#4E8A55' : '#5E9C63'} k={'ntc' + i} />
        </g>
      );
    })}
    <Ground c="#8CC07E" k="nt-grass" edge="#6FA765" />
    <Poly p={[[300, H + 40], [520, G + 40], [640, G + 40], [760, H + 40]]} fill="#7EC8E3" k="nt-river" shadow={false} />
  </g>
);

const Beach: React.FC<{ pal: Pal }> = () => (
  <g>
    <Sky c="#A8DDEB" k="bc-sky" />
    <Ell cx={820} cy={300} rx={110} ry={110} fill="#FFD25E" k="bc-sun" shadow={false} />
    <Rect x={-40} y={980} w={W + 80} h={G - 980 + 40} r={0} fill="#3FA7C9" k="bc-sea" shadow={false} />
    {[0, 1, 2].map((i) => (
      <Rect key={i} x={-40 + i * 120} y={1040 + i * 90} w={W - 200} h={14} r={7} fill="#FFFFFF" k={'bcw' + i} shadow={false} opacity={0.6} />
    ))}
    <Ground c="#F1D49A" k="bc-sand" edge="#E6C27E" />
    <g>
      <Poly p={[[140, G], [170, 760], [196, 760], [190, G]]} fill="#8A5B34" k="bc-palm" />
      {[-60, -20, 25, 70].map((a, i) => {
        const r = (a * Math.PI) / 180;
        return <Poly key={i} p={[[183, 760], [183 + Math.cos(r - 1.4) * 260, 760 + Math.sin(r - 1.4) * 140 + 80], [183 + Math.cos(r - 1.3) * 230, 760 + Math.sin(r - 1.3) * 120 + 120]]} fill="#4E9A55" k={'bcl' + i} />;
      })}
    </g>
  </g>
);

const Classroom: React.FC<{ pal: Pal }> = ({ pal }) => (
  <g>
    <Sky c={pal.wall} k="cl-wall" />
    <Rect x={40} y={300} w={720} h={520} r={12} fill="#8A5B34" k="cl-frame" />
    <Rect x={64} y={324} w={672} h={472} r={6} fill="#2F5D4E" k="cl-board" shadow={false} />
    {[0, 1, 2].map((i) => (
      <Rect key={i} x={110} y={400 + i * 110} w={420 - i * 90} h={16} r={8} fill="#E9F0E6" k={'clt' + i} shadow={false} opacity={0.75} />
    ))}
    <Ell cx={900} cy={360} rx={80} ry={80} fill="#F6F0E2" k="cl-clock" />
    <Rect x={820} y={520} w={180} h={260} r={10} fill={P.teal} k="cl-shelf" />
    {[0, 1, 2].map((i) => (
      <Rect key={i} x={840 + i * 52} y={560} w={40} h={90} r={4} fill={[P.terra, P.yellow, '#F6F0E2'][i]} k={'clb' + i} shadow={false} />
    ))}
    <Ground c={pal.floor} k="cl-floor" edge={shade(pal.wall, -0.18)} />
    <Rect x={60} y={1150} w={300} h={30} r={6} fill="#C08A54" k="cl-desk1" />
    <Rect x={720} y={1150} w={300} h={30} r={6} fill="#C08A54" k="cl-desk2" />
  </g>
);

const Hospital: React.FC<{ pal: Pal }> = () => (
  <g>
    <Sky c="#E6F2F1" k="hp-wall" />
    <Rect x={-40} y={760} w={W + 80} h={30} r={0} fill="#9FCFCB" k="hp-band" shadow={false} />
    <Rect x={110} y={300} w={300} h={300} r={30} fill="#FFFFFF" k="hp-sign" />
    <Rect x={225} y={340} w={70} h={220} r={10} fill="#E8364F" k="hp-c1" shadow={false} />
    <Rect x={150} y={415} w={220} h={70} r={10} fill="#E8364F" k="hp-c2" shadow={false} />
    <Rect x={640} y={300} w={360} h={420} r={12} fill="#BFE3EC" k="hp-win" />
    <Rect x={810} y={300} w={18} h={420} r={4} fill="#FFFFFF" k="hp-wb" shadow={false} />
    <Ground c="#CFE3E1" k="hp-floor" edge="#9FCFCB" />
    <Rect x={40} y={1080} w={360} h={80} r={20} fill="#FFFFFF" k="hp-bed" />
    <Rect x={40} y={1010} w={110} h={90} r={20} fill="#BFE3EC" k="hp-pillow" />
    <Rect x={60} y={1160} w={20} h={200} r={6} fill="#8FA3A8" k="hp-bl" />
  </g>
);

const Finance: React.FC<{ pal: Pal }> = () => (
  <g>
    <Sky c="#1F2A3A" k="fn-wall" />
    <Rect x={40} y={260} w={1000} h={640} r={18} fill="#0F1724" k="fn-board" />
    {[0, 1, 2, 3].map((i) => (
      <Rect key={i} x={70} y={330 + i * 140} w={940} h={4} r={2} fill="#FFFFFF" k={'fng' + i} shadow={false} opacity={0.12} />
    ))}
    {Array.from({ length: 9 }, (_, i) => {
      const R = RNG('fnc', i);
      const up = i % 3 !== 1;
      const h = R.r(80, 220);
      const y = 480 + R.r(-100, 140);
      return <Rect key={i} x={100 + i * 100} y={y} w={46} h={h} r={4} fill={up ? '#3CC27A' : '#E8364F'} k={'fnk' + i} shadow={false} />;
    })}
    <Poly p={[[90, 820], [300, 700], [480, 760], [700, 560], [980, 420], [990, 436], [706, 580], [484, 780], [304, 720], [94, 838]]} fill="#FFD23F" k="fn-line" shadow={false} />
    <Ground c="#2B3A55" k="fn-floor" edge="#3D4F70" />
    {[0, 1, 2].map((i) => (
      <Ell key={i} cx={140 + i * 70} cy={1300 - i * 30} rx={56} ry={22} fill="#E8B341" k={'fncn' + i} />
    ))}
  </g>
);

const Stadium: React.FC<{ pal: Pal }> = () => (
  <g>
    <Sky c="#7FC4E8" k="sd-sky" />
    <Poly p={[[-40, 520], [1120, 520], [1120, 1000], [-40, 1000]]} fill="#3D4F70" k="sd-stand" />
    {Array.from({ length: 60 }, (_, i) => {
      const R = RNG('sdf', i);
      return <Ell key={i} cx={R.r(0, W)} cy={R.r(560, 960)} rx={14} ry={16} fill={['#E8364F', '#FFD23F', '#F6F0E2', '#2E8B8B'][i % 4]} k={'sdp' + i} shadow={false} detail />;
    })}
    {[0, 1].map((i) => (
      <g key={i}>
        <Rect x={i ? 980 : 60} y={180} w={18} h={340} r={4} fill="#8FA3A8" k={'sdl' + i} />
        <Rect x={i ? 930 : 10} y={140} w={120} h={60} r={8} fill="#FFF6D8" k={'sdh' + i} />
      </g>
    ))}
    <Rect x={-40} y={1000} w={W + 80} h={H - 1000 + 40} r={0} fill="#4FA35A" k="sd-field" shadow={false} />
    {[0, 1, 2, 3].map((i) => (
      <Rect key={i} x={-40} y={1060 + i * 180} w={W + 80} h={80} r={0} fill="#5BB466" k={'sds' + i} shadow={false} />
    ))}
    <Rect x={-40} y={G} w={W + 80} h={10} r={0} fill="#FFFFFF" k="sd-line" shadow={false} />
  </g>
);

const Tech: React.FC<{ pal: Pal }> = () => (
  <g>
    <Sky c="#151C2C" k="tc-wall" />
    {Array.from({ length: 10 }, (_, i) => {
      const R = RNG('tcl', i);
      const y = R.r(120, 1100);
      const x = R.r(-20, 700);
      return <Poly key={i} p={[[x, y], [x + 300, y], [x + 340, y - 40], [x + 520, y - 40], [x + 520, y - 34], [x + 344, y - 34], [x + 304, y + 6], [x, y + 6]]} fill="#2E8B8B" k={'tcc' + i} shadow={false} opacity={0.5} />;
    })}
    {[0, 1, 2].map((i) => (
      <g key={i}>
        <Rect x={60 + i * 330} y={680} w={300} h={210} r={14} fill="#0B1020" k={'tcm' + i} />
        <Rect x={76 + i * 330} y={696} w={268} h={178} r={8} fill={['#2E8B8B', '#3D4F70', '#7A4FE0'][i]} k={'tcs' + i} shadow={false} />
        {[0, 1, 2].map((j) => (
          <Rect key={j} x={96 + i * 330} y={720 + j * 44} w={180 - j * 40} h={14} r={7} fill="#FFFFFF" k={'tct' + i + j} shadow={false} opacity={0.6} />
        ))}
      </g>
    ))}
    <Ground c="#1E2638" k="tc-floor" edge="#2B3A55" />
    <Rect x={40} y={1180} w={1000} h={36} r={8} fill="#3D4F70" k="tc-desk" />
  </g>
);

/* ================= Bối cảnh bổ sung (2026-11-14) — mỗi bối cảnh nhận `seed` (theo video) để bố cục/màu khác nhau giữa các video ================= */
type SP = { pal: Pal; screen?: ScreenContent; seed?: string };
const tree = (x: number, base: number, s: number, c: string, k: string, trunk = '#6B4A2B') => (
  <g key={k}>
    <Rect x={x - 12 * s} y={base - 200 * s} w={24 * s} h={200 * s} r={5} fill={trunk} k={k + 't'} />
    <Ell cx={x} cy={base - 250 * s} rx={95 * s} ry={110 * s} fill={c} k={k + 'c'} />
    <Ell cx={x - 50 * s} cy={base - 190 * s} rx={60 * s} ry={55 * s} fill={shade(c, -0.08)} k={k + 'c2'} />
  </g>
);
const pine = (x: number, base: number, s: number, c: string, k: string) => (
  <g key={k}>
    <Rect x={x - 10 * s} y={base - 80 * s} w={20 * s} h={80 * s} r={4} fill="#5B3D24" k={k + 't'} />
    <Poly p={[[x, base - 420 * s], [x + 110 * s, base - 60 * s], [x - 110 * s, base - 60 * s]]} fill={c} k={k + 'p'} />
    <Poly p={[[x, base - 470 * s], [x + 80 * s, base - 250 * s], [x - 80 * s, base - 250 * s]]} fill={shade(c, 0.08)} k={k + 'p2'} />
  </g>
);
const house = (x: number, base: number, s: number, wall: string, roof: string, k: string) => (
  <g key={k}>
    <Rect x={x - 130 * s} y={base - 240 * s} w={260 * s} h={240 * s} r={6} fill={wall} k={k + 'w'} />
    <Poly p={[[x - 160 * s, base - 230 * s], [x, base - 380 * s], [x + 160 * s, base - 230 * s]]} fill={roof} k={k + 'r'} />
    <Rect x={x - 30 * s} y={base - 130 * s} w={60 * s} h={130 * s} r={6} fill={shade(wall, -0.35)} k={k + 'd'} />
    <Rect x={x - 105 * s} y={base - 190 * s} w={55 * s} h={55 * s} r={6} fill="#BFE3EC" k={k + 'wi'} shadow={false} />
    <Rect x={x + 50 * s} y={base - 190 * s} w={55 * s} h={55 * s} r={6} fill="#BFE3EC" k={k + 'wj'} shadow={false} />
  </g>
);
const cloud = (x: number, y: number, s: number, k: string, c = '#FFFFFF') => (
  <g key={k}>
    <Ell cx={x} cy={y} rx={90 * s} ry={42 * s} fill={c} k={k + 'a'} shadow={false} />
    <Ell cx={x - 60 * s} cy={y + 10 * s} rx={60 * s} ry={32 * s} fill={c} k={k + 'b'} shadow={false} />
    <Ell cx={x + 65 * s} cy={y + 12 * s} rx={55 * s} ry={30 * s} fill={c} k={k + 'c'} shadow={false} />
  </g>
);
const R0 = (seed: string | undefined, n: string, i = 0) => RNG('bg2', seed ?? '', n, i);

const House: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'house');
  const walls = ['#F2D7A6', '#E8B341', '#F4F0E6', '#8FB7A6', '#D9694A', '#C9D8E8'];
  return (
    <g>
      <Sky c="#A8DDEB" k="hs-sky" />
      {cloud(R.r(150, 350), R.r(180, 320), 1, 'hs-cl1')}
      {cloud(R.r(700, 950), R.r(260, 400), 0.8, 'hs-cl2')}
      <Rect x={-40} y={G - 140} w={W + 80} h={150} r={0} fill="#8CC07E" k="hs-lawn" shadow={false} />
      {[0, 1, 2].map((i) => house(170 + i * 370 + R.r(-30, 30), G - 60, 0.95 + (i % 2) * 0.12, R.pick(walls), R.pick(['#B5583F', '#7A4E2D', '#2B3A55', '#9E4E3A']), 'hs-h' + i))}
      {Array.from({ length: 9 }, (_, i) => <Rect key={i} x={-20 + i * 130} y={G - 120} w={14} h={80} r={4} fill="#F6F0E2" k={'hs-f' + i} />)}
      <Rect x={-40} y={G - 104} w={W + 80} h={12} r={4} fill="#F6F0E2" k="hs-fr" />
      <Ground c="#C9C4BA" k="hs-walk" edge="#8CC07E" />
    </g>
  );
};

const River: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'river');
  return (
    <g>
      <Sky c="#BFE3EC" k="rv-sky" />
      {cloud(R.r(200, 800), R.r(160, 300), 1, 'rv-cl')}
      <Poly p={[[-40, 980], [280, 760], [560, 940], [860, 720], [1120, 900], [1120, 1120], [-40, 1120]]} fill="#7FA6B8" k="rv-mt" />
      <Rect x={-40} y={1060} w={W + 80} h={G - 1060 + 40} r={0} fill="#78B07A" k="rv-bank" shadow={false} />
      <Poly p={[[380, 1060], [700, 1060], [1120, 1240], [1120, H + 40], [-40, H + 40], [-40, 1300]]} fill="#4FA3C7" k="rv-water" shadow={false} />
      {[0, 1, 2, 3].map((i) => (
        <Rect key={i} x={100 + i * 230 + R.r(-30, 30)} y={1380 + i * 110} w={180} h={10} r={5} fill="#FFFFFF" k={'rv-w' + i} shadow={false} opacity={0.55} />
      ))}
      <g transform={`translate(${R.r(620, 820)},1300)`}>
        <Poly p={[[-110, 0], [110, 0], [80, 40], [-80, 40]]} fill="#8A5B34" k="rv-boat" />
        <Rect x={-6} y={-130} w={10} h={130} r={3} fill="#5B3D24" k="rv-mast" />
        <Poly p={[[6, -125], [90, -30], [6, -30]]} fill="#F6F0E2" k="rv-sail" />
      </g>
      {[0, 1].map((i) => tree(60 + i * 180, 1080, 0.7, '#5E9C63', 'rv-t' + i))}
    </g>
  );
};

const Mountain: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'mt');
  const p1 = R.r(200, 380);
  const p2 = R.r(650, 850);
  return (
    <g>
      <Sky c="#C6E6F0" k="mt-sky" />
      <Ell cx={R.r(780, 960)} cy={R.r(200, 300)} rx={80} ry={80} fill="#FFD25E" k="mt-sun" shadow={false} />
      <Poly p={[[-40, 1150], [p1, 420], [p1 + 300, 1150]]} fill="#6F8FA6" k="mt-a" />
      <Poly p={[[p1 - 70, 560], [p1, 420], [p1 + 70, 560], [p1 + 30, 540], [p1, 580], [p1 - 30, 540]]} fill="#FFFFFF" k="mt-as" shadow={false} />
      <Poly p={[[p2 - 380, 1150], [p2, 520], [p2 + 400, 1150]]} fill="#58778E" k="mt-b" />
      <Poly p={[[p2 - 70, 640], [p2, 520], [p2 + 70, 640], [p2, 620]]} fill="#FFFFFF" k="mt-bs" shadow={false} />
      <Poly p={[[-40, 1200], [400, 1040], [800, 1180], [1120, 1060], [1120, G], [-40, G]]} fill="#6FA86F" k="mt-hill" />
      {[0, 1, 2, 3].map((i) => pine(R.r(40, 1040), G - 10, R.r(0.5, 0.8), '#3F7A4A', 'mt-p' + i))}
      <Ground c="#86B97A" k="mt-g" edge="#6FA86F" />
    </g>
  );
};

const Forest: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'fo');
  const greens = ['#3F7A4A', '#4E8A55', '#5E9C63', '#2F6B45'];
  return (
    <g>
      <Sky c="#CFE8D5" k="fo-sky" />
      {Array.from({ length: 8 }, (_, i) => tree(i * 150 + R.r(-30, 30), 1150, R.r(0.9, 1.3), shade(R.pick(greens), 0.15), 'fo-b' + i, '#7A5A3A'))}
      {Array.from({ length: 6 }, (_, i) => tree(40 + i * 200 + R.r(-40, 40), G, R.r(1.1, 1.5), R.pick(greens), 'fo-f' + i))}
      <Ground c="#5E8C4E" k="fo-g" edge="#4E7A40" />
      {Array.from({ length: 10 }, (_, i) => (
        <Ell key={i} cx={R.r(0, W)} cy={R.r(G + 40, H - 80)} rx={R.r(18, 34)} ry={R.r(10, 18)} fill={R.pick(['#E8B341', '#F27BA0', '#FFFFFF'])} k={'fo-fl' + i} shadow={false} />
      ))}
    </g>
  );
};

const ForestFire: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'ff');
  return (
    <g>
      <Sky c="#F0A35E" k="ff-sky" />
      <Ell cx={540} cy={900} rx={900} ry={520} fill="#E8743A" k="ff-glow" shadow={false} opacity={0.6} />
      {Array.from({ length: 7 }, (_, i) => (
        <Ell key={i} cx={R.r(0, W)} cy={R.r(150, 650)} rx={R.r(140, 260)} ry={R.r(70, 120)} fill="#6E5A55" k={'ff-sm' + i} shadow={false} opacity={0.55} />
      ))}
      {Array.from({ length: 7 }, (_, i) => {
        const x = i * 165 + R.r(-30, 30);
        const s = R.r(1.0, 1.4);
        return (
          <g key={i}>
            <Rect x={x - 12 * s} y={G - 260 * s} w={24 * s} h={260 * s} r={4} fill="#2B2220" k={'ff-t' + i} />
            <Poly p={[[x, G - 560 * s], [x + 90 * s, G - 300 * s], [x + 40 * s, G - 330 * s], [x + 70 * s, G - 200 * s], [x - 70 * s, G - 200 * s], [x - 40 * s, G - 330 * s], [x - 90 * s, G - 300 * s]]}
              fill={i % 2 ? '#FF6B2C' : '#FFB23F'} k={'ff-fl' + i} />
          </g>
        );
      })}
      <Ground c="#3A2E2A" k="ff-g" edge="#5A3A2A" />
    </g>
  );
};

const Farm: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'fa');
  return (
    <g>
      <Sky c="#BFE3EC" k="fa-sky" />
      {cloud(R.r(150, 450), R.r(180, 330), 1, 'fa-cl')}
      <Poly p={[[-40, 900], [400, 820], [900, 880], [1120, 840], [1120, 1000], [-40, 1000]]} fill="#7FA6B8" k="fa-far" />
      {Array.from({ length: 6 }, (_, i) => (
        <Rect key={i} x={-40} y={980 + i * 70} w={W + 80} h={70} r={0} fill={i % 2 ? '#9FCB5E' : '#B7D96C'} k={'fa-r' + i} shadow={false} />
      ))}
      {Array.from({ length: 30 }, (_, i) => (
        <Rect key={i} x={(i % 10) * 112 + 20} y={1000 + Math.floor(i / 10) * 140} w={8} h={36} r={3} fill="#5E9C63" k={'fa-s' + i} shadow={false} />
      ))}
      {house(R.r(760, 900), 1000, 0.6, '#F2D7A6', '#7A4E2D', 'fa-h')}
      <Ground c="#A3C46A" k="fa-g" edge="#8BB35A" />
    </g>
  );
};

const Village: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'vl');
  return (
    <g>
      <Sky c="#CDEBF0" k="vl-sky" />
      {cloud(R.r(600, 950), R.r(180, 300), 0.9, 'vl-cl')}
      <Poly p={[[-40, 1000], [300, 880], [700, 980], [1120, 900], [1120, 1100], [-40, 1100]]} fill="#8DB89A" k="vl-hill" />
      {[0, 1].map((i) => house(240 + i * 520 + R.r(-40, 40), 1200, 0.9, '#E6D3B0', '#9E4E3A', 'vl-h' + i))}
      {Array.from({ length: 5 }, (_, i) => {
        const x = R.r(0, W);
        return (
          <g key={i}>
            {[0, 1, 2].map((j) => <Rect key={j} x={x + j * 22} y={760 + j * 20} w={12} h={480} r={6} fill="#7FA35A" k={'vl-b' + i + j} />)}
            <Ell cx={x + 22} cy={760} rx={70} ry={40} fill="#5E9C63" k={'vl-bl' + i} />
          </g>
        );
      })}
      <Ground c="#C8A878" k="vl-g" edge="#A9C08A" />
    </g>
  );
};

const Market: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'mk');
  const aw = ['#D9694A', '#2E8B8B', '#E8B341', '#7A57D0', '#F27BA0'];
  return (
    <g>
      <Sky c="#F3E5C9" k="mk-wall" />
      {[0, 1, 2].map((i) => {
        const x = -20 + i * 370;
        const c = R.pick(aw);
        return (
          <g key={i}>
            <Rect x={x} y={760} w={340} h={500} r={6} fill="#C08A54" k={'mk-st' + i} />
            {Array.from({ length: 5 }, (_, j) => (
              <Poly key={j} p={[[x + j * 68, 700], [x + (j + 1) * 68, 700], [x + (j + 1) * 68, 800], [x + j * 68 + 34, 830], [x + j * 68, 800]]} fill={j % 2 ? c : '#FFFFFF'} k={'mk-aw' + i + j} />
            ))}
            {Array.from({ length: 6 }, (_, j) => (
              <Ell key={j} cx={x + 50 + (j % 3) * 110} cy={1150 - Math.floor(j / 3) * 60} rx={36} ry={30} fill={R.pick(['#E8364F', '#FFB23F', '#7BC67E', '#FF8A5B', '#A374E8'])} k={'mk-f' + i + j} />
            ))}
          </g>
        );
      })}
      <Ground c="#B9A58A" k="mk-g" edge="#9E8B70" />
    </g>
  );
};

const Park: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'pk');
  return (
    <g>
      <Sky c="#B8E0F0" k="pk-sky" />
      {cloud(R.r(200, 900), R.r(150, 320), 1.1, 'pk-cl')}
      <Rect x={-40} y={1050} w={W + 80} h={G - 1010} r={0} fill="#86C07A" k="pk-lawn" shadow={false} />
      {[0, 1, 2].map((i) => tree(R.r(60, 1020), 1180, R.r(0.9, 1.3), R.pick(['#5E9C63', '#4E8A55', '#7BC67E']), 'pk-t' + i))}
      <g transform={`translate(${R.r(650, 850)},1250)`}>
        <Rect x={-150} y={-60} w={300} h={22} r={6} fill="#C08A54" k="pk-bs" />
        <Rect x={-150} y={-110} w={300} h={18} r={6} fill="#C08A54" k="pk-bb" />
        <Rect x={-130} y={-40} w={14} h={50} r={4} fill="#5B3D24" k="pk-l1" />
        <Rect x={116} y={-40} w={14} h={50} r={4} fill="#5B3D24" k="pk-l2" />
      </g>
      <Ground c="#C9C4BA" k="pk-path" edge="#86C07A" />
    </g>
  );
};

const Road: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'rd');
  const cars = ['#E8364F', '#2E8B8B', '#FFC93C', '#4C8DF0', '#F4F0E6'];
  return (
    <g>
      <Sky c="#A9D5E8" k="rd-sky" />
      {Array.from({ length: 6 }, (_, i) => {
        const h = R.r(400, 760);
        return <Rect key={i} x={-40 + i * 190} y={1000 - h} w={170} h={h} r={4} fill={['#8AA1B5', '#6C8BA8', '#9AB0C2'][i % 3]} k={'rd-b' + i} />;
      })}
      <Rect x={-40} y={1000} w={W + 80} h={G - 960} r={0} fill="#C9C4BA" k="rd-walk" shadow={false} />
      <Rect x={R.r(80, 200)} y={760} w={20} h={300} r={4} fill="#3D4F70" k="rd-pole" />
      <g transform={`translate(${R.r(80, 200) - 30},700)`}>
        <Rect x={0} y={0} w={80} h={200} r={14} fill="#2B3A55" k="rd-tl" />
        <Ell cx={40} cy={40} rx={24} ry={24} fill="#E8364F" k="rd-r" shadow={false} />
        <Ell cx={40} cy={100} rx={24} ry={24} fill="#FFC93C" k="rd-y" shadow={false} />
        <Ell cx={40} cy={160} rx={24} ry={24} fill="#3CC27A" k="rd-g" shadow={false} />
      </g>
      <Ground c="#6E6E6A" k="rd-asph" />
      {[0, 1].map((i) => (
        <g key={i} transform={`translate(${R.r(300, 900)},${G + 110 + i * 170})`}>
          <Rect x={-150} y={-70} w={300} h={80} r={24} fill={R.pick(cars)} k={'rd-c' + i} />
          <Rect x={-90} y={-120} w={180} h={60} r={20} fill={R.pick(cars)} k={'rd-ct' + i} />
          <Ell cx={-90} cy={14} rx={32} ry={32} fill="#2B2220" k={'rd-w1' + i} />
          <Ell cx={90} cy={14} rx={32} ry={32} fill="#2B2220" k={'rd-w2' + i} />
        </g>
      ))}
      {[0, 1, 2, 3].map((i) => <Rect key={i} x={40 + i * 280} y={1640} w={150} h={18} r={6} fill="#F6F0E2" k={'rd-l' + i} shadow={false} />)}
    </g>
  );
};

const Airport: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'ap');
  return (
    <g>
      <Sky c="#B3DCF0" k="ap-sky" />
      {cloud(R.r(150, 400), R.r(200, 340), 1, 'ap-cl')}
      <g transform={`translate(${R.r(500, 800)},${R.r(380, 520)}) rotate(-12)`}>
        <Ell cx={0} cy={0} rx={240} ry={42} fill="#F4F0E6" k="ap-body" />
        <Poly p={[[-40, 0], [80, 0], [-60, 170], [-120, 170]]} fill="#C9D8E8" k="ap-wing" />
        <Poly p={[[-200, -10], [-170, -10], [-230, -110], [-260, -110]]} fill="#E8364F" k="ap-tail" />
        {[0, 1, 2, 3, 4].map((i) => <Ell key={i} cx={-80 + i * 50} cy={-8} rx={10} ry={10} fill="#4C8DF0" k={'ap-win' + i} shadow={false} />)}
      </g>
      <Rect x={-40} y={1000} w={W + 80} h={160} r={0} fill="#C9D8E8" k="ap-term" />
      {Array.from({ length: 10 }, (_, i) => <Rect key={i} x={i * 115} y={1030} w={90} h={90} r={6} fill="#7FB3D8" k={'ap-tw' + i} shadow={false} />)}
      <Ground c="#7C7C78" k="ap-run" />
      {[0, 1, 2, 3].map((i) => <Rect key={i} x={60 + i * 270} y={1600} w={160} h={20} r={6} fill="#FFFFFF" k={'ap-l' + i} shadow={false} />)}
    </g>
  );
};

const Factory: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'fc');
  return (
    <g>
      <Sky c="#CFD6DC" k="fc-sky" />
      {[0, 1, 2].map((i) => {
        const x = R.r(100, 950);
        return (
          <g key={i}>
            <Rect x={x} y={420} w={70} h={600} r={6} fill="#9E4E3A" k={'fc-ch' + i} />
            <Ell cx={x + 40} cy={360} rx={90} ry={50} fill="#9AA3AB" k={'fc-sm' + i} shadow={false} opacity={0.8} />
            <Ell cx={x + 110} cy={290} rx={110} ry={56} fill="#B5BCC2" k={'fc-sm2' + i} shadow={false} opacity={0.7} />
          </g>
        );
      })}
      <Poly p={[[-40, 1000], [-40, 820], [200, 920], [200, 820], [440, 920], [440, 820], [680, 920], [680, 820], [920, 920], [920, 820], [1120, 920], [1120, 1000]]} fill="#6C7A89" k="fc-roof" />
      <Rect x={-40} y={1000} w={W + 80} h={G - 960} r={0} fill="#8A96A3" k="fc-wall" />
      {Array.from({ length: 8 }, (_, i) => <Rect key={i} x={30 + i * 135} y={1060} w={90} h={120} r={6} fill="#F6D27A" k={'fc-w' + i} shadow={false} />)}
      <Ground c="#5E6670" k="fc-g" edge="#4A525C" />
    </g>
  );
};

const Underwater: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'uw');
  return (
    <g>
      <Sky c="#2F7FB0" k="uw-sea" />
      <Ell cx={540} cy={-100} rx={900} ry={500} fill="#5FB4DA" k="uw-light" shadow={false} opacity={0.6} />
      {Array.from({ length: 5 }, (_, i) => (
        <Poly key={i} p={[[R.r(0, W), -40], [R.r(0, W) + 60, -40], [R.r(0, W) + 200, 1200], [R.r(0, W) + 120, 1200]]} fill="#FFFFFF" k={'uw-ray' + i} shadow={false} opacity={0.08} />
      ))}
      {Array.from({ length: 5 }, (_, i) => {
        const x = R.r(80, 1000);
        const y = R.r(400, 1000);
        const c = R.pick(['#FFB23F', '#FF6B2C', '#F27BA0', '#FFE27A']);
        return (
          <g key={i}>
            <Ell cx={x} cy={y} rx={60} ry={34} fill={c} k={'uw-f' + i} />
            <Poly p={[[x + 50, y], [x + 100, y - 30], [x + 100, y + 30]]} fill={c} k={'uw-ft' + i} />
            <Ell cx={x - 30} cy={y - 6} rx={7} ry={7} fill="#1F2738" k={'uw-fe' + i} shadow={false} />
          </g>
        );
      })}
      {Array.from({ length: 7 }, (_, i) => {
        const x = R.r(0, W);
        return <Poly key={i} p={[[x, G], [x + 30, G - R.r(200, 380)], [x + 60, G]]} fill={R.pick(['#3CC27A', '#2E8B5B', '#7BC67E'])} k={'uw-w' + i} />;
      })}
      <Ground c="#E6D29A" k="uw-sand" edge="#D1BC80" />
    </g>
  );
};

const Desert: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'ds');
  return (
    <g>
      <Sky c="#F7D9A0" k="ds-sky" />
      <Ell cx={R.r(700, 950)} cy={R.r(220, 320)} rx={110} ry={110} fill="#FFF0B0" k="ds-sun" shadow={false} />
      <Poly p={[[-40, 1050], [300, 900], [700, 1020], [1120, 880], [1120, 1200], [-40, 1200]]} fill="#E3B26A" k="ds-d1" />
      <Poly p={[[-40, 1180], [400, 1080], [800, 1160], [1120, 1100], [1120, G], [-40, G]]} fill="#D69E55" k="ds-d2" />
      {[0, 1].map((i) => {
        const x = R.r(100, 980);
        return (
          <g key={i}>
            <Rect x={x - 22} y={G - 320} w={44} h={320} r={20} fill="#4E9A55" k={'ds-c' + i} />
            <Rect x={x - 80} y={G - 240} w={30} h={110} r={14} fill="#4E9A55" k={'ds-a' + i} />
            <Rect x={x + 50} y={G - 280} w={30} h={120} r={14} fill="#4E9A55" k={'ds-b' + i} />
          </g>
        );
      })}
      <Ground c="#E8C07A" k="ds-g" edge="#D6A862" />
    </g>
  );
};

const SnowLand: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'sn');
  return (
    <g>
      <Sky c="#D8E8F2" k="sn-sky" />
      <Poly p={[[-40, 1000], [300, 700], [600, 950], [900, 680], [1120, 900], [1120, 1150], [-40, 1150]]} fill="#B8CCDA" k="sn-mt" />
      <Poly p={[[-40, 1150], [500, 1050], [1120, 1140], [1120, G], [-40, G]]} fill="#F4F8FB" k="sn-hill" />
      {Array.from({ length: 5 }, (_, i) => pine(R.r(40, 1040), G - 20, R.r(0.6, 0.9), '#3F6E5A', 'sn-p' + i))}
      <g transform={`translate(${R.r(700, 950)},${G - 10})`}>
        <Ell cx={0} cy={-70} rx={80} ry={75} fill="#FFFFFF" k="sn-b1" />
        <Ell cx={0} cy={-190} rx={56} ry={52} fill="#FFFFFF" k="sn-b2" />
        <Poly p={[[0, -195], [50, -185], [0, -178]]} fill="#FF8A5B" k="sn-n" />
      </g>
      <Ground c="#FFFFFF" k="sn-g" edge="#E6EEF4" />
    </g>
  );
};

const Construction: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'cs');
  const cx = R.r(650, 900);
  return (
    <g>
      <Sky c="#BCDDEA" k="cs-sky" />
      <Rect x={cx} y={300} w={40} h={1000} r={4} fill="#FFC93C" k="cs-mast" />
      <Rect x={cx - 420} y={300} w={640} h={34} r={4} fill="#FFC93C" k="cs-jib" />
      <Rect x={cx - 360} y={334} w={6} h={300} r={2} fill="#3D4F70" k="cs-cable" />
      <Rect x={cx - 400} y={634} w={90} h={60} r={6} fill="#9E4E3A" k="cs-load" />
      {[0, 1].map((i) => (
        <g key={i}>
          <Rect x={80 + i * 280} y={700 - i * 120} w={240} h={G - 700 + i * 120} r={4} fill="#B7B0A5" k={'cs-bd' + i} />
          {Array.from({ length: 5 }, (_, j) => <Rect key={j} x={80 + i * 280} y={760 - i * 120 + j * 120} w={240} h={10} r={0} fill="#8A847A" k={'cs-fl' + i + j} shadow={false} />)}
        </g>
      ))}
      <Ground c="#B48A5A" k="cs-g" edge="#9A7448" />
      {[0, 1, 2].map((i) => <Poly key={i} p={[[700 + i * 90, G], [740 + i * 90, G - 90], [780 + i * 90, G]]} fill="#FF6B2C" k={'cs-cone' + i} />)}
    </g>
  );
};

const Flood: React.FC<SP> = ({ seed }) => {
  const R = R0(seed, 'fl');
  return (
    <g>
      <Sky c="#9AA8B5" k="fl-sky" />
      {cloud(R.r(200, 500), 220, 1.3, 'fl-cl1', '#7C8896')}
      {cloud(R.r(650, 950), 300, 1.1, 'fl-cl2', '#6E7A88')}
      {[0, 1, 2].map((i) => house(180 + i * 360 + R.r(-30, 30), 1220, 0.95, R.pick(['#E6D3B0', '#C9D8E8', '#F2D7A6']), '#7A4E2D', 'fl-h' + i))}
      <Rect x={-40} y={1060} w={W + 80} h={H - 1020} r={0} fill="#7E6A4E" k="fl-water" shadow={false} opacity={0.92} />
      {Array.from({ length: 6 }, (_, i) => (
        <Rect key={i} x={R.r(-20, 900)} y={1100 + i * 120} w={R.r(160, 260)} h={10} r={5} fill="#A89272" k={'fl-w' + i} shadow={false} />
      ))}
    </g>
  );
};

const THEMES2: Record<string, React.FC<SP>> = {
  house: House, river: River, mountain: Mountain, forest: Forest, forest_fire: ForestFire, farm: Farm, village: Village,
  market: Market, park: Park, road: Road, airport: Airport, factory: Factory, underwater: Underwater, desert: Desert,
  snow_land: SnowLand, construction: Construction, flood: Flood,
};

export const THEMES: Record<string, React.FC<{ pal: Pal; screen?: ScreenContent; seed?: string }>> = {
  news_studio: NewsStudio,
  night_sky: NightSky,
  city: City,
  nature: Nature,
  beach: Beach,
  classroom: Classroom,
  hospital: Hospital,
  finance: Finance,
  stadium: Stadium,
  tech: Tech,
  ...THEMES2,
};

import React from 'react';
import { Ell, Poly, Rect } from './Piece';
import { CUTOUT, shade } from '../styles/cutout';
import { RNG } from '../lib/kit';
import { useStyle } from '../styles';
import { ScreenContent, THEMES } from './Themes';
import { TodTint } from './Weather';
import { SceneDraw, SceneSpec, useSceneLib } from './SceneDraw';
import SCENES from './scenes.json';

/** 54 bối cảnh dựng sẵn dạng công thức (scenes.json) */
export const SCENE_SPECS = SCENES as unknown as Record<string, { vi: string; spec: SceneSpec }>;

export const FLOOR_Y = 1360;
const W = 1080;
const H = 1920;
const P = CUTOUT.palette;

type Pal = { wall: string; floor: string; accent: string };
type SetProps = { pal: Pal; locale: string };

const Floor: React.FC<{ pal: Pal; k: string }> = ({ pal, k }) => (
  <g>
    <Rect x={-40} y={FLOOR_Y} w={W + 80} h={H - FLOOR_Y + 40} r={0} fill={pal.floor} k={k + 'floor'} shadow={false} wob={2} />
    {[0, 1, 2, 3].map((i) => (
      <Rect
        key={i}
        x={-40}
        y={FLOOR_Y + 70 + i * 120}
        w={W + 80}
        h={8}
        r={2}
        fill={shade(pal.floor, -0.12)}
        k={k + 'pl' + i}
        shadow={false}
        wob={1.5}
      />
    ))}
    <Rect x={-40} y={FLOOR_Y - 26} w={W + 80} h={30} r={0} fill={shade(pal.wall, -0.18)} k={k + 'skirting'} wob={1.5} />
  </g>
);

const Window: React.FC<{ x: number; y: number; w: number; h: number; k: string; frame: string; sky?: string }> = ({
  x,
  y,
  w,
  h,
  k,
  frame,
  sky = '#A9D3D9',
}) => (
  <g>
    <Rect x={x} y={y} w={w} h={h} r={10} fill={frame} k={k + 'wf'} />
    <Rect x={x + 18} y={y + 18} w={w - 36} h={h - 36} r={6} fill={sky} k={k + 'ws'} shadow={false} />
    <Ell cx={x + w * 0.3} cy={y + h * 0.35} rx={w * 0.16} ry={h * 0.07} fill="#F6F0E2" k={k + 'cl'} shadow={false} />
    <Rect x={x + w / 2 - 7} y={y + 18} w={14} h={h - 36} r={2} fill={frame} k={k + 'wm'} shadow={false} />
    <Rect x={x + 18} y={y + h / 2 - 7} w={w - 36} h={14} r={2} fill={frame} k={k + 'wh'} shadow={false} />
  </g>
);

const Plant: React.FC<{ x: number; y: number; k: string; s?: number }> = ({ x, y, k, s = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    {[-40, -15, 15, 40].map((a, i) => (
      <g key={i} transform={`rotate(${a})`}>
        <Ell cx={0} cy={-120} rx={30} ry={95} fill={i % 2 ? '#4E8F5A' : '#63A56B'} k={k + 'lf' + i} />
      </g>
    ))}
    <Poly p={[[-60, -40], [60, -40], [44, 70], [-44, 70]]} fill={P.terra} k={k + 'pot'} />
  </g>
);

const LivingRoom: React.FC<{ pal: Pal }> = ({ pal }) => (
  <g>
    <Window x={120} y={360} w={380} h={460} k="lr" frame={P.cream} />
    <Rect x={640} y={430} w={250} h={190} r={8} fill={P.yellow} k="lrpic" />
    <Rect x={662} y={452} w={206} h={146} r={4} fill={pal.accent} k="lrpic2" shadow={false} />
    <Poly p={[[690, 580], [760, 490], [830, 580]]} fill={P.cream} k="lrmtn" shadow={false} />
    {/* sofa */}
    <Rect x={60} y={1080} w={960} h={190} r={40} fill={pal.accent} k="sofaback" />
    <Rect x={30} y={1200} w={1020} h={170} r={34} fill={shade(pal.accent, -0.12)} k="sofaseat" />
    <Rect x={10} y={1130} w={110} h={240} r={40} fill={shade(pal.accent, 0.1)} k="sofaarm1" />
    <Rect x={960} y={1130} w={110} h={240} r={40} fill={shade(pal.accent, 0.1)} k="sofaarm2" />
    <Rect x={230} y={1130} w={140} h={110} r={30} fill={P.yellow} k="pillow" />
    <Plant x={960} y={1010} k="lrplant" s={0.8} />
    {/* đèn cây */}
    <Rect x={70} y={640} w={14} h={440} r={6} fill={P.navy} k="lamp" />
    <Poly p={[[10, 560], [144, 560], [118, 660], [36, 660]]} fill={P.yellow} k="lampshade" />
  </g>
);

const CafeIntl: React.FC<{ pal: Pal }> = ({ pal }) => (
  <g>
    <Rect x={110} y={300} w={460} h={330} r={10} fill="#2F3B3A" k="menuboard" />
    {[0, 1, 2, 3].map((i) => (
      <Rect key={i} x={150} y={350 + i * 64} w={300 - (i % 2) * 90} h={12} r={5} fill="#E9E4D4" opacity={0.8} k={'mb' + i} shadow={false} />
    ))}
    {[300, 780].map((x, i) => (
      <g key={i}>
        <Rect x={x - 4} y={0} w={8} h={160} r={3} fill={P.navy} k={'pc' + i} shadow={false} />
        <Ell cx={x} cy={185} rx={70} ry={40} fill={P.yellow} k={'pl' + i} />
      </g>
    ))}
    {/* quầy + máy pha espresso */}
    <Rect x={600} y={900} w={460} h={460} r={8} fill={shade(pal.accent, -0.1)} k="counter" />
    <Rect x={580} y={880} w={500} h={34} r={8} fill="#8A5A3B" k="ctop" />
    <Rect x={700} y={720} w={220} h={160} r={18} fill="#C9CFD6" k="espresso" />
    <Rect x={740} y={760} w={140} h={30} r={8} fill={P.navy} k="espresso2" shadow={false} />
    <Rect x={760} y={820} w={24} h={50} r={6} fill={P.navy} k="spout1" shadow={false} />
    <Rect x={836} y={820} w={24} h={50} r={6} fill={P.navy} k="spout2" shadow={false} />
    {/* ghế quầy bar */}
    {[220, 420].map((x, i) => (
      <g key={i}>
        <Ell cx={x} cy={1150} rx={70} ry={22} fill={P.terra} k={'bs' + i} />
        <Rect x={x - 8} y={1160} w={16} h={200} r={4} fill={P.navy} k={'bsl' + i} />
        <Ell cx={x} cy={1360} rx={50} ry={12} fill={P.navy} k={'bsf' + i} />
      </g>
    ))}
    <Rect x={640} y={820} w={46} h={60} r={8} fill="#FFFFFF" k="cupi" />
  </g>
);

const Cafe: React.FC<{ pal: Pal }> = ({ pal }) => (
  <g>
    {/* cửa cuốn + mái hiên */}
    <Rect x={80} y={300} w={920} h={760} r={6} fill={shade(pal.wall, -0.1)} k="shutter" />
    {Array.from({ length: 12 }).map((_, i) => (
      <Rect key={i} x={80} y={330 + i * 60} w={920} h={10} r={2} fill={shade(pal.wall, -0.22)} k={'sl' + i} shadow={false} wob={1} />
    ))}
    <Poly
      p={[[30, 250], [1050, 250], [1010, 380], [70, 380]]}
      fill={P.terra}
      k="awning"
    />
    {[0, 1, 2, 3, 4].map((i) => (
      <Poly key={i} p={[[70 + i * 190, 380], [165 + i * 190, 380], [118 + i * 190, 430]]} fill={P.cream} k={'aw' + i} />
    ))}
    {/* bàn thấp + ghế nhựa */}
    <Rect x={390} y={1250} w={300} h={30} r={8} fill={P.navy} k="tabletop" />
    <Rect x={420} y={1280} w={20} h={110} r={4} fill={P.navy} k="tl1" />
    <Rect x={640} y={1280} w={20} h={110} r={4} fill={P.navy} k="tl2" />
    <Rect x={450} y={1200} w={50} h={56} r={8} fill="#F6F0E2" k="cup1" />
    <Rect x={580} y={1210} w={46} h={46} r={8} fill={P.yellow} k="cup2" />
    {[[150, '#D9694A'], [860, '#2E8B8B']].map(([x, c], i) => (
      <g key={i}>
        <Rect x={(x as number) - 70} y={1290} w={140} h={26} r={10} fill={c as string} k={'st' + i} />
        <Poly
          p={[[(x as number) - 60, 1316], [(x as number) + 60, 1316], [(x as number) + 70, 1400], [(x as number) - 70, 1400]]}
          fill={shade(c as string, -0.1)}
          k={'stl' + i}
        />
      </g>
    ))}
    <Rect x={530} y={120} w={8} h={150} r={3} fill={P.navy} k="cord" shadow={false} />
    <Poly p={[[470, 270], [600, 270], [570, 210], [500, 210]]} fill={P.yellow} k="hlamp" />
    <Plant x={980} y={1250} k="cplant" s={0.9} />
  </g>
);

const Office: React.FC<{ pal: Pal }> = ({ pal }) => (
  <g>
    <Rect x={90} y={300} w={560} h={600} r={10} fill={P.navy} k="ofwin" />
    {[0, 1, 2, 3].map((i) => {
      const R = RNG('bld', i);
      const h = R.r(200, 420);
      return <Rect key={i} x={120 + i * 130} y={870 - h} w={110} h={h} r={4} fill={shade(P.teal, -0.1 + i * 0.08)} k={'ob' + i} shadow={false} />;
    })}
    <Rect x={720} y={380} w={280} h={380} r={10} fill="#F6F0E2" k="board" />
    {[0, 1, 2].map((i) => (
      <Rect key={i} x={760} y={440 + i * 70} w={180 - i * 40} h={14} r={6} fill={i === 1 ? P.terra : P.teal} k={'bl' + i} shadow={false} />
    ))}
    <Ell cx={860} cy={240} rx={70} ry={70} fill="#F6F0E2" k="clock" />
    <Rect x={856} y={190} w={8} h={54} r={3} fill={P.navy} k="ch1" shadow={false} />
    <Rect x={856} y={236} w={40} h={8} r={3} fill={P.navy} k="ch2" shadow={false} />
    {/* bàn làm việc */}
    <Rect x={40} y={1180} w={1000} h={40} r={8} fill={shade(pal.floor, -0.25)} k="desk" />
    <Rect x={80} y={1220} w={30} h={170} r={6} fill={shade(pal.floor, -0.35)} k="dl1" />
    <Rect x={970} y={1220} w={30} h={170} r={6} fill={shade(pal.floor, -0.35)} k="dl2" />
    <Poly p={[[700, 1180], [900, 1180], [930, 1070], [730, 1070]]} fill="#3D4A63" k="laptop" />
    <Rect x={180} y={1110} w={60} h={70} r={10} fill={P.yellow} k="mug" />
  </g>
);

const StreetIntl: React.FC<{ pal: Pal }> = () => (
  <g>
    <Rect x={-40} y={-40} w={W + 80} h={FLOOR_Y + 60} r={0} fill="#BFDCDD" k="sky" shadow={false} />
    {[0, 1, 2].map((i) => {
      const x = -30 + i * 380;
      const h = 820 + (i % 2) * 120;
      return (
        <g key={i}>
          <Rect x={x} y={FLOOR_Y - h} w={360} h={h} r={4} fill={['#B5583F', '#9E4E3A', '#C2694C'][i]} k={'bh' + i} />
          {[0, 1, 2].map((j) => (
            <g key={j}>
              <Rect x={x + 50} y={FLOOR_Y - h + 80 + j * 230} w={100} h={140} r={4} fill="#F6F0E2" k={'bw' + i + j} shadow={false} />
              <Rect x={x + 210} y={FLOOR_Y - h + 80 + j * 230} w={100} h={140} r={4} fill="#F6F0E2" k={'bv' + i + j} shadow={false} />
            </g>
          ))}
          <Rect x={x + 130} y={FLOOR_Y - 220} w={100} h={220} r={6} fill={P.navy} k={'bd' + i} />
        </g>
      );
    })}
    <Rect x={-40} y={FLOOR_Y} w={W + 80} h={H - FLOOR_Y + 40} r={0} fill="#8E8E8A" k="road" shadow={false} />
    <Rect x={-40} y={FLOOR_Y} w={W + 80} h={60} r={0} fill="#C9C4BA" k="curb" />
    {/* cây + xe hơi */}
    <Rect x={70} y={980} w={26} h={380} r={6} fill="#6B4A2B" k="trunk" />
    <Ell cx={83} cy={930} rx={120} ry={110} fill="#5E9C63" k="tree" />
    <g transform="translate(800,1360)">
      <Ell cx={-110} cy={0} rx={46} ry={46} fill={P.navy} k="cw1" />
      <Ell cx={110} cy={0} rx={46} ry={46} fill={P.navy} k="cw2" />
      <Rect x={-200} y={-120} w={400} h={110} r={30} fill={P.yellow} k="carb" />
      <Rect x={-120} y={-190} w={230} h={90} r={26} fill={P.yellow} k="cart" />
      <Rect x={-100} y={-176} w={90} h={62} r={10} fill="#BFDCDD" k="carw1" shadow={false} />
      <Rect x={0} y={-176} w={90} h={62} r={10} fill="#BFDCDD" k="carw2" shadow={false} />
    </g>
  </g>
);

const Street: React.FC<{ pal: Pal }> = () => {
  const houses = ['#E8B341', '#2E8B8B', '#D9694A', '#F2D7A6', '#8FB7A6'];
  return (
    <g>
      <Rect x={-40} y={-40} w={W + 80} h={FLOOR_Y + 60} r={0} fill="#BFDCDD" k="sky" shadow={false} />
      <Ell cx={850} cy={260} rx={90} ry={90} fill={P.yellow} k="sun" shadow={false} />
      {houses.map((c, i) => {
        const R = RNG('house', i);
        const h = R.r(620, 900);
        const x = -20 + i * 225;
        return (
          <g key={i}>
            <Rect x={x} y={FLOOR_Y - h} w={220} h={h} r={4} fill={c} k={'h' + i} />
            {[0, 1, 2].map((j) => (
              <Rect key={j} x={x + 50} y={FLOOR_Y - h + 70 + j * 190} w={120} h={110} r={6} fill="#F6F0E2" k={'hw' + i + j} shadow={false} />
            ))}
            <Rect x={x + 30} y={FLOOR_Y - h + 180} w={160} h={16} r={3} fill={P.navy} k={'bal' + i} shadow={false} />
          </g>
        );
      })}
      {/* dây điện */}
      <path d="M-20,520 Q540,600 1100,500" stroke={P.navy} strokeWidth={5} fill="none" />
      <path d="M-20,560 Q540,660 1100,540" stroke={P.navy} strokeWidth={4} fill="none" />
      <Rect x={-40} y={FLOOR_Y} w={W + 80} h={H - FLOOR_Y + 40} r={0} fill="#9A9184" k="road" shadow={false} />
      <Rect x={-40} y={FLOOR_Y} w={W + 80} h={60} r={0} fill="#C9BFAE" k="curb" />
      {/* xe máy */}
      <g transform="translate(820,1330)">
        <Ell cx={-90} cy={0} rx={52} ry={52} fill={P.navy} k="mw1" />
        <Ell cx={90} cy={0} rx={52} ry={52} fill={P.navy} k="mw2" />
        <Poly p={[[-120, -40], [60, -60], [120, -30], [100, 0], [-100, 0]]} fill={P.terra} k="mbody" />
        <Rect x={-70} y={-90} w={110} h={34} r={14} fill={P.ink} k="mseat" />
      </g>
    </g>
  );
};

const Kitchen: React.FC<{ pal: Pal }> = ({ pal }) => (
  <g>
    {[0, 1, 2].map((i) => (
      <Rect key={i} x={60 + i * 230} y={260} w={210} h={300} r={10} fill={shade(pal.accent, i * 0.06)} k={'cab' + i} />
    ))}
    <Rect x={770} y={260} w={250} h={1100} r={20} fill="#E4E7E6" k="fridge" />
    <Rect x={770} y={640} w={250} h={10} r={2} fill="#B9BEBD" k="fline" shadow={false} />
    <Rect x={980} y={400} w={14} h={160} r={6} fill={P.navy} k="fh1" shadow={false} />
    <Rect x={40} y={1060} w={720} h={300} r={10} fill={shade(pal.accent, -0.15)} k="counter" />
    <Rect x={30} y={1040} w={740} h={34} r={8} fill={P.cream} k="ctop" />
    <Ell cx={300} cy={990} rx={110} ry={30} fill={P.navy} k="potlid" />
    <Rect x={200} y={980} w={200} h={70} r={14} fill={P.terra} k="pot" />
    <Window x={120} y={620} w={300} h={300} k="kw" frame={P.cream} />
  </g>
);

const Stairwell: React.FC<{ pal: Pal }> = ({ pal }) => {
  const steps = 9;
  const stepW = 150;
  const stepH = 44;
  const x0 = -60;
  const yBase = 1774;
  const railY = (x: number) => yBase - 300 - ((x - x0) / stepW) * stepH;
  const P1: Array<[number, number]> = [[x0, yBase + 200]];
  for (let i = 0; i < steps; i++) {
    P1.push([x0 + i * stepW, yBase - i * stepH]);
    P1.push([x0 + (i + 1) * stepW, yBase - i * stepH]);
  }
  P1.push([x0 + steps * stepW, yBase + 200]);
  return (
    <g>
      <Rect x={560} y={150} w={420} h={520} r={10} fill={P.navy} k="swwin" />
      <Rect x={578} y={168} w={384} h={484} r={6} fill="#A9D3D9" k="swsky" shadow={false} />
      {[0, 1, 2, 3].map((i) => {
        const R = RNG('swb', i);
        const h = R.r(180, 400);
        return (
          <g key={i}>
            <Rect x={590 + i * 95} y={652 - h} w={80} h={h} r={3} fill={shade(P.navy, 0.1 + i * 0.12)} k={'swb' + i} shadow={false} />
            {Array.from({ length: Math.floor(h / 60) }).map((_, j) => (
              <g key={j}>
                <rect x={602 + i * 95} y={672 - h + j * 60} width={20} height={24} fill={P.yellow} opacity={0.75} />
                <rect x={638 + i * 95} y={672 - h + j * 60} width={20} height={24} fill={P.yellow} opacity={0.75} />
              </g>
            ))}
          </g>
        );
      })}
      <Rect x={-40} y={1180} w={W + 80} h={14} r={3} fill={shade(pal.wall, -0.2)} k="swline" shadow={false} />
      <Poly p={P1} fill={shade(pal.floor, -0.05)} k="steps" />
      {Array.from({ length: steps }).map((_, i) => (
        <Rect key={i} x={x0 + i * stepW} y={yBase - i * stepH} w={stepW} h={14} r={3} fill={shade(pal.floor, 0.15)} k={'nose' + i} shadow={false} wob={1} />
      ))}
      {/* tay vịn */}
      <Poly p={[[-40, railY(-40)], [1120, railY(1120)], [1120, railY(1120) + 20], [-40, railY(-40) + 22]]} fill={P.navy} k="rail" />
      {[0, 1, 2, 3, 4].map((i) => {
        const bx = 40 + i * 240;
        return <Rect key={i} x={bx} y={railY(bx)} w={12} h={290} r={3} fill={P.navy} k={'bal' + i} />;
      })}
    </g>
  );
};

const SETTINGS: Record<string, React.FC<{ pal: Pal }>> = {
  stairwell: Stairwell,
  living_room: LivingRoom,
  cafe: Cafe,
  office: Office,
  street: Street,
  kitchen: Kitchen,
};
export const SETTING_NAMES = [...Object.keys(SETTINGS), ...Object.keys(THEMES)];

const INTL: Record<string, React.FC<{ pal: Pal }>> = { cafe: CafeIntl, street: StreetIntl };

/** Màu tường thay đổi theo video (seed) để các video trong nhà không giống hệt nhau. */
const WALLS = ['#EFE6D2', '#E8EEF2', '#F2E3E6', '#E4EFE2', '#F3EAD6', '#E9E4F2', '#F4E6D2'];
const INDOOR = new Set(['living_room', 'cafe', 'office', 'kitchen', 'stairwell', 'classroom', 'hospital', 'news_studio', 'tech', 'finance', 'market']);

export const Background: React.FC<{ setting: string; pal: Pal; locale?: string; screen?: ScreenContent; seed?: string; tod?: string | null }> = ({
  setting,
  pal,
  locale = 'vi',
  screen,
  seed,
  tod,
}) => {
  const st = useStyle();
  const lib = useSceneLib();
  const T = THEMES[setting];
  // bối cảnh theo công thức: dựng sẵn (scenes.json) hoặc Claude vẽ mới cho video (Thư Viện Bối Cảnh, props.sceneLib)
  const spec = !T ? lib[setting] ?? SCENE_SPECS[setting]?.spec : undefined;
  // biến thể theo video: màu tường trong nhà + thời điểm trong ngày ngoài trời
  const P2 = seed ? { ...pal, wall: RNG('wall', seed).pick(WALLS) } : pal;
  const tint = !INDOOR.has(setting) ? <TodTint tod={tod} W={W} H={H} /> : null;
  if (spec) {
    // bối cảnh trong nhà hoặc đã có sẵn thời điểm (mặt trời/trăng/sao) → không phủ màu thời điểm
    const fixed = (spec.layers ?? []).some((l) => ['wall', 'sun', 'moon', 'stars'].includes(l.t));
    return (
      <g>
        <rect x={-60} y={-60} width={W + 120} height={H + 120} fill={st.color(P2.wall)} />
        <SceneDraw spec={spec} seed={seed} />
        {fixed ? null : <TodTint tod={tod} W={W} H={H} />}
      </g>
    );
  }
  if (T)
    return (
      <g>
        <rect x={-60} y={-60} width={W + 120} height={H + 120} fill={st.color(P2.wall)} />
        <T pal={P2} screen={screen} seed={seed} />
        {tint}
      </g>
    );
  const S = (locale !== 'vi' && INTL[setting]) || SETTINGS[setting] || LivingRoom;
  return (
    <g>
      <rect x={-60} y={-60} width={W + 120} height={H + 120} fill={st.color(P2.wall)} />
      {setting !== 'street' && setting !== 'stairwell' && <Floor pal={P2} k={setting} />}
      <S pal={P2} />
      {tint}
    </g>
  );
};

/** Lớp giấy phủ toàn khung: chấm halftone + hạt giấy + viền tối nhẹ. */
export const PaperOverlay: React.FC<{ kind?: 'paper' | 'soft' | 'vignette' }> = ({ kind = 'paper' }) => (
  <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
    <defs>
      <pattern id="ht" width={16} height={16} patternUnits="userSpaceOnUse" patternTransform="rotate(18)">
        <circle cx={8} cy={8} r={2.2} fill={P.navy} />
      </pattern>
      <filter id="grain" x="0" y="0" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={7} />
        <feColorMatrix type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.28  0 0 0 0 0.2  0 0 0 0.5 0" />
      </filter>
      <radialGradient id="vig" cx="50%" cy="50%" r="75%">
        <stop offset="60%" stopColor="#000" stopOpacity={0} />
        <stop offset="100%" stopColor="#1F2738" stopOpacity={0.28} />
      </radialGradient>
    </defs>
    {kind === 'paper' && <rect width={W} height={H} fill="url(#ht)" opacity={0.07} />}
    {kind === 'paper' && <rect width={W} height={H} filter="url(#grain)" opacity={0.18} />}
    {kind === 'soft' && <rect width={W} height={H} fill="#FFFFFF" opacity={0.12} />}
    {kind !== 'soft' && <rect width={W} height={H} fill="url(#vig)" />}
  </svg>
);

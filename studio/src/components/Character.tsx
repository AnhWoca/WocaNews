import React from 'react';
import { Action, CharacterSpec, Emotion } from '../types';
import { Ell, Poly, Rect } from './Piece';
import { CUTOUT, shade } from '../styles/cutout';
import { useStyle } from '../styles';
import { Pt, RNG, clamp, EZ } from '../lib/kit';

// Hệ tọa độ cục bộ: gốc ở giữa hai bàn chân, trục y hướng xuống (đầu ở y âm).
const HEAD_Y = -640;
const HEAD_RX = 122;
const HEAD_RY = 136;
const SHOULDER_Y = -478;
const SHOULDER_X = 112;
const L1 = 150;
const L2 = 140;

type Props = {
  spec: CharacterSpec;
  frame: number; // đã lượng tử hóa theo motion step
  fps: number;
  mouth: number; // 0..1
  emotion: Emotion;
  action: Action;
  facing: 1 | -1;
  talking: boolean;
  lineAge: number; // số khung từ khi câu hiện tại bắt đầu (âm nếu chưa nói)
  brandText: string;
  font: string;
};

/** Đích bàn tay (so với vai, cho tay PHẢI màn hình; tay trái lật x) theo hành động. */
function handTargets(action: Action, facing: 1 | -1, t: number, talking: boolean): { R: Pt; L: Pt } {
  const idle: Pt = [22 + Math.sin(t * 1.3) * 4, 268];
  const front = facing; // tay phía nhân vật đang nhìn
  const beat = Math.sin(t * 5.2);
  const pose = (frontHand: Pt, backHand: Pt = idle) =>
    front === 1 ? { R: frontHand, L: backHand } : { R: backHand, L: frontHand };
  switch (action) {
    case 'point':
      return pose([250, -30 + beat * 6]);
    case 'wave':
      return pose([130 + Math.sin(t * 9) * 45, -215]);
    case 'facepalm':
      return pose([-96, -158]);
    case 'arms_up':
      return { R: [130 + beat * 8, -235], L: [130 - beat * 8, -235] };
    case 'shrug':
      return { R: [150, -30], L: [150, -30] };
    case 'cross_arms':
      return { R: [-150, 168], L: [-150, 154] };
    case 'think':
      return pose([-70, -120]);
    case 'clap': {
      // hai tay gặp nhau trước ngực, nhịp ~3 lần/giây
      const open = Math.abs(Math.sin(t * 9.5));
      return { R: [-60 + open * 80, -30], L: [-60 + open * 80, -30] };  // vỗ ngang vai, không che chữ trên áo
    }
    case 'present':
      // giơ tay chỉ lên phía trên-bên (giới thiệu thẻ minh họa)
      return pose([175 + beat * 6, -215]);
    case 'cheer':
      return { R: [120 + beat * 10, -250], L: [120 - beat * 10, -250] };
    case 'jump':
      return { R: [95 + beat * 14, -270], L: [95 - beat * 14, -270] };
    case 'listen':
      // bàn tay khum ngay sau tai phía trước
      return pose([HEAD_RX - SHOULDER_X + 28, HEAD_Y - SHOULDER_Y + 18 + Math.sin(t * 2) * 4]);
    case 'thumbs':
      return pose([150, -60 + Math.abs(beat) * -14]);
    case 'nod':
      return { R: idle, L: [idle[0], idle[1]] };
    case 'carry': {
      const strain = Math.sin(t * 7) * 5;
      return front === 1 ? { R: [150, -20 + strain], L: [-250, -5 - strain] } : { R: [-250, -5 - strain], L: [150, -20 + strain] };
    }
    case 'talk':
    default:
      if (talking) return pose([165 + beat * 14, 100 - Math.abs(beat) * 60]);
      return { R: idle, L: [idle[0], idle[1] - Math.sin(t * 1.1) * 3] };
  }
}

/** IK hai khớp: trả về khuỷu tay. side=+1 tay phải màn hình. */
function solveArm(S: Pt, T: Pt, side: number, flip = false): { E: Pt; H: Pt } {
  let dx = T[0] - S[0];
  let dy = T[1] - S[1];
  let d = Math.hypot(dx, dy);
  const maxD = L1 + L2 - 2;
  if (d > maxD) {
    dx *= maxD / d;
    dy *= maxD / d;
    d = maxD;
  }
  d = Math.max(d, 30);
  const phi = Math.atan2(dy, dx);
  const a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  // khuỷu bẻ ra ngoài/xuống dưới; flip = khuỷu bắt chéo trước ngực (khoanh tay, chống cằm)
  const ang = phi + (flip ? -side : side) * a;
  const E: Pt = [S[0] + Math.cos(ang) * L1, S[1] + Math.sin(ang) * L1];
  return { E, H: [S[0] + dx, S[1] + dy] };
}

function limb(A: Pt, B: Pt, w: number): Pt[] {
  const dx = B[0] - A[0];
  const dy = B[1] - A[1];
  const l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * (w / 2);
  const ny = (dx / l) * (w / 2);
  return [
    [A[0] + nx, A[1] + ny],
    [B[0] + nx * 0.9, B[1] + ny * 0.9],
    [B[0] - nx * 0.9, B[1] - ny * 0.9],
    [A[0] - nx, A[1] - ny],
  ];
}

const isDark = (hex: string) => {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = (n >> 16) & 255,
    g = (n >> 8) & 255,
    b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 140;
};

const Hair: React.FC<{ spec: CharacterSpec; k: string; layer: 'back' | 'front' }> = ({ spec, k, layer }) => {
  const c = spec.hair_color;
  const top = HEAD_Y - HEAD_RY;
  if (layer === 'back') {
    if (spec.hair === 'long')
      return <Rect x={-HEAD_RX - 14} y={HEAD_Y - 60} w={HEAD_RX * 2 + 28} h={250} r={60} fill={shade(c, -0.08)} k={k + 'hb'} />;
    if (spec.hair === 'bun') return <Ell cx={0} cy={top - 18} rx={56} ry={48} fill={c} k={k + 'bun'} />;
    return null;
  }
  switch (spec.hair) {
    case 'short_spiky': {
      const P: Pt[] = [[-HEAD_RX - 8, HEAD_Y - 10]];
      const n = 7;
      for (let i = 0; i <= n; i++) {
        const x = -HEAD_RX + (i * (2 * HEAD_RX)) / n;
        P.push([x - 12, top + 20 + (i % 2 ? 6 : 0)]);
        if (i < n) P.push([x + HEAD_RX / n - 6, top - 34 - (i % 3) * 8]);
      }
      P.push([HEAD_RX + 8, HEAD_Y - 10], [HEAD_RX - 10, HEAD_Y - 52], [-HEAD_RX + 10, HEAD_Y - 52]);
      return <Poly p={P} fill={c} k={k + 'hs'} />;
    }
    case 'buzz':
      return (
        <Poly
          p={[
            [-HEAD_RX + 2, HEAD_Y - 30],
            [-HEAD_RX + 22, top + 18],
            [0, top - 6],
            [HEAD_RX - 22, top + 18],
            [HEAD_RX - 2, HEAD_Y - 30],
            [0, HEAD_Y - 78],
          ]}
          fill={c}
          k={k + 'hz'}
        />
      );
    case 'long':
    case 'bun':
      return (
        <Poly
          p={[
            [-HEAD_RX - 10, HEAD_Y + 10],
            [-HEAD_RX + 6, top + 20],
            [-20, top - 12],
            [HEAD_RX - 6, top + 20],
            [HEAD_RX + 10, HEAD_Y + 10],
            [HEAD_RX - 30, HEAD_Y - 58],
            [-10, HEAD_Y - 88],
            [-HEAD_RX + 28, HEAD_Y - 50],
          ]}
          fill={c}
          k={k + 'hl'}
        />
      );
    case 'side_swept': {
      // tóc mái lệch nhiều lớp, phồng đỉnh, quét sang phải (nam chính theo ảnh logo)
      const hi = shade(c, 0.22);
      return (
        <g>
          <Poly
            p={[
              [-HEAD_RX - 8, HEAD_Y + 6],
              [-HEAD_RX - 6, top + 34],
              [-70, top - 20],
              [10, top - 38],
              [HEAD_RX - 20, top - 14],
              [HEAD_RX + 14, top + 44],
              [HEAD_RX + 8, HEAD_Y + 4],
              [HEAD_RX - 8, HEAD_Y - 44],
              [HEAD_RX - 26, HEAD_Y - 58],
              [70, HEAD_Y - 80],
              [44, HEAD_Y - 60],
              [6, HEAD_Y - 90],
              [-26, HEAD_Y - 66],
              [-56, HEAD_Y - 98],
              [-86, HEAD_Y - 72],
              [-HEAD_RX + 6, HEAD_Y - 40],
            ]}
            fill={c}
            k={k + 'hw'}
          />
          <Poly
            p={[
              [-58, top - 4],
              [20, top - 22],
              [86, top + 6],
              [30, top + 2],
              [-20, top + 18],
            ]}
            fill={hi}
            k={k + 'hw2'}
            shadow={false}
            detail
          />
        </g>
      );
    }
    case 'side_part':
    default:
      return (
        <Poly
          p={[
            [-HEAD_RX - 6, HEAD_Y - 6],
            [-HEAD_RX + 8, top + 14],
            [-10, top - 16],
            [HEAD_RX - 6, top + 10],
            [HEAD_RX + 8, HEAD_Y - 6],
            [HEAD_RX - 22, HEAD_Y - 60],
            [-30, HEAD_Y - 74],
            [-60, HEAD_Y - 96],
            [-HEAD_RX + 16, HEAD_Y - 48],
          ]}
          fill={c}
          k={k + 'hp'}
        />
      );
  }
};

const Face: React.FC<{
  spec: CharacterSpec;
  k: string;
  emotion: Emotion;
  mouth: number;
  blink: boolean;
  look: number;
}> = ({ spec, k, emotion, mouth, blink, look }) => {
  const st = useStyle();
  const ink = st.ink;
  const ey = HEAD_Y + 4;
  const ex = 46;
  const shocked = emotion === 'shocked';
  const eyeR = shocked ? 24 : 15;
  const brow = (side: number) => {
    // độ nghiêng lông mày (độ), dương = đầu trong cụp xuống
    const tilt =
      emotion === 'angry'
        ? 18
        : emotion === 'sad'
          ? -16
          : emotion === 'confused'
            ? side * 14
            : emotion === 'smug'
              ? side > 0
                ? -12
                : 6
              : 0;
    const lift = shocked ? -22 : emotion === 'smug' && side > 0 ? -10 : 0;
    const cx = side * ex;
    const cy = ey - 42 + lift;
    return (
      <g transform={`rotate(${-side * tilt},${cx},${cy})`}>
        <Rect
          x={cx - (st.eyes === 'shiny' ? 16 : 26)}
          y={cy - (st.eyes === 'big' ? 18 : 6)}
          w={st.eyes === 'shiny' ? 32 : 52}
          h={st.eyes === 'shiny' ? 9 : 12}
          r={6}
          fill={shade(spec.hair_color, 0.05)}
          k={k + 'br' + side}
          shadow={false}
          wob={1.2}
          detail
        />
      </g>
    );
  };
  const eye = (side: number) => {
    const cx = side * ex + look * 6;
    if (st.eyes === 'shiny') {
      // kawaii: mắt chấm to bóng, 2 đốm sáng
      if (blink || (emotion === 'happy' && mouth < 0.1))
        return <path d={`M${cx - 18},${ey + 4} Q${cx},${ey - 16} ${cx + 18},${ey + 4}`} stroke={ink} strokeWidth={8} fill="none" strokeLinecap="round" />;
      const r = shocked ? 26 : 21;
      return (
        <g>
          <ellipse cx={cx + look * 3} cy={ey} rx={r} ry={r * 1.15} fill={ink} />
          <circle cx={cx + look * 3 - r * 0.35} cy={ey - r * 0.45} r={r * 0.36} fill="#FFFFFF" />
          <circle cx={cx + look * 3 + r * 0.35} cy={ey + r * 0.4} r={r * 0.16} fill="#FFFFFF" />
        </g>
      );
    }
    if (st.eyes === 'big') {
      // mascot: tròng trắng to + mống mắt + đồng tử + đốm sáng
      const ol = st.outline!;
      if (blink)
        return <path d={`M${cx - 30},${ey} Q${cx},${ey + 14} ${cx + 30},${ey}`} stroke={ol.color} strokeWidth={6} fill="none" strokeLinecap="round" />;
      const ir = shocked ? 11 : 18;
      const lid = emotion === 'angry' ? 0.35 : emotion === 'sad' || emotion === 'smug' ? 0.3 : 0;
      const tiltL = emotion === 'angry' ? side * 10 : 0;
      return (
        <g>
          <ellipse cx={cx} cy={ey} rx={30} ry={38} fill="#FFFFFF" stroke={ol.color} strokeWidth={ol.width} />
          <ellipse cx={cx + look * 8} cy={ey + 4} rx={ir} ry={ir * 1.15} fill="#6B4A2B" />
          <circle cx={cx + look * 8} cy={ey + 4} r={ir * 0.5} fill={ink} />
          <circle cx={cx + look * 8 - ir * 0.4} cy={ey - ir * 0.3} r={ir * 0.32} fill="#FFFFFF" />
          {lid > 0 && (
            <path
              d={`M${cx - 32},${ey - 40} L${cx + 32},${ey - 40} L${cx + 32},${ey - 38 + 76 * lid - tiltL} L${cx - 32},${ey - 38 + 76 * lid + tiltL} Z`}
              fill={spec.skin}
              stroke={ol.color}
              strokeWidth={ol.width}
            />
          )}
        </g>
      );
    }
    if (blink) return <Rect x={cx - 16} y={ey - 3} w={32} h={6} r={3} fill={ink} k={k + 'bl' + side} shadow={false} wob={0.6} />;
    if (emotion === 'happy' && mouth < 0.1)
      return (
        <path
          d={`M${cx - 17},${ey + 6} Q${cx},${ey - 18} ${cx + 17},${ey + 6}`}
          stroke={ink}
          strokeWidth={8}
          fill="none"
          strokeLinecap="round"
        />
      );
    return (
      <g>
        {shocked && <Ell cx={cx} cy={ey} rx={eyeR} ry={eyeR + 3} fill="#FFFFFF" k={k + 'ew' + side} shadow={false} wob={1} />}
        <Ell
          cx={cx + look * 3}
          cy={ey}
          rx={shocked ? 8 : 12}
          ry={shocked ? 9 : 17}
          fill={ink}
          k={k + 'ep' + side}
          shadow={false}
          wob={0.6}
        />
        <circle cx={cx + look * 3 - 4} cy={ey - 6} r={shocked ? 2.5 : 4} fill="#FFFFFF" />
      </g>
    );
  };

  const my = HEAD_Y + 72;
  let mouthEl: React.ReactNode;
  if (mouth > 0.08) {
    const ms = st.eyes === 'shiny' ? 0.6 : 1;
    const w = ((emotion === 'happy' ? 56 : 46) + mouth * 10) * ms;
    const h = (10 + mouth * 46) * ms;
    mouthEl = (
      <g>
        <Ell cx={0} cy={my + h / 4} rx={w / 2} ry={h / 2} fill="#5A1E22" k={k + 'mo'} shadow={false} wob={1} detail />
        <Ell cx={0} cy={my + h / 4 + h * 0.22} rx={w * 0.28} ry={h * 0.2} fill="#D46A6A" k={k + 'tg'} shadow={false} wob={0.6} detail />
        {st.eyes === 'big' && h > 22 && <rect x={-w * 0.3} y={my + h / 4 - h / 2 + 2} width={w * 0.6} height={Math.min(10, h * 0.2)} rx={3} fill="#FFFFFF" />}
      </g>
    );
  } else {
    const curves: Record<string, string> = {
      happy: `M-30,${my - 4} Q0,${my + 26} 30,${my - 4}`,
      smug: `M-26,${my + 4} Q6,${my + 10} 30,${my - 10}`,
      sad: `M-24,${my + 10} Q0,${my - 10} 24,${my + 10}`,
      angry: `M-24,${my + 4} L24,${my + 4}`,
      confused: `M-24,${my + 6} Q-8,${my - 4} 4,${my + 4} T26,${my}`,
      neutral: `M-22,${my + 2} Q0,${my + 10} 22,${my + 2}`,
    };
    mouthEl = shocked ? (
      <Ell cx={0} cy={my + 6} rx={13} ry={17} fill="#5A1E22" k={k + 'mO'} shadow={false} wob={0.6} />
    ) : (
      <path
        d={curves[emotion] ?? curves.neutral}
        transform={st.eyes === 'shiny' ? `translate(0,${my}) scale(0.6) translate(0,${-my})` : undefined}
        stroke="#5A1E22"
        strokeWidth={8}
        fill="none"
        strokeLinecap="round"
      />
    );
  }
  return (
    <g>
      {brow(-1)}
      {brow(1)}
      {eye(-1)}
      {eye(1)}
      {st.eyes === 'shiny' ? (
        <g>
          <ellipse cx={-80} cy={HEAD_Y + 50} rx={26} ry={15} fill="#FF8FAE" opacity={0.6} />
          <ellipse cx={80} cy={HEAD_Y + 50} rx={26} ry={15} fill="#FF8FAE" opacity={0.6} />
        </g>
      ) : (
        <g>
          <Ell cx={-76} cy={HEAD_Y + 46} rx={20} ry={12} fill={CUTOUT.palette.terra} opacity={0.35} k={k + 'ck1'} shadow={false} detail />
          <Ell cx={76} cy={HEAD_Y + 46} rx={20} ry={12} fill={CUTOUT.palette.terra} opacity={0.35} k={k + 'ck2'} shadow={false} detail />
          <Ell cx={look * 4} cy={HEAD_Y + 34} rx={10} ry={8} fill={shade(spec.skin, -0.12)} k={k + 'ns'} shadow={false} wob={0.5} detail />
        </g>
      )}
      {mouthEl}
    </g>
  );
};

export const Character: React.FC<Props> = ({
  spec,
  frame,
  fps,
  mouth,
  emotion,
  action,
  facing,
  talking,
  lineAge,
  brandText,
  font,
}) => {
  const k = spec.id;
  const st = useStyle();
  const kid = spec.age === 'kid';
  const { roundTorso } = st.body;
  const hs = st.body.headScale * (kid ? 1.22 : 1);
  const bs = st.body.bodyScale * (kid ? 0.6 : 1);
  const NECK_Y = SHOULDER_Y - 20;
  const headXf = `translate(0,${NECK_Y * bs}) scale(${hs}) translate(0,${-NECK_Y})`;
  const t = frame / fps;
  const R = RNG('char', spec.id);
  const phase = R.r(0, 6.28);
  const female = spec.gender === 'female';

  // nảy nhẹ khi nói, nhún mạnh lúc bắt đầu câu sốc/vui
  const bob =
    Math.sin(t * 2.2 + phase) * 4 +
    (talking ? Math.abs(Math.sin(t * 6 + phase)) * -10 : 0) +
    (action === 'carry' ? Math.sin(t * 9 + phase) * 4 : 0) +
    (action === 'jump' ? -Math.abs(Math.sin(t * 6.5)) * 70 : action === 'cheer' ? -Math.abs(Math.sin(t * 6.5)) * 22 : 0);
  const pop =
    lineAge >= 0 && lineAge < 10 && (emotion === 'shocked' || emotion === 'happy' || emotion === 'angry')
      ? -40 * Math.sin((lineAge / 10) * Math.PI)
      : 0;
  // kawaii: co giãn (squash/stretch) mềm và rõ hơn
  const squashAmt = st.name === 'kawaii' ? 0.09 : 0.04;
  const squash =
    (lineAge >= 0 && lineAge < 6 ? 1 + squashAmt * Math.sin((lineAge / 6) * Math.PI) : 1) *
    (st.name === 'kawaii' ? 1 + 0.025 * Math.sin(t * (talking ? 7 : 2.4) + phase) : 1);
  // gật đầu khi trẻ đọc theo
  const nodY = action === 'nod' ? Math.abs(Math.sin(t * 5)) * 14 : 0;
  const headTilt =
    (talking ? Math.sin(t * 4.3 + phase) * 4 : Math.sin(t * 0.9 + phase) * 1.5) +
    (action === 'shrug' ? 8 : 0) +
    (emotion === 'confused' ? 7 : 0) +
    (action === 'think' ? -6 : 0) +
    (action === 'listen' ? 9 * facing : 0) +
    (emotion === 'happy' && talking ? Math.sin(t * 2.6 + phase) * 3 : 0);
  // ngôn ngữ cơ thể: vui thì nghiêng tới, sốc thì ngả ra sau, nghĩ thì nghiêng đầu
  const lean = (emotion === 'shocked' ? -5 : emotion === 'happy' ? 2.5 : emotion === 'sad' ? -2 : 0) * facing + (action === 'listen' ? 3 * facing : 0);

  // chớp mắt mỗi ~3–4 giây, 3 khung
  const blinkPeriod = Math.round(fps * R.r(3, 4.2));
  const blink = (frame + R.i(0, blinkPeriod)) % blinkPeriod < 3 && emotion !== 'shocked';

  const { R: hR, L: hL } = handTargets(action, facing, t + phase, talking);
  const SR: Pt = [SHOULDER_X - (female ? 8 : 0), SHOULDER_Y];
  const SL: Pt = [-SHOULDER_X + (female ? 8 : 0), SHOULDER_Y];
  const flip = action === 'cross_arms' || action === 'think' || action === 'clap';
  const armR = solveArm(SR, [SR[0] + hR[0], SR[1] + hR[1]], 1, flip);
  const armL = solveArm(SL, [SL[0] - hL[0], SL[1] + hL[1]], -1, flip);

  const shirt = spec.shirt;
  const sleeve = shade(shirt, -0.06);
  const skin = spec.skin;
  const pants = spec.pants;
  const shoe = st.name === 'kawaii' ? shade(spec.pants, -0.15) : CUTOUT.palette.ink;

  const waistW = female ? 92 : 98;
  const shoulderW = female ? 112 : 124;
  const torso: Pt[] = [
    [-shoulderW, SHOULDER_Y - 18],
    [shoulderW, SHOULDER_Y - 18],
    [waistW + 6, -250],
    [waistW, -238],
    [-waistW, -238],
    [-waistW - 6, -250],
  ];

  // Sọc vai + tay áo (2 sọc, màu spec.stripes) — chỉ khi cấu hình có
  const stripes = spec.stripes || null;
  const armStripes = (A: Pt, B: Pt): Pt[][] => {
    const dx = B[0] - A[0];
    const dy = B[1] - A[1];
    const l = Math.hypot(dx, dy) || 1;
    const nx = -dy / l;
    const ny = dx / l;
    const end: Pt = [A[0] + dx * 0.82, A[1] + dy * 0.82];
    return [-9, 9].map((o) => {
      const a: Pt = [A[0] + nx * o, A[1] + ny * o];
      const b: Pt = [end[0] + nx * o, end[1] + ny * o];
      return limb(a, b, 7);
    });
  };

  // Chữ thương hiệu: CHỈ khi role === 'lead'. Không có ngoại lệ.
  const showBrand = spec.role === 'lead' && !!brandText;
  const brandColor = isDark(st.color(shirt)) ? CUTOUT.palette.cream : CUTOUT.palette.navy;

  const drawArm = (arm: { E: Pt; H: Pt }, S: Pt, side: string) => (
    <g>
      <Poly p={limb(S, arm.E, 58)} fill={sleeve} k={k + 'ua' + side} />
      {stripes && armStripes(S, arm.E).map((p, i) => <Poly key={i} p={p} fill={stripes} k={k + 'us' + side + i} shadow={false} detail />)}
      <Poly p={limb(arm.E, arm.H, 48)} fill={skin} k={k + 'fa' + side} />
      <Ell cx={arm.H[0]} cy={arm.H[1]} rx={30} ry={28} fill={skin} k={k + 'hd' + side} />
      {action === 'thumbs' && side === (facing === 1 ? 'R' : 'L') && (
        <Rect x={arm.H[0] - 9} y={arm.H[1] - 62} w={20} h={46} r={10} fill={skin} k={k + 'th' + side} />
      )}
    </g>
  );

  // tay nào vẽ trước thân (ví dụ tay ôm mặt / khoanh tay) thì vẽ sau thân
  const frontArms = action === 'facepalm' || action === 'cross_arms' || action === 'think' || action === 'clap';

  return (
    <g transform={`translate(0,${bob + pop}) rotate(${lean},0,0) scale(${1 / squash},${squash})`}>
      {/* tóc sau (tóc dài) nằm sau thân */}
      <g transform={headXf}>
        <g transform={`translate(0,${nodY}) rotate(${headTilt},0,${HEAD_Y + 120})`}>
          <Hair spec={spec} k={k} layer="back" />
        </g>
      </g>
      <g transform={`scale(${bs})`}>
      {/* chân */}
      <Rect x={-80} y={-262} w={72} h={248} r={14} fill={pants} k={k + 'lg1'} />
      <Rect x={8} y={-262} w={72} h={248} r={14} fill={pants} k={k + 'lg2'} />
      <Ell cx={-46 - 8 * facing} cy={-12} rx={56} ry={22} fill={shoe} k={k + 'sh1'} />
      <Ell cx={46 - 8 * facing} cy={-12} rx={56} ry={22} fill={shoe} k={k + 'sh2'} />

      {!frontArms && drawArm(armL, SL, 'L')}
      {!frontArms && drawArm(armR, SR, 'R')}

      {/* thân */}
      {roundTorso ? (
        <Ell cx={0} cy={-372} rx={female ? 122 : 130} ry={148} fill={shirt} k={k + 'tor'} />
      ) : (
        <Poly p={torso} fill={shirt} k={k + 'tor'} />
      )}
      {st.name === 'mascot' && (
        <g>
          <Rect x={-waistW - 4} y={-262} w={(waistW + 4) * 2} h={22} r={6} fill="#5B3A29" k={k + 'belt'} />
          <Rect x={-16} y={-264} w={32} h={26} r={5} fill={CUTOUT.palette.yellow} k={k + 'buckle'} detail />
          <Poly p={[[-58, SHOULDER_Y - 18], [-10, SHOULDER_Y - 18], [-26, SHOULDER_Y + 22]]} fill={shade(shirt, 0.2)} k={k + 'col1'} />
          <Poly p={[[58, SHOULDER_Y - 18], [10, SHOULDER_Y - 18], [26, SHOULDER_Y + 22]]} fill={shade(shirt, 0.2)} k={k + 'col2'} />
        </g>
      )}
      {female && <Poly p={[[-waistW - 6, -250], [waistW + 6, -250], [waistW + 30, -150], [-waistW - 30, -150]]} fill={shade(shirt, -0.1)} k={k + 'skirt'} />}
      {stripes && !roundTorso &&
        [-1, 1].flatMap((sd) =>
          [-10, 6].map((y) => (
            <Poly
              key={`${sd}${y}`}
              p={[[sd * 44, SHOULDER_Y + y], [sd * (shoulderW - 2), SHOULDER_Y + y], [sd * (shoulderW - 2), SHOULDER_Y + y + 8], [sd * 44, SHOULDER_Y + y + 8]]}
              fill={stripes}
              k={k + 'ss' + sd + y}
              shadow={false}
              detail
            />
          )),
        )}
      <Poly p={[[-30, SHOULDER_Y - 18], [30, SHOULDER_Y - 18], [0, SHOULDER_Y + 26]]} fill={shade(skin, -0.05)} k={k + 'v'} shadow={false} />
      {spec.accessory === 'tie' && (
        <Poly p={[[-14, SHOULDER_Y + 4], [14, SHOULDER_Y + 4], [20, -300], [0, -276], [-20, -300]]} fill={CUTOUT.palette.terra} k={k + 'tie'} />
      )}
      {showBrand && (
        <g transform={`rotate(-3,0,${SHOULDER_Y + 70})`}>
          <text
            x={0}
            y={SHOULDER_Y + 92}
            textAnchor="middle"
            fontFamily={font}
            fontSize={Math.min(64, 190 / Math.max(1, brandText.length * 0.62))}
            fontWeight={900}
            fill={brandColor}
            letterSpacing={0.5}
            data-brand="shirt"
          >
            {brandText}
          </text>
        </g>
      )}

      {!roundTorso && <Rect x={-28} y={SHOULDER_Y - 56} w={56} h={50} r={10} fill={shade(skin, -0.08)} k={k + 'nk'} shadow={false} />}
      </g>
      {/* đầu */}
      <g transform={headXf}>
      <g transform={`translate(0,${nodY}) rotate(${headTilt},0,${HEAD_Y + 120})`}>
        <Ell cx={-HEAD_RX + 2} cy={HEAD_Y + 10} rx={20} ry={28} fill={skin} k={k + 'er1'} />
        <Ell cx={HEAD_RX - 2} cy={HEAD_Y + 10} rx={20} ry={28} fill={skin} k={k + 'er2'} />
        <Ell cx={0} cy={HEAD_Y} rx={HEAD_RX} ry={HEAD_RY} fill={skin} k={k + 'head'} />
        <Face spec={spec} k={k} emotion={emotion} mouth={talking ? mouth : 0} blink={blink} look={facing} />
        <Hair spec={spec} k={k} layer="front" />
        {spec.accessory === 'glasses' && (
          <g stroke={CUTOUT.palette.ink} strokeWidth={6} fill="none">
            <rect x={-82} y={HEAD_Y - 20} width={66} height={48} rx={spec.role === 'lead' ? 8 : 14} />
            <rect x={16} y={HEAD_Y - 20} width={66} height={48} rx={spec.role === 'lead' ? 8 : 14} />
            <path d={`M-16,${HEAD_Y} L16,${HEAD_Y}`} />
          </g>
        )}
      </g>

      {action === 'carry' && (
        <g>
          <Ell cx={HEAD_RX * 0.75 * facing} cy={HEAD_Y - 70 + ((frame / 2) % 6) * 6} rx={9} ry={14} fill="#BFE3E6" k={k + 'sw1'} detail />
          <Ell cx={-HEAD_RX * 0.95 * facing} cy={HEAD_Y - 20 + ((frame / 2 + 3) % 6) * 6} rx={7} ry={11} fill="#BFE3E6" k={k + 'sw2'} detail />
        </g>
      )}
      </g>
      <g transform={`scale(${bs})`}>
      {frontArms && drawArm(armL, SL, 'L')}
      {frontArms && drawArm(armR, SR, 'R')}
      </g>
    </g>
  );
};

export const characterEase = EZ;

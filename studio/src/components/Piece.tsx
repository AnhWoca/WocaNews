import React, { createContext, useContext } from 'react';
import { Pt, hash, toPath, wobble, ellipsePts, rrectPts } from '../lib/kit';
import { shade } from '../styles/cutout';
import { useStyle } from '../styles';

/** Chỉ số "sôi" hiện tại (đổi mỗi vài khung) để mép giấy nhúc nhích nhẹ kiểu stop-motion. */
export const BoilContext = createContext(0);

type PieceProps = {
  pts: Pt[];
  fill: string;
  k: string; // khóa hạt giống: cùng khóa => cùng hình mép
  shadow?: boolean;
  wob?: number;
  opacity?: number;
  stroke?: string;
  strokeWidth?: number;
  /** chi tiết nhỏ (mắt, miệng...): không viền dày, không gradient */
  detail?: boolean;
};

/** Một mảnh hình. Cách tô (mép gợn, bóng cứng, viền, gradient, pastel) do style hiện tại quyết định. */
export const Piece: React.FC<PieceProps> = ({ pts, fill, k, shadow = true, wob, opacity, stroke, strokeWidth, detail }) => {
  const st = useStyle();
  const boil = useContext(BoilContext);
  const amt = st.edge > 0 ? (wob ?? st.edge) : 0;
  const P = wobble(pts, true, amt, k, st.boil ? boil : 0);
  const d = toPath(P);
  const base = st.color(fill);
  let paint = base;
  let defs: React.ReactNode = null;
  if (st.gradient && !detail && !fill.startsWith('rgba')) {
    const id = 'g' + hash(k, base).toString(36);
    defs = (
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0%" stopColor={shade(base, 0.18)} />
          <stop offset="100%" stopColor={shade(base, -0.1)} />
        </linearGradient>
      </defs>
    );
    paint = `url(#${id})`;
  }
  const ol = st.outline && !stroke ? st.outline : null;
  return (
    <g opacity={opacity}>
      {defs}
      {shadow && st.shadow && <path d={d} fill={st.shadow.color} transform={`translate(${st.shadow.dx},${st.shadow.dy})`} />}
      <path
        d={d}
        fill={paint}
        stroke={stroke ?? (ol ? ol.color : undefined)}
        strokeWidth={strokeWidth ?? (ol ? (detail ? ol.width * 0.6 : ol.width) : undefined)}
        strokeLinejoin="round"
      />
    </g>
  );
};

export const Ell: React.FC<Omit<PieceProps, 'pts'> & { cx: number; cy: number; rx: number; ry: number }> = ({
  cx,
  cy,
  rx,
  ry,
  ...rest
}) => <Piece pts={ellipsePts(cx, cy, rx, ry, Math.max(24, Math.round((rx + ry) / 4)))} {...rest} />;

export const Rect: React.FC<Omit<PieceProps, 'pts'> & { x: number; y: number; w: number; h: number; r?: number }> = ({
  x,
  y,
  w,
  h,
  r = 6,
  ...rest
}) => <Piece pts={rrectPts(x, y, w, h, r)} {...rest} />;

export const Poly: React.FC<Omit<PieceProps, 'pts'> & { p: Pt[] }> = ({ p, ...rest }) => <Piece pts={p} {...rest} />;

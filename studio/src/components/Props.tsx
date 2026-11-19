import React from 'react';
import { Ell, Rect } from './Piece';
import { CUTOUT } from '../styles/cutout';

/** Đồ vật lớn trong cảnh (vẽ bằng mảnh giấy). Không có chữ. */
export const SceneProp: React.FC<{ kind: string; x: number; y: number; rot?: number; scale?: number; bob?: number }> = ({
  kind,
  x,
  y,
  rot = 0,
  scale = 1,
  bob = 0,
}) => {
  if (kind === 'fridge')
    return (
      <g transform={`translate(${x},${y + bob}) rotate(${rot}) scale(${scale})`}>
        <Rect x={-160} y={-280} w={320} h={560} r={30} fill="#DCE3EC" k="fr" />
        <Rect x={-160} y={-280} w={40} h={560} r={14} fill="#BCC6D3" k="frside" shadow={false} />
        <Rect x={-160} y={-90} w={320} h={12} r={2} fill="#AEB8C6" k="frl" shadow={false} />
        <Rect x={100} y={-250} w={20} h={120} r={8} fill={CUTOUT.palette.navy} k="frh1" shadow={false} />
        <Rect x={100} y={-60} w={20} h={160} r={8} fill={CUTOUT.palette.navy} k="frh2" shadow={false} />
        <Ell cx={-60} cy={-220} rx={28} ry={10} fill="#FFFFFF" opacity={0.7} k="frs" shadow={false} />
      </g>
    );
  if (kind === 'box')
    return (
      <g transform={`translate(${x},${y + bob}) rotate(${rot}) scale(${scale})`}>
        <Rect x={-150} y={-110} w={300} h={220} r={8} fill="#C99A62" k="bx" />
        <Rect x={-150} y={-20} w={300} h={30} r={2} fill="#E8D3A8" k="bxt" shadow={false} />
      </g>
    );
  return null;
};

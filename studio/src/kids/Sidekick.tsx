import React from 'react';
import { Ell, Poly } from '../components/Piece';
import { useStyle } from '../styles';

/** Bạn học "Mochi" — mèo tròn dễ thương. KHÔNG có chữ. Nhún theo nhịp nhạc, nhép "ô" khi đến lượt trẻ đọc. */
export const Sidekick: React.FC<{ t: number; bpm: number; cheer: boolean; mouthing: boolean; look: number }> = ({ t, bpm, cheer, mouthing, look }) => {
  const st = useStyle();
  const beat = Math.abs(Math.sin(Math.PI * t * (bpm / 60)));
  const hop = cheer ? Math.abs(Math.sin(t * 7)) * 34 : beat * 8;
  const squash = 1 + (cheer ? 0.06 : 0.03) * Math.sin(Math.PI * t * (bpm / 60) * 2);
  const blink = (t * 24) % 90 < 3;
  const mouthOpen = mouthing ? 0.35 + 0.65 * Math.abs(Math.sin(t * 6)) : 0;
  const body = '#FFC93C';
  const ink = st.ink;
  return (
    <g transform={`translate(0,${-hop}) scale(${1 / squash},${squash})`}>
      <Ell cx={0} cy={-8} rx={120} ry={18} fill="rgba(43,58,85,0.12)" k="mo-shadow" shadow={false} />
      {/* đuôi */}
      <g transform={`rotate(${Math.sin(t * 3) * 12},90,-80)`}>
        <Ell cx={128} cy={-120} rx={22} ry={60} fill={body} k="mo-tail" />
      </g>
      <Ell cx={0} cy={-110} rx={110} ry={100} fill={body} k="mo-body" />
      <Ell cx={0} cy={-90} rx={70} ry={58} fill="#FFE59A" k="mo-belly" shadow={false} />
      {/* đầu */}
      <Poly p={[[-92, -230], [-70, -320], [-30, -250]]} fill={body} k="mo-ear1" />
      <Poly p={[[92, -230], [70, -320], [30, -250]]} fill={body} k="mo-ear2" />
      <Poly p={[[-80, -246], [-68, -296], [-46, -254]]} fill="#FFB3C7" k="mo-ear1i" shadow={false} />
      <Poly p={[[80, -246], [68, -296], [46, -254]]} fill="#FFB3C7" k="mo-ear2i" shadow={false} />
      <Ell cx={0} cy={-230} rx={100} ry={84} fill={body} k="mo-head" />
      {blink ? (
        <g stroke={ink} strokeWidth={7} strokeLinecap="round">
          <path d={`M${-50 + look * 6},-236 h26`} />
          <path d={`M${24 + look * 6},-236 h26`} />
        </g>
      ) : (
        <g>
          <ellipse cx={-38 + look * 6} cy={-236} rx={15} ry={18} fill={ink} />
          <ellipse cx={38 + look * 6} cy={-236} rx={15} ry={18} fill={ink} />
          <circle cx={-43 + look * 6} cy={-243} r={6} fill="#FFFFFF" />
          <circle cx={33 + look * 6} cy={-243} r={6} fill="#FFFFFF" />
        </g>
      )}
      <ellipse cx={-66} cy={-206} rx={18} ry={11} fill="#FF8FAE" opacity={0.6} />
      <ellipse cx={66} cy={-206} rx={18} ry={11} fill="#FF8FAE" opacity={0.6} />
      <Poly p={[[-8, -216], [8, -216], [0, -206]]} fill="#E8737F" k="mo-nose" shadow={false} />
      {mouthOpen > 0 ? (
        <ellipse cx={0} cy={-190} rx={10 + mouthOpen * 4} ry={6 + mouthOpen * 12} fill="#7A2E3A" />
      ) : (
        <path d="M-14,-196 q7,8 14,0 q7,8 14,0" stroke="#7A2E3A" strokeWidth={5} fill="none" strokeLinecap="round" />
      )}
      {/* tay */}
      <g transform={`rotate(${cheer ? -130 + Math.sin(t * 9) * 15 : -10},-96,-130)`}>
        <Ell cx={-96} cy={-90} rx={22} ry={38} fill={body} k="mo-arm1" />
      </g>
      <g transform={`rotate(${cheer ? 130 - Math.sin(t * 9) * 15 : 10},96,-130)`}>
        <Ell cx={96} cy={-90} rx={22} ry={38} fill={body} k="mo-arm2" />
      </g>
      <Ell cx={-50} cy={-18} rx={34} ry={20} fill={body} k="mo-foot1" />
      <Ell cx={50} cy={-18} rx={34} ry={20} fill={body} k="mo-foot2" />
    </g>
  );
};

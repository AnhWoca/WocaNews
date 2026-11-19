import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Character } from '../components/Character';
import { BoilContext } from '../components/Piece';
import { STYLES, StyleContext } from '../styles';
import { Action, CharacterSpec, Emotion, StyleName } from '../types';
import { useCoverFont } from './Cover';

/** Bảng tham chiếu nam chính (ảnh tĩnh): toàn thân + 4 biểu cảm + bảng màu. Xuất bằng `npx remotion still RefSheet`. */
export type RefSheetProps = {
  width: number;
  height: number;
  durationInFrames: number;
  fps: number;
  lead: CharacterSpec;
  brandText: string;
  style?: StyleName;
  title?: string;
  font?: string;
};

const FAM = 'WocaThumb';
const INK = '#1F2537';
const PAPER = '#F6EFE2';

const Panel: React.FC<{ x: number; y: number; w: number; h: number; label: string; children: React.ReactNode }> = ({ x, y, w, h, label, children }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={26} fill="#FFFFFF" stroke={INK} strokeOpacity={0.12} strokeWidth={3} />
    <svg x={x} y={y} width={w} height={h} viewBox={`0 0 ${w} ${h}`} overflow="hidden">
      {children}
    </svg>
    <text x={x + w / 2} y={y + h + 34} textAnchor="middle" fontFamily={`'${FAM}', 'Be Vietnam Pro', sans-serif`} fontWeight={800} fontSize={24} fill={INK}>
      {label}
    </text>
  </g>
);

export const RefSheet: React.FC<RefSheetProps> = ({ width, height, lead, brandText, style = 'cutout', title = 'Nam Chính', font }) => {
  useCoverFont(font);
  const st = STYLES[style] ?? STYLES.cutout;
  const ch = (emotion: Emotion, action: Action, mouth = 0, talking = false, frame = 0) => (
    <Character spec={lead} frame={frame} fps={24} mouth={mouth} emotion={emotion} action={action} facing={1} talking={talking} lineAge={talking ? 4 : -1} brandText={brandText} font={FAM} />
  );
  // khung trái: toàn thân
  const LW = 520;
  const LH = height - 110;
  // 4 ô biểu cảm (cận mặt)
  const faces: { e: Emotion; label: string; mouth?: number; talk?: boolean }[] = [
    { e: 'neutral', label: 'Bình Thường' },
    { e: 'happy', label: 'Vui' },
    { e: 'shocked', label: 'Sốc', mouth: 0.7, talk: true },
    { e: 'neutral', label: 'Đang Nói', mouth: 0.55, talk: true },
  ];
  const gx = 40 + LW + 40;
  const cw = (width - gx - 40 - 30) / 2;
  const chh = (height - 130 - 110) / 2;
  const swatches: [string, string][] = [
    [lead.skin, 'Da'],
    [lead.hair_color, 'Tóc'],
    [lead.shirt, 'Áo'],
    [lead.stripes || '#FFFFFF', 'Sọc'],
    [lead.pants, 'Quần'],
  ];
  return (
    <StyleContext.Provider value={st}>
      <AbsoluteFill style={{ background: PAPER }}>
        <BoilContext.Provider value={0}>
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
            <text x={40} y={70} fontFamily={`'${FAM}', 'Be Vietnam Pro', sans-serif`} fontWeight={900} fontSize={48} fill={INK}>
              {title}
            </text>
            <text x={40} y={106} fontFamily={`'${FAM}', 'Be Vietnam Pro', sans-serif`} fontWeight={700} fontSize={22} fill={INK} opacity={0.6}>
              Vẽ bằng code (style {style}) · chữ thương hiệu chỉ in trên áo nhân vật này
            </text>
            <Panel x={40} y={130} w={LW} h={LH - 80} label="Toàn Thân">
              <g transform={`translate(${LW / 2},${LH - 110}) scale(${(LH - 170) / 860})`}>{ch('happy', 'wave', 0, false, 6)}</g>
            </Panel>
            {faces.map((f, i) => {
              const x = gx + (i % 2) * (cw + 30);
              const y = 130 + Math.floor(i / 2) * (chh + 54);
              const s = chh / 620;
              return (
                <Panel key={i} x={x} y={y} w={cw} h={chh} label={f.label}>
                  <g transform={`translate(${cw / 2},${chh * 0.5 + 590 * s}) scale(${s})`}>{ch(f.e, 'idle', f.mouth ?? 0, !!f.talk, 3)}</g>
                </Panel>
              );
            })}
            {swatches.map(([c, l], i) => (
              <g key={i} transform={`translate(${width - 40 - (5 - i) * 112},${54})`}>
                <circle cx={18} cy={-8} r={18} fill={c} stroke={INK} strokeOpacity={0.25} strokeWidth={2} />
                <text x={46} y={-1} fontFamily={`'${FAM}', 'Be Vietnam Pro', sans-serif`} fontWeight={700} fontSize={20} fill={INK}>
                  {l}
                </text>
              </g>
            ))}
          </svg>
        </BoilContext.Provider>
      </AbsoluteFill>
    </StyleContext.Provider>
  );
};

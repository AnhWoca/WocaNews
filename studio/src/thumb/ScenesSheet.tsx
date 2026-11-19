import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Background } from '../components/Background';
import { BoilContext } from '../components/Piece';
import { Weather } from '../components/Weather';
import { STYLES, StyleContext } from '../styles';

/** Bảng xem nhanh mọi bối cảnh (kiểm hình vẽ): `npx remotion still src/index.ts ScenesSheet out.png --props='{"names":[...],"fx":[...]}'`. */
export const ScenesSheet: React.FC<{ names: string[]; fx?: string[]; tod?: string[]; seed?: string; cols?: number }> = ({ names, fx = [], tod = [], seed = 'demo', cols = 6 }) => {
  const frame = useCurrentFrame();
  const cw = 1080;
  const ch = 1920;
  const s = 0.25;
  return (
    <StyleContext.Provider value={STYLES.cutout}>
      <AbsoluteFill style={{ background: '#222' }}>
        <BoilContext.Provider value={0}>
          <svg width={cols * cw * s} height={Math.ceil(names.length / cols) * (ch * s + 40)}>
            {names.map((n, i) => (
              <g key={n} transform={`translate(${(i % cols) * cw * s},${Math.floor(i / cols) * (ch * s + 40)})`}>
                <svg width={cw * s} height={ch * s} viewBox={`0 0 ${cw} ${ch}`}>
                  <Background setting={n} pal={{ wall: '#EFE6D2', floor: '#D9694A', accent: '#2E8B8B' }} seed={seed} tod={tod[i]} />
                  <Weather fx={fx[i]} frame={frame + 30} W={cw} H={ch} seed={seed} />
                </svg>
                <text x={8} y={ch * s + 28} fill="#fff" fontSize={22} fontFamily="sans-serif">{n}{fx[i] ? ` + ${fx[i]}` : ''}{tod[i] ? ` · ${tod[i]}` : ''}</text>
              </g>
            ))}
          </svg>
        </BoilContext.Provider>
      </AbsoluteFill>
    </StyleContext.Provider>
  );
};

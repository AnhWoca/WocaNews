import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { BoilContext } from '../components/Piece';
import { STYLES, StyleContext } from '../styles';
import { CutsceneLayer } from './Cutscenes';
import { CutSpec } from './CutsceneSpec';

/** Xem thử một đoạn hoạt hình minh họa (render still/khung hình để kiểm). */
export const CutscenePreview: React.FC<{ tpl: string; spec?: CutSpec | null }> = ({ tpl, spec }) => {
  const frame = useCurrentFrame();
  return (
    <StyleContext.Provider value={STYLES.cutout}>
      <BoilContext.Provider value={0}>
        <AbsoluteFill style={{ background: '#222' }}>
          <CutsceneLayer cuts={[{ start: 0, end: 150, tpl, spec: spec ?? null }]} frame={frame} W={1080} H={1920} label="Minh họa" />
        </AbsoluteFill>
      </BoilContext.Provider>
    </StyleContext.Provider>
  );
};

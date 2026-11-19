import { createContext, useContext } from 'react';
import { StyleName } from '../types';
import { CUTOUT, shade } from './cutout';

/** Một style quyết định cách MỌI mảnh (Piece) được tô: màu, mép, bóng, viền, gradient. */
export interface StyleDef {
  name: StyleName;
  edge: number; // biên độ mép gợn (0 = mép trơn)
  boil: boolean; // mép đổi hình theo thời gian
  shadow: { dx: number; dy: number; color: string } | null;
  outline: { color: string; width: number } | null;
  gradient: boolean;
  color: (hex: string) => string; // biến đổi màu (vd pastel hóa)
  /** tỉ lệ đầu/thân của nhân vật */
  body: { headScale: number; bodyScale: number; roundTorso: boolean };
  eyes: 'dot' | 'shiny' | 'big';
  overlay: 'paper' | 'soft' | 'vignette';
  subtitle: { bg: string; punchBg: string; text: string; active: string; punchActive: string; border: string; radius: number; torn: boolean };
  hook: { bg: string; text: string; border: string };
  ink: string;
}

const P = CUTOUT.palette;

export const STYLES: Record<StyleName, StyleDef> = {
  cutout: {
    name: 'cutout',
    edge: CUTOUT.edge,
    boil: true,
    shadow: CUTOUT.shadow,
    outline: null,
    gradient: false,
    color: (h) => h,
    body: { headScale: 1, bodyScale: 1, roundTorso: false },
    eyes: 'dot',
    overlay: 'paper',
    subtitle: { bg: P.paper, punchBg: P.yellow, text: P.ink, active: P.teal, punchActive: P.terra, border: '', radius: 0, torn: true },
    hook: { bg: P.navy, text: P.cream, border: '' },
    ink: P.ink,
  },
  // Kawaii: đầu ~ nửa nhân vật, thân tròn, pastel, không viền, mắt chấm bóng, má hồng, chuyển động mềm
  kawaii: {
    name: 'kawaii',
    edge: 0,
    boil: false,
    shadow: null,
    outline: null,
    gradient: false,
    // pastel hóa; màu rất tối (tóc, mực) chỉ sáng nhẹ để không thành xám
    color: (h) => {
      const n = parseInt(h.replace('#', '').slice(0, 6), 16);
      const luma = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
      return shade(h, luma < 70 ? 0.1 : 0.32);
    },
    body: { headScale: 1.55, bodyScale: 0.68, roundTorso: true },
    eyes: 'shiny',
    overlay: 'soft',
    subtitle: { bg: '#FFFFFF', punchBg: '#FFE3EC', text: '#5A4A6A', active: '#F27BA0', punchActive: '#E0507F', border: '#F9C6D6', radius: 48, torn: false },
    hook: { bg: '#FFE3EC', text: '#5A4A6A', border: '#F9C6D6' },
    ink: '#4A3B55',
  },
  // Mascot: gradient nhẹ + viền nâu mảnh, mắt to có highlight, chi tiết nhất
  mascot: {
    name: 'mascot',
    edge: 0,
    boil: false,
    shadow: null,
    outline: { color: '#5B3A29', width: 4 },
    gradient: true,
    color: (h) => h,
    body: { headScale: 1.2, bodyScale: 0.88, roundTorso: false },
    eyes: 'big',
    overlay: 'vignette',
    subtitle: { bg: '#FFFDF7', punchBg: '#FFE08A', text: '#4A2F22', active: '#E07A2E', punchActive: '#C4421A', border: '#5B3A29', radius: 22, torn: false },
    hook: { bg: '#E07A2E', text: '#FFFDF7', border: '#5B3A29' },
    ink: '#3A2418',
  },
};

export const StyleContext = createContext<StyleDef>(STYLES.cutout);
export const useStyle = () => useContext(StyleContext);

export type StyleName = 'cutout' | 'kawaii' | 'mascot';

export type Emotion = 'neutral' | 'happy' | 'angry' | 'shocked' | 'smug' | 'sad' | 'confused';
export type Action =
  | 'idle'
  | 'talk'
  | 'point'
  | 'wave'
  | 'facepalm'
  | 'arms_up'
  | 'shrug'
  | 'cross_arms'
  | 'think'
  | 'carry'
  | 'clap'
  | 'nod'
  | 'cheer'
  | 'present'
  /** tay khum sau tai: "con nói đi, thầy nghe" */
  | 'listen'
  /** giơ ngón cái khen */
  | 'thumbs'
  /** nhảy cẫng hai tay giơ cao */
  | 'jump';

export interface CharacterSpec {
  id: string;
  /** "lead" là nam chính — nhân vật DUY NHẤT được in chữ thương hiệu trên áo */
  role: string;
  gender: 'male' | 'female';
  skin: string;
  hair: string;
  hair_color: string;
  shirt: string;
  pants: string;
  accessory?: string;
  /** màu sọc vai + tay áo (nam chính), bỏ trống = áo trơn */
  stripes?: string | null;
  age?: 'kid' | 'adult' | 'elder';
}

export interface ScenePlacement {
  id: string;
  x: number; // 0..1 theo chiều ngang
  scale?: number;
  facing?: 1 | -1;
  enter?: 'left' | 'right' | 'pop' | 'none';
  /** nâng chân lên (px), ví dụ đứng bậc thang cao hơn */
  lift?: number;
}

export interface Scene {
  id: string;
  start: number; // khung
  end: number;
  setting: string;
  /** hiệu ứng thời tiết/không khí (rain, storm, snow, wind, fire, smoke, sun, fog, leaves) */
  fx?: string | null;
  /** thời điểm: day | morning | sunset | night */
  tod?: string | null;
  characters: ScenePlacement[];
  zoom?: number;
  /** đồ vật lớn vẽ trước nhân vật */
  prop?: { kind: string; x: number; y: number; rot?: number; scale?: number; layer?: 'back' | 'front' };
  /** điểm máy quay nhắm tới (0..1 theo chiều ngang) khi zoom */
  focus?: number;
}

export interface Word {
  w: string;
  start: number; // khung
  end: number;
}

export interface Line {
  id: string;
  speaker: string;
  start: number;
  end: number;
  text: string;
  emotion: Emotion;
  action: Action;
  role: 'setup' | 'escalate' | 'punchline' | 'other';
  /** phản ứng của người nghe trong lúc câu này được nói */
  reactions?: Record<string, { emotion: Emotion; action: Action }>;
  /** cue phụ đề (đã ngắt dòng sẵn ở Python) */
  cues: Array<{ start: number; end: number; lines: string[]; words: Word[] }>;
}

import type { CoverSpec } from './thumb/Cover';

export interface EpisodeProps {
  /** cảnh hook toàn màn hình ở đầu video (dùng chung với thumbnail) */
  cover?: CoverSpec | null;
  hookFrames?: number;
  style: StyleName;
  /** mã nước: đổi chi tiết văn hóa trong bối cảnh */
  locale?: string;
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
  motionStep: number;
  audio: string | null;
  font: string;
  /** font phụ đề cho chữ không phải Latin (vd Noto Sans Arabic) */
  subFont?: string | null;
  /** viết từ phải sang trái (tiếng Ả Rập) */
  rtl?: boolean;
  brandText: string;
  palette: { wall: string; floor: string; accent: string };
  cast: Record<string, CharacterSpec>;
  scenes: Scene[];
  /** hạt giống biến thể theo video (bố cục bối cảnh, màu tường, hiệu ứng) */
  seed?: string;
  /** bối cảnh Claude vẽ mới (Thư Viện Bối Cảnh) */
  sceneLib?: Record<string, { layers: Array<{ t: string; [k: string]: unknown }>; ground?: number }> | null;
  lines: Line[];
  /** độ mở miệng 0..1 theo từng khung, khóa = id nhân vật */
  mouth: Record<string, number[]>;
  hook: { text: string; end: number } | null;
  outro: { text: string; start: number } | null;
  safeZone: { top: number; bottom: number; left: number; right: number };
  subtitle: { size: number; yCenter: number };
  showSafeZone?: boolean;
}

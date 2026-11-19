import { useEffect, useState } from 'react';
import { continueRender, delayRender, staticFile } from 'remotion';

/**
 * LỚP CHỈNH TAY (tab "Tinh Chỉnh"): đè lên props do pipeline tạo ra, KHÔNG sửa props gốc.
 * Lưu ở project/<tên>/build/<lang>/overrides.json; pipeline nhúng vào props.overrides mỗi lần dựng
 * → xuất lại chỉ render, không đọc lại giọng, không gọi lại Claude.
 * Mã thành phần: em<i> chữ nhấn · st<i> hình dán · hook câu mở đầu · subs phụ đề · tx-… chữ thêm.
 */
export interface ItemOv {
  x?: number;
  y?: number;
  size?: number;
  text?: string;
  font?: string; // họ font (FAMILIES)
  weight?: number;
  color?: string;
  bg?: string; // 'none' = không nền (chữ viền)
  active?: string; // phụ đề: màu nền chữ đang đọc
  start?: number; // khung
  end?: number;
  name?: string; // hình dán: đổi hình
  hidden?: boolean;
}
export interface AddedText {
  id: string;
  text: string;
  x: number;
  y: number;
  size: number;
  start: number;
  end: number;
  font?: string;
  weight?: number;
  color?: string;
  bg?: string;
  hidden?: boolean;
}
export interface Overrides {
  items?: Record<string, ItemOv>;
  added?: AddedText[];
  notes?: Record<string, string>;
}

/** Font có giấy phép OFL trong project/vendor/fonts (đường dẫn tương đối). */
export const FONT_FILES: Array<{ family: string; weight: number; file: string }> = [
  { family: 'Be Vietnam Pro', weight: 400, file: 'be-vietnam-pro/BeVietnamPro-Regular.ttf' },
  { family: 'Be Vietnam Pro', weight: 500, file: 'be-vietnam-pro/BeVietnamPro-Medium.ttf' },
  { family: 'Be Vietnam Pro', weight: 600, file: 'be-vietnam-pro/BeVietnamPro-SemiBold.ttf' },
  { family: 'Be Vietnam Pro', weight: 700, file: 'be-vietnam-pro/BeVietnamPro-Bold.ttf' },
  { family: 'Be Vietnam Pro', weight: 900, file: 'be-vietnam-pro/BeVietnamPro-Black.ttf' },
  { family: 'Montserrat', weight: 700, file: 'montserrat/Montserrat-Bold.ttf' },
  { family: 'Montserrat', weight: 900, file: 'montserrat/Montserrat-Black.ttf' },
  { family: 'Baloo 2', weight: 800, file: 'baloo2/Baloo2.ttf' },
  { family: 'Noto Sans Arabic', weight: 700, file: 'noto-sans-arabic/NotoSansArabic.ttf' },
  { family: 'Playfair Display', weight: 700, file: 'playfair-display/PlayfairDisplay.ttf' },
  { family: 'Playfair Display', weight: 900, file: 'playfair-display/PlayfairDisplay.ttf' },
];
export const FAMILIES = Array.from(new Set(FONT_FILES.map((f) => f.family)));
export const weightsOf = (family: string) => FONT_FILES.filter((f) => f.family === family).map((f) => f.weight);
export const famCss = (family?: string) => (family ? `'WF ${family}'` : undefined);

const isUrl = (p: string) => /^(https?:)?\//.test(p);

/** Nạp các font được dùng trong lớp chỉnh tay. base: thư mục chứa font ('edfonts/' khi render, '/fonts/' trong trình biên tập). */
export function useEditFonts(ov: Overrides | null | undefined, base: string | undefined) {
  const used = new Set<string>();
  for (const v of Object.values(ov?.items ?? {})) if (v.font) used.add(v.font);
  for (const a of ov?.added ?? []) used.add(a.font ?? 'Be Vietnam Pro');
  const key = Array.from(used).sort().join('|') + '@' + (base ?? '');
  const [h] = useState(() => (used.size ? delayRender('edit-fonts') : null));
  useEffect(() => {
    if (!used.size || !base) {
      if (h !== null) continueRender(h);
      return;
    }
    const files = FONT_FILES.filter((f) => used.has(f.family));
    Promise.all(
      files.map((f) => {
        const src = isUrl(base) ? `${base}${f.file}` : staticFile(`${base}${f.file}`);
        return new FontFace(`WF ${f.family}`, `url(${src})`, { weight: String(f.weight) })
          .load()
          .then((ff) => document.fonts.add(ff))
          .catch(() => undefined);
      }),
    ).finally(() => {
      if (h !== null) continueRender(h);
    });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}

type Base = {
  beats?: object[];
  emphasis?: object[];
  stickers?: object[];
  hook?: object | null;
  subY: number;
  subSize: number;
  overrides?: Overrides | null;
};

/** Props sau khi áp lớp chỉnh tay (dùng chung cho composition + trình biên tập). */
export function applyOverrides<T extends Base>(p: T): Omit<T, 'emphasis' | 'stickers' | 'hook' | 'beats'> & { beats: object[]; emphasis: object[]; stickers: object[]; hook: object | null; subStyle: ItemOv & { id: string }; subsHidden: boolean } {
  const ov = p.overrides ?? {};
  const it = ov.items ?? {};
  const em = (p.emphasis ?? []).map((e, i) => ({ ...e, id: `em${i}`, ...(it[`em${i}`] ?? {}) }));
  const added = (ov.added ?? []).map((a) => ({ bg: 'none', rot: 0, ...a, ...(it[a.id] ?? {}) }));
  const stickers = (p.stickers ?? []).map((s, i) => ({ ...s, id: `st${i}`, ...(it[`st${i}`] ?? {}) }));
  const hook = p.hook ? { ...p.hook, id: 'hook', ...(it.hook ?? {}) } : null;
  const subs = { id: 'subs', y: p.subY, size: p.subSize, ...(it.subs ?? {}) };
  // beat đồ họa: bt<i> — chỉnh thời gian, ẩn/hiện, vị trí y (bảng nhỏ), chữ chính (text/title)
  const beats = (p.beats ?? []).map((b, i) => {
    const o = it[`bt${i}`] ?? {};
    const bb = b as { data?: Record<string, unknown> };
    const data = { ...(bb.data ?? {}) };
    if (o.text !== undefined) {
      if ('title' in data && !('text' in data)) data.title = o.text;
      else data.text = o.text;
    }
    const { text: _t, ...rest } = o; // eslint-disable-line @typescript-eslint/no-unused-vars
    return { ...b, id: `bt${i}`, ...rest, data };
  });
  return {
    ...p,
    beats,
    emphasis: [...em, ...added].filter((e) => !(e as { hidden?: boolean }).hidden),
    stickers: stickers.filter((s) => !(s as { hidden?: boolean }).hidden),
    hook: hook && !(hook as { hidden?: boolean }).hidden ? hook : null,
    subY: subs.y as number,
    subSize: subs.size as number,
    subStyle: subs as ItemOv & { id: string },
    subsHidden: !!(subs as ItemOv).hidden,
  };
}

import React, { useEffect, useState } from 'react';
import { AbsoluteFill, Audio, Img, continueRender, delayRender, staticFile, useCurrentFrame } from 'remotion';
import { Background } from '../components/Background';
import { Character } from '../components/Character';
import { Weather } from '../components/Weather';
import { BoilContext } from '../components/Piece';
import { SceneLibContext, SceneSpec } from '../components/SceneDraw';
import { EZ, clamp, stepFrame } from '../lib/kit';
import { BRAND, Beat, Brand, MotionLayer, useMotionFonts } from '../motion/Motion';
import { Group } from '../real/Overlays';
import { LibItem, LibraryContext, Sticker } from '../real/Stickers';
import { STYLES, StyleContext } from '../styles';
import { Cut, CutsceneLayer } from './Cutscenes';
import { CoverSpec, HookCover, useCoverFont } from '../thumb/Cover';
import { Action, CharacterSpec, Emotion, StyleName } from '../types';

/**
 * Phong cách "BẢN TIN ẢNH" (WocaNews) — mỗi câu một khung hình kiểu bản tin mạng xã hội:
 *  - khung ảnh: ảnh có giấy phép bạn đã chọn ở nửa trên + chính ảnh đó phóng to làm mờ phủ nền, phóng/trượt chậm (Ken Burns),
 *    dòng "Ảnh: tác giả · giấy phép" trên ảnh; câu chưa có ảnh → bối cảnh vẽ bằng code (+ thời tiết) phóng chậm
 *  - cảnh mở 3,6 s: nhãn chuyên mục + tiêu đề in hoa nghiêng + dòng "Nguồn · ngày"
 *  - thanh tên người (chỉ chữ) khi câu nhắc tên trong nguồn · phụ đề 1 dòng nền tối, tô chữ đang đọc
 *  - đồ họa số liệu (gói đồ họa chuyển động, bảng màu tối) · cảnh kết: câu hỏi cỡ lớn + nguồn
 *  - người dẫn Woca (nam chính, nửa người) ở nửa dưới, nhép miệng theo giọng; ẩn ở cảnh mở + đồ họa toàn khung
 */
export interface Shot {
  start: number;
  end: number;
  image?: string | null;
  credit?: string | null;
  kb: number;
  setting: string;
  fx?: string | null;
  tod?: string | null;
  source?: string | null;
  emotion?: Emotion;
  action?: Action;
  /** 1–3 hình minh họa vẽ bằng code đúng vật câu nói tới (vàng, biểu đồ, tiền…) — khung không có ảnh */
  props?: string[];
}
export interface BanTinProps {
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
  style: StyleName;
  audio: string;
  font: string;
  fontBase?: string;
  locale?: string;
  seed?: string;
  palette: { wall: string; floor: string; accent: string };
  safeZone: { top: number; bottom: number; left: number; right: number };
  shots: Shot[];
  lower: Array<{ start: number; end: number; name: string; role: string }>;
  opening: { start: number; end: number; category: string; headline: string; source: string };
  ending: { start: number; end: number; question: string; category: string; title: string; sources: string[]; sourcesLabel: string };
  groups: Group[];
  subY: number;
  subSize: number;
  beats?: Beat[];
  brand?: Brand;
  creditLabel?: string;
  /** người dẫn = nam chính (áo có chữ thương hiệu) */
  host?: CharacterSpec | null;
  mouth?: number[];
  brandText?: string;
  motionStep?: number;
  sourceLabel?: string;
  sceneLib?: Record<string, SceneSpec> | null;
  library?: Record<string, LibItem> | null;
  /** đoạn hoạt hình minh họa chen sau câu nổi bật (pipeline/cutscenes.py) */
  cutscenes?: Cut[];
  cutLabel?: string;
  /** ảnh hook kiểu thẻ tin (pipeline thumbs/cover) + số khung hiện ở đầu video */
  cover?: CoverSpec | null;
  hookFrames?: number;
}

const FAM = 'WocaNewsHead';
const asset = (p: string) => (/^(https?:)?\//.test(p) ? p : staticFile(p));
const PHOTO = { y: 250, h: 820 }; // khung ảnh chính (nửa trên, tránh vùng nút bên phải ở phụ đề)

const useFont = (file: string) => {
  const [h] = useState(() => delayRender('bantin-font'));
  useEffect(() => {
    new FontFace(FAM, `url(${asset(file)})`, { weight: '100 900' })
      .load()
      .then((f) => document.fonts.add(f))
      .catch(() => undefined)
      .finally(() => continueRender(h));
  }, [file]); // eslint-disable-line react-hooks/exhaustive-deps
};

/** Ken Burns: 4 kiểu phóng/trượt chậm xoay vòng theo câu. */
const kenBurns = (kb: number, t: number) => {
  const e = EZ.io(clamp(t));
  const z = [1.04 + 0.1 * e, 1.14 - 0.1 * e, 1.1, 1.1][kb % 4];
  const x = [0, 0, -30 + 60 * e, 30 - 60 * e][kb % 4];
  const y = [-10 * e, 10 * e, 0, 0][kb % 4];
  return `translate(${x}px, ${y}px) scale(${z})`;
};

/** Minh họa của câu: 1–3 hình dán TO ở nửa trên (trên phụ đề), quầng sáng phía sau, bật vào lần lượt + nhún nhẹ. */
const PropsArt: React.FC<{ names: string[]; t: number; W: number; br: Brand }> = ({ names, t, W, br }) => {
  const n = Math.min(3, names.length);
  const pos: Array<[number, number, number]> =
    n === 1 ? [[W / 2, 600, 440]] : n === 2 ? [[W * 0.34, 620, 360], [W * 0.7, 560, 320]] : [[W / 2, 560, 360], [W * 0.18, 720, 230], [W * 0.82, 720, 230]];
  return (
    <svg width={W} height={1200} viewBox={`0 0 ${W} 1200`} style={{ position: 'absolute', left: 0, top: 0 }}>
      <defs>
        <radialGradient id="pa-glow">
          <stop offset="0%" stopColor={br.accent} stopOpacity={0.45} />
          <stop offset="60%" stopColor={br.accent} stopOpacity={0.12} />
          <stop offset="100%" stopColor={br.accent} stopOpacity={0} />
        </radialGradient>
      </defs>
      <ellipse cx={W / 2} cy={620} rx={W * 0.52} ry={360} fill="url(#pa-glow)" opacity={clamp(t / 8)} />
      {names.slice(0, n).map((nm, i) => {
        const [x, y, size] = pos[i];
        const pop = EZ.back(clamp((t - 2 - i * 5) / 10));
        const bob = Math.sin((t + i * 11) / 14) * size * 0.025;
        const rot = [0, -8, 7][i] + Math.sin((t + i * 7) / 20) * 2;
        return (
          <g key={nm + i} transform={`translate(${x},${y + bob}) rotate(${rot}) scale(${(size / 200) * pop}) translate(-100,-100)`}>
            <ellipse cx={100} cy={196} rx={70} ry={10} fill="#000" opacity={0.25} />
            <Sticker name={nm} k={'pa' + i + nm} />
          </g>
        );
      })}
    </svg>
  );
};

const ShotView: React.FC<{ s: Shot; frame: number; p: BanTinProps; pal: BanTinProps['palette']; br: Brand }> = ({ s, frame, p, pal, br }) => {
  const { width: W, height: H } = p;
  const t = (frame - s.start) / Math.max(1, s.end - s.start);
  if (s.image) {
    const src = asset(s.image);
    return (
      <AbsoluteFill style={{ background: br.dark }}>
        {/* nền: chính ảnh đó phóng to + làm mờ + tối bớt */}
        <Img src={src} style={{ position: 'absolute', inset: -80, width: W + 160, height: H + 160, objectFit: 'cover', filter: 'blur(38px) brightness(0.45) saturate(1.15)' }} />
        <div style={{ position: 'absolute', left: 0, top: PHOTO.y, width: W, height: PHOTO.h, overflow: 'hidden', boxShadow: '0 30px 60px rgba(0,0,0,0.45)' }}>
          <Img src={src} style={{ width: '100%', height: '100%', objectFit: 'cover', transform: kenBurns(s.kb, t), transformOrigin: 'center' }} />
          {/* vệt sáng nhẹ quét qua (hiệu ứng ảnh) */}
          <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(115deg, transparent ${30 + 40 * t}%, rgba(255,255,255,0.10) ${38 + 40 * t}%, transparent ${46 + 40 * t}%)` }} />
          {s.credit && (
            <div style={{ position: 'absolute', right: 18, bottom: 14, maxWidth: W * 0.8, fontFamily: `'${FAM}'`, fontWeight: 500, fontSize: 22, color: '#fff', background: 'rgba(0,0,0,0.55)', padding: '4px 12px', borderRadius: 8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {/^(Ảnh|Photo)\s*:/i.test(s.credit) ? s.credit : `${p.creditLabel ?? 'Ảnh'}: ${s.credit}`}
            </div>
          )}
        </div>
        <div style={{ position: 'absolute', left: 0, top: PHOTO.y + PHOTO.h - 6, width: W, height: 6, background: br.accent }} />
      </AbsoluteFill>
    );
  }
  // chưa có ảnh: bối cảnh vẽ bằng code (theo nội dung câu) + thời tiết, phóng chậm, phủ tối phần dưới cho chữ dễ đọc
  const z = 1.05 + 0.06 * EZ.io(clamp(t));
  return (
    <AbsoluteFill style={{ background: br.dark }}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
        <g transform={`translate(${W / 2},${H * 0.45}) scale(${z}) translate(${-W / 2},${-H * 0.45})`}>
          <Background setting={s.setting} pal={pal} locale={p.locale} seed={p.seed} tod={s.tod} />
        </g>
      </svg>
      {s.fx && (
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
          <Weather fx={s.fx} frame={frame} W={W} H={H} seed={p.seed} />
        </svg>
      )}
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0) 35%, rgba(0,0,0,0.55) 70%, rgba(0,0,0,0.75) 100%)' }} />
      {(s.props ?? []).length > 0 && <PropsArt names={s.props as string[]} t={frame - s.start} W={W} br={br} />}
    </AbsoluteFill>
  );
};

const Chip: React.FC<{ text: string; bg: string; size?: number }> = ({ text, bg, size = 30 }) => (
  <span style={{ display: 'inline-block', background: bg, color: '#fff', fontFamily: `'${FAM}'`, fontWeight: 800, fontSize: size, letterSpacing: 1, padding: `${size * 0.22}px ${size * 0.5}px`, borderRadius: 6 }}>{text}</span>
);

/** Phụ đề 1 dòng nền tối, chữ đang đọc nổi trên nền màu nhấn. */
const Subs: React.FC<{ groups: Group[]; frame: number; y: number; size: number; W: number; br: Brand }> = ({ groups, frame, y, size, W, br }) => {
  const g = groups.find((x) => frame >= x.start && frame < x.end);
  if (!g) return null;
  const pop = EZ.back(clamp((frame - g.start) / 5));
  return (
    <div style={{ position: 'absolute', left: W * 0.05, width: W * 0.81, top: y, display: 'flex', justifyContent: 'center', transform: `translateY(-50%) scale(${0.92 + 0.08 * pop})` }}>
      <div style={{ background: 'rgba(12,13,16,0.82)', borderRadius: 14, padding: `${size * 0.18}px ${size * 0.34}px`, fontFamily: `'${FAM}'`, fontWeight: 800, fontSize: size, lineHeight: 1.25, color: '#fff', textAlign: 'center', maxWidth: W * 0.8 }}>
        {g.words.map((w, i) => {
          const on = frame >= w.start && frame < Math.max(w.end, (g.words[i + 1]?.start ?? w.end));
          return (
            <span key={i} style={{ background: on ? br.accent : 'transparent', borderRadius: 8, padding: '0 6px', margin: '0 1px' }}>
              {w.w}
            </span>
          );
        })}
      </div>
    </div>
  );
};

export const BanTin: React.FC<BanTinProps> = (p) => {
  const frame = useCurrentFrame();
  useFont(p.font);
  useMotionFonts(p.fontBase, true);
  useCoverFont(p.cover?.titleFont);
  const st = STYLES[p.style] ?? STYLES.cutout;
  const br = p.brand ?? BRAND;
  const { width: W, height: H } = p;
  const beats = (p.beats ?? []) as Beat[];
  const beatNow = beats.find((b) => !b.hidden && frame >= b.start && frame < b.end);
  const idx = Math.max(0, p.shots.findIndex((s) => frame >= s.start && frame < s.end));
  const shot = p.shots[idx] ?? p.shots[p.shots.length - 1];
  const prev = idx > 0 ? p.shots[idx - 1] : null;
  const tIn = frame - (shot?.start ?? 0);
  const op = p.opening;
  const ed = p.ending;
  const onOpen = frame >= op.start && frame < op.end;
  const onEnd = frame >= ed.start;
  const onFull = beatNow?.mode === 'full';
  const lo = p.lower.find((l) => frame >= l.start && frame < l.end);
  const padX = W * Math.max(p.safeZone.left, 0.06);
  const pal = p.palette;
  return (
    <StyleContext.Provider value={st}>
      <SceneLibContext.Provider value={p.sceneLib ?? {}}>
        <LibraryContext.Provider value={p.library ?? {}}>
          <BoilContext.Provider value={0}>
            <AbsoluteFill style={{ background: br.dark, overflow: 'hidden' }}>
              <Audio src={asset(p.audio)} />
              {/* khung hình hiện tại; khung trước mờ dần 6 khung + khung mới phóng nhẹ vào (chuyển cảnh) */}
              {shot && (
                <AbsoluteFill style={{ transform: `scale(${1 + 0.06 * (1 - EZ.o3(clamp(tIn / 8)))})` }}>
                  <ShotView s={shot} frame={frame} p={p} pal={pal} br={br} />
                </AbsoluteFill>
              )}
              {prev && tIn < 6 && (
                <AbsoluteFill style={{ opacity: 1 - tIn / 6 }}>
                  <ShotView s={prev} frame={frame} p={p} pal={pal} br={br} />
                </AbsoluteFill>
              )}

              {/* dòng nguồn trên cùng (mọi khung, trừ cảnh kết) */}
              {!onEnd && !onFull && (
                <>
                  <div style={{ position: 'absolute', left: padX, top: 150 }}>
                    <Chip text={op.category} bg={br.accent} size={24} />
                  </div>
                </>
              )}

              {/* cảnh mở: tiêu đề kiểu bản tin */}
              {onOpen && (
                <div style={{ position: 'absolute', left: padX, right: padX, top: PHOTO.y + PHOTO.h + 40 }}>
                  <div style={{ opacity: clamp((frame - op.start) / 6), transform: `translateX(${(1 - EZ.o3(clamp((frame - op.start) / 10))) * -60}px)` }}>
                    <Chip text={op.category} bg={br.accent} size={34} />
                  </div>
                  <div style={{ marginTop: 22, fontFamily: `'${FAM}'`, fontWeight: 900, fontStyle: 'italic', fontSize: 78, lineHeight: 1.26, color: '#fff', textTransform: 'uppercase', textShadow: '0 4px 14px rgba(0,0,0,0.55)', clipPath: `inset(0 ${100 - 100 * EZ.o3(clamp((frame - op.start - 4) / 14))}% 0 0)` }}>
                    {op.headline}
                  </div>
                  <div style={{ marginTop: 22, height: 8, width: 160 * EZ.o3(clamp((frame - op.start - 10) / 10)), background: br.accent, borderRadius: 4 }} />
                </div>
              )}

              {/* thanh tên (chỉ chữ, không ảnh chân dung) */}
              {lo && !onOpen && !onEnd && !onFull && (
                <div style={{ position: 'absolute', left: padX, top: PHOTO.y + PHOTO.h - 70, transform: `translateX(${(1 - EZ.o3(clamp((frame - lo.start) / 8))) * -500}px)`, opacity: clamp((lo.end - frame) / 6), display: 'flex', boxShadow: '0 10px 24px rgba(0,0,0,0.4)' }}>
                  <div style={{ width: 12, background: br.accent }} />
                  <div style={{ background: '#fff', padding: '12px 26px 12px 20px', fontFamily: `'${FAM}'` }}>
                    <div style={{ fontWeight: 900, fontSize: 44, color: '#14161A', lineHeight: 1.1 }}>{lo.name}</div>
                    {lo.role && <div style={{ fontWeight: 600, fontSize: 28, color: '#4A505A', marginTop: 4 }}>{lo.role}</div>}
                  </div>
                </div>
              )}

              {/* đồ họa số liệu (gói đồ họa, bảng màu tối) */}
              <MotionLayer beats={beats} frame={frame} fps={p.fps} W={W} H={H} br={br} asset={asset} only="panel" />
              <MotionLayer beats={beats} frame={frame} fps={p.fps} W={W} H={H} br={br} asset={asset} only="full" />

              {/* cảnh kết: câu hỏi cỡ lớn mời bình luận */}
              {onEnd && (
                <AbsoluteFill style={{ background: `linear-gradient(160deg, #1A2233 0%, ${br.dark} 70%)`, opacity: clamp((frame - ed.start) / 8) }}>
                  <svg width={W} height={H} style={{ position: 'absolute', inset: 0, opacity: 0.08 }}>
                    {Array.from({ length: 6 }, (_, i) => (
                      <rect key={i} x={(i * 233) % W} y={300 + ((i * 377) % 1200) + Math.sin(frame / 30 + i) * 14} width={160} height={160} rx={18} fill="#fff" transform={`rotate(${15 + i * 9} ${(i * 233) % W} ${300 + ((i * 377) % 1200)})`} />
                    ))}
                  </svg>
                  <div style={{ position: 'absolute', left: padX, right: padX, top: 170, fontFamily: `'${FAM}'`, fontWeight: 800, fontSize: 30, color: '#fff', background: 'rgba(255,255,255,0.08)', borderLeft: `8px solid ${br.accent}`, padding: '12px 18px', textTransform: 'uppercase' }}>
                    {ed.title}
                  </div>
                  <div style={{ position: 'absolute', left: padX, right: padX, top: 470, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                    <div style={{ height: 10, width: 130, background: br.accent, borderRadius: 5, marginBottom: 34 }} />
                    <div style={{ fontFamily: `'${FAM}'`, fontWeight: 900, fontSize: ed.question.length > 70 ? 76 : 92, lineHeight: 1.12, color: '#fff', transform: `translateY(${(1 - EZ.o3(clamp((frame - ed.start - 4) / 12))) * 40}px)`, opacity: clamp((frame - ed.start - 4) / 10) }}>
                      {ed.question}
                    </div>
                    <div style={{ marginTop: 34 }}>
                      <Chip text={ed.category} bg={br.accent} size={28} />
                    </div>
                  </div>
                </AbsoluteFill>
              )}

              {/* người dẫn Woca: nửa người ở vùng trống phía dưới (lệch trái, tránh cột nút bên phải), trượt lên sau cảnh mở */}
              {p.host && (!onFull || onEnd) && (frame >= op.end - 6 || onEnd) && (
                <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
                  <g
                    transform={`translate(${W * 0.4},${H + 70 + 420 * (1 - EZ.o3(clamp((frame - (op.end - 6)) / 12)))}) scale(0.8)`}
                  >
                    <Character
                      spec={p.host}
                      frame={stepFrame(frame, p.motionStep || 1)}
                      fps={p.fps}
                      mouth={p.mouth?.[frame] ?? 0}
                      emotion={onEnd ? 'happy' : shot?.emotion ?? 'neutral'}
                      action={onEnd ? 'wave' : (p.mouth?.[frame] ?? 0) > 0.05 ? shot?.action ?? 'talk' : 'idle'}
                      facing={1}
                      talking={(p.mouth?.[frame] ?? 0) > 0.05}
                      lineAge={tIn}
                      brandText={p.brandText ?? ''}
                      font={FAM}
                    />
                  </g>
                </svg>
              )}

              <CutsceneLayer cuts={p.cutscenes} frame={frame} W={W} H={H} label={p.cutLabel} />
              {/* ảnh hook toàn màn hình (kiểu thẻ tin) ở đầu video */}
              {p.cover && (p.hookFrames ?? 0) > 0 && <HookCover c={p.cover} frame={frame} end={p.hookFrames ?? 0} fps={p.fps} width={W} height={H} />}
              {/* nguồn: MỘT dòng nhỏ góc dưới phải (cách lề 10 px), luôn trên cùng — không đọc thành lời */}
              {ed.sources.length > 0 && (() => {
                const txt = `${ed.sourcesLabel}: ${ed.sources.join(' · ')}`;
                const fs = Math.max(12, Math.min(18, (W - 20) / (txt.length * 0.5)));
                return (
                  <div style={{ position: 'absolute', right: 10, bottom: 10, maxWidth: W - 20, zIndex: 60, fontFamily: `'${FAM}'`, fontWeight: 500, fontSize: fs, color: '#fff', opacity: 0.6, textShadow: '0 1px 3px rgba(0,0,0,0.8)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textAlign: 'right' }}>
                    {txt}
                  </div>
                );
              })()}

              {/* phụ đề (ẩn ở cảnh mở để tiêu đề nổi bật) */}
              {!onOpen && <Subs groups={p.groups} frame={frame} y={onEnd ? H * 0.62 : onFull ? H * 0.8 : p.subY} size={onEnd ? p.subSize * 0.8 : p.subSize} W={W} br={br} />}
            </AbsoluteFill>
          </BoilContext.Provider>
        </LibraryContext.Provider>
      </SceneLibContext.Provider>
    </StyleContext.Provider>
  );
};

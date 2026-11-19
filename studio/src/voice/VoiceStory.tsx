import React, { useEffect, useState } from 'react';
import { SceneLibContext, SceneSpec } from '../components/SceneDraw';
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame } from 'remotion';
import { Background, PaperOverlay } from '../components/Background';
import { Weather } from '../components/Weather';
import { ScreenContent } from '../components/Themes';
import { Character } from '../components/Character';
import { BoilContext } from '../components/Piece';
import { EZ, clamp, stepFrame } from '../lib/kit';
import { Emphasis, EmphasisLayer, Group, WordSubs } from '../real/Overlays';
import { Overrides, applyOverrides, useEditFonts } from '../real/edit';
import { BRAND, Beat, Brand, MotionLayer, useMotionFonts } from '../motion/Motion';
import { LibItem, LibraryContext, Sticker } from '../real/Stickers';
import { STYLES, StyleContext } from '../styles';
import { CUTOUT, shade } from '../styles/cutout';
import { CoverSpec, HookCover, useCoverFont } from '../thumb/Cover';
import { Cut, CutsceneLayer } from '../news/Cutscenes';
import { Action, CharacterSpec, Emotion, StyleName } from '../types';

/**
 * Video từ GIỌNG THẬT (skill thu âm) hoặc giọng đọc (skill tin tức) — hình vẽ bằng code:
 *  - character: nhân vật nhép miệng theo âm lượng giọng, bối cảnh đổi theo ý
 *  - text: thẻ chữ lớn (tiêu đề + ý chính hiện dần) + sticker
 *  - mix: nhân vật nhỏ phía dưới + thẻ thông tin phía trên (tin tức: người dẫn = nam chính cạnh thẻ)
 */
export interface VScene {
  start: number;
  end: number;
  setting: string;
  fx?: string | null;
  tod?: string | null;
  emotion: Emotion;
  action: Action;
  card: { heading: string; points: string[]; sticker?: string | null; source?: string | null } | null;
}
export interface VoiceStoryProps {
  /** bối cảnh Claude vẽ mới (Thư Viện Bối Cảnh) dùng trong video này */
  sceneLib?: Record<string, SceneSpec> | null;
  /** hạt giống biến thể theo video */
  seed?: string;
  /** màn hình lớn ở bối cảnh news_studio: ảnh có giấy phép hoặc hình dán */
  screen?: ScreenContent;
  /** kho hình dùng chung: id h_<tên> → hình (Thư Viện Hình) */
  library?: Record<string, LibItem> | null;
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
  style: StyleName;
  motionStep: number;
  audio: string;
  font: string;
  rtl?: boolean;
  visual: 'character' | 'text' | 'mix';
  palette: { wall: string; floor: string; accent: string };
  locale?: string;
  host: CharacterSpec | null;
  brandText: string;
  mouth: number[];
  scenes: VScene[];
  groups: Group[];
  subY: number;
  subSize: number;
  emphasis: Emphasis[];
  hook: { text: string; start: number; end: number; y: number; size: number } | null;
  safeZone: { top: number; bottom: number; left: number; right: number };
  cover: CoverSpec | null;
  hookFrames: number;
  /** đoạn hoạt hình minh họa chen sau câu nổi bật */
  cutscenes?: Cut[];
  cutLabel?: string;
  dateStamp?: string | null;
  sources?: { start: number; title: string; names: string[] } | null;
  /** nhãn "Nguồn:" theo ngôn ngữ video */
  sourceLabel?: string;
  /** gói đồ họa chuyển động (giai đoạn B) */
  beats?: Beat[];
  brand?: Brand;
  overrides?: Overrides | null;
  fontBase?: string;
}

const FAM = 'WocaVoice';
const asset = (p: string) => (/^(https?:)?\//.test(p) ? p : staticFile(p));
const FEET_Y = 1700;

const useFont = (file: string) => {
  const [h] = useState(() => delayRender('voice-font'));
  useEffect(() => {
    new FontFace(FAM, `url(${asset(file)})`, { weight: '100 900' })
      .load()
      .then((f) => document.fonts.add(f))
      .catch(() => undefined)
      .finally(() => continueRender(h));
  }, [file]); // eslint-disable-line react-hooks/exhaustive-deps
};

/** Thẻ thông tin: tiêu đề + tối đa 3 ý hiện dần theo thời lượng cảnh, sticker ở góc. */
const InfoCard: React.FC<{ sc: VScene; frame: number; x: number; y: number; w: number; scale: number; rtl?: boolean; fps: number; noSticker?: boolean; sourceLabel?: string }> = ({ sc, frame, x, y, w, scale, rtl, fps, noSticker, sourceLabel = 'Nguồn' }) => {
  const st = React.useContext(StyleContext);
  const c = noSticker ? { ...sc.card!, sticker: null } : sc.card!;
  const age = frame - sc.start;
  const dur = Math.max(1, sc.end - sc.start);
  const inT = EZ.back(clamp(age / 8));
  const out = clamp((sc.end - frame) / 6);
  const pts = c.points.slice(0, 3);
  const hs = 74 * scale;
  const ps = 50 * scale;
  const radius = st.subtitle.radius ? 40 : st.name === 'cutout' ? 6 : 24;
  return (
    <div
      dir={rtl ? 'rtl' : 'ltr'}
      style={{
        position: 'absolute', left: x, top: y, width: w, transform: `scale(${0.85 + 0.15 * inT}) rotate(${st.name === 'cutout' ? -1.2 : 0}deg)`,
        transformOrigin: 'center top', opacity: Math.min(clamp(age / 4), out), background: '#FFFFFF', borderRadius: radius,
        padding: `${36 * scale}px ${40 * scale}px ${30 * scale}px`, fontFamily: `'${FAM}', 'Be Vietnam Pro', sans-serif`, color: st.ink,
        border: st.outline ? `${st.outline.width + 2}px solid ${st.outline.color}` : st.name === 'kawaii' ? `6px solid ${st.subtitle.border}` : 'none',
        boxShadow: st.shadow ? `${st.shadow.dx * 2}px ${st.shadow.dy * 2}px 0 ${st.shadow.color}` : '0 18px 40px rgba(0,0,0,0.18)',
      }}
    >
      <div style={{ fontWeight: 900, fontSize: hs, lineHeight: 1.12, color: st.subtitle.active, paddingRight: rtl ? 0 : c.sticker ? 150 * scale : 0, paddingLeft: rtl && c.sticker ? 150 * scale : 0 }}>
        {c.heading}
      </div>
      {pts.map((p, i) => {
        const at = (dur * (i + 1)) / (pts.length + 1.3);
        const a = clamp((age - at + 6) / 8);
        return (
          <div key={i} style={{ display: 'flex', gap: 18 * scale, alignItems: 'flex-start', marginTop: 18 * scale, opacity: a, transform: `translateX(${(1 - EZ.o3(a)) * (rtl ? 40 : -40)}px)` }}>
            <span style={{ flex: 'none', width: ps * 0.9, height: ps * 0.9, marginTop: ps * 0.14, borderRadius: 99, background: st.subtitle.active, color: '#fff', fontSize: ps * 0.6, fontWeight: 900, display: 'grid', placeItems: 'center' }}>
              {i + 1}
            </span>
            <span style={{ fontWeight: 700, fontSize: ps, lineHeight: 1.25 }}>{p}</span>
          </div>
        );
      })}
      {c.source && <div style={{ marginTop: 18 * scale, fontSize: 30 * scale, fontWeight: 600, opacity: 0.6 }}>{sourceLabel}: {c.source}</div>}
      {c.sticker && (
        <svg width={190 * scale} height={190 * scale} viewBox="0 0 200 200" style={{ position: 'absolute', top: -40 * scale, [rtl ? 'left' : 'right']: -24 * scale, transform: `rotate(${8 * Math.sin((age / fps) * 2)}deg) scale(${EZ.back(clamp((age - 4) / 8))})` } as React.CSSProperties}>
          <Sticker name={c.sticker} k={'card' + sc.start} />
        </svg>
      )}
    </div>
  );
};

export const VoiceStory: React.FC<VoiceStoryProps> = (raw) => {
  const frame = useCurrentFrame();
  const p = applyOverrides(raw);
  useEditFonts(raw.overrides, raw.fontBase);
  useMotionFonts(raw.fontBase, (raw.beats ?? []).length > 0);
  const beats = (p.beats ?? []) as Beat[];
  const br = raw.brand ?? BRAND;
  const beatNow = beats.find((b) => !b.hidden && frame >= b.start && frame < b.end);
  const onFull = beatNow?.mode === 'full';
  const hk = p.hook as (VoiceStoryProps['hook'] & { font?: string; weight?: number; color?: string; bg?: string }) | null;
  useFont(p.font);
  useCoverFont(p.cover?.titleFont);
  const st = STYLES[p.style] ?? STYLES.cutout;
  const fs = stepFrame(frame, p.motionStep || 1);
  const { width, height } = p;
  const sc = p.scenes.find((s) => frame >= s.start && frame < s.end) ?? p.scenes[p.scenes.length - 1];
  const idx = sc ? p.scenes.indexOf(sc) : 0;
  const age = sc ? frame - sc.start : 0;
  const showChar = p.visual !== 'text' && !!p.host;
  // thẻ thông tin nhường chỗ cho đồ họa đang chạy (bảng nhỏ đặt đúng vùng thẻ)
  const showCard = p.visual !== 'character' && !!sc?.card && !(p.sources && frame >= p.sources.start) && !beatNow;
  const mix = p.visual === 'mix';
  // máy quay: mỗi cảnh phóng/trượt nhẹ khác nhau
  const zoom = (idx % 2 ? 1.06 : 1.0) + 0.03 * EZ.io(clamp(age / Math.max(1, (sc?.end ?? 1) - (sc?.start ?? 0))));
  // máy quay luôn căn giữa người dẫn → đặt người dẫn giữa bối cảnh để nền phủ kín hai bên (trước đây lệch trái để lộ khoảng trống)
  const hostX = width * 0.5;
  const hostScale = mix ? 0.82 : 1.0;
  const talking = (p.mouth[frame] ?? 0) > 0.05;
  const textBg = `radial-gradient(120% 80% at 50% 30%, ${st.color(p.palette.accent)} 0%, ${shade(st.color(p.palette.accent), -0.35)} 100%)`;
  const textMode = p.visual === 'text';
  return (
    <StyleContext.Provider value={st}>
    <SceneLibContext.Provider value={p.sceneLib ?? {}}>
    <LibraryContext.Provider value={p.library ?? {}}>
      <AbsoluteFill style={{ background: showChar ? st.color(p.palette.wall) : textBg }}>
        <Audio src={asset(p.audio)} />
        <BoilContext.Provider value={st.boil ? Math.floor(frame / CUTOUT.boilEvery) : 0}>
          {showChar && sc && (
            <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: 'absolute', inset: 0 }}>
              <g transform={`translate(${width / 2},${height * 0.62}) scale(${zoom}) translate(${-hostX},${-height * 0.62})`}>
                <Background setting={sc.setting} pal={p.palette} locale={p.locale} screen={p.screen} seed={p.seed} tod={sc.tod} />
                <g transform={`translate(${hostX},${FEET_Y}) scale(${hostScale})`}>
                  <Character
                    spec={p.host!}
                    frame={fs}
                    fps={p.fps}
                    mouth={p.mouth[fs] ?? 0}
                    emotion={sc.emotion}
                    action={talking ? sc.action : 'idle'}
                    facing={mix ? 1 : 1}
                    talking={talking}
                    lineAge={age}
                    brandText={p.brandText}
                    font={FAM}
                  />
                </g>
              </g>
            </svg>
          )}
          {sc?.fx && (
            <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: 'absolute', inset: 0 }}>
              <Weather fx={sc.fx} frame={frame} W={width} H={height} seed={p.seed} />
            </svg>
          )}
          {!showChar && (
            <svg width={width} height={height} style={{ position: 'absolute', inset: 0, opacity: 0.18 }}>
              {Array.from({ length: 9 }, (_, i) => (
                <circle key={i} cx={(i * 397) % width} cy={((i * 613) % height) + Math.sin(frame / 40 + i) * 20} r={60 + (i % 3) * 50} fill="#FFFFFF" />
              ))}
            </svg>
          )}
          {showCard && sc && (
            <InfoCard
              sc={sc}
              frame={frame}
              fps={p.fps}
              rtl={p.rtl}
              x={width * Math.max(p.safeZone.left, p.safeZone.right)} // thẻ thông tin chính CĂN GIỮA (lề hai bên bằng nhau, theo lề an toàn lớn hơn)
              y={height * (mix ? 0.085 : 0.12)}
              w={width * (1 - 2 * Math.max(p.safeZone.left, p.safeZone.right))}
              scale={mix ? 1.0 : 1.15}
              noSticker={textMode}
              sourceLabel={p.sourceLabel}
            />
          )}
          {textMode && sc?.card?.sticker && (
            // chế độ chữ + hình minh họa: hình TO giữa màn hình (vẽ bằng code), nhún nhẹ
            <svg width={width} height={height} style={{ position: 'absolute', inset: 0 }}>
              <ellipse cx={width * 0.47} cy={height * 0.66} rx={190} ry={30} fill="#000" opacity={0.15} />
              <g transform={`translate(${width * 0.47},${height * 0.56 + Math.sin(frame / 14) * 10}) scale(${(EZ.back(clamp((age - 6) / 10)) * 400) / 200}) rotate(${4 * Math.sin(frame / 20)}) translate(-100,-100)`}>
                <Sticker name={sc.card.sticker} k={'big' + idx} />
              </g>
            </svg>
          )}
          {!showCard && sc?.card?.sticker && (
            <svg width={width} height={height} style={{ position: 'absolute', inset: 0 }}>
              <g transform={`translate(${width * 0.74},${height * 0.2}) scale(${(EZ.back(clamp(age / 8)) * 240) / 200}) rotate(${6 * Math.sin(frame / 12)}) translate(-100,-100)`}>
                <Sticker name={sc.card.sticker} k={'cs' + idx} />
              </g>
            </svg>
          )}
          <PaperOverlay kind={st.overlay} />
        </BoilContext.Provider>
        {p.dateStamp && (
          <div style={{ position: 'absolute', left: width * p.safeZone.left, top: height * 0.035, background: 'rgba(0,0,0,0.65)', color: '#fff', borderRadius: 99, padding: '8px 22px', fontFamily: `'${FAM}'`, fontWeight: 700, fontSize: 30 }}>
            {p.dateStamp}
          </div>
        )}
        <MotionLayer beats={beats} frame={frame} fps={p.fps} W={width} H={height} br={br} asset={asset} only="panel" />
        {hk && frame >= hk.start && frame < hk.end && (
          <div
            dir={p.rtl ? 'rtl' : 'ltr'}
            style={{
              position: 'absolute', left: ((hk as { x?: number }).x ?? width / 2) - width * 0.43, width: width * 0.86, top: hk.y, textAlign: 'center', fontFamily: hk.font ? `'WF ${hk.font}', '${FAM}'` : `'${FAM}'`, fontWeight: hk.weight ?? 900,
              fontSize: hk.size, lineHeight: 1.42, opacity: clamp((hk.end - frame) / 6),
              transform: `translateY(-50%) scale(${0.85 + 0.15 * EZ.back(clamp((frame - hk.start) / 6))}) rotate(-1.5deg)`,
            }}
          >
            <span style={{ background: hk.bg === 'none' ? 'transparent' : hk.bg ?? st.hook.bg, color: hk.color ?? st.hook.text, WebkitTextStroke: hk.bg === 'none' ? `${Math.round(hk.size * 0.1)}px #111` : undefined, paintOrder: 'stroke fill', padding: `${hk.size * 0.12}px ${hk.size * 0.3}px`, borderRadius: st.subtitle.radius ? hk.size * 0.35 : 4, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone' }}>
              {hk.text}
            </span>
          </div>
        )}
        {p.sources && frame >= p.sources.start && (
          <div style={{ position: 'absolute', left: width * Math.max(p.safeZone.left, p.safeZone.right), right: width * Math.max(p.safeZone.left, p.safeZone.right), top: height * 0.1, background: 'rgba(255,255,255,0.96)', borderRadius: 24, padding: '30px 36px', fontFamily: `'${FAM}'`, color: st.ink, opacity: clamp((frame - p.sources.start) / 8), boxShadow: '0 18px 40px rgba(0,0,0,0.2)' }}>
            <div style={{ fontWeight: 900, fontSize: 48, color: st.subtitle.active }}>{p.sources.title}</div>
            {p.sources.names.map((n, i) => (
              <div key={i} style={{ fontWeight: 700, fontSize: 38, marginTop: 10 }}>
                • {n}
              </div>
            ))}
          </div>
        )}
        <MotionLayer beats={beats} frame={frame} fps={p.fps} W={width} H={height} br={br} asset={asset} only="full" />
        <EmphasisLayer items={p.emphasis as unknown as Emphasis[]} frame={frame} font={FAM} rtl={p.rtl} />
        {!p.subsHidden && (
          <WordSubs
            groups={p.groups}
            frame={frame}
            y={onFull ? height * 0.8 : p.subY}
            size={onFull ? p.subSize * 0.85 : p.subSize}
            font={FAM}
            width={width}
            safe={{ left: p.safeZone.left, right: p.safeZone.right }}
            rtl={p.rtl}
            x={onFull ? undefined : (p.subStyle as { x?: number }).x}
            look={onFull ? { ...p.subStyle, color: br.ink, active: br.hi, plain: true } : p.subStyle}
          />
        )}
        <CutsceneLayer cuts={p.cutscenes} frame={frame} W={width} H={height} label={p.cutLabel} />
        {p.cover && <HookCover c={p.cover} frame={frame} end={p.hookFrames} fps={p.fps} width={width} height={height} />}
      </AbsoluteFill>
    </LibraryContext.Provider>
    </SceneLibContext.Provider>
    </StyleContext.Provider>
  );
};

import React, { useEffect, useState } from 'react';
import { SceneLibContext, SceneSpec } from '../components/SceneDraw';
import { AbsoluteFill, Img, continueRender, delayRender, staticFile } from 'remotion';
import { Character } from '../components/Character';
import { BoilContext } from '../components/Piece';
import { Background } from '../components/Background';
import { Illustration, ArtShape } from '../kids/icons';
import { Sidekick } from '../kids/Sidekick';
import { LibItem, LibraryContext, Sticker } from '../real/Stickers';
import { STYLES, StyleContext } from '../styles';
import { useImgReady } from '../components/useImgReady';
import { Action, CharacterSpec, Emotion, StyleName } from '../types';
import { NewsCardCover, NewsCoverSpec } from './NewsCardCover';

/**
 * Ảnh thumbnail / hook dùng chung cho MỌI skill:
 * nhân vật cận cảnh tràn khung + tiêu đề 1–3 chữ rất to (chữ trắng viền đen, chữ cuối tô vàng).
 * 16:9 (1280x720) cho YouTube, 9:16 (1080x1920) làm ảnh bìa Shorts/Reels/TikTok và cảnh mở đầu video.
 */
export interface CoverSpec {
  /** bối cảnh Claude vẽ mới (Thư Viện Bối Cảnh) dùng trong video này */
  sceneLib?: Record<string, SceneSpec> | null;
  /** kho hình dùng chung (Thư Viện Hình) cho hình dán h_<tên> */
  library?: Record<string, LibItem> | null;
  title: string;
  /** kids: tươi sáng cho trẻ (hình minh họa to đè lên nhân vật) · comic: rực rỡ kiểu truyện tranh cho video hài · dark: điện ảnh (chỉ khi thật cần) */
  tone: 'kids' | 'comic' | 'dark';
  style: StyleName;
  /** null khi ảnh bìa dùng ẢNH THẬT (video quay thật) — không vẽ nhân vật */
  lead: CharacterSpec | null;
  emotion: Emotion;
  /** ảnh thật (file trong public) + khung mặt chuẩn hóa: ảnh tràn khung, căn theo mặt, tiêu đề tránh mặt */
  photo?: string | null;
  photoFace?: { x: number; y: number; w: number; h: number } | null;
  /** sticker vẽ bằng code (studio/src/real/Stickers) thay cho hình minh họa trẻ em */
  stickers?: string[] | null;
  action?: Action;
  second?: { spec: CharacterSpec; emotion: Emotion; action?: Action } | null;
  icons?: Array<{ icon?: string | null; art?: ArtShape[] | null }> | null;
  sidekick?: boolean;
  /** bạn nhỏ học cùng (video từ vựng) — vẽ thay mèo Mochi */
  buddy?: CharacterSpec | null;
  glow?: string; // màu quầng sáng sau nhân vật
  bg?: [string, string];
  titleFont: string; // file font trong public
  rtl?: boolean;
  brandText: string;
  /** bối cảnh theo chủ đề vẽ phía sau (vd night_sky, city — xem components/Themes.tsx), phủ màu để chữ nổi */
  scene?: string | null;
  /** ảnh minh họa THẬT có giấy phép (file trong public) + dòng ghi nguồn — đặt như tấm ảnh dán nghiêng */
  photoCard?: { image: string; credit?: string | null } | null;
  /** ảnh THẬT có giấy phép làm NỀN toàn khung (tin tức có ảnh đã chọn): nhân vật nhỏ lại, đứng góc dưới, dòng nguồn trên ảnh */
  photoBg?: { image: string; credit?: string | null } | null;
  /** huy hiệu số tập (bộ nhiều tập), vd "#2" */
  badge?: string | null;
  /** tin tức: ảnh bìa/hook kiểu THẺ TIN (ảnh của tin + thẻ trắng tiêu đề 2 màu) — xem NewsCardCover.tsx */
  news?: NewsCoverSpec | null;
}

/** Huy hiệu số tập: tròn, viền đậm, chữ to — nằm ở chỗ trống, không che chữ thương hiệu trên áo. */
const Badge: React.FC<{ text: string; x: number; y: number; r: number; kids: boolean }> = ({ text, x, y, r, kids }) => (
  <div
    style={{
      position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: '50%', display: 'grid', placeItems: 'center',
      background: kids ? '#FF5E7A' : '#FFD23F', border: `${Math.round(r * 0.09)}px solid #FFFFFF`, boxShadow: `0 ${r * 0.08}px 0 rgba(0,0,0,0.3)`,
      transform: 'rotate(-10deg)', fontFamily: `'WocaThumb', 'Be Vietnam Pro', sans-serif`, fontWeight: 900, fontSize: r * (text.length > 3 ? 0.72 : 0.9),
      color: kids ? '#FFFFFF' : '#1a1030', WebkitTextStroke: kids ? `${Math.round(r * 0.05)}px #2B3A55` : 'none', paintOrder: 'stroke fill', lineHeight: 1,
    }}
  >
    {text}
  </div>
);
export interface ThumbProps {
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  cover: CoverSpec;
}

const FAM = 'WocaThumb';
const asset = (p: string) => (/^(https?:)?\//.test(p) ? p : staticFile(p));

export function useCoverFont(file: string | undefined) {
  const [h] = useState(() => delayRender('thumb-font'));
  useEffect(() => {
    if (!file) {
      continueRender(h);
      return;
    }
    new FontFace(FAM, `url(${asset(file)})`, { weight: '100 900' })
      .load()
      .then((f) => document.fonts.add(f))
      .catch(() => undefined)
      .finally(() => continueRender(h));
  }, [file]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Tâm đầu nhân vật (toạ độ cục bộ) theo style — để đặt cận cảnh đúng chỗ. */
const headInfo = (style: StyleName) => {
  const b = STYLES[style]?.body ?? STYLES.cutout.body;
  return { cy: -498 * b.bodyScale - 142 * b.headScale, r: 136 * b.headScale };
};

/** Chia tiêu đề thành tối đa 2–3 dòng cân bằng. */
const splitTitle = (t: string, maxLines: number, minPer = 9) => {
  if (t.includes('\n')) return t.split('\n').slice(0, maxLines);
  const words = t.split(/\s+/).filter(Boolean);
  if (words.length <= 1 || t.length <= 9) return [t];
  const lines: string[] = [];
  const per = Math.max(minPer, Math.ceil(t.length / maxLines));
  let cur = '';
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > per && lines.length < maxLines - 1) {
      lines.push(cur);
      cur = w;
    } else cur = cur ? cur + ' ' + w : w;
  }
  lines.push(cur);
  return lines;
};

export const CoverScene: React.FC<{ c: CoverSpec; width: number; height: number; t?: number }> = (props) =>
  props.c.news ? (
    <NewsCardCover
      c={{ ...props.c.news, style: props.c.style, sceneLib: props.c.sceneLib, library: props.c.library, titleFont: props.c.titleFont, lead: props.c.lead, brandText: props.c.brandText }}
      width={props.width}
      height={props.height}
      t={props.t}
    />
  ) : (
    <ClassicCover {...props} />
  );

const ClassicCover: React.FC<{ c: CoverSpec; width: number; height: number; t?: number }> = ({ c, width, height, t = 0 }) => {
  if (c.photo) return <PhotoCover c={c} width={width} height={height} t={t} />;
  const st = STYLES[c.style] ?? STYLES.cutout;
  const wide = width > height;
  const dark = c.tone === 'dark';
  const kids = c.tone === 'kids';
  const icons = (c.icons ?? []).slice(0, 3);
  const bg = c.bg ?? (dark ? ['#1b2236', '#07090f'] : kids ? ['#FFF3A6', '#FFB35C'] : ['#FFB547', '#E8364F']);
  const glow = c.glow ?? (dark ? '#ff9a3c' : '#FFFFFF');
  const hi = headInfo(c.style);
  const pbg = c.photoBg ?? null;
  useImgReady(!pbg && c.photoCard?.image ? asset(c.photoCard.image) : null); // ảnh dán nghiêng vẽ bằng <image> SVG
  // nhân vật cận cảnh. Trẻ em: nhân vật nhỏ hơn, hình minh họa TO đè phía trước. Có ảnh thật làm nền → nhỏ lại, đứng góc dưới phải
  const headH = (wide ? height * (kids ? 0.42 : 0.5) : height * (kids ? 0.24 : 0.36)) * (pbg ? (wide ? 0.62 : 0.5) : 1);
  const sc = headH / (2 * hi.r);
  const hx = pbg ? width * (wide ? 0.85 : 0.74) : wide ? width * (kids ? 0.8 : 0.77) : width * (c.second ? 0.36 : kids ? 0.68 : 0.5);
  const hy = pbg ? height * (wide ? 0.62 : 0.76) : wide ? height * (kids ? 0.42 : 0.5) : height * (kids ? 0.5 : 0.6);
  const breathe = 1 + 0.015 * Math.sin(t * 2);
  // tiêu đề
  const areaW = wide ? width * (kids ? 0.6 : 0.5) : width * 0.86;
  const maxH = wide ? height * 0.66 : height * 0.36;
  // thử 1, 2, 3 dòng (chia cân bằng theo từ) và chọn cách cho chữ TO nhất
  const sizeFor = (ls: string[]) =>
    Math.min(wide ? 190 : 220, (areaW / (Math.max(...ls.map((l) => l.length), 1) * 0.74)) * (c.rtl ? 1.2 : 1), maxH / (ls.length * 1.05));
  const words = c.title.trim().split(/\s+/).filter(Boolean);
  const candidates: string[][] = c.title.includes('\n') ? [c.title.trim().split('\n')] : [];
  for (let k = 1; k <= Math.min(3, words.length); k++) {
    let best: string[] | null = null;
    // chia k dòng: thử mọi cách cắt (từ ít nên vét cạn được)
    const cut = (start: number, left: number, acc: string[]) => {
      if (left === 1) {
        const ls = [...acc, words.slice(start).join(' ')];
        if (!best || sizeFor(ls) > sizeFor(best)) best = ls;
        return;
      }
      for (let i = start + 1; i <= words.length - left + 1; i++) cut(i, left - 1, [...acc, words.slice(start, i).join(' ')]);
    };
    cut(0, k, []);
    if (best) candidates.push(best);
  }
  const lines = candidates.length ? candidates.reduce((a, b) => (sizeFor(b) > sizeFor(a) ? b : a)) : splitTitle(c.title.trim(), 3);
  const fs = sizeFor(lines);
  const titleTop = wide ? height * 0.08 : height * 0.075;
  const yellow = '#FFD23F';
  return (
    <StyleContext.Provider value={st}>
    <SceneLibContext.Provider value={c.sceneLib ?? {}}>
    <LibraryContext.Provider value={c.library ?? {}}>
      <AbsoluteFill style={{ background: `radial-gradient(120% 90% at ${(hx / width) * 100}% ${(hy / height) * 100}%, ${bg[0]} 0%, ${bg[1]} 75%)`, overflow: 'hidden' }}>
        {pbg && (
          // ảnh nền thật: dùng <Img> của Remotion (chờ ảnh tải xong mới chụp/render) — <image> trong SVG không được chờ → ảnh nhòe/thiếu
          <Img
            src={asset(pbg.image)}
            style={{
              position: 'absolute', left: -width * 0.03 * (1 + 0.3 * Math.sin(t)), top: -height * 0.03, width: width * 1.06, height: height * 1.06,
              objectFit: 'cover', filter: 'saturate(1.12) contrast(1.05)',
            }}
          />
        )}
        <BoilContext.Provider value={0}>
          <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: 'absolute', inset: 0 }}>
            <defs>
              <radialGradient id="cv-glow">
                <stop offset="0%" stopColor={glow} stopOpacity={dark ? 0.55 : 0.75} />
                <stop offset="100%" stopColor={glow} stopOpacity={0} />
              </radialGradient>
              <linearGradient id="cv-pbg" x1="0" y1="0" x2={wide ? 1 : 0} y2={wide ? 0 : 1}>
                <stop offset="0%" stopColor="#0b0f1a" stopOpacity={0.82} />
                <stop offset={wide ? '45%' : '34%'} stopColor="#0b0f1a" stopOpacity={0.25} />
                <stop offset="70%" stopColor="#0b0f1a" stopOpacity={0} />
                <stop offset="100%" stopColor="#0b0f1a" stopOpacity={0.45} />
              </linearGradient>
              <radialGradient id="cv-vig" cx="50%" cy="50%" r="75%">
                <stop offset="55%" stopColor="#000" stopOpacity={0} />
                <stop offset="100%" stopColor="#000" stopOpacity={dark ? 0.75 : 0.18} />
              </radialGradient>
            </defs>
            {pbg && (
              <g>
                <rect width={width} height={height} fill="url(#cv-pbg)" />
              </g>
            )}
            {c.scene && !pbg && (
              <g>
                <g transform={wide ? `scale(${width / 1080}) translate(0,${-260})` : `scale(${width / 1080})`}>
                  <Background setting={c.scene} pal={{ wall: '#EFE6D2', floor: '#D9694A', accent: '#2E8B8B' }} />
                </g>
                <rect width={width} height={height} fill={dark ? '#05070d' : '#141826'} opacity={dark ? 0.55 : 0.28} />
              </g>
            )}
            {c.tone === 'comic' && !c.scene && !pbg &&
              Array.from({ length: 36 }, (_, i) => {
                // vệt tốc độ kiểu truyện tranh tỏa ra sau lưng nhân vật
                const a = (i / 36) * Math.PI * 2;
                const L = Math.max(width, height);
                const r0 = headH * 0.9;
                return (
                  <path key={i} d={`M${hx + Math.cos(a) * r0},${hy + Math.sin(a) * r0} L${hx + Math.cos(a - 0.025) * L},${hy + Math.sin(a - 0.025) * L} L${hx + Math.cos(a + 0.025) * L},${hy + Math.sin(a + 0.025) * L} Z`} fill="#FFFFFF" opacity={i % 2 ? 0.22 : 0.12} />
                );
              })}
            {kids &&
              Array.from({ length: 14 }, (_, i) => {
                const a = (i / 14) * Math.PI * 2 + t * 0.15;
                const L = Math.max(width, height) * 1.2;
                return (
                  <path key={i} d={`M${hx},${hy} L${hx + Math.cos(a) * L},${hy + Math.sin(a) * L} L${hx + Math.cos(a + 0.12) * L},${hy + Math.sin(a + 0.12) * L} Z`} fill="#FFFFFF" opacity={0.16} />
                );
              })}
            {!pbg && <ellipse cx={hx} cy={hy - headH * 0.05} rx={headH * 0.95} ry={headH * 0.95} fill="url(#cv-glow)" />}
            {wide && c.photoCard && !pbg && (() => {
              const pw = wide ? width * 0.3 : width * 0.46;
              const ph = wide ? height * 0.54 : height * 0.26;
              const px = wide ? width * 0.58 : width * 0.27;
              const py = wide ? height * 0.6 : height * 0.79;
              const pad = pw * 0.05;
              return (
                <g transform={`translate(${px},${py}) rotate(${wide ? -5 : -6})`}>
                  <rect x={-pw / 2 + 10} y={-ph / 2 + 14} width={pw} height={ph} fill="#000" opacity={0.25} rx={8} />
                  <rect x={-pw / 2} y={-ph / 2} width={pw} height={ph} fill="#FFFFFF" rx={8} />
                  <clipPath id="cv-ph">
                    <rect x={-pw / 2 + pad} y={-ph / 2 + pad} width={pw - pad * 2} height={ph - pad * 2 - ph * 0.08} rx={4} />
                  </clipPath>
                  <image href={asset(c.photoCard.image)} x={-pw / 2 + pad} y={-ph / 2 + pad} width={pw - pad * 2} height={ph - pad * 2 - ph * 0.08} preserveAspectRatio="xMidYMid slice" clipPath="url(#cv-ph)" />
                  {c.photoCard.credit && (
                    <text x={-pw / 2 + pad} y={ph / 2 - pad * 0.9} fontSize={Math.max(11, ph * 0.045)} fontFamily="'Be Vietnam Pro', sans-serif" fontWeight={600} fill="#555">
                      {c.photoCard.credit.slice(0, 52)}
                    </text>
                  )}
                </g>
              );
            })()}
            {c.second && (
              <g transform={`translate(${wide ? width * 0.5 : width * 0.74},${(wide ? hy : hy + height * 0.05) - hi.cy * sc * 0.82}) scale(${sc * 0.82 * breathe})`}>
                <Character spec={c.second.spec} frame={Math.round(t * 24)} fps={24} mouth={0} emotion={c.second.emotion} action={c.second.action ?? 'idle'} facing={-1} talking={false} lineAge={-1} brandText={c.brandText} font={FAM} />
              </g>
            )}
            {c.lead && <g transform={`translate(${hx},${hy - hi.cy * sc}) scale(${sc * breathe})`}>
              <Character spec={c.lead} frame={Math.round(t * 24)} fps={24} mouth={c.emotion === 'shocked' ? 0.6 : 0} emotion={c.emotion} action={c.action ?? 'idle'} facing={wide ? -1 : 1} talking={c.emotion === 'shocked'} lineAge={-1} brandText={c.brandText} font={FAM} />
            </g>}
            {icons.map((ic, i) => {
              // hình minh họa TO, đè lên phía trước nhân vật (to hơn nhân vật)
              const n = icons.length;
              const size = wide ? height * (n === 1 ? 0.78 : n === 2 ? 0.62 : 0.52) : width * (n === 1 ? 0.78 : n === 2 ? 0.6 : 0.5);
              // xếp lệch sang trái để không che chữ thương hiệu trên áo nam chính
              const x = wide ? width * (n === 1 ? 0.5 : 0.24 + i * (0.36 / Math.max(1, n - 1))) : width * (n === 1 ? 0.34 : 0.2 + i * (0.36 / Math.max(1, n - 1)));
              const y = wide ? height * (0.7 + (i % 2) * 0.06) : height * (0.82 - (i % 2) * 0.05);
              const rot = [-8, 6, -3][i] ?? 0;
              const bob = Math.sin(t * 2.4 + i) * 6;
              return (
                <g key={i} transform={`translate(${x},${y + bob}) rotate(${rot}) scale(${size / 200}) translate(-100,-100)`}>
                  <ellipse cx={100} cy={190} rx={80} ry={14} fill="#000" opacity={0.12} />
                  <Illustration icon={ic.icon} art={ic.art} k={'cover-icon' + i} />
                </g>
              );
            })}
            {!wide && c.photoCard && !pbg && (() => {
              const pw = wide ? width * 0.3 : width * 0.3;
              const ph = wide ? height * 0.54 : height * 0.16;
              const px = wide ? width * 0.58 : width * 0.17;
              const py = wide ? height * 0.6 : height * 0.75;
              const pad = pw * 0.05;
              return (
                <g transform={`translate(${px},${py}) rotate(${wide ? -5 : -6})`}>
                  <rect x={-pw / 2 + 10} y={-ph / 2 + 14} width={pw} height={ph} fill="#000" opacity={0.25} rx={8} />
                  <rect x={-pw / 2} y={-ph / 2} width={pw} height={ph} fill="#FFFFFF" rx={8} />
                  <clipPath id="cv-ph2">
                    <rect x={-pw / 2 + pad} y={-ph / 2 + pad} width={pw - pad * 2} height={ph - pad * 2 - ph * 0.08} rx={4} />
                  </clipPath>
                  <image href={asset(c.photoCard.image)} x={-pw / 2 + pad} y={-ph / 2 + pad} width={pw - pad * 2} height={ph - pad * 2 - ph * 0.08} preserveAspectRatio="xMidYMid slice" clipPath="url(#cv-ph2)" />
                  {c.photoCard.credit && (
                    <text x={-pw / 2 + pad} y={ph / 2 - pad * 0.9} fontSize={Math.max(11, ph * 0.045)} fontFamily="'Be Vietnam Pro', sans-serif" fontWeight={600} fill="#555">
                      {c.photoCard.credit.slice(0, 52)}
                    </text>
                  )}
                </g>
              );
            })()}
            {!c.photo &&
              (c.stickers ?? []).slice(0, 2).map((n, i) => {
                const size = wide ? height * (i ? 0.3 : 0.36) : width * (i ? 0.26 : 0.3);
                const x = wide ? width * (i ? 0.1 : 0.6) : width * (i ? 0.87 : 0.85);
                const y = wide ? height * (i ? 0.82 : 0.2) : height * (i ? 0.84 : 0.6);
                const bob = Math.sin(t * 2.6 + i * 2) * size * 0.04;
                return (
                  <g key={'st' + i} transform={`translate(${x},${y + bob}) rotate(${i ? 10 : -12}) scale(${size / 200}) translate(-100,-100)`}>
                    <Sticker name={n} k={'cvs' + i} />
                  </g>
                );
              })}
            {c.sidekick && c.buddy && (() => {
              // bạn nhỏ học cùng: đầu ló ở góc dưới phải, nhỏ hơn thầy, nhìn về phía thầy
              const s = sc * 0.7;
              const bx = wide ? width * 0.985 : width * 0.9;
              const by = (wide ? height * 0.9 : height * 0.92) + 472 * s; // ló ở góc, không che chữ trên áo thầy
              return (
                <g transform={`translate(${bx},${by}) scale(${s})`}>
                  <Character spec={c.buddy} frame={Math.round(t * 24)} fps={24} mouth={0.4} emotion="happy" action="cheer" facing={-1} talking={false} lineAge={-1} brandText="" font={FAM} />
                </g>
              );
            })()}
            {c.sidekick && !c.buddy && (
              <g transform={wide ? `translate(${width * 0.93},${height * 1.02}) scale(0.62)` : `translate(${width * 0.86},${height * 0.98}) scale(0.85)`}>
                <Sidekick t={t} bpm={100} cheer mouthing={false} look={1} />
              </g>
            )}
            <rect width={width} height={height} fill="url(#cv-vig)" />
            {pbg?.credit && (
              <text x={width * 0.03} y={height - (wide ? height * 0.035 : height * 0.02)} fontSize={wide ? 16 : 24} fontFamily="'Be Vietnam Pro', sans-serif" fontWeight={600} fill="#FFFFFF" opacity={0.85} style={{ paintOrder: 'stroke' }} stroke="#000" strokeOpacity={0.5} strokeWidth={3}>
                {(/^(Ảnh|Photo):/i.test(pbg.credit) ? '' : 'Ảnh: ') + pbg.credit.slice(0, 70)}
              </text>
            )}
          </svg>
        </BoilContext.Provider>
        <div
          dir={c.rtl ? 'rtl' : 'ltr'}
          style={{
            position: 'absolute',
            left: wide ? width * 0.045 : (width - areaW) / 2,
            top: titleTop,
            width: areaW,
            textAlign: wide ? (c.rtl ? 'right' : 'left') : 'center',
            fontFamily: `'${FAM}', 'Be Vietnam Pro', sans-serif`,
            fontWeight: 900,
            fontSize: fs,
            lineHeight: 1.02,
            letterSpacing: c.rtl ? 0 : -0.5,
            color: '#FFFFFF',
            WebkitTextStroke: `${Math.round(fs * 0.11)}px ${dark ? '#000000' : kids ? '#2B3A55' : '#1a1030'}`,
            paintOrder: 'stroke fill',
            textShadow: `0 ${Math.round(fs * 0.06)}px 0 rgba(0,0,0,0.45)`,
            transform: 'rotate(-2deg)',
            transformOrigin: 'left top',
          }}
        >
          {lines.map((l, i) => {
            const words = l.split(' ');
            return (
              <div key={i}>
                {words.map((w, j) => (
                  <span key={j} style={{ color: i === lines.length - 1 && j === words.length - 1 ? (kids ? '#FF5E7A' : yellow) : '#FFFFFF' }}>
                    {w}
                    {j < words.length - 1 ? ' ' : ''}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
        {c.badge && (
          <Badge
            text={c.badge}
            kids={kids}
            x={wide ? width * 0.92 : width * (c.lead && hx > width * 0.5 ? 0.2 : 0.8)}
            y={wide ? height * 0.14 : height * 0.5}
            r={wide ? height * 0.11 : width * 0.13}
          />
        )}
      </AbsoluteFill>
    </LibraryContext.Provider>
    </SceneLibContext.Provider>
    </StyleContext.Provider>
  );
};

/** Tiêu đề to chữ trắng viền đậm, chữ cuối tô màu (ảnh bìa ảnh thật). */
const TitleBlock: React.FC<{ c: CoverSpec; lines: string[]; fs: number; left: number; top: number; w: number; align: 'left' | 'right' | 'center'; accent: string; stroke: string }> = ({ c, lines, fs, left, top, w, align, accent, stroke }) => (
  <div
    dir={c.rtl ? 'rtl' : 'ltr'}
    style={{
      position: 'absolute', left, top, width: w, textAlign: align, fontFamily: `'${FAM}', 'Be Vietnam Pro', sans-serif`, fontWeight: 900,
      fontSize: fs, lineHeight: 1.02, letterSpacing: c.rtl ? 0 : -0.5, color: '#FFFFFF', WebkitTextStroke: `${Math.round(fs * 0.11)}px ${stroke}`,
      paintOrder: 'stroke fill', textShadow: `0 ${Math.round(fs * 0.06)}px 0 rgba(0,0,0,0.45)`, transform: 'rotate(-2deg)', transformOrigin: 'left top',
    }}
  >
    {lines.map((l, i) => {
      const ws = l.split(' ');
      return (
        <div key={i}>
          {ws.map((x, j) => (
            <span key={j} style={{ color: i === lines.length - 1 && j === ws.length - 1 ? accent : '#FFFFFF' }}>
              {x}
              {j < ws.length - 1 ? ' ' : ''}
            </span>
          ))}
        </div>
      );
    })}
  </div>
);

/** Chọn cách chia 1–3 dòng cho chữ TO nhất trong vùng (areaW x maxH). */
const fitTitle = (title: string, areaW: number, maxH: number, cap: number, rtl?: boolean) => {
  const sizeFor = (ls: string[]) => Math.min(cap, (areaW / (Math.max(...ls.map((l) => l.length), 1) * 0.74)) * (rtl ? 1.2 : 1), maxH / (ls.length * 1.05));
  const words = title.trim().split(/\s+/).filter(Boolean);
  let best: string[] = [title.trim()];
  for (let k = 2; k <= Math.min(3, words.length); k++) {
    const cut = (start: number, left: number, acc: string[]) => {
      if (left === 1) {
        const ls = [...acc, words.slice(start).join(' ')];
        if (sizeFor(ls) > sizeFor(best)) best = ls;
        return;
      }
      for (let i = start + 1; i <= words.length - left + 1; i++) cut(i, left - 1, [...acc, words.slice(start, i).join(' ')]);
    };
    cut(0, k, []);
  }
  return { lines: best, fs: sizeFor(best) };
};

/** Ảnh bìa từ ẢNH THẬT (khung hình video): ảnh tràn khung căn theo mặt, tiêu đề ở nửa không có mặt, sticker góc. */
const PhotoCover: React.FC<{ c: CoverSpec; width: number; height: number; t: number }> = ({ c, width, height, t }) => {
  const st = STYLES[c.style] ?? STYLES.cutout;
  const wide = width > height;
  const f = c.photoFace ?? { x: 0.35, y: 0.25, w: 0.3, h: 0.2 };
  const fcx = f.x + f.w / 2;
  const fcy = f.y + f.h / 2;
  const dark = c.tone === 'dark';
  const accent = dark ? '#FF9A3C' : '#FFD23F';
  const base = dark ? '#0b0f1a' : '#2a1250';
  // dọc: tiêu đề ở nửa không có mặt; ngang: ảnh bên phải, tiêu đề bên trái
  // dọc: đặt tiêu đề vào khoảng trống lớn hơn (trên mặt hoặc dưới mặt, trên vùng 15% đáy) để KHÔNG đè mặt
  const above = f.y - 0.05;
  const below = 0.85 - (f.y + f.h) - 0.02;
  const titleTopHalf = above >= below;
  const band = Math.max(0.14, Math.min(0.3, titleTopHalf ? above : below));
  const areaW = wide ? width * 0.5 : width * 0.86;
  const maxH = wide ? height * 0.7 : height * band;
  const { lines, fs } = fitTitle(c.title, areaW, maxH, wide ? 240 : 230, c.rtl);
  const top = wide ? height * 0.12 : titleTopHalf ? height * 0.04 : height * (f.y + f.h + 0.02);
  void fcy;
  const photoW = wide ? width * 0.56 : width;
  const zoom = 1 + 0.03 * Math.sin(t);
  const stickers = (c.stickers ?? []).slice(0, 2);
  return (
    <StyleContext.Provider value={st}>
    <SceneLibContext.Provider value={c.sceneLib ?? {}}>
    <LibraryContext.Provider value={c.library ?? {}}>
      <AbsoluteFill style={{ background: base, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', right: 0, top: 0, width: photoW, height, overflow: 'hidden' }}>
          <Img
            src={asset(c.photo as string)}
            style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${fcx * 100}% ${fcy * 100}%`, transform: `scale(${zoom * 1.06})`, filter: 'saturate(1.15) contrast(1.06)' }}
          />
        </div>
        <AbsoluteFill
          style={{
            background: wide
              ? `linear-gradient(90deg, ${base} 0%, ${base}cc 42%, rgba(0,0,0,0) 62%)`
              : titleTopHalf
                ? `linear-gradient(180deg, ${base}cc 0%, rgba(0,0,0,0) 42%)`
                : `linear-gradient(0deg, ${base}ee 0%, ${base}88 40%, rgba(0,0,0,0) 58%)`,
          }}
        />
        <BoilContext.Provider value={0}>
          <svg width={width} height={height} style={{ position: 'absolute', inset: 0 }}>
            {stickers.map((n, i) => {
              const size = wide ? height * 0.3 : width * 0.3;
              const x = wide ? width * (0.47 + i * 0.4) : width * (i ? 0.2 : 0.8);
              const y = wide ? height * (0.78 - i * 0.55) : titleTopHalf ? height * (f.y + 0.02 + i * 0.03) : height * (0.17 + i * 0.02);
              return (
                <g key={i} transform={`translate(${x},${y}) rotate(${i ? -10 : 12}) scale(${size / 200}) translate(-100,-100)`}>
                  <Sticker name={n} k={'cv-st' + i} />
                </g>
              );
            })}
          </svg>
        </BoilContext.Provider>
        <TitleBlock c={c} lines={lines} fs={fs} left={wide ? width * 0.045 : (width - areaW) / 2} top={top} w={areaW} align={wide ? (c.rtl ? 'right' : 'left') : 'center'} accent={accent} stroke={dark ? '#000000' : '#1a1030'} />
      </AbsoluteFill>
    </LibraryContext.Provider>
    </SceneLibContext.Provider>
    </StyleContext.Provider>
  );
};

/** Composition "Thumb": xuất ảnh tĩnh (remotion still). */
export const Thumb: React.FC<ThumbProps> = ({ cover, width, height }) => {
  useCoverFont(cover.titleFont);
  return <CoverScene c={cover} width={width} height={height} />;
};

/** Cảnh mở đầu video: ảnh hook toàn màn hình, phóng nhẹ, cuối cùng phóng to + mờ dần sang nội dung. */
export const HookCover: React.FC<{ c: CoverSpec; frame: number; end: number; fps: number; width: number; height: number }> = ({ c, frame, end, fps, width, height }) => {
  if (frame >= end) return null;
  const out = Math.max(0, Math.min(1, (frame - (end - 6)) / 6));
  const zoom = 1 + 0.05 * (frame / Math.max(1, end)) + out * 0.25;
  return (
    <AbsoluteFill style={{ opacity: 1 - out, transform: `scale(${zoom})`, zIndex: 50 }}>
      <CoverScene c={c} width={width} height={height} t={frame / fps} />
    </AbsoluteFill>
  );
};

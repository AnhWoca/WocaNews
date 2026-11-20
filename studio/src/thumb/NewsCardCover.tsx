import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { Background } from '../components/Background';
import { BoilContext } from '../components/Piece';
import { SceneLibContext, SceneSpec } from '../components/SceneDraw';
import { CutStill } from '../news/Cutscenes';
import { CutSpec } from '../news/CutsceneSpec';
import { LibItem, LibraryContext, Sticker } from '../real/Stickers';
import { STYLES, StyleContext } from '../styles';
import { CharacterSpec, StyleName } from '../types';
import { Character } from '../components/Character';

/**
 * ẢNH BÌA / HOOK KIỂU "THẺ TIN" (tin tức): ảnh của tin tràn phía trên (ảnh thật đính kèm/có giấy phép, KHÔNG có thì
 * ẢNH VẼ BẰNG CODE riêng cho từng tin — khung hình hoạt cảnh mở đầu hoặc bối cảnh chủ đề + hình dán) → mỗi video một
 * ảnh khác nhau, tránh bị nhận là nội dung lặp lại. Thẻ trắng nửa dưới: nhãn chuyên mục, tiêu đề 2 màu
 * (phần đầu đen, phần sau màu nhấn), 3 chấm. Không chữ thương hiệu, không chân dung người thật vẽ lại.
 */
export type NewsCard = {
  /** nhãn trên thẻ (chuyên mục, vd THẾ GIỚI) */
  label: string;
  /** phần đầu tiêu đề — chữ đen (vd "ĐANG VIRAL:") */
  lead: string;
  /** phần sau — chữ màu nhấn */
  rest: string;
  accent?: string;
};
export type DrawnShot = { tpl: string; f: number; spec?: CutSpec | null } | null;

export type NewsCoverSpec = {
  card: NewsCard;
  photo?: { image: string; credit?: string | null } | null;
  drawn?: DrawnShot;
  scene?: string | null;
  stickers?: string[] | null;
  seed?: string;
  style: StyleName;
  sceneLib?: Record<string, SceneSpec> | null;
  library?: Record<string, LibItem> | null;
  titleFont?: string;
  /** người dẫn Woca (nam chính) đứng ở đáy ảnh, cao 1/4 chiều dọc khung */
  lead?: CharacterSpec | null;
  brandText?: string;
};

const FAM = 'WocaThumb';
const asset = (p: string) => (/^(https?:)?\//.test(p) ? p : staticFile(p));
const hashN = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return Math.abs(h);
};

/** Ảnh vẽ bằng code cho phần ảnh: khung hình hoạt cảnh của tin, hoặc bối cảnh chủ đề + 1–2 hình dán lớn (bố cục theo seed). */
const DrawnPhoto: React.FC<{ c: NewsCoverSpec; W: number; H: number; t: number }> = ({ c, W, H, t }) => {
  const k = hashN(c.seed ?? c.card.rest);
  const sts = (c.stickers ?? []).slice(0, 2);
  // khung vẽ chuẩn 1080x1920 → cắt vừa vùng ảnh (giữ phần giữa-dưới là chỗ có hành động)
  // phóng vừa CHIỀU NGANG (khung vẽ rộng 1080), đặt vùng hành động (~y 1150 của khung vẽ) vào giữa vùng ảnh
  const s = Math.max(W / 1080, H / 1920);
  const focus = c.drawn ? 1150 : 1100;
  const oy = Math.min(0, Math.max(H - 1920 * s, H * 0.5 - focus * s));
  const ox = (W - 1080 * s) / 2;
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: 'absolute', inset: 0 }}>
      <g transform={`translate(${ox},${oy}) scale(${s * (1 + 0.02 * Math.sin(t))})`}>
        {c.drawn ? (
          <CutStill tpl={c.drawn.tpl} f={c.drawn.f} spec={c.drawn.spec ?? null} W={1080} H={1920} seed={c.seed} />
        ) : (
          <>
            <Background setting={c.scene ?? 'news_studio'} pal={{ wall: '#EFE6D2', floor: '#D9694A', accent: '#2E8B8B' }} seed={c.seed} />
            {sts.map((n, i) => {
              const size = (i ? 330 : 470) * (0.9 + (k % 5) * 0.05);
              const x = i ? (k % 2 ? 250 : 830) : k % 2 ? 680 : 400;
              const y = i ? 1080 : 1180;
              return (
                <g key={i} transform={`translate(${x},${y}) rotate(${(i ? -1 : 1) * (6 + (k % 7))}) scale(${size / 200}) translate(-100,-100)`}>
                  <Sticker name={n} k={'nc-st' + i} />
                </g>
              );
            })}
          </>
        )}
      </g>
    </svg>
  );
};

export const NewsCardCover: React.FC<{ c: NewsCoverSpec; width: number; height: number; t?: number }> = ({ c, width: W, height: H, t = 0 }) => {
  const wide = W > H;
  const st = STYLES[c.style] ?? STYLES.cutout;
  const accent = c.card.accent ?? '#F26B1D';
  const u = W / 1080; // đơn vị theo khung dọc
  // vùng ảnh: dọc = 64% trên (ảnh tràn), ngang = cả khung
  const photoH = wide ? H : H * 0.68;
  // thẻ: dọc = ngang khung, đè mép dưới ảnh; ngang = nửa trái dưới
  const cardW = wide ? W * 0.6 : W * 0.88;
  const cardX = wide ? W * 0.04 : (W - cardW) / 2;
  const cardY = wide ? H * 0.36 : H * 0.52;
  const text = `${c.card.lead} ${c.card.rest}`.trim();
  const len = text.length;
  // cỡ chữ theo độ dài tiêu đề (4 dòng tối đa)
  const fs = wide ? Math.min(58, Math.max(34, 2500 / Math.max(30, len))) : Math.min(84, Math.max(52, 4600 / Math.max(40, len))) * u * (1080 / 1080);
  const sx = 0.88; // chữ hơi hẹp kiểu tít báo
  return (
    <StyleContext.Provider value={st}>
      <SceneLibContext.Provider value={c.sceneLib ?? {}}>
        <LibraryContext.Provider value={c.library ?? {}}>
          <BoilContext.Provider value={0}>
            <AbsoluteFill style={{ background: '#1a1d24', overflow: 'hidden' }}>
              {/* nền dưới: ảnh phóng to làm mờ (nối tiếp ảnh chính) */}
              <div style={{ position: 'absolute', inset: 0, filter: 'blur(28px) brightness(0.9) saturate(1.1)', transform: 'scale(1.15)' }}>
                {c.photo ? (
                  <Img src={asset(c.photo.image)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <DrawnPhoto c={c} W={W} H={H} t={0} />
                )}
              </div>
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(255,255,255,0) 50%, rgba(255,255,255,0.55) 100%)' }} />
              {/* ảnh chính + khung viền màu nhấn */}
              <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: photoH, overflow: 'hidden', boxShadow: '0 10px 30px rgba(0,0,0,0.25)' }}>
                {c.photo ? (
                  <Img
                    src={asset(c.photo.image)}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.04 + 0.02 * Math.sin(t)})`, filter: 'saturate(1.1) contrast(1.04)' }}
                  />
                ) : (
                  <DrawnPhoto c={c} W={W} H={photoH} t={t} />
                )}
                <div style={{ position: 'absolute', inset: 14 * u, border: `${Math.max(3, 6 * u)}px solid ${accent}`, pointerEvents: 'none' }} />
                {c.photo?.credit && (
                  <div style={{ position: 'absolute', right: 26 * u, top: 26 * u, fontFamily: "'Be Vietnam Pro', sans-serif", fontSize: Math.max(11, 17 * u), color: '#fff', background: 'rgba(0,0,0,0.45)', padding: `${3 * u}px ${8 * u}px`, borderRadius: 4, maxWidth: W * 0.6 }}>
                    {c.photo.credit}
                  </div>
                )}
              </div>
              {/* thẻ tin */}
              <div
                style={{
                  position: 'absolute', left: cardX, top: cardY, width: cardW, background: '#FFFFFF', borderRadius: 6 * u,
                  boxShadow: `0 ${18 * u}px ${40 * u}px rgba(0,0,0,0.28)`, padding: wide ? '26px 30px 40px' : `${48 * u}px ${46 * u}px ${70 * u}px`,
                }}
              >
                <div
                  style={{
                    position: 'absolute', left: wide ? 22 : 34 * u, top: wide ? -22 : -34 * u, background: accent, color: '#fff',
                    fontFamily: "'Be Vietnam Pro', sans-serif", fontWeight: 800, fontSize: wide ? 18 : 28 * u, letterSpacing: 1,
                    padding: wide ? '6px 22px' : `${10 * u}px ${34 * u}px`, borderRadius: 3, textTransform: 'uppercase',
                  }}
                >
                  {c.card.label}
                </div>
                <div
                  style={{
                    fontFamily: `'${FAM}', 'Be Vietnam Pro', sans-serif`, fontWeight: 900, fontSize: fs, lineHeight: 1.18, textTransform: 'uppercase',
                    width: `${100 / sx}%`, transform: `scaleX(${sx})`, transformOrigin: 'left top', color: '#16181D', letterSpacing: 0.2,
                  }}
                >
                  {c.card.lead && <span>{c.card.lead} </span>}
                  <span style={{ color: accent }}>{c.card.rest}</span>
                </div>
                <div style={{ position: 'absolute', right: wide ? 26 : 40 * u, bottom: wide ? 14 : 22 * u, display: 'flex', gap: wide ? 8 : 12 * u }}>
                  {[accent, accent, '#FFC74A'].map((col, i) => (
                    <span key={i} style={{ width: wide ? 16 : 26 * u, height: wide ? 16 : 26 * u, borderRadius: '50%', background: col, opacity: i === 1 ? 0.75 : 1 }} />
                  ))}
                </div>
              </div>
              {/* người dẫn Woca ở đáy: toàn thân cao 1/4 chiều dọc (ảnh ngang: 0,4), đứng sát mép dưới, chữ trên áo không bị che */}
              {c.lead && (() => {
                const b = (STYLES[c.style] ?? STYLES.cutout).body;
                const full = 498 * b.bodyScale + 142 * b.headScale + 136 * b.headScale; // chân (y=0) → đỉnh đầu
                const target = wide ? H * 0.4 : H / 4;
                const sc = target / full;
                const x = wide ? W * 0.82 : W * 0.5;
                const y = H - (wide ? H * 0.02 : H * 0.008);
                return (
                  <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
                    <ellipse cx={x} cy={y - 4} rx={target * 0.32} ry={target * 0.04} fill="rgba(0,0,0,0.25)" />
                    <g transform={`translate(${x},${y}) scale(${sc * (1 + 0.012 * Math.sin(t * 2))})`}>
                      <Character spec={c.lead} frame={Math.round(t * 24)} fps={24} mouth={0.5} emotion="shocked" action="point" facing={1} talking lineAge={-1} brandText={c.brandText ?? ''} font={FAM} />
                    </g>
                  </svg>
                );
              })()}
              {/* hình dán nhỏ trên ảnh (khi đã có ảnh thật): 1 hình đúng ý tin */}
              {c.photo && (c.stickers ?? [])[0] && (
                <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
                  <g transform={`translate(${wide ? W * 0.86 : W * 0.82},${wide ? H * 0.2 : H * 0.47}) rotate(10) scale(${(wide ? H * 0.26 : W * 0.24) / 200}) translate(-100,-100)`}>
                    <Sticker name={(c.stickers as string[])[0]} k="nc-ph-st" />
                  </g>
                </svg>
              )}
            </AbsoluteFill>
          </BoilContext.Provider>
        </LibraryContext.Provider>
      </SceneLibContext.Provider>
    </StyleContext.Provider>
  );
};

import { SafetyCard } from '../components/SafetyCard';
import { UsageLine } from '../components/UsageLine';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Player } from '@remotion/player';
import type { Shared } from '../App';
import { api, Json } from '../api';
import { fmtDur, ProgressCard } from '../components/Progress';
import { ProjectHeader, Stepper, StepItem } from '../components/Stepper';
import { fileName } from '../fileName';
import { useFitBox } from '../components/fit';
import { ExportDocs } from '../components/ExportDocs';
import { Icon } from '../Icons';
import { vn } from '../i18n';
import { NewsStep } from './NewsStep';
import { EditorStep } from './EditorStep';

/** Phong cách tin: cùng nguồn/kiểm chứng/kịch bản/giọng, khác phần hình. */
export const FORMATS: Array<[string, string, string]> = [
  ['ban-tin', 'Bản tin ảnh', 'Mặc định: ảnh có giấy phép (nền mờ, phóng chậm), người dẫn Woca ở nửa dưới, cảnh mở bản tin, thanh tên, thẻ số liệu, cảnh kết câu hỏi'],
  ['hoat-hinh', 'Hoạt hình', 'Người dẫn hoạt hình áo Woca + thẻ thông tin + bối cảnh vẽ bằng code'],
];
const fmtName = (f?: string) => (FORMATS.find((x) => x[0] === (f || 'hoat-hinh')) ?? FORMATS[0])[1];

type Step = 'prep' | 'preview' | 'edit' | 'render';
const ORDER: Step[] = ['prep', 'preview', 'edit', 'render'];
const SKILL_NAME: Record<string, string> = { 'tin-tuc': 'Tin tức – sự kiện' };
const PREP_LABEL: Record<string, string> = { 'tin-tuc': 'Nguồn & kịch bản' };
const DOCS: Record<string, string> = {
  'report.md': 'Báo cáo', 'caption.txt': 'Chú thích + thẻ #', 'seo.txt': 'Tiêu đề, mô tả, thẻ #', 'seo.json': 'Khai báo AI (seo.json)', 'qa_khac_biet.md': 'Kiểm tra khác biệt', 'cut_report.md': 'Danh sách đã cắt',
  'claims.md': 'Bảng kiểm chứng', 'subtitles.srt': 'Phụ đề (.srt)', 'script.json': 'Kịch bản',
};

/** Trang dự án tin tức (WocaNews). */
export const RealProject: React.FC<{ s: Shared }> = ({ s }) => {
  const { name, notify } = s;
  const [d, setD] = useState<Json>(null);
  const [step, setStep] = useState<Step>(() => (localStorage.getItem('aw.rstep') as Step) || 'prep');
  const ref = useRef<HTMLDivElement>(null);
  // tin vừa tạo: project.json chỉ có khi bước tìm nguồn ghi xong → "chưa có dự án" là trạng thái bình thường,
  // hiện trong trang (không báo lỗi); danh sách việc có thể chưa tải kịp nên không dựa vào s.activeJob
  const [missing, setMissing] = useState(false);
  const reload = useCallback(async () => {
    try {
      setD(await api.real(name));
      setMissing(false);
    } catch (e) {
      const msg = (e as Error).message;
      if (/^Không có dự án/.test(msg)) setMissing(true);
      else if (!s.activeJob) notify(msg, true);
      setD(null);
    }
  }, [name, notify]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    reload();
  }, [reload, s.reloadToken]);
  // chưa có dự án mà sau vài giây vẫn không có việc nào → dự án không tồn tại (không phải tin đang tạo)
  const [gone, setGone] = useState(false);
  useEffect(() => {
    setGone(false);
    if (!missing || s.jobs.length) return;
    const t = window.setTimeout(() => setGone(true), 6000);
    return () => window.clearTimeout(t);
  }, [missing, s.jobs.length, name]);
  useEffect(() => localStorage.setItem('aw.rstep', step), [step]);
  const go = (k: string) => {
    setStep(k as Step);
    s.clearFinished();
    ref.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!d)
    return (
      <div className="scroll">
        <div className="page">
          <h1 style={{ margin: 0 }}>{name}</h1>
          {s.activeJob ? (
            <ProgressCard job={s.activeJob} />
          ) : missing && s.jobs.length ? (
            <div className="empty-state no-cap">Chưa có kịch bản cho tin này — xem nhật ký bên phải, sửa nguồn rồi tạo lại.</div>
          ) : (
            <div className="empty-state no-cap">{gone ? 'Không thấy dự án này — có thể đã bị xóa.' : missing ? 'Đang chuẩn bị…' : 'Đang tải…'}</div>
          )}
        </div>
      </div>
    );

  const typ: string = d.type;
  const proj = d.project;
  const approved = /_approved$/.test(proj.status ?? '');
  const autoDone = proj.status === 'auto_done'; // chạy tự động đã xuất xong (kịch bản chưa duyệt tay)
  const basis = Math.max(d.mtimes['cuts.json'] ?? 0, d.mtimes['script.json'] ?? 0) - 1;
  const st: Record<Step, StepItem> = {
    prep: { key: 'prep', label: PREP_LABEL[typ], state: approved || autoDone ? 'done' : 'todo', note: approved ? 'Đã duyệt' : autoDone ? 'Tự động — chưa duyệt tay' : 'Chờ bạn duyệt' },
    preview: !d.preview
      ? { key: 'preview', label: 'Xem trước', state: 'todo', note: 'Chưa dựng bản xem trước' }
      : d.preview.mtime < basis
        ? { key: 'preview', label: 'Xem trước', state: 'stale', note: 'Đã sửa sau lần dựng trước' }
        : { key: 'preview', label: 'Xem trước', state: 'done', note: 'Có bản xem trước' },
    edit: !d.preview
      ? { key: 'edit', label: 'Tinh chỉnh', state: 'todo', note: 'Cần bản xem trước' }
      : d.overridesMtime
        ? { key: 'edit', label: 'Tinh chỉnh', state: d.outputMtime >= d.overridesMtime ? 'done' : 'stale', note: d.outputMtime >= d.overridesMtime ? 'Đã chỉnh tay và xuất lại' : 'Đã chỉnh tay — bấm Xuất video' }
        : { key: 'edit', label: 'Tinh chỉnh', state: 'done', note: 'Không bắt buộc — sửa tay chữ, font, vị trí nếu còn sạn' },
    render: !d.outputMtime
      ? { key: 'render', label: 'Xuất video', state: 'todo', note: 'Chưa xuất video' }
      : d.outputMtime < basis
        ? { key: 'render', label: 'Xuất video', state: 'stale', note: 'Video cũ hơn bản đã sửa' }
        : { key: 'render', label: 'Xuất video', state: 'done', note: 'Đã xuất' },
  };
  const ended = s.finished;
  const nextOf = (k: Step) => ORDER[ORDER.indexOf(k) + 1];
  const endedStep: Step | null = ended ? (ended.kind === 'real_analyze' ? 'prep' : ended.kind === 'real_preview' ? 'preview' : 'render') : null;
  return (
    <>
      <ProjectHeader title={proj.title || proj.topic || name} onDelete={s.deleteProject} skill={{ id: typ, name: SKILL_NAME[typ] }}>
        <span className="chip">{vn('country', d.lang)}</span>
        <span className="chip">{fmtName(proj.format)}</span>
        {/* 2 ngôn ngữ chung một tin: chuyển nhanh sang bản kia, hoặc tạo bản ngôn ngữ còn lại */}
        {proj.pair?.langs &&
          Object.entries(proj.pair.langs as Record<string, string>)
            .filter(([, nm]) => nm !== name)
            .map(([lg, nm]) => (
              <button key={lg} className="btn small" onClick={() => s.openProject(nm, 'tin-tuc')} title={`Mở bản ${vn('country', lg)} của cùng tin`}>
                Bản {vn('country', lg)} →
              </button>
            ))}
        {typ === 'tin-tuc' && (!proj.pair || proj.pair.main === name) &&
          ['vi', 'en']
            .filter((lg) => lg !== d.lang && !(proj.pair?.langs ?? {})[lg])
            .map((lg) => (
              <button
                key={lg}
                className="btn small"
                disabled={!!s.activeJob}
                title="Claude viết bản ngôn ngữ này từ cùng nguồn + bảng kiểm chứng (không tìm web lại), tạo dự án riêng"
                onClick={async () => {
                  if (await s.runJob({ kind: 'real_localize', lang: lg })) s.refreshProjects();
                }}
              >
                + Bản {vn('country', lg)}
              </button>
            ))}
        {typ === 'tin-tuc' ? <span className="chip">{proj.duration ? `${proj.duration}s` : 'Tự động'}</span> : proj.duration ? <span className="chip">{`gốc ${fmtDur(proj.duration)}`}</span> : null}
        {proj.visual && <span className="chip">hình: {proj.visual}</span>}
        <span className={'chip ' + (approved || autoDone ? 'approved' : 'draft')} title={autoDone ? 'Đã chạy tự động tới khi ra video; kịch bản chưa được duyệt tay' : undefined}>{approved ? 'Đã duyệt' : autoDone ? 'Đã xuất tự động' : 'Chờ duyệt'}</span>
      </ProjectHeader>
      <Stepper steps={ORDER.map((k) => st[k])} current={step} onGo={go} />
      {step === 'edit' ? (
        // Tinh Chỉnh: khung cố định vừa một màn hình (kiểu phần mềm dựng video), mỗi cột tự cuộn
        <div className="ed-full">
          {s.activeJob && <ProgressCard job={s.activeJob} />}
          <EditorStep s={s} d={d} />
        </div>
      ) : (
      <div className="scroll fit" ref={ref}>
        <div className="page">
          {s.activeJob && <ProgressCard job={s.activeJob} />}
          {!s.activeJob && ended && endedStep && (
            <div className={'done-banner' + (ended.status === 'done' ? '' : ' err')}>
              <span className="big">{ended.status === 'done' ? '✓' : '✕'}</span>
              <div className="grow">
                <b>
                  {vn('job', ended.kind)} {ended.status === 'done' ? 'đã xong' : 'bị lỗi — xem nhật ký ở cột phải'}
                </b>
                <div className="muted">Hoàn thành sau {fmtDur((ended.ended ?? 0) - ended.started)}</div>
              </div>
              {ended.status === 'done' && nextOf(endedStep) && (
                <button className="btn primary" onClick={() => go(nextOf(endedStep))}>
                  Sang bước {ORDER.indexOf(nextOf(endedStep)) + 1} →
                </button>
              )}
              <button className="icon-btn" onClick={s.clearFinished}>
                <Icon name="close" />
              </button>
            </div>
          )}
          {step === 'prep' && typ === 'tin-tuc' && <NewsStep s={s} d={d} approved={approved} reload={reload} />}
          {step === 'preview' && <PreviewStep s={s} d={d} />}
          {step === 'render' && <RenderStep s={s} d={d} approved={approved} />}
          <div className={'step-footer ' + st[step].state}>
            <span className="big">{st[step].state === 'done' ? '✓' : st[step].state === 'stale' ? '!' : '…'}</span>
            <div className="grow">
              <b>
                Bước {ORDER.indexOf(step) + 1}/{ORDER.length} · {st[step].label}: {st[step].state === 'done' ? 'Đã xong' : st[step].state === 'stale' ? 'Cần làm lại' : 'Chưa xong'}
              </b>
              <div className="muted">{st[step].note}</div>
            </div>
            {nextOf(step) && (
              <button className={'btn' + (st[step].state === 'done' ? ' primary' : '')} onClick={() => go(nextOf(step))}>
                Sang bước {ORDER.indexOf(nextOf(step)) + 1}. {st[nextOf(step)].label} →
              </button>
            )}
          </div>
        </div>
      </div>
      )}
    </>
  );
};

// ---------------------------------------------------------------- bước 2: xem trước
const PreviewStep: React.FC<{ s: Shared; d: Json }> = ({ s, d }) => {
  const pv = d.preview;
  const [props, setProps] = useState<Json>(null);
  const [style, setStyle] = useState<string>('');
  const [sfx, setSfx] = useState(false);
  const [fmt, setFmt] = useState<string>(d.project.format || 'hoat-hinh');
  useEffect(() => {
    setProps(null);
    if (!pv) return;
    fetch(`${pv.props}?v=${pv.mtime}`)
      .then((r) => r.json())
      .then((p: Json) => {
        const P = pv.public;
        const fix = (x?: string | null) => (x ? `${P}${x}?v=${pv.mtime}` : x);
        const cover = p.cover ? { ...p.cover, photo: fix(p.cover.photo), titleFont: `${P}${p.cover.titleFont}` } : null;
        setProps({ ...p, video: p.video ? fix(p.video) : p.video, audio: fix(p.audio), font: `${P}${p.font}`, cover,
          shots: p.shots?.map((x: Json) => ({ ...x, image: fix(x.image) })), fontBase: "/fonts/",
          scenes: p.scenes?.map((sc: Json) => sc), fonts: p.fonts ? Object.fromEntries(Object.entries(p.fonts).map(([k, v]) => [k, `${P}${v}`])) : p.fonts });
        setStyle(p.style);
      })
      .catch((e) => s.notify('Không đọc được bản xem trước: ' + e.message, true));
  }, [pv?.props, pv?.mtime]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useMemo(() => (props ? ({ ...props, style: style || props.style } as Json) : null), [props, style]);
  const Comp = (shown?.shots ? BanTinLazy : VoiceCompLazy) as unknown as React.FC<Record<string, unknown>>;
  const shownFmt = props ? (props.shots ? 'ban-tin' : 'hoat-hinh') : null;
  const [pbox, setPbox] = useState<HTMLDivElement | null>(null);
  const fit = useFitBox(pbox);
  return (
    <div className="split preview">
      <div className="player" ref={setPbox}>
        {shown ? (
          <Player
            component={Comp}
            inputProps={shown as unknown as Record<string, unknown>}
            durationInFrames={shown.durationInFrames}
            fps={shown.fps}
            compositionWidth={shown.width}
            compositionHeight={shown.height}
            style={{ width: fit.w, height: fit.h, borderRadius: 18, overflow: 'hidden', boxShadow: 'var(--shadow-lg)' }}
            controls
            clickToPlay
            acknowledgeRemotionLicense
          />
        ) : (
          <div className="phone-empty">{pv ? 'Đang tải…' : 'Chưa có bản xem trước'}</div>
        )}
      </div>
      <div className="stack">
        <div className="card stack">
          <div className="row wrap">
            <button className="btn primary" disabled={!!s.activeJob} onClick={() => s.runJob({ kind: 'real_preview', style: style || d.project.style, sfx, auto: true, format: fmt })}>
              {pv ? 'Dựng lại bản xem trước' : 'Tạo bản xem trước'}
            </button>
            <label className="field inline">
              Phong cách tin
              <select value={fmt} onChange={(e) => setFmt(e.target.value)}>
                {FORMATS.map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="field inline">
              Nét vẽ
              <select value={style} disabled={!props} onChange={(e) => setStyle(e.target.value)}>
                {['cutout', 'kawaii', 'mascot'].map((x) => (
                  <option key={x} value={x}>
                    {vn('style', x)}
                  </option>
                ))}
              </select>
            </label>
            {d.type !== 'tin-tuc' && (
              <label className="field inline check">
                <input type="checkbox" checked={sfx} onChange={(e) => setSfx(e.target.checked)} /> Hiệu ứng âm thanh
              </label>
            )}
          </div>
          <span className="muted" style={{ fontSize: 12.5 }}>
            {d.type === 'tin-tuc'
              ? `${(FORMATS.find((x) => x[0] === fmt) ?? FORMATS[0])[2]}. ${shownFmt && shownFmt !== fmt ? 'Bản xem trước đang là “' + fmtName(shownFmt) + '” — bấm Dựng lại để xem phong cách mới.' : 'Đổi nét vẽ thấy ngay.'}`
              : 'Cắt theo danh sách, Claude sửa chính tả + chọn chữ nhấn/hình dán/phóng to + viết câu mở đầu. Đổi phong cách thấy ngay, không cần dựng lại.'}
          </span>
        </div>
        {d.edit && (
          <div className="card stack">
            <h3 style={{ margin: 0 }}>Biên tập của Claude</h3>
            <div>
              <b>Câu mở đầu 3 giây:</b> {d.edit.hook}
            </div>
            <div>
              <b>Ảnh thu nhỏ:</b> {d.edit.thumb_title}
            </div>
            <div>
              <b>Chú thích:</b> {d.edit.caption} <span className="muted">{(d.edit.hashtags ?? []).join(' ')}</span>
            </div>
            {(d.edit.uncertain ?? []).length > 0 && (
              <ul className="flags warn">
                {d.edit.uncertain.map((u: string, i: number) => (
                  <li key={i}>{u}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// thành phần Remotion phong cách Bản tin ảnh (nạp khi cần)
const BanTinLazy: React.FC<Record<string, unknown>> = (p) => {
  const [C, setC] = useState<React.FC<Record<string, unknown>> | null>(null);
  useEffect(() => {
    import('../../../src/news/BanTin').then((m) => setC(() => m.BanTin as unknown as React.FC<Record<string, unknown>>));
  }, []);
  return C ? <C {...p} /> : null;
};

// thành phần Remotion cho thu âm / tin tức (nạp khi cần)
const VoiceCompLazy: React.FC<Record<string, unknown>> = (p) => {
  const [C, setC] = useState<React.FC<Record<string, unknown>> | null>(null);
  useEffect(() => {
    import('../../../src/voice/VoiceStory').then((m) => setC(() => m.VoiceStory as unknown as React.FC<Record<string, unknown>>));
  }, []);
  return C ? <C {...p} /> : null;
};

// ---------------------------------------------------------------- bước 3: xuất
const RenderStep: React.FC<{ s: Shared; d: Json; approved: boolean }> = ({ s, d, approved }) => {
  const files: string[] = d.outputs ?? [];
  const [style, setStyle] = useState<string>(d.project.style ?? 'cutout');
  const [fmt, setFmt] = useState<string>(d.project.format || 'hoat-hinh');
  const [force, setForce] = useState(false);
  const [sfx, setSfx] = useState(false);
  const v = String(Math.round(d.outputMtime ?? 0));
  const base = `/out/${d.name}/${d.lang}/`;
  const title = d.edit?.title || d.script?.seo?.title || d.project.title || d.name;
  return (
    <div className="stack export-step">
      <div className="card row wrap">
        <label className="field inline">
          Phong cách tin
          <select value={fmt} onChange={(e) => setFmt(e.target.value)}>
            {FORMATS.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="field inline">
          Nét vẽ
          <select value={style} onChange={(e) => setStyle(e.target.value)}>
            {['cutout', 'kawaii', 'mascot'].map((x) => (
              <option key={x} value={x}>
                {vn('style', x)}
              </option>
            ))}
          </select>
        </label>
        {d.type !== 'tin-tuc' && (
          <label className="field inline check">
            <input type="checkbox" checked={sfx} onChange={(e) => setSfx(e.target.checked)} /> Hiệu ứng âm thanh
          </label>
        )}
        {!approved && (
          <label className="field inline check">
            <input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} /> Xuất khi chưa duyệt (ghi cờ vào báo cáo)
          </label>
        )}
        <div className="grow" />
        <button className="btn primary" disabled={!!s.activeJob || (!approved && !force)} onClick={() => s.runJob({ kind: 'real_build', style, sfx, auto: !approved, format: fmt })}>
          <Icon name="film" size={16} /> Xuất video
        </button>
      </div>
      {d.type === 'tin-tuc' && <UsageLine name={d.name} reloadKey={d.mtimes?.project} />}
      {d.type === 'tin-tuc' && <SafetyCard name={d.name} lang={d.lang} reloadKey={d.mtimes?.project} notify={s.notify} />}
      <div className="export-split">
        <div className="videos">
          {files
            .filter((f) => /^final.*\.mp4$/.test(f))
            .map((f) => (
              <figure key={f}>
                <video src={`${base}${f}?v=${v}`} controls preload="metadata" />
                <figcaption>
                  <a className="btn small" href={`${base}${f}`} download={fileName(title, 'mp4')}>
                    <Icon name="download" size={13} /> Tải video
                  </a>
                  {files.includes('thumbnail.jpg') && (
                    <a className="btn small" href={`${base}thumbnail.jpg`} download={fileName(title, 'jpg', 'anh thu nho')}>
                      <Icon name="download" size={13} /> Ảnh thu nhỏ
                    </a>
                  )}
                </figcaption>
              </figure>
            ))}
          {!files.length && <div className="card empty-state">Chưa có video.</div>}
      </div>
        {files.length > 0 && <ExportDocs base={base} files={files} docs={DOCS} v={v} postFile={files.includes('final.mp4') ? `${d.name}/${d.lang}/final.mp4` : null} notify={s.notify} />}
      </div>
    </div>
  );
};

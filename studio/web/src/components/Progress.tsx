import React, { useEffect, useState } from 'react';
import { Json } from '../api';
import { vn } from '../i18n';

export type StepKey = 'analysis' | 'rewrite' | 'preview' | 'render';
export const STEPS: Array<{ key: StepKey; label: string }> = [
  { key: 'analysis', label: 'Phân tích' },
  { key: 'rewrite', label: 'Viết lại' },
  { key: 'preview', label: 'Xem trước' },
  { key: 'render', label: 'Xuất video' },
];
export type StepState = { state: 'done' | 'stale' | 'todo'; note: string };

/** "1:05" */
export const fmtDur = (s: number) => {
  s = Math.max(0, Math.round(s));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
};

/** "1 giờ 3 phút", "12 phút 05 giây", "40 giây" */
export const fmtLong = (s: number) => {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h) return `${h} giờ ${m} phút`;
  if (m) return `${m} phút ${String(sec).padStart(2, '0')} giây`;
  return `${sec} giây`;
};

/** Đồng hồ cập nhật mỗi giây khi `active`. */
export const useNow = (active: boolean) => {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => setNow(Date.now() / 1000), 1000);
    return () => window.clearInterval(t);
  }, [active]);
  return active ? now : Date.now() / 1000;
};

/** Trạng thái từng bước tính từ dữ liệu dự án. */
export function stepStates(project: Json, script: Json, country: string): Record<StepKey, StepState> {
  const c = script.countries?.[country];
  const pv = project.previews?.[country];
  const sm = (project.scriptMtime ?? 0) - 1;
  const noSpeaker = script.lines.filter((l: Json) => !l.speaker || l.speaker === '?' || !l.role).length;
  const noDesc = script.scenes.filter((s: Json) => !s.description?.trim()).length;
  const analysis: StepState =
    noSpeaker || noDesc
      ? { state: 'todo', note: [noDesc && `Còn ${noDesc} cảnh chưa mô tả`, noSpeaker && `Còn ${noSpeaker} câu chưa gán người nói/vai trò hài`].filter(Boolean).join(' · ') }
      : { state: 'done', note: `Đủ ${script.scenes.length} cảnh, ${script.lines.length} câu` };
  const empty = c ? c.lines.filter((l: Json) => !l.text?.trim()).length : 0;
  const rewrite: StepState = !c
    ? { state: 'todo', note: 'Chưa có bản viết lại cho nước này' }
    : !c.lines.length || empty
      ? { state: 'todo', note: `Còn ${empty} câu chưa có thoại mới` }
      : { state: 'done', note: c.status === 'approved' ? 'Đã duyệt' : 'Đủ thoại (chưa bấm Duyệt — vẫn xem trước/xuất được)' };
  const preview: StepState = !pv
    ? { state: 'todo', note: 'Chưa có bản xem trước' }
    : pv.mtime < sm
      ? { state: 'stale', note: 'Kịch bản đã sửa sau lần dựng trước — nên dựng lại' }
      : { state: 'done', note: `Đã dựng lúc ${new Date(pv.mtime * 1000).toLocaleTimeString('vi-VN')}` };
  const om = project.outputMtime?.[country] ?? 0;
  const render: StepState = !om
    ? { state: 'todo', note: 'Chưa xuất video' }
    : om < sm
      ? { state: 'stale', note: 'Video cũ hơn kịch bản — nên xuất lại' }
      : { state: 'done', note: `Đã xuất lúc ${new Date(om * 1000).toLocaleTimeString('vi-VN')}` };
  return { analysis, rewrite, preview, render };
}

/** Việc nào thuộc bước nào. */
export const jobStep = (j: Json): StepKey =>
  j.kind === 'auto' ? 'render' : j.kind === 'analyze' ? 'analysis' : j.kind === 'preview' ? 'preview' : j.kind === 'build' ? 'render' : j.meta?.stage === 'analysis' ? 'analysis' : 'rewrite';

export const nextStep = (k: StepKey): StepKey | null => {
  const i = STEPS.findIndex((s) => s.key === k);
  return i >= 0 && i < STEPS.length - 1 ? STEPS[i + 1].key : null;
};
const stepLabel = (k: StepKey) => {
  const i = STEPS.findIndex((s) => s.key === k);
  return `${i + 1}. ${STEPS[i].label}`;
};

/** Thẻ tiến độ của việc đang chạy: công đoạn, thanh %, đồng hồ, thời gian còn lại. */
export const ProgressCard: React.FC<{ job: Json }> = ({ job }) => {
  const now = useNow(true);
  const elapsed = now - job.started;
  const p: number = job.progress ?? 0;
  let eta: string;
  if (job.kind !== 'auto' && job.remaining != null && job.remaining_at) {
    const left = job.remaining - (now - job.remaining_at);
    eta = left > 2 ? `Còn khoảng ${fmtDur(left)}` : 'Sắp xong…';
  } else if (job.expected) {
    const left = job.expected * (1 - p) - Math.max(0, elapsed - job.expected * p);
    eta = left > 3 ? `Còn khoảng ${fmtDur(left)}` : 'Sắp xong…';
  } else if (p > 0.12) {
    eta = `Còn khoảng ${fmtDur((elapsed * (1 - p)) / p)}`;
  } else eta = 'Đang ước tính…';
  const indeterminate = !job.expected && p === 0;
  return (
    <div className="progress-card">
      <div className="row">
        <span className="spinner" />
        <b>
          {vn('job', job.kind)}
          {job.meta?.country ? ` · ${vn('country', job.meta.country)}` : ''}
          {job.meta?.style ? ` · ${vn('style', job.meta.style)}` : ''}
        </b>
        <span className="grow muted">{job.stage}</span>
        <span className="timer" title="Thời gian đã chạy">
          ⏱ {fmtDur(elapsed)}
        </span>
        <span className="muted">{eta}</span>
      </div>
      <div className={'bar' + (indeterminate ? ' indeterminate' : '')}>
        <div style={{ width: `${Math.round((indeterminate ? 0.3 : Math.max(p, job.expected ? Math.min(0.95, elapsed / job.expected) : 0)) * 100)}%` }} />
      </div>
    </div>
  );
};

/** Báo một bước vừa xong (hoặc lỗi), kèm nút sang bước kế tiếp. */
export const DoneBanner: React.FC<{ job: Json; onGo: (k: StepKey) => void; onClose: () => void }> = ({ job, onGo, onClose }) => {
  const ok = job.status === 'done';
  const step = jobStep(job);
  const next = ok ? nextStep(step) : null;
  const dur = (job.ended ?? Date.now() / 1000) - job.started;
  return (
    <div className={'done-banner' + (ok ? '' : ' err')}>
      <span className="big">{ok ? '✓' : '✕'}</span>
      <div className="grow">
        <b>
          {vn('job', job.kind)}
          {job.kind === 'claude' ? ` (${stepLabel(step)})` : ''} {ok ? 'đã xong' : 'bị lỗi'}
        </b>
        <div className="muted">
          Hoàn thành sau {fmtDur(dur)}
          {!ok && ' — xem nhật ký ở cột "Việc đã chạy"'}
        </div>
      </div>
      {ok && step !== 'render' && (
        <button className="btn" onClick={() => onGo(step)}>
          Xem kết quả
        </button>
      )}
      {next && (
        <button className="btn primary" onClick={() => onGo(next)}>
          Sang bước {stepLabel(next)} →
        </button>
      )}
      {ok && step === 'render' && (
        <button className="btn primary" onClick={() => onGo('render')}>
          Xem video
        </button>
      )}
      <button className="icon" title="Đóng" onClick={onClose}>
        ×
      </button>
    </div>
  );
};

/** Thanh cuối mỗi tab: trạng thái bước hiện tại + nút sang bước kế tiếp. */
export const StepFooter: React.FC<{ step: StepKey; st: StepState; onGo: (k: StepKey) => void }> = ({ step, st, onGo }) => {
  const next = nextStep(step);
  const i = STEPS.findIndex((s) => s.key === step);
  return (
    <div className={'step-footer ' + st.state}>
      <span className="big">{st.state === 'done' ? '✓' : st.state === 'stale' ? '!' : '…'}</span>
      <div className="grow">
        <b>
          Bước {i + 1}/4 · {STEPS[i].label}: {st.state === 'done' ? 'Đã xong' : st.state === 'stale' ? 'Cần làm lại' : 'Chưa xong'}
        </b>
        <div className="muted">{st.note}</div>
      </div>
      {next ? (
        <button className={'btn' + (st.state === 'done' ? ' primary' : '')} onClick={() => onGo(next)}>
          Sang bước {stepLabel(next)} →
        </button>
      ) : (
        st.state === 'done' && <span className="muted">Đã hoàn thành cả 4 bước 🎉</span>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import type { Ctx } from '../App';
import { vn, castName } from '../i18n';

const HINT: Record<string, string> = {
  analysis: 'Ví dụ: "Người hói là A, tóc xoăn là B. Cảnh cuối là câu chốt." — Claude sẽ mô tả cảnh, gán người nói, vai trò hài.',
  rewrite: 'Ví dụ: "Viết lại hài hơn, mức 3, đổi bối cảnh sang quán cà phê, câu chốt giữ ý nhầm nhà." — Claude viết bản cho nước đang chọn.',
  free: 'Yêu cầu bất kỳ cho Claude trên dự án này.',
};

/** Ô nhập prompt theo từng giai đoạn: chạy Claude Code (claude -p) trên máy, chỉ cho sửa script.json. */
export const PromptBox: React.FC<{ ctx: Ctx; stage: 'analysis' | 'rewrite' | 'free'; title?: string }> = ({ ctx, stage, title }) => {
  const [text, setText] = useState('');
  const past = (ctx.project.prompts ?? []).filter((p: { stage: string }) => p.stage === stage).slice(-3);
  const send = async () => {
    await ctx.runJob({ kind: 'claude', stage, prompt: text });
    setText('');
    ctx.notify('Đã gửi cho Claude — xem tiến độ ở cột "Việc đã chạy".');
  };
  return (
    <div className="prompt">
      <h3>{title ?? 'Yêu cầu cho Claude'}</h3>
      <textarea rows={3} value={text} placeholder={HINT[stage]} onChange={(e) => setText(e.target.value)} />
      <div className="row">
        <button className="btn primary" disabled={!ctx.config.claude || ctx.busy} onClick={send}>
          Gửi cho Claude
        </button>
        {!ctx.config.claude && <small className="muted">Không thấy Claude Code (lệnh claude) trên máy.</small>}
        <small className="muted">Claude chỉ được sửa kịch bản (script.json) của dự án; xong giao diện tự tải lại.</small>
      </div>
      {past.length > 0 && (
        <ul className="past">
          {past.map((p: { t: number; prompt: string; country: string }) => (
            <li key={p.t}>
              <small>{new Date(p.t * 1000).toLocaleTimeString('vi-VN')}</small> {p.prompt || '(không có yêu cầu thêm)'}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

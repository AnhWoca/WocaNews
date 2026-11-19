import React, { useEffect, useState } from 'react';
import { api, Json } from '../api';
import { Icon } from '../Icons';

const LV: Record<string, { cls: string; ic: string }> = {
  ok: { cls: 'ok', ic: '✓' },
  warn: { cls: 'warn', ic: '!' },
  high: { cls: 'high', ic: '⛔' },
};

/** Thẻ "An toàn khi đăng": mức chung + từng nền tảng (YouTube/Facebook/TikTok) + từng mục rủi ro và cách khắc phục.
 *  compact = bản gọn (Thư viện): chỉ hiện mục cần chú ý. */
export const SafetyCard: React.FC<{ name: string; lang?: string; compact?: boolean; reloadKey?: unknown; notify?: (m: string, err?: boolean) => void }> = ({
  name,
  lang,
  compact,
  reloadKey,
  notify,
}) => {
  const [a, setA] = useState<Json | null>(null);
  const [err, setErr] = useState('');
  const [open, setOpen] = useState(!compact);
  const load = () =>
    api
      .safety(name, lang)
      .then((x) => (setA(x), setErr('')))
      .catch((e) => setErr((e as Error).message));
  useEffect(() => {
    load();
  }, [name, lang, reloadKey]); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return null;
  if (!a) return <div className="card safety muted">Đang kiểm tra an toàn khi đăng…</div>;
  const items: Json[] = (a.items ?? []).filter((it: Json) => !compact || it.level !== 'ok');
  return (
    <div className={'card safety lv-' + a.level}>
      <div className="safety-h" onClick={() => setOpen((x) => !x)}>
        <span className={'safety-badge ' + LV[a.level].cls}>{LV[a.level].ic}</span>
        <div className="grow">
          <b>An toàn khi đăng: {a.level_vi}</b>
          <div className="safety-plats">
            {Object.entries(a.platforms as Record<string, Json>).map(([k, p]) => (
              <span key={k} className={'chip safety-chip ' + LV[p.level].cls} title={(p.reasons ?? []).join(' · ') || 'Không có rủi ro đáng kể'}>
                {p.label}: {p.level_vi}
              </span>
            ))}
          </div>
        </div>
        <Icon name="chevron" size={16} />
      </div>
      {open && (
        <>
          {a.hasUnknownPhotos && (
            <label className={'safety-skip' + (a.skipUnknownPhotos ? ' on' : '')}>
              <input
                type="checkbox"
                checked={!!a.skipUnknownPhotos}
                onChange={async (e) => {
                  try {
                    await api.safetySkipUnknown(name, e.target.checked);
                    await load();
                    notify?.(e.target.checked ? 'Sẽ không dùng ảnh chưa rõ quyền — dựng/xuất lại để áp dụng' : 'Sẽ dùng lại ảnh chưa rõ quyền — dựng/xuất lại để áp dụng');
                  } catch (x) {
                    notify?.((x as Error).message, true);
                  }
                }}
              />
              <span>
                <b>Không dùng ảnh chưa rõ quyền</b>
                <small className="no-cap">Thay bằng minh họa vẽ bằng code (an toàn bản quyền). Có hiệu lực ở lần Xem trước / Xuất video sau.</small>
              </span>
            </label>
          )}
          <ul className="safety-list">
            {items.map((it: Json) => (
              <li key={it.key} className={LV[it.level].cls}>
                <span className="safety-dot">{LV[it.level].ic}</span>
                <div>
                  <b className="no-cap">{it.title}</b>
                  <div className="muted no-cap">{it.detail}</div>
                  {it.fix && <div className="safety-fix no-cap">→ {it.fix}</div>}
                </div>
              </li>
            ))}
            {!items.length && <li className="ok muted no-cap">Không có mục nào cần chú ý.</li>}
          </ul>
          <div className="muted no-cap safety-note">{a.note}</div>
        </>
      )}
    </div>
  );
};

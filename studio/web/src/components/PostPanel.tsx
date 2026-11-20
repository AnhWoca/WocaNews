import React, { useEffect, useState } from 'react';
import { api, Json } from '../api';
import { Icon } from '../Icons';
import './postpanel.css';

/** Sao chép vào bộ nhớ tạm: textarea ẩn + execCommand (chạy ngay trong cú bấm, không hỏi quyền);
 *  không được thì thử navigator.clipboard (có hạn giờ, tránh treo khi trình duyệt chờ cấp quyền). */
async function copyText(t: string): Promise<boolean> {
  const ta = document.createElement('textarea');
  ta.value = t;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  if (ok) return true;
  try {
    await Promise.race([navigator.clipboard.writeText(t), new Promise((_, rej) => setTimeout(() => rej(new Error('hết giờ')), 1500))]);
    return true;
  } catch {
    return false;
  }
}

/** Cột trái của khung xem video trong Thư viện: nội dung để đăng lên từng nền tảng, mỗi ô có nút sao chép. */
export const PostPanel: React.FC<{ file: string; notify?: (m: string, err?: boolean) => void }> = ({ file, notify }) => {
  const [info, setInfo] = useState<Json | null>(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('youtube');
  const [copied, setCopied] = useState('');
  useEffect(() => {
    setInfo(null);
    setErr('');
    api.postInfo(file).then(setInfo).catch((e) => setErr((e as Error).message));
  }, [file]);

  const copy = async (key: string, text: string, label: string) => {
    if (await copyText(text)) {
      setCopied(key);
      setTimeout(() => setCopied((c) => (c === key ? '' : c)), 1600);
      notify?.(`Đã sao chép ${label.toLowerCase()}`);
    } else notify?.('Không sao chép được — hãy chọn chữ rồi nhấn Ctrl+C', true);
  };

  const p = info?.platforms?.find((x: Json) => x.id === tab) ?? info?.platforms?.[0];
  return (
    <div className="post-side">
      <div className="post-h">
        <Icon name="ext" size={16} />
        <b>Thông tin đăng video</b>
      </div>
      {err && <div className="muted">Chưa có tiêu đề/mô tả cho video này ({err}).</div>}
      {!info && !err && <div className="muted">Đang tải…</div>}
      {info && p && (
        <>
          <div className="seg post-tabs">
            {info.platforms.map((x: Json) => (
              <button key={x.id} className={x.id === p.id ? 'on' : ''} onClick={() => setTab(x.id)}>
                {x.name}
              </button>
            ))}
          </div>
          <div className="post-body">
            {p.fields.map((f: Json, i: number) => {
              const key = `${p.id}-${i}`;
              const over = f.limit && f.text.length > f.limit;
              return (
                <div key={key} className="post-field">
                  <div className="post-fh">
                    <span className="post-label">{f.label}</span>
                    <span className={'post-count' + (over ? ' over' : '')}>
                      {f.text.length.toLocaleString('vi-VN')}
                      {f.limit ? ` / ${f.limit.toLocaleString('vi-VN')}` : ''}
                    </span>
                    <button className={'post-copy' + (copied === key ? ' done' : '')} onClick={() => copy(key, f.text, f.label)} disabled={!f.text}>
                      <Icon name={copied === key ? 'check' : 'doc'} size={13} /> {copied === key ? 'Đã chép' : 'Chép'}
                    </button>
                  </div>
                  <div className="post-text">{f.text || <span className="muted">(trống)</span>}</div>
                  {f.limit ? <div className={'post-bar' + (over ? ' over' : '')}><i style={{ width: `${Math.min(100, (f.text.length / f.limit) * 100)}%` }} /></div> : null}
                </div>
              );
            })}
            <div className="post-field">
              <div className="post-fh">
                <span className="post-label">Hashtag</span>
                <span className="post-count">{info.hashtags.length}</span>
                <button className={'post-copy' + (copied === 'tags' ? ' done' : '')} onClick={() => copy('tags', info.hashtags.join(' '), 'hashtag')} disabled={!info.hashtags.length}>
                  <Icon name={copied === 'tags' ? 'check' : 'doc'} size={13} /> {copied === 'tags' ? 'Đã chép' : 'Chép'}
                </button>
              </div>
              <div className="post-tags">
                {info.hashtags.map((t: string) => (
                  <span key={t} className="post-tag" title="Bấm để chép" onClick={() => copy('tag-' + t, t, t)}>
                    {t}
                  </span>
                ))}
              </div>
            </div>
            {p.notes.filter(Boolean).length > 0 && (
              <ul className="post-notes">
                {p.notes.filter(Boolean).map((n: string, i: number) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            )}
            {info.aiNote && <div className="post-foot muted">{info.aiNote}</div>}
          </div>
          {p.fields.length > 1 && (
            <div className="post-all">
              <button className={'btn primary full' + (copied === `${p.id}-all` ? ' done' : '')} onClick={() => copy(`${p.id}-all`, p.fields.map((f: Json) => `${f.label}:\n${f.text}`).join('\n\n'), 'tất cả')}>
                <Icon name={copied === `${p.id}-all` ? 'check' : 'doc'} size={16} /> {copied === `${p.id}-all` ? 'Đã chép tất cả' : `Sao chép tất cả cho ${p.name}`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

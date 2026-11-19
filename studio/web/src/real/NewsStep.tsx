import React, { useEffect, useState } from 'react';
import type { Shared } from '../App';
import { api, Json } from '../api';
import { Icon } from '../Icons';

const PART: Record<string, string> = { hook: 'Mở đầu', what: 'Chuyện gì', why: 'Vì sao quan trọng', unclear: 'Chưa rõ / sắp tới', close: 'Kết + câu hỏi' };
const CERT: Record<string, [string, string]> = {
  verified: ['Đã kiểm chứng', 'approved'],
  likely: ['Khá chắc (1 nguồn)', 'draft'],
  unverified: ['CHƯA kiểm chứng', 'err'],
};

/** Bước 1 skill tin tức: nguồn, bảng kiểm chứng (claim | nguồn | độ chắc), kịch bản sửa được, duyệt. */
export const NewsStep: React.FC<{ s: Shared; d: Json; approved: boolean; reload: () => Promise<void> }> = ({ s, d, approved, reload }) => {
  const [sc, setSc] = useState<Json>(d.script);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    setSc(d.script);
    setDirty(false);
  }, [d.mtimes['script.json']]); // eslint-disable-line react-hooks/exhaustive-deps
  const proj = d.project;
  if (proj.status === 'stopped' || sc?.stop)
    return (
      <div className="card stack">
        <div className="done-banner err">
          <span className="big">!</span>
          <div className="grow">
            <b>DỪNG — cần bạn quyết định</b>
            <div>{sc?.stop_reason || 'Sự kiện nhạy cảm mà nguồn chưa rõ hoặc mâu thuẫn.'}</div>
          </div>
        </div>
        <span className="muted">Muốn tiếp tục: thêm đường dẫn nguồn rõ ràng hơn rồi tạo lại dự án.</span>
      </div>
    );
  if (!sc) return <div className="card empty-state">Chưa có kịch bản.</div>;
  const upd = (fn: (x: Json) => void) => {
    const x = structuredClone(sc);
    fn(x);
    setSc(x);
    setDirty(true);
  };
  const src: Record<string, Json> = Object.fromEntries((sc.sources ?? []).map((x: Json) => [x.id, x]));
  const cert: Record<string, string> = Object.fromEntries((sc.claims ?? []).map((c: Json) => [c.id, c.certainty]));
  const save = async () => {
    await api.realScript(d.name, sc);
    if (approved) await api.realApprove(d.name, false);
    await reload();
    s.notify('Đã lưu kịch bản' + (approved ? ' — duyệt lại để dựng' : ''));
  };
  return (
    <div className="stack">
      <div className="card stack">
        <div className="row wrap">
          <h3 style={{ margin: 0 }}>
            <Icon name="news" size={16} /> Nguồn ({(sc.sources ?? []).length})
          </h3>
          <div className="grow" />
          <span className="muted">Tìm ngày {proj.research_date} · sự kiện {sc.event_date ?? '?'} {sc.sensitive ? '· NHẠY CẢM' : ''}</span>
        </div>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {(sc.sources ?? []).map((x: Json) => (
            <li key={x.id}>
              <b>{x.name}</b> — {x.title} <span className="muted">({x.date})</span>{' '}
              <a href={x.url} target="_blank" rel="noreferrer noopener">
                mở
              </a>
            </li>
          ))}
        </ul>
      </div>
      <div className="card stack">
        <h3 style={{ margin: 0 }}>Bảng kiểm chứng</h3>
        <div className="table-wrap">
          <table className="grid">
            <thead>
              <tr>
                <th>#</th>
                <th>Thông tin</th>
                <th>Nguồn</th>
                <th>Độ chắc</th>
              </tr>
            </thead>
            <tbody>
              {(sc.claims ?? []).map((c: Json, i: number) => (
                <tr key={c.id} className={c.certainty === 'unverified' ? 'warn' : ''}>
                  <td className="muted">{c.id}</td>
                  <td>
                    {c.text}
                    {c.note && <div className="muted" style={{ fontSize: 12 }}>{c.note}</div>}
                  </td>
                  <td>{(c.sources ?? []).map((k: string) => src[k]?.name ?? k).join(', ')}</td>
                  <td>
                    <select value={c.certainty} onChange={(e) => upd((v) => (v.claims[i].certainty = e.target.value))}>
                      {Object.entries(CERT).map(([k, [l]]) => (
                        <option key={k} value={k}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {sc.quote && (
          <div>
            <b>Trích dẫn duy nhất:</b> “{sc.quote.text}” — <span className="muted">{src[sc.quote.source]?.name ?? sc.quote.source}</span>
          </div>
        )}
      </div>
      <div className="card stack">
        <div className="row wrap">
          <h3 style={{ margin: 0 }}>Kịch bản ({(sc.lines ?? []).length} câu)</h3>
          <div className="grow" />
          {dirty && <span className="muted">Chưa lưu</span>}
          <button className="btn" disabled={!dirty} onClick={() => save().catch((e) => s.notify(e.message, true))}>
            Lưu
          </button>
          <button
            className={'btn ' + (approved && !dirty ? '' : 'primary')}
            onClick={async () => {
              if (dirty) await api.realScript(d.name, sc);
              await api.realApprove(d.name, !(approved && !dirty));
              await reload();
              s.notify(approved && !dirty ? 'Đã chuyển về chờ duyệt' : 'Đã duyệt nguồn + kịch bản');
            }}
          >
            <Icon name="check" size={16} /> {approved && !dirty ? 'Bỏ duyệt' : 'Duyệt nguồn + kịch bản'}
          </button>
        </div>
        <div className="table-wrap">
          <table className="grid">
            <thead>
              <tr>
                <th>Phần</th>
                <th>Câu đọc</th>
                <th>Thẻ: tiêu đề</th>
                <th>Thẻ: ý (mỗi dòng)</th>
                <th>Dựa trên</th>
              </tr>
            </thead>
            <tbody>
              {(sc.lines ?? []).map((ln: Json, i: number) => {
                const bad = (ln.claims ?? []).some((c: string) => cert[c] === 'unverified');
                return (
                  <tr key={i} className={bad ? 'warn' : ''}>
                    <td className="nowrap">{PART[ln.part] ?? ln.part}</td>
                    <td>
                      <textarea rows={2} value={ln.text} onChange={(e) => upd((v) => (v.lines[i].text = e.target.value))} />
                    </td>
                    <td>
                      <input value={ln.card?.heading ?? ''} onChange={(e) => upd((v) => (v.lines[i].card = { ...(v.lines[i].card ?? {}), heading: e.target.value }))} />
                    </td>
                    <td>
                      <textarea rows={2} value={(ln.card?.points ?? []).join('\n')} onChange={(e) => upd((v) => (v.lines[i].card = { ...(v.lines[i].card ?? {}), points: e.target.value.split('\n').filter(Boolean).slice(0, 3) }))} />
                    </td>
                    <td className="nowrap">
                      {(ln.claims ?? []).map((c: string) => (
                        <span key={c} className={'chip ' + (CERT[cert[c]]?.[1] ?? '')} title={CERT[cert[c]]?.[0]}>
                          {c}
                        </span>
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="form-grid">
          <label className="field">
            Câu mở đầu 3 giây
            <input value={sc.hook ?? ''} onChange={(e) => upd((v) => (v.hook = e.target.value))} />
          </label>
          <label className="field">
            Tiêu đề ảnh thu nhỏ (1–3 chữ)
            <input value={sc.thumb_title ?? ''} onChange={(e) => upd((v) => (v.thumb_title = e.target.value))} />
          </label>
        </div>
        <span className="muted" style={{ fontSize: 12.5 }}>
          Câu tô vàng dựa trên thông tin CHƯA kiểm chứng — chỉ nên ở phần “Chưa rõ”. Xuất ở chế độ tự động sẽ bỏ các câu này.
        </span>
      </div>
      <EndingCard s={s} d={d} sc={sc} upd={upd} dirty={dirty} />
      {(sc.lines ?? []).some((ln: Json) => ln.beat?.tpl === 'photo' && (s.config.stockImages !== false || ln.beat.data?.user)) && (
        <div className="card stack">
          <div className="row wrap">
            <h3 style={{ margin: 0 }}>
              <Icon name="camera" size={16} /> {s.config.stockImages === false ? 'Ảnh bạn đính kèm' : 'Ảnh thật (giấy phép tự do)'}
            </h3>
            <div className="grow" />
            <span className="muted" style={{ fontSize: 12.5 }}>
              Chỉ CC0 · phạm vi công cộng · CC BY. Ảnh chỉ được tải khi bạn chọn. Không chọn ảnh có người nhận diện được.
            </span>
          </div>
          {(sc.lines ?? []).map((ln: Json, i: number) => {
            if (ln.beat?.tpl !== 'photo') return null;
            if (s.config.stockImages === false && !ln.beat.data?.user) return null; // ảnh kho đã tắt: chỉ còn ảnh bạn đính kèm
            const dd = ln.beat.data ?? {};
            const cands: Json[] = dd.candidates ?? [];
            return (
              <div key={i} className="ph-row">
                <div className="ph-h">
                  <b>Câu {i + 1}:</b> <span className="no-cap">{ln.text}</span>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {dd.user ? `Ảnh bạn đính kèm số ${dd.user}` : `Tìm: “${dd.query}”`} · chú thích: “{dd.caption}”
                  </div>
                </div>
                <div className="ph-grid">
                  <button className={'ph-none' + (dd.pick == null ? ' on' : '')} onClick={() => upd((v) => (v.lines[i].beat.data.pick = null))}>
                    Không dùng ảnh
                  </button>
                  {cands.map((c: Json, k: number) => (
                    <button key={k} className={'ph-card' + (dd.pick === k ? ' on' : '')} onClick={() => upd((v) => (v.lines[i].beat.data.pick = k))} title={c.title}>
                      <img src={c.thumb} alt="" loading="lazy" referrerPolicy="no-referrer" />
                      <span className="ph-lic">{c.license}</span>
                      <span className="ph-by no-cap">
                        {String(c.creator).slice(0, 34)} · {c.src}
                      </span>
                      {c.page && (
                        <a href={c.page} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()}>
                          Xem nguồn
                        </a>
                      )}
                    </button>
                  ))}
                  {!cands.length && <span className="muted">Không tìm được ảnh phù hợp giấy phép.</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {(proj.flags ?? []).length + (sc.uncertain ?? []).length > 0 && (
        <ul className="flags warn">
          {[...(proj.flags ?? []), ...(sc.uncertain ?? [])].map((f: string, i: number) => (
            <li key={i}>{f}</li>
          ))}
        </ul>
      )}
    </div>
  );
};

/** Câu kết = câu cuối của phần close (không có thì câu cuối kịch bản) — giống tintuc.ending_index */
const endingIndex = (sc: Json) => {
  const ls: Json[] = sc.lines ?? [];
  let k = -1;
  ls.forEach((ln, i) => {
    if (ln.part === 'close') k = i;
  });
  return k >= 0 ? k : ls.length - 1;
};

/** Mục "Câu kết": gợi ý mặc định câu hệ thống đang dùng; không ưng → nhập câu/ngữ cảnh, Claude viết lại 3 phương án → chọn → duyệt. */
const EndingCard: React.FC<{ s: Shared; d: Json; sc: Json; upd: (fn: (x: Json) => void) => void; dirty: boolean }> = ({ s, d, sc, upd, dirty }) => {
  const [ending, setEnding] = useState<string>(d.project.ending ?? '');
  const [context, setContext] = useState<string>(d.project.context ?? '');
  const idx = endingIndex(sc);
  if (idx < 0) return null;
  const current: string = sc.lines[idx].text ?? '';
  const draft: Json | null = sc.ending_draft ?? null;
  const norm = (x: string) => x.trim().replace(/\s+/g, ' ');
  // gợi ý: phương án Claude vừa viết lại theo ý bạn → phương án lúc viết kịch bản; luôn có câu đang dùng
  const saved: string = d.script?.lines?.[endingIndex(d.script)]?.text ?? ''; // câu đang lưu (hệ thống/đã duyệt) — để quay lại được
  const opts: string[] = Array.from(new Set([...(draft?.options ?? []), ...(sc.ending_options ?? []), saved].map((x: string) => norm(String(x))).filter(Boolean)));
  const use = (t: string) =>
    upd((v) => {
      v.lines[idx].text = t;
      if (/[?？]\s*$/.test(t)) v.question = t; // bản tin ảnh: cảnh kết hiện câu hỏi
    });
  const busy = !!s.activeJob;
  const rewrite = async () => {
    if (!ending.trim() && !context.trim()) return s.notify('Nhập câu kết mong muốn hoặc mô tả ngữ cảnh', true);
    if (dirty) await api.realScript(d.name, sc);
    await s.runJob({ kind: 'real_ending', ending: ending.trim(), context: context.trim() });
  };
  return (
    <div className="card stack end-card">
      <div className="row wrap">
        <h3 style={{ margin: 0 }}>
          <Icon name="sparkle" size={16} /> Câu kết
        </h3>
        <div className="grow" />
        <span className="muted" style={{ fontSize: 12.5 }}>
          Câu đọc cuối video. Chọn xong bấm Lưu hoặc Duyệt nguồn + kịch bản.
        </span>
      </div>
      <div className="end-cur">
        <span className="chip approved">Đang dùng</span>
        <b className="no-cap">{current || '—'}</b>
      </div>
      {opts.filter((o) => o !== norm(current)).length > 0 && (
        <div className="end-opts">
          {draft && <small className="muted no-cap">Gợi ý {draft.ending ? `theo câu “${draft.ending}”` : 'theo ngữ cảnh bạn nhập'}:</small>}
          {opts
            .filter((o) => o !== norm(current))
            .map((o) => (
              <button key={o} className="end-opt no-cap" onClick={() => use(o)} title="Dùng câu này">
                <span className="grow">{o}</span>
                <span className="end-use">Dùng</span>
              </button>
            ))}
        </div>
      )}
      <div className="end-custom">
        <small className="muted no-cap">Không ưng? Nhập câu kết mong muốn và/hoặc ngữ cảnh — Claude viết lại 3 phương án cho bạn chọn.</small>
        <input value={ending} placeholder="Câu kết mong muốn — vd: Không biết cảm xúc của người mẹ quay video lúc này thế nào?" onChange={(e) => setEnding(e.target.value)} />
        <input value={context} placeholder="Ngữ cảnh — vd: Mẹ quay con chưa đủ tuổi được bố cho tập lái rồi khoe lên mạng" onChange={(e) => setContext(e.target.value)} />
        <div className="row">
          <button className="btn primary small" disabled={busy || !d.claude || (!ending.trim() && !context.trim())} onClick={() => rewrite().catch((e) => s.notify(e.message, true))}>
            <Icon name="sparkle" size={14} /> {busy ? 'Đang chạy việc khác…' : 'Nhờ Claude viết lại'}
          </button>
          <button className="btn small" disabled={!ending.trim()} onClick={() => use(norm(ending))} title="Dùng đúng câu bạn gõ, không viết lại">
            Dùng nguyên văn
          </button>
        </div>
      </div>
    </div>
  );
};

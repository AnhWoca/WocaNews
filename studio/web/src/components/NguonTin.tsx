import React, { useCallback, useEffect, useState } from 'react';
import { api, Json } from '../api';
import { Icon } from '../Icons';

/** Chủ đề (khớp pipeline/nguontin.py TOPICS) */
const TOPIC: Record<string, [string, string]> = {
  'kinh-te': ['Kinh tế', '#1f8a5b'],
  'tai-chinh': ['Tài chính', '#2b74de'],
  'chung-khoan': ['Chứng khoán', '#7357f0'],
  'chien-su': ['Chiến sự', '#d23f3f'],
};
const FILTERS: Array<[string, string]> = [
  ['uu-tien', 'Ưu tiên'],
  ['tat-ca', 'Tất cả'],
  ['kinh-te', 'Kinh tế'],
  ['tai-chinh', 'Tài chính'],
  ['chung-khoan', 'Chứng khoán'],
  ['chien-su', 'Chiến sự'],
  ['khac', 'Tin khác'],
];
const SRC_SHORT: Record<string, string> = { ap: 'AP', cnn: 'CNN', nyt: 'NYT', nbc: 'NBC', abc: 'ABC' };
const SRC_ORDER = ['ap', 'cnn', 'nyt', 'nbc', 'abc'];
const IMG_SRC: Array<[RegExp, string]> = [
  [/nyt\.com/, 'NYT'],
  [/cnn\.com/, 'CNN'],
  [/nbcnews\.com/, 'NBC'],
  [/abcnews/, 'ABC'],
  [/apnews\.com/, 'AP'],
];

export type PickedImg = { path: string; url: string; name: string };
export type MakeInit = { text: string; langs: string[]; images?: PickedImg[] };
/** Căn cứ quyền dùng ảnh báo (khớp RIGHTS_BASIS trong pipeline/web.py) */
const BASIS: Array<[string, string]> = [
  ['chinh-phu-my', 'Ảnh cơ quan chính phủ Mỹ (phạm vi công cộng)'],
  ['phat-tay', 'Ảnh phát tay cho báo chí (handout)'],
  ['da-mua', 'Đã mua / được cấp phép'],
  ['cua-toi', 'Ảnh của tôi'],
];
const MAX_PICK = 5;
type Pick = { url: string; basis: string; credit: string; ok: boolean };

const ago = (ts?: number) => {
  if (!ts) return '';
  const m = Math.max(0, Math.round((Date.now() / 1000 - ts) / 60));
  if (m < 60) return `${m} phút trước`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} giờ trước` : `${Math.round(h / 24)} ngày trước`;
};
const hhmm = (ts?: number) => (ts ? new Date(ts * 1000).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '');

/** Tab "Nguồn Tin": chủ đề nóng trong ngày từ AP, CNN, NYT, NBC, ABC — dịch tiếng Việt, ưu tiên kinh tế/tài chính/chứng khoán/chiến sự. */
export const NguonTin: React.FC<{
  notify: (m: string, err?: boolean) => void;
  onMake: (init: MakeInit) => void;
}> = ({ notify, onMake }) => {
  const [data, setData] = useState<Json>(null);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState(() => localStorage.getItem('aw.nt.filter') || 'uu-tien');
  const [showEn, setShowEn] = useState(() => localStorage.getItem('aw.nt.en') === '1');
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(
    async (fresh = false) => {
      setLoading(true);
      try {
        setData(await api.nguontin(fresh));
      } catch (e) {
        notify((e as Error).message, true);
      } finally {
        setLoading(false);
      }
    },
    [notify],
  );
  useEffect(() => {
    load();
  }, [load]);
  // đang dịch ở nền → hỏi lại cho tới khi xong
  const translating = !!data?.translate?.running;
  useEffect(() => {
    if (!translating) return;
    const t = window.setInterval(() => api.nguontin(false).then(setData).catch(() => undefined), 4000);
    return () => window.clearInterval(t);
  }, [translating]);
  useEffect(() => {
    try {
      localStorage.setItem('aw.nt.filter', filter);
      localStorage.setItem('aw.nt.en', showEn ? '1' : '0');
    } catch {
      /* bỏ qua */
    }
  }, [filter, showEn]);

  const items: Json[] = data?.items ?? [];
  const pass = (c: Json, f: string) =>
    f === 'tat-ca' ? true : f === 'uu-tien' ? c.priority : f === 'khac' ? !c.priority : (c.topics as string[]).includes(f);
  const counts = Object.fromEntries(FILTERS.map(([f]) => [f, items.filter((c) => pass(c, f)).length]));
  const shown = items.filter((c) => pass(c, filter));
  const tr = data?.translate ?? {};

  const make = (c: Json, images: PickedImg[] = []) => {
    // link trực tiếp của báo (bỏ link chuyển hướng Google của AP); không có thì dùng tiêu đề làm mô tả ngắn
    const direct = [c, ...c.related].filter((x: Json) => !x.via).map((x: Json) => x.link as string);
    const links = Array.from(new Set(direct)).slice(0, 3);
    const text = links.length ? links.join('\n') : c.title;
    onMake({ text, langs: ['vi', 'en'], images });
  };

  return (
    <>
      <header className="top">
        <div>
          <div className="crumb">WocaNews</div>
          <h1 className="ttl" style={{ marginTop: 2 }}>
            Nguồn tin hôm nay
          </h1>
        </div>
        <div className="grow" />
        <span className="muted no-cap nt-upd">
          {data?.fetched ? `Cập nhật ${hhmm(data.fetched)} · ${items.length} chủ đề` : ''}
        </span>
        <button className="btn" disabled={loading} onClick={() => load(true)} title="Tải lại tin mới nhất từ 5 báo">
          <Icon name="refresh" size={15} /> {loading ? 'Đang tải…' : 'Làm mới'}
        </button>
      </header>
      <div className="scroll">
        <div className="page nt">
          <p className="hinh-intro no-cap">
            Tin nổi bật trong ngày từ <b>AP News, CNN, The New York Times, NBC News, ABC News</b> — chỉ để biết vấn đề nào đang nóng.
            Tin càng nhiều báo cùng đưa càng lên đầu; ưu tiên kinh tế, tài chính, chứng khoán và chiến sự. Bấm <b>Làm video tin này</b> để
            Claude tìm nguồn, kiểm chứng và viết kịch bản tiếng Việt + tiếng Anh.
          </p>
          <div className="lib-tools">
            <div className="seg">
              {FILTERS.map(([f, l]) => (
                <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>
                  {l} <span className="count">{counts[f] ?? 0}</span>
                </button>
              ))}
            </div>
            <label className="nt-en no-cap">
              <input type="checkbox" checked={showEn} onChange={(e) => setShowEn(e.target.checked)} /> Hiện tiêu đề tiếng Anh gốc
            </label>
          </div>
          {(translating || tr.error) && (
            <div className={'nt-status no-cap' + (tr.error ? ' err' : '')}>
              {translating ? (
                <>
                  <span className="spinner" /> Claude đang dịch sang tiếng Việt… {tr.done}/{tr.total}
                </>
              ) : (
                <>
                  <Icon name="alert" size={14} /> Chưa dịch được: {tr.error}
                </>
              )}
            </div>
          )}
          {data?.errors?.length ? (
            <div className="nt-status warn no-cap">
              <Icon name="alert" size={14} /> Một số mục không tải được: {data.errors.join(' · ')}
            </div>
          ) : null}

          {!data && loading && (
            <div className="empty-state">
              <span className="spinner" /> Đang lấy tin từ 5 báo…
            </div>
          )}
          {data && !shown.length && <div className="empty-state">Không có tin nào ở mục này.</div>}

          <div className="nt-list">
            {shown.map((c, i) => (
              <NewsCard
                key={c.id}
                c={c}
                n={i + 1}
                showEn={showEn}
                open={open === c.id}
                onToggle={() => setOpen((o) => (o === c.id ? null : c.id))}
                notify={notify}
                onMake={(imgs) => make(c, imgs)}
              />
            ))}
          </div>
        </div>
      </div>
    </>
  );
};

const NewsCard: React.FC<{
  c: Json;
  n: number;
  showEn: boolean;
  open: boolean;
  onToggle: () => void;
  onMake: (imgs: PickedImg[]) => void;
  notify: (m: string, err?: boolean) => void;
}> = ({ c, n, showEn, open, onToggle, onMake, notify }) => {
  const title = c.titleVi || c.title;
  // danh sách chỉ dịch tiêu đề; tóm tắt dịch khi mở tin → khi gập chỉ hiện tóm tắt đã dịch (hoặc tiếng Anh nếu bật)
  const summary = c.summaryVi || (showEn ? c.summary : '');
  const srcs: string[] = c.sources;
  return (
    <article className={'nt-card' + (open ? ' open' : '') + (c.top ? ' top' : '')}>
      <button className="nt-head" onClick={onToggle}>
        <span className="nt-n">{n}</span>
        <span className="nt-main">
          <span className="nt-meta no-cap">
            {c.top && <span className="nt-hot">🔥 Đang nóng</span>}
            {(c.topics as string[]).map((t) => (
              <span key={t} className="nt-topic" style={{ ['--c' as string]: TOPIC[t]?.[1] }}>
                {TOPIC[t]?.[0] ?? t}
              </span>
            ))}
            <span className="nt-srcs" title={`${srcs.length}/5 báo cùng đưa tin`}>
              {SRC_ORDER.map((s) => (
                <span key={s} className={srcs.includes(s) ? 'on' : ''}>
                  {SRC_SHORT[s]}
                </span>
              ))}
            </span>
            <span className="muted">{ago(c.published)}</span>
          </span>
          <span className="nt-title no-cap">{title}</span>
          {(showEn || !c.titleVi) && c.titleVi && <span className="nt-en-t no-cap">{c.title}</span>}
          {!open && summary && <span className="nt-sum no-cap">{summary}</span>}
        </span>
        <Icon name="chevron" size={16} className="nt-chev" />
      </button>
      {open && <NewsDetail c={c} showEn={showEn} onMake={onMake} notify={notify} />}
    </article>
  );
};

const NewsDetail: React.FC<{ c: Json; showEn: boolean; onMake: (imgs: PickedImg[]) => void; notify: (m: string, err?: boolean) => void }> = ({
  c: item,
  showEn,
  onMake,
  notify,
}) => {
  // ảnh chọn đưa vào video: CHỈ khi người dùng xác nhận có quyền dùng (căn cứ + nguồn + ô xác nhận)
  const [picks, setPicks] = useState<Pick[]>([]);
  const [making, setMaking] = useState(false);
  const togglePick = (url: string) =>
    setPicks((p) => {
      if (p.some((x) => x.url === url)) return p.filter((x) => x.url !== url);
      if (p.length >= MAX_PICK) {
        notify(`Chọn tối đa ${MAX_PICK} ảnh`, true);
        return p;
      }
      return [...p, { url, basis: '', credit: '', ok: false }];
    });
  const setPick = (url: string, patch: Partial<Pick>) => setPicks((p) => p.map((x) => (x.url === url ? { ...x, ...patch } : x)));
  const incomplete = picks.filter((x) => !x.basis || !x.credit.trim() || !x.ok).length;
  const make = async () => {
    if (incomplete) return notify(`Còn ${incomplete} ảnh chưa đủ căn cứ, nguồn và xác nhận — điền đủ hoặc bỏ chọn`, true);
    setMaking(true);
    try {
      const out: PickedImg[] = [];
      for (const p of picks) {
        const r = await api.nguontinChonAnh({ url: p.url, basis: p.basis, credit: p.credit.trim(), confirmed: p.ok, story: item.link });
        out.push({ path: r.path, name: r.name, url: p.url });
      }
      onMake(out);
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setMaking(false);
    }
  };
  const [imgs, setImgs] = useState<Json[] | null>(null);
  const [bad, setBad] = useState<Record<string, boolean>>({});
  // tóm tắt + tiêu đề các báo khác: chỉ dịch khi mở tin (một lượt nhỏ, có đệm) — tiết kiệm token
  const [vi, setVi] = useState<Json>(null);
  const needVi = (!item.summaryVi && !!item.summary) || !item.titleVi || (item.related as Json[]).some((r) => !r.titleVi);
  const [viBusy, setViBusy] = useState(needVi);
  const c = vi ?? item;
  useEffect(() => {
    if (!needVi) return;
    let alive = true;
    api
      .nguontinDich(item.id)
      .then((r) => alive && setVi(r))
      .catch(() => undefined)
      .finally(() => alive && setViBusy(false));
    return () => {
      alive = false;
    };
  }, [item.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let alive = true;
    // ảnh: chỉ lấy địa chỉ lúc mở tin, trình duyệt tải thẳng từ báo — không lưu trên máy
    api
      .nguontinAnh(c.id)
      .then((r) => alive && setImgs(r.images))
      .catch(() => alive && setImgs([]));
    return () => {
      alive = false;
    };
  }, [c.id]);
  const good = (imgs ?? []).filter((im) => !bad[im.url]);
  const summary = c.summaryVi || c.summary;
  return (
    <div className="nt-body">
      {c.titleVi && c.titleVi !== item.titleVi && <p className="nt-title no-cap">{c.titleVi}</p>}
      {viBusy ? (
        <div className="muted no-cap nt-imgs-wait">
          <span className="spinner" /> Đang dịch tóm tắt…
        </div>
      ) : (
        summary && <p className="nt-sum-full no-cap">{summary}</p>
      )}
      {showEn && c.summaryVi && c.summary && <p className="nt-en-t no-cap">{c.summary}</p>}

      <div className="nt-sec">Ảnh trong tin {imgs ? `(${good.length})` : ''}</div>
      {!imgs ? (
        <div className="muted no-cap nt-imgs-wait">
          <span className="spinner" /> Đang tìm ảnh trong các bài…
        </div>
      ) : good.length ? (
        <>
          <div className="nt-imgs">
            {good.map((im) => {
              const pi = picks.findIndex((x) => x.url === im.url);
              return (
                <div key={im.url} className={'nt-img' + (pi >= 0 ? ' on' : '')}>
                  <a href={im.url} target="_blank" rel="noreferrer" title={im.alt || 'Mở ảnh'}>
                    <img src={im.url} alt={im.alt || ''} loading="lazy" referrerPolicy="no-referrer" onError={() => setBad((b) => ({ ...b, [im.url]: true }))} />
                  </a>
                  <span className="nt-img-src">{IMG_SRC.find(([rx]) => rx.test(im.url))?.[1] ?? ''}</span>
                  <button className="nt-img-pick" title={pi >= 0 ? 'Bỏ chọn' : 'Chọn đưa vào video'} onClick={() => togglePick(im.url)}>
                    {pi >= 0 ? pi + 1 : <Icon name="plus" size={13} stroke={2.6} />}
                  </button>
                </div>
              );
            })}
          </div>
          <small className="muted no-cap">
            Ảnh báo thường có bản quyền (AP, Reuters, Getty, phóng viên của báo) — mặc định chỉ để tham khảo. Bấm <b>+</b> để chọn ảnh đưa vào
            video CHỈ khi bạn có quyền dùng: ảnh cơ quan chính phủ Mỹ, ảnh phát tay cho báo chí, ảnh đã mua bản quyền hoặc ảnh của bạn
            — xem dòng ghi nguồn dưới ảnh trong bài gốc.
          </small>
          {picks.length > 0 && (
            <div className="nt-picks">
              <div className="nt-sec">Ảnh đưa vào video ({picks.length}) · ảnh 1 = ảnh hook + thumbnail</div>
              {picks.map((p, i) => (
                <div key={p.url} className={'nt-pick' + (p.basis && p.credit.trim() && p.ok ? ' ok' : '')}>
                  <img src={p.url} alt="" referrerPolicy="no-referrer" />
                  <div className="nt-pick-f">
                    <div className="row">
                      <b>{i === 0 ? 'Ảnh hook' : `Ảnh phụ ${i}`}</b>
                      {i > 0 && (
                        <button className="link-btn" onClick={() => setPicks((x) => [x[i], ...x.filter((_, k) => k !== i)])}>
                          ★ Đặt làm ảnh hook
                        </button>
                      )}
                      <div className="grow" />
                      <button className="icon-btn" title="Bỏ chọn" onClick={() => togglePick(p.url)}>
                        <Icon name="close" size={14} />
                      </button>
                    </div>
                    <div className="row">
                      <select value={p.basis} onChange={(e) => setPick(p.url, { basis: e.target.value })}>
                        <option value="">Căn cứ quyền dùng…</option>
                        {BASIS.map(([k, l]) => (
                          <option key={k} value={k}>
                            {l}
                          </option>
                        ))}
                      </select>
                      <input
                        className="grow"
                        value={p.credit}
                        maxLength={60}
                        placeholder="Nguồn ảnh hiện trên video — vd: Nhà Trắng"
                        onChange={(e) => setPick(p.url, { credit: e.target.value })}
                      />
                    </div>
                    <label className="nt-pick-ok no-cap">
                      <input type="checkbox" checked={p.ok} onChange={(e) => setPick(p.url, { ok: e.target.checked })} /> Tôi xác nhận có quyền dùng
                      ảnh này trong video (đã xem dòng ghi nguồn trong bài gốc)
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="muted no-cap">Không tìm thấy ảnh trong bài (một số báo chặn đọc tự động).</div>
      )}

      <div className="nt-sec">Các báo đưa tin</div>
      <ul className="nt-rel no-cap">
        {[c, ...c.related].map((r: Json) => (
          <li key={r.link}>
            <span className="nt-src-b">{SRC_SHORT[r.source]}</span>
            <a href={r.link} target="_blank" rel="noreferrer">
              {r.titleVi || r.title}
              {showEn && r.titleVi && <small> — {r.title}</small>}
              <Icon name="ext" size={12} />
            </a>
          </li>
        ))}
      </ul>

      <div className="nt-act">
        <button className="btn primary" disabled={making} onClick={make}>
          <Icon name="news" size={16} /> {making ? 'Đang lấy ảnh…' : picks.length ? `Làm video tin này (kèm ${picks.length} ảnh)` : 'Làm video tin này'}
        </button>
        <a className="btn" href={c.link} target="_blank" rel="noreferrer">
          <Icon name="ext" size={15} /> Đọc bài gốc
        </a>
      </div>
    </div>
  );
};

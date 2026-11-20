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
const SRC_SHORT: Record<string, string> = { ap: 'AP', cnn: 'CNN', nyt: 'NYT', nbc: 'NBC', abc: 'ABC', vne: 'VnE', tt: 'TT', tn: 'TN' };
const SRC_ORDER = ['ap', 'cnn', 'nyt', 'nbc', 'abc'];
const SRC_ORDER_VI = ['vne', 'tt', 'tn'];
/** lọc theo nhóm báo */
const PAPERS: Array<[string, string]> = [
  ['all', 'Mọi báo'],
  ['vi', 'Báo Việt'],
  ['en', 'Báo quốc tế'],
];
const IMG_SRC: Array<[RegExp, string]> = [
  [/nyt\.com/, 'NYT'],
  [/cnn\.com/, 'CNN'],
  [/nbcnews\.com/, 'NBC'],
  [/abcnews/, 'ABC'],
  [/apnews\.com/, 'AP'],
  [/vnecdn\.net|vnexpress/, 'VnE'],
  [/tuoitre/, 'TT'],
  [/thanhnien/, 'TN'],
];

export type PickedImg = { path: string; url: string; name: string };
/** refPhotos: ảnh trong tin chọn làm MẪU — Claude xem rồi vẽ lại bằng code, ảnh gốc không vào video */
export type MakeInit = { text: string; langs: string[]; refPhotos?: PickedImg[] };
const MAX_PICK = 5;

const ago = (ts?: number) => {
  if (!ts) return '';
  const m = Math.max(0, Math.round((Date.now() / 1000 - ts) / 60));
  if (m < 60) return `${m} phút trước`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} giờ trước` : `${Math.round(h / 24)} ngày trước`;
};
const dday = (ts?: number) => {
  if (!ts) return '';
  const d = new Date(ts * 1000);
  return d.toDateString() === new Date().toDateString() ? '' : d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) + ' ';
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
  const [paper, setPaper] = useState(() => localStorage.getItem('aw.nt.paper') || 'all');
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
      localStorage.setItem('aw.nt.paper', paper);
    } catch {
      /* bỏ qua */
    }
  }, [filter, showEn, paper]);

  const all: Json[] = data?.items ?? [];
  const items: Json[] = all.filter((c) => paper === 'all' || (c.lang ?? 'en') === paper);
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
    // mặc định CHỈ bản tiếng Việt (bản tiếng Anh tốn thêm ~70% lượt Claude) — muốn thì tự tích "Anh" trong hộp tạo
    onMake({ text, langs: ['vi'], refPhotos: images });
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
          {data?.fetched ? `Đã lưu lúc ${hhmm(data.fetched)} ${dday(data.fetched)}· ${all.length} chủ đề` : ''}
        </span>
        <button className="btn" disabled={loading} onClick={() => load(true)} title="Tải tin mới nhất từ 8 báo (tin + bản dịch cũ vẫn được lưu, chỉ dịch tiêu đề mới)">
          <Icon name="refresh" size={15} /> {loading ? 'Đang tải…' : 'Làm mới'}
        </button>
      </header>
      <div className="scroll">
        <div className="page nt">
          <p className="hinh-intro no-cap">
            Tin nổi bật trong ngày từ <b>AP News, CNN, The New York Times, NBC News, ABC News</b> và báo Việt <b>VnExpress, Tuổi Trẻ, Thanh
            Niên</b> — chỉ để biết vấn đề nào đang nóng. Tin và bản dịch được lưu trên máy: mở lại trang không tải/dịch lại, bấm{' '}
            <b>Làm mới</b> khi muốn lấy tin mới.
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
            <div className="seg">
              {PAPERS.map(([k, l]) => (
                <button key={k} className={paper === k ? 'on' : ''} onClick={() => setPaper(k)}>
                  {l}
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
              <span className="spinner" /> Đang lấy tin từ 8 báo…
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
            <span className="nt-srcs" title={`${srcs.length}/${c.lang === 'vi' ? 3 : 5} báo cùng đưa tin`}>
              {(c.lang === 'vi' ? SRC_ORDER_VI : SRC_ORDER).map((s) => (
                <span key={s} className={srcs.includes(s) ? 'on' : ''}>
                  {SRC_SHORT[s]}
                </span>
              ))}
            </span>
            <span className="muted">{ago(c.published)}</span>
          </span>
          <span className="nt-title no-cap">{title}</span>
          {(showEn || !c.titleVi) && c.titleVi && c.lang !== 'vi' && <span className="nt-en-t no-cap">{c.title}</span>}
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
  // ảnh chọn làm MẪU VẼ LẠI: ảnh gốc không vào video → không cần căn cứ quyền / nguồn
  const [picks, setPicks] = useState<string[]>([]);
  const [making, setMaking] = useState(false);
  const togglePick = (url: string) =>
    setPicks((p) => {
      if (p.includes(url)) return p.filter((x) => x !== url);
      if (p.length >= MAX_PICK) {
        notify(`Chọn tối đa ${MAX_PICK} ảnh`, true);
        return p;
      }
      return [...p, url];
    });
  const make = async () => {
    setMaking(true);
    try {
      const out: PickedImg[] = [];
      for (const url of picks) {
        const r = await api.nguontinAnhMau({ url });
        out.push({ path: r.path, name: r.name, url });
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
              const pi = picks.indexOf(im.url);
              return (
                <div key={im.url} className={'nt-img' + (pi >= 0 ? ' on' : '')}>
                  <a href={im.url} target="_blank" rel="noreferrer" title={im.alt || 'Mở ảnh'}>
                    <img src={im.url} alt={im.alt || ''} loading="lazy" referrerPolicy="no-referrer" onError={() => setBad((b) => ({ ...b, [im.url]: true }))} />
                  </a>
                  <span className="nt-img-src">{IMG_SRC.find(([rx]) => rx.test(im.url))?.[1] ?? ''}</span>
                  <button className="nt-img-pick" title={pi >= 0 ? 'Bỏ chọn' : 'Chọn làm mẫu để vẽ lại'} onClick={() => togglePick(im.url)}>
                    {pi >= 0 ? pi + 1 : <Icon name="plus" size={13} stroke={2.6} />}
                  </button>
                </div>
              );
            })}
          </div>
          <small className="muted no-cap">
            Bấm <b>+</b> để chọn ảnh làm <b>mẫu vẽ lại</b>: Claude xem ảnh để hiểu cảnh, vật, địa điểm rồi vẽ lại bằng code (bối cảnh, hình
            dán, đoạn hoạt hình) theo bố cục riêng — ảnh gốc của báo không xuất hiện trong video. Muốn dùng ảnh thật thì đính kèm ở hộp
            Tạo video.
          </small>
          {picks.length > 0 && (
            <div className="nt-picks">
              <div className="nt-sec">Ảnh mẫu để vẽ lại ({picks.length})</div>
              <div className="nt-ref-strip">
                {picks.map((u) => (
                  <div key={u} className="nt-ref">
                    <img src={u} alt="" referrerPolicy="no-referrer" />
                    <span className="nt-ref-tag no-cap">Vẽ lại</span>
                    <button className="nt-ref-x" title="Bỏ chọn" onClick={() => togglePick(u)}>
                      <Icon name="close" size={12} />
                    </button>
                  </div>
                ))}
              </div>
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
          <Icon name="news" size={16} /> {making ? 'Đang lấy ảnh mẫu…' : picks.length ? `Làm video tin này (vẽ lại ${picks.length} ảnh)` : 'Làm video tin này'}
        </button>
        <a className="btn" href={c.link} target="_blank" rel="noreferrer">
          <Icon name="ext" size={15} /> Đọc bài gốc
        </a>
      </div>
    </div>
  );
};

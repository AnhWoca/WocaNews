import React, { useMemo, useRef, useState } from 'react';
import { api, Json } from '../api';
import { fileName } from '../fileName';
import { Icon, SKILL_ICON } from '../Icons';
import { vn } from '../i18n';
import { fmtDur, fmtLong } from './Progress';
import { PostPanel } from './PostPanel';

/** Trong một skill: nhóm theo ngôn ngữ (vi → en → ar → hi → còn lại), mỗi nhóm mới nhất trước. */
const LANG_ORDER = ['vi', 'en', 'ar', 'hi'];
const byLang = (items: Json[]): Array<[string, Json[]]> => {
  const m = new Map<string, Json[]>();
  for (const x of items) m.set(x.country, [...(m.get(x.country) ?? []), x]);
  const rank = (c: string) => (LANG_ORDER.indexOf(c) + 1 || 99);
  return Array.from(m.entries())
    .sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]))
    .map(([c, xs]) => [c, xs.sort((a, b) => b.mtime - a.mtime)] as [string, Json[]]);
};

const mb = (b: number) => `${(b / 1e6).toFixed(1)} MB`;
const when = (t: number) => new Date(t * 1000).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }) + ' ' + new Date(t * 1000).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

/** Thư viện các video đã hoàn thành: thống kê, lọc theo skill/nước/phong cách, tìm kiếm, nhóm theo skill. */
export const Library: React.FC<{
  items: Json[];
  skills: Json[];
  onOpenProject: (name: string, type: string) => void;
  onNew: () => void;
  onChanged?: () => void;
  notify?: (m: string, err?: boolean) => void;
}> = ({ items, skills, onOpenProject, onNew, onChanged, notify }) => {
  const [skill, setSkill] = useState<string>('all');
  const [country, setCountry] = useState<string>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Json | null>(null);
  const [confirmDel, setConfirmDel] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const remove = async () => {
    if (!open) return;
    // dừng hẳn video để trình duyệt đóng kết nối đang đọc file (Windows khóa file đang mở → không chuyển được)
    const el = videoRef.current;
    if (el) {
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
    setDeleting(true);
    try {
      const r = await api.deleteVideo(open.file);
      notify?.(`Đã chuyển video vào thùng rác (${r.trash}) — có thể khôi phục`);
      setOpen(null);
      setConfirmDel(false);
      onChanged?.();
    } catch (e) {
      notify?.((e as Error).message, true);
    } finally {
      setDeleting(false);
    }
  };
  const countries = useMemo(() => Array.from(new Set(items.map((x) => x.country))), [items]);
  const shown = items.filter(
    (x) =>
      (skill === 'all' || x.type === skill) &&
      (country === 'all' || x.country === country) &&
      (!q || `${x.title} ${x.seoTitle} ${x.project}`.toLowerCase().includes(q.toLowerCase())),
  );
  const totalDur = items.reduce((a, x) => a + (x.duration || 0), 0);
  const projects = new Set(items.map((x) => x.project));
  const machine = Array.from(projects).reduce((a: number, p) => a + (items.find((x) => x.project === p)?.totalSecs || 0), 0);
  const groups = skills.filter((s) => shown.some((x) => x.type === s.id));
  const skillOf = (id: string) => skills.find((s) => s.id === id) ?? { id, name: id, short: id };

  return (
    <>
      <header className="top">
        <div>
          <div className="crumb">WocaNews</div>
          <h1 className="ttl" style={{ marginTop: 2 }}>Thư viện video</h1>
        </div>
        <div className="grow" />
        <button className="btn primary" onClick={onNew}>
          <Icon name="plus" size={16} stroke={2.6} /> Tạo video mới
        </button>
      </header>
      <div className="scroll">
        <div className="page">
          <div className="stats">
            <div className="stat">
              <span>Video đã hoàn thành</span>
              <b>{items.length}</b>
            </div>
            <div className="stat">
              <span>Tổng thời lượng</span>
              <b>{fmtLong(totalDur)}</b>
            </div>
            <div className="stat">
              <span>Dự án</span>
              <b>{projects.size}</b>
            </div>
            <div className="stat">
              <span>Thời gian máy đã chạy</span>
              <b>{fmtLong(machine)}</b>
            </div>
          </div>

          <div className="lib-tools">
            <div className="seg">
              <button className={skill === 'all' ? 'on' : ''} onClick={() => setSkill('all')}>
                Tất cả
              </button>
              {skills.filter((s) => items.some((x) => x.type === s.id)).map((s) => (
                <button key={s.id} className={skill === s.id ? 'on' : ''} onClick={() => setSkill(s.id)}>
                  {s.short}
                </button>
              ))}
            </div>
            <select value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="all">Mọi ngôn ngữ</option>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {vn('country', c)}
                </option>
              ))}
            </select>
            <div className="grow" />
            <label className="search">
              <Icon name="search" size={16} />
              <input value={q} placeholder="Tìm theo tên, tiêu đề…" onChange={(e) => setQ(e.target.value)} />
            </label>
          </div>

          {!items.length && (
            <div className="card empty-state">
              <div className="big-icon">
                <Icon name="film" size={30} />
              </div>
              <b style={{ color: 'var(--ink)', fontSize: 16 }}>Chưa có video nào</b>
              <span>Tạo video đầu tiên: dán link bài báo hoặc mô tả ngắn sự kiện, còn lại để WocaNews lo.</span>
              <button className="btn primary" onClick={onNew}>
                <Icon name="plus" size={16} /> Tạo video mới
              </button>
            </div>
          )}

          {groups.map((g) => (
            <section key={g.id} className="lib-group">
              <div className="lib-group-h">
                <span className="skill-badge" style={{ background: `var(--skill-${g.id})` }}>
                  <Icon name={SKILL_ICON[g.id]} size={13} /> {g.name}
                </span>
                <span className="muted">{shown.filter((x) => x.type === g.id).length} video</span>
              </div>
              {byLang(shown.filter((x) => x.type === g.id)).map(([lang, vids]) => (
              <div key={lang} className="lang-block">
              <div className="lang-h">
                {vn('country', lang)} <span className="muted">· {vids.length} video</span>
              </div>
              <div className="vgrid">
                {vids.map((x) => (
                    <button key={x.file} className="vcard" onClick={() => setOpen(x)}>
                      <div className="vthumb" style={{ backgroundImage: `url(${x.thumb}&v=${Math.round(x.mtime)})` }}>
                        <span className="skill-badge" style={{ background: `var(--skill-${x.type})` }}>
                          {vn('country', x.country)}
                        </span>
                        <span className="dur">{fmtDur(x.duration)}</span>
                        <span className="play">
                          <span>
                            <Icon name="play" size={22} />
                          </span>
                        </span>
                      </div>
                      <div className="vinfo">
                        <span className="vtitle">{x.seoTitle || x.title}</span>
                        <span className="vmeta">
                          <span className="chip">{vn('style', x.style)}</span>
                          <span>{when(x.mtime)}</span>
                        </span>
                      </div>
                    </button>
                  ))}
              </div>
              </div>
              ))}
            </section>
          ))}
        </div>
      </div>

      {open && (
        <div className="modal player-modal" onClick={() => { setOpen(null); setConfirmDel(false); }}>
          <div className="dialog" onClick={(e) => e.stopPropagation()}>
            <PostPanel file={open.file} notify={notify} />
            {deleting ? <div className="video-off" /> : <video ref={videoRef} src={open.url} controls autoPlay />}
            <div className="player-side">
              <div className="row">
                <span className="skill-badge" style={{ background: `var(--skill-${open.type})` }}>
                  {skillOf(open.type).name}
                </span>
                <div className="grow" />
                <button className="icon-btn" onClick={() => setOpen(null)}>
                  <Icon name="close" />
                </button>
              </div>
              <h2 className="ps-title">{open.seoTitle || open.title}</h2>
              <div className="kv">
                <span>Dự án</span>
                <span>{open.title}</span>
                <span>Ngôn ngữ</span>
                <span>{vn('country', open.country)}</span>
                <span>Phong cách</span>
                <span>{vn('style', open.style)}</span>
                <span>Thời lượng</span>
                <span>{fmtDur(open.duration)}</span>
                <span>Dung lượng</span>
                <span>{mb(open.size)}</span>
                <span>Máy đã chạy</span>
                <span>{fmtLong(open.totalSecs)} (cả dự án)</span>
                <span>Xuất lúc</span>
                <span>{when(open.mtime)}</span>
              </div>
              <div className="actions">
                <a className="btn primary span-2" href={open.url} download={fileName(open.seoTitle || open.title, 'mp4')}>
                  <Icon name="download" size={16} /> Tải video
                </a>
                {open.thumbnail && (
                  <a className="btn" href={open.thumbnail} download={fileName(open.seoTitle || open.title, 'jpg', 'anh thu nho')}>
                    <Icon name="download" size={16} /> Ảnh thu nhỏ 16:9
                  </a>
                )}
                {open.cover && (
                  <a className="btn" href={open.cover} download={fileName(open.seoTitle || open.title, 'jpg', 'anh bia')}>
                    <Icon name="download" size={16} /> Ảnh bìa 9:16
                  </a>
                )}
                <a className="btn" href={open.report} target="_blank" rel="noreferrer">
                  <Icon name="doc" size={16} /> Báo cáo
                </a>
                <button className="btn" onClick={() => onOpenProject(open.project, open.type)}>
                  <Icon name="folder" size={16} /> Mở dự án
                </button>
              </div>
              <div className="ps-sep" />
              <button className="btn danger full" onClick={() => setConfirmDel(true)}>
                <Icon name="trash" size={16} /> Xóa video
              </button>
              {confirmDel && (
                <div className="confirm">
                  <b>Xóa video này khỏi thư viện?</b>
                  <span className="muted">
                    {open.file.includes('/final.mp4')
                      ? 'Chuyển cả thư mục kết quả của ngôn ngữ này (video, ảnh thu nhỏ, phụ đề, tiêu đề/mô tả, báo cáo) vào thùng rác output/_trash.'
                      : 'Chuyển video và ảnh thu nhỏ/ảnh bìa/báo cáo đi kèm vào thùng rác output/_trash.'}{' '}
                    Dự án và kịch bản vẫn giữ nguyên, có thể xuất lại.
                  </span>
                  <div className="actions">
                    <button className="btn" onClick={() => setConfirmDel(false)} disabled={deleting}>
                      Hủy
                    </button>
                    <button className="btn danger-solid" onClick={remove} disabled={deleting}>
                      {deleting ? 'Đang xóa…' : 'Xóa'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

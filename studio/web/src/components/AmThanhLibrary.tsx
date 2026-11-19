import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api, Json } from '../api';
import { Icon } from '../Icons';

const fmt = (s?: number | null) => (s == null ? '' : s < 60 ? `${s.toFixed(s < 10 ? 1 : 0)} s` : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);

/** Trang "Thư Viện Âm Thanh": hiệu ứng (Kenney) + nhạc nền (FreePD), CHỈ CC0 — nghe thử, ★ ưu tiên (nhạc ★ được chọn làm nhạc nền). */
export const AmThanhLibrary: React.FC<{ notify: (m: string, err?: boolean) => void }> = ({ notify }) => {
  const [items, setItems] = useState<Json[] | null>(null);
  const [fav, setFav] = useState<string[]>([]);
  const [tab, setTab] = useState<'sfx' | 'music'>('sfx');
  const [group, setGroup] = useState('all');
  const [q, setQ] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);
  const [playing, setPlaying] = useState('');
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    api
      .amthanh()
      .then((r) => (setItems(r.items), setFav(r.fav ?? [])))
      .catch((e) => notify((e as Error).message, true));
    return () => audio.current?.pause();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const key = tab === 'sfx' ? 'kindVi' : 'group';
  const groups = useMemo(() => Array.from(new Set((items ?? []).filter((x) => x.type === tab).map((x) => x[key]))).sort(), [items, tab, key]);
  const shown = (items ?? []).filter(
    (x) =>
      x.type === tab &&
      (group === 'all' || x[key] === group) &&
      (!onlyFav || fav.includes(x.id)) &&
      (!q.trim() || `${x.name} ${x.group} ${x.kindVi ?? ''} ${x.id}`.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const play = (x: Json) => {
    audio.current?.pause();
    if (playing === x.id) return setPlaying('');
    const a = new Audio(x.url);
    audio.current = a;
    a.onended = () => setPlaying('');
    a.play().then(() => setPlaying(x.id), () => notify('Không phát được', true));
  };
  const toggleFav = async (x: Json) => {
    try {
      const r = await api.amthanhFav(x.id, !fav.includes(x.id));
      setFav(r.fav);
    } catch (e) {
      notify((e as Error).message, true);
    }
  };
  const nFavMusic = fav.filter((f) => f.startsWith('music:')).length;
  return (
    <>
      <header className="top">
        <div>
          <div className="crumb">WocaNews</div>
          <h1 className="ttl" style={{ marginTop: 2 }}>Thư viện âm thanh</h1>
        </div>
      </header>
      <div className="scroll">
        <div className="page">
          <div className="card at-head">
            <div className="row wrap">
              <div className="seg">
                {(
                  [
                    ['sfx', 'Hiệu ứng'],
                    ['music', 'Nhạc nền'],
                  ] as const
                ).map(([k, l]) => (
                  <button key={k} className={tab === k ? 'on' : ''} onClick={() => (setTab(k), setGroup('all'))}>
                    {l} {items ? (items ?? []).filter((x) => x.type === k).length : ''}
                  </button>
                ))}
              </div>
              <select value={group} onChange={(e) => setGroup(e.target.value)}>
                <option value="all">{tab === 'sfx' ? 'Mọi nhóm' : 'Mọi thể loại'}</option>
                {groups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <input className="grow" value={q} placeholder="Tìm theo tên…" onChange={(e) => setQ(e.target.value)} />
              <label className="field inline check">
                <input type="checkbox" checked={onlyFav} onChange={(e) => setOnlyFav(e.target.checked)} /> Chỉ ★
              </label>
            </div>
            <small className="muted no-cap">
              Chỉ nguồn CC0 (Kenney, FreePD) — dùng tự do kể cả kiếm tiền, không cần ghi công, không lo gậy bản quyền.{' '}
              {tab === 'music' ? (nFavMusic ? `${nFavMusic} bài ★ — video mới chọn nhạc nền trong các bài này.` : 'Bấm ★ để video mới ưu tiên dùng bài đó làm nhạc nền.') : 'Hiệu ứng ★ được gợi ý trước khi tạo hoạt cảnh mới.'}
            </small>
          </div>
          {!items && <div className="empty-state">Đang tải…</div>}
          <div className="at-list">
            {shown.slice(0, 300).map((x) => (
              <div key={x.id} className={'at-row' + (playing === x.id ? ' on' : '')}>
                <button className="icon-btn at-play" title="Nghe thử" onClick={() => play(x)}>
                  <Icon name={playing === x.id ? 'close' : 'play'} size={14} />
                </button>
                <span className="grow no-cap">
                  <b>{x.name}</b>
                  <small className="muted">
                    {x.group}
                    {x.kindVi ? ` · ${x.kindVi}` : ''} · {fmt(x.secs)}
                  </small>
                </span>
                <span className="chip approved at-lic">{x.license}</span>
                <button className={'icon-btn at-fav' + (fav.includes(x.id) ? ' on' : '')} title="Ưu tiên" onClick={() => toggleFav(x)}>
                  ★
                </button>
              </div>
            ))}
            {items && shown.length > 300 && <div className="muted no-cap">Đang hiện 300/{shown.length} — gõ tìm để lọc thêm.</div>}
            {items && !shown.length && <div className="empty-state">Không có âm thanh nào.</div>}
          </div>
        </div>
      </div>
    </>
  );
};

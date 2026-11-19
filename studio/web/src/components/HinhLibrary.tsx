import React, { useEffect, useMemo, useState } from 'react';
import { api, Json } from '../api';
import { Icon } from '../Icons';
import { Illustration } from '../../../src/kids/icons';
import { BoilContext } from '../../../src/components/Piece';
import { STYLES, StyleContext } from '../../../src/styles';

type Filter = 'pending' | 'kept' | 'dropped' | 'all';
const FILTERS: [Filter, string][] = [
  ['pending', 'Chờ duyệt'],
  ['kept', 'Đã giữ'],
  ['dropped', 'Đã bỏ'],
  ['all', 'Tất cả'],
];
const STYLE_NAMES: [string, string][] = [
  ['cutout', 'Cắt giấy'],
  ['kawaii', 'Dễ thương'],
  ['mascot', 'Linh vật'],
];

/** Một hình vẽ bằng code (khung 200x200), tô theo style đang chọn. */
const Pic: React.FC<{ it: Json; style: string }> = ({ it, style }) => (
  <StyleContext.Provider value={STYLES[style as 'cutout'] ?? STYLES.cutout}>
    <BoilContext.Provider value={0}>
      <svg viewBox="-10 -10 220 220" className="hinh-svg">
        <Illustration icon={it.icon} art={it.art} k={'hl' + it.id} />
      </svg>
    </BoilContext.Provider>
  </StyleContext.Provider>
);

/** Trang "Thư Viện Hình": hình vẽ từ video từ vựng → bấm Giữ để các skill khác (quay thật, thu âm, tin tức) dùng làm hình dán. */
export const HinhLibrary: React.FC<{ notify: (m: string, err?: boolean) => void }> = ({ notify }) => {
  const [items, setItems] = useState<Json[] | null>(null);
  const [filter, setFilter] = useState<Filter>('pending');
  const [q, setQ] = useState('');
  const [style, setStyle] = useState<string>('cutout');
  const [busy, setBusy] = useState(false);
  const load = () => api.hinh().then((r) => setItems(r.items)).catch((e) => notify((e as Error).message, true));
  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const counts = useMemo(() => {
    const c: Record<string, number> = { pending: 0, kept: 0, dropped: 0, all: 0 };
    (items ?? []).forEach((x) => {
      c[x.status] = (c[x.status] ?? 0) + 1;
      c.all += 1;
    });
    return c;
  }, [items]);
  useEffect(() => {
    if (items && filter === 'pending' && counts.pending === 0) setFilter('kept');
  }, [items]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = (items ?? []).filter((x) => {
    if (filter !== 'all' && x.status !== filter) return false;
    const s = q.trim().toLowerCase();
    return !s || `${x.id} ${x.vi ?? ''} ${x.en ?? ''} ${x.word ?? ''}`.toLowerCase().includes(s);
  });

  const setStatus = async (it: Json, status: string) => {
    try {
      const r = await api.hinhSet(it.id, { status });
      setItems((xs) => (xs ?? []).map((x) => (x.id === it.id ? r : x)));
    } catch (e) {
      notify((e as Error).message, true);
    }
  };
  const rename = async (it: Json, vi: string) => {
    if (vi.trim() === (it.vi ?? '')) return;
    try {
      const r = await api.hinhSet(it.id, { status: it.status, vi });
      setItems((xs) => (xs ?? []).map((x) => (x.id === it.id ? r : x)));
    } catch (e) {
      notify((e as Error).message, true);
    }
  };
  const sync = async () => {
    setBusy(true);
    try {
      const r = await api.hinhSync();
      await load();
      notify(r.added ? `Đã thêm ${r.added} hình mới` : 'Không có hình mới');
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <header className="top">
        <div>
          <div className="crumb">WocaNews</div>
          <h1 className="ttl" style={{ marginTop: 2 }}>Thư viện hình</h1>
        </div>
        <div className="grow" />
        <button className="btn" disabled={busy} onClick={sync} title="Gom hình mới từ mọi dự án từ vựng">
          <Icon name="refresh" size={15} /> {busy ? 'Đang gom…' : 'Gom hình mới'}
        </button>
      </header>
      <div className="scroll">
        <div className="page">
          <p className="hinh-intro">
            Hình vẽ bằng code từ các video học từ vựng. Hình <b>Đã Giữ</b> được Claude dùng làm hình dán, thẻ thông tin và ảnh bìa
            ở skill quay thật, thu âm, tin tức — chỉ khi lời nói nhắc đúng vật đó. Mỗi lần dựng video từ vựng, hình mới tự vào mục Chờ Duyệt.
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
              {STYLE_NAMES.map(([s, l]) => (
                <button key={s} className={style === s ? 'on' : ''} onClick={() => setStyle(s)}>
                  {l}
                </button>
              ))}
            </div>
            <div className="search">
              <Icon name="search" size={15} />
              <input placeholder="Tìm hình (táo, mango…)" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
          {!items ? (
            <div className="empty-state">Đang tải…</div>
          ) : !shown.length ? (
            <div className="empty-state">{filter === 'pending' ? 'Không có hình chờ duyệt' : 'Chưa có hình'}</div>
          ) : (
            <div className="hinh-grid">
              {shown.map((it) => (
                <div key={it.id} className={'hinh-card ' + it.status}>
                  <Pic it={it} style={style} />
                  <input
                    className="hinh-name no-cap"
                    defaultValue={it.vi || ''}
                    placeholder={it.en || it.id}
                    title="Tên tiếng Việt (Claude dựa vào tên này để chọn hình)"
                    onBlur={(e) => rename(it, e.target.value)}
                  />
                  <small className="no-cap" title={`Từ: ${(it.from ?? []).join(', ')}`}>
                    {it.id} · {it.kind === 'icon' ? 'vẽ sẵn' : 'Claude vẽ'}
                  </small>
                  <div className="hinh-act">
                    {it.status !== 'kept' && (
                      <button className="btn small primary" onClick={() => setStatus(it, 'kept')}>
                        <Icon name="check" size={14} /> Giữ
                      </button>
                    )}
                    {it.status !== 'dropped' && (
                      <button className="btn small" onClick={() => setStatus(it, 'dropped')}>
                        <Icon name="close" size={14} /> Bỏ
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

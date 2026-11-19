import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Player } from '@remotion/player';
import { AbsoluteFill, Audio, Sequence, useCurrentFrame } from 'remotion';
import { api, Json } from '../api';
import { Icon } from '../Icons';
import { CutsceneLayer } from '../../../src/news/Cutscenes';
import { BoilContext } from '../../../src/components/Piece';
import { SceneLibContext } from '../../../src/components/SceneDraw';
import { STYLES, StyleContext } from '../../../src/styles';

type Filter = 'all' | 'builtin' | 'kept' | 'pending' | 'dropped';
const FILTERS: [Filter, string][] = [
  ['all', 'Tất cả'],
  ['builtin', 'Vẽ sẵn'],
  ['kept', 'Đã giữ'],
  ['pending', 'Chờ duyệt'],
  ['dropped', 'Đã bỏ'],
];
const ST_VI: Record<string, string> = { kept: 'Đã giữ', pending: 'Chờ duyệt', dropped: 'Đã bỏ' };
const sfxUrl = (id: string) => '/am-thanh/sfx-kenney/' + id.slice(4).split('/').map(encodeURIComponent).join('/');

/** Composition xem thử trong Player: hoạt cảnh + âm thanh (CC0) đúng mốc. */
const HCPreview: React.FC<{ tpl: string; spec: Json | null; sfx: Json[]; dur: number; sceneLib: Json }> = ({ tpl, spec, sfx, dur, sceneLib }) => {
  const frame = useCurrentFrame();
  return (
    <StyleContext.Provider value={STYLES.cutout}>
      <SceneLibContext.Provider value={sceneLib ?? {}}>
        <BoilContext.Provider value={0}>
          <AbsoluteFill style={{ background: '#111' }}>
            <CutsceneLayer cuts={[{ start: 0, end: dur, tpl, spec }]} frame={frame} W={1080} H={1920} label="Minh họa" />
            {sfx.map((e, i) => (
              <Sequence key={i} from={Math.max(0, e.f)} durationInFrames={45}>
                <Audio src={sfxUrl(e.id)} volume={Math.min(1, 0.7 * (e.gain ?? 1))} />
              </Sequence>
            ))}
          </AbsoluteFill>
        </BoilContext.Provider>
      </SceneLibContext.Provider>
    </StyleContext.Provider>
  );
};

/** Trang "Thư Viện Hoạt Cảnh": đoạn hoạt hình minh họa chen vào tin — xem thử, tạo mới từ mô tả (Claude), Giữ / Bỏ. */
export const HoatCanhLibrary: React.FC<{ notify: (m: string, err?: boolean) => void }> = ({ notify }) => {
  const [data, setData] = useState<Json | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [sel, setSel] = useState<string>('missile_strike');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | null>(null);
  const load = async () => {
    try {
      const d = await api.hoatcanh();
      setData(d);
      return d;
    } catch (e) {
      notify((e as Error).message, true);
      return null;
    }
  };
  useEffect(() => {
    load();
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const items: Json[] = data?.items ?? [];
  const running = (data?.jobs ?? []).find((j: Json) => j.status === 'running');
  const shown = items.filter((x) => (filter === 'all' ? x.status !== 'dropped' || x.builtin : filter === 'builtin' ? x.builtin : !x.builtin && x.status === filter));
  const cur = items.find((x) => x.id === sel) ?? items[0];
  const dur = cur ? Math.round((cur.secs ?? 3) * 30) + 8 : 100;
  const counts = useMemo(() => {
    const c: Record<string, number> = { pending: 0, kept: 0, dropped: 0, builtin: 0 };
    items.forEach((x) => (x.builtin ? (c.builtin += 1) : (c[x.status] = (c[x.status] ?? 0) + 1)));
    return c;
  }, [items]);

  const create = async () => {
    if (desc.trim().length < 4) return notify('Mô tả hoạt cảnh dài hơn chút (vd: tàu ngầm nổi lên bắn pháo hoa)', true);
    setBusy(true);
    try {
      await api.hoatcanhCreate(desc.trim());
      notify('Claude đang vẽ hoạt cảnh (khoảng 1 phút)…');
      await load();
      timer.current = window.setInterval(async () => {
        const d = await load();
        const j = (d?.jobs ?? []).slice(-1)[0];
        if (j && j.status !== 'running') {
          if (timer.current) window.clearInterval(timer.current);
          timer.current = null;
          setBusy(false);
          if (j.status === 'done' && j.id_new) {
            setSel(j.id_new);
            setFilter('pending');
            setDesc('');
            notify('Đã tạo hoạt cảnh — xem thử rồi bấm Giữ');
          } else notify('Chưa tạo được: ' + (j.msg || 'lỗi'), true);
        }
      }, 3000);
    } catch (e) {
      notify((e as Error).message, true);
      setBusy(false);
    }
  };
  const setStatus = async (status: string) => {
    if (!cur) return;
    try {
      await api.hoatcanhSet(cur.id, status);
      await load();
      notify(status === 'kept' ? 'Đã giữ — video sau sẽ dùng được hoạt cảnh này' : status === 'delete' ? 'Đã xóa' : 'Đã bỏ');
      if (status === 'delete') setSel('missile_strike');
    } catch (e) {
      notify((e as Error).message, true);
    }
  };

  return (
    <>
      <header className="top">
        <div>
          <div className="crumb">WocaNews</div>
          <h1 className="ttl" style={{ marginTop: 2 }}>Thư viện hoạt cảnh</h1>
        </div>
      </header>
      <div className="scroll">
        <div className="page hc-page">
          <div className="card hc-new">
            <div className="row wrap" style={{ alignItems: 'flex-start' }}>
              <textarea rows={2} className="grow" value={desc} placeholder="Mô tả hoạt cảnh muốn tạo — vd: Tàu ngầm nổi lên khỏi mặt biển rồi bắn pháo hoa, cá nhảy lên hoảng hốt" onChange={(e) => setDesc(e.target.value)} disabled={busy} />
              <button className="btn primary" disabled={busy || !!running} onClick={create}>
                <Icon name="sparkle" size={16} /> {busy || running ? 'Đang vẽ…' : 'Tạo thử'}
              </button>
            </div>
            <small className="muted no-cap">Claude viết “công thức hoạt cảnh”, hệ thống vẽ bằng code (cắt giấy, hài nhẹ) + hiệu ứng âm thanh CC0. Tốn 1 lượt Claude. Hoạt cảnh tạo trong lúc viết tin cũng tự vào đây (Chờ duyệt).</small>
          </div>
          <div className="hc-body">
            <div className="hc-list">
              <div className="seg hc-filters">
                {FILTERS.map(([k, l]) => (
                  <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>
                    {l}
                    {k !== 'all' && counts[k] ? ` ${counts[k]}` : ''}
                  </button>
                ))}
              </div>
              {shown.map((x) => (
                <button key={x.id} className={'hc-item' + (cur?.id === x.id ? ' on' : '')} onClick={() => setSel(x.id)}>
                  <span className="grow no-cap">
                    <b>{x.vi || x.id}</b>
                    <small className="muted">
                      {x.id} · {x.secs}s · {x.source}
                    </small>
                  </span>
                  <span className={'chip ' + (x.builtin ? '' : x.status === 'kept' ? 'approved' : x.status === 'pending' ? 'draft' : 'err')}>{x.builtin ? 'Vẽ sẵn' : ST_VI[x.status]}</span>
                </button>
              ))}
              {!shown.length && <div className="empty-state">Không có hoạt cảnh nào.</div>}
            </div>
            {cur && (
              <div className="hc-view">
                <div className="hc-player">
                  <Player
                    key={cur.id + (cur.created ?? '')}
                    component={HCPreview as unknown as React.FC<Record<string, unknown>>}
                    inputProps={{ tpl: cur.id, spec: cur.spec ?? null, sfx: (cur.spec?.sfx ?? cur.sfx ?? []) as Json[], dur, sceneLib: data?.sceneLib ?? {} }}
                    durationInFrames={dur}
                    fps={30}
                    compositionWidth={1080}
                    compositionHeight={1920}
                    style={{ width: '100%', height: '100%' }}
                    controls
                    loop
                    autoPlay
                    numberOfSharedAudioTags={14}
                  />
                </div>
                <div className="hc-info no-cap">
                  <b>{cur.vi || cur.id}</b>
                  {cur.desc && <div className="muted">Mô tả: {cur.desc}</div>}
                  {(cur.kw ?? []).length > 0 && <div className="muted">Tự chọn khi tin nói về: {cur.kw.join(', ')}</div>}
                  <div className="muted">
                    Âm thanh: {(cur.spec?.sfx ?? cur.sfx ?? []).length} hiệu ứng Kenney (CC0)
                  </div>
                  {(cur.warn ?? []).map((w: string, i: number) => (
                    <div key={i} className="hc-warn">⚠ {w}</div>
                  ))}
                  {!cur.builtin && (
                    <div className="actions">
                      {cur.status !== 'kept' && (
                        <button className="btn primary" onClick={() => setStatus('kept')}>
                          <Icon name="check" size={16} /> Giữ
                        </button>
                      )}
                      {cur.status !== 'dropped' && (
                        <button className="btn" onClick={() => setStatus('dropped')}>
                          Bỏ
                        </button>
                      )}
                      <button className="btn danger" onClick={() => setStatus('delete')}>
                        <Icon name="trash" size={16} /> Xóa
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

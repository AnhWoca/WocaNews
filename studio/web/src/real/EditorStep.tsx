import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Player, PlayerRef } from '@remotion/player';
import type { Shared } from '../App';
import { api, Json } from '../api';
import { Icon } from '../Icons';
import { VoiceStory } from '../../../src/voice/VoiceStory';
import { BanTin } from '../../../src/news/BanTin';
import { FAMILIES, ItemOv, Overrides, weightsOf } from '../../../src/real/edit';

/**
 * Tab "Tinh Chỉnh": sửa tay các "sạn" còn sót sau khi dựng tự động — chữ, font, độ đậm, màu, vị trí, cỡ, thời gian,
 * ẩn/hiện, thêm chữ mới, ghi chú cho Claude. Chỉ ghi lớp chỉnh tay (overrides.json); "Xuất video" render lại (~1 phút).
 */
const STICKERS = ['fire', 'star', 'heart', 'check', 'cross', 'bulb', 'money', 'up', 'down', 'warning', 'thumb', 'clock', 'rocket', 'question', 'exclaim', 'laugh', 'sparkle', 'target', 'book', 'phone', 'brain', 'water', 'sun', 'house', 'tree', 'mountain', 'wave', 'rain', 'wind', 'snowflake', 'lightning', 'car', 'plane', 'leaf', 'flower', 'thermo', 'umbrella'];
const COLORS = ['#FFFFFF', '#111111', '#FFD23F', '#FF5A36', '#E8364F', '#2FBF71', '#4C8DF0', '#7357F0', '#14A39A'];
const KIND: Record<string, string> = { em: 'Chữ nhấn', tx: 'Chữ thêm', st: 'Hình dán', hook: 'Câu mở đầu', subs: 'Phụ đề', bt: 'Đồ họa' };
const TPL_VI: Record<string, string> = { title: 'Tiêu đề động', counter: 'Bộ đếm số', steps: 'Danh sách bước', compare: 'Trước/sau', quote: 'Trích dẫn', bars: 'Thanh so sánh', icons: 'Cụm biểu tượng', chat: 'Ô chat', terminal: 'Cửa sổ lệnh', phones: 'Thẻ điện thoại', cta: 'Kêu gọi bình luận', hud: 'Bảng hiệu ứng' };
const PANEL_H: Record<string, number> = { hud: 200, title: 260, counter: 280, chat: 300, icons: 330, compare: 330, steps: 380, bars: 380, quote: 360, terminal: 360 };

type El = { id: string; kind: 'em' | 'tx' | 'st' | 'hook' | 'subs' | 'bt'; label: string; start: number; end: number; x: number; y: number; w: number; h: number; size: number; hidden: boolean; edited: boolean; v: Json };

const tc = (f: number, fps: number) => {
  const s = f / fps;
  return `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`;
};
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

/** Danh sách thành phần chỉnh được (đã trộn lớp chỉnh tay, KỂ CẢ thành phần đang ẩn). */
function elementsOf(p: Json, ov: Overrides, frame = 0): El[] {
  const it = ov.items ?? {};
  const W = p.width;
  const out: El[] = [];
  const textBox = (text: string, size: number) => ({ w: Math.min(W * 0.95, text.length * size * 0.62 + size * 0.72), h: size * 1.45 });
  (p.emphasis ?? []).forEach((e: Json, i: number) => {
    const id = `em${i}`;
    const v = { ...e, ...(it[id] ?? {}) };
    out.push({ id, kind: 'em', label: v.text, start: v.start, end: v.end, x: v.x, y: v.y, size: v.size, ...textBox(v.text, v.size), hidden: !!v.hidden, edited: !!it[id], v });
  });
  (ov.added ?? []).forEach((a) => {
    const v = { ...a, ...(it[a.id] ?? {}) };
    out.push({ id: a.id, kind: 'tx', label: v.text, start: v.start, end: v.end, x: v.x, y: v.y, size: v.size, ...textBox(v.text, v.size), hidden: !!v.hidden, edited: true, v });
  });
  (p.stickers ?? []).forEach((s: Json, i: number) => {
    const id = `st${i}`;
    const v = { ...s, ...(it[id] ?? {}) };
    out.push({ id, kind: 'st', label: `Hình ${v.name}`, start: v.start, end: v.end, x: v.x, y: v.y, size: v.size, w: v.size, h: v.size, hidden: !!v.hidden, edited: !!it[id], v });
  });
  if (p.hook) {
    const v = { ...p.hook, ...(it.hook ?? {}) };
    const lines = Math.max(1, Math.ceil((v.text.length * v.size * 0.58) / (W * 0.86)));
    const hw = lines > 1 ? W * 0.8 : Math.min(W * 0.86, v.text.length * v.size * 0.56 + v.size * 0.6);
    out.push({ id: 'hook', kind: 'hook', label: v.text, start: v.start, end: v.end, x: v.x ?? W / 2, y: v.y, size: v.size, w: hw, h: lines * v.size * 1.42, hidden: !!v.hidden, edited: !!it.hook, v });
  }
  (p.beats ?? []).forEach((b: Json, i: number) => {
    const id = `bt${i}`;
    const o = it[id] ?? {};
    const v = { ...b, ...o, data: { ...b.data } };
    const main = o.text ?? b.data?.text ?? b.data?.title ?? b.data?.label ?? b.data?.keyword ?? '';
    v.text = main;
    const full = v.mode === 'full';
    out.push({ id, kind: 'bt', label: `${TPL_VI[v.tpl] ?? v.tpl}${full ? ' (toàn khung)' : ''}: ${main}`, start: v.start, end: v.end, x: W / 2, y: full ? p.height * 0.42 : v.y,
      size: full ? 0 : PANEL_H[v.tpl] ?? 320, w: full ? W * 0.9 : W * 0.78, h: full ? p.height * 0.62 : PANEL_H[v.tpl] ?? 320, hidden: !!v.hidden, edited: !!it[id], v });
  });
  {
    const v = { y: p.subY, size: p.subSize, ...(it.subs ?? {}) };
    const sz = p.safeZone;
    // đang có màn đồ họa toàn khung → phụ đề tự xuống 80% chiều cao (khung chọn phải khớp chỗ hiện thật)
    const onFull = (p.beats ?? []).some((b: Json) => b.mode === 'full' && !(it[`bt${(p.beats ?? []).indexOf(b)}`] ?? {}).hidden && frame >= b.start && frame < b.end);
    out.push({ id: 'subs', kind: 'subs', label: 'Phụ đề (toàn video)', start: 0, end: p.durationInFrames, x: onFull ? W / 2 : v.x ?? W / 2, y: onFull ? p.height * 0.8 : v.y, size: v.size, w: W * (1 - sz.left - sz.right), h: v.size * 1.4, hidden: !!v.hidden, edited: !!it.subs, v });
  }
  return out;
}

export const EditorStep: React.FC<{ s: Shared; d: Json }> = ({ s, d }) => {
  const pv = d.preview;
  const [base, setBase] = useState<Json>(null);
  const [ov, setOv] = useState<Overrides>({});
  const [savedJson, setSavedJson] = useState('{}');
  const [versions, setVersions] = useState<string[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [showSafe, setShowSafe] = useState(true);
  const [showFace, setShowFace] = useState(false);
  const [filter, setFilter] = useState<'here' | 'all' | 'edited'>('all');
  const [q, setQ] = useState('');
  const [zoom, setZoom] = useState(1);
  const [wide, setWide] = useState(() => localStorage.getItem('aw.edwide') === '1');
  const stage = useRef<HTMLElement>(null);
  const ctrls = useRef<HTMLDivElement>(null);
  const [ctrlH, setCtrlH] = useState(44);
  const [stageH, setStageH] = useState(600);
  useEffect(() => localStorage.setItem('aw.edwide', wide ? '1' : '0'), [wide]);
  // khung xem tự co theo chiều cao còn trống của cột giữa
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setStageH(el.clientHeight);
      if (ctrls.current) setCtrlH(ctrls.current.offsetHeight);
    });
    if (ctrls.current) ro.observe(ctrls.current);
    ro.observe(el);
    setStageH(el.clientHeight);
    return () => ro.disconnect();
  }, [base]);
  const undo = useRef<string[]>([]);
  const redo = useRef<string[]>([]);
  const player = useRef<PlayerRef>(null);
  const drag = useRef<{ id: string; mode: 'move' | 'size'; px: number; py: number; x: number; y: number; size: number; snap: string } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  // nạp props bản xem trước + lớp chỉnh tay
  useEffect(() => {
    if (!pv) return;
    fetch(`${pv.props}?v=${pv.mtime}`)
      .then((r) => r.json())
      .then((p: Json) => {
        const P = pv.public;
        const fix = (x?: string | null) => (x ? `${P}${x}?v=${pv.mtime}` : x);
        const cover = p.cover ? { ...p.cover, photo: fix(p.cover.photo), titleFont: `${P}${p.cover.titleFont}` } : null;
        setBase({ ...p, video: p.video ? fix(p.video) : p.video, audio: fix(p.audio), font: `${P}${p.font}`, cover, fontBase: '/fonts/', shots: p.shots?.map((x: { image?: string | null }) => ({ ...x, image: fix(x.image) })) });
      })
      .catch((e) => s.notify('Không đọc được bản xem trước: ' + e.message, true));
    api.realOverrides(d.name).then((r: Json) => {
      const o = r.overrides ?? {};
      setOv(o);
      setSavedJson(JSON.stringify(o));
      setVersions(r.versions ?? []);
    });
  }, [pv?.props, pv?.mtime]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const p = player.current;
    if (!p) return;
    const f = (e: { detail: { frame: number } }) => setFrame(e.detail.frame);
    const pl = () => setPlaying(true);
    const pa = () => setPlaying(false);
    p.addEventListener('frameupdate', f);
    p.addEventListener('play', pl);
    p.addEventListener('pause', pa);
    return () => {
      p.removeEventListener('frameupdate', f);
      p.removeEventListener('play', pl);
      p.removeEventListener('pause', pa);
    };
  }, [base]);

  const dirty = JSON.stringify(ov) !== savedJson;
  const els = useMemo(() => (base ? elementsOf(base, ov, frame) : []), [base, ov, frame]);
  const cur = els.find((e) => e.id === sel) ?? null;
  // chiều cao khung xem = cột giữa − thanh điều khiển − đệm (8+8) − khoảng cách (8) − viền an toàn (6)
  const VIEW_W = Math.max(120, Math.floor(((stageH - ctrlH - 30) * (base?.width ?? 1080)) / (base?.height ?? 1920)));
  const k = VIEW_W / (base?.width ?? 1080);

  const commit = useCallback(
    (next: Overrides) => {
      undo.current.push(JSON.stringify(ov));
      if (undo.current.length > 100) undo.current.shift();
      redo.current = [];
      setOv(next);
    },
    [ov],
  );
  const setItem = (id: string, patch: ItemOv, push = true) => {
    const n = clone(ov);
    n.items = n.items ?? {};
    const el = els.find((e) => e.id === id);
    if (el?.kind === 'tx') {
      n.added = (n.added ?? []).map((a) => (a.id === id ? { ...a, ...patch } : a));
    } else {
      n.items[id] = { ...(n.items[id] ?? {}), ...patch };
      for (const kk of Object.keys(n.items[id])) if ((n.items[id] as Json)[kk] === undefined) delete (n.items[id] as Json)[kk];
      if (!Object.keys(n.items[id]).length) delete n.items[id];
    }
    if (push) commit(n);
    else setOv(n);
  };
  const resetItem = (id: string) => {
    const n = clone(ov);
    if (n.items) delete n.items[id];
    commit(n);
  };
  const addText = () => {
    if (!base) return;
    const id = `tx-${Date.now().toString(36)}`;
    const n = clone(ov);
    // bắt đầu sớm hơn ~0,4 s để ở khung đang đứng chữ đã bật xong (khung đầu của hiệu ứng bật vào có cỡ 0 → trước đây tưởng không hiện)
    const st0 = Math.max(0, frame - Math.round(base.fps * 0.4));
    n.added = [...(n.added ?? []), { id, text: 'Chữ mới', x: base.width / 2, y: base.height * 0.3, size: 90, start: st0, end: Math.min(base.durationInFrames, st0 + base.fps * 2.5), bg: 'none', weight: 900 }];
    commit(n);
    setSel(id);
  };
  const removeAdded = (id: string) => {
    const n = clone(ov);
    n.added = (n.added ?? []).filter((a) => a.id !== id);
    if (n.items) delete n.items[id];
    commit(n);
    setSel(null);
  };
  const doUndo = () => {
    const x = undo.current.pop();
    if (x === undefined) return;
    redo.current.push(JSON.stringify(ov));
    setOv(JSON.parse(x));
  };
  const doRedo = () => {
    const x = redo.current.pop();
    if (x === undefined) return;
    undo.current.push(JSON.stringify(ov));
    setOv(JSON.parse(x));
  };
  const save = async () => {
    await api.realOverridesSave(d.name, ov);
    setSavedJson(JSON.stringify(ov));
    const r: Json = await api.realOverrides(d.name);
    setVersions(r.versions ?? []);
    s.notify('Đã lưu phần chỉnh tay');
  };
  const exportVideo = async () => {
    if (dirty) await save();
    const approved = /_approved$/.test(d.project.status ?? '');
    await s.runJob({ kind: 'real_build', style: base?.style, auto: !approved });
  };
  const seek = (f: number) => {
    player.current?.seekTo(Math.max(0, Math.min((base?.durationInFrames ?? 1) - 1, f)));
    setFrame(f);
  };

  // phím tắt: Space phát · ←/→ từng khung · Alt+mũi tên dịch 1px (Shift: 10px) · Delete ẩn · Ctrl+Z / Ctrl+Y
  const onKey = (e: React.KeyboardEvent) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.key === ' ') {
      e.preventDefault();
      player.current?.toggle();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) doRedo();
      else doUndo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      doRedo();
    } else if (e.key.startsWith('Arrow') && e.altKey && cur) {
      e.preventDefault();
      const st = e.shiftKey ? 10 : 1;
      const dx = e.key === 'ArrowLeft' ? -st : e.key === 'ArrowRight' ? st : 0;
      const dy = e.key === 'ArrowUp' ? -st : e.key === 'ArrowDown' ? st : 0;
      setItem(cur.id, cur.kind === 'bt' ? { y: Math.round(cur.y + dy) } : { x: Math.round(cur.x + dx), y: Math.round(cur.y + dy) });
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      seek(frame + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? base?.fps ?? 30 : 1));
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && cur) {
      e.preventDefault();
      setItem(cur.id, { hidden: !cur.hidden });
    }
  };

  // kéo để di chuyển / kéo góc để đổi cỡ; giữ Shift để bắt vào đường gióng (giữa khung, mép vùng an toàn)
  const onDown = (e: React.PointerEvent, el: El, mode: 'move' | 'size') => {
    e.stopPropagation();
    e.preventDefault();
    setSel(el.id);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    undo.current.push(JSON.stringify(ov));
    redo.current = [];
    drag.current = { id: el.id, mode, px: e.clientX, py: e.clientY, x: el.x, y: el.y, size: el.size, snap: '' };
  };
  const onMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g || !base) return;
    const el = els.find((x) => x.id === g.id);
    if (!el) return;
    const dx = (e.clientX - g.px) / k;
    const dy = (e.clientY - g.py) / k;
    if (g.mode === 'size' && el.kind !== 'bt') {
      const size = Math.max(16, Math.round(g.size * (1 + (dx + dy) / Math.max(120, (el.w + el.h) / 2))));
      setItem(g.id, { size }, false);
      return;
    }
    let x = Math.round(g.x + dx);
    let y = Math.round(g.y + dy);
    if (e.shiftKey) {
      const W = base.width;
      const H = base.height;
      const sz = base.safeZone;
      const gx = [W / 2, W * sz.left + el.w / 2, W * (1 - sz.right) - el.w / 2];
      const gy = [H / 2, H * sz.top + el.h / 2, H * (1 - sz.bottom) - el.h / 2];
      for (const v of gx) if (Math.abs(x - v) < 18 / k) x = Math.round(v);
      for (const v of gy) if (Math.abs(y - v) < 18 / k) y = Math.round(v);
    }
    if (el.kind === 'bt' && el.v.mode === 'full') return;
    setItem(g.id, el.kind === 'bt' ? { y } : { x, y }, false);
  };
  const onUp = () => {
    drag.current = null;
  };

  if (!pv) return <div className="card empty-state">Chưa có bản xem trước — sang bước 2 bấm “Tạo bản xem trước” rồi quay lại đây để tinh chỉnh.</div>;
  if (!base) return <div className="card empty-state">Đang tải…</div>;

  const W = base.width;
  const H = base.height;
  const sz = base.safeZone;
  const visible = els.filter((e) => frame >= e.start && frame < e.end);
  const list = els
    .filter((e) => (filter === 'here' ? frame >= e.start && frame < e.end : filter === 'edited' ? e.edited : true))
    .filter((e) => !q || e.label.toLowerCase().includes(q.toLowerCase()));
  const outSafe = (e: El) => e.x - e.w / 2 < W * sz.left - 1 || e.x + e.w / 2 > W * (1 - sz.right) + 1 || e.y - e.h / 2 < H * sz.top - 1 || e.y + e.h / 2 > H * (1 - sz.bottom) + 1;
  const face = base.face;
  const onFace = (e: El) =>
    !!face && e.kind !== 'subs' && !(e.x + e.w / 2 < face.x * W || e.x - e.w / 2 > (face.x + face.w) * W || e.y + e.h / 2 < face.y * H || e.y - e.h / 2 > (face.y + face.h) * H);
  const Comp = ((base as { shots?: unknown } | null)?.shots ? BanTin : VoiceStory) as unknown as React.FC<Record<string, unknown>>;
  const total = base.durationInFrames;
  const tracks: Array<[string, El['kind']]> = [['Đồ Họa', 'bt'], ['Câu Mở Đầu', 'hook'], ['Chữ Nhấn', 'em'], ['Chữ Thêm', 'tx'], ['Hình Dán', 'st']];
  const v = cur?.v ?? {};

  return (
    <div className={'ed' + (wide ? ' wide' : '')} tabIndex={0} onKeyDown={onKey}>
      {/* thanh trên */}
      <div className="ed-top">
        <span className={'chip ' + (dirty ? 'draft' : 'approved')}>{dirty ? 'Chưa lưu' : 'Đã lưu'}</span>
        <button className="icon-btn" title="Hoàn tác (Ctrl+Z)" disabled={!undo.current.length} onClick={doUndo}>
          <Icon name="back" size={16} />
        </button>
        <button className="icon-btn" title="Làm lại (Ctrl+Y)" disabled={!redo.current.length} onClick={doRedo}>
          <Icon name="refresh" size={15} />
        </button>
        <select
          value=""
          title="Mở lại một phiên bản đã lưu"
          onChange={async (e) => {
            if (!e.target.value) return;
            const r: Json = await api.realOverrides(d.name, e.target.value);
            commit(r.overrides ?? {});
            s.notify('Đã mở phiên bản ' + e.target.value + ' — bấm Lưu để giữ');
          }}
        >
          <option value="">Lịch sử ({versions.length})</option>
          {versions.map((x) => (
            <option key={x} value={x}>
              {x.replace(/^(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})$/, '$3/$2 $4:$5:$6')}
            </option>
          ))}
        </select>
        <div className="grow" />
        <span className="muted ed-keys" title="Space phát · ←/→ từng khung (Shift: 1 giây) · Alt+mũi tên dịch 1px · Shift khi kéo để gióng · Delete ẩn · Ctrl+Z / Ctrl+Y">
          Phím tắt ⓘ
        </span>
        <button className="btn small" onClick={() => setWide((w) => !w)} title="Ẩn/hiện cột trái và tiêu đề để có chỗ chỉnh rộng hơn">
          <Icon name={wide ? 'back' : 'ext'} size={14} /> {wide ? 'Thu Nhỏ' : 'Toàn Màn Hình'}
        </button>
        <button className="btn small" disabled={!dirty} onClick={() => save().catch((e) => s.notify(e.message, true))}>
          <Icon name="check" size={15} /> Lưu
        </button>
        <button className="btn small primary" disabled={!!s.activeJob} onClick={() => exportVideo().catch((e) => s.notify(e.message, true))}>
          <Icon name="film" size={15} /> Xuất video
        </button>
      </div>

      <div className="ed-main">
        {/* danh sách thành phần */}
        <aside className="ed-list card">
          <div className="seg">
            {(
              [
                ['here', 'Tại Đây'],
                ['all', 'Tất Cả'],
                ['edited', 'Đã Chỉnh'],
              ] as const
            ).map(([kk, l]) => (
              <button key={kk} className={filter === kk ? 'on' : ''} onClick={() => setFilter(kk)}>
                {l}
              </button>
            ))}
          </div>
          <input placeholder="Tìm chữ…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="ed-items">
            {list.map((e) => (
              <button
                key={e.id}
                className={'ed-item' + (sel === e.id ? ' on' : '') + (e.hidden ? ' off' : '')}
                onClick={() => {
                  setSel(e.id);
                  if (e.kind !== 'subs' && (frame < e.start || frame >= e.end)) seek(e.start + 1);
                }}
              >
                <span className={'ed-dot k-' + e.kind} />
                <span className="ed-lbl no-cap">{e.label}</span>
                <span className="ed-meta">
                  {KIND[e.kind]} · {tc(e.start, base.fps)}
                  {e.edited && <i className="ed-edited" title="Đã chỉnh" />}
                </span>
              </button>
            ))}
          </div>
        </aside>

        {/* khung xem + lớp chọn/kéo */}
        <section className="ed-stage" ref={stage}>
          <div className="ed-canvas" style={{ width: VIEW_W, height: (VIEW_W * H) / W }}>
            <Player
              ref={player}
              component={Comp}
              inputProps={{ ...base, overrides: ov, fontBase: '/fonts/' }}
              durationInFrames={total}
              fps={base.fps}
              compositionWidth={W}
              compositionHeight={H}
              style={{ width: VIEW_W, height: (VIEW_W * H) / W }}
              clickToPlay={false}
              acknowledgeRemotionLicense
            />
            <div ref={box} className="ed-over" onPointerMove={onMove} onPointerUp={onUp} onPointerDown={() => setSel(null)}>
              {showSafe && (
                <>
                  <div className="ed-safe" style={{ left: 0, right: 0, bottom: 0, height: H * sz.bottom * k }} />
                  <div className="ed-safe" style={{ right: 0, top: 0, bottom: 0, width: W * sz.right * k }} />
                  <div className="ed-safe thin" style={{ left: 0, right: 0, top: 0, height: H * sz.top * k }} />
                </>
              )}
              {showFace && face && <div className="ed-face" style={{ left: face.x * W * k, top: face.y * H * k, width: face.w * W * k, height: face.h * H * k }} />}
              {visible
                .filter((e) => !e.hidden && !(e.kind === 'bt' && e.v.mode === 'full'))
                .map((e) => (
                  <div
                    key={e.id}
                    className={'ed-box k-' + e.kind + (sel === e.id ? ' on' : '') + (outSafe(e) ? ' warn' : '')}
                    style={{ left: (e.x - e.w / 2) * k, top: (e.y - e.h / 2) * k, width: e.w * k, height: e.h * k }}
                    onPointerDown={(ev) => onDown(ev, e, 'move')}
                    title={`${KIND[e.kind]}: ${e.label}`}
                  >
                    {sel === e.id && e.kind !== 'subs' && <span className="ed-handle" onPointerDown={(ev) => onDown(ev, e, 'size')} />}
                  </div>
                ))}
            </div>
          </div>
          <div className="ed-controls" ref={ctrls}>
            <button className="btn small" onClick={() => player.current?.toggle()}>
              <Icon name={playing ? 'close' : 'play'} size={14} /> {playing ? 'Dừng' : 'Phát'}
            </button>
            <span className="ed-time">
              {tc(frame, base.fps)} / {tc(total, base.fps)}
            </span>
            <button className="btn small primary" onClick={addText}>
              <Icon name="plus" size={14} /> Thêm Chữ
            </button>
            <label className="field inline check">
              <input type="checkbox" checked={showSafe} onChange={(e) => setShowSafe(e.target.checked)} /> Vùng An Toàn
            </label>
            {face && (
              <label className="field inline check">
                <input type="checkbox" checked={showFace} onChange={(e) => setShowFace(e.target.checked)} /> Vùng Mặt
              </label>
            )}
          </div>
        </section>

        {/* bảng chỉnh */}
        <aside className="ed-insp card">
          {!cur ? (
            <div className="muted ed-hint">
              Bấm vào chữ hoặc hình trên video (hoặc trong danh sách) để chỉnh. Kéo để <b>di chuyển</b>, kéo góc để <b>phóng to / thu nhỏ</b>. Giữ Shift để bắt vào đường gióng.
            </div>
          ) : (
            <div className="stack" style={{ gap: 14 }}>
              <div>
                <div className="ed-ttl no-cap">{cur.label}</div>
                <div className="row" style={{ gap: 6, marginTop: 4 }}>
                  <span className="chip">{KIND[cur.kind]}</span>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {tc(cur.start, base.fps)} – {tc(cur.end, base.fps)}
                  </span>
                </div>
              </div>
              {cur.kind === 'bt' && (
                <span className="muted" style={{ fontSize: 12 }}>
                  Mẫu: {TPL_VI[v.tpl]} · {v.mode === 'full' ? 'màn toàn khung (thay hình người)' : 'bảng nhỏ phía trên — kéo lên/xuống để dời'}
                </span>
              )}
              {cur.kind !== 'st' && cur.kind !== 'subs' && (
                <label className="field">
                  Nội dung
                  <textarea rows={2} value={v.text ?? ''} onChange={(e) => setItem(cur.id, { text: e.target.value })} />
                </label>
              )}
              {cur.kind === 'st' && (
                <label className="field">
                  Hình
                  <select value={v.name} onChange={(e) => setItem(cur.id, { name: e.target.value })}>
                    {STICKERS.map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {cur.kind !== 'st' && cur.kind !== 'bt' && (
                <div className="ed-sec">
                  <div className="ed-sec-h">Chữ</div>
                  <div className="form-grid" style={{ gap: 8 }}>
                    <label className="field">
                      Font
                      <select value={v.font ?? ''} onChange={(e) => setItem(cur.id, { font: e.target.value || undefined, weight: e.target.value ? weightsOf(e.target.value).slice(-1)[0] : undefined })}>
                        <option value="">Mặc định</option>
                        {FAMILIES.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      Độ đậm
                      <select value={v.weight ?? ''} onChange={(e) => setItem(cur.id, { weight: e.target.value ? Number(e.target.value) : undefined })}>
                        <option value="">Mặc định</option>
                        {(v.font ? weightsOf(v.font) : [400, 500, 600, 700, 900]).map((w) => (
                          <option key={w} value={w}>
                            {{ 400: 'Thường', 500: 'Vừa', 600: 'Hơi đậm', 700: 'Đậm', 800: 'Rất đậm', 900: 'Đậm nhất' }[w] ?? w}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="field">
                    Màu chữ
                    <div className="ed-swatches">
                      <button className={'ed-sw orig' + (!v.color ? ' on' : '')} onClick={() => setItem(cur.id, { color: undefined })}>
                        Gốc
                      </button>
                      {COLORS.map((c) => (
                        <button key={c} className={'ed-sw' + (v.color === c ? ' on' : '')} style={{ background: c }} onClick={() => setItem(cur.id, { color: c })} />
                      ))}
                      <input type="color" value={v.color ?? '#ffffff'} onChange={(e) => setItem(cur.id, { color: e.target.value })} />
                    </div>
                  </div>
                  {cur.kind !== 'subs' ? (
                    <div className="field">
                      Nền chữ
                      <div className="ed-swatches">
                        <button className={'ed-sw orig' + (!v.bg ? ' on' : '')} onClick={() => setItem(cur.id, { bg: undefined })}>
                          Gốc
                        </button>
                        <button className={'ed-sw orig' + (v.bg === 'none' ? ' on' : '')} onClick={() => setItem(cur.id, { bg: 'none' })}>
                          Không
                        </button>
                        {COLORS.map((c) => (
                          <button key={c} className={'ed-sw' + (v.bg === c ? ' on' : '')} style={{ background: c }} onClick={() => setItem(cur.id, { bg: c })} />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="field">
                      Màu nền chữ đang đọc
                      <div className="ed-swatches">
                        <button className={'ed-sw orig' + (!v.active ? ' on' : '')} onClick={() => setItem(cur.id, { active: undefined })}>
                          Gốc
                        </button>
                        {COLORS.map((c) => (
                          <button key={c} className={'ed-sw' + (v.active === c ? ' on' : '')} style={{ background: c }} onClick={() => setItem(cur.id, { active: c })} />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
              {!(cur.kind === 'bt' && v.mode === 'full') && (
              <div className="ed-sec">
                <div className="ed-sec-h">Vị Trí Và Cỡ</div>
                <div className="ed-num">
                  {cur.kind !== 'bt' && (
                    <label className="field">
                      X
                      <input type="number" value={Math.round(cur.x)} onChange={(e) => setItem(cur.id, { x: Number(e.target.value) })} />
                    </label>
                  )}
                  <label className="field">
                    Y
                    <input type="number" value={Math.round(cur.y)} onChange={(e) => setItem(cur.id, { y: Number(e.target.value) })} />
                  </label>
                  {cur.kind !== 'bt' && <label className="field">
                    Cỡ (px)
                    <input type="number" value={Math.round(cur.size)} onChange={(e) => setItem(cur.id, { size: Math.max(10, Number(e.target.value)) })} />
                  </label>}
                </div>
                {cur.kind !== 'bt' && <input type="range" min={20} max={cur.kind === 'st' ? 520 : 220} value={cur.size} onChange={(e) => setItem(cur.id, { size: Number(e.target.value) }, false)} />}
                {outSafe(cur) && <div className="ed-warn">Ra ngoài vùng an toàn (15% đáy, cột nút bên phải)</div>}
                {showFace && onFace(cur) && <div className="ed-warn">Đang che mặt</div>}
              </div>
              )}
              {cur.kind !== 'subs' && (
                <div className="ed-sec">
                  <div className="ed-sec-h">Thời Gian (Giây)</div>
                  <div className="ed-num">
                    <label className="field">
                      Bắt đầu
                      <input type="number" step={0.1} value={(cur.start / base.fps).toFixed(2)} onChange={(e) => setItem(cur.id, { start: Math.round(Number(e.target.value) * base.fps) })} />
                    </label>
                    <label className="field">
                      Kết thúc
                      <input type="number" step={0.1} value={(cur.end / base.fps).toFixed(2)} onChange={(e) => setItem(cur.id, { end: Math.round(Number(e.target.value) * base.fps) })} />
                    </label>
                  </div>
                </div>
              )}
              <label className="field">
                Ghi chú cho Claude · thành phần này
                <textarea
                  rows={2}
                  placeholder="Ví dụ: đổi chữ này ngắn hơn, đặt cao hơn mặt"
                  value={ov.notes?.[cur.id] ?? ''}
                  onChange={(e) => setOv({ ...ov, notes: { ...(ov.notes ?? {}), [cur.id]: e.target.value } })}
                />
                <small className="muted">Lưu cùng phần chỉnh tay; lần sau bảo Claude “xem ghi chú trong editor”.</small>
              </label>
              <div className="actions">
                <button className="btn" onClick={() => setItem(cur.id, { hidden: !cur.hidden })}>
                  {cur.hidden ? 'Hiện lại' : 'Ẩn'}
                </button>
                {cur.kind === 'tx' ? (
                  <button className="btn danger" onClick={() => removeAdded(cur.id)}>
                    <Icon name="trash" size={14} /> Xóa chữ
                  </button>
                ) : (
                  <button className="btn" disabled={!cur.edited} onClick={() => resetItem(cur.id)}>
                    Về mặc định
                  </button>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* timeline */}
      <div className="ed-tl card">
        <div className="row" style={{ marginBottom: 6 }}>
          <b className="ttl">Timeline</b>
          <span className="muted">
            {tc(total, base.fps)} · {els.length} thành phần
          </span>
          <div className="grow" />
          <span className="muted" style={{ fontSize: 12 }}>
            Thu phóng
          </span>
          <input type="range" min={1} max={6} step={0.5} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} style={{ width: 120 }} />
        </div>
        <div className="ed-tl-scroll">
          <div
            className="ed-tl-body"
            style={{ width: `${zoom * 100}%` }}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('.ed-clip')) return;
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              const x = e.clientX - r.left - 92;
              if (x >= 0) seek(Math.round((x / (r.width - 92)) * total));
            }}
          >
            {tracks.map(([lbl, kind]) => (
              <div key={kind} className="ed-track">
                <span className="ed-track-h">{lbl}</span>
                <div className="ed-lane">
                  {els
                    .filter((e) => e.kind === kind)
                    .map((e) => (
                      <button
                        key={e.id}
                        className={'ed-clip k-' + kind + (sel === e.id ? ' on' : '') + (e.hidden ? ' off' : '')}
                        style={{ left: `${(e.start / total) * 100}%`, width: `${Math.max(0.6, ((e.end - e.start) / total) * 100)}%` }}
                        title={e.label}
                        onClick={() => {
                          setSel(e.id);
                          seek(e.start + 1);
                        }}
                      >
                        <span className="no-cap">{e.label}</span>
                      </button>
                    ))}
                </div>
              </div>
            ))}
            <div className="ed-track">
              <span className="ed-track-h">Phụ Đề</span>
              <div className="ed-lane">
                {(base.groups ?? []).map((g: Json, i: number) => (
                  <span key={i} className="ed-clip k-subs" style={{ left: `${(g.start / total) * 100}%`, width: `${((g.end - g.start) / total) * 100}%` }} title={g.words.map((w: Json) => w.w).join(' ')} />
                ))}
              </div>
            </div>
            <div className="ed-playhead" style={{ left: `calc(92px + (100% - 92px) * ${frame / total})` }} />
          </div>
        </div>
      </div>
    </div>
  );
};

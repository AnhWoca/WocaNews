import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, Json } from '../api';
import { Icon } from '../Icons';

const pct = (u?: number | null) => (u == null ? null : Math.round(u * 100));
const resetIn = (ts?: number) => {
  if (!ts) return '';
  const s = ts - Date.now() / 1000;
  if (s <= 0) return 'Đã đặt lại';
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h >= 24 ? `Đặt lại sau ${Math.floor(h / 24)} ngày ${h % 24} giờ` : `Đặt lại sau ${h ? `${h} giờ ` : ''}${m} phút`;
};
const ago = (t?: number) => {
  if (!t) return '';
  const s = Date.now() / 1000 - t;
  return s < 90 ? 'vừa xong' : s < 3600 ? `${Math.round(s / 60)} phút trước` : `${Math.round(s / 3600)} giờ trước`;
};

const Meter: React.FC<{ label: string; w?: Json }> = ({ label, w }) => {
  const used = pct(w?.utilization);
  const left = used == null ? null : Math.max(0, 100 - used);
  const tone = left == null ? '' : left <= 10 ? 'bad' : left <= 30 ? 'warn' : 'ok';
  // một dòng: nhãn · thanh · % còn lại; giờ đặt lại hiện khi rê chuột
  return (
    <div className="meter" title={w?.resetsAt ? resetIn(w.resetsAt) : undefined}>
      <span className="meter-l">{label}</span>
      <div className={'meter-bar ' + tone}>
        <div style={{ width: `${used ?? 0}%` }} />
      </div>
      <b className={'meter-v ' + tone}>{left == null ? '—' : `${left}%`}</b>
    </div>
  );
};

/** Vòng tròn % lượt còn lại (tô theo phần còn lại, màu theo mức). */
const Ring: React.FC<{ w?: Json; size?: number; label?: string }> = ({ w, size = 38, label }) => {
  const used = pct(w?.utilization);
  const left = used == null ? null : Math.max(0, 100 - used);
  const tone = left == null ? '' : left <= 10 ? 'bad' : left <= 30 ? 'warn' : 'ok';
  const r = size / 2 - 3.5;
  const c = 2 * Math.PI * r;
  return (
    <span className={'ring ' + tone} title={label ? `${label}: còn ${left ?? '—'}%${w?.resetsAt ? ' · ' + resetIn(w.resetsAt) : ''}` : undefined} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} className="ring-bg" />
        <circle cx={size / 2} cy={size / 2} r={r} className="ring-fg" strokeDasharray={`${(c * (left ?? 0)) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <b>{left == null ? '—' : left}</b>
    </span>
  );
};

/** Ô "Tài khoản Claude" (cuối cột trái): tài khoản đang dùng, % lượt còn lại khung 5 giờ + 7 ngày, đổi tài khoản. */
export const ClaudeAccount: React.FC<{ notify: (m: string, err?: boolean) => void; bump: number }> = ({ notify, bump }) => {
  const [a, setA] = useState<Json>(null);
  const [busy, setBusy] = useState('');
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState(false); // mặc định thu gọn: vòng tròn % — bấm để xem chi tiết
  const box = useRef<HTMLDivElement>(null);
  const waitLogin = useRef<number>();
  // bấm ra ngoài: đóng menu tài khoản + thu gọn ô mức dùng
  useEffect(() => {
    if (!menu && !open) return;
    const h = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) {
        setMenu(false);
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [menu, open]);
  useEffect(() => {
    if (bump > 0) setOpen(true); // được gọi mở (vd hết lượt → đổi tài khoản)
  }, [bump]);
  const load = useCallback((fresh = false) => api.claude(fresh).then(setA).catch(() => undefined), []);
  useEffect(() => {
    load();
    const t = window.setInterval(() => load(), 60000);
    return () => window.clearInterval(t);
  }, [load, bump]);
  useEffect(() => () => window.clearInterval(waitLogin.current), []);

  const refresh = async () => {
    setBusy('refresh');
    try {
      setA(await api.claudeRefresh());
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setBusy('');
    }
  };
  const switchAccount = async (logoutFirst: boolean) => {
    setMenu(false);
    if (
      !confirm(
        (logoutFirst ? 'Đăng xuất tài khoản Claude hiện tại rồi mở cửa sổ đăng nhập tài khoản khác?\n\n' : 'Mở cửa sổ đăng nhập Claude?\n\n') +
          'Đăng nhập trên trình duyệt sẽ mở ra. Lưu ý: đây là tài khoản Claude Code của cả máy này.',
      )
    )
      return;
    setBusy('login');
    try {
      if (logoutFirst) await api.claudeLogout();
      await api.claudeLogin();
      notify('Đã mở cửa sổ đăng nhập — hoàn tất đăng nhập trên trình duyệt');
      const before = a?.email;
      let n = 0;
      window.clearInterval(waitLogin.current);
      waitLogin.current = window.setInterval(async () => {
        n += 1;
        const x = await api.claude(true).catch(() => null);
        if (x) setA(x);
        if ((x?.loggedIn && x.email !== before) || n > 60) {
          window.clearInterval(waitLogin.current);
          setBusy('');
          if (x?.loggedIn && x.email !== before) notify('Đã đăng nhập tài khoản Claude mới');
        }
      }, 4000);
    } catch (e) {
      setBusy('');
      notify((e as Error).message, true);
    }
  };
  const logout = async () => {
    setMenu(false);
    if (!confirm('Đăng xuất tài khoản Claude? Các bước cần Claude sẽ không chạy cho tới khi đăng nhập lại.')) return;
    try {
      await api.claudeLogout();
      await load(true);
      notify('Đã đăng xuất Claude');
    } catch (e) {
      notify((e as Error).message, true);
    }
  };

  if (!a) return null;
  const u = a.usage;
  if (!open) {
    // dạng gọn: vòng tròn % còn lại khung 5 giờ (+ 7 ngày nhỏ), bấm để mở chi tiết
    return (
      <div className="acct acct-mini" ref={box}>
        <button className="acct-mini-btn" onClick={() => setOpen(true)} title="Bấm để xem chi tiết tài khoản Claude">
          {a.loggedIn ? (
            <>
              <Ring w={u?.fiveHour} label="Khung 5 giờ" />
              <span className="acct-mini-t no-cap">
                <b>Claude</b>
                <small>Còn {pct(u?.fiveHour?.utilization) == null ? '—' : Math.max(0, 100 - (pct(u?.fiveHour?.utilization) ?? 0))}% khung 5 giờ</small>
              </span>
              <Ring w={u?.sevenDay} size={26} label="Khung 7 ngày" />
            </>
          ) : (
            <span className="acct-mini-t no-cap">
              <b>Claude</b>
              <small>{!a.installed ? 'Chưa cài Claude Code' : 'Chưa đăng nhập — bấm để đăng nhập'}</small>
            </span>
          )}
        </button>
      </div>
    );
  }
  return (
    <div className="acct" ref={box}>
      <div className="acct-h">
        <span className="acct-ic">
          <Icon name="sparkle" size={11} />
        </span>
        <div className="acct-who">
          <b className="no-cap" title={a.email ?? ''}>{!a.installed ? 'Chưa cài Claude Code' : a.loggedIn ? a.email : 'Chưa đăng nhập'}</b>
        </div>
        {a.plan && <span className="plan">{String(a.plan).toUpperCase()}</span>}
        <button className="icon-btn side-ic" title="Tùy chọn tài khoản" onClick={() => setMenu((m) => !m)}>
          <Icon name="more" size={16} />
        </button>
        <button className="icon-btn side-ic" title="Thu gọn" onClick={() => (setMenu(false), setOpen(false))}>
          <Icon name="chevron" size={16} />
        </button>
      </div>
      {a.loggedIn && (
        <>
          <Meter label="5 giờ" w={u?.fiveHour} />
          <Meter label="7 ngày" w={u?.sevenDay} />
          <div className="acct-f">
            <small>{u ? `Còn lại · cập nhật ${ago(u.checkedAt)}` : 'Chưa có số liệu'}</small>
            <button className="link-btn" disabled={!!busy} onClick={refresh} title="Gửi một yêu cầu rất nhỏ tới Claude để lấy mức dùng mới nhất">
              {busy === 'refresh' ? 'Đang lấy…' : 'Làm Mới'}
            </button>
          </div>
        </>
      )}
      {busy === 'login' && <small className="acct-wait">Đang chờ bạn đăng nhập trên trình duyệt…</small>}
      {menu && (
        <div className="acct-menu">
          <button onClick={() => switchAccount(true)}>
            <Icon name="swap" size={15} /> Đổi Tài Khoản Khác
          </button>
          {!a.loggedIn && (
            <button onClick={() => switchAccount(false)}>
              <Icon name="login" size={15} /> Đăng Nhập
            </button>
          )}
          {a.loggedIn && (
            <button className="danger" onClick={logout}>
              <Icon name="logout" size={15} /> Đăng Xuất
            </button>
          )}
        </div>
      )}
    </div>
  );
};

/** Thanh báo khi một việc dừng vì HẾT LƯỢT Claude: đổi tài khoản rồi chạy lại ngay. */
export const LimitBar: React.FC<{ job: Json; onSwitch: () => void; onRetry: () => void }> = ({ job, onSwitch, onRetry }) => (
  <div className="limit-bar">
    <Icon name="alert" size={18} />
    <div className="grow">
      <b>Tài khoản Claude đã hết lượt</b>
      <div>Việc “{job.kind}” dừng giữa chừng. Đăng nhập tài khoản khác rồi bấm “Chạy Lại” để làm tiếp, không mất phần đã xong.</div>
    </div>
    <button className="btn" onClick={onSwitch}>
      <Icon name="swap" size={15} /> Đổi Tài Khoản
    </button>
    <button className="btn primary" onClick={onRetry}>
      <Icon name="refresh" size={15} /> Chạy Lại
    </button>
  </div>
);

import React, { useEffect, useState } from 'react';
import { api, Json } from '../api';
import { Icon } from '../Icons';

/** Ô "Ưu tiên Gemini" (cột trái, dưới tài khoản Claude): bật để các bước đã chọn chạy bằng Gemini CLI (tài khoản Google
 *  của người dùng) thay Claude — tiết kiệm lượt Claude. Tắt = như cũ. Gemini lỗi → tự quay về Claude. */
export const GeminiToggle: React.FC<{ notify: (m: string, err?: boolean) => void }> = ({ notify }) => {
  const [s, setS] = useState<Json>(null);
  const [open, setOpen] = useState(false);
  const load = () => api.gemini().then(setS).catch(() => setS(null));
  useEffect(() => {
    load();
  }, []);
  if (!s) return null;
  const p = s.pref ?? {};
  const save = async (patch: Json) => {
    try {
      const np = await api.geminiPref(patch);
      setS({ ...s, pref: np });
    } catch (e) {
      notify((e as Error).message, true);
    }
  };
  const ready = s.installed && s.loggedIn;
  return (
    <div className={'gem' + (p.gemini ? ' on' : '')}>
      <div className="gem-h">
        <label className="gem-sw no-cap" title="Các bước đã chọn chạy bằng Gemini (tài khoản Google của bạn) thay cho Claude">
          <input type="checkbox" checked={!!p.gemini} onChange={(e) => save({ gemini: e.target.checked })} />
          <span>Ưu tiên Gemini</span>
        </label>
        <span className={'gem-dot ' + (ready ? 'ok' : 'off')} title={ready ? `Gemini CLI ${s.version || ''} đã đăng nhập` : s.installed ? 'Chưa đăng nhập Gemini' : 'Chưa cài Gemini CLI'} />
        <button className="gem-more" onClick={() => setOpen((o) => !o)} title="Chọn bước dùng Gemini">
          <Icon name="chevron" size={13} />
        </button>
      </div>
      {open && (
        <div className="gem-b no-cap">
          {!s.installed ? (
            <div className="gem-note">
              Chưa cài Gemini CLI. Mở PowerShell chạy: <code>npm install -g @google/gemini-cli</code> rồi bấm Đăng nhập.
            </div>
          ) : !s.loggedIn ? (
            <div className="gem-note">Gemini CLI chưa đăng nhập — bấm Đăng nhập, chọn “Login with Google” trong cửa sổ mở ra.</div>
          ) : null}
          {Object.entries(s.steps as Record<string, string>).map(([k, label]) => (
            <label key={k} className="gem-step">
              <input
                type="checkbox"
                checked={(p.steps ?? []).includes(k)}
                onChange={(e) => save({ steps: e.target.checked ? [...(p.steps ?? []), k] : (p.steps ?? []).filter((x: string) => x !== k) })}
              />
              <span>{label}</span>
            </label>
          ))}
          <label className="gem-step">
            <input type="checkbox" checked={p.fallback !== false} onChange={(e) => save({ fallback: e.target.checked })} />
            <span>Gemini lỗi thì chạy lại bằng Claude</span>
          </label>
          {s.installed && (
            <button
              className="gem-login"
              onClick={() =>
                api
                  .geminiLogin()
                  .then(() => notify('Đã mở cửa sổ Gemini — chọn “Login with Google”, đăng nhập xong thì đóng cửa sổ'))
                  .catch((e) => notify((e as Error).message, true))
              }
            >
              <Icon name="login" size={13} /> Đăng nhập Gemini
            </button>
          )}
          <button className="gem-login" onClick={load}>
            <Icon name="refresh" size={13} /> Kiểm tra lại
          </button>
        </div>
      )}
    </div>
  );
};

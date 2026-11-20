import { HoatCanhLibrary } from './components/HoatCanhLibrary';
import { AmThanhLibrary } from './components/AmThanhLibrary';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { api, Json } from './api';
import { JobPanel } from './components/JobPanel';
import { Library } from './components/Library';
import { HinhLibrary } from './components/HinhLibrary';
import { NguonTin, MakeInit } from './components/NguonTin';
import { Icon } from './Icons';
import { NewVideo } from './components/NewVideo';
import { Sidebar } from './components/Sidebar';
import { RealProject } from './real/RealProject';
import { LimitBar } from './components/ClaudeAccount';
import { vn } from './i18n';

/** Ngữ cảnh dùng chung cho các tab của dự án parody. */
export type Ctx = {
  config: Json;
  project: Json;
  name: string;
  country: string;
  script: Json;
  setScript: (s: Json) => void;
  dirty: boolean;
  save: () => Promise<void>;
  reload: () => Promise<void>;
  runJob: (body: Json) => Promise<void>;
  busy: boolean;
  notify: (msg: string, err?: boolean) => void;
};

/** Những gì mọi trang dự án (mọi skill) dùng chung. */
export type Shared = {
  config: Json;
  name: string;
  jobs: Json[];
  activeJob: Json | undefined;
  finished: Json | null;
  clearFinished: () => void;
  runJob: (body: Json) => Promise<boolean>;
  notify: (msg: string, err?: boolean) => void;
  reloadToken: number;
  refreshProjects: () => void;
  openProject: (name: string, type: string) => void;
  /** mở hộp xác nhận xóa dự án đang mở */
  deleteProject: () => void;
};

export type View = { kind: 'library' } | { kind: 'hinh' } | { kind: 'nguontin' } | { kind: 'hoatcanh' } | { kind: 'amthanh' } | { kind: 'project'; name: string; type: string };

/** Mở web (tab mới) → luôn Thư viện video; tải lại trang (F5) trong cùng tab → giữ trang đang xem (sessionStorage). */
const loadView = (): View => {
  try {
    const v = JSON.parse(sessionStorage.getItem('aw.view') || 'null');
    if (v && (v.kind === 'library' || v.kind === 'hinh' || v.kind === 'nguontin' || (v.kind === 'project' && v.name))) return v;
  } catch {
    /* bỏ qua */
  }
  return { kind: 'library' };
};

export const App: React.FC = () => {
  const [config, setConfig] = useState<Json>(null);
  const [skills, setSkills] = useState<Json[]>([]);
  const [projects, setProjects] = useState<Json[]>([]);
  const [library, setLibrary] = useState<Json[]>([]);
  const [view, setView] = useState<View>(loadView);
  const [jobs, setJobs] = useState<Json[]>([]);
  const [finished, setFinished] = useState<Json | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [toast, setToast] = useState<{ msg: string; err?: boolean } | null>(null);
  const [showNew, setShowNew] = useState(false);
  /** hộp tạo video điền sẵn (từ tab Nguồn Tin) */
  const [newInit, setNewInit] = useState<MakeInit | null>(null);
  /** điện thoại: cột trái thành menu trượt */
  const [navOpen, setNavOpen] = useState(false);
  const [acctBump, setAcctBump] = useState(0);
  const [delAsk, setDelAsk] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const seen = useRef<Record<string, string>>({});
  const seenFor = useRef('');
  const toastTimer = useRef<number>();
  const name = view.kind === 'project' ? view.name : '';

  const notify = useCallback((msg: string, err = false) => {
    setToast({ msg, err });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), err ? 7000 : 3500);
  }, []);

  const refreshProjects = useCallback(() => {
    api.projects().then(setProjects).catch(() => undefined);
    api.library().then(setLibrary).catch(() => undefined);
  }, []);

  useEffect(() => {
    api.config().then(setConfig).catch((e) => notify('Không kết nối được server: ' + e.message, true));
    api.skills().then(setSkills).catch(() => undefined);
    refreshProjects();
  }, [refreshProjects, notify]);
  useEffect(() => {
    try {
      sessionStorage.setItem('aw.view', JSON.stringify(view));
    } catch {
      /* bỏ qua */
    }
  }, [view]);

  // danh sách dự án + thư viện: cập nhật dày khi có việc đang chạy (đồng hồ cột trái)
  const anyRunning = projects.some((p) => p.running);
  // một việc (ở bất kỳ dự án nào) vừa chạy xong → cập nhật lại mức dùng Claude ở cột trái
  const wasRunning = useRef<Set<string>>(new Set());
  useEffect(() => {
    const now = new Set(projects.filter((p) => p.running).map((p) => p.name as string));
    if ([...wasRunning.current].some((n) => !now.has(n))) setAcctBump((x) => x + 1);
    wasRunning.current = now;
  }, [projects]);
  useEffect(() => {
    const t = window.setInterval(refreshProjects, anyRunning ? 3000 : 15000);
    return () => window.clearInterval(t);
  }, [anyRunning, refreshProjects]);

  // việc của dự án đang mở + báo khi xong
  const busy = jobs.some((j) => j.status === 'running' || j.status === 'queued');
  useEffect(() => {
    if (!name) {
      setJobs([]);
      return;
    }
    let alive = true;
    const tick = async () => {
      const js: Json[] = await api.jobs(name).catch(() => []);
      if (!alive) return;
      setJobs(js);
      const first = seenFor.current !== name;
      seenFor.current = name;
      let ended: Json = null;
      for (const j of js) {
        const before = seen.current[j.id];
        const fresh = before === undefined && j.started > Date.now() / 1000 - 600;
        if (!first && (before === 'running' || before === 'queued' || fresh) && (j.status === 'done' || j.status === 'error') && before !== j.status)
          ended = ended ?? j;
        seen.current[j.id] = j.status;
      }
      if (ended) {
        setFinished(ended);
        setReloadToken((x) => x + 1);
        setAcctBump((x) => x + 1);
        refreshProjects();
        notify(ended.status === 'done' ? 'Đã xong — bấm “Sang bước kế tiếp” để tiếp tục' : 'Có lỗi — xem nhật ký bên phải', ended.status !== 'done');
      }
    };
    tick();
    const t = window.setInterval(tick, busy ? 1500 : 5000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [name, busy, notify, refreshProjects]);

  const runJob = useCallback(
    async (body: Json) => {
      try {
        await api.startJob({ name, ...body });
        setJobs(await api.jobs(body.name || name));
        refreshProjects();
        return true;
      } catch (e) {
        notify((e as Error).message, true);
        return false;
      }
    },
    [name, notify, refreshProjects],
  );

  const openProject = (n: string, type: string) => {
    setFinished(null);
    setView({ kind: 'project', name: n, type });
  };
  const delProj = delAsk ? projects.find((p) => p.name === delAsk) : null;
  // số video còn của dự án sắp xóa (danh sách dự án + thư viện, lấy số lớn hơn cho chắc)
  const delVideos = delAsk ? Math.max(delProj?.videos ?? 0, library.filter((x) => x.project === delAsk).length) : 0;
  const doDelete = async () => {
    if (!delAsk) return;
    setDeleting(true);
    try {
      await api.deleteProject(delAsk);
      notify(`Đã chuyển dự án “${delAsk}” vào thùng rác (project/_trash, output/_trash) — có thể khôi phục`);
      setDelAsk(null);
      setView({ kind: 'library' });
      refreshProjects();
    } catch (e) {
      notify((e as Error).message, true);
    } finally {
      setDeleting(false);
    }
  };
  const activeJob = jobs.find((j) => j.status === 'running' || j.status === 'queued');
  // việc mới nhất của dự án dừng vì hết lượt Claude (và chưa có việc nào chạy sau nó)
  const limitJob = !activeJob && jobs[0]?.status === 'error' && jobs[0]?.claudeLimit ? jobs[0] : null;
  const shared: Shared | null = config
    ? { config, name, jobs, activeJob, finished, clearFinished: () => setFinished(null), runJob, notify, reloadToken, refreshProjects, openProject, deleteProject: () => { refreshProjects(); setDelAsk(name); } }
    : null;
  const ptype = view.kind === 'project' ? (projects.find((p) => p.name === view.name)?.type ?? view.type) : null;

  return (
    <div className={'app' + (view.kind === 'project' && jobs.length ? ' with-jobs' : '')}>
      <Sidebar
        skills={skills}
        projects={projects}
        libraryCount={library.length}
        view={view}
        open={navOpen}
        onLibrary={() => {
          setNavOpen(false);
          setView({ kind: 'library' });
        }}
        onHinh={() => {
          setNavOpen(false);
          setView({ kind: 'hinh' });
        }}
        onHoatCanh={() => {
          setNavOpen(false);
          setView({ kind: 'hoatcanh' });
        }}
        onAmThanh={() => {
          setNavOpen(false);
          setView({ kind: 'amthanh' });
        }}
        onNguonTin={() => {
          setNavOpen(false);
          setView({ kind: 'nguontin' });
        }}
        onOpen={(n: string, ty: string) => {
          setNavOpen(false);
          openProject(n, ty);
        }}
        onNew={() => {
          setNavOpen(false);
          setNewInit(null);
          setShowNew(true);
        }}
        notify={notify}
        acctBump={acctBump}
      />
      <button className="m-menu" aria-label="Mở menu" onClick={() => setNavOpen((o) => !o)}>
        <Icon name={navOpen ? 'close' : 'menu'} size={20} />
      </button>
      {navOpen && <div className="m-scrim" onClick={() => setNavOpen(false)} />}
      <main className="main">
        {limitJob && (
          <LimitBar
            job={{ ...limitJob, kind: vn('job', limitJob.kind) }}
            onSwitch={() => {
              setAcctBump((x) => x + 1);
              notify('Mở “Tài Khoản Claude” ở cuối cột trái → ⋯ → Đổi Tài Khoản Khác');
            }}
            onRetry={async () => {
              try {
                await api.retryJob(limitJob.id);
                setJobs(await api.jobs(name));
                setFinished(null);
                notify('Đã chạy lại');
              } catch (e) {
                notify((e as Error).message, true);
              }
            }}
          />
        )}
        {!shared ? (
          <div className="empty-state">Đang kết nối…</div>
        ) : view.kind === 'nguontin' ? (
          <NguonTin
            notify={notify}
            onMake={(init) => {
              setNewInit(init);
              setShowNew(true);
            }}
          />
        ) : view.kind === 'hoatcanh' ? (
          <HoatCanhLibrary notify={notify} />
        ) : view.kind === 'amthanh' ? (
          <AmThanhLibrary notify={notify} />
        ) : view.kind === 'hinh' ? (
          <HinhLibrary notify={notify} />
        ) : view.kind === 'library' ? (
          <Library items={library} skills={skills} onOpenProject={openProject} onNew={() => setShowNew(true)} onChanged={refreshProjects} notify={notify} />
        ) : (
          <RealProject key={view.name} s={shared} />
        )}
      </main>
      {view.kind === 'project' && <JobPanel jobs={jobs} />}
      {showNew && config && (
        <NewVideo
          config={config}
          skills={skills}
          initial={newInit ?? undefined}
          notify={notify}
          onClose={() => setShowNew(false)}
          onStarted={(n, type) => {
            setShowNew(false);
            refreshProjects();
            openProject(n, type);
          }}
        />
      )}
      {delAsk && (
        <div className="modal" onClick={() => !deleting && setDelAsk(null)}>
          <div className="dialog" style={{ width: 460 }} onClick={(e) => e.stopPropagation()}>
            <div className="confirm">
              <b>Xóa dự án “{delProj?.title ?? delAsk}”?</b>
              {delVideos > 0 ? (
                <span>
                  Dự án còn <b>{delVideos} video</b>. Để tránh xóa nhầm mất video, hãy xóa hết video của dự án này trong Thư viện trước, rồi mới xóa được dự án.
                </span>
              ) : (
                <span className="muted">
                  Dự án không còn video nào. Chuyển dự án (kịch bản, bảng từ, giọng đọc đã tạo) vào thùng rác project/_trash. Dự án biến khỏi cột trái; muốn lấy lại thì chuyển thư mục về chỗ cũ.
                </span>
              )}
              <div className="actions">
                <button className="btn" onClick={() => setDelAsk(null)} disabled={deleting}>
                  Hủy
                </button>
                {delVideos > 0 ? (
                  <button
                    className="btn primary"
                    onClick={() => {
                      setDelAsk(null);
                      setView({ kind: 'library' });
                    }}
                  >
                    Mở thư viện video
                  </button>
                ) : (
                  <button className="btn danger-solid" onClick={doDelete} disabled={deleting || !!activeJob}>
                    {deleting ? 'Đang xóa…' : activeJob ? 'Đang chạy việc' : 'Xóa dự án'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      {toast && <div className={'toast' + (toast.err ? ' err' : '')}>{toast.msg}</div>}
    </div>
  );
};

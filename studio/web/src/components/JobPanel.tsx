import React, { useEffect, useState } from 'react';
import { api, Json } from '../api';
import { vn, castName } from '../i18n';


export const JobPanel: React.FC<{ jobs: Json[] }> = ({ jobs }) => {
  const [open, setOpen] = useState<string | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const active = jobs.find((j) => j.status === 'running' || j.status === 'queued');
  const shown = open ?? active?.id ?? null;

  useEffect(() => {
    if (!shown) return;
    let alive = true;
    const tick = () =>
      api
        .job(shown)
        .then((j) => alive && setLog(j.log))
        .catch(() => undefined);
    tick();
    const t = window.setInterval(tick, 1500);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [shown]);

  if (!jobs.length) return null;
  return (
    <aside className="jobs">
      <h3>Việc đã chạy</h3>
      {jobs.slice(0, 8).map((j) => (
        <button key={j.id} className={'job ' + j.status + (shown === j.id ? ' on' : '')} onClick={() => setOpen(j.id)}>
          <b>{vn('job', j.kind)}</b> {j.meta?.country && <small>{vn('country', j.meta.country)}</small>} {j.meta?.style && <small>{vn('style', j.meta.style)}</small>}
          <span className="st">{vn('status', j.status)}</span>
          <small className="last">{j.last}</small>
        </button>
      ))}
      {shown && <pre className="log">{log.join('\n') || '…'}</pre>}
    </aside>
  );
};

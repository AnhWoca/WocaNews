import React, { useEffect, useState } from 'react';
import { api, Json } from '../api';
import { Icon } from '../Icons';

/** Một dòng "Mức dùng Claude" của tin: % khung 5 giờ / video và ước tính số video trong 100% khung 5 giờ. */
export const UsageLine: React.FC<{ name: string; reloadKey?: unknown }> = ({ name, reloadKey }) => {
  const [u, setU] = useState<Json | null>(null);
  useEffect(() => {
    api.usageVideo(name).then(setU).catch(() => setU(null));
  }, [name, reloadKey]);
  if (!u || !u.calls) return null;
  return (
    <div className="usage-line no-cap" title={u.note + (u.bySteps ? '\nTheo bước: ' + Object.entries(u.bySteps).map(([k, v]) => `${k} ${v}%`).join(', ') : '')}>
      <Icon name="zap" size={14} />
      <span>
        Mức dùng Claude: <b>~{u.pct5hPerVideo}%</b> khung 5 giờ / video
        {u.videos > 1 ? ` (cả tin ${u.pct5h}% cho ${u.videos} video)` : ''} → 100% khung 5 giờ ≈ <b>{u.videosPer5h ?? '?'} video</b>
        <span className="muted"> · {u.calls} lần gọi · ~{Math.round(u.tokens / 1000)}k token</span>
      </span>
    </div>
  );
};

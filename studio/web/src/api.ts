export type Json = any; // eslint-disable-line @typescript-eslint/no-explicit-any

async function req<T = Json>(method: string, url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.detail || data.error || `${r.status} ${r.statusText}`);
  return data as T;
}

export const api = {
  config: () => req('GET', '/api/config'),
  projects: () => req('GET', '/api/projects'),
  startJob: (body: Json) => req('POST', '/api/jobs', body),
  jobs: (name?: string) => req('GET', `/api/jobs${name ? `?name=${name}` : ''}`),
  job: (id: string) => req('GET', `/api/jobs/${id}`),
  skills: () => req('GET', '/api/skills'),
  library: () => req('GET', '/api/library'),
  hinh: () => req('GET', '/api/hinh'),
  nguontin: (fresh = false) => req('GET', `/api/nguontin${fresh ? '?fresh=true' : ''}`),
  nguontinDich: (id: string) => req('POST', `/api/nguontin/dich?id=${encodeURIComponent(id)}`),
  nguontinAnhMau: (body: Json) => req<{ path: string; name: string }>('POST', '/api/nguontin/anh-mau', body),
  nguontinAnh: (id: string) => req('GET', `/api/nguontin/anh?id=${encodeURIComponent(id)}`),
  hinhSync: () => req('POST', '/api/hinh/sync'),
  hinhSet: (id: string, body: Json) => req('POST', `/api/hinh/${encodeURIComponent(id)}`, body),
  deleteVideo: (file: string) => req('DELETE', `/api/library?f=${encodeURIComponent(file)}`),
  deleteProject: (name: string) => req('DELETE', `/api/projects/${encodeURIComponent(name)}`),
  postInfo: (file: string) => req('GET', `/api/library/post?f=${encodeURIComponent(file)}`),
  real: (name: string) => req('GET', `/api/real/${name}`),
  realScript: (name: string, script: Json) => req('PUT', `/api/real/${name}/script`, script),
  realOverrides: (name: string, version?: string) => req('GET', `/api/real/${name}/overrides${version ? `?version=${version}` : ''}`),
  realOverridesSave: (name: string, ov: Json) => req('PUT', `/api/real/${name}/overrides`, ov),
  realApprove: (name: string, approved: boolean) => req('POST', `/api/real/${name}/approve`, { approved }),
  claude: (fresh = false) => req('GET', `/api/claude${fresh ? '?fresh=true' : ''}`),
  claudeRefresh: () => req('POST', '/api/claude/refresh'),
  claudeLogout: () => req('POST', '/api/claude/logout'),
  claudeLogin: () => req('POST', '/api/claude/login'),
  gemini: () => req('GET', '/api/gemini'),
  geminiPref: (body: Json) => req('POST', '/api/gemini/pref', body),
  geminiLogin: () => req('POST', '/api/gemini/login'),
  retryJob: (id: string) => req('POST', `/api/jobs/${id}/retry`),
  safety: (name: string, lang?: string) => req('GET', `/api/safety?name=${encodeURIComponent(name)}${lang ? `&lang=${lang}` : ''}`),
  usageVideo: (name: string) => req('GET', `/api/usage-video?name=${encodeURIComponent(name)}`),
  hoatcanh: () => req('GET', '/api/hoatcanh'),
  hoatcanhCreate: (desc: string) => req('POST', '/api/hoatcanh/tao', { desc }),
  hoatcanhSet: (id: string, status: string) => req('POST', `/api/hoatcanh/${encodeURIComponent(id)}`, { status }),
  amthanh: () => req('GET', '/api/amthanh'),
  amthanhFav: (id: string, on: boolean) => req('POST', '/api/amthanh/fav', { id, on }),
  safetySkipUnknown: (name: string, on: boolean) => req('POST', '/api/safety/skip-unknown', { name, on }),
  pick: (kind: 'file' | 'folder' | 'audio', current?: string) => req<{ path: string }>('POST', '/api/pick', { kind, current }),
};

export const fmt = (t?: number) => (t == null ? '' : `${t.toFixed(1)}s`);

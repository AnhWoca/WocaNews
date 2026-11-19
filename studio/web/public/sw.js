/* Woca Studio — service worker tối giản cho PWA:
   - KHÔNG lưu đệm /api, /out, /proj, /media (dữ liệu luôn lấy mới từ máy chủ).
   - Tệp giao diện có mã băm (/assets/...) lưu đệm vĩnh viễn; trang chính lấy mạng trước, mất mạng thì dùng bản đã lưu. */
const CACHE = 'woca-shell-v1';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/logo.png', '/icon-192.png'])).catch(() => undefined));
  self.skipWaiting();
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/^\/(api|out|proj|media|ca\.crt|dien-thoai)/.test(url.pathname)) return;
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); }
      return res;
    })));
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((res) => {
      if (res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put('/', cp)); }
      return res;
    }).catch(() => caches.match('/')));
  }
});

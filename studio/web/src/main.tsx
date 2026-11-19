import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './app.css';

createRoot(document.getElementById('root')!).render(<App />);

// PWA: đăng ký service worker (chỉ chạy được trên HTTPS hoặc localhost — http qua LAN thì trình duyệt tự bỏ qua)
if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

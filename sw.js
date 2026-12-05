// Workshop Tracker — service worker. Offline support for the app itself ONLY.
// Rules: never touch Supabase or any request that carries credentials; the app page is fetched from the network first
// (so updates arrive) and the saved copy is used only when offline; the two pinned libraries are cached; everything else is untouched.
const CACHE = 'wt-shell-v3';
const SHELL = ['./', './index.html'];
const LIBS = [
  'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (r.headers.has('authorization') || r.headers.has('apikey') || /(^|\.)supabase\.(co|in)$/.test(u.hostname)) return;   // never cache API traffic
  if (u.origin === location.origin) {
    const isPage = r.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('/index.html');
    if (!isPage) return;
    e.respondWith(
      fetch(r).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); } return res; })
        .catch(() => caches.match(r).then(m => m || caches.match('./index.html')))
    );
    return;
  }
  if (LIBS.includes(r.url)) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); }
      return res;
    })));
  }
});

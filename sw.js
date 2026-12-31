/* Sintonia — service worker
   Guarda a "casca" do app para abrir mesmo sem internet.
   Ao publicar uma nova versão do index.html, aumente VERSAO. */
const VERSAO = 'sintonia-v1.6.0';
const CASCA = ['./', './index.html', './sintonia.webmanifest', './icon-192.png', './icon-512.png', './maskable-512.png', './apple-touch-icon.png', './figtree.woff2'];
const EXTRA = 'https://cdn.jsdelivr.net/npm/jsmediatags@3.9.7/dist/jsmediatags.min.js';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(CASCA).then(() => c.add(EXTRA).catch(() => {}))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Página: rede primeiro (pega a versão nova), cópia guardada se estiver sem internet
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => {
      if (r.ok) { const c = r.clone(); caches.open(VERSAO).then(x => x.put('./index.html', c)); }
      return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // Arquivos do app e a biblioteca de etiquetas: cópia guardada primeiro
  if (url.origin === location.origin || url.href === EXTRA) e.respondWith(caches.match(req).then(r => r || fetch(req)));
  // Músicas, rádios, capas e buscas vão direto à rede
});

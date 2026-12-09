// Офлайн-кэш: приложение открывается без интернета.
// Новая версия ставится кнопкой «Обновить» в настройках (её показывает version.json).
const CACHE = 'tasks-v3.1';
const FILES = ['./', './index.html', './app.js', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/version.json')) return; // всегда из сети
  e.respondWith(caches.open(CACHE).then(cache =>
    cache.match(req, { ignoreSearch: true }).then(cached => {
      const fresh = fetch(req, { cache: 'no-cache' }).then(res => {
        if (res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => cached);
      return cached || fresh;
    })
  ));
});

/* ---------- уведомления (Web Push) ----------
   Сервер присылает только {k, id | p}: тексты задач берутся из памяти телефона (IndexedDB tasks-app). */
function readState() {
  return new Promise(res => {
    try {
      const r = indexedDB.open('tasks-app', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => { try { const q = r.result.transaction('kv').objectStore('kv').get('state'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); } catch (e) { res(null); } };
      r.onerror = () => res(null);
    } catch (e) { res(null); }
  });
}
const Q = { 1: 'Важно и срочно', 2: 'Важно, не срочно', 3: 'Срочно, не важно', 4: 'Не важно, не срочно' };
function winNow(w) {
  const d = new Date(), m = d.getHours() * 60 + d.getMinutes(), wd = d.getDay();
  if (w.days === 'wd' && (wd === 0 || wd === 6)) return false;
  if (w.days === 'we' && wd > 0 && wd < 6) return false;
  const f = w.from ? +w.from.slice(0, 2) * 60 + +w.from.slice(3) : null, t = w.to ? +w.to.slice(0, 2) * 60 + +w.to.slice(3) : null;
  if (f != null && t != null && f > t) return m >= f || m < t;
  return (f == null || m >= f) && (t == null || m < t);
}
function tasksWord(n) { const a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? 'задача' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'задачи' : 'задач'); }
async function buildNote(d) {
  const D = await readState(), base = { icon: 'icon-192.png', badge: 'icon-192.png', data: {} };
  if (d.k === 'test') return ['Мои задачи', { ...base, body: 'Уведомления работают', tag: 'test' }];
  if (d.k === 't') {
    const t = D && (D.tasks || []).find(x => x.id === d.id);
    return [t ? t.title : 'Напоминание', { ...base, tag: 't:' + d.id, data: { t: d.id },
      body: t ? (t.note ? t.note.split('\n')[0].slice(0, 120) : t.q ? Q[t.q] : 'Напоминание') : 'Задача изменена или удалена' }];
  }
  if (d.k === 'p') {
    const pl = D && (D.places || []).find(x => x.id === d.p), name = pl ? pl.name : 'Место';
    const list = D ? (D.tasks || []).filter(t => t.st !== 'done' && t.pl && t.pl.id === d.p && (t.pl.ev || 'in') === (d.ev || 'in') && winNow(t.pl)) : [];
    list.sort((a, b) => (a.q || 5) - (b.q || 5));
    const lines = list.slice(0, 4).map(t => t.title);
    if (list.length > 4) lines.push('и ещё ' + (list.length - 4));
    return [name + (list.length ? ' · ' + tasksWord(list.length) : ''), { ...base, tag: 'p:' + d.p, data: { p: d.p },
      body: lines.length ? lines.join('\n') : (d.ev === 'out' ? 'Уходишь — проверь задачи этого места' : 'Задачи этого места') }];
  }
  return ['Мои задачи', base];
}
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil(buildNote(d).then(([title, opt]) => self.registration.showNotification(title, opt)));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data || {}, hash = d.t ? '#t=' + d.t : d.p ? '#p=' + d.p : '';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) { c.postMessage({ open: hash }); return c.focus(); }
    return clients.openWindow('./' + hash);
  }));
});

// Сервер приложения «Мои задачи». Cloudflare Worker, нужно KV-хранилище с именем привязки DATA.
// Ключ: если задан секрет KEY — используется он. Иначе сервер запоминает первый
// присланный ключ (от 16 символов) и дальше принимает только его.
// Каждый запрос — с заголовком X-Key: <ключ из настроек приложения>.
//   GET  /ping       — проверка связи {ok, v}; без ключа — {error:'key'} (значит, сервер работает)
//   GET  /sync/ver   — номер версии синхронизации {v}
//   GET  /sync       — зашифрованные данные {v, blob} (сервер их прочитать не может: ключ шифрования только на устройствах)
//   POST /sync       — {base, blob}: сохранить, если base совпадает с текущей версией, иначе 409 {v}; {force:true} — перезаписать
//   POST /sync/clear — удалить данные синхронизации
//   GET|POST /at/<ключ>/<место>/<in|out> — сигнал из «Команд» iPhone: пришёл / ушёл (ключ в адресе, чтобы
//                 в «Командах» хватило одного действия «Получить содержимое URL»). Хранится текущее место и
//                 последние 50 сигналов (KV loc:log), без координат.
//   GET  /loc        — приложение забирает сигналы {cur, log}
//   Напоминания (Web Push, версия 4):
//   GET  /push/key    — публичный VAPID-ключ сервера (создаётся сам при первом запросе)
//   POST /push/sub    — {sub, dev}: подписка устройства на push; POST /push/unsub {endpoint}
//   POST /push/test   — прислать тестовое уведомление на все устройства
//   GET  /push/status — устройства с уведомлениями и что запланировано
//   POST /plan        — {tz, at:[{i,t}], pl:{место:[{ev,from,to,days}]}}: расписание БЕЗ текстов задач
//   Cron раз в минуту: напоминания по времени и «место + время» (пришёл раньше окна — push в начале окна).
//   В push уходит только {k, id | p}: тексты задач телефон берёт из своей памяти.
// Любая ошибка возвращается текстом {error, note} — её видно, если открыть адрес/ping в браузере.

const SERVER_VERSION = 4;
const SUB = 'https://orifjonsultonov11-a11y.github.io/tasks/';  // контакт для push-сервисов (VAPID sub)
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Key',
  'Access-Control-Max-Age': '86400',
};
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

// KV-хранилище, а не другая привязка (D1, R2, переменная) с тем же именем
const isKV = x => !!x && typeof x.get === 'function' && typeof x.put === 'function' && typeof x.getWithMetadata === 'function';

/* ---------- Web Push: VAPID (ES256) + шифрование aes128gcm (RFC 8291) ---------- */
const te = s => new TextEncoder().encode(s);
const b64u = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const ub64 = s => { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); s += '==='.slice((s.length + 3) % 4); const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };

async function vapid(env) {
  let v = await env.DATA.get('push:vapid', 'json');
  if (v) return v;
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  v = { pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), jwk: await crypto.subtle.exportKey('jwk', k.privateKey) };
  await env.DATA.put('push:vapid', JSON.stringify(v));
  return v;
}
async function vapidAuth(v, endpoint) {
  const h = b64u(te(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const c = b64u(te(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUB })));
  const key = await crypto.subtle.importKey('jwk', v.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te(h + '.' + c));
  return 'vapid t=' + h + '.' + c + '.' + b64u(sig) + ', k=' + v.pub;
}
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
async function encrypt(sub, payload) {
  const ua = ub64(sub.keys.p256dh), auth = ub64(sub.keys.auth);
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(auth, secret, cat(te('WebPush: info\0'), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(te(JSON.stringify(payload)), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), asPub, ct);
}
async function sendPush(env, payload) {
  const subs = (await env.DATA.get('push:subs', 'json')) || [];
  if (!subs.length) return { sent: 0, failed: 0, codes: [] };
  const v = await vapid(env), gone = [], codes = [];
  let sent = 0, failed = 0;
  for (const s of subs) {
    try {
      const r = await fetch(s.endpoint, { method: 'POST', body: await encrypt(s, payload), headers: {
        'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high', Authorization: await vapidAuth(v, s.endpoint) } });
      codes.push(r.status);
      if (r.status === 404 || r.status === 410) gone.push(s.endpoint); else if (r.ok) sent++; else failed++;
    } catch (e) { failed++; codes.push(String((e && e.message) || e).slice(0, 80)); }
  }
  if (gone.length) await env.DATA.put('push:subs', JSON.stringify(subs.filter(s => !gone.includes(s.endpoint))));
  return { sent, failed, codes };
}

/* ---------- расписание: окна мест в местном времени (tz — getTimezoneOffset() телефона) ---------- */
const toMin = s => { if (!s) return null; const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
function winActive(w, tz, now = Date.now()) {
  const d = new Date(now - (tz || 0) * 60000), m = d.getUTCHours() * 60 + d.getUTCMinutes(), wd = d.getUTCDay();
  if (w.days === 'wd' && (wd === 0 || wd === 6)) return false;
  if (w.days === 'we' && wd > 0 && wd < 6) return false;
  const f = toMin(w.from), t = toMin(w.to);
  if (f != null && t != null && f > t) return m >= f || m < t;  // окно через полночь
  return (f == null || m >= f) && (t == null || m < t);
}
const wkey = w => [w.ev || 'in', w.from || '', w.to || '', w.days || 'all'].join('|');
// одно уведомление на каждое окно за визит: пришёл в 17:10 — «весь день» сразу, «после 19:00» — в 19:00
async function placeCheck(env, cur, plan, state) {
  if (!cur || !plan || !plan.pl) return false;
  const wins = (plan.pl[cur.p] || []).filter(w => (w.ev || 'in') === cur.e && winActive(w, plan.tz));
  if (!wins.length) return false;
  const v = state.visit[cur.p] && state.visit[cur.p].t === cur.t ? state.visit[cur.p] : { t: cur.t, w: [] };
  const fresh = wins.filter(w => !v.w.includes(wkey(w)));
  if (!fresh.length) return false;
  v.w.push(...fresh.map(wkey));
  state.visit[cur.p] = v;
  await sendPush(env, { k: 'p', p: cur.p, ev: cur.e });
  return true;
}
const getState = async env => Object.assign({ sent: {}, visit: {} }, (await env.DATA.get('push:state', 'json')) || {});
async function putState(env, state) {
  const old = Date.now() - 7 * 864e5;
  for (const k of Object.keys(state.sent)) if (state.sent[k] < old) delete state.sent[k];
  for (const k of Object.keys(state.visit)) if (state.visit[k].t < old) delete state.visit[k];
  await env.DATA.put('push:state', JSON.stringify(state));
}
async function tick(env) {
  if (!env.DATA || !isKV(env.DATA)) return;
  const plan = await env.DATA.get('plan', 'json');
  if (!plan) return;
  const now = Date.now(), due = (plan.at || []).filter(x => x.t <= now + 30000 && x.t > now - 3 * 60000);
  const cur = await env.DATA.get('loc:cur', 'json');
  const atPlace = cur && cur.e === 'in' && now - cur.t < 18 * 3600e3 && (plan.pl || {})[cur.p];
  if (!due.length && !atPlace) return;
  const state = await getState(env);
  let ch = false;
  for (const x of due) {
    const k = x.i + '@' + x.t;
    if (state.sent[k]) continue;
    state.sent[k] = now; ch = true;
    await sendPush(env, { k: 't', id: x.i });
  }
  if (atPlace && await placeCheck(env, cur, plan, state)) ch = true;
  if (ch) await putState(env, state);
}

async function handle(req, env) {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (!env || !env.DATA) return json({ error: 'kv', note: 'Нет привязки DATA: Settings → Bindings → Add → KV namespace, имя переменной DATA → Deploy' }, 500);
  if (!isKV(env.DATA)) return json({ error: 'kv', note: 'Привязка DATA — не KV namespace. Удали её и добавь заново именно как KV namespace' }, 500);
  const url = new URL(req.url);
  let real = env.KEY || await env.DATA.get('cfg:key');

  // сигнал из «Команд»: ключ — часть адреса
  const at = url.pathname.match(/^\/at\/([^/]+)\/([\w-]{1,40})\/(in|out)\/?$/);
  if (at) {
    if (!real || decodeURIComponent(at[1]) !== real) return json({ error: 'key', note: 'Неверная ссылка — скопируй её заново в приложении' }, 401);
    const ev = { p: at[2], e: at[3], t: Date.now() };
    const log = (await env.DATA.get('loc:log', 'json')) || [];
    log.push(ev);
    await env.DATA.put('loc:log', JSON.stringify(log.slice(-50)));
    await env.DATA.put('loc:cur', JSON.stringify(ev));
    let pushed = false;
    try { const plan = await env.DATA.get('plan', 'json'); if (plan) { const st = await getState(env); if (await placeCheck(env, ev, plan, st)) { pushed = true; await putState(env, st); } } } catch {}
    return json({ ok: true, place: ev.p, event: ev.e === 'in' ? 'пришёл' : 'ушёл', push: pushed });
  }

  const key = req.headers.get('X-Key') || '';
  if (!real && key.length >= 16) { await env.DATA.put('cfg:key', key); real = key; }
  if (!real || key !== real) return json({ error: 'key', note: 'Сервер работает. Нужен ключ из приложения' }, 401);

  const p = url.pathname;
  if (p === '/ping') return json({ ok: true, v: SERVER_VERSION });
  if (p === '/push/key' && req.method === 'GET') return json({ key: (await vapid(env)).pub });
  if (p === '/push/sub' && req.method === 'POST') {
    const b = await req.json().catch(() => ({})), s = b.sub;
    if (!s || typeof s.endpoint !== 'string' || !/^https:\/\//.test(s.endpoint) || !s.keys || !s.keys.p256dh || !s.keys.auth) return json({ error: 'sub' }, 400);
    const subs = ((await env.DATA.get('push:subs', 'json')) || []).filter(x => x.endpoint !== s.endpoint);
    subs.push({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth }, dev: String(b.dev || '').slice(0, 30), t: Date.now() });
    await env.DATA.put('push:subs', JSON.stringify(subs.slice(-10)));
    return json({ ok: true, n: Math.min(subs.length, 10) });
  }
  if (p === '/push/unsub' && req.method === 'POST') {
    const b = await req.json().catch(() => ({}));
    const subs = ((await env.DATA.get('push:subs', 'json')) || []).filter(x => x.endpoint !== b.endpoint);
    await env.DATA.put('push:subs', JSON.stringify(subs));
    return json({ ok: true, n: subs.length });
  }
  if (p === '/push/test' && req.method === 'POST') return json(await sendPush(env, { k: 'test' }));
  if (p === '/push/status' && req.method === 'GET') {
    const subs = (await env.DATA.get('push:subs', 'json')) || [], plan = await env.DATA.get('plan', 'json');
    return json({ subs: subs.map(s => ({ dev: s.dev, t: s.t, end: s.endpoint.slice(-12) })), plan: plan ? { at: (plan.at || []).length, places: Object.keys(plan.pl || {}).length, t: plan.t } : null });
  }
  if (p === '/plan' && req.method === 'POST') {
    const text = await req.text();
    if (text.length > 200000) return json({ error: 'too big' }, 413);
    let b; try { b = JSON.parse(text); } catch { return json({ error: 'json' }, 400); }
    const at = (Array.isArray(b.at) ? b.at : []).filter(x => x && typeof x.i === 'string' && +x.t > 0).slice(0, 2000).map(x => ({ i: x.i.slice(0, 40), t: +x.t }));
    const pl = {};
    for (const [k, ws] of Object.entries(b.pl || {})) if (/^[\w-]{1,40}$/.test(k) && Array.isArray(ws))
      pl[k] = ws.slice(0, 50).map(w => ({ ev: w.ev === 'out' ? 'out' : 'in', from: /^\d\d:\d\d$/.test(w.from) ? w.from : null, to: /^\d\d:\d\d$/.test(w.to) ? w.to : null, days: ['wd', 'we'].includes(w.days) ? w.days : 'all' }));
    await env.DATA.put('plan', JSON.stringify({ tz: Math.max(-840, Math.min(840, +b.tz || 0)), at, pl, t: Date.now() }));
    return json({ ok: true });
  }
  if (p === '/loc' && req.method === 'GET') return json({ cur: await env.DATA.get('loc:cur', 'json'), log: (await env.DATA.get('loc:log', 'json')) || [] });
  if (p === '/sync/ver' && req.method === 'GET') return json({ v: +(await env.DATA.get('sync:ver')) || 0 });
  if (p === '/sync' && req.method === 'GET') return json((await env.DATA.get('sync:data', 'json')) || { v: 0, blob: null });
  if (p === '/sync' && req.method === 'POST') {
    const text = await req.text();
    if (text.length > 20e6) return json({ error: 'too big' }, 413);
    let b; try { b = JSON.parse(text); } catch { return json({ error: 'json' }, 400); }
    if (typeof b.blob !== 'string' || !b.blob) return json({ error: 'blob' }, 400);
    const cur = +(await env.DATA.get('sync:ver')) || 0;
    if (!b.force && +b.base !== cur) return json({ error: 'conflict', v: cur }, 409);
    const v = cur + 1;
    await env.DATA.put('sync:data', JSON.stringify({ v, blob: b.blob, t: Date.now() }));
    await env.DATA.put('sync:ver', String(v));
    return json({ ok: true, v });
  }
  if (p === '/sync/clear' && req.method === 'POST') {
    await env.DATA.delete('sync:data');
    await env.DATA.put('sync:ver', String((+(await env.DATA.get('sync:ver')) || 0) + 1));
    return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
}

export default {
  async fetch(req, env) {
    try { return await handle(req, env); }
    catch (e) { return json({ error: 'exception', note: String((e && e.message) || e).slice(0, 300) }, 500); }
  },
  // Cron Trigger «* * * * *» (раз в минуту): напоминания по времени и «место + время»
  async scheduled(event, env, ctx) { ctx.waitUntil(tick(env).catch(() => {})); },
};
// для локальных тестов (на Cloudflare не используется)
globalThis.__tasksWorker = { winActive, encrypt, tick, sendPush, placeCheck };

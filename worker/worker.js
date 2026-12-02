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
// Любая ошибка возвращается текстом {error, note} — её видно, если открыть адрес/ping в браузере.

const SERVER_VERSION = 3;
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
    return json({ ok: true, place: ev.p, event: ev.e === 'in' ? 'пришёл' : 'ушёл' });
  }

  const key = req.headers.get('X-Key') || '';
  if (!real && key.length >= 16) { await env.DATA.put('cfg:key', key); real = key; }
  if (!real || key !== real) return json({ error: 'key', note: 'Сервер работает. Нужен ключ из приложения' }, 401);

  const p = url.pathname;
  if (p === '/ping') return json({ ok: true, v: SERVER_VERSION });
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
};

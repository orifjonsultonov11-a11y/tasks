// Сервер приложения «Мои задачи». Cloudflare Worker, нужно KV-хранилище с именем привязки DATA.
// Ключ: если задан секрет KEY — используется он. Иначе сервер запоминает первый
// присланный ключ (от 16 символов) и дальше принимает только его.
// Каждый запрос — с заголовком X-Key: <ключ из настроек приложения>.
//   GET  /ping       — проверка связи {ok, v}
//   GET  /sync/ver   — номер версии синхронизации {v}
//   GET  /sync       — зашифрованные данные {v, blob} (сервер их прочитать не может: ключ шифрования только на устройствах)
//   POST /sync       — {base, blob}: сохранить, если base совпадает с текущей версией, иначе 409 {v}; {force:true} — перезаписать
//   POST /sync/clear — удалить данные синхронизации

const SERVER_VERSION = 1;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Key',
  'Access-Control-Max-Age': '86400',
};
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    if (!env.DATA) return json({ error: 'kv', note: 'Нет привязки KV с именем DATA' }, 500);
    const url = new URL(req.url);
    const key = req.headers.get('X-Key') || '';
    let real = env.KEY || await env.DATA.get('cfg:key');
    if (!real && key.length >= 16) { await env.DATA.put('cfg:key', key); real = key; }
    if (!real || key !== real) return json({ error: 'key' }, 401);

    const p = url.pathname;
    if (p === '/ping') return json({ ok: true, v: SERVER_VERSION });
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
  },
};

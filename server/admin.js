// La parte del servidor de /ajustes. Todo pide sesión salvo entrar.
import fs from 'node:fs';
import path from 'node:path';
import { OWNER, Oops, PLANS } from './shop.js';
import { SONGS_DIR, TYPES, addClip, addList, dropClip, own, setStock, stock } from './songs.js';

const CHUNK = 768 * 1024, BIG = 40 * 1024 * 1024; // por trozos: muchos proxys no dejan pasar más de 1 MB
const LINES = ['¡Ha llegado Lucía! Ya podemos empezar a perder la dignidad.', '¡Paradón de Martín! Cecilia no se lo cree.', 'Lucía, ¿te traigo un café mientras lo piensas?'];
class Bad extends Error { constructor(m, status = 400) { super(m); this.status = status; } }

function body(req, max) {
  return new Promise((ok, no) => { const l = []; let n = 0; req.on('data', (d) => { n += d.length; if (n > max) { no(new Bad('Es demasiado grande.', 413)); req.destroy(); } else l.push(d); }).on('end', () => ok(Buffer.concat(l))).on('error', no); });
}
const cookie = (req) => /(?:^|;\s*)ajustes=([0-9a-f]{64})/.exec(req.headers.cookie || '')?.[1];
/** Nombre de archivo sin rutas ni sorpresas. */
function safe(name) {
  const n = path.basename(String(name).replace(/[\\/]/g, ' ')).replace(/[\p{C}<>:"|?*]/gu, '').replace(/^\.+/, '').trim(), ext = path.extname(n).toLowerCase();
  if (!TYPES[ext] || !n.slice(0, -ext.length).trim() || n.length > 150) throw new Bad('Solo valen canciones en MP3, M4A, OGG o WAV.'); return n;
}
const songs = () => { try { return fs.readdirSync(SONGS_DIR).filter((n) => n[0] !== '.' && TYPES[path.extname(n).toLowerCase()]).sort((a, b) => a.localeCompare(b, 'es')); } catch { return []; } };

export function admin({ settings, speaker, news, shop, blog }) {
  const all = () => ({
    voice: settings.voice, status: speaker.status, hasKey: !!settings.key, keyFromEnv: !settings.data.elevenKey && !!settings.key, elevenVoice: settings.elevenVoice, limit: settings.limit, whole: settings.whole,
    pin: settings.pin, url: settings.data.url || '', songs: songs(), clips: own(), stock: { ...stock(), list: undefined }, news: news?.()?.status || { state: 'off' },
    shop: shop?.report, posts: blog?.all,
  });
  const voices = async (call = speaker.call()) => { try { const r = await (await call('/v2/voices?page_size=100')).json(); return (r.voices || []).map((v) => ({ id: v.voice_id, name: v.name, lang: v.labels?.language || '' })); } catch (e) { throw new Bad(e.message, 502); } };

  const act = {
    'GET ': () => all(),
    'GET voces': async () => { if (!settings.key) throw new Bad('Falta la clave.'); return { voices: await voices() }; },
    async 'POST '(m) {
      const p = {};
      if ('key' in m) {
        const key = String(m.key || '').trim(); if (key && !/^[\w-]{10,200}$/.test(key)) throw new Bad('Eso no parece una clave de ElevenLabs.');
        const before = settings.data.elevenKey; if (key) { settings.data.elevenKey = key; try { await voices(); } finally { settings.data.elevenKey = before; } }
        p.elevenKey = key; p.elevenVoice = ''; if (key) p.voice = 'elevenlabs'; else if (settings.voice === 'elevenlabs') p.voice = 'hombre';
      }
      if ('voice' in m) { if (!['hombre', 'mujer', 'elevenlabs', 'no'].includes(m.voice)) throw new Bad('Esa voz no existe.'); p.voice = m.voice; }
      if ('elevenVoice' in m) { if (!/^\w{0,60}$/.test(m.elevenVoice)) throw new Bad('Esa voz no existe.'); p.elevenVoice = m.elevenVoice; }
      if ('limit' in m) { const n = Math.round(Number(m.limit)); if (!(n >= 100 && n <= 1e6)) throw new Bad('El tope diario va de 100 a 1.000.000 caracteres.'); p.limit = n; }
      if ('whole' in m) p.whole = !!m.whole;
      if ('pin' in m) { if (!/^(\d{4,8})?$/.test(m.pin)) throw new Bad('El PIN son de 4 a 8 cifras.'); p.pin = m.pin; }
      if ('url' in m) { const u = String(m.url).trim().replace(/\/+$/, ''); if (u && !/^https?:\/\/[\w.-]+(:\d+)?$/i.test(u)) throw new Bad('Escríbela completa, por ejemplo https://tv.ejemplo.com'); p.url = u; }
      settings.save(p); if (['elevenKey', 'voice', 'elevenVoice', 'limit', 'whole'].some((k) => k in p)) speaker.apply();
      return all();
    },
    /** Mirar ahora si hay versión nueva. Si la hay y nadie juega, se pone en segundo plano. */
    'POST actualizar': async () => { const u = news?.(); if (!u) throw new Bad('Aquí no se actualiza sola.'); await Promise.race([u.check(), new Promise((r) => { setTimeout(r, 4000).unref(); })]); return all(); },
    async 'POST probar'(m) {
      const file = await Promise.race([speaker.sample(String(m.voice), LINES[(m.n | 0) % LINES.length]), new Promise((r) => { setTimeout(r, 20000, null).unref(); })]);
      if (!file) throw new Bad(speaker.status.error || 'Esa voz todavía no está lista.', 503); return { url: `/audio/${file}` };
    },
    async 'POST clave'(m) {
      if (!await settings.check(String(m.old || ''))) { settings.brake.hit(); throw new Bad('La contraseña actual no es esa.', 403); }
      strong(m.pass); await settings.setPass(m.pass); return { enter: true };
    },
    // ---------- negocio ----------
    async 'POST tienda'(m) {
      const next = { ...shop.conf };
      if ('owner' in m) { next.owner = Object.fromEntries(OWNER.map((k) => [k, String(m.owner?.[k] || '').trim().slice(0, 200)])); if (next.owner.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.owner.email)) throw new Bad('Ese correo no está bien escrito.'); }
      if ('prices' in m) next.prices = Object.fromEntries(Object.keys(PLANS).map((k) => { const n = Math.round(Number(String(m.prices?.[k]).replace(',', '.')) * 100); if (!(n >= 100 && n <= 200000)) throw new Bad('Los precios van de 1 a 2.000 euros.'); return [k, n]; }));
      if ('pina' in m) { let url = String(m.pina?.url || '').trim(); if (url) { if (!/^https?:/.test(url)) url = `https://${url}`; try { const u = new URL(url); if (u.protocol !== 'https:' || u.username || !u.hostname.includes('.')) throw 0; url = u.origin + (u.pathname === '/' ? '' : u.pathname); } catch { throw new Bad('La dirección de Haz Piña tiene que ser completa y con https.'); } } next.pina = { url, note: String(m.pina?.note || '').trim().slice(0, 140) }; }
      if ('on' in m) { if (m.on && shop.missing.length) throw new Bad(`Antes falta ${shop.missing.join(', ')}.`); next.on = !!m.on; }
      settings.save({ shop: next }); if (m.key) await shop.connect(String(m.key).trim()); return all();
    },
    'POST regalo': (m) => { shop.gift(m.kind, m.note); return all(); },
    'POST devolver': async (m) => { const p = shop.find(m.code); if (!p?.owed) throw new Bad('Esa devolución ya está hecha.'); await shop.refund(p); return all(); },
    'POST articulo': (m) => { blog.put(m); return all(); },
    'DELETE articulo': (m, q) => { blog.drop(q.get('slug')); return all(); },
    'POST video': async (m) => { const r = await addClip(m); if (r.error) throw new Bad(r.error); return all(); },
    'POST videos': (m) => { const r = addList(m.text); if (r.error) throw new Bad(r.error); return all(); },
    'GET lista': () => ({ list: stock().list.map(({ id, title, year }) => ({ id, title, year })) }),
    'POST lista': (m) => { const r = setStock({ on: typeof m.on === 'boolean' ? m.on : undefined, back: !!m.back }); if (r.error) throw new Bad(r.error, 500); return all(); },
    'DELETE video': (m, q) => { dropClip(q.get('id')); return all(); },
    'DELETE cancion': (m, q) => { const n = q.get('nombre'); if (!songs().includes(n)) throw new Bad('Esa canción ya no está.', 404); try { fs.unlinkSync(path.join(SONGS_DIR, n)); } catch { throw new Bad('No se puede borrar en la carpeta de canciones.', 500); } return all(); },
  };
  const strong = (p) => { if (typeof p !== 'string' || p.length < 8 || p.length > 200) throw new Bad('La contraseña necesita 8 caracteres como mínimo.'); };
  /** Un trozo de canción: se escribe aparte y solo al final aparece en la lista. */
  async function upload(req, q) {
    const name = safe(q.get('nombre')), from = Number(q.get('desde')) || 0, id = /^\w{8,32}$/.exec(q.get('id') || '')?.[0], data = await body(req, CHUNK); if (!id) throw new Bad('Falta el identificador.');
    const tmp = path.join(SONGS_DIR, `.sube-${id}`);
    try {
      fs.mkdirSync(SONGS_DIR, { recursive: true });
      if (!from) { for (const f of fs.readdirSync(SONGS_DIR)) if (/^\.sube-/.test(f) && Date.now() - fs.statSync(path.join(SONGS_DIR, f)).mtimeMs > 36e5) fs.unlinkSync(path.join(SONGS_DIR, f)); if (songs().length >= 500) throw new Bad('Ya hay 500 canciones.'); fs.writeFileSync(tmp, data); }
      else { if (fs.statSync(tmp).size !== from) throw new Bad('Se ha cortado la subida. Prueba otra vez.', 409); fs.appendFileSync(tmp, data); }
      if (fs.statSync(tmp).size > BIG) { fs.unlinkSync(tmp); throw new Bad('Como mucho, 40 MB por canción.', 413); }
      if (q.get('fin')) fs.renameSync(tmp, path.join(SONGS_DIR, name));
    } catch (e) { if (e instanceof Bad) throw e; throw new Bad(`No se puede escribir en la carpeta de canciones (${e.code || e.message}).`, 500); }
    return q.get('fin') ? all() : {};
  }

  return async function handle(req, res, where, q) {
    const reply = (status, m, head) => { if (!res.headersSent) res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...head }).end(JSON.stringify(m)); };
    const secure = String(req.headers['x-forwarded-proto'] || '').startsWith('https') ? '; Secure' : '', put = (t, age) => ({ 'set-cookie': `ajustes=${t}; Path=/api/ajustes; HttpOnly; SameSite=Strict; Max-Age=${age}${secure}` });
    try {
      // Otra web no puede mandar esta cabecera sin permiso: evita que actúe en nombre de quien tiene la sesión.
      if (req.method !== 'GET' && !req.headers['x-tvparty']) throw new Bad('Petición no válida.', 403);
      if (where === 'cancion' && req.method === 'PUT') { if (!settings.valid(cookie(req))) throw new Bad('Entra otra vez.', 401); return reply(200, await upload(req, q)); }
      let m = {}; if (req.method === 'POST') { try { m = JSON.parse((await body(req, 524288)).toString() || '{}') || {}; } catch (e) { throw e instanceof Bad ? e : new Bad('Petición no válida.'); } }
      if (req.method === 'POST' && where === 'entrar') {
        if (settings.brake.on) throw new Bad('Demasiados intentos. Espera cinco minutos.', 429);
        settings.load();
        if (!settings.claimed) { if (!settings.isCode(String(m.code || ''))) { settings.brake.hit(); throw new Bad('Ese código no es. Está en el registro del servidor.', 403); } strong(m.pass); await settings.setPass(m.pass); }
        else if (!await settings.check(String(m.pass || ''))) { settings.brake.hit(); throw new Bad('Esa contraseña no es.', 403); }
        return reply(200, all(), put(settings.open(), 2592000));
      }
      if (!settings.valid(cookie(req))) return reply(401, { error: 'Entra otra vez.', first: !settings.claimed });
      if (req.method === 'POST' && where === 'salir') { settings.close(cookie(req)); return reply(200, {}, put('', 0)); }
      const f = act[`${req.method} ${where}`]; if (!f) throw new Bad('No existe.', 404);
      if (where === 'clave' && settings.brake.on) throw new Bad('Demasiados intentos. Espera cinco minutos.', 429);
      const out = await f(m, q); if (out.enter) return reply(200, {}, put(settings.open(), 2592000)); reply(200, out);
    } catch (e) { const known = e instanceof Bad || e instanceof Oops; if (!known) console.error('Ajustes:', e.message); reply(known ? e.status : 500, { error: known ? e.message : 'Algo ha fallado en el servidor.' }); }
  };
}

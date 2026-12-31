// La parte del servidor de /admin (y /ajustes, que es la misma). Todo pide sesión salvo entrar.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AUDIO_DIR } from './audio.js';
import { faults } from './faults.js';
import { GAMES } from './games/index.js';
import { DECKS, TEXTS, cards, lines, texts } from './own.js';
import QRCode from 'qrcode';
import { CLIPS, KINDS, OWNER, Oops, PLANS } from './shop.js';
import { mark } from './site.js';
import { FOLDER, PLACES, TUNES as HOUSE, check as fits, files as ambient, quiet } from './score.js';
import { Cloud } from './soundcloud.js';
import { Keys, SCOPES } from './agents.js';
import { RANGES, csv, metrics } from './stats.js';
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
  if (!TYPES[ext] || !n.slice(0, -ext.length).trim() || n.length > 150) throw new Bad('Ese formato no suena en las teles. Valen MP3, M4A, AAC, OGG, OPUS, FLAC, WAV y WEBM.'); return n;
}
const songs = () => { try { return fs.readdirSync(SONGS_DIR).filter((n) => n[0] !== '.' && TYPES[path.extname(n).toLowerCase()]).sort((a, b) => a.localeCompare(b, 'es')); } catch { return []; } };

/** Lo que se apunta en la actividad. */
const DID = { 'POST tienda': 'Cambios en la venta', 'POST regalo': 'Pase regalado', 'POST cuenta': 'Cuenta creada o cambiada', 'DELETE cuenta': 'Cuenta borrada', 'POST devolver': 'Devolución reintentada', 'POST pase': 'Pase cambiado', 'POST articulo': 'Artículo guardado', 'DELETE articulo': 'Artículo quitado', 'POST agente': 'Clave de agente creada', 'DELETE agente': 'Clave de agente quitada', 'POST sesiones': 'Otras sesiones cerradas', 'POST textos': 'Textos de la web', 'POST juegos': 'Juegos', 'POST cartas': 'Contenido propio', 'POST sala': 'Salas', 'POST actualizar': 'Buscar actualización', 'POST forzar': 'Actualización forzada', 'POST volver': 'Vuelta a la versión anterior', 'POST reiniciar': 'Reinicio', 'POST restaurar': 'Copia restaurada', 'POST clave': 'Contraseña cambiada', 'POST lista': 'Lista de canciones', 'POST fuente': 'De dónde sale la música', 'POST nube': 'SoundCloud', 'POST ambiente': 'Música de fondo', 'DELETE ambiente': 'Música de fondo', 'POST grabar': 'Grabación del presentador', 'POST video': 'Canción añadida', 'POST videos': 'Canciones añadidas', 'DELETE video': 'Canción quitada', 'DELETE cancion': 'Archivo de música quitado', 'GET copia': 'Copia descargada', 'GET ventas': 'Ventas descargadas', 'POST ': 'Ajustes' };
const started = Date.now();

export function admin({ settings, speaker, news, shop, blog, hub }) {
  const games = () => { const off = settings.data.games?.off || []; return GAMES.map((g) => ({ id: g.id, name: g.name, tag: g.tag, season: !!g.season, clip: CLIPS.has(g.id), off: off.includes(g.id), free: shop.free.has(g.id) })); };
  const words = () => Object.fromEntries(Object.entries(DECKS).map(([k, [name, sample, help]]) => { const b = settings.data.words?.[k]; return [k, { name, sample, help, only: !!b?.only, n: b?.list.length || 0, text: lines(b?.list) }]; }));
  const disk = () => { try { const s = fs.statfsSync(AUDIO_DIR); return { free: s.bavail * s.bsize, total: s.blocks * s.bsize }; } catch { return null; } };
  const box = () => ({ up: Math.round((Date.now() - started) / 1000), node: process.version, memory: process.memoryUsage().rss, ram: os.totalmem(), disk: disk(), faults: faults.slice(0, 20), acts: settings.data.acts || [], copies: copies(), sessions: (settings.data.sessions || []).filter((s) => s.until > Date.now()).length });
  const note = (what, by) => { try { settings.save({ acts: [{ at: Date.now(), what, ...(by && { by }) }, ...(settings.data.acts || [])].slice(0, 300) }); } catch (e) { console.error('Actividad:', e.message); } };
  const setGames = (m) => {
    const ok = (l) => [...new Set((Array.isArray(l) ? l : []).filter((id) => GAMES.some((g) => g.id === id)))], off = ok(m.off), free = ok(m.free).filter((id) => !CLIPS.has(id)), left = GAMES.filter((g) => !g.season && !off.includes(g.id));
    if (left.length < 10 || !left.some((g) => g.min === 1)) throw new Bad('Deja puestos al menos diez juegos de todo el año.'); settings.save({ games: { off, free } }); hub?.regames();
  };
  const setCards = (key, text, only) => {
    if (!Object.hasOwn(DECKS, key)) throw new Bad('Esa lista no existe.'); const list = cards(key, text), all = { ...settings.data.words }; if (list.length) all[key] = { list, only: !!only }; else delete all[key]; settings.save({ words: Object.keys(all).length ? all : undefined });
    for (const r of hub?.rooms.values() || []) for (const k of ['', ':k']) r.decks.delete(`${key}@mias${k}`);
  };
  const cloud = settings && new Cloud(settings), keys = new Keys(settings), KEPT = path.join(path.dirname(settings.file), '.copias');
  const copies = () => { try { return fs.readdirSync(KEPT).filter((f) => /^sofarra-[\d-]{10}\.json$/.test(f)).sort().reverse(); } catch { return []; } };
  /** Una copia entera al día, sin claves, y se guardan las de dos semanas. */
  const keep = () => {
    if (!shop.file) return; const name = `sofarra-${shop.today()}.json`; if (copies()[0] === name) return;
    try { fs.mkdirSync(KEPT, { recursive: true, mode: 0o700 }); fs.writeFileSync(path.join(KEPT, `${name}.tmp`), copy(), { mode: 0o600 }); fs.renameSync(path.join(KEPT, `${name}.tmp`), path.join(KEPT, name)); for (const f of copies().slice(14)) fs.unlinkSync(path.join(KEPT, f)); } catch (e) { console.error('No se ha podido hacer la copia diaria:', e.message); }
  };
  /** Sin contraseña ni claves: esas se vuelven a poner a mano. */
  const copy = () => { const { pass: a, code, sessions, elevenKey, acts, agents, cloud: c, shop: s = {}, ...rest } = settings.data, { key, hook, hookId, on, ...sale } = s; return JSON.stringify({ sofarra: 1, at: new Date().toISOString(), settings: { ...rest, shop: sale }, blog: blog.own, passes: [...shop.passes.values()], days: shop.days }); };
  setTimeout(keep, 6e4).unref(); setInterval(keep, 36e5).unref();
  /** Lo que pide atención: gravedad, qué pasa y en qué sección se arregla. */
  /** La carpeta puede no existir todavía: entonces cuenta la de encima. */
  const writable = () => { let d = FOLDER; while (!fs.existsSync(d) && path.dirname(d) !== d) d = path.dirname(d); try { fs.accessSync(d, fs.constants.W_OK); return true; } catch { return false; } };
  const pending = () => {
    const l = [], n = news?.()?.status || { state: 'off' }, d = disk(), v = speaker?.status || {}, owed = [...shop.passes.values()].filter((p) => p.owed).length, soon = shop.sold.filter((p) => shop.live(p) && !p.gift && p.kind !== 'fiesta' && p.until - Date.now() < 30 * 864e5).length;
    if (owed) l.push(['bad', owed === 1 ? 'Hay una devolución que Stripe no hizo.' : `Hay ${owed} devoluciones que Stripe no hizo.`, 'ventas']);
    if (shop.on && settings.pin) l.push(['bad', 'Hay un PIN para abrir salas: quien compre no podrá jugar.', 'salas']);
    if (n.state === 'error') l.push(['bad', `La actualización ha fallado: ${n.error}`, 'sistema']); if (n.state === 'wait') l.push(['wait', 'Hay una versión nueva esperando a que nadie juegue.', 'sistema']);
    if (v.state === 'error' || v.state === 'key') l.push(['bad', `El presentador no tiene voz: ${v.error || 'falta la clave de ElevenLabs'}.`, 'presentador']);
    if (d && d.free < 5e8) l.push(['bad', `Queda poco disco: ${Math.round(d.free / 1e6)} MB.`, 'sistema']);
    if (!writable()) l.push(['bad', 'No se pueden subir canciones: el servidor no puede escribir en su carpeta.', 'ambiente']);
    if (!shop.locks) l.push(['wait', 'Cualquiera puede jugar a todos los juegos. Activa los de pago cuando quieras.', 'juegos']);
    if (!shop.conf.on) l.push(['off', shop.missing.length ? `La venta está cerrada. Falta ${shop.missing.join(', ')}.` : 'La venta está cerrada, pero ya está todo listo para abrirla.', 'planes']); else if (!shop.on) l.push(['bad', `La venta no funciona: falta ${shop.missing.join(', ')}.`, 'planes']); else if (shop.test) l.push(['wait', 'La venta está en pruebas: Stripe no cobra de verdad.', 'planes']);
    if (soon) l.push(['wait', soon === 1 ? 'Un pase de pago se acaba antes de 30 días.' : `${soon} pases de pago se acaban antes de 30 días.`, 'ventas']);
    if (!shop.pina?.url) l.push(['off', 'Haz Piña sale en la web, pero sin enlace. Falta su dirección.', 'pina']); return l;
  };
  const pass = (code) => { const p = shop.find(code); if (!p) throw new Bad('Ese pase no existe.', 404); return p; };
  const later = (f) => { setTimeout(f, 400).unref(); }; // primero contesta y luego se reinicia
  const updates = () => { const u = news?.(); if (!u) throw new Bad('Aquí no se actualiza sola: se hace a mano en el servidor.'); return u; };

  const all = () => ({
    script: speaker?.sizes || [], voice: settings.voice, status: speaker?.status || { state: 'off' }, hasKey: !!settings.key, keyFromEnv: !settings.data.elevenKey && !!settings.key, elevenVoice: settings.elevenVoice, elevenModel: settings.elevenModel, tone: settings.elevenTone, usage: speaker?.usage, limit: settings.limit, whole: settings.whole,
    pin: settings.pin, url: settings.data.url || '', base: settings.url, songs: songs(), clips: own(), stock: { ...stock(), list: undefined }, news: news?.()?.status || { state: 'off' },
    shop: shop?.report, posts: blog?.every, games: games(), words: words(), site: { ...settings.data.site }, texts: TEXTS, rooms: hub?.live || [], box: box(), pending: pending(), agents: keys.list(), scopes: SCOPES,
    source: settings.data.source || 'yt', lyrics: !!settings.data.lyrics, cloud: cloud.status, films: hub?.films || [], places: PLACES, house: HOUSE, ambient: ambient(), score: settings.data.score || {}, deaf: GAMES.filter(quiet).map((g) => g.id),
  });
  const voices = async (call = speaker.call()) => { try { const r = await (await call('/v2/voices?page_size=100')).json(); return (r.voices || []).map((v) => ({ id: v.voice_id, name: v.name, lang: v.labels?.language || '' })); } catch (e) { throw new Bad(e.message, 502); } };

  const act = {
    'GET ': () => all(),
    'GET voces': async () => { if (!settings.key) throw new Bad('Falta la clave.'); const call = speaker.call(), got = await voices(call); let account = null; try { const u = await (await call('/v1/user/subscription')).json(); if (u.character_limit) account = { used: u.character_count, limit: u.character_limit, reset: (u.next_character_count_reset_unix || 0) * 1000 }; } catch { /* hay claves sin ese permiso */ } let rates = null; try { const l = await (await call('/v1/models')).json(); rates = Object.fromEntries(l.filter((m) => m.model_rates?.character_cost_multiplier > 0).map((m) => [m.model_id, m.model_rates.character_cost_multiplier * (m.model_rates.cost_discount_multiplier ?? 1)])); } catch { /* se queda la tarifa conocida */ } return { voices: got, account, rates }; },
    'GET grabar': async (m, q) => { try { if (q.get('ver')) return { texts: await speaker.texts(q.get('ver')) }; return { plan: await speaker.plan(), usage: speaker.usage }; } catch (e) { throw new Bad(e.message, 502); } },
    async 'POST grabar'(m) { if (m.stop) { if (speaker.job) speaker.job.on = false; } else { if (!speaker.eleven) throw new Bad('Elige antes la voz de ElevenLabs.'); if (!Object.hasOwn(speaker.script, m.group || '')) throw new Bad('Esa tanda no existe.'); try { const n = Number(m.n) || Infinity; await speaker.record(m.group, n > 0 ? Math.ceil(n) : Infinity); } catch (e) { throw new Bad(e.message, 502); } } return { plan: await speaker.plan(), usage: speaker.usage }; },
    async 'POST '(m) {
      const p = {};
      if ('key' in m) {
        const key = String(m.key || '').trim(); if (key && !/^[\w-]{10,200}$/.test(key)) throw new Bad('Eso no parece una clave de ElevenLabs.');
        const before = settings.data.elevenKey; if (key) { settings.data.elevenKey = key; try { await voices(); } finally { settings.data.elevenKey = before; } }
        p.elevenKey = key; p.elevenVoice = ''; if (key) p.voice = 'elevenlabs'; else if (settings.voice === 'elevenlabs') p.voice = 'hombre';
      }
      if ('voice' in m) { if (!['hombre', 'mujer', 'elevenlabs', 'no'].includes(m.voice)) throw new Bad('Esa voz no existe.'); p.voice = m.voice; }
      if ('elevenVoice' in m) { if (!/^\w{0,60}$/.test(m.elevenVoice)) throw new Bad('Esa voz no existe.'); p.elevenVoice = m.elevenVoice; }
      if ('elevenModel' in m) { if (!/^eleven_[a-z0-9_]{2,40}$/.test(m.elevenModel)) throw new Bad('Ese modelo no existe.'); p.elevenModel = m.elevenModel; }
      if ('tone' in m) { const n = (x) => Math.round(Number(x) * 20) / 20, t = { stability: n(m.tone?.stability), style: n(m.tone?.style) }; if (![t.stability, t.style].every((x) => x >= 0 && x <= 1)) throw new Bad('Ese ajuste no vale.'); p.elevenTone = t; }
      if ('limit' in m) { const n = Math.round(Number(m.limit)); if (!(n >= 100 && n <= 1e6)) throw new Bad('El tope diario va de 100 a 1.000.000 caracteres.'); p.limit = n; }
      if ('whole' in m) p.whole = !!m.whole;
      if ('pin' in m) { if (!/^(\d{4,8})?$/.test(m.pin)) throw new Bad('El PIN son de 4 a 8 cifras.'); p.pin = m.pin; }
      if ('url' in m) { const u = String(m.url).trim().replace(/\/+$/, ''); if (u && !/^https?:\/\/[\w.-]+(:\d+)?$/i.test(u)) throw new Bad('Escríbela completa, por ejemplo https://tv.ejemplo.com'); p.url = u; }
      settings.save(p); if (['elevenKey', 'voice', 'elevenVoice', 'elevenModel', 'elevenTone', 'limit', 'whole'].some((k) => k in p)) speaker.apply();
      return all();
    },
    /** Mirar ahora si hay versión nueva. Si la hay y nadie juega, se pone en segundo plano. */
    'POST actualizar': async () => { const u = news?.(); if (!u) throw new Bad('Aquí no se actualiza sola.'); await Promise.race([u.check(), new Promise((r) => { setTimeout(r, 4000).unref(); })]); return all(); },
    /** Ahora mismo, aunque haya gente jugando. */
    'POST forzar': async () => { const u = updates(); await Promise.race([u.force(), new Promise((r) => { setTimeout(r, 4000).unref(); })]); return all(); },
    'POST volver': () => { const u = updates(); if (u.prev === null) throw new Bad('No hay ninguna versión anterior.'); later(() => { if (u.back()) u.swap(); }); return { again: true }; },
    'POST reiniciar': () => { const u = updates(); later(() => u.swap()); return { again: true }; },
    async 'POST probar'(m) {
      const file = await Promise.race([speaker.sample(String(m.voice), String(m.text || '').replace(/[\p{C}]/gu, ' ').trim().slice(0, 250) || LINES[(m.n | 0) % LINES.length]), new Promise((r) => { setTimeout(r, 20000, null).unref(); })]);
      if (!file) throw new Bad(speaker.status.error || 'Esa voz todavía no está lista.', 503); return { url: `/audio/${file}` };
    },
    async 'POST clave'(m) {
      if (!await settings.check(String(m.old || ''))) { settings.brake.hit(); throw new Bad('La contraseña actual no es esa.', 403); }
      strong(m.pass); await settings.setPass(m.pass); return { enter: true };
    },
    'POST sesiones': (m, q, me) => { settings.save({ sessions: (settings.data.sessions || []).filter((s) => settings.is(s, me)) }); return all(); },
    // ---------- negocio ----------
    async 'POST tienda'(m) {
      const next = { ...shop.conf };
      if ('owner' in m) { next.owner = Object.fromEntries(OWNER.map((k) => [k, String(m.owner?.[k] || '').trim().slice(0, 200)])); if (next.owner.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.owner.email)) throw new Bad('Ese correo no está bien escrito.'); }
      if ('prices' in m) next.prices = Object.fromEntries(Object.keys(PLANS).map((k) => { const n = Math.round(Number(String(m.prices?.[k]).replace(',', '.')) * 100); if (!(n >= 100 && n <= 200000)) throw new Bad('Los precios van de 1 a 2.000 euros.'); return [k, n]; }));
      if ('pina' in m) { let url = String(m.pina?.url || '').trim(); if (url) { if (!/^https?:/.test(url)) url = `https://${url}`; try { const u = new URL(url); if (u.protocol !== 'https:' || u.username || !u.hostname.includes('.')) throw 0; url = u.origin + (u.pathname === '/' ? '' : u.pathname); } catch { throw new Bad('La dirección de Haz Piña tiene que ser completa y con https.'); } } next.pina = { url, note: String(m.pina?.note || '').trim().slice(0, 140) }; }
      if ('on' in m) { if (m.on && shop.missing.length) throw new Bad(`Antes falta ${shop.missing.join(', ')}.`); next.on = !!m.on; }
      if ('lock' in m) next.lock = !!m.lock; if ('everyday' in m) next.nodaily = !m.everyday;
      settings.save({ shop: next }); if (m.key) await shop.connect(String(m.key).trim()); if ('on' in m || 'lock' in m || 'everyday' in m) hub?.regames(); return all();
    },
    /** Una cuenta con todo abierto. Con `code` se cambia la que hay; con `recode`, estrena clave y la vieja deja de valer. */
    'POST cuenta': (m) => {
      const p = m.recode ? pass(m.code) : shop.account(m); if (p.kind !== 'cuenta') throw new Bad('Esa cuenta no existe.', 404);
      if (m.recode) { const old = p.code; shop.recode(p); for (const r of hub?.rooms.values() || []) { if (r.pass === p) r.pass = null; for (const q of r.players) if (q.pass === old) delete q.pass; } } hub?.regames(); return { ...all(), made: p.code };
    },
    'DELETE cuenta': (m, q) => { const p = pass(q.get('code')); if (p.kind !== 'cuenta') throw new Bad('Esa cuenta no existe.', 404); shop.passes.delete(p.code.replace(/-/g, '')); p.state = 'back'; p.void = true; shop.save(); hub?.regames(); return all(); },
    'GET qr': (m, q) => { const p = pass(q.get('code')); const { size, data } = QRCode.create(`${q.get('base') || settings.url}/jugar#cuenta=${p.code}`, { errorCorrectionLevel: 'M' }).modules; return { qr: { size, cells: Array.from(data, (v) => (v ? 1 : 0)).join('') } }; },
    'POST regalo': (m) => { shop.gift(m.kind, m.note); return all(); },
    'POST devolver': async (m) => { const p = shop.find(m.code); if (!p?.owed) throw new Bad('Esa devolución ya está hecha.'); await shop.refund(p); return all(); },
    async 'POST pase'(m) {
      const p = pass(m.code); if (m.do === 'devolver') await shop.giveBack(p, m.cents === undefined ? undefined : Math.round(Number(m.cents))); else if (m.do === 'anular') shop.cancel(p); else if (m.do === 'recuperar') shop.revive(p); else if (m.do === 'alargar') shop.extend(p, Number(m.days)); else throw new Bad('No existe.');
      hub?.regames(); return all();
    },
    'GET ventas': () => ({ file: `sofarra-ventas-${shop.today()}.csv`, type: 'text/csv; charset=utf-8', text: shop.csv }),
    // ---------- web, juegos y contenido ----------
    'POST textos': (m) => { const v = texts(m); settings.save({ site: Object.keys(v).length ? v : undefined }); return all(); },
    'POST juegos': (m) => { setGames(m); return all(); },
    'POST cartas': (m) => { setCards(m.key, m.text, m.only); return all(); },
    'POST vista': (m) => ({ html: mark(String(m.text || '').slice(0, 40000)) }),
    // ---------- salas ----------
    'GET salas': () => ({ rooms: hub?.live || [], box: box() }),
    'POST sala'(m) {
      const t = String(m.text || '').replace(/[\p{C}]/gu, '').trim().slice(0, 140), l = m.code ? [hub?.rooms.get(String(m.code))].filter(Boolean) : [...hub?.rooms.values() || []]; if (m.code && !l.length) throw new Bad('Esa sala ya no está abierta.', 404);
      if (m.do === 'cerrar' && m.code) hub.shut(l[0]); else if (m.do === 'aviso') { if (!t) throw new Bad('Escribe el mensaje.'); for (const r of l) r.everyone({ t: 'toast', m: t, ms: 9000 }); } else throw new Bad('No existe.'); return all();
    },
    // ---------- copia ----------
    'GET copia': (m, q) => { const f = q.get('dia'); if (f && !copies().includes(f)) throw new Bad('Esa copia ya no está.', 404); return { file: f || `sofarra-copia-${shop.today()}.json`, type: 'application/json; charset=utf-8', text: f ? fs.readFileSync(path.join(KEPT, f), 'utf8') : copy() }; },
    // ---------- cifras y agentes ----------
    'GET metricas': (m, q) => { const n = Number(q.get('dias')), x = metrics(shop, RANGES.includes(n) ? n : 30); return q.get('csv') ? { file: `sofarra-metricas-${shop.today()}.csv`, type: 'text/csv; charset=utf-8', text: csv(x) } : { metrics: x }; },
    'POST agente': (m) => { const key = keys.make(m); return { ...all(), fresh: key }; },
    'DELETE agente': (m, q) => { keys.drop(q.get('id')); return all(); },
    /** Repone textos, contenido, juegos, precios y blog. De los pases, solo añade los que falten. */
    'POST restaurar'(m) {
      if (m.sofarra !== 1 || typeof m.settings !== 'object') throw new Bad('Ese archivo no es una copia de Sofarra.'); const s = m.settings || {}, text = Object.entries(s.words || {}).filter(([k, b]) => Object.hasOwn(DECKS, k) && Array.isArray(b?.list)).map(([k, b]) => [k, lines(b.list.filter(Array.isArray)), b.only]), site = texts(s.site); for (const [k, t] of text) cards(k, t);
      const plan = Object.fromEntries(Object.keys(PLANS).filter((k) => Number.isInteger(s.shop?.prices?.[k]) && s.shop.prices[k] >= 100 && s.shop.prices[k] <= 200000).map((k) => [k, s.shop.prices[k]])), own = Object.fromEntries(OWNER.map((k) => [k, String(s.shop?.owner?.[k] || shop.owner[k] || '').slice(0, 200)]));
      if (s.games) setGames(s.games); for (const x of text) setCards(...x); settings.save({ site: Object.keys(site).length ? site : undefined, shop: { ...shop.conf, owner: own, ...(Object.keys(plan).length && { prices: { ...shop.conf.prices, ...plan } }) } });
      for (const p of Array.isArray(m.blog) ? m.blog : []) if (p && typeof p.slug === 'string') { if (p.gone) blog.drop(p.slug); else blog.put(p); }
      let n = 0; for (const p of Array.isArray(m.passes) ? m.passes : []) if (p && /^PASE(-[A-Z0-9]{4}){3}$/.test(p.code) && Object.hasOwn(KINDS, p.kind) && ['paid', 'back'].includes(p.state) && Number.isFinite(p.paid) && !shop.find(p.code)) { shop.passes.set(p.code.replace(/-/g, ''), p); n++; } if (n) shop.save();
      return all();
    },
    'POST articulo': (m) => { blog.put(m); return all(); },
    'DELETE articulo': (m, q) => { blog.drop(q.get('slug')); return all(); },
    'POST video': async (m) => { const r = await addClip(m); if (r.error) throw new Bad(r.error); return all(); },
    'POST videos': (m) => { const r = addList(m.text); if (r.error) throw new Bad(r.error); return all(); },
    'GET lista': () => ({ list: stock().list.map(({ id, title, year }) => ({ id, title, year })) }),
    'POST lista': (m) => { const r = setStock({ on: typeof m.on === 'boolean' ? m.on : undefined, back: !!m.back }); if (r.error) throw new Bad(r.error, 500); return all(); },
    'POST letras': (m) => { settings.save({ lyrics: m.on ? true : undefined }); return all(); },
    'POST fuente': (m) => { if (!['yt', 'sc', 'no'].includes(m.source)) throw new Bad('Eso no vale.'); settings.save({ source: m.source === 'yt' ? undefined : m.source }); return all(); },
    /** Pone un vídeo en las teles que están en la sala de espera, para ver si se deja. */
    'POST probartele': () => {
      const l = [...hub?.rooms.values() || []].filter((r) => r.tv && r.phase === 'lobby'); if (!l.length) throw new Bad('Abre Sofarra en la tele y déjala en la sala de espera.');
      for (const r of l) { r.testing = true; r.deaf = 0; r.dud.clear(); r.flops = []; r.tv.send({ t: 'reel', id: 'dQw4w9WgXcQ', title: 'Never Gonna Give You Up, de Rick Astley' }); } return all();
    },
    async 'POST nube'(m) {
      if (m.stop) cloud.stop(); else if (m.drop) { cloud.clear(); settings.save({ cloud: undefined }); }
      else {
        if (m.id || m.secret) { const k = { id: String(m.id || '').trim(), secret: String(m.secret || '').trim() }; if (![k.id, k.secret].every((x) => /^[\w-]{8,200}$/.test(x))) throw new Bad('Copia las dos claves tal como salen en SoundCloud.'); try { await cloud.token(k); } catch (e) { throw new Bad(/fetch|timeout|abort/i.test(`${e.name} ${e.message}`) ? 'SoundCloud no contesta.' : e.message, 502); } settings.save({ cloud: k }); }
        if (!cloud.key) throw new Bad('Faltan las claves.'); cloud.run();
      } return all();
    },
    'POST ambiente': (m) => { const r = fits(String(m.place || ''), m, GAMES); if (r.error) throw new Bad(r.error); const s = { ...settings.data.score }; if (r.value) s[m.place] = r.value; else delete s[m.place]; settings.save({ score: Object.keys(s).length ? s : undefined }); hub?.rescore(); return all(); },
    'DELETE ambiente': (m, q) => {
      const n = q.get('nombre'); if (!ambient().some((f) => f.name === n)) throw new Bad('Esa canción ya no está.', 404); try { fs.unlinkSync(path.join(FOLDER, n)); } catch { throw new Bad('No se puede borrar en la carpeta de canciones.', 500); }
      const s = {}; for (const [k, x] of Object.entries(settings.data.score || {})) { const l = x.list?.filter((i) => i !== `f:${n}`); if (x.off || l.length) s[k] = x.off ? x : { ...x, list: l }; } settings.save({ score: Object.keys(s).length ? s : undefined }); hub?.rescore(); return all();
    },
    'DELETE video': (m, q) => { dropClip(q.get('id')); return all(); },
    'DELETE cancion': (m, q) => { const n = q.get('nombre'); if (!songs().includes(n)) throw new Bad('Esa canción ya no está.', 404); try { fs.unlinkSync(path.join(SONGS_DIR, n)); } catch { throw new Bad('No se puede borrar en la carpeta de canciones.', 500); } return all(); },
  };
  const strong = (p) => { if (typeof p !== 'string' || p.length < 8 || p.length > 200) throw new Bad('La contraseña necesita 8 caracteres como mínimo.'); };
  /** Un trozo de canción: se escribe aparte y solo al final aparece en la lista. */
  async function upload(req, q) {
    const DIR = q.get('en') === 'ambiente' ? FOLDER : SONGS_DIR, count = () => (DIR === FOLDER ? ambient() : songs()).length;
    const name = safe(q.get('nombre')), from = Number(q.get('desde')) || 0, id = /^\w{8,32}$/.exec(q.get('id') || '')?.[0], data = await body(req, CHUNK); if (!id) throw new Bad('Falta el identificador.');
    const tmp = path.join(DIR, `.sube-${id}`);
    try {
      fs.mkdirSync(DIR, { recursive: true });
      if (!from) { for (const f of fs.readdirSync(DIR)) if (/^\.sube-/.test(f) && Date.now() - fs.statSync(path.join(DIR, f)).mtimeMs > 36e5) fs.unlinkSync(path.join(DIR, f)); if (count() >= 500) throw new Bad('Ya hay 500 canciones.'); fs.writeFileSync(tmp, data); }
      else { if (fs.statSync(tmp).size !== from) throw new Bad('Se ha cortado la subida. Prueba otra vez.', 409); fs.appendFileSync(tmp, data); }
      if (fs.statSync(tmp).size > BIG) { fs.unlinkSync(tmp); throw new Bad('Como mucho, 40 MB por canción.', 413); }
      if (q.get('fin')) fs.renameSync(tmp, path.join(DIR, name));
    } catch (e) { if (e instanceof Bad) throw e; throw new Bad(`No se puede escribir en la carpeta de canciones (${e.code || e.message}).`, 500); }
    return q.get('fin') ? { ...all(), saved: name } : {};
  }

  /** Hace una acción y la apunta, con quién la pidió si no ha sido desde el panel. */
  async function run(k, m, by, q = new URLSearchParams(), me) {
    const out = await act[k](m, q, me), where = k.split(' ')[1]; if (DID[k]) { const x = where === 'pase' ? `${m.do} ${m.code}` : where === 'sala' ? `${m.do} ${m.code || 'todas'}` : where === 'articulo' ? m.title || q.get('slug') : where === 'cartas' ? DECKS[m.key][0] : ['regalo', 'agente'].includes(where) ? m.note || m.name : where === 'tienda' ? Object.keys(m).map((y) => ({ on: m.on ? 'abierta' : 'cerrada', prices: 'precios', owner: 'titular', key: 'clave de Stripe', pina: 'Haz Piña' })[y]).filter(Boolean).join(', ') : ''; note(DID[k] + (x ? `: ${String(x).slice(0, 100)}` : ''), by); } return out;
  }
  const strict = (k) => { const f = act[k]; if (!f) throw new Bad('No existe.', 404); return f; };
  async function handle(req, res, where, q) {
    const reply = (status, m, head) => { if (!res.headersSent) res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...head }).end(JSON.stringify(m)); };
    const secure = String(req.headers['x-forwarded-proto'] || '').startsWith('https') ? '; Secure' : '', put = (t, age) => ({ 'set-cookie': `ajustes=${t}; Path=/api/ajustes; HttpOnly; SameSite=Strict; Max-Age=${age}${secure}` });
    try {
      // Otra web no puede mandar esta cabecera sin permiso: evita que actúe en nombre de quien tiene la sesión.
      if (req.method !== 'GET' && !req.headers['x-tvparty']) throw new Bad('Petición no válida.', 403);
      if (where === 'cancion' && req.method === 'PUT') { if (!settings.valid(cookie(req))) throw new Bad('Entra otra vez.', 401); return reply(200, await upload(req, q)); }
      let m = {}; if (req.method === 'POST') { try { m = JSON.parse((await body(req, where === 'restaurar' && settings.valid(cookie(req)) ? 32 * 1048576 : 524288)).toString() || '{}') || {}; } catch (e) { throw e instanceof Bad ? e : new Bad('Petición no válida.'); } }
      if (req.method === 'POST' && where === 'entrar') {
        if (settings.brake.on) throw new Bad('Demasiados intentos. Espera cinco minutos.', 429);
        settings.load();
        if (!settings.claimed) { if (!settings.isCode(String(m.code || ''))) { settings.brake.hit(); throw new Bad('Ese código no es. Está en el registro del servidor.', 403); } strong(m.pass); await settings.setPass(m.pass); }
        else if (!await settings.check(String(m.pass || ''))) { settings.brake.hit(); throw new Bad('Esa contraseña no es.', 403); }
        return reply(200, all(), put(settings.open(), 2592000));
      }
      if (!settings.valid(cookie(req))) return reply(401, { error: 'Entra otra vez.', first: !settings.claimed });
      if (req.method === 'POST' && where === 'salir') { settings.close(cookie(req)); return reply(200, {}, put('', 0)); }
      strict(`${req.method} ${where}`);
      if (where === 'clave' && settings.brake.on) throw new Bad('Demasiados intentos. Espera cinco minutos.', 429);
      const out = await run(`${req.method} ${where}`, m, '', q, cookie(req));
      if (out.file) return res.writeHead(200, { 'content-type': out.type, 'content-disposition': `attachment; filename="${out.file}"`, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }).end(out.text);
      if (out.box) out.box.acts = settings.data.acts || []; if (out.enter) return reply(200, {}, put(settings.open(), 2592000)); reply(200, out);
    } catch (e) { const known = e instanceof Bad || e instanceof Oops; if (!known) console.error('Ajustes:', e.message); reply(known ? e.status : 500, { error: known ? e.message : 'Algo ha fallado en el servidor.' }); }
  }
  return Object.assign(handle, { all, run, keys });
}

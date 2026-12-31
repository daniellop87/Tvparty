import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import QRCode from 'qrcode';
import './env.js';
import { AUDIO_DIR } from './audio.js';
import { Settings } from './settings.js';
import { Speaker } from './speaker.js';
import { VOCES } from './local-voice.js';
import { admin } from './admin.js';
import { serve as song } from './songs.js';
import { stamp } from './stamp.js';
import { Hub } from './room.js';
import { Shop } from './shop.js';
import { Blog, site, till } from './site.js';
import { SONGS_DIR } from './songs.js';
import { CHANGE, run } from './launcher.js';
import { Updater, calm } from './updater.js';
import { listen } from './faults.js';
import { gate, toolbox } from './agents.js';
import { arrival } from './stats.js';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.apk': 'application/vnd.android.package-archive', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
};

/** Cambia cuando cambia algo de lo que ven los navegadores: así saben que toca recargar. */
const VERSION = fs.readdirSync(PUBLIC, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath || f.path, f.name)).sort()
  .reduce((h, f) => h.update(path.relative(PUBLIC, f)).update(fs.readFileSync(f)), createHash('sha1')).digest('hex').slice(0, 12);

/** Huella de cada archivo tal como estaba al arrancar: compararla con la del repositorio dice si el despliegue está entero. */
const ROOT = path.join(PUBLIC, '..'), sha = (f) => createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 8);
const PARTS = JSON.stringify({ version: process.env.TVPARTY_SHA || 'instalada', archivos: Object.fromEntries(fs.readdirSync(path.join(ROOT, 'server'), { recursive: true }).filter((f) => f.endsWith('.js')).sort().map((f) => [`server/${f}`, sha(path.join(ROOT, 'server', f))])), voces: fs.existsSync(path.join(PUBLIC, 'voces')) ? fs.readdirSync(path.join(PUBLIC, 'voces')).filter((f) => f.endsWith('.mp3')).length : 0 });

/** Primera IPv4 de red local; las interfaces virtuales (Docker, VPN…) van al final. */
export function lanAddress() {
  const found = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' || a.internal) continue;
      found.push({ ip: a.address, virtual: /^(docker|br-|veth|virbr|vmnet|vbox|tun|tap|utun|zt|tailscale)/i.test(name) });
    }
  }
  found.sort((a, b) => a.virtual - b.virtual);
  return found[0]?.ip || 'localhost';
}

/** Módulos del QR como texto de ceros y unos; la tele lo dibuja con su propio estilo. */
function qrCells(url) {
  const { size, data } = QRCode.create(url, { errorCorrectionLevel: 'M' }).modules;
  return { size, cells: Array.from(data, (v) => (v ? 1 : 0)).join('') };
}

/** La huella de un archivo de la web; se vuelve a calcular si cambia. */
const prints = new Map();
function print(file) {
  try { const { mtimeMs, size } = fs.statSync(file), at = `${mtimeMs}|${size}`, old = prints.get(file); if (old?.at === at) return old.v; const v = sha(file); prints.set(file, { at, v }); return v; } catch { return null; }
}
/**
 * Cada JS y CSS lleva su huella en la dirección. Cloudflare los guarda cuatro horas aunque se le diga que no, y manda
 * a los navegadores hacer lo mismo: sin esto, al actualizar se seguía viendo lo de antes.
 */
const dated = (html) => html.replace(/((?:src|href)=")(\/(?:js|css)\/[\w.-]+\.(?:js|css))"/g, (all, a, url) => { const v = print(path.join(PUBLIC, url)); return v ? `${a}${url}?v=${v}"` : all; });

/** Con esto Android sabe que los enlaces de este sitio son de la app del mando. La huella es la de su firma. */
const LINKS = JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: 'casa.tvparty.mando', sha256_cert_fingerprints: ['3443ec6d295f1c5b6d109167a2cdf13a2b50a002f065219409b45d87ad34e1ca'.toUpperCase().match(/../g).join(':')] } }]);

/** Dirección que abrirán los móviles, a partir de la que ha usado la tele. */
function baseUrl(req, port, fixed) {
  if (fixed || process.env.PUBLIC_URL) return (fixed || process.env.PUBLIC_URL).replace(/\/+$/, '');
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  // Con Cloudflare delante, nginx puede ver http aunque la gente entre por https.
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() === 'https' || /"https"/.test(req.headers['cf-visitor'] || '') ? 'https' : 'http';
  if (!/^[\w.\-:[\]]+$/.test(host) || /^(localhost|127\.|\[::1\])/.test(host)) return `http://${lanAddress()}:${port}`;
  return `${proto}://${host}`;
}

/** De dónde viene. Detrás de nginx, la que apunta él. */
const address = (req) => (/^(::1|::ffff:127\.|127\.)/.test(req.socket.remoteAddress || '') ? String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() || 'local' : req.socket.remoteAddress);

function route(req, selling) {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') {
    const ua = req.headers['user-agent'] || '';
    const phone = /Mobi/i.test(ua) && !/TV|Tizen|Web0S|webOS/i.test(ua);
    if (phone && !selling) return '/mando.html';
    // LG y Samsung van directas al juego: ahí no hay app que instalar. El resto elige.
    return /Tizen|Web0S|webOS/i.test(ua) ? '/tv.html' : '/';
  }
  if (p === '/ajustes' || p === '/admin') return '/ajustes.html';
  if (p === '/descargar' || p === '/apps') return '/inicio.html';
  // Sin «.apk» en la dirección: hay proxys que bloquean esa terminación.
  if (/^\/(?:firetv|fire)$/i.test(p)) return '/apps/tvparty-tele.apk'; // corta, para escribirla con el mando en Downloader
  const app = /^\/(?:app\/)?(tele|mando)(?:\.apk)?$/.exec(p); if (app) return `/apps/tvparty-${app[1]}.apk`;
  if (p === '/tv') return '/tv.html';
  if (p === '/jugar' || /^\/j\/[A-Za-z]{4}$/.test(p)) return '/mando.html';
  return p;
}

/** Grabaciones opcionales. Con trozos (Range), que Safari los exige para reproducir. */
function audio(req, res, name, dir = AUDIO_DIR) {
  if (!/^[\w-]+\.(mp3|json)$/.test(name)) return res.writeHead(404).end();
  fs.readFile(path.join(dir, name), (err, data) => {
    if (err && name !== 'manifest.json') return res.writeHead(404).end();
    if (err) data = Buffer.from('{}');
    const head = { 'content-type': MIME[path.extname(name)], 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes', 'cache-control': /^(local|nombre)-/.test(name) ? 'public, max-age=31536000, immutable' : 'no-cache' }; // su nombre cambia si cambia la frase
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''), n = data.length;
    if (m && (m[1] || m[2])) {
      const from = m[1] ? +m[1] : Math.max(0, n - +m[2]), to = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
      if (from > to) return res.writeHead(416, { 'content-range': `bytes */${n}` }).end();
      res.writeHead(206, { ...head, 'content-range': `bytes ${from}-${to}/${n}`, 'content-length': to - from + 1 });
      return res.end(req.method === 'HEAD' ? undefined : data.subarray(from, to + 1));
    }
    res.writeHead(200, { ...head, 'content-length': n }); res.end(req.method === 'HEAD' ? undefined : data);
  });
}

export function createServer({ speed = 1, voice = null, settings = null, news = null, shop = new Shop(settings), blog = new Blog(null), always = false } = {}) {
  const hub = new Hub({ speed, voice, settings, shop, always }), adjust = settings && admin({ settings, speaker: voice, news, shop, blog, hub }), web = site({ shop, blog, settings }), pay = till({ shop }), agents = adjust && gate({ keys: adjust.keys, tools: toolbox({ settings, shop, blog, hub, admin: adjust }), base: (req) => baseUrl(req, server.address()?.port, settings.url) });
  const server = http.createServer((req, res) => {
    const api = adjust && /^\/api\/ajustes(?:\/(\w+))?(?:\?|$)/.exec(req.url); if (api) return adjust(req, res, api[1] || '', new URL(req.url, 'http://x').searchParams);
    const door = agents && /^(\/mcp|\/api\/v1(?:\/[\w.]*)?)\/?(?:\?|$)/.exec(req.url); if (door) return agents(req, res, door[1]);
    const buy = /^\/api\/tienda\/(\w+)(?:\?|$)/.exec(req.url); if (buy) return pay(req, res, buy[1], new URL(req.url, 'http://x').searchParams, address(req));
    if (/^\/ir\/hazpina(?:\?|$)/.test(req.url)) { const to = req.method === 'GET' && shop.toPina(new URL(req.url, 'http://x').searchParams.get('de')); return res.writeHead(to ? 302 : 404, to ? { location: to, 'cache-control': 'no-store' } : {}).end(); }
    let file;
    try { file = path.normalize(path.join(PUBLIC, route(req))); } catch { res.writeHead(400).end(); return; }
    const at = route(req, shop.on), sheet = ['GET', 'HEAD'].includes(req.method) && web(at === '/' ? at : at.replace(/\/$/, ''), baseUrl(req, server.address()?.port, settings?.url));
    if (sheet) {
      if (!sheet.type && req.method === 'GET' && !/bot|crawl|spider|preview/i.test(req.headers['user-agent'] || 'bot')) { shop.hit('visit'); arrival(shop, req, at, String(req.headers['x-forwarded-host'] || req.headers.host || '').split(':')[0].replace(/^www\./, '')); if (/[?&]de=hazpina\b/.test(req.url)) shop.hit('depina'); }
      res.writeHead(200, { 'content-type': sheet.type || MIME['.html'], 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'", ...(at === '/' && { vary: 'user-agent' }) }); return res.end(req.method === 'HEAD' ? undefined : sheet.type ? sheet.html : dated(sheet.html));
    }
    if (route(req) === '/.well-known/assetlinks.json') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600' }).end(LINKS); return; }
    if (route(req) === '/salud') { res.writeHead(200, { 'content-type': 'text/plain' }).end('ok'); return; }
    // Cuánta gente hay dentro, para no reiniciar a mitad de partida.
    if (route(req) === '/salud/version') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(PARTS); return; }
    if (route(req) === '/salud/gente') { res.writeHead(200, { 'content-type': 'text/plain' }).end(String([...hub.rooms.values()].reduce((n, r) => n + r.players.filter((p) => p.connected).length, 0))); return; }
    if (!file.startsWith(PUBLIC + path.sep) || !['GET', 'HEAD'].includes(req.method)) { res.writeHead(404).end(); return; }
    if (/^\/audio\//.test(route(req))) { const n = route(req).slice(7); return audio(req, res, n, /^local-[\w-]+\.mp3$/.test(n) && fs.existsSync(path.join(VOCES, n)) ? VOCES : AUDIO_DIR); }
    if (/^\/musica\/.*\.mp3$/.test(route(req))) return audio(req, res, route(req).slice(8), path.join(PUBLIC, 'musica'));
    if (/^\/canciones\//.test(route(req))) return song(req, res, route(req).slice(11));
    fs.readFile(file, (err, data) => {
      if (!err && file.endsWith('.apk')) data = stamp(data, baseUrl(req, server.address()?.port, settings?.url));
      if (err) { res.writeHead(404, { 'content-type': MIME['.txt'] }).end('No encontrado'); return; }
      if (file.endsWith('.html')) data = dated(String(data));
      const v = /[?&]v=([0-9a-f]{8})(?:&|$)/.exec(req.url)?.[1], kept = v && v === print(file);
      res.writeHead(200, {
        'content-type': MIME[path.extname(file)] || 'application/octet-stream',
        'cache-control': kept ? 'public, max-age=31536000, immutable' : file.endsWith('.woff2') ? 'public, max-age=604800' : 'no-cache',
        'x-content-type-options': 'nosniff', ...(file.endsWith('.apk') && { 'content-disposition': `attachment; filename="${path.basename(file)}"` }),
        'content-security-policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; frame-src https://www.youtube.com https://www.youtube-nocookie.com https://w.soundcloud.com",
      });
      res.end(req.method === 'HEAD' ? undefined : data);
    });
  });

  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 32 * 1024 });
  wss.on('connection', (ws, req) => {
    ws.alive = true; let trips = [], asked = 0;
    ws.on('pong', () => { // lo que tarda un mensaje en llegar: la mitad del mejor viaje de los últimos
      ws.alive = true; if (!asked) return; trips = [...trips.slice(-4), performance.now() - asked]; asked = 0;
      const was = conn.lag; conn.lag = Math.min(250, Math.min(...trips) / 2); if (Math.abs(was - conn.lag) > 4) conn.send({ t: 'lag', ms: Math.round(conn.lag * 2) });
    });
    ws.probe = () => { if (ws.readyState === 1) { asked = performance.now(); ws.ping(); } };
    ws.on('error', () => {});
    const conn = {
      ip: address(req),
      room: null, player: null, tv: false, budget: 200, lag: 0,
      send: (m) => {
        if (ws.readyState !== 1) return;
        if (ws.bufferedAmount > 16384 && m.t === 'rt' && (m.k === 's' || m.k === 'f' || m.k === 'at')) return; // con la red atascada, mejor saltarse posiciones que ir con retraso
        ws.send(JSON.stringify(m));
      },
      close: () => ws.close(),
      joinInfo: (code) => {
        const base = baseUrl(req, server.address()?.port, settings?.url), url = `${base}/j/${code}`;
        return { url, base: base.replace(/^https?:\/\//, ''), qr: qrCells(url) };
      },
      // El código va detrás de la almohadilla: esa parte no llega a los registros de ningún servidor.
      moveInfo: (room, code) => ({ qr: qrCells(`${baseUrl(req, server.address()?.port, settings?.url)}/j/${room}#perfil=${code}`) }),
    };
    ws.conn = conn; conn.send({ t: 'version', v: VERSION });
    ws.on('message', (raw) => {
      hub.touched = Date.now(); if (--conn.budget < 0) return; // antiinundación: unas 100 acciones por segundo de media
      let m;
      try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m !== 'object') return;
      try { hub.message(conn, m); } catch (e) { console.error('Error al procesar un mensaje:', e); }
    });
    ws.on('close', () => hub.closed(conn));
  });

  const budget = setInterval(() => { for (const ws of wss.clients) if (ws.conn) ws.conn.budget = Math.min(200, ws.conn.budget + 100); }, 1000);
  const probe = setInterval(() => { for (const ws of wss.clients) ws.probe?.(); }, 2500);
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false; ws.ping();
    }
    hub.sweep();
  }, 10000);
  const count = setInterval(() => shop.sweep().catch((e) => console.error('Tienda:', e.message)), 5 * 60000); count.unref();
  server.on('close', () => { clearInterval(count); clearInterval(beat); clearInterval(probe); clearInterval(budget); });
  return { server, wss, hub };
}

function main() {
  listen();
  const port = Number(process.env.PORT) || 3000, settings = new Settings(), voice = new Speaker(settings);
  const { server, wss, hub } = createServer({ settings, shop: new Shop(settings, { file: path.join(AUDIO_DIR, '.tienda.json') }), blog: new Blog(path.join(AUDIO_DIR, '.blog.json')), voice, news: () => updater });
  const dir = process.env.TVPARTY_VERSIONES; let updater = null;
  server.listen(port, process.env.HOST || undefined, () => {
    process.send?.({ lista: true });
    const url = settings.url || `http://${lanAddress()}:${port}`;
    console.log(`\n  Sofarra en marcha\n\n  Abre esto en la tele:  ${url}\n  Los móviles entran escaneando el QR que aparece en pantalla.\n`);
    if (!settings.claimed) try { console.log(process.env.MOSTRAR_CODIGO === 'no' ? `  Ajustes: entra en ${url}/ajustes. El código lo da «npm run clave».\n` : `  Ajustes: entra en ${url}/ajustes con el código ${settings.code()} y elige una contraseña.\n`); } catch (e) { console.error(`  Ajustes: no se puede guardar en ${settings.file}: ${e.message}`); }
  });
  const stop = () => { if (voice.writing) voice.keep(); for (const c of wss.clients) c.terminate(); server.close(() => process.exit(0)); };
  if (dir) updater = new Updater({ dir, base: process.env.TVPARTY_BASE, sha: process.env.TVPARTY_SHA || '', idle: () => calm(hub) && !voice.recording, swap: () => { if (voice.writing) voice.keep(); for (const c of wss.clients) c.terminate(); server.close(() => process.exit(CHANGE)); server.closeAllConnections(); } }).start();
  process.on('SIGTERM', stop); process.on('SIGINT', stop);
}

/** Sin `.git`, que es como queda en un servidor: con él, quien manda es quien programa. */
function launch() {
  const dir = path.join(AUDIO_DIR, '.versiones');
  try { fs.mkdirSync(dir, { recursive: true }); fs.accessSync(dir, fs.constants.W_OK); } catch (e) { console.error(`  No se puede actualizar sola: no hay permiso para escribir en ${dir} (${e.code}).`); return main(); }
  const l = run({ base: path.resolve(path.dirname(process.argv[1]), '..'), dir, env: { AUDIO_DIR, SONGS_DIR } });
  process.on('SIGTERM', l.stop); process.on('SIGINT', l.stop);
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const auto = process.env.ACTUALIZAR ? process.env.ACTUALIZAR !== 'no' : !fs.existsSync(path.join(ROOT, '.git'));
  if (auto && !process.env.TVPARTY_HIJO) launch(); else main();
}

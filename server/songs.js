// Canciones de la familia: archivos propios en SONGS_DIR y vídeos de YouTube apuntados en youtube.txt.
// Nada de esto sale de casa: la tele las pide a este servidor.
import fs from 'node:fs';
import path from 'node:path';
import './env.js';
import { fileURLToPath } from 'node:url';
import { hash } from './audio.js';

export const SONGS_DIR = process.env.SONGS_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'canciones');
export const TYPES = { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.flac': 'audio/flac', '.aac': 'audio/aac', '.opus': 'audio/ogg', '.oga': 'audio/ogg', '.webm': 'audio/webm' };
const files = new Map(), MAX = 2000;

export const expose = (id, file) => files.set(id, file);
/** El nombre del archivo es la respuesta; la dirección que ve la tele no la revela. */
export function mine(dir = SONGS_DIR) {
  let names = []; try { names = fs.readdirSync(dir); } catch { return []; }
  const seen = new Set();
  return names.filter((n) => n[0] !== '.' && TYPES[path.extname(n).toLowerCase()]).map((n) => {
    const ext = path.extname(n), title = path.basename(n, ext).replace(/^\d+[\s._-]+/, '').replace(/_/g, ' ').trim().slice(0, 60), id = hash(n) + hash(`${n}*`) + ext.toLowerCase();
    files.set(id, path.join(dir, n)); return { title, file: `/canciones/${id}` };
  }).filter((s) => s.title && !seen.has(s.title) && seen.add(s.title));
}
/** El identificador de un enlace de YouTube, sea del tipo que sea. */
export const videoId = (url) => /(?:youtu\.be\/|[?&]v=|\/(?:shorts|embed|live)\/)([\w-]{11})(?![\w-])/.exec(String(url))?.[1];
/** «artista/tema» de un enlace de SoundCloud; las listas y los perfiles no valen. */
export const trackId = (url) => { const m = /^(?:https?:\/\/)?(?:www\.|m\.)?soundcloud\.com\/([\w-]+)\/([\w-]+)(?:\/(s-\w+))?\/?(?:[?#]|$)/i.exec(String(url).trim()); return m && !/^(sets|tracks|albums|likes|reposts|popular-tracks|followers|following|comments)$/i.test(m[2]) && !/^(discover|search|you|charts|stream|upload|pages)$/i.test(m[1]) ? `sc:${m.slice(1).filter(Boolean).join('/')}` : undefined; };
const anyId = (url) => trackId(url) || videoId(url), page = (id) => (id.startsWith('sc:') ? `https://soundcloud.com/${id.slice(3)}` : `https://youtu.be/${id}`);
const LIST = 'youtube.txt', read = (dir) => { try { return fs.readFileSync(path.join(dir, LIST), 'utf8').split(/\r?\n/); } catch { return []; } };
function clip(line) {
  if (line.trim()[0] === '#') return null;
  const [url, title, year, at, marks = ''] = line.split('|').map((x) => x.trim()), id = anyId(url), y = parseInt(year, 10);
  return id && title ? { id, title: title.slice(0, 80), year: y > 1900 && y < 2100 ? y : null, at: Math.max(0, parseInt(at, 10) || 0), ...(/mayores/i.test(marks) && { kids: false }), ...(/cantar/i.test(marks) && { sing: true }), ...(marks.split(',').some((x) => x.trim() && !/^(mayores|cantar)$/i.test(x.trim())) && { marks }) } : null;
}
/** Líneas «enlace | título | año | segundo | marcas»; todo menos enlace y título es opcional. Marcas, separadas por comas: «mayores», no sale con peques; «cantar», solo en Karaoke; y las de estilo o país de content/themes.js. Las que no se entienden se saltan. */
export const own = (dir = SONGS_DIR) => read(dir).map(clip).filter(Boolean);
/** La lista de serie. Lo que se quite de ella se apunta en el youtube.txt de casa como «- enlace», y «-*» la apaga entera: así sobrevive a las actualizaciones. */
export const STOCK = fs.readFileSync(new URL('./content/videos.txt', import.meta.url), 'utf8').split(/\r?\n/).map(clip).filter(Boolean);
const OFF = '-*', isStock = new Set(STOCK.map((c) => c.id)), gone = (lines) => new Set(lines.filter((l) => /^- /.test(l)).map((l) => anyId(l.slice(2))).filter((id) => isStock.has(id)));
export function stock(dir = SONGS_DIR) { const l = read(dir), out = gone(l), on = !l.some((x) => x.trim() === OFF); return { on, total: STOCK.length, gone: out.size, list: STOCK.filter((c) => !out.has(c.id)) }; }
/** Enciende o apaga la lista de serie, o recupera lo que se quitó. */
export function setStock({ on, back }, dir = SONGS_DIR) {
  const l = read(dir).filter((x) => !(back && /^- /.test(x)) && !(on !== undefined && x.trim() === OFF)); if (on === false) l.push(OFF);
  try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, LIST), l.join('\n').replace(/\n*$/, '\n')); return {}; } catch { return { error: 'No se puede escribir en la carpeta canciones.' }; }
}
/** Todo lo que puede sonar: lo vuestro y lo de serie. Si algo está en las dos, manda lo vuestro. */
export function clips(dir = SONGS_DIR) { const mine = own(dir), has = new Set(mine.map((c) => c.id)), s = stock(dir); return s.on ? [...mine, ...s.list.filter((c) => !has.has(c.id))] : mine; }
/** Lo que se ha encontrado en SoundCloud con su API. */
export const cloudList = (dir = SONGS_DIR) => { try { return fs.readFileSync(path.join(dir, 'soundcloud.txt'), 'utf8').split(/\r?\n/).map(clip).filter((c) => c?.id.startsWith('sc:')); } catch { return []; } };
/** Pregunta a YouTube o a SoundCloud el título y si se deja insertar. Sin conexión, devuelve lo que se pueda. */
export async function lookup(id, base) {
  const sc = id.startsWith('sc:'), who = sc ? 'SoundCloud' : 'YouTube'; base ||= sc ? 'https://soundcloud.com' : 'https://www.youtube.com';
  let res; try { res = await fetch(`${base}/oembed?format=json&url=${encodeURIComponent(sc ? page(id) : `https://www.youtube.com/watch?v=${id}`)}`, { signal: AbortSignal.timeout(6000) }); } catch { return {}; }
  if (res.status === 401 || res.status === 403) return { error: `Eso no se deja poner fuera de ${who}. Prueba con otro.` };
  if (res.status === 400 || res.status === 404) return { error: `${who} no lo encuentra.` };
  try { return { title: (await res.json()).title }; } catch { return {}; }
}
const start = (url) => { const m = /[?&#]t=(?:(\d+)(?:m|%3A|:))?(\d+)/i.exec(url); return m ? (+m[1] || 0) * 60 + +m[2] : 0; };
/** Apunta un vídeo en la lista. Devuelve { error } si no puede ser. */
export async function addClip({ url, title, year }, { dir = SONGS_DIR, base } = {}) {
  // La app de SoundCloud comparte enlaces cortos: se pregunta adónde llevan, sin seguirlos a otro sitio.
  if (/^https:\/\/on\.soundcloud\.com\/\w+\/?$/.test(String(url).trim())) try { url = (await fetch(url.trim(), { redirect: 'manual', signal: AbortSignal.timeout(6000) })).headers.get('location') || url; } catch { /* sin conexión */ }
  const id = anyId(url); if (!id) return { error: 'Eso no parece un enlace a una canción de YouTube o SoundCloud.' };
  if (clips(dir).some((c) => c.id === id)) return { error: 'Eso ya está en la lista.' }; if (own(dir).length >= MAX) return { error: 'La lista está llena.' };
  const seen = await lookup(id, base); if (seen.error) return seen;
  const tidy = (x) => String(x ?? '').replace(/[|\p{C}]/gu, ' ').replace(/\s+/g, ' ').trim(), name = (tidy(title) || tidy(seen.title).replace(/\s*[([][^)\]]*(official|oficial|video|vídeo|lyric|letra|audio|remaster|hd|4k)[^)\]]*[)\]]/gi, '')).slice(0, 80).trim();
  if (!name) return { error: 'Escribe tú el título: no contestan.' };
  const line = `${page(id)} | ${name} | ${parseInt(year, 10) || ''} | ${start(url) || ''}`;
  try { fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(path.join(dir, LIST), `${read(dir).at(-1) ? '\n' : ''}${line}\n`); } catch { return { error: 'No se puede escribir en la carpeta canciones.' }; }
  return clip(line);
}
/** Apunta de golpe una lista pegada, una línea por vídeo. No pregunta a nadie: lo que falle ya se verá en la tele. */
export function addList(text, dir = SONGS_DIR) {
  const old = own(dir), has = new Set(clips(dir).map((c) => c.id)), good = [];
  for (const l of String(text ?? '').replace(/[^\P{C}\n]/gu, ' ').split('\n')) { const c = clip(l); if (c && !has.has(c.id)) { has.add(c.id); good.push(l.trim()); } }
  if (!good.length) return { error: 'No hay ninguna línea nueva que se entienda. Son así: enlace | título | año' };
  if (old.length + good.length > MAX) return { error: `Como mucho caben ${MAX} en la lista.` };
  try { fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(path.join(dir, LIST), `${read(dir).at(-1) ? '\n' : ''}${good.join('\n')}\n`); } catch { return { error: 'No se puede escribir en la carpeta canciones.' }; }
  return { added: good.length };
}
export function dropClip(id, dir = SONGS_DIR) {
  const l = read(dir), left = l.filter((x) => clip(x)?.id !== id); if (isStock.has(id) && !gone(l).has(id)) { if (left.at(-1) === '') left.pop(); left.push(`- ${page(id)}`, ''); }
  if (left.length !== l.length || left.some((x, i) => x !== l[i])) try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, LIST), left.join('\n')); } catch { /* carpeta de solo lectura */ }
}
export function serve(req, res, id) {
  const file = files.get(id); if (!file) return res.writeHead(404).end();
  fs.stat(file, (err, st) => {
    if (err) return res.writeHead(404).end();
    const n = st.size, m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''), part = m && (m[1] || m[2]);
    const from = part ? (m[1] ? +m[1] : Math.max(0, n - +m[2])) : 0, to = part && m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
    if (from > to) return res.writeHead(416, { 'content-range': `bytes */${n}` }).end();
    res.writeHead(part ? 206 : 200, { 'content-type': TYPES[path.extname(id)], 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes', 'cache-control': 'no-cache', 'content-length': to - from + 1, ...(part && { 'content-range': `bytes ${from}-${to}/${n}` }) });
    if (req.method === 'HEAD') return res.end();
    const s = fs.createReadStream(file, { start: from, end: to }); s.on('error', () => res.destroy()); res.on('close', () => s.destroy()); s.pipe(res);
  });
}

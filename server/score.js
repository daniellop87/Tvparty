// La banda sonora que se elige en Administración: qué suena en cada momento.
import fs from 'node:fs';
import path from 'node:path';
import { hash } from './audio.js';
import { SONGS_DIR, TYPES, expose } from './songs.js';

export const FOLDER = path.join(SONGS_DIR, 'ambiente');
/** Los momentos. Lo que no se toca suena como siempre. */
export const PLACES = { lobby: ['Sala de espera', 'Mientras se entra y se elige juego.'], intro: ['Explicaciones', 'Cuando se cuenta cómo se juega.'], games: ['Todos los juegos', 'Los que no tengan canción propia.'], board: ['Marcador', 'El recuento entre rondas.'], market: ['Regalos y robos', 'Los descansos entre juegos.'], ranking: ['Clasificación', 'Cómo va la noche al acabar cada juego.'], gala: ['Premios', 'La entrega de medallas.'], final: ['Podio', 'Cuando se sabe quién gana.'] };
/** Melodías de la casa que se pueden poner en cualquier sitio. */
export const TUNES = { lobby: 'La de siempre', lobby2: 'Silbidos', lobby3: 'Órgano de verbena', market: 'Feria', ranking: 'Desfile', gala: 'Alfombra roja', final: 'Fanfarria' };
/** Aquí hay que escuchar o contar por dentro: mandan ellos. */
export const QUIET = new Set(['stop', 'memory', 'grapes']);
export const quiet = (g) => QUIET.has(g.id) || g.tag === 'Música';
const key = (n) => `amb${hash(n)}${hash(`${n}*`)}${path.extname(n).toLowerCase()}`;

export function files(dir = FOLDER) {
  let l = []; try { l = fs.readdirSync(dir); } catch { return []; }
  return l.filter((n) => n[0] !== '.' && TYPES[path.extname(n).toLowerCase()]).sort((a, b) => a.localeCompare(b, 'es')).map((n) => { expose(key(n), path.join(dir, n)); return { name: n, url: `/canciones/${key(n)}` }; });
}
/** Revisa lo que llega del panel. `list` mezcla archivos («f:nombre») y melodías («t:id»); vacía y sin `off`, vuelve lo de siempre. */
export function check(place, m, games, dir = FOLDER) {
  const id = place.startsWith('g:') ? games.find((g) => g.id === place.slice(2) && !quiet(g)) : Object.hasOwn(PLACES, place); if (!id) return { error: 'Ese momento no existe.' };
  const have = new Set(files(dir).map((f) => `f:${f.name}`)), list = [...new Set(Array.isArray(m.list) ? m.list.map(String) : [])].filter((x) => have.has(x) || x.startsWith('t:') && Object.hasOwn(TUNES, x.slice(2))).slice(0, 30), vol = Math.max(0.1, Math.min(1.5, Number(m.vol) || 1));
  return { value: m.off ? { off: true } : list.length ? { list, ...(vol !== 1 && { vol }) } : null };
}
/** Lo que necesita la tele: direcciones en vez de nombres, y fuera lo que ya no exista. */
export function score(conf = {}, dir = FOLDER) {
  const url = new Map(files(dir).map((f) => [`f:${f.name}`, f.url])), out = {};
  for (const [k, x] of Object.entries(conf)) { if (x.off) { out[k] = { off: 1 }; continue; } const l = (x.list || []).map((i) => (i[0] === 't' ? { t: i.slice(2) } : url.has(i) ? { u: url.get(i) } : null)).filter(Boolean); if (l.length) out[k] = { l, v: x.vol || 1 }; }
  return out;
}

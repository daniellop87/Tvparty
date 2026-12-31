// Busca en SoundCloud, con su API oficial y la clave de quien administra, las canciones de la lista de serie.
// Solo guarda el enlace: suenan en el reproductor de SoundCloud, a la vista y con su autoría.
import fs from 'node:fs';
import path from 'node:path';
import { SONGS_DIR, STOCK, cloudList, trackId } from './songs.js';

const words = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
const FAKE = /remix|cover|karaoke|instrumental|live|en vivo|directo|tribut|mashup|sped|slowed|nightcore|bootleg|\bedit\b|8d|reverb|version|parod|acapella|dj\b/i;
/** «Tema, de Artista» → [tema, artista]. */
export const parts = (t) => { const i = t.lastIndexOf(', de '); return i > 0 ? [t.slice(0, i), t.slice(i + 5)] : [t, '']; };
/** De lo que devuelve la búsqueda, la grabación buena: que cuadren tema y artista, que se deje insertar y que no sea una versión. */
export function choose(title, list) {
  const [song, by] = parts(title), a = words(song), b = words(by); if (!a.length || !b.length) return null;
  const fits = (t) => {
    if (t.kind && t.kind !== 'track' || t.sharing && t.sharing !== 'public' || t.embeddable_by && t.embeddable_by !== 'all' || !['playable', 'preview', undefined].includes(t.access) || t.streamable === false || !trackId(t.permalink_url)) return false;
    if (FAKE.test(t.title) && !FAKE.test(title)) return false; const name = words(t.title), all = new Set([...name, ...words(t.user?.username), ...words(t.publisher_metadata?.artist), ...words(t.metadata_artist)]);
    return a.every((w) => name.includes(w)) && b.some((w) => w.length > 2 && all.has(w)) && b.filter((w) => all.has(w)).length >= b.length / 2;
  };
  const own = (t) => (b.every((w) => words(t.user?.username).includes(w)) ? 2 : 0) + (t.access === 'preview' ? 0 : 1);
  return (list || []).filter(fits).sort((x, y) => own(y) - own(x) || (y.playback_count || 0) - (x.playback_count || 0))[0] || null;
}
export class Cloud {
  constructor(settings, { dir = SONGS_DIR, songs = STOCK, api = 'https://api.soundcloud.com', auth = 'https://secure.soundcloud.com', gap = 250 } = {}) { Object.assign(this, { settings, dir, songs, api, auth, gap }); this.file = path.join(dir, 'soundcloud.txt'); this.on = false; this.error = ''; this.pass = null; }
  get key() { return this.settings.data.cloud || null; }
  seen() { try { return new Set([...fs.readFileSync(this.file, 'utf8').matchAll(/^#[+-] (\S+)/gm)].map((m) => m[1])); } catch { return new Set(); } }
  get status() { const seen = this.seen(); return { key: !!this.key, on: this.on, error: this.error, found: cloudList(this.dir).length, done: this.songs.filter((s) => seen.has(s.id)).length, total: this.songs.length }; }
  async token(k = this.key) {
    if (this.pass && this.pass.id === k.id && Date.now() < this.pass.until) return this.pass.t;
    const r = await fetch(`${this.auth}/oauth/token`, { method: 'POST', headers: { accept: 'application/json; charset=utf-8', 'content-type': 'application/x-www-form-urlencoded', authorization: `Basic ${Buffer.from(`${k.id}:${k.secret}`).toString('base64')}` }, body: 'grant_type=client_credentials', signal: AbortSignal.timeout(10000) });
    if (r.status === 429) throw new Error('SoundCloud pide esperar un rato antes de volver a entrar.'); if (!r.ok) throw new Error('SoundCloud no acepta esas claves.');
    const m = await r.json(); this.pass = { id: k.id, t: m.access_token, until: Date.now() + Math.max(60, (m.expires_in || 3600) - 120) * 1000 }; return this.pass.t;
  }
  async look(title) {
    const [song, by] = parts(title), r = await fetch(`${this.api}/tracks?${new URLSearchParams({ q: `${by} ${song.replace(/\([^)]*\)/g, '')}`.trim(), access: 'playable,preview', limit: '10' })}`, { headers: { accept: 'application/json; charset=utf-8', authorization: `OAuth ${await this.token()}` }, signal: AbortSignal.timeout(10000) });
    if (r.status === 401 || r.status === 403) { this.pass = null; throw new Error('SoundCloud ha retirado el permiso. Revisa las claves.'); } if (r.status === 429) throw new Error('SoundCloud no deja buscar más por hoy. Sigue mañana: no se pierde nada.'); if (!r.ok) throw new Error(`SoundCloud no contesta (${r.status}).`);
    const m = await r.json(); return choose(title, Array.isArray(m) ? m : m.collection);
  }
  /** Va una a una, apuntando también las que no están: si se corta, sigue donde iba. */
  async run() {
    if (this.on || !this.key) return; this.on = true; this.error = ''; const seen = this.seen(); let bad = 0; fs.mkdirSync(this.dir, { recursive: true });
    try {
      for (const s of this.songs) {
        if (!this.on) break; if (seen.has(s.id)) continue; let t;
        try { t = await this.look(s.title); bad = 0; } catch (e) { if (!/abort|timeout|fetch failed|\(5\d\d\)/i.test(`${e.name} ${e.message}`) || ++bad > 4) throw e; await new Promise((r) => { setTimeout(r, this.gap * 8); }); continue; }
        const at = t && t.access !== 'preview' && t.duration > 9e4 ? 40 : ''; // de los adelantos solo hay medio minuto: van desde el principio
        fs.appendFileSync(this.file, t ? `${t.permalink_url.split('?')[0]} | ${s.title.replace(/\|/g, ' ')} | ${s.year || ''} | ${at} | ${[s.kids === false && 'mayores', s.sing && 'cantar'].filter(Boolean).join(' ')}\n#+ ${s.id}\n` : `#- ${s.id}\n`);
        await new Promise((r) => { setTimeout(r, this.gap); });
      }
    } catch (e) { this.error = /timeout|abort|fetch failed/i.test(`${e.name} ${e.message}`) ? 'SoundCloud no contesta.' : e.message; } this.on = false;
  }
  stop() { this.on = false; }
  clear() { this.stop(); try { fs.unlinkSync(this.file); } catch { /* no había */ } }
}

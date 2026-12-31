// Letras para que el jurado siga a quien canta. Se piden al momento a LRCLIB, un catálogo abierto, y no se guardan:
// solo se quedan un rato en memoria. Apagado de serie: enseñar letras en un producto de pago pide licencia de las editoriales.
const plain = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
/** «Tema, de Artista» o «Artista - Tema» → [tema, artista]. */
export function split(t) { const i = t.lastIndexOf(', de '), j = t.indexOf(' - '); return i > 0 ? [t.slice(0, i), t.slice(i + 5)] : j > 0 ? [t.slice(j + 3), t.slice(0, j)] : [t, '']; }
/** «[01:02.50] verso» → [62.5, 'verso']. */
export function parse(lrc) {
  const out = [];
  for (const row of String(lrc || '').split('\n')) { const m = [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)], text = row.replace(/\[[^\]]*\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 160); if (text) for (const x of m) out.push([Math.round((x[1] * 60 + +x[2]) * 10) / 10, text]); }
  return out.sort((a, b) => a[0] - b[0]).slice(0, 200);
}
/** Las versiones que de verdad son esa canción, con sus versos a tiempo. */
export function fit(title, list) {
  const [song, by] = split(title).map(plain); if (!song.length || !by.length || !Array.isArray(list)) return [];
  return list.filter((x) => { const n = plain(x.trackName), a = plain(x.artistName); return x.syncedLyrics && song.every((w) => n.includes(w)) && by.some((w) => (w.length > 2 || by.length === 1) && a.includes(w)); }).slice(0, 8).map((x) => ({ dur: +x.duration || 0, lines: parse(x.syncedLyrics) })).filter((x) => x.lines.length > 5);
}
/** La que dura como el vídeo va clavada; si ninguna, la primera, y que cada cual busque el verso. */
export function pick(list, dur) {
  if (!list?.length) return null; const near = dur ? [...list].sort((a, b) => Math.abs(a.dur - dur) - Math.abs(b.dur - dur))[0] : list[0];
  return { lines: near.lines, sync: !!dur && Math.abs(near.dur - dur) <= 3 };
}
export class Lyrics {
  constructor(api = 'https://lrclib.net') { this.api = api; this.kept = new Map(); }
  /** Nunca falla: sin letra, el juego sigue igual. */
  find(title) {
    if (this.kept.has(title)) return this.kept.get(title); if (this.kept.size > 150) this.kept.delete(this.kept.keys().next().value);
    const [song, by] = split(title), job = !by ? Promise.resolve([]) : fetch(`${this.api}/api/search?${new URLSearchParams({ track_name: song.replace(/\([^)]*\)/g, '').trim(), artist_name: by })}`, { headers: { accept: 'application/json', 'user-agent': 'node' }, signal: AbortSignal.timeout(8000) })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).then((l) => fit(title, l)).catch(() => { this.kept.delete(title); return []; });
    this.kept.set(title, job); return job;
  }
}

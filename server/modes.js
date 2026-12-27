// Las modalidades: cada cual por su cuenta, chicos contra chicas, parejas contra parejas o una pareja en casa.
// Nadie adivina nada de nadie: cada persona elige su bando y su pareja en su móvil.
import { shuffle } from './stage.js';

export const MODES = ['free', 'sexes', 'pairs', 'duo'];
export const SIDES = ['Chicas', 'Chicos'];
export const both = (l) => (l.length > 1 ? `${l.slice(0, -1).map((p) => p.name).join(', ')} y ${l.at(-1).name}` : l[0]?.name || '');
const keyOf = (l) => l.map((p) => p.id).sort().join('+');

/** Lo que han elegido de momento: grupos ya hechos y gente por colocar. */
export function groups(mode, ps) {
  if (mode === 'sexes') return { list: [0, 1].map((t) => ({ k: `s${t}`, name: SIDES[t], ps: ps.filter((p) => p.side === t) })), loose: ps.filter((p) => p.side !== 0 && p.side !== 1) };
  if (mode !== 'pairs') return { list: [], loose: [] };
  const list = [], seen = new Set();
  for (const p of ps) { const q = ps.find((x) => x.id === p.mate && x.mate === p.id); if (seen.has(p) || !q) continue; seen.add(p).add(q); list.push([p, q]); }
  return { list: list.map((l) => ({ k: keyOf(l), name: both(l), ps: l })), loose: ps.filter((p) => !seen.has(p)) };
}

/** Los grupos con los que se juega: coloca a quien falte. Devuelve { list } o { error }. */
export function lineup(mode, ps) {
  if (mode === 'duo') return ps.length === 2 ? { list: null } : { error: ps.length < 2 ? 'Para jugar en pareja faltáis uno: que se una con su móvil.' : 'El modo «En pareja» es para dos. Con más gente, probad «Parejas contra parejas».' };
  if (mode === 'free') return { list: null };
  const { list, loose } = groups(mode, ps), l = list.map((x) => ({ ...x, ps: [...x.ps] }));
  if (mode === 'sexes') {
    for (const p of shuffle(loose)) l[l[0].ps.length <= l[1].ps.length ? 0 : 1].ps.push(p); // «donde haga falta»
    return l.every((x) => x.ps.length) ? { list: l } : { error: 'Hace falta al menos una persona en cada bando.' };
  }
  if (ps.length < 4) return { error: 'Para parejas contra parejas hacen falta cuatro personas. Si sois dos, elegid «En pareja».' };
  const rest = shuffle(loose); while (rest.length > 1) l.push({ ps: rest.splice(0, 2) });
  if (rest.length) [...l].sort((a, b) => a.ps.length - b.ps.length)[0].ps.push(rest[0]); // quien queda suelto hace trío
  return { list: l.map((x) => ({ k: x.k || keyOf(x.ps), name: both(x.ps), ps: x.ps })) }; // el trío sigue contando para la pareja de siempre
}

/** ¿Pega este juego con la modalidad y la gente que hay? */
export const fits = (g, mode, n) => g.min <= n && !(g.max && n > g.max) && !(mode === 'sexes' && (g.pair || g.duo)) && !(mode === 'pairs' && g.duo) && !(mode === 'free' && g.duo);

/** Resultado por grupos: cuenta la media, para que dé igual que un bando sea más grande. `won`: rondas ganadas, en los juegos de dos equipos. */
export function verdict(list, ranking, won) {
  const of = new Map(ranking.map((r) => [r.id, r.score]));
  const rows = list.map((x) => { const l = x.ps.map((p) => of.get(p.id)).filter((s) => s != null); return { k: x.k, name: x.name, ids: x.ps.map((p) => p.id), score: l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : 0 }; });
  const hi = Math.max(...rows.map((r) => r.score)), clear = won && won[0] !== won[1];
  rows.forEach((r, i) => { r.win = clear && rows.length === 2 ? i === (won[0] > won[1] ? 0 : 1) : hi > 0 && r.score === hi; });
  if (rows.every((r) => r.win)) for (const r of rows) r.win = false; // empate: no hay punto para nadie
  return rows;
}

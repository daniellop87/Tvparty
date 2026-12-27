import { shuffle } from '../stage.js';
import { both, SIDES } from '../modes.js';

export const TEAM = ['Sol', 'Luna'];
/** Cómo se llama cada equipo hoy: Sol y Luna, chicas y chicos, o los nombres de una pareja. */
const label = (g, t) => (g.names?.[t] || TEAM[t]);
export const crewName = (g, t) => (!g.names ? `Equipo ${TEAM[t]}` : label(g, t));
/** «el equipo Sol», «las chicas», «Ana y Leo». */
export const theCrew = (g, t) => { const n = label(g, t); return n === SIDES[0] ? 'las chicas' : n === SIDES[1] ? 'los chicos' : TEAM.includes(n) ? `el equipo ${n}` : n; };
export const ofCrew = (g, t) => `de ${theCrew(g, t)}`.replace(/^de el /, 'del ');
export const crewWins = (g, t) => `¡${TEAM.includes(label(g, t)) ? 'Gana' : 'Ganan'} ${theCrew(g, t)}!`;
/** Apunta quién gana una ronda por equipos: decide el punto de la noche en chicos contra chicas. */
export const sideWon = (g, win) => { if (win >= 0) { g.won ||= [0, 0]; g.won[win]++; } };

/** Reparte a los presentes en dos equipos: Map id → 0 | 1. Respeta los bandos y no separa a las parejas. */
export const teamsOf = (g) => {
  const kept = g.preset; g.preset = null; // si la ronda sorpresa ya los ha hecho, se empieza con esos
  if (kept && g.active.every((p) => kept.has(p.id)) && new Set(g.active.map((p) => kept.get(p.id))).size > 1) return new Map(g.active.map((p) => [p.id, kept.get(p.id)]));
  const l = g.lineup?.map((x) => x.ps.filter((p) => g.active.includes(p))).filter((x) => x.length); let sides = null, names = null;
  if (g.mode === 'sexes' && l?.length === 2) { sides = l; names = [...SIDES]; }
  else if (g.mode === 'pairs' && l?.length > 1) {
    sides = [[], []]; const who = [[], []];
    for (const x of shuffle(l).sort((a, b) => b.length - a.length)) { const t = sides[0].length <= sides[1].length ? 0 : 1; sides[t].push(...x); who[t].push(x); }
    names = who.map((w, t) => (w.length === 1 ? both(w[0]) : TEAM[t]));
  }
  g.names = names; g.room.name(names);
  if (sides) return new Map(sides.flatMap((s, t) => s.map((p) => [p.id, t])));
  return new Map(shuffle(g.active).map((p, i) => [p.id, i % 2]));
};
/** Presenta los equipos. Devuelve { team, teams, crew } para el resto de la partida. */
export async function openTeams(g, sub = 'Sentaos juntos') {
  const team = teamsOf(g), teams = Object.fromEntries(team);
  await g.show({ type: 'teams', teams }, 5000, (p) => ({ type: 'wait', title: crewName(g, team.get(p.id)), sub, team: team.get(p.id) }));
  return { team, teams, crew: [0, 1].map((t) => g.players.filter((p) => team.get(p.id) === t)) };
}
/** Pantalla de victoria por equipos. `win` se puede forzar; si no, gana quien más tenga. */
export async function closeTeams(g, { team, teams, crew }, score, { win, bonus = 500 } = {}) {
  win ??= score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1; sideWon(g, win);
  if (win >= 0) for (const p of crew[win]) g.award(p, bonus);
  g.round = null;
  await g.show({ type: 'teams', teams, score, win }, 5000, (p) => ({ type: 'wait', title: win < 0 ? 'Empate' : team.get(p.id) === win ? '¡Victoria!' : 'Derrota', sub: `${score[0]} – ${score[1]}`, ok: team.get(p.id) === win, bad: win >= 0 && team.get(p.id) !== win }));
}

// ---------- parejas ----------
/** Las parejas de la partida: las que se han elegido o, si no hay, al azar. Quien sobre hace trío. */
export function duosOf(g) {
  if (g.duos) return g.duos;
  const l = g.lineup && g.mode === 'pairs' ? g.lineup.map((x) => [...x.ps]) : []; g.picked = l.length > 0 || g.active.length < 3;
  if (!l.length) { const r = shuffle(g.active); while (r.length > 1) l.push(r.splice(0, 2)); if (r.length) (l[0] ||= []).push(r[0]); }
  return (g.duos = l.map((ps, i) => ({ i, ps, get on() { return ps.filter((p) => !p.gone && p.connected); } })));
}
/** Quién hace qué en la ronda `r`: se alternan los papeles, y en un trío descansa uno. Null si no quedan dos. */
export const rolesOf = (d, r) => { const l = d.on, n = l.length; return n < 2 ? null : [l[r % n], l[(r + 1) % n]]; };
export async function openDuos(g, sub) {
  const l = duosOf(g); if (g.picked) return l;
  const mates = (p) => both(l.find((d) => d.ps.includes(p)).ps.filter((q) => q !== p));
  await g.show({ type: 'duos', list: l.map((d) => d.ps.map((p) => p.id)) }, 5500, (p) => ({ type: 'wait', title: `Vas con ${mates(p) || 'nadie'}`, sub, art: 'pairup' }));
  return l;
}
export const awardDuo = (g, d, pts) => { for (const p of d.ps) if (!p.gone) g.award(p, pts); };
/** Reparto por puestos entre parejas: `ranked` son grupos empatados, del mejor al peor. */
export function awardDuos(g, ranked, scale = 1) { let i = 0; for (const gr of ranked) { for (const d of gr) awardDuo(g, d, ([1000, 750, 550, 400, 300][i] ?? 250) * scale); i += gr.length; } }

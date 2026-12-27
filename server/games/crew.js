import { shuffle } from '../stage.js';

export const TEAM = ['Sol', 'Luna'];
/** Reparte a los presentes en dos equipos: Map id → 0 | 1. */
export const teamsOf = (g) => {
  const kept = g.preset; g.preset = null; // si la ronda sorpresa ya los ha hecho, se empieza con esos
  if (kept && g.active.every((p) => kept.has(p.id)) && new Set(g.active.map((p) => kept.get(p.id))).size > 1) return new Map(g.active.map((p) => [p.id, kept.get(p.id)]));
  return new Map(shuffle(g.active).map((p, i) => [p.id, i % 2]));
};
/** Presenta los equipos. Devuelve { team, teams, crew } para el resto de la partida. */
export async function openTeams(g, sub = 'Sentaos juntos') {
  const team = teamsOf(g), teams = Object.fromEntries(team);
  await g.show({ type: 'teams', teams }, 5000, (p) => ({ type: 'wait', title: `Equipo ${TEAM[team.get(p.id)]}`, sub, team: team.get(p.id) }));
  return { team, teams, crew: [0, 1].map((t) => g.players.filter((p) => team.get(p.id) === t)) };
}
/** Pantalla de victoria por equipos. `win` se puede forzar; si no, gana quien más tenga. */
export async function closeTeams(g, { team, teams, crew }, score, { win, bonus = 500 } = {}) {
  win ??= score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1;
  if (win >= 0) for (const p of crew[win]) g.award(p, bonus);
  g.round = null;
  await g.show({ type: 'teams', teams, score, win }, 5000, (p) => ({ type: 'wait', title: win < 0 ? 'Empate' : team.get(p.id) === win ? '¡Victoria!' : 'Derrota', sub: `${score[0]} – ${score[1]}`, ok: team.get(p.id) === win, bad: win >= 0 && team.get(p.id) !== win }));
}

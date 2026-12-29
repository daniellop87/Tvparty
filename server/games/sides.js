// Tres juegos por equipos pensados para jugar bando contra bando.
import { MIRROR, DARES30 } from '../content/couples.js';
import { sample, shuffle } from '../stage.js';
import { openTeams, closeTeams, theCrew } from './crew.js';
import { bout, BOUTS } from './bouts.js';

const card = (p) => ({ id: p.id, label: p.name, avatar: p.avatar, wear: p.wear || undefined, skin: p.skin || undefined, color: p.color });
/** Lo más votado; los empates, al azar. */
const top = (l) => { const c = new Map(); for (const v of l) c.set(v, (c.get(v) || 0) + 1); const hi = Math.max(...c.values()); return sample([...c].filter((e) => e[1] === hi).map((e) => e[0])); };

export const mirror = {
  id: 'mirror', name: '¿Qué dirán?', min: 4, tag: 'Equipos', kids: true,
  pitch: 'Un equipo opina y el otro adivina qué han dicho. Cuánto creéis conoceros, y qué poco.',
  how: ['Un equipo contesta con lo que piensa de verdad.', 'El otro adivina cuál será su respuesta más votada.', 'Cada acierto suma para tu equipo. Luego se cambian los papeles.'],
  async run(g) {
    const T = await openTeams(g, 'Cada bando a un lado del sofá'), score = [0, 0], n = g.len(6, 8, 12);
    for (const [i, [text, ...opts]] of g.deal('mirror', MIRROR, n).entries()) {
      g.round = [i + 1, n]; const t = i % 2, options = opts.map((label, k) => ({ id: 'ABCD'[k], label, mark: k })), kicker = `Opinan ${theCrew(g, t)}. El otro bando adivina`.replace('Opinan el equipo', 'Opina el equipo');
      const got = await g.ask({ ms: 22000, tv: { type: 'quiz', kicker, text, options, score: [...score], team: t }, pad: (p) => ({ type: 'choice', team: T.team.get(p.id), title: T.team.get(p.id) === t ? text : `¿Qué dirán? ${text}`, options }), check: (p, v) => (options.some((o) => o.id === v) ? { v } : null) });
      const say = T.crew[t].map((p) => got.get(p.id)?.v).filter(Boolean), best = say.length ? top(say) : null, picks = {}; for (const [id, a] of got) (picks[a.v] ||= []).push(id);
      const foes = T.crew[1 - t].filter((p) => !p.gone), hit = foes.filter((p) => best && got.get(p.id)?.v === best); g.race(got, (id) => hit.some((p) => p.id === id), { base: 250, top: 250 }); if (hit.length * 2 >= foes.length && hit.length) score[1 - t]++;
      await g.show({ type: 'quiz', kicker: best ? 'Lo que más han dicho' : 'Nadie ha opinado', text, options, score: [...score], team: 1 - t, reveal: { correct: best ? [best] : [], picks, team: { [t]: best } } }, 5500, (p) => { const mine = T.team.get(p.id); return { type: 'wait', team: mine, title: mine === t ? (hit.length ? 'Os tienen calados' : 'Sois un misterio') : hit.includes(p) ? '¡Calados!' : 'Ni idea', sub: 'Mira la tele', ok: mine === t ? !hit.length : hit.includes(p) }; });
    }
    await closeTeams(g, T, score);
  },
};

export const champions = {
  id: 'champions', name: 'Duelo de campeones', min: 4, tag: 'Equipos', kids: true,
  pitch: 'Sale una prueba y cada equipo elige a quién manda. El resto, a gritar.',
  how: ['Leed la prueba y votad en el móvil a quién mandáis.', 'Las dos personas elegidas se baten en un duelo relámpago.', 'Nadie repite hasta que haya salido todo el equipo.'],
  async run(g) {
    const T = await openTeams(g, 'Id pensando quién tiene mejor dedo'), wins = [0, 0], n = g.len(4, 5, 7), used = [new Set(), new Set()], kinds = []; while (kinds.length < n) kinds.push(...shuffle(Object.keys(BOUTS)));
    for (let i = 0; i < n; i++) {
      g.round = [i + 1, n]; const { name, what } = BOUTS[kinds[i]], can = [0, 1].map((t) => { const on = T.crew[t].filter((p) => !p.gone && p.connected); let l = on.filter((p) => !used[t].has(p)); if (!l.length) { used[t].clear(); l = on; } return l; }); if (!can[0].length || !can[1].length) break;
      const who = [0, 1].flatMap((t) => (can[t].length > 1 ? T.crew[t].filter((p) => !p.gone && p.connected) : [])), votes = [[], []];
      if (who.length) { const got = await g.ask({ ms: 14000, who, tv: { type: 'champ', state: 'pick', kind: kinds[i], name, what, wins, teams: T.teams, can: can.map((l) => l.map((p) => p.id)) }, pad: (p) => ({ type: 'choice', team: T.team.get(p.id), title: `${name}. ¿A quién mandáis?`, options: can[T.team.get(p.id)].map(card) }), others: { type: 'wait', title: 'Te toca salir', sub: what }, check: (p, v) => (can[T.team.get(p.id)].some((q) => q.id === v) ? { v } : null) }); for (const p of who) if (got.has(p.id)) votes[T.team.get(p.id)].push(got.get(p.id).v); }
      const two = [0, 1].map((t) => { const id = votes[t].length ? top(votes[t]) : sample(can[t]).id; return can[t].find((p) => p.id === id); }); two.forEach((p, t) => used[t].add(p));
      const w = await bout(g, kinds[i], two, { wins: [...wins], teams: T.teams }, { type: 'react' }); if (w >= 0) { wins[w]++; g.award(two[w], 500); for (const p of T.crew[w]) if (p !== two[w]) g.award(p, 200); }
    }
    await closeTeams(g, T, wins);
  },
};

export const dare = {
  id: 'dare', name: '¿A que no?', min: 4, tag: 'Equipos', kids: true,
  pitch: 'Apostad cuántas cosas sois capaces de decir en treinta segundos. Y luego, decidlas.',
  how: ['Sale un tema. Cada equipo apuesta cuántas cosas es capaz de decir.', 'La apuesta más alta juega: treinta segundos en voz alta, sin repetir.', 'El otro equipo cuenta en el móvil. Si no llegan, los puntos son suyos.'],
  async run(g) {
    const T = await openTeams(g, 'La boca grande, preparada'), score = [0, 0], n = g.len(4, 6, 8);
    for (const [i, what] of g.deal('dare', DARES30, n).entries()) {
      g.round = [i + 1, n]; const base = { type: 'dare', text: what, score: [...score], teams: T.teams }, options = (g.kids ? [3, 4, 5, 6, 8, 10] : [4, 6, 8, 10, 12, 15]).map((x) => ({ id: String(x), label: String(x) }));
      const got = await g.ask({ ms: 18000, tv: { ...base, state: 'bid' }, pad: (p) => ({ type: 'choice', team: T.team.get(p.id), title: `¿Cuántas? ${what[0].toUpperCase()}${what.slice(1)}`, options }), check: (p, v) => (options.some((o) => o.id === v) ? { v: +v } : null) });
      const bid = [0, 1].map((t) => { const l = T.crew[t].map((p) => got.get(p.id)?.v).filter(Boolean).sort((a, b) => a - b); return l.length ? l[Math.floor(l.length / 2)] : +options[0].id; }), t = bid[0] === bid[1] ? i % 2 : bid[0] > bid[1] ? 0 : 1, goal = bid[t], foes = T.crew[1 - t].filter((p) => !p.gone && p.connected), ref = foes[i % Math.max(1, foes.length)];
      await g.show({ ...base, state: 'who', bid, team: t, goal }, 4500, (p) => ({ type: 'wait', team: T.team.get(p.id), title: T.team.get(p.id) === t ? `Os toca decir ${goal}` : p === ref ? 'Tú cuentas' : 'Vigilad que no repitan', sub: what }));
      const view = { ...base, state: 'play', team: t, goal, n: 0, ref: ref?.id }; let c = 0; g.tv(view, 30000); g.pads((p) => (p === ref ? { type: 'tap', label: 'Vale una', art: 'star', team: 1 - t, solo: true } : { type: 'wait', team: T.team.get(p.id), title: T.team.get(p.id) === t ? '¡Decid cosas!' : `Cuenta ${ref?.name || 'nadie'}`, sub: what })); let last = 0;
      await g.live({ ms: 30000, hz: 10, tick: () => c >= goal, input: (p, v) => { const now = performance.now(); if (v !== 'tap' || p !== ref || now - last < 220 / g.room.speed) return; last = now; c++; view.n = c; g.tvRt({ k: 'n', n: c }); } });
      const ok = c >= goal, w = ok ? t : 1 - t; score[w] += ok ? 2 : 1; for (const p of T.crew[w]) g.award(p, ok ? 300 + goal * 30 : 300);
      await g.show({ ...view, state: 'end', n: c, ok, score: [...score], over: true }, 4500, (p) => ({ type: 'wait', team: T.team.get(p.id), title: T.team.get(p.id) === w ? '¡Puntos para vosotros!' : ok ? 'Pues sí que podían' : 'Mucho hablar y poco decir', sub: `${c} de ${goal}`, ok: T.team.get(p.id) === w }));
    }
    await closeTeams(g, T, score);
  },
};

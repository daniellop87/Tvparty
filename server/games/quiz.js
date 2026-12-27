import TRIVIA from '../content/trivia.js';
import ESTIMATE from '../content/estimate.js';
import { shuffle, int, sample, rankBy } from '../stage.js';

const MARKS = ['A', 'B', 'C', 'D'];
const optionsFrom = (right, wrong) => shuffle([right, ...wrong].map((label, i) => ({ label: String(label), ok: i === 0 })))
  .map((o, i) => ({ ...o, id: MARKS[i], mark: i }));
const publicOpts = (opts) => opts.map(({ id, label, mark }) => ({ id, label, mark }));
const picksOf = (got) => { const m = {}; for (const [pid, a] of got) (m[a.v] ||= []).push(pid); return m; };

/** Ronda de cuatro opciones donde también cuenta la rapidez. */
async function quizRound(g, { kicker, text, big, opts, ms, streaks }) {
  const po = publicOpts(opts);
  const got = await g.ask({
    ms, tv: { type: 'quiz', kicker, text, big, options: po },
    pad: { type: 'choice', title: text, options: po },
    check: (p, v) => po.some((o) => o.id === v) && { v },
  });
  const right = opts.find((o) => o.ok).id, before = new Map(g.gains);
  for (const p of g.active) {
    const a = got.get(p.id);
    if (a?.v === right) {
      const s = (streaks.get(p.id) || 0) + 1; streaks.set(p.id, s);
      g.award(p, 500 + 500 * a.left + Math.min(3, s - 1) * 100);
    } else streaks.set(p.id, 0);
  }
  await g.show({ type: 'quiz', kicker, text, big, options: po, reveal: { correct: [right], picks: picksOf(got) } }, 5000, (p) => {
    const ok = got.get(p.id)?.v === right;
    return { type: 'wait', title: ok ? '¡Correcto!' : got.has(p.id) ? 'Has fallado' : 'Sin respuesta', sub: ok ? `+${(g.gains.get(p.id) || 0) - (before.get(p.id) || 0)} puntos` : `Era: ${opts.find((o) => o.ok).label}`, ok };
  });
}

export const trivia = {
  id: 'trivia', name: 'Trivial relámpago', min: 1, tag: 'Saber', kids: true,
  pitch: 'Cuatro respuestas, una buena. Cuanto antes, más puntos.',
  how: ['Lee la pregunta en la tele.', 'Toca tu respuesta en el móvil.', 'Contestar rápido y encadenar aciertos da más puntos.'],
  async run(g) {
    const list = g.kids ? TRIVIA.filter((q) => q[5]) : TRIVIA;
    const qs = g.deal('trivia', list, g.len(5, 8, 12));
    const streaks = new Map();
    for (const [i, q] of qs.entries()) {
      g.round = [i + 1, qs.length];
      await quizRound(g, { kicker: 'Pregunta', text: q[0], opts: optionsFrom(q[1], q.slice(2, 5)), ms: g.kids ? 25000 : 18000, streaks });
      if ((i + 1) % 4 === 0 && i + 1 < qs.length) await g.board();
    }
  },
};

export function makeSum(level, kids) {
  let text, res;
  if (kids) {
    const a = int(1, 6 + level), b = int(1, 6 + level);
    [text, res] = Math.random() < 0.6 || a < b ? [`${a} + ${b}`, a + b] : [`${a} − ${b}`, a - b];
  } else {
    const kind = sample(level < 3 ? ['+', '−', '×'] : ['+', '−', '×', '÷', 'mix']);
    const a = int(11, 40 + level * 6), b = int(6, 30 + level * 3), c = int(3, 9), d = int(3, 12);
    if (kind === '+') [text, res] = [`${a} + ${b}`, a + b];
    else if (kind === '−') [text, res] = [`${a + b} − ${b}`, a];
    else if (kind === '×') [text, res] = [`${c} × ${d}`, c * d];
    else if (kind === '÷') [text, res] = [`${c * d} ÷ ${c}`, d];
    else [text, res] = [`${c} × ${d} + ${b}`, c * d + b];
  }
  const wrong = new Set();
  while (wrong.size < 3) {
    const w = res + sample([-10, -3, -2, -1, 1, 2, 3, 10]);
    if (w >= 0 && w !== res) wrong.add(w);
  }
  return { text, res, wrong: [...wrong] };
}

export const math = {
  id: 'math', name: 'Cálculo veloz', min: 1, tag: 'Saber', kids: true,
  pitch: 'Operaciones contrarreloj, cada vez más difíciles.',
  how: ['Sale una operación en la tele.', 'Toca el resultado en el móvil.', 'El más rápido se lleva más puntos.'],
  async run(g) {
    const n = g.len(6, 9, 14);
    const streaks = new Map();
    for (let i = 0; i < n; i++) {
      g.round = [i + 1, n];
      const s = makeSum(i, g.kids);
      await quizRound(g, { kicker: '¿Cuánto es?', text: s.text, big: true, opts: optionsFrom(s.res, s.wrong), ms: g.kids ? 20000 : 11000, streaks });
      if ((i + 1) % 5 === 0 && i + 1 < n) await g.board();
    }
  },
};

const numberCheck = (p, v) => {
  const n = Number(String(v).replace(/[^\d]/g, ''));
  return String(v).trim() === '' || !Number.isFinite(n) || n > 1e12 ? { error: 'Escribe un número.' } : { v: n };
};
const fmt = (n) => (n >= 10000 ? n.toLocaleString('es-ES') : String(n));

/** Todos escriben un número; gana quien más se acerca. */
async function closest(g, { ask, value, unit, ms, reveal }) {
  const got = await g.ask({ ms, tv: ask, pad: { type: 'number', title: ask.text, unit, art: ask.art }, check: numberCheck });
  const who = g.active.filter((p) => got.has(p.id));
  const groups = rankBy(who, (p) => Math.abs(got.get(p.id).v - value));
  g.awardRank(groups);
  for (const p of who) if (got.get(p.id).v === value) g.award(p, 300);
  const answers = groups.flat().map((p) => ({ id: p.id, text: fmt(got.get(p.id).v), good: got.get(p.id).v === value, gain: g.gains.get(p.id) || 0 }));
  await g.show({ ...reveal, answers, value: fmt(value), unit }, 7000, (p) => ({
    type: 'wait', title: `Era ${fmt(value)}`, sub: got.has(p.id) ? `Has dicho ${fmt(got.get(p.id).v)} · +${g.gains.get(p.id) || 0}` : 'No has contestado', ok: got.get(p.id)?.v === value,
  }));
  g.gains.clear();
}

export const estimate = {
  id: 'estimate', name: 'A ojo', min: 1, tag: 'Saber', kids: true,
  pitch: 'Nadie se sabe el número. Gana quien más se acerque.',
  how: ['La tele pide un número.', 'Escribe el tuyo en el móvil.', 'Ganan los que más se acerquen; clavarlo tiene premio.'],
  async run(g) {
    const qs = g.deal('estimate', g.kids ? ESTIMATE.filter((q) => q[3]) : ESTIMATE, g.len(4, 6, 9));
    for (const [i, [text, value, unit]] of qs.entries()) {
      g.round = [i + 1, qs.length];
      await closest(g, { ask: { type: 'quiz', kicker: 'A ojo…', text }, reveal: { type: 'numbers', text }, value, unit, ms: 35000 });
    }
  },
};

const herd = (art, a, b, c) => [['A', a], ['B', b], ['C', c]].map(([k, name]) => ({ art: art + k, name }));
const HERDS = [
  herd('sheep', 'ovejas blancas', 'ovejas negras', 'ovejas rosas'), herd('fish', 'peces naranjas lisos', 'peces con rayas', 'peces azules'),
  herd('shroom', 'setas rojas', 'setas marrones', 'setas moradas'), herd('balloon', 'globos rojos', 'globos amarillos', 'globos azules'),
  herd('car', 'coches rojos', 'furgonetas', 'coches amarillos'), herd('bloom', 'flores rosas', 'tulipanes', 'flores moradas'),
  herd('ghost', 'fantasmas despiertos', 'fantasmas dormidos', 'fantasmas que guiñan'),
];
export const count = {
  id: 'count', name: 'Cuenta ovejas', min: 1, tag: 'Reflejos', kids: true,
  pitch: 'Cruzan la pantalla a toda pastilla. ¿Cuántas has visto?',
  how: ['La tele dice qué hay que contar.', 'Fíjate bien: todo se mueve.', 'Escribe cuántos has visto en el móvil.'],
  async run(g) {
    const n = g.len(3, 5, 7);
    const herds = g.deal('herds', HERDS, n);
    for (let i = 0; i < n; i++) {
      g.round = [i + 1, n];
      const [target, ...rest] = shuffle(herds[i]);
      const value = g.kids ? int(3, 7 + i) : int(6 + i, 13 + i * 3);
      const extra = g.kids ? int(2, 5) : int(8, 14 + i * 3);
      const items = shuffle([...Array(value).fill(target), ...Array.from({ length: extra }, () => sample(rest))])
        .map((h) => ({ e: h.art, x: int(4, 92), y: int(6, 84), dx: int(-22, 22), dy: int(-18, 18), s: int(80, 125) / 100 }));
      await g.show({ type: 'big', title: `Cuenta ${target.name}`, sub: 'Solo cuentan esos dibujos.', art: target.art }, 3000, { type: 'wait', title: `Cuenta ${target.name}`, sub: 'Mira la tele', art: target.art });
      await g.show({ type: 'herd', items, ms: (g.kids ? 9000 : 7000) / g.room.speed }, g.kids ? 9000 : 7000);
      await closest(g, { ask: { type: 'quiz', kicker: 'Haz memoria', text: `Número de ${target.name}`, art: target.art }, reveal: { type: 'numbers', text: `Número de ${target.name}`, art: target.art }, value, unit: '', ms: 20000 });
    }
  },
};

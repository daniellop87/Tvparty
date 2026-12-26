import { sample, shuffle, int } from '../stage.js';
import { loadWords } from './words.js';

const BAG = [...'aaaaaaaaaaaaeeeeeeeeeeeeooooooooiiiiiiuuuusssssrrrrrrrnnnnnnlllllddddttttccccmmmppbbghvjzfñ'];
export const POINTS = (n) => [0, 0, 0, 50, 100, 200, 350, 500][n] ?? 800;
let sorted;
/** Diccionario ordenado: buscar prefijos en él no gasta más memoria. */
const list = () => (sorted ||= [...loadWords()].filter((w) => /^[a-zñ]{3,12}$/.test(w)).sort());
export const near = (a, b, S) => a !== b && Math.abs(a % S - b % S) <= 1 && Math.abs(Math.floor(a / S) - Math.floor(b / S)) <= 1;

/** Todas las palabras del tablero: Map palabra → camino. */
export function solve(cells, S) {
  const L = list(), out = new Map(), path = [], used = new Set();
  const edge = (lo, hi, d, c, after) => { while (lo < hi) { const m = (lo + hi) >> 1, x = L[m][d] || ''; if (x < c || (after && x === c)) lo = m + 1; else hi = m; } return lo; };
  const go = (i, lo, hi) => {
    const d = path.length, a = edge(lo, hi, d, cells[i], false), b = edge(a, hi, d, cells[i], true);
    if (a === b) return;
    path.push(i); used.add(i);
    if (L[a].length === d + 1 && !out.has(L[a])) out.set(L[a], [...path]);
    for (let j = 0; j < cells.length; j++) if (!used.has(j) && near(i, j, S)) go(j, a, b);
    path.pop(); used.delete(i);
  };
  for (let i = 0; i < cells.length; i++) go(i, 0, L.length);
  return out;
}
/** Tablero con palabras de sobra: prueba unos cuantos y se queda con el más rico. */
export function makeBoard(S) {
  let best = null;
  for (let t = 0; t < 16; t++) {
    const cells = shuffle(BAG).slice(0, S * S), words = solve(cells, S);
    if (!best || words.size > best.words.size) best = { cells, words };
    if (words.size > S * S * 16) break;
  }
  return best;
}

/** Jugarretas. `self` se usa sobre uno mismo; `s` es lo que dura en segundos. */
export const POWERS = {
  ice: { s: 7, say: ['{a} congela a {b}', '{b} se queda como un polo. Gracias, {a}'] },
  ink: { s: 9, say: ['{a} llena de tinta a {b}', '{b} no ve tres en un burro. Culpa de {a}'] },
  spin: { s: 10, say: ['{a} pone del revés a {b}', '{b} juega boca abajo por cortesía de {a}'] },
  steal: { say: ['{a} le roba {n} a {b}', '{b} tenía {n} puntos más hasta que pasó {a}'] },
  mirror: { self: true, say: ['{a} saca el espejo. Ojito'] },
  turbo: { self: true, s: 12, say: ['{a} mete el turbo: todo le vale doble'] },
};
export const REBOUND = ['¡Rebota! {a} se lo come con patatas', 'Espejito, espejito: le cae a {a}'];

export const boggle = {
  id: 'boggle', name: 'Letras en guerra', min: 1, tag: 'Palabras',
  pitch: 'Une letras para formar palabras y fastidia a los demás con jugarretas.',
  how: ['Desliza el dedo por letras que se toquen. Mínimo tres.', 'Quien encuentra primero una palabra cobra el doble que los demás.', 'Las casillas con regalo y las palabras de cinco letras te dan jugarretas: úsalas sin piedad.'],
  async run(g) {
    const n = g.len(1, 2, 3), S = g.kids ? 4 : 5, secs = g.len(100, 120, 130);
    const total = new Map(g.players.map((p) => [p.id, { hits: 0, got: 0, best: '', words: 0, stolen: 0 }]));
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n];
      const { cells, words } = makeBoard(S), special = {}, taken = new Set(), solo = g.active.length < 2;
      const spot = (kind) => { const free = cells.map((_, i) => i).filter((i) => !special[i]); special[sample(free)] = kind; };
      spot('gold'); spot('gold'); spot('gift'); spot('gift');
      const st = new Map(g.players.map((p) => [p.id, { score: 0, words: new Set(), powers: [], fx: {}, mirror: false, calm: 0 }]));
      let t = 0, rush = false, stale = true;
      const rank = () => g.active.map((p) => { const s = st.get(p.id); return [p.id, s.score, s.words.size, ['ice', 'ink', 'spin', 'turbo'].filter((k) => s.fx[k] > t).concat(s.mirror ? ['mirror'] : [])]; }).sort((a, b) => b[1] - a[1]);
      const view = { type: 'boggle', S, cells, special, rank: rank(), feed: [], rush };
      const ms = secs * 1000;
      g.pads({ type: 'wait', title: 'Preparad el dedo', sub: 'El tablero saldrá en tu móvil' });
      await g.countdown({ ...view, cells: cells.map(() => '') });
      g.tv(view, ms);
      g.pads(() => ({ type: 'boggle', S, cells, special, powers: [], score: 0, rank: view.rank, solo, rush }), g.active);
      const say = (e) => { view.feed.unshift(e); view.feed.length = Math.min(5, view.feed.length); g.tvRt({ k: 'ev', e }); };
      const line = (tpl, a, b, n) => sample(tpl).replace('{a}', a.name).replace('{b}', b?.name).replace('{n}', n);
      const share = (p) => { const s = st.get(p.id); if (p.view?.type === 'boggle') { p.view.powers = s.powers; p.view.score = s.score; } g.padRt(p, { k: 'me', powers: s.powers, score: s.score }); stale = true; };
      const gift = (p) => { const s = st.get(p.id); if (s.powers.length >= 3) return; s.powers.push(solo ? 'turbo' : sample(shuffle(Object.keys(POWERS)))); return s.powers.at(-1); };
      const afflict = (k, from, to) => {
        const s = st.get(to.id), a = st.get(from.id);
        if (k === 'steal') { const x = Math.min(300, Math.round(s.score * 0.02) * 10); s.score -= x; a.score += x; total.get(from.id).stolen += x; share(from); share(to); g.padRt(to, { k: 'fx', p: k, from: from.name, n: x }); return x; }
        s.fx[k] = t + POWERS[k].s; g.padRt(to, { k: 'fx', p: k, from: from.name, s: POWERS[k].s / g.room.speed }); return 0;
      };
      const use = (p, v) => {
        const s = st.get(p.id), i = s.powers.indexOf(v.use); if (i < 0) return;
        const def = POWERS[v.use]; let e;
        if (def.self) {
          if (v.use === 'mirror') s.mirror = true; else { s.fx.turbo = t + def.s; g.padRt(p, { k: 'fx', p: 'turbo', s: def.s / g.room.speed }); }
          e = { p: v.use, a: p.id, text: line(def.say, p) };
        } else {
          const q = g.active.find((x) => x.id === v.to), z = q && st.get(q.id); if (!q || q === p) return;
          if (z.calm > t) return g.toast(p, `Dale un respiro a ${q.name}`);
          if (v.use === 'steal' && z.score < 50) return g.toast(p, `${q.name} no tiene nada que robar`);
          total.get(p.id).hits++;
          if (z.mirror) { z.mirror = false; if (v.use === 'steal' && s.score < 50) afflict('ice', q, p); else afflict(v.use, q, p); g.padRt(q, { k: 'saved' }); e = { p: 'mirror', a: q.id, b: p.id, text: line(REBOUND, p) }; } else {
            total.get(q.id).got++; z.calm = t + (def.s || 0) + 7;
            const x = afflict(v.use, p, q); e = { p: v.use, a: p.id, b: q.id, text: line(def.say, p, q, x) };
          }
        }
        s.powers.splice(i, 1); share(p); say(e);
      };
      let beat = 0;
      await g.live({
        ms, hz: 5,
        tick: (dt) => {
          t += dt;
          if (!rush && t > secs - 25) { rush = view.rush = true; for (const p of g.active) { if (p.view?.type === 'boggle') p.view.rush = true; g.padRt(p, { k: 'rush' }); } g.tvRt({ k: 'rush' }); }
          if ((beat += dt) > 0.6) { beat = 0; const now = rank(); if (stale || now.some((x, i) => x[3].length || view.rank[i]?.[3].length)) { stale = false; view.rank = now; g.tvRt({ k: 'rank', rank: now }); for (const p of g.active) { if (p.view?.type === 'boggle') p.view.rank = now; g.padRt(p, { k: 'rank', rank: now }); } } }
        },
        input: (p, v) => {
          const s = st.get(p.id); if (!s || !v || typeof v !== 'object') return;
          if (v.melt) { if (s.fx.ice > t) s.fx.ice -= 0.3; return; }
          if (typeof v.use === 'string') return use(p, v);
          const w = v.w; if (!Array.isArray(w) || w.length > cells.length || s.fx.ice > t) return;
          if (!w.every((c, i) => Number.isInteger(c) && c >= 0 && c < cells.length && w.indexOf(c) === i && (!i || near(c, w[i - 1], S)))) return;
          const word = w.map((c) => cells[c]).join('');
          const why = w.length < 3 ? 'Muy corta' : s.words.has(word) ? 'Ya la tienes' : !words.has(word) ? 'No existe' : '';
          if (why) return g.padRt(p, { k: 'no', why, word });
          s.words.add(word);
          const first = !taken.has(word); taken.add(word);
          const golds = w.filter((c) => special[c] === 'gold'), gifts = w.filter((c) => special[c] === 'gift');
          const mult = (first ? 1 : 0.5) * (golds.length ? 2 : 1) * (s.fx.turbo > t ? 2 : 1) * (rush ? 2 : 1), pts = Math.round(POINTS(w.length) * mult);
          s.score += pts;
          let won = null; if (gifts.length || w.length >= 5) won = gift(p);
          for (const c of [...golds, ...gifts]) { const kind = special[c]; delete special[c]; spot(kind); }
          if (golds.length || gifts.length) { g.tvRt({ k: 'spec', special }); for (const q of g.active) g.padRt(q, { k: 'spec', special }); }
          const tt = total.get(p.id); tt.words++; if (word.length > tt.best.length) tt.best = word;
          g.padRt(p, { k: 'word', word, pts, first, won, path: w }); share(p);
          say({ p: 'word', a: p.id, n: w.length, pts, text: w.length >= 7 ? `¡Palabrón de ${w.length} letras!` : `${w.length} letras` });
        },
      });
      for (const p of g.active) g.award(p, st.get(p.id).score);
      const missed = [...words.keys()].filter((w) => !taken.has(w)).sort((a, b) => b.length - a.length)[0] || '';
      const tops = g.active.map((p) => { const s = st.get(p.id), best = [...s.words].sort((a, b) => b.length - a.length)[0] || ''; return { id: p.id, word: best, n: s.words.size, score: s.score }; }).sort((a, b) => b.score - a.score);
      await g.show({ type: 'boggled', S, cells, word: missed, path: words.get(missed) || [], count: words.size, tops, over: true }, 7500, (p) => { const s = st.get(p.id); return { type: 'wait', title: `${s.words.size} ${s.words.size === 1 ? 'palabra' : 'palabras'}`, sub: `${s.score} puntos`, ok: s.words.size > 0 }; });
      if (g.active.length > 1) await g.board();
    }
    const top = (f) => g.active.map((p) => [p, f(total.get(p.id))]).sort((a, b) => b[1] - a[1])[0] || [null, 0];
    let [p, x] = top((s) => s.hits); if (x > 1) g.medal(p, 'Mala persona', `${x} jugarretas sin remordimientos`, 'ice');
    [p, x] = top((s) => s.got); if (x > 1) g.medal(p, 'Saco de boxeo', `Se ha comido ${x} jugarretas`, 'fist');
    [p, x] = top((s) => s.best.length); if (x > 4) g.medal(p, 'Boca de oro', `Con «${total.get(p.id).best}»`, 'boggle');
  },
};

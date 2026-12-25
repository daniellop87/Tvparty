import { CROSS, PANEL, TABOO, MIME, MIME_KIDS, FIVE } from '../content/wordplay.js';
import { IMPOSTOR } from '../content/words.js';
import TRIVIA from '../content/trivia.js';
import { shuffle, sample, int, norm } from '../stage.js';
import { loadWords } from './words.js';
import { teamsOf, TEAM } from './sprint.js';

// ---------- crucigrama ----------
/** Cruza tantas palabras como pueda en una rejilla de W × H. Devuelve [{ w, clue, x, y, dir }]. */
export function layCross(bank, want, W, H) {
  let best = [];
  for (let tries = 0; tries < 24 && best.length < want; tries++) {
    const grid = new Map(), out = []; const key = (x, y) => y * 100 + x;
    const words = shuffle(bank).slice(0, 70).sort((a, b) => b[0].length - a[0].length + Math.random() * 4 - 2);
    const fits = (w, x, y, dir) => {
      const dx = dir ? 0 : 1, dy = dir ? 1 : 0;
      if (x < 0 || y < 0 || x + dx * (w.length - 1) >= W || y + dy * (w.length - 1) >= H) return -1;
      if (grid.has(key(x - dx, y - dy)) || grid.has(key(x + dx * w.length, y + dy * w.length))) return -1;
      let cross = 0;
      for (let i = 0; i < w.length; i++) {
        const cx = x + dx * i, cy = y + dy * i, c = grid.get(key(cx, cy));
        if (c) { if (c !== w[i]) return -1; cross++; } else if (grid.has(key(cx + dy, cy + dx)) || grid.has(key(cx - dy, cy - dx))) return -1;
      }
      return cross === w.length ? -1 : cross;
    };
    const put = (w, clue, x, y, dir) => { for (let i = 0; i < w.length; i++) grid.set(key(x + (dir ? 0 : i), y + (dir ? i : 0)), w[i]); out.push({ w, clue, x, y, dir }); };
    const [first] = words; put(first[0], first[1], Math.floor((W - first[0].length) / 2), Math.floor(H / 2), 0);
    for (let pass = 0; pass < 2; pass++) for (const [w, clue] of words) {
      if (out.length >= want || out.some((o) => o.w === w)) continue;
      let top = null;
      for (const o of out) for (let i = 0; i < o.w.length; i++) for (let j = 0; j < w.length; j++) {
        if (o.w[i] !== w[j]) continue;
        const dir = o.dir ? 0 : 1, x = o.dir ? o.x - j : o.x + i, y = o.dir ? o.y + i : o.y - j, c = fits(w, x, y, dir);
        if (c > 0 && (!top || c > top.c || (c === top.c && Math.random() < 0.3))) top = { x, y, dir, c };
      }
      if (top) put(w, clue, top.x, top.y, top.dir);
    }
    if (out.length > best.length) best = out;
  }
  const x0 = Math.min(...best.map((o) => o.x)), y0 = Math.min(...best.map((o) => o.y));
  for (const o of best) { o.x -= x0; o.y -= y0; }
  return best.sort((a, b) => a.y - b.y || a.x - b.x || a.dir - b.dir);
}

export const crossword = {
  id: 'crossword', name: 'Crucigrama', min: 1, tag: 'Palabras',
  pitch: 'Un crucigrama para todos: cada palabra es de quien la resuelva.',
  how: ['El crucigrama está en la tele y las definiciones, en tu móvil.', 'Elige una definición y escribe la palabra.', 'La palabra se pinta de tu color. Las largas valen más.'],
  async run(g) {
    const n = g.len(1, 1, 2), want = g.len(8, 12, 12);
    for (let r = 0; r < n; r++) {
      if (n > 1) g.round = [r + 1, n];
      const used = g.room.crossUsed ||= new Set();
      let bank = CROSS.filter(([w]) => !used.has(w)); if (bank.length < 60) { used.clear(); bank = CROSS; }
      const laid = layCross(bank, want, 17, 11);
      const at = new Map(), nums = new Map(), shown = new Set(); let num = 0;
      const words = laid.map((o, id) => {
        used.add(o.w); const k = o.x + ',' + o.y; if (!nums.has(k)) nums.set(k, ++num);
        const cells = [...o.w].map((c, i) => { const q = `${o.x + (o.dir ? 0 : i)},${o.y + (o.dir ? i : 0)}`; at.set(q, c); return q; });
        return { id, n: nums.get(k), dir: o.dir, clue: o.clue, w: o.w, cells, by: null };
      });
      const pub = () => words.map((o) => ({ id: o.id, n: o.n, dir: o.dir, clue: o.clue, by: o.by, pat: o.cells.map((c) => (shown.has(c) ? at.get(c) : '')) }));
      const view = {
        type: 'cross', W: 1 + Math.max(...[...at.keys()].map((k) => +k.split(',')[0])), H: 1 + Math.max(...[...at.keys()].map((k) => +k.split(',')[1])),
        cells: [...at.keys()].map((k) => ({ k, n: nums.get(k) || 0, c: '', by: null })),
        clues: words.map((o) => ({ n: o.n, dir: o.dir, clue: o.clue, ks: o.cells })), left: words.length, last: null,
      };
      const cell = new Map(view.cells.map((c) => [c.k, c]));
      const ms = g.len(180000, 300000, 300000); g.tv(view, ms);
      const pads = new Map(); g.pads((p) => { const v = { type: 'cross', words: pub() }; pads.set(p.id, v); return v; }, g.active);
      const push = () => { const w = pub(); for (const p of g.active) { const v = pads.get(p.id); if (v) v.words = w; g.padRt(p, { k: 'cross', words: w }); } };
      let idle = 0;
      const solve = (o, p) => {
        o.by = p ? p.id : 'tele'; view.left--;
        for (const k of o.cells) { shown.add(k); Object.assign(cell.get(k), { c: at.get(k), by: o.by }); }
        view.last = { by: o.by, w: o.w };
        g.tvRt({ k: 'cells', set: o.cells.map((k) => cell.get(k)), last: view.last, left: view.left });
      };
      const sweep = () => { for (const o of words) if (!o.by && o.cells.every((k) => shown.has(k))) { o.by = 'tele'; view.left--; } };
      await g.live({
        ms, hz: 2,
        tick: (dt) => {
          if ((idle += dt) > 25) { // pista: una letra de la palabra más vacía
            idle = 0; const o = words.filter((x) => !x.by).sort((a, b) => b.cells.filter((k) => !shown.has(k)).length - a.cells.filter((k) => !shown.has(k)).length)[0];
            const free = o?.cells.filter((k) => !shown.has(k)) || [];
            if (free.length > 1) { const k = sample(free); shown.add(k); cell.get(k).c = at.get(k); sweep(); g.tvRt({ k: 'cells', set: [cell.get(k)], left: view.left }); push(); }
          }
          return view.left <= 0;
        },
        input: (p, v) => {
          const o = words[v?.id]; if (!o || typeof v.w !== 'string') return;
          if (o.by) return g.padRt(p, { k: 'miss', id: o.id });
          if (norm(v.w).replace(/ /g, '') !== o.w) return g.padRt(p, { k: 'miss', id: o.id });
          idle = 0; solve(o, p); g.award(p, 100 + o.w.length * 40); sweep(); g.padRt(p, { k: 'hit', id: o.id }); push();
        },
      });
      const rest = words.filter((o) => !o.by);
      for (const o of rest) for (const k of o.cells) if (!shown.has(k)) { shown.add(k); Object.assign(cell.get(k), { c: at.get(k), late: 1 }); }
      await g.show({ ...view, over: true, left: 0 }, 4500, { type: 'wait', title: 'Crucigrama terminado', sub: 'Mira la tele' });
      await g.board();
    }
  },
};

// ---------- sopa de letras ----------
const WAYS = [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1]];
export function soup(words, S, ways) {
  for (let t = 0; t < 60; t++) {
    const g = Array(S * S).fill(''), out = [];
    for (const w of [...words].sort((a, b) => b.length - a.length)) {
      for (let k = 0; k < 200; k++) {
        const [dx, dy] = ways[int(0, ways.length - 1)], x = int(0, S - 1), y = int(0, S - 1), ex = x + dx * (w.length - 1), ey = y + dy * (w.length - 1);
        if (ex < 0 || ey < 0 || ex >= S || ey >= S || ![...w].every((c, i) => { const q = g[(y + dy * i) * S + x + dx * i]; return !q || q === c; })) continue;
        [...w].forEach((c, i) => { g[(y + dy * i) * S + x + dx * i] = c; }); out.push({ w, a: [x, y], b: [ex, ey] }); break;
      }
    }
    if (out.length === words.length) return { cells: g.map((c) => c || sample([...'aeiourslntcdmpb'])), spots: out };
  }
  return soup(words.slice(1), S, ways);
}
export const search = {
  id: 'search', name: 'Sopa de letras', min: 1, tag: 'Palabras', kids: true,
  pitch: 'La misma sopa para todos. Quien ve la palabra, se la queda.',
  how: ['La sopa sale en la tele y en tu móvil.', 'Desliza el dedo de la primera a la última letra.', 'Cada palabra es del primero que la marca.'],
  async run(g) {
    const n = g.len(1, 2, 3), S = g.kids ? 8 : 11;
    const cats = shuffle(Object.keys(IMPOSTOR));
    for (let r = 0; r < n; r++) {
      if (n > 1) g.round = [r + 1, n];
      const list = shuffle(IMPOSTOR[cats[r % cats.length]].map((label) => ({ label, w: norm(label) })).filter((o) => !o.w.includes(' ') && o.w.length > 3 && o.w.length <= S)).slice(0, g.kids ? 5 : 8);
      const { cells, spots } = soup(list.map((o) => o.w), S, g.kids ? WAYS.slice(0, 2) : WAYS);
      const words = spots.map((o) => ({ label: list.find((l) => l.w === o.w).label, by: null }));
      const view = { type: 'soup', title: cats[r % cats.length], S, cells, words, marks: [] };
      const ms = g.kids ? 120000 : 110000; g.tv(view, ms);
      g.pads((p) => ({ type: 'soup', S, cells, words, marks: view.marks, me: p.id }), g.active);
      await g.live({
        ms, hz: 2, tick: () => words.every((w) => w.by),
        input: (p, v) => {
          const [a, b] = [v?.a, v?.b]; if (!Array.isArray(a) || !Array.isArray(b)) return;
          const same = (m, q) => m[0] === q[0] && m[1] === q[1];
          const i = spots.findIndex((o) => (same(o.a, a) && same(o.b, b)) || (same(o.a, b) && same(o.b, a)));
          if (i < 0 || words[i].by) return g.padRt(p, { k: 'miss' });
          words[i].by = p.id; const m = { a: spots[i].a, b: spots[i].b, by: p.id }; view.marks.push(m);
          g.award(p, 100 + spots[i].w.length * 25);
          const msg = { k: 'mark', i, m }; g.tvRt({ ...msg }); for (const q of g.active) g.padRt(q, { ...msg });
        },
      });
      const lost = spots.filter((_, i) => !words[i].by).map((o) => ({ a: o.a, b: o.b, by: null }));
      await g.show({ ...view, marks: [...view.marks, ...lost], over: true }, 4500, { type: 'wait', title: lost.length ? 'Se acabó el tiempo' : '¡Todas encontradas!', sub: 'Mira la tele' });
      await g.board();
    }
  },
};

// ---------- palabra oculta ----------
/** 2 = en su sitio, 1 = está en otro sitio, 0 = no está. */
export function score5(guess, word) {
  const m = Array(5).fill(0), left = [...word];
  for (let i = 0; i < 5; i++) if (guess[i] === word[i]) { m[i] = 2; left[i] = null; }
  for (let i = 0; i < 5; i++) if (!m[i]) { const j = left.indexOf(guess[i]); if (j >= 0) { m[i] = 1; left[j] = null; } }
  return m;
}
export const hidden = {
  id: 'hidden', name: 'Palabra oculta', min: 1, tag: 'Palabras',
  pitch: 'Cinco letras, seis intentos y todos a la vez.',
  how: ['Todos buscáis la misma palabra de cinco letras.', 'Verde: en su sitio. Amarillo: está, pero en otro sitio.', 'Cuantos menos intentos, más puntos. La tele enseña cómo va cada uno.'],
  async run(g) {
    const dict = loadWords(); const ws = g.deal('five', FIVE, g.len(1, 2, 4));
    for (const [r, word] of ws.entries()) {
      if (ws.length > 1) g.round = [r + 1, ws.length];
      const rows = Object.fromEntries(g.active.map((p) => [p.id, []])), mine = Object.fromEntries(g.active.map((p) => [p.id, []])), end = new Set();
      const view = { type: 'hidden', rows, won: {} }; const ms = 180000; g.tv(view, ms);
      g.pads((p) => ({ type: 'hidden', rows: mine[p.id] || [] }), g.active);
      const all = () => { if (g.online.every((p) => end.has(p.id))) g.cur?.end(); };
      await g.live({
        ms, hz: 1, tick: () => false, presence: () => { if (end.size) all(); },
        input: (p, v) => {
          if (typeof v !== 'string' || end.has(p.id) || !mine[p.id]) return;
          const w = norm(v); if (w.length !== 5) return;
          if (!dict.has(w) && !FIVE.includes(w)) { g.toast(p, 'No está en el diccionario'); return g.padRt(p, { k: 'no' }); }
          const m = score5(w, word); mine[p.id].push({ w, m }); rows[p.id].push(m);
          g.padRt(p, { k: 'row', w, m }); const win = m.every((x) => x === 2);
          if (win) { view.won[p.id] = 1; g.award(p, [1000, 900, 750, 600, 450, 300][rows[p.id].length - 1]); }
          g.tvRt({ k: 'row', id: p.id, m, win });
          if (win || mine[p.id].length >= 6) { end.add(p.id); g.pad(p, { type: 'wait', title: win ? '¡La tienes!' : `Era «${word}»`, sub: win ? `En ${mine[p.id].length} ${mine[p.id].length === 1 ? 'intento' : 'intentos'}` : 'No lo digas en voz alta', ok: win, bad: !win }); all(); }
        },
      });
      await g.show({ ...view, word, over: true }, 5000, { type: 'wait', title: word.toUpperCase(), sub: 'Era la palabra oculta' });
      await g.board();
    }
  },
};

// ---------- panel ----------
export const panel = {
  id: 'panel', name: 'El panel', min: 1, tag: 'Palabras',
  pitch: 'La frase se destapa letra a letra. Resuélvela antes que nadie.',
  how: ['En la tele hay una frase tapada y una pista.', 'Las letras se van destapando solas.', 'Escribe la frase en cuanto la sepas: con menos letras, más puntos.'],
  async run(g) {
    const ps = g.deal('panel', PANEL, g.len(3, 5, 8));
    for (const [r, [hint, phrase]] of ps.entries()) {
      g.round = [r + 1, ps.length];
      const letters = [...phrase.toUpperCase()], target = norm(phrase);
      const hiddenAt = shuffle(letters.map((c, i) => (c === ' ' ? -1 : i)).filter((i) => i >= 0)); const total = hiddenAt.length;
      const show = letters.map((c) => (c === ' ' ? ' ' : '')); const hit = [];
      const view = { type: 'panel', hint, letters: show, hit }; const ms = 60000; g.tv(view, ms);
      g.pads(() => ({ type: 'guess', title: hint, sub: 'Escribe la frase completa', max: 60 }), g.active);
      const done = () => hit.length && g.online.every((p) => hit.includes(p.id));
      let t = 0, next = 3; const every = (ms / 1000 - 8) / (total * 0.75);
      await g.live({
        ms, hz: 5, presence: () => { if (done()) g.cur?.end(); },
        tick: (dt) => { t += dt; if (t > next && hiddenAt.length > total * 0.25) { next = t + every; const i = hiddenAt.pop(); show[i] = letters[i]; g.tvRt({ k: 'letter', i, c: letters[i] }); } },
        input: (p, v) => {
          if (typeof v !== 'string' || hit.includes(p.id)) return;
          if (norm(v) !== target) return g.padRt(p, { k: 'miss' });
          g.award(p, 300 + 900 * (hiddenAt.length / total)); hit.push(p.id); g.tvRt({ k: 'hit', id: p.id });
          g.pad(p, { type: 'wait', title: '¡Resuelto!', sub: `+${g.gains.get(p.id)}`, ok: true }); if (done()) g.cur?.end();
        },
      });
      await g.show({ ...view, letters, over: true }, 4500, (p) => ({ type: 'wait', title: hit.includes(p.id) ? '¡Resuelto!' : 'Se escapó', sub: phrase, ok: hit.includes(p.id) }));
      if ((r + 1) % 3 === 0 || r + 1 === ps.length) await g.board();
    }
  },
};

// ---------- letras revueltas ----------
let nines;
const canMake = (w, letters) => { const l = [...letters]; return [...w].every((c) => { const i = l.indexOf(c); if (i < 0) return false; l.splice(i, 1); return true; }); };
export const letters = {
  id: 'letters', name: 'Nueve letras', min: 1, tag: 'Palabras',
  pitch: 'Nueve letras para formar la palabra más larga.',
  how: ['Salen nueve letras en la tele y en tu móvil.', 'Toca las letras para formar palabras y envíalas.', 'Cuenta tu palabra más larga. Hay premio para la mejor de la mesa.'],
  async run(g) {
    const dict = loadWords(); nines ||= [...dict].filter((w) => w.length === 9 && !/[ñkwx ]/.test(w));
    const n = g.len(3, 5, 8);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n];
      const base = sample(nines), tiles = shuffle([...base]), best = {};
      const view = { type: 'letters', tiles, len: {} }; const ms = 50000; g.tv(view, ms);
      const pads = new Map(); g.pads((p) => { const v = { type: 'letters', tiles, best: '' }; pads.set(p.id, v); return v; }, g.active);
      await g.live({
        ms, hz: 1, tick: () => g.active.every((p) => best[p.id]?.length === 9),
        input: (p, v) => {
          if (typeof v !== 'string') return; const w = norm(v).replace(/ /g, '');
          const why = w.length < 3 ? 'Mínimo tres letras' : !canMake(w, tiles) ? 'Esas letras no están' : !dict.has(w) ? 'No está en el diccionario' : (best[p.id]?.length || 0) >= w.length ? 'Ya tienes una igual o más larga' : '';
          if (why) { g.toast(p, why); return g.padRt(p, { k: 'no' }); }
          best[p.id] = w; view.len[p.id] = w.length; if (pads.get(p.id)) pads.get(p.id).best = w; g.padRt(p, { k: 'best', w }); g.tvRt({ k: 'len', id: p.id, n: w.length });
        },
      });
      const top = Math.max(0, ...Object.values(best).map((w) => w.length));
      for (const p of g.active) { const w = best[p.id]; if (w) g.award(p, w.length * 80 + (w.length === top ? 300 : 0)); }
      const answers = g.active.filter((p) => best[p.id]).sort((a, b) => best[b.id].length - best[a.id].length).map((p) => ({ id: p.id, text: best[p.id], good: best[p.id].length === top, gain: g.gains.get(p.id) || 0 }));
      await g.show({ type: 'numbers', text: 'Se podía formar', value: base, unit: '', answers }, 6500, (p) => ({ type: 'wait', title: best[p.id] ? best[p.id].toUpperCase() : 'Sin palabra', sub: `Se podía formar «${base}»`, ok: best[p.id]?.length === top && top > 0 }));
      g.gains.clear();
    }
  },
};

// ---------- adivinar por equipos ----------
const guessing = (o) => ({
  ...o, min: 4, tag: 'Adivinar',
  async run(g) {
    const team = teamsOf(g), crew = [0, 1].map((t) => g.players.filter((p) => team.get(p.id) === t)), score = [0, 0], next = [0, 0];
    const turns = 2 * g.len(1, 2, 3), teams = Object.fromEntries(team);
    await g.show({ type: 'teams', teams }, 5000, (p) => ({ type: 'wait', title: `Equipo ${TEAM[team.get(p.id)]}`, sub: 'Sentaos juntos', team: team.get(p.id) }));
    for (let i = 0; i < turns; i++) {
      const t = i % 2; g.round = [i + 1, turns];
      const on = crew[t].filter((p) => p.connected); if (!on.length) continue;
      const actor = on[next[t]++ % on.length];
      await g.ask({
        ms: 25000, who: [actor], tv: { type: 'turn', team: t, id: actor.id, teams, score, sub: o.ready }, pad: { type: 'ready', title: 'Te toca', sub: o.brief, button: 'Empezar', team: t },
        check: () => ({ v: 1 }), others: { type: 'wait', title: `Turno del equipo ${TEAM[t]}`, sub: `Empieza ${actor.name}` },
      });
      const ms = g.len(45000, 60000, 60000), log = [];
      let card; const deal = () => { [card] = g.deal(o.id, o.cards(g), 1); };
      const face = () => ({ word: card[0], ban: card[1] || [] });
      const view = { type: 'guessing', team: t, id: actor.id, score, log, sub: o.shout };
      const send = () => { g.pad(actor, { type: 'card', ...face(), team: t }, 0); for (const p of crew[1 - t]) if (!p.gone) g.pad(p, { type: 'judge', ...face(), label: o.foul, team: 1 - t }); };
      deal(); g.tv(view, ms); send();
      for (const p of crew[t]) if (p !== actor && !p.gone) g.pad(p, { type: 'wait', title: '¡Adivina!', sub: 'Dilo en voz alta, sin parar', team: t });
      let lock = 0, clock = 0;
      const mark = (kind) => { log.push({ w: card[0], kind }); if (kind === 'ok') { score[t]++; for (const p of crew[t]) g.award(p, p === actor ? 150 : 100); } g.tvRt({ k: 'log', e: log.at(-1), score }); lock = clock + 0.6; deal(); send(); };
      await g.live({
        ms, hz: 5, presence: () => { if (actor.gone) g.cur?.end(); }, tick: (dt) => { clock += dt; },
        input: (p, v) => {
          if (clock < lock) return;
          if (p === actor && (v === 'ok' || v === 'pass')) mark(v); else if (team.get(p.id) === 1 - t && v === 'foul') { mark('foul'); g.padRt(actor, { k: 'no' }); }
        },
      });
      await g.show({ ...view, over: true, title: `+${log.filter((e) => e.kind === 'ok').length}` }, 5000, { type: 'wait', title: '¡Tiempo!', sub: 'Mira la tele' });
    }
    const win = score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1;
    if (win >= 0) for (const p of crew[win]) g.award(p, 500);
    g.round = null;
    await g.show({ type: 'teams', teams, score, win }, 5000, (p) => ({ type: 'wait', title: win < 0 ? 'Empate' : team.get(p.id) === win ? '¡Victoria!' : 'Derrota', sub: `${score[0]} – ${score[1]}`, ok: team.get(p.id) === win }));
  },
});
export const taboo = guessing({
  id: 'taboo', name: 'Palabra prohibida', pitch: 'Haz que tu equipo adivine la palabra sin decir las vetadas.',
  how: ['Dos equipos. Quien juega ve en su móvil la palabra y cuatro vetadas.', 'Descríbela en voz alta; tu equipo la adivina.', 'El otro equipo vigila: si dices una vetada, pulsa el botón.'],
  brief: 'Describe la palabra sin usar las vetadas ni su familia.', ready: 'Va a describir. Que nadie de su equipo mire su móvil.', shout: 'describe, su equipo adivina', foul: '¡Prohibida!', cards: () => TABOO,
});
export const mime = guessing({
  id: 'mime', name: 'Mímica', kids: true, pitch: 'Sin hablar: solo gestos. Tu equipo tiene que adivinarlo.',
  how: ['Dos equipos. Quien actúa ve en su móvil qué representar.', 'Ni una palabra: solo gestos. Tu equipo lo dice en voz alta.', 'El otro equipo vigila: si hablas o haces ruido, pulsa el botón.'],
  brief: 'Represéntalo solo con gestos, sin hablar.', ready: 'Va a actuar. Poneos donde se vea bien.', shout: 'actúa, su equipo adivina', foul: '¡Ha hablado!', cards: (g) => (g.kids ? MIME_KIDS : MIME).map((w) => [w]),
});

// ---------- trivial por equipos ----------
export const duel = {
  id: 'duel', name: 'Trivial por equipos', min: 2, tag: 'Saber', kids: true,
  pitch: 'Dos equipos, una pregunta. Poneos de acuerdo, y rápido.',
  how: ['El móvil te dice tu equipo.', 'Hablad y votad: cuenta la respuesta más votada del equipo.', 'Punto para cada equipo que acierte. Gana quien sume más.'],
  async run(g) {
    const team = teamsOf(g), teams = Object.fromEntries(team), score = [0, 0], qs = g.deal('trivia', g.kids ? TRIVIA.filter((q) => q[5]) : TRIVIA, g.len(5, 8, 12));
    await g.show({ type: 'teams', teams }, 5000, (p) => ({ type: 'wait', title: `Equipo ${TEAM[team.get(p.id)]}`, sub: 'Hablad entre vosotros antes de votar', team: team.get(p.id) }));
    for (const [i, q] of qs.entries()) {
      g.round = [i + 1, qs.length];
      const opts = shuffle(q.slice(1, 5)).map((label, k) => ({ id: 'ABCD'[k], mark: k, label })), right = opts.find((o) => o.label === q[1]).id;
      const got = await g.ask({ ms: 30000, tv: { type: 'quiz', kicker: 'Poneos de acuerdo', text: q[0], options: opts, score }, pad: (p) => ({ type: 'choice', title: q[0], options: opts, team: team.get(p.id) }), check: (p, v) => opts.some((o) => o.id === v) && { v } });
      const pick = [0, 1].map((t) => { // la más votada; si empatan, la que llegó antes
        const c = {}; for (const [id, a] of got) if (team.get(id) === t) { c[a.v] ||= { n: 0, t: a.t }; c[a.v].n++; c[a.v].t = Math.min(c[a.v].t, a.t); }
        return Object.entries(c).sort((a, b) => b[1].n - a[1].n || a[1].t - b[1].t)[0]?.[0];
      });
      for (const t of [0, 1]) if (pick[t] === right) { score[t]++; for (const p of g.active) if (team.get(p.id) === t) g.award(p, 400); }
      for (const [id, a] of got) if (a.v === right) g.award(g.players.find((p) => p.id === id), 150);
      const picks = {}; for (const [id, a] of got) (picks[a.v] ||= []).push(id);
      await g.show({ type: 'quiz', kicker: 'Respuesta', text: q[0], options: opts, score, reveal: { correct: [right], picks, team: pick } }, 5500, (p) => {
        const ok = pick[team.get(p.id)] === right; return { type: 'wait', title: ok ? '¡Punto!' : 'Sin punto', sub: ok ? 'Tu equipo ha acertado' : `Era: ${q[1]}`, ok, team: team.get(p.id) };
      });
    }
    const win = score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1;
    if (win >= 0) for (const p of g.active) if (team.get(p.id) === win) g.award(p, 800);
    g.round = null;
    await g.show({ type: 'teams', teams, score, win }, 5000, (p) => ({ type: 'wait', title: win < 0 ? 'Empate' : team.get(p.id) === win ? '¡Victoria!' : 'Derrota', sub: `${score[0]} – ${score[1]}`, ok: team.get(p.id) === win }));
  },
};

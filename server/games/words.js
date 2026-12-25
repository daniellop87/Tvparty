import { createRequire } from 'node:module';
import { DRAW, DRAW_KIDS } from '../content/words.js';
import { norm, rnd, sample, clamp } from '../stage.js';

const editDistance = (a, b) => {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] !== b[j - 1]));
    prev = cur;
  }
  return prev[b.length];
};
export const INKS = ['#15151F', '#FF5D5D', '#FF9330', '#FFC91F', '#2FBF71', '#4C9BFF', '#A583FF', '#8D5A34', '#FF83C0', '#FFFFFF'];
const MAX_POINTS = 24000;

/** Lienzo de un móvil: valida los trazos, los guarda y los reemite por `emit`. */
export function sketchpad(emit) {
  const strokes = []; let points = 0;
  return {
    strokes,
    input(v) {
      if (v?.clear) { strokes.length = 0; points = 0; return emit({ k: 'clear' }); }
      if (v?.undo) { const s = strokes.pop(); if (s) points -= s.p.length; return emit({ k: 'undo' }); }
      const pts = v?.p;
      if (!Array.isArray(pts) || !pts.length || pts.length > 400 || pts.length % 2 || !pts.every(Number.isFinite) || points + pts.length > MAX_POINTS) return;
      const clean = pts.map((n) => clamp(Math.round(n), 0, 1000));
      points += clean.length;
      if (v.n || !strokes.length) {
        const s = { c: INKS.includes(v.c) ? v.c : INKS[0], w: [6, 14, 34].includes(v.w) ? v.w : 14, p: clean };
        strokes.push(s); emit({ k: 'stroke', s: { ...s, p: clean } });
      } else { strokes.at(-1).p.push(...clean); emit({ k: 'more', p: clean }); }
    },
  };
}

export const draw = {
  id: 'draw', name: 'Garabatos', min: 2, tag: 'Adivinar',
  pitch: 'Dibuja con el dedo en el móvil; sale en directo en la tele.',
  how: ['A quien le toca, elige palabra y la dibuja con el dedo.', 'Los demás escriben qué creen que es.', 'Cuanto antes se acierte, más puntos para todos.'],
  async run(g) {
    const turns = g.opts.len === 2 && g.players.length <= 5 ? [...g.players, ...g.players] : g.opts.len === 0 ? g.players.slice(0, 4) : g.players;
    for (const [i, artist] of turns.entries()) {
      if (!artist.connected) continue;
      g.round = [i + 1, turns.length];
      const words = g.deal('draw', g.kids ? DRAW_KIDS : DRAW, 3);
      const got = await g.ask({
        ms: 15000, who: [artist], tv: { type: 'big', title: `Dibuja ${artist.name}`, sub: 'Está eligiendo la palabra…', ids: [artist.id] },
        pad: { type: 'choice', title: 'Elige qué dibujar', options: words.map((w) => ({ id: w, label: w })) },
        check: (p, v) => words.includes(v) && { v }, others: { type: 'wait', title: `Dibuja ${artist.name}`, sub: 'Prepárate para adivinar' },
      });
      const word = got.get(artist.id)?.v || words[0];
      const target = norm(word);
      const letters = [...word];
      const shown = new Set(letters.map((c, k) => (/[ -]/.test(c) ? k : -1)).filter((k) => k >= 0));
      const mask = () => letters.map((c, k) => (shown.has(k) ? c : '_'));
      const ms = g.len(60000, 75000, 90000);
      const sheet = sketchpad((m) => g.tvRt(m)), { strokes } = sheet;
      const view = { type: 'draw', artist: artist.id, strokes, feed: [], mask: mask(), hit: [] };
      const hit = view.hit;
      let time = 0, nextHint = ms / 2000;
      g.tv(view, ms);
      g.pad(artist, { type: 'draw', word, inks: INKS, strokes }, ms);
      const guessers = g.active.filter((p) => p !== artist);
      g.pads(() => ({ type: 'guess', title: '¿Qué está dibujando?', max: 30 }), guessers);
      const feed = (m) => { view.feed.push(m); if (view.feed.length > 40) view.feed.shift(); g.tvRt({ k: 'feed', m }); };
      const done = () => artist.gone || guessers.every((p) => !p.connected || hit.includes(p.id));
      await g.live({
        ms, hz: 4,
        presence: () => { if (done()) g.cur?.end(); },
        tick: (dt) => {
          time += dt;
          const hidden = letters.map((_, k) => k).filter((k) => !shown.has(k));
          if (time > nextHint && hidden.length > letters.length / 2) {
            shown.add(sample(hidden)); view.mask = mask(); nextHint += ms / 1000 / 6;
            g.tvRt({ k: 'mask', mask: view.mask });
          }
        },
        input: (p, v) => {
          if (p === artist) return sheet.input(v);
          if (hit.includes(p.id) || typeof v !== 'string') return;
          const guess = norm(v.slice(0, 30));
          if (!guess) return;
          if (guess === target) {
            const left = clamp(1 - time / (ms / 1000), 0, 1);
            g.award(p, 300 + 700 * left); g.award(artist, 150 + 250 * left);
            hit.push(p.id);
            feed({ id: p.id, ok: true });
            g.pad(p, { type: 'wait', title: '¡Acertaste!', sub: `Era «${word}». No lo digas en voz alta.`, ok: true });
            if (done()) g.cur?.end();
          } else {
            feed({ id: p.id, text: v.slice(0, 30) });
            const near = target.length > 3 && editDistance(guess, target) <= (target.length > 6 ? 2 : 1);
            g.padRt(p, { k: 'miss', near });
          }
        },
      });
      g.pads({ type: 'wait', title: `Era «${word}»`, sub: 'Mira la tele' });
      await g.show({ type: 'draw', artist: artist.id, strokes, feed: view.feed, mask: letters, hit, over: true }, 4500);
      await g.board(3500);
    }
  },
};

let dictionary;
/** Diccionario español sin tildes; se carga la primera vez que se juega (unos 60 MB). */
export const loadWords = () => (dictionary ||= new Set(createRequire(import.meta.url)('an-array-of-spanish-words').map(norm)));
export const SYLLABLES = {
  easy: 'ca co ma pa sa to ra ta la mi pe te re ro lo ne na pi ti mo'.split(' '),
  mid: 'cha lla tra pre can ter men per sol mar pan ven bra gra tor cor bal ges fin cas car des par ten lar'.split(' '),
  hard: 'ña ñe gue qui cre glo fru tri plu cion ble trans cua zar jar ller cho dad lin rro fla'.split(' '),
};

export const bomb = {
  id: 'bomb', name: 'Bomba de palabras', min: 2, tag: 'Palabras',
  pitch: 'Escribe una palabra con esa sílaba antes de que explote.',
  how: ['La bomba va pasando de móvil en móvil.', 'Escribe una palabra que contenga las letras de la tele.', 'Si te explota, pierdes una vida. Gana quien quede.'],
  async run(g) {
    loadWords();
    const lives = new Map(g.players.map((p) => [p.id, g.len(1, 2, 3)]));
    const used = new Set();
    const out = [];
    const alive = () => g.active.filter((p) => lives.get(p.id) > 0);
    let turn = 0, i = 0, fuse = rnd(14, 24);
    const last = [];
    while (alive().length > 1 && turn < 250) {
      const order = g.players;
      let p;
      do { p = order[i % order.length]; i++; } while (p.gone || !(lives.get(p.id) > 0));
      turn++;
      if (!p.connected && last[0] !== p) { last[0] = p; if (alive().some((x) => x.connected)) { lives.set(p.id, lives.get(p.id) - 1); if (!lives.get(p.id)) out.unshift([p]); continue; } }
      last[0] = null;
      const pool = g.kids || turn < 6 ? SYLLABLES.easy : turn < 16 ? [...SYLLABLES.easy, ...SYLLABLES.mid] : [...SYLLABLES.mid, ...SYLLABLES.hard];
      const syl = sample(pool);
      const view = { type: 'bomb', turn: p.id, syl, typing: '', lives: Object.fromEntries(lives), order: order.filter((x) => !x.gone).map((x) => x.id) };
      g.tv(view);
      for (const q of g.active) g.pad(q, q === p ? { type: 'bomb', syl } : { type: 'wait', title: lives.get(q.id) > 0 ? 'Tranqui…' : 'Eliminado', sub: lives.get(q.id) > 0 ? `Ahora le toca a ${p.name}` : 'Mira cómo sufre el resto' });
      let word = '';
      fuse = Math.max(fuse, 6);
      await g.live({
        ms: 60000, hz: 10,
        tick: (dt) => { fuse -= dt; return fuse <= 0 || p.gone; },
        input: (q, v) => {
          if (q !== p || !v) return;
          if (typeof v.typing === 'string') { view.typing = v.typing.slice(0, 24); return g.tvRt({ k: 'typing', s: view.typing }); }
          const w = norm(v.word ?? '').slice(0, 30);
          const why = !w.includes(syl) ? `Tiene que llevar «${syl}»` : w.length < 3 ? 'Demasiado corta' : used.has(w) ? 'Esa ya ha salido' : !loadWords().has(w) ? 'No está en el diccionario' : '';
          if (why) { g.toast(p, why); g.padRt(p, { k: 'no' }); return g.tvRt({ k: 'no' }); }
          word = w; g.cur?.end();
        },
      });
      if (word) {
        used.add(word); g.award(p, 40 + word.length * 5);
        g.tvRt({ k: 'pass', word });
        await g.wait(650);
      } else {
        lives.set(p.id, lives.get(p.id) - 1);
        if (!lives.get(p.id)) out.unshift([p]);
        fuse = rnd(12, 24);
        await g.show({ ...view, boom: true, lives: Object.fromEntries(lives) }, 2600, (q) => ({ type: 'wait', title: q === p ? '¡BUM!' : 'Uf…', sub: q === p ? (lives.get(p.id) ? 'Pierdes una vida' : 'Eliminado') : `Le ha explotado a ${p.name}`, buzz: q === p }));
      }
    }
    const rest = alive();
    g.awardRank([...(rest.length ? [rest] : []), ...out]);
    await g.board();
  },
};

// Juegos de frases para reírse. Regla de la casa: cada ocurrencia tiene su momento a solas en la tele,
// los móviles reaccionan en directo y el risómetro puntúa. Votar viene después.
import { QUIP, LIKELY } from '../content/prompts.js';
import { likely as asked, scene } from '../content/spoken.js';
import { CLASH, BLANKS, CARDS, COMICS, SAGA, PATCH, VOICES, SAY, MOODS } from '../content/laughs.js';
import { shuffle, sample } from '../stage.js';

const clean = (max) => (p, v) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max); return s ? { v: s } : { error: 'Escribe algo.' }; };
const by = (g, id) => g.players.find((p) => p.id === id);
const picksOf = (got) => { const m = {}; for (const [pid, a] of got) (m[a.v] ||= []).push(pid); return m; };
const MARKS = ['A', 'B', 'C', 'D'];
const REACT = ['ja', 'love', 'wow', 'zz'];
const LAUGH = 50; // lo que vale cada persona que se ríe
const low = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/** Una ocurrencia en el escenario: el resto reacciona desde el móvil. Devuelve a cuánta gente le ha hecho gracia. */
async function perform(g, view, authors, ms, { own = 'Es la tuya', hint = 'Tú, como si nada' } = {}) {
  const crowd = g.active.filter((p) => !authors.includes(p.id)), fans = new Set(), last = new Map();
  g.tv({ ...view, hush: true, of: crowd.length });
  g.pads((p) => (authors.includes(p.id) ? { type: 'wait', title: own, sub: hint } : { type: 'react' }));
  await g.wait(ms, {
    input: (p, v) => {
      const now = Date.now(); if (!crowd.includes(p) || !REACT.includes(v) || now - (last.get(p.id) || 0) < 160) return;
      last.set(p.id, now); if (v === 'ja' || v === 'love') fans.add(p.id);
      g.tvRt({ k: 'react', id: p.id, e: v, n: fans.size });
    },
  });
  g.tvRt({ k: 'laughs', n: fans.size, of: crowd.length }); await g.wait(1500);
  return fans.size;
}
const read = (s) => 3000 + Math.min(70, s.length) * 38; // leerla y reírse
/** Premio a quien más carcajadas ha provocado. */
function clown(g, fun) { const [id, n] = [...fun].sort((a, b) => b[1] - a[1])[0] || []; if (n > 2) g.medal(by(g, id), 'Alma de la fiesta', `${n} carcajadas provocadas`, 'quip'); }

/** Mete la carta en el hueco como se dice en español: «de» y «el» se juntan en «del», y «a» y «el» en «al». */
export function fit(text, card) { return /^el /.test(card) && /(^|\s)(de|a) ___/i.test(text) ? [text.replace(/(^|\s)(de|a) ___/i, (_, s, w) => `${s}${w.toLowerCase() === 'a' ? 'al' : 'del'} ___`), card.slice(3)] : [text, card]; }

/** Pasa las ocurrencias de una en una y luego se vota. Las cartas llevan { id, by, label, laughs }. */
async function contest(g, cards, { text, view, fun, kicker }) {
  for (const [k, c] of cards.entries()) {
    c.laughs = await perform(g, { ...view(c), step: [k + 1, cards.length] }, [c.by], read(c.label)); fun.set(c.by, (fun.get(c.by) || 0) + c.laughs);
  }
  const pub = cards.map(({ id, label }) => ({ id, label }));
  const votes = await g.ask({
    ms: 30000, tv: { type: 'quiz', kicker: 'Vota tu favorita', text, options: pub, mute: true },
    pad: (p) => ({ type: 'choice', title: 'Vota tu favorita', options: pub.filter((_, k) => cards[k].by !== p.id) }),
    check: (p, v) => cards.some((c) => c.id === v && c.by !== p.id) && { v }, sent: '¡Votado!',
  });
  const picks = picksOf(votes), n = (c) => (picks[c.id] || []).length, top = Math.max(0, ...cards.map(n)), best = top ? cards.filter((c) => n(c) === top) : [];
  for (const c of cards) g.award(by(g, c.by), n(c) * 400 + (best.includes(c) ? 500 : 0) + c.laughs * LAUGH);
  await g.show({
    type: 'quiz', kicker, text: best.length === 1 ? fit(text, best[0].label).reduce((t, c) => t.replace('___', () => c)) : text, options: pub,
    reveal: { correct: best.map((c) => c.id), picks, authors: Object.fromEntries(cards.map((c) => [c.id, [c.by]])) },
  }, 6500, (p) => { const c = cards.find((x) => x.by === p.id); return { type: 'wait', title: best.includes(c) ? '¡La mejor!' : 'Resultados', sub: c ? `${n(c)} ${n(c) === 1 ? 'voto' : 'votos'} y ${c.laughs} ${c.laughs === 1 ? 'risa' : 'risas'}` : 'Mira la tele', ok: best.includes(c) }; });
}
const deck = (got) => shuffle([...got]).map(([pid, a], k) => ({ id: 'c' + k, by: pid, label: a.v }));
const dry = (g) => g.show({ type: 'big', title: 'Nos hemos quedado sin ideas', sub: 'Vamos con otra' }, 2500);

export const quip = {
  id: 'quip', name: 'Frase loca', min: 3, tag: 'Risas',
  pitch: 'Completa la frase con la mayor tontería. Se vota la mejor.',
  how: ['Todos contestáis a la misma frase.', 'Salen de una en una y sin nombre. Reacciona con el móvil: las risas puntúan.', 'Al final se vota la mejor. La tuya no vale.'],
  async run(g) {
    const ps = g.deal('quip', QUIP, g.len(2, 3, 5)), fun = new Map();
    for (const [i, prompt] of ps.entries()) {
      g.round = [i + 1, ps.length];
      const got = await g.ask({
        ms: 75000, tv: { type: 'quiz', kicker: 'Escribe la mayor tontería', text: prompt },
        pad: { type: 'text', title: prompt, max: 80, area: true, button: 'Enviar' }, check: clean(80),
      });
      if (got.size < 2) { await dry(g); continue; }
      await contest(g, deck(got), { text: prompt, fun, kicker: 'Y la mejor es…', view: (c) => ({ type: 'punch', text: prompt, card: c.label }) });
      await g.board();
    }
    clown(g, fun);
  },
};

export const cards = {
  id: 'cards', name: 'Carta ganadora', min: 3, tag: 'Risas', kids: true,
  pitch: 'Una frase con un hueco y seis cartas absurdas. Suelta la más bestia.',
  how: ['Tienes seis cartas en el móvil. No hay que escribir nada.', 'Elige la que mejor quede en el hueco. O la peor.', 'Las risas puntúan, y al final se vota la mejor.'],
  async run(g) {
    const ps = g.deal('blanks', BLANKS, g.len(3, 4, 6)), hands = new Map(), fun = new Map(); let pile = shuffle(CARDS);
    for (const [i, prompt] of ps.entries()) {
      g.round = [i + 1, ps.length];
      for (const p of g.active) { const h = hands.get(p.id) || []; while (h.length < 6) { if (!pile.length) { const held = new Set([...hands.values()].flat().concat(h)); pile = shuffle(CARDS.filter((c) => !held.has(c))); } h.push(pile.pop()); } hands.set(p.id, h); }
      const got = await g.ask({
        ms: 40000, tv: { type: 'quiz', kicker: 'Elegid carta en el móvil', text: prompt },
        pad: (p) => ({ type: 'choice', title: prompt, cards: true, options: hands.get(p.id).map((label, k) => ({ id: 'h' + k, label })) }),
        check: (p, v) => { const c = hands.get(p.id)?.[Number(String(v).slice(1))]; return c && { v: c }; }, sent: 'Carta en la mesa',
      });
      for (const [id, a] of got) hands.set(id, hands.get(id).filter((c) => c !== a.v));
      if (got.size < 2) { await dry(g); continue; }
      await contest(g, deck(got), { text: prompt, fun, kicker: 'Carta ganadora', view: (c) => { const [text, fill] = fit(prompt, c.label); return { type: 'punch', text, fill }; } });
      await g.board();
    }
    clown(g, fun);
  },
};

export const comic = {
  id: 'comic', name: 'Bocadillos', min: 3, tag: 'Risas',
  pitch: 'Dos de vosotros salís en una viñeta. ¿Qué contesta el segundo?',
  how: ['La tele monta una escena con dos personas de la sala.', 'Una ya ha hablado. Todos escribís lo que contesta la otra.', 'La viñeta se representa con cada respuesta. Las risas puntúan.'],
  async run(g) {
    const list = g.deal('comics', COMICS, g.len(2, 3, 5)), fun = new Map(); let cast = [];
    for (const [i, sc] of list.entries()) {
      g.round = [i + 1, list.length];
      cast = cast.filter((p) => !p.gone); if (cast.length < 2) cast = cast.concat(shuffle(g.active.filter((p) => !cast.includes(p)))); if (cast.length < 2) return;
      const [a, b] = cast.splice(0, 2), [at, line, art] = sc, base = { type: 'comic', at, line, art, a: a.id, b: b.id };
      const got = await g.ask({
        ms: 75000, tv: { ...base, read: scene(sc) },
        pad: { type: 'text', title: `¿Qué contesta ${b.name}?`, sub: `${at}. ${a.name}: «${line}»`, max: 70, area: true, button: 'Enviar' }, check: clean(70),
      });
      if (got.size < 2) { await dry(g); continue; }
      await contest(g, deck(got), { text: `${a.name}: «${line}»`, fun, kicker: `La mejor respuesta de ${b.name}`, view: (c) => ({ ...base, card: c.label }) });
      await g.board();
    }
    clown(g, fun);
  },
};

export const clash = {
  id: 'clash', name: 'Duelo de frases', min: 3, tag: 'Risas',
  pitch: 'Dos ingenios, una misma frase y el público decide quién gana.',
  how: ['A cada pareja le toca la misma frase, en secreto.', 'Las dos respuestas se enfrentan en la tele.', 'El resto vota. Si te los llevas a todos, hay paliza.'],
  async run(g) {
    const n = g.len(1, 2, 3);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const ps = shuffle(g.active), games = []; if (ps.length < 3) return;
      // Con poca gente, cada cual pelea dos veces; con mucha, una, y si sobra alguien hay un duelo a tres.
      if (ps.length < 6) ps.forEach((p, i) => games.push([p, ps[(i + 1) % ps.length]])); else { for (let i = 0; i + 1 < ps.length; i += 2) games.push([ps[i], ps[i + 1]]); if (ps.length % 2) games.at(-1).push(ps.at(-1)); }
      const texts = g.deal('clash', CLASH, games.length), said = games.map(() => new Map()), turns = ps.length < 6 ? 2 : 1;
      for (let k = 0; k < turns; k++) {
        const mine = (p) => (turns === 1 ? games.findIndex((m) => m.includes(p)) : (ps.indexOf(p) - k + ps.length) % ps.length);
        const got = await g.ask({
          ms: 60000, who: ps.filter((p) => !p.gone), tv: { type: 'big', art: 'clash', title: k ? 'Y ahora, el segundo duelo' : 'Afilad la lengua', sub: 'Cada cual tiene su frase en el móvil. Alguien más está contestando a la misma.' },
          pad: (p) => ({ type: 'text', title: texts[mine(p)], max: 60, area: true, button: 'Enviar' }), check: clean(60), sent: 'Bala en la recámara',
        });
        for (const [id, a] of got) said[mine(by(g, id))].set(id, a.v);
      }
      for (const [m, crew] of games.entries()) {
        const cards = crew.map((p, k) => ({ id: 'c' + k, by: p.id, label: said[m].get(p.id) || null })), pub = cards.map(({ id, label }) => ({ id, label: label || '(silencio incómodo)' }));
        if (cards.filter((c) => c.label).length < 1) continue;
        const base = { type: 'faceoff', text: texts[m], options: pub, step: [m + 1, games.length] };
        g.pads((p) => ({ type: 'wait', title: crew.includes(p) ? '¡Te toca!' : 'Mira la tele', sub: crew.includes(p) ? 'Que no se te note' : 'Ahora votas' }));
        await g.show({ ...base, read: texts[m] }, 4200);
        const votes = await g.ask({
          ms: 20000, who: g.active.filter((p) => !crew.includes(p)), tv: { ...base, vote: true }, others: { type: 'wait', title: 'Te están votando', sub: 'Pon cara de inocente' },
          pad: { type: 'choice', title: texts[m], options: pub.filter((_, k) => cards[k].label) }, check: (p, v) => cards.some((c) => c.id === v && c.label) && { v }, sent: '¡Votado!',
        });
        const picks = picksOf(votes), of = (c) => (picks[c.id] || []).length, top = Math.max(...cards.map(of)), win = top ? cards.filter((c) => of(c) === top) : [], sweep = win.length === 1 && top === votes.size && votes.size > 1;
        for (const c of cards) if (votes.size) g.award(by(g, c.by), of(c) / votes.size * 1000 + (win.includes(c) && win.length === 1 ? 250 : 0) + (sweep && win.includes(c) ? 500 : 0));
        await g.show({ ...base, reveal: { correct: win.map((c) => c.id), picks, authors: Object.fromEntries(cards.map((c) => [c.id, [c.by]])) }, sweep }, 5200, (p) => { const c = cards.find((x) => x.by === p.id); return c ? { type: 'wait', title: win.includes(c) ? (win.length > 1 ? 'Empate' : sweep ? '¡Paliza!' : '¡Duelo ganado!') : 'Otra vez será', sub: `${of(c)} ${of(c) === 1 ? 'voto' : 'votos'}`, ok: win.includes(c), bad: !win.includes(c) } : { type: 'wait', title: 'Resultado', sub: 'Mira la tele' }; });
      }
      await g.board();
    }
  },
};

export const saga = {
  id: 'saga', name: 'El culebrón', min: 3, tag: 'Risas',
  pitch: 'Cada cual escribe un trozo sin ver el resto. Salen historias sin pies ni cabeza.',
  how: ['Seis preguntas cortas: quién, con quién, dónde…', 'El juego mezcla los trozos de todos en historias distintas.', 'Alguien las lee en voz alta, y se vota la mejor.'],
  async run(g) {
    const n = g.len(1, 1, 2), fun = new Map();
    for (let r = 0; r < n; r++) {
      const ps = shuffle(g.active), parts = []; if (ps.length < 2) return;
      for (const [k, s] of SAGA.entries()) {
        g.round = [k + 1, SAGA.length];
        const got = await g.ask({ ms: 35000, tv: { type: 'big', art: 'saga', title: s.ask, sub: s.hint }, pad: { type: 'text', title: s.ask, sub: s.hint, max: s.max, button: k < SAGA.length - 1 ? 'Siguiente' : 'Terminar' }, check: clean(s.max), sent: 'Trozo guardado' });
        parts.push(got);
      }
      g.round = null; const total = Math.min(ps.length, g.len(3, 5, 5)), readers = shuffle(ps), tales = [];
      for (let j = 0; j < total; j++) {
        // El trozo k de la historia j lo ha escrito otra persona: nadie sabe cómo acaba la suya.
        const crew = [], lines = SAGA.map((s, k) => { const w = ps[(j + k) % ps.length], a = parts[k].get(w.id); if (a && !crew.includes(w.id)) crew.push(w.id); const t = (a?.v || sample(PATCH[k])).replace(/[.\s]+$/, ''); return { pre: s.join, text: k === 4 ? `«${t.replace(/[«»"]/g, '')}»` : k > 1 ? low(t) : t, by: a ? w.id : null }; });
        const reader = readers.find((p) => !p.gone && p.connected && !tales.some((t) => t.reader === p.id)) || readers[j % readers.length], voice = sample(VOICES);
        const view = { type: 'saga', step: [j + 1, total], reader: reader.id, voice, lines };
        const laughs = await performTale(g, view, reader); tales.push({ id: 'c' + j, crew, laughs, reader: reader.id, label: `${lines[0].text}, con ${lines[1].text}` });
      }
      const pub = tales.map(({ id, label }) => ({ id, label }));
      const votes = await g.ask({ ms: 25000, tv: { type: 'quiz', kicker: 'Vota la mejor historia', text: '¿Cuál merece una serie?', options: pub, mute: true }, pad: { type: 'choice', title: '¿Cuál merece una serie?', options: pub }, check: (p, v) => tales.some((t) => t.id === v) && { v }, sent: '¡Votado!' });
      const picks = picksOf(votes), of = (t) => (picks[t.id] || []).length, top = Math.max(0, ...tales.map(of)), best = top ? tales.filter((t) => of(t) === top) : [];
      for (const t of tales) { for (const id of t.crew) g.award(by(g, id), of(t) * 100 + (best.includes(t) ? 300 : 0) + t.laughs * 20); g.award(by(g, t.reader), t.laughs * LAUGH); fun.set(t.reader, (fun.get(t.reader) || 0) + t.laughs); }
      await g.show({ type: 'quiz', kicker: 'La historia del año', text: '¿Cuál merece una serie?', options: pub, reveal: { correct: best.map((t) => t.id), picks, authors: Object.fromEntries(tales.map((t) => [t.id, t.crew])) } }, 6500, { type: 'wait', title: 'Resultados', sub: 'Mira la tele' });
      await g.board();
    }
    clown(g, fun);
  },
};
/** La historia sale línea a línea; quien lee pasa a la siguiente cuando quiere. */
async function performTale(g, view, reader) {
  const crowd = g.active.filter((p) => p !== reader), fans = new Set(), last = new Map();
  g.pads((p) => (p === reader ? { type: 'ready', title: 'Lee tú', sub: `En voz alta y ${view.voice}`, button: 'Listo' } : { type: 'wait', title: `Lee ${reader.name}`, sub: view.voice }), g.active);
  g.tv({ ...view, upto: 0, hush: true }); await g.wait(9000, { input: (p) => { if (p === reader) g.skip(); } });
  g.tv({ ...view, upto: 1, hush: true, of: crowd.length }); let k = 1;
  const pad = () => g.pad(reader, { type: 'ready', title: k < view.lines.length ? 'Sigue leyendo' : 'Fin', sub: view.lines[k - 1].pre + view.lines[k - 1].text, button: k < view.lines.length ? 'Siguiente' : 'Se acabó' });
  g.pads({ type: 'react' }, crowd);
  for (; k <= view.lines.length; k++) {
    if (k > 1) g.tvRt({ k: 'line', n: k }); pad();
    await g.wait(k === view.lines.length ? 9000 : 11000, { input: (p, v) => {
      const now = Date.now(); if (now - (last.get(p.id) || 0) < 160) return; last.set(p.id, now);
      if (p === reader) return g.skip(); if (!REACT.includes(v)) return;
      if (v === 'ja' || v === 'love') fans.add(p.id); g.tvRt({ k: 'react', id: p.id, e: v, n: fans.size });
    } });
  }
  g.tvRt({ k: 'laughs', n: fans.size, of: crowd.length }); await g.wait(1500);
  return fans.size;
}

export const tone = {
  id: 'tone', name: 'Con sentimiento', min: 3, tag: 'Risas', kids: true,
  pitch: 'Di una frase tonta como un pirata, con hipo o en plan telenovela. ¿Lo pillarán?',
  how: ['Te toca una frase corriente y una manera de decirla. Solo la ves tú.', 'Dila en voz alta. Repetirla y exagerar está permitido.', 'El resto adivina cómo la decías. Puntuáis los dos.'],
  async run(g) {
    const n = Math.max(g.active.length, g.len(4, 7, 10)), order = shuffle(g.active), says = g.deal('say', SAY, n), moods = g.deal('moods', MOODS, n), fun = new Map();
    for (let r = 0; r < n; r++) {
      const live = order.filter((p) => p.connected && !p.gone); if (live.length < 2) return;
      g.round = [r + 1, n]; const star = live[r % live.length], say = says[r % says.length], options = moods[r % moods.length].map((label, i) => ({ id: MARKS[i], mark: i, label })), truth = sample(options), text = `«${say}»`;
      await g.ask({ ms: 15000, who: [star], tv: { type: 'turn', id: star.id, score: null, sub: 'Está leyendo su papel. Silencio en la sala.' }, others: { type: 'wait', title: `Turno de ${star.name}`, sub: 'Escucha bien cómo lo dice' }, pad: { type: 'ready', title: truth.label, sub: `Vas a decir: ${text}`, button: 'Lo tengo' }, check: () => ({ v: 1 }) });
      const votes = await g.ask({
        ms: 40000, who: g.active.filter((p) => p !== star), tv: { type: 'quiz', star: star.id, mute: true, kicker: `¿Cómo lo dice ${star.name}?`, text, options }, others: { type: 'wait', title: truth.label, sub: `Di en voz alta: ${text}`, art: 'tone' },
        pad: { type: 'choice', title: `¿Cómo lo dice ${star.name}?`, options }, check: (p, v) => options.some((o) => o.id === v) && { v },
      });
      const picks = picksOf(votes), right = picks[truth.id] || []; g.race(votes, (id) => right.includes(id), { base: 300, top: 300 }); g.award(star, right.length * 250); fun.set(star.id, (fun.get(star.id) || 0) + right.length);
      await g.show({ type: 'quiz', star: star.id, kicker: 'Lo decía…', text, options, reveal: { correct: [truth.id], picks } }, 4500, (p) => (p === star ? { type: 'wait', title: right.length ? `Te han pillado ${right.length}` : 'Nadie lo ha pillado', sub: `+${right.length * 250}`, ok: right.length > 0, bad: !right.length } : { type: 'wait', title: right.includes(p.id) ? '¡Buen oído!' : 'No era eso', sub: truth.label, ok: right.includes(p.id), bad: !right.includes(p.id) }));
      if (r % 4 === 3 && r < n - 1) await g.board();
    }
    const [id, v] = [...fun].sort((a, b) => b[1] - a[1])[0] || []; if (v > 1) g.medal(by(g, id), 'Mejor interpretación', `${v} personas le han pillado el tono`, 'tone');
  },
};

export const likely = {
  id: 'likely', name: '¿A quién le pega?', min: 3, tag: 'Risas',
  pitch: '¿Quién de la familia haría eso? Señala sin piedad.',
  how: ['La tele plantea una situación.', 'Vota a quien más le pegue. Puedes votarte.', 'Hay veredicto con sello. Puntúas si coincides con la mayoría.'],
  async run(g) {
    const ps = g.deal('likely', LIKELY, g.len(5, 7, 10)), guilty = new Map();
    for (const [i, what] of ps.entries()) {
      g.round = [i + 1, ps.length]; const q = asked(what), opts = g.active.map((p) => ({ id: p.id, label: p.name, avatar: p.avatar, wear: p.wear || undefined, skin: p.skin || undefined, color: p.color })); if (opts.length < 2) return;
      const votes = await g.ask({
        ms: 25000, tv: { type: 'quiz', kicker: 'Vota en el móvil', text: q, options: opts },
        pad: { type: 'choice', title: q, options: opts }, check: (p, v) => opts.some((o) => o.id === v) && { v }, sent: '¡Votado!',
      });
      const picks = picksOf(votes), top = Math.max(0, ...Object.values(picks).map((x) => x.length)), best = Object.keys(picks).filter((k) => picks[k].length === top);
      if (!best.length) { await g.show({ type: 'big', title: 'Nadie se moja', sub: 'Qué familia más prudente' }, 2500); continue; }
      for (const k of best) { guilty.set(k, (guilty.get(k) || 0) + 1); for (const pid of picks[k]) g.award(by(g, pid), 500); }
      const all = best.length === 1 && top === votes.size && top > 2, self = best.length === 1 && picks[best[0]].includes(best[0]);
      await g.show({ type: 'verdict', text: q, ids: best, picks, over: true, stamp: best.length > 1 ? 'Empate técnico' : all ? 'Por unanimidad' : self ? 'Y lo reconoce' : sample(['Culpable', 'Caso cerrado', 'Le pega todo', 'Sin ninguna duda']) }, 6000, (p) => { const hit = best.includes(votes.get(p.id)?.v); return { type: 'wait', title: best.includes(p.id) ? '¡Te ha tocado!' : hit ? '+500' : 'Resultado', sub: hit ? 'Coincides con la mayoría' : 'Mira la tele', ok: hit }; });
      if ((i + 1) % 4 === 0 && i + 1 < ps.length) await g.board();
    }
    const [id, v] = [...guilty].sort((a, b) => b[1] - a[1])[0] || []; if (v > 1) g.medal(by(g, id), 'Siempre en boca de todos', `${v} veces le ha tocado`, 'likely');
  },
};

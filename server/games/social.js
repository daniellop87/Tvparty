import BLUFF from '../content/bluff.js';
import { QUIP, LIKELY } from '../content/prompts.js';
import { likely as asked } from '../content/spoken.js';
import { IMPOSTOR } from '../content/words.js';
import { shuffle, sample, norm } from '../stage.js';

const text = (max) => (p, v) => {
  const s = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  return s ? { v: s } : { error: 'Escribe algo.' };
};
const picksOf = (got) => { const m = {}; for (const [pid, a] of got) (m[a.v] ||= []).push(pid); return m; };
const playerOpts = (list) => list.map((p) => ({ id: p.id, label: p.name, avatar: p.avatar, color: p.color }));

export const bluff = {
  id: 'bluff', name: 'Trola', min: 2, tag: 'Adivinar',
  pitch: 'Inventa una mentira creíble y descubre la verdad.',
  how: ['A un dato real le falta un trozo.', 'Escribe una mentira que parezca verdad.', 'Suma si aciertas la verdad y por cada persona que pique con la tuya.'],
  async run(g) {
    const facts = g.deal('bluff', BLUFF, g.len(3, 5, 7));
    for (const [i, [fact, truth, ...fill]] of facts.entries()) {
      g.round = [i + 1, facts.length];
      const same = (a, b) => { a = norm(a); b = norm(b); return a === b || a.replace(/^(el|la|los|las|un|una|unos|unas) /, '') === b.replace(/^(el|la|los|las|un|una|unos|unas) /, ''); };
      const lies = await g.ask({
        ms: 60000, tv: { type: 'quiz', kicker: 'Inventa la mentira', text: fact },
        pad: { type: 'text', title: fact, sub: 'Rellena el hueco con una mentira creíble', max: 45, button: 'Colar la trola' },
        check: (p, v) => { const r = text(45)(p, v); return r.v && same(r.v, truth) ? { error: '¡Esa es la verdad! Escribe otra cosa.' } : r; },
      });
      const opts = [{ label: truth, by: [], ok: true }];
      for (const [pid, { v }] of lies) {
        const o = opts.find((x) => same(x.label, v));
        if (o) o.by.push(pid); else opts.push({ label: v, by: [pid] });
      }
      for (const f of shuffle(fill)) if (opts.length < 4 && !opts.some((o) => same(o.label, f))) opts.push({ label: f, by: [] });
      const all = shuffle(opts).map((o, k) => ({ ...o, id: 'o' + k, label: o.label.charAt(0).toLowerCase() + o.label.slice(1) }));
      const pub = all.map(({ id, label }) => ({ id, label }));
      const votes = await g.ask({
        ms: 35000, tv: { type: 'quiz', kicker: '¿Cuál es la verdad?', text: fact, options: pub },
        pad: (p) => ({ type: 'choice', title: '¿Cuál es la verdad?', options: pub.filter((_, k) => !all[k].by.includes(p.id)) }),
        check: (p, v) => all.some((o) => o.id === v && !o.by.includes(p.id)) && { v },
      });
      const picks = picksOf(votes);
      for (const o of all) for (const pid of picks[o.id] || []) {
        if (o.ok) g.award(g.players.find((p) => p.id === pid), 1000);
        else for (const a of o.by) g.award(g.players.find((p) => p.id === a), 500);
      }
      // Se destapan primero las mentiras que han colado y al final la verdad.
      const view = { type: 'quiz', kicker: 'A ver quién ha picado…', text: fact, options: pub, reveal: { correct: [], picks: {}, authors: {}, out: [] } };
      g.pads({ type: 'wait', title: 'A ver, a ver…', sub: 'Mira la tele' });
      await g.show(view, 1200);
      for (const o of all.filter((x) => !x.ok && picks[x.id])) {
        view.reveal.out.push(o.id); view.reveal.picks[o.id] = picks[o.id]; view.reveal.authors[o.id] = o.by.length ? o.by : ['tele'];
        await g.show(view, 2600);
      }
      const t = all.find((o) => o.ok);
      view.kicker = 'La verdad era…'; view.reveal.correct = [t.id]; view.reveal.picks[t.id] = picks[t.id] || [];
      for (const o of all) if (o.by.length) view.reveal.authors[o.id] = o.by;
      await g.show(view, 5000);
      await g.board();
    }
  },
};

export const quip = {
  id: 'quip', name: 'Frase loca', min: 3, tag: 'Adivinar',
  pitch: 'Completa la frase con la mayor tontería. Se vota la mejor.',
  how: ['Todos contestáis a la misma frase.', 'Las respuestas salen sin nombre en la tele.', 'Vota la que más gracia te haga (la tuya no vale).'],
  async run(g) {
    const ps = g.deal('quip', QUIP, g.len(3, 4, 6));
    for (const [i, prompt] of ps.entries()) {
      g.round = [i + 1, ps.length];
      const got = await g.ask({
        ms: 75000, tv: { type: 'quiz', kicker: 'Escribe la mejor respuesta', text: prompt },
        pad: { type: 'text', title: prompt, max: 80, area: true, button: 'Enviar' }, check: text(80),
      });
      if (got.size < 2) { await g.show({ type: 'big', title: 'Nos hemos quedado sin ideas', sub: 'Vamos con otra' }, 2500); continue; }
      const cards = shuffle([...got]).map(([pid, a], k) => ({ id: 'c' + k, by: pid, label: a.v }));
      const pub = cards.map(({ id, label }) => ({ id, label }));
      const votes = await g.ask({
        ms: 45000, tv: { type: 'quiz', kicker: 'Vota tu favorita', text: prompt, options: pub },
        pad: (p) => ({ type: 'choice', title: 'Vota tu favorita', options: pub.filter((_, k) => cards[k].by !== p.id) }),
        check: (p, v) => cards.some((c) => c.id === v && c.by !== p.id) && { v }, sent: '¡Votado!',
      });
      const picks = picksOf(votes);
      const top = Math.max(0, ...cards.map((c) => (picks[c.id] || []).length));
      const best = top ? cards.filter((c) => (picks[c.id] || []).length === top) : [];
      for (const c of cards) g.award(g.players.find((p) => p.id === c.by), (picks[c.id] || []).length * 400 + (best.includes(c) ? 500 : 0));
      await g.show({
        type: 'quiz', kicker: 'Y la mejor es…', text: prompt, options: pub,
        reveal: { correct: best.map((c) => c.id), picks, authors: Object.fromEntries(cards.map((c) => [c.id, [c.by]])) },
      }, 8000, { type: 'wait', title: 'Resultados', sub: 'Mira la tele' });
      await g.board();
    }
  },
};

export const likely = {
  id: 'likely', name: '¿A quién le pega?', min: 3, tag: 'Adivinar',
  pitch: '¿Quién de la familia haría eso? Señala sin piedad.',
  how: ['La tele plantea una situación.', 'Vota a quien más le pegue (puedes votarte).', 'Puntúas si coincides con la mayoría.'],
  async run(g) {
    const ps = g.deal('likely', LIKELY, g.len(5, 8, 12));
    for (const [i, what] of ps.entries()) {
      g.round = [i + 1, ps.length];
      const q = asked(what);
      const opts = playerOpts(g.active);
      const votes = await g.ask({
        ms: 25000, tv: { type: 'quiz', kicker: 'Vota en el móvil', text: q, options: opts },
        pad: { type: 'choice', title: q, options: opts }, check: (p, v) => opts.some((o) => o.id === v) && { v }, sent: '¡Votado!',
      });
      const picks = picksOf(votes);
      const top = Math.max(0, ...Object.values(picks).map((x) => x.length));
      const best = Object.keys(picks).filter((k) => picks[k].length === top);
      for (const k of best) for (const pid of picks[k]) g.award(g.players.find((p) => p.id === pid), 500);
      await g.show({ type: 'quiz', kicker: 'La familia ha hablado', text: q, options: opts, reveal: { correct: best, picks } }, 6000, (p) => ({
        type: 'wait', title: best.includes(p.id) ? '¡Te ha tocado!' : 'Resultado', sub: best.includes(votes.get(p.id)?.v) ? 'Coincides con la mayoría: +500' : 'Mira la tele', ok: best.includes(votes.get(p.id)?.v),
      }));
      if ((i + 1) % 4 === 0 && i + 1 < ps.length) await g.board();
    }
  },
};

export const impostor = {
  id: 'impostor', name: 'El impostor', min: 3, tag: 'Adivinar',
  pitch: 'Todos saben la palabra secreta… menos uno, que disimula.',
  how: ['Mira tu móvil en secreto: verás la palabra o que eres impostor.', 'Por turnos, decid en voz alta una pista de una palabra.', 'Votad quién disimula. Si le pilláis, aún puede adivinar la palabra.'],
  async run(g) {
    const n = g.len(2, 3, 5);
    for (let i = 0; i < n; i++) {
      if (g.active.length < 3) return;
      g.round = [i + 1, n];
      const cat = sample(Object.keys(IMPOSTOR));
      const [word] = g.deal('imp' + cat, IMPOSTOR[cat], 1);
      const order = shuffle(g.active);
      const bad = shuffle(order).slice(0, order.length >= 7 ? 2 : 1);
      const isBad = (p) => bad.includes(p);
      const secret = (p) => ({
        type: 'secret', category: cat, word: isBad(p) ? null : word, button: 'Visto',
        mates: isBad(p) && bad.length > 1 ? bad.filter((b) => b !== p).map((b) => b.name) : [],
      });
      await g.ask({
        ms: 25000, tv: { type: 'big', title: `Categoría: ${cat}`, sub: `Mirad el móvil sin que os vean. Hay ${bad.length === 1 ? 'un impostor' : 'dos impostores'}.` },
        pad: secret, check: () => ({ v: 1 }), sent: 'Guárdatelo',
      });
      await g.ask({
        ms: g.len(90000, 120000, 180000), tv: { type: 'order', title: 'Una pista cada uno, en voz alta', sub: `Categoría: ${cat}. Cuando acabéis, tocad «Votar».`, ids: order.map((p) => p.id) },
        pad: (p) => ({ ...secret(p), button: 'Listo para votar' }), check: () => ({ v: 1 }), sent: 'Listo para votar',
      });
      const opts = playerOpts(g.active);
      const votes = await g.ask({
        ms: 40000, tv: { type: 'quiz', kicker: 'A votar', text: '¿Quién es el impostor?', options: opts },
        pad: (p) => ({ type: 'choice', title: '¿Quién es el impostor?', options: opts.filter((o) => o.id !== p.id) }),
        check: (p, v) => opts.some((o) => o.id === v && v !== p.id) && { v }, sent: '¡Votado!',
      });
      const picks = picksOf(votes);
      const tally = Object.entries(picks).sort((a, b) => b[1].length - a[1].length);
      const accused = tally.length && (tally.length === 1 || tally[0][1].length > tally[1][1].length) ? tally[0][0] : null;
      const caught = bad.find((p) => p.id === accused);
      for (const p of g.active) if (!isBad(p) && bad.some((b) => b.id === votes.get(p.id)?.v)) g.award(p, 500);
      for (const p of bad) if (p !== caught) g.award(p, 1000);
      g.pads({ type: 'wait', title: 'Redoble de tambores…', sub: 'Mira la tele' });
      await g.show({ type: 'quiz', kicker: caught ? '¡Pillado!' : accused ? '¡Era inocente!' : 'Empate: nadie sale', text: `${bad.length > 1 ? 'Impostores' : 'Impostor'}: ${bad.map((p) => p.name).join(' y ')}`, options: opts, reveal: { correct: bad.map((p) => p.id), picks } }, 6000);
      let guess = '';
      if (caught && !caught.gone) {
        const got = await g.ask({
          ms: 25000, who: [caught], tv: { type: 'big', title: 'Última oportunidad', sub: `${caught.name} intenta adivinar la palabra. Categoría: ${cat}` },
          pad: { type: 'text', title: '¿Cuál era la palabra?', sub: cat, max: 30, button: 'Adivinar' }, check: text(30),
        });
        guess = got.get(caught.id)?.v || '';
        if (guess && norm(guess) === norm(word)) g.award(caught, 700);
      }
      await g.show({ type: 'big', title: word, sub: guess ? (norm(guess) === norm(word) ? `¡${caught.name} la ha adivinado! +700` : `${caught.name} ha dicho «${guess}»`) : 'Esa era la palabra secreta' }, 4500);
      await g.board();
    }
  },
};

// ---------- manos largas ----------
export const HEIST = {
  steal: ['{a} vacía la hucha de {b}: +{n}', '{b} dormía. {a} no: +{n}', '{a} se lleva {n} de casa de {b} silbando', '{b} pregunta quién ha sido. {a} mira al techo: +{n}'],
  trap: ['{b} esperaba a {a} con la zapatilla: −{n}', '{a} tropieza con la alarma de {b}: −{n}', '{b} pilla a {a} con las manos en la masa: −{n}'],
  bored: ['{a} vigiló toda la noche para nada', 'Nadie quiso robar a {a}. Qué humillante'],
  asleep: ['{a} se ha quedado frito y no hace nada'],
};
export const thieves = {
  id: 'thieves', name: 'Manos largas', min: 3, tag: 'Adivinar', kids: true,
  pitch: 'Roba, vigila o trabaja. Todos eligen a la vez y nadie es de fiar.',
  how: ['Cada noche eliges en secreto: trabajar, vigilar tu casa o robar a alguien.', 'Trabajar da 100 seguros. Robar da hasta 250.', 'Si robas a quien vigila, le pagas la multa. La última noche vale doble.'],
  async run(g) {
    const n = g.len(4, 6, 9), stat = new Map(g.players.map((p) => [p.id, { loot: 0, caught: 0, robbed: 0 }]));
    for (const p of g.active) g.award(p, 500);
    for (let r = 0; r < n; r++) {
      if (g.active.length < 2) return;
      g.round = [r + 1, n]; const x = r === n - 1 ? 2 : 1, ps = g.active, money = () => Object.fromEntries(ps.map((p) => [p.id, g.scores.get(p.id)]));
      const got = await g.ask({
        ms: 25000, tv: { type: 'heist', ids: ps.map((p) => p.id), money: money(), title: x > 1 ? 'Última noche: todo vale doble' : `Noche ${r + 1}` },
        pad: (p) => ({ type: 'choice', title: `Tienes ${g.scores.get(p.id)}. ¿Qué haces esta noche?`, options: [{ id: 'work', label: 'Trabajar', sub: `+${100 * x} seguros`, art: 'work' }, { id: 'guard', label: 'Vigilar', sub: 'Multa a quien venga', art: 'eye' }, ...ps.filter((q) => q !== p).map((q) => ({ id: q.id, label: q.name, sub: `Robarle: tiene ${g.scores.get(q.id)}`, avatar: q.avatar, color: q.color }))] }),
        check: (p, v) => (v === 'work' || v === 'guard' || (v !== p.id && ps.some((q) => q.id === v))) && { v }, sent: 'Plan secreto en marcha',
      });
      const plays = [], add = (kind, a, b, amt) => plays.push({ kind, a: a.id, b: b?.id, n: amt, text: sample(HEIST[kind] || ['']).replace('{a}', a.name).replace('{b}', b?.name).replace('{n}', amt) });
      const had = money(), gain = new Map(ps.map((p) => [p, 0])), act = (p) => got.get(p.id)?.v;
      for (const b of ps) {
        const gang = ps.filter((p) => act(p) === b.id);
        if (act(b) === 'guard') { for (const a of gang) { const f = Math.min(150 * x, had[a.id]); gain.set(a, gain.get(a) - f); gain.set(b, gain.get(b) + f); stat.get(a.id).caught++; add('trap', a, b, f); } if (!gang.length) add('bored', b); } else if (gang.length) {
          const each = Math.floor(Math.min(250 * x, had[b.id]) / gang.length); stat.get(b.id).robbed += gang.length;
          for (const a of gang) { gain.set(a, gain.get(a) + each); gain.set(b, gain.get(b) - each); stat.get(a.id).loot += each; add('steal', a, b, each); }
        }
        if (act(b) === 'work') gain.set(b, gain.get(b) + 100 * x);
        if (!act(b) && b.connected) add('asleep', b);
      }
      for (const [p, v] of gain) g.award(p, v);
      const order = { trap: 0, steal: 1, asleep: 2, bored: 3 }; plays.sort((a, b) => order[a.kind] - order[b.kind]);
      const work = ps.filter((p) => act(p) === 'work').map((p) => p.id);
      await g.show({ type: 'heist', ids: ps.map((p) => p.id), money: money(), was: had, plays: plays.slice(0, 6), work, over: true, title: 'Al amanecer…' }, 3500 + Math.min(6, plays.length) * 1300, (p) => { const v = gain.get(p) || 0; return { type: 'wait', title: v > 0 ? `+${v}` : v < 0 ? `−${-v}` : 'Ni frío ni calor', sub: plays.filter((q) => q.a === p.id || q.b === p.id).slice(0, 2).map((q) => q.text).join('. ') || (act(p) === 'work' ? 'Un sueldo honrado' : 'Noche tranquila'), ok: v > 0, bad: v < 0 }; });
      g.gains.clear();
    }
    const top = (k) => g.active.map((p) => [p, stat.get(p.id)[k]]).sort((a, b) => b[1] - a[1])[0];
    let [p, v] = top('loot'); if (v) g.medal(p, 'Manos de seda', `${v} puntos robados`, 'thieves');
    [p, v] = top('caught'); if (v > 1) g.medal(p, 'Carne de presidio', `Pillado ${v} veces`, 'eye'); [p, v] = top('robbed'); if (v > 1) g.medal(p, 'Puertas abiertas', `Le han robado ${v} veces`, 'pie');
  },
};

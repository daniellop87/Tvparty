import { CATS, CATS_KIDS, LETTERS, ORDER, PICTOS, SECRETS, KNOW } from '../content/party.js';
import { shuffle, norm, int, rnd, rankBy } from '../stage.js';
import { openTeams, closeTeams, crewName } from './crew.js';

const pub = (p) => ({ id: p.id, label: p.name, avatar: p.avatar, wear: p.wear || undefined, skin: p.skin || undefined, color: p.color });
const MARKS = ['A', 'B', 'C', 'D'];
const picksOf = (got) => { const m = {}; for (const [id, a] of got) (m[a.v] ||= []).push(id); return m; };
const by = (g, id) => g.players.find((p) => p.id === id);

// ---------- tutti frutti ----------
/** ¿Empieza por la letra pedida? Se permite el artículo delante. */
export const fits = (word, letter) => { const w = norm(word).replace(/^(el|la|los|las|un|una) (?=\S)/, ''); return w.length > 1 && w[0] === letter.toLowerCase(); };
export const tutti = {
  id: 'tutti', name: 'Tutti frutti', min: 2, tag: 'Palabras', kids: true,
  pitch: 'Una letra, cuatro categorías y alguien que grita ¡stop!',
  how: ['Escribe una cosa de cada categoría que empiece por la letra.', 'Quien acaba pulsa stop y a los demás les quedan cinco segundos.', 'Repetir vale la mitad. Y entre todos echáis abajo las trampas.'],
  async run(g) {
    const n = g.len(1, 2, 3), letters = g.deal('tutti', [...LETTERS], n);
    for (const [r, letter] of letters.entries()) {
      g.round = [r + 1, n];
      const cats = g.deal('cats', g.kids ? CATS_KIDS : CATS, 4), sheet = new Map(g.active.map((p) => [p.id, ['', '', '', '']])); let stopper = null, left = Infinity;
      const count = (id) => sheet.get(id).filter((w) => fits(w, letter)).length;
      const view = { type: 'tutti', letter, cats, prog: Object.fromEntries(g.active.map((p) => [p.id, 0])) }, ms = g.kids ? 110000 : 80000;
      g.tv(view, ms); g.pads(() => ({ type: 'tutti', letter, cats }));
      await g.live({
        ms, hz: 5,
        tick: (dt) => (left -= dt) <= 0,
        input: (p, v) => {
          const mine = sheet.get(p.id); if (!mine || !Array.isArray(v?.a)) return;
          for (let i = 0; i < 4; i++) mine[i] = String(v.a[i] ?? '').replace(/\s+/g, ' ').trim().slice(0, 28);
          if (p.view?.type === 'tutti') p.view.a = mine; // si se corta la conexión, lo escrito vuelve
          const k = count(p.id); if (view.prog[p.id] !== k) { view.prog[p.id] = k; g.tvRt({ k: 'prog', id: p.id, n: k }); }
          if (!v.stop || stopper) return;
          if (k < 4) return g.toast(p, `Las cuatro tienen que empezar por ${letter}`);
          stopper = p; left = 5; view.stop = p.id; g.tvRt({ k: 'stop', id: p.id }); for (const q of g.active) g.padRt(q, { k: 'stop', by: p.name, me: q === p });
        },
      });
      if (stopper) g.award(stopper, 200);
      for (let c = 0; c < 4; c++) {
        const rows = [];
        for (const [id, a] of sheet) { if (!a[c] || !fits(a[c], letter)) continue; const x = rows.find((q) => norm(q.w) === norm(a[c])); if (x) x.ids.push(id); else rows.push({ id: 'w' + rows.length, w: a[c], ids: [id] }); }
        if (!rows.length) { await g.show({ type: 'tuttir', letter, cat: cats[c], rows, over: true }, 2200, { type: 'wait', title: 'En blanco', sub: cats[c] }); continue; }
        const v = { type: 'tuttir', letter, cat: cats[c], rows }, opts = rows.map((x) => ({ id: x.id, label: x.w }));
        const got = g.active.length > 2 ? await g.ask({
          ms: 14000, tv: v, check: (p, x) => (x === 'ok' || rows.some((q) => q.id === x && !q.ids.includes(p.id))) && { v: x }, sent: 'Anotado',
          pad: (p) => ({ type: 'choice', title: `${cats[c]}: ¿alguna no cuela?`, options: [{ id: 'ok', label: 'Todo vale' }, ...opts.filter((o) => !rows.find((x) => x.id === o.id).ids.includes(p.id))] }),
        }) : new Map();
        const votes = picksOf(got);
        for (const x of rows) {
          // Cae con más de la mitad de los votos de quienes no la han escrito.
          x.no = (votes[x.id] || []).length; x.bad = x.no > (g.active.length - x.ids.length) / 2;
          x.pts = x.bad ? 0 : x.ids.length > 1 ? 150 : 300; for (const id of x.ids) g.award(by(g, id), x.pts);
        }
        await g.show({ ...v, need: undefined, done: undefined, over: true }, 3800, (p) => { const x = rows.find((q) => q.ids.includes(p.id)); return { type: 'wait', title: x ? (x.pts ? `+${x.pts}` : 'No ha colado') : 'En blanco', sub: x ? x.w : cats[c], ok: !!x?.pts, bad: !!x?.bad }; });
      }
      await g.board();
    }
  },
};

// ---------- ordena esto ----------
export const order = {
  id: 'order', name: 'Ponlo en orden', min: 1, tag: 'Saber', kids: true,
  pitch: '¿Qué fue antes? ¿Qué pesa más? Coloca las cuatro cosas en su sitio.',
  how: ['Salen cuatro cosas mezcladas.', 'Tócalas en el móvil en el orden correcto.', 'Cada pareja bien colocada suma, y clavarlo tiene premio.'],
  async run(g) {
    const sets = g.deal('order', ORDER.filter((x) => !g.kids || x.kids), g.len(4, 6, 9));
    for (const [r, s] of sets.entries()) {
      g.round = [r + 1, sets.length];
      const all = s.items.map(([label, val, shown], i) => ({ id: i, label, val, shown })), mixed = shuffle(all), items = mixed.map(({ id, label }) => ({ id: 'i' + id, label }));
      const good = (v) => { let n = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (v[i] < v[j]) n++; return n; };
      const got = await g.ask({
        ms: g.kids ? 45000 : 32000, tv: { type: 'order4', q: s.q, items }, pad: { type: 'order', title: s.q, items },
        check: (p, v) => { if (!Array.isArray(v) || v.length !== 4) return; const n = v.map((x) => items.findIndex((i) => i.id === x)); return new Set(n).size === 4 && !n.includes(-1) && { v: v.map((x) => +x.slice(1)) }; },
      });
      const res = [...got].map(([id, a]) => { const n = good(a.v), pts = n * 100; if (n < 6) g.award(by(g, id), pts); return { id, n, pts }; });
      const quick = g.race(got, (_, a) => good(a.v) === 6, { base: 700, top: 500 }); for (const x of res) x.pts = quick.get(x.id) ?? x.pts; res.sort((a, b) => b.pts - a.pts);
      await g.show({ type: 'order4', q: s.q, items: all.map((x) => ({ id: 'i' + x.id, label: x.label, shown: x.shown })), res, over: true }, 6500, (p) => { const x = res.find((q) => q.id === p.id); return { type: 'wait', title: !x ? 'Sin respuesta' : x.n === 6 ? '¡Clavado!' : `${x.n} de 6 parejas`, sub: x ? `+${x.pts}` : '', ok: x?.n === 6, bad: !x || x.n < 3 }; });
      if (r % 2 && r < sets.length - 1) await g.board();
    }
  },
};

// ---------- zoom ----------
export const zoom = {
  id: 'zoom', name: 'Muy de cerca', min: 1, tag: 'Saber', kids: true,
  pitch: 'La lupa se aleja poco a poco. ¿Qué estás viendo?',
  how: ['La tele enseña un trocito enorme de un dibujo.', 'La imagen se aleja muy despacio.', 'Cuanto antes aciertes en el móvil, más puntos. Solo hay un intento.'],
  async run(g) {
    const list = g.deal('zoom', PICTOS, g.len(5, 8, 12));
    for (const [r, [icon, name, spots]] of list.entries()) {
      g.round = [r + 1, list.length];
      const opts = shuffle([name, ...shuffle(PICTOS.filter((x) => x[1] !== name)).slice(0, 3).map((x) => x[1])]).map((label, i) => ({ id: MARKS[i], mark: i, label })), right = opts.find((o) => o.label === name).id;
      const at = 2 * int(0, spots.length / 2 - 1), v = { type: 'zoom', icon, x: spots[at], y: spots[at + 1], options: opts };
      const got = await g.ask({ ms: g.kids ? 22000 : 16000, tv: v, pad: { type: 'choice', title: '¿Qué es?', options: opts }, check: (p, x) => opts.some((o) => o.id === x) && { v: x } });
      g.race(got, (id, a) => a.v === right);
      await g.show({ ...v, need: undefined, done: undefined, name, reveal: { correct: [right], picks: picksOf(got) } }, 3800, (p) => { const a = got.get(p.id); return { type: 'wait', title: a?.v === right ? `+${g.gains.get(p.id) || 0}` : a ? 'No era eso' : 'Sin respuesta', sub: name, ok: a?.v === right, bad: a?.v !== right }; });
      g.gains.clear(); if (r % 3 === 2 && r < list.length - 1) await g.board();
    }
  },
};

// ---------- penaltis ----------
/** Zonas: 0-2 arriba, 3-5 abajo, de izquierda a derecha vistas desde el punto de penalti. */
export function shoot(kick, save, luck, luck2) {
  if (kick == null) return { goal: false, miss: 'nada' };
  if (kick < 3 && luck < 0.12) return { goal: false, miss: 'fuera' };
  if (save == null) return { goal: true };
  if (kick === save) return { goal: false };
  return { goal: !(kick % 3 === save % 3 && luck2 < 0.5) };
}
export const penalty = {
  id: 'penalty', name: 'Penaltis', min: 2, tag: 'Equipos', kids: true,
  pitch: 'Tanda de penaltis: uno tira, otro se lanza y el resto sufre.',
  how: ['Quien tira elige un hueco de la portería en su móvil.', 'Quien para elige dónde lanzarse, a la vez y en secreto.', 'Por arriba es más difícil de parar, pero se puede ir fuera.'],
  async run(g) {
    const T = await openTeams(g, 'Calentad las piernas'), { team, crew } = T, score = [0, 0], per = g.len(3, 5, 7), turn = [0, 0], glove = [0, 0], marks = [[], []];
    const next = (t, c) => { const l = crew[t].filter((p) => p.connected); return l.length ? l[c[t]++ % l.length] : null; };
    for (let i = 0; i < per * 2 || (score[0] === score[1] && i < per * 2 + 6); i++) {
      const t = i % 2, kicker = next(t, turn), keeper = next(1 - t, glove); g.round = [Math.min(per, (i >> 1) + 1), per];
      if (!kicker || !keeper) { await g.wait(200); if (!g.online.length) return; continue; }
      // Acaba antes si ya no hay quien lo alcance.
      const v = { type: 'penalty', team: t, kicker: kicker.id, keeper: keeper.id, score: [...score], marks: marks.map((m) => [...m]), sudden: i >= per * 2 };
      const got = await g.ask({
        ms: 9000, who: [kicker, keeper], tv: v, check: (p, x) => Number.isInteger(x) && x >= 0 && x < 6 && { v: x }, sent: 'Decidido',
        pad: (p) => ({ type: 'goal', role: p === kicker ? 'kick' : 'save', team: team.get(p.id) }), others: { type: 'wait', title: `Tira ${kicker.name}`, sub: `Para ${keeper.name}` },
      });
      const k = got.get(kicker.id)?.v ?? null, s = got.get(keeper.id)?.v ?? null, res = shoot(k, s, Math.random(), Math.random());
      if (res.goal) { score[t]++; g.award(kicker, 500); for (const p of crew[t]) g.award(p, 100); } else if (!res.miss) { g.award(keeper, 500); for (const p of crew[1 - t]) g.award(p, 100); }
      marks[t].push(res.goal ? 1 : 0);
      await g.show({ ...v, need: undefined, done: undefined, score: [...score], marks: marks.map((m) => [...m]), over: { k, s, ...res } }, 4300, (p) => ({ type: 'wait', team: team.get(p.id), title: res.goal ? '¡Gol!' : res.miss === 'fuera' ? '¡A las nubes!' : res.miss ? 'No ha tirado' : '¡Parada!', sub: `${crewName(g, 0)} ${score[0]}, ${crewName(g, 1)} ${score[1]}`, ok: (team.get(p.id) === t) === res.goal, bad: (team.get(p.id) === t) !== res.goal }));
      const rest = [per - marks[0].length, per - marks[1].length]; if (i < per * 2 && (score[0] > score[1] + rest[1] || score[1] > score[0] + rest[0])) break;
    }
    await closeTeams(g, T, score);
  },
};

// ---------- quién lo ha dicho ----------
export const whosaid = {
  id: 'whosaid', name: '¿Quién lo ha dicho?', min: 3, tag: 'Risas',
  pitch: 'Confesiones anónimas. Descubre de quién es cada una.',
  how: ['Todos contestáis a la misma pregunta, con la verdad.', 'Las respuestas salen una a una, sin nombre.', 'Suma por acertar de quién es, y por despistar a los demás.'],
  async run(g) {
    const qs = g.deal('secrets', SECRETS, g.len(1, 2, 3));
    for (const [r, q] of qs.entries()) {
      g.round = [r + 1, qs.length];
      const got = await g.ask({ ms: 60000, tv: { type: 'quiz', kicker: 'Contesta con la verdad', text: q }, pad: { type: 'text', title: q, sub: 'Nadie verá tu nombre. De momento.', max: 60, button: 'Confesar' }, check: (p, v) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 60); return s ? { v: s } : { error: 'Escribe algo.' }; } });
      if (got.size < 2) { await g.show({ type: 'big', title: 'Nadie suelta prenda', sub: 'Vamos con otra' }, 2500); continue; }
      for (const [id, a] of shuffle([...got]).slice(0, 6)) {
        const author = by(g, id), text = `«${a.v}»`, opts = g.active.filter((p) => got.has(p.id)).map(pub);
        const votes = await g.ask({
          ms: 20000, who: g.active.filter((p) => p !== author), tv: { type: 'quiz', kicker: '¿De quién es?', text, options: opts }, others: { type: 'wait', title: 'Es la tuya', sub: 'Pon cara de póquer' },
          pad: (p) => ({ type: 'choice', title: text, options: opts.filter((o) => o.id !== p.id) }), check: (p, v) => v !== p.id && opts.some((o) => o.id === v) && { v },
        });
        const picks = picksOf(votes); g.race(votes, (_, a) => a.v === id, { base: 300, top: 300 });
        g.award(author, 150 * [...votes.values()].filter((x) => x.v !== id).length);
        await g.show({ type: 'quiz', kicker: 'Lo ha dicho…', text, options: opts, reveal: { correct: [id], picks } }, 4500, (p) => (p === author ? { type: 'wait', title: 'Te han visto', sub: `${(picks[id] || []).length} han acertado` } : { type: 'wait', title: votes.get(p.id)?.v === id ? '¡Le has pillado!' : 'No era', sub: `Era de ${author.name}`, ok: votes.get(p.id)?.v === id, bad: votes.get(p.id)?.v !== id }));
      }
      await g.board();
    }
  },
};

// ---------- cuánto me conoces ----------
export const knowme = {
  id: 'knowme', name: '¿Me conoces?', min: 3, tag: 'Adivinar', kids: true,
  pitch: 'Una pregunta sobre alguien de la sala. ¿Sabes qué contestará?',
  how: ['En cada ronda le toca a una persona.', 'Contesta con sinceridad mientras los demás lo adivinan.', 'Ganas si aciertas, y también si te conocen bien.'],
  async run(g) {
    const n = Math.max(g.active.length, g.len(4, 7, 10)), qs = g.deal('know', KNOW, n), order = shuffle(g.active);
    for (const [r, [q, ...opts]] of qs.entries()) {
      g.round = [r + 1, qs.length]; const live = order.filter((p) => p.connected && !p.gone); if (live.length < 2) return; const star = live[r % live.length];
      const text = q.replace('{a}', star.name), options = opts.map((label, i) => ({ id: MARKS[i], mark: i, label })), tv = { type: 'quiz', kicker: `Sobre ${star.name}`, text, options };
      const got = await g.ask({ ms: 25000, tv, pad: (p) => ({ type: 'choice', title: p === star ? `${text} Di la verdad.` : text, options }), check: (p, v) => options.some((o) => o.id === v) && { v } });
      const truth = got.get(star.id)?.v; if (!truth) { await g.show({ type: 'big', ids: [star.id], title: `${star.name} no suelta prenda`, sub: 'Pasamos a la siguiente' }, 2500); continue; }
      got.delete(star.id); const picks = picksOf(got), right = (picks[truth] || []).length; g.race(got, (_, a) => a.v === truth, { base: 300, top: 300 }); g.award(star, right * 200);
      await g.show({ ...tv, need: undefined, done: undefined, kicker: `${star.name} ha dicho…`, reveal: { correct: [truth], picks } }, 4500, (p) => (p === star ? { type: 'wait', title: right ? `Te conocen ${right}` : 'Nadie te conoce', sub: `+${right * 200}`, ok: right > 0 } : { type: 'wait', title: got.get(p.id)?.v === truth ? '¡Le conoces!' : 'Pues no', ok: got.get(p.id)?.v === truth, bad: got.get(p.id)?.v !== truth }));
      if (r % 3 === 2 && r < qs.length - 1) await g.board();
    }
  },
};

// ---------- escondite inglés ----------
export const statues = {
  id: 'statues', name: 'Un, dos, tres', min: 2, tag: 'Acción', kids: true,
  pitch: 'Corre cuando no mira. Si te pilla moviéndote, atrás.',
  how: ['Mantén pulsado el móvil para correr.', 'Cuando el presentador se gira, suelta y no respires.', 'Si te ve moverte, retrocedes. Gana quien llegue antes.'],
  async run(g) {
    const n = g.len(1, 2, 3), GOAL = 100;
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n];
      const ids = g.active.map((p) => p.id), x = new Map(ids.map((id) => [id, 0])), hold = new Set(), done = []; let state = 'go', left = rnd(2, 3.5), grace = 0;
      const view = { type: 'statues', ids, x: ids.map(() => 0), goal: GOAL, state, done };
      await g.countdown(view, { type: 'hold', hint: 'Prepárate…', wait: true }); g.pads({ type: 'hold', hint: 'Mantén pulsado para correr' }); g.tv(view);
      await g.live({
        ms: 80000, hz: 20,
        input: (p, v) => { if (v === 1) hold.add(p.id); else if (v === 0) hold.delete(p.id); },
        tick: (dt) => {
          left -= dt; grace -= dt;
          if (left <= 0) {
            state = { go: 'turn', turn: 'look', look: 'go' }[state]; left = state === 'go' ? rnd(1.3, 3.8) : state === 'turn' ? rnd(0.45, 0.8) : rnd(1.1, 2.2); if (state === 'look') grace = 0.22;
            view.state = state; g.tvRt({ k: 'state', s: state }); for (const p of g.active) g.padRt(p, { k: 'state', s: state });
          }
          const caught = [];
          for (const id of ids) {
            const p = by(g, id); if (!p.connected) hold.delete(id); if (!hold.has(id) || done.includes(id)) continue;
            if (state === 'look') { if (grace > 0) continue; x.set(id, Math.max(0, x.get(id) - 22)); hold.delete(id); caught.push(id); g.padRt(p, { k: 'caught' }); continue; }
            x.set(id, x.get(id) + 9.5 * dt); if (x.get(id) >= GOAL) { x.set(id, GOAL); done.push(id); g.tvRt({ k: 'home', id }); g.pad(p, { type: 'wait', title: `¡Has llegado! ${done.length}.º`, sub: 'Ahora mira cómo sufren', ok: true }); if (done.length === 1 && ids.length > 1) g.room.host.say('first', { a: p.name }); }
          }
          if (caught.length) g.tvRt({ k: 'caught', ids: caught });
          view.x = ids.map((id) => Math.round(x.get(id) * 10) / 10); g.tvRt({ k: 's', x: view.x, h: ids.map((id) => (hold.has(id) && state !== 'look' ? 1 : 0)) });
          return ids.filter((id) => !by(g, id).gone && !done.includes(id)).length < (ids.length > 2 ? 2 : 1);
        },
      });
      const rest = rankBy(g.active.filter((p) => !done.includes(p.id)), (p) => -Math.round(x.get(p.id) ?? 0));
      g.awardRank([...done.map((id) => [by(g, id)]).filter((l) => !l[0].gone), ...rest]); await g.wait(1200); await g.board(3800);
    }
  },
};

// ---------- torre ----------
export const tower = {
  id: 'tower', name: 'La torre', min: 1, tag: 'Reflejos', kids: true,
  pitch: 'Suelta cada bloque en el momento justo y sube más que nadie.',
  how: ['Tu bloque se balancea en la tele.', 'Toca el móvil para soltarlo encima del anterior.', 'Lo que sobresale se cae. Si no aciertas, se acabó.'],
  async run(g) {
    const n = g.len(1, 2, 3), FULL = 10;
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n];
      const ids = g.active.map((p) => p.id), st = ids.map((id) => ({ id, blocks: [[0, FULL]], ph: Math.random() * 6, on: true, still: 0, best: 0 }));
      const view = { type: 'tower', ids, towers: st.map((s) => s.blocks), alive: st.map(() => 1) };
      await g.countdown(view, { type: 'tap', label: 'Prepárate…', art: 'tower' }); g.pads({ type: 'tap', label: '¡Suelta!', art: 'tower' }); g.tv(view);
      // El bloque va y viene; cuanto más alta la torre, más deprisa.
      const pos = (s) => Math.sin(s.ph) * 7.4;
      const drop = (s) => {
        const [bx, bw] = s.blocks.at(-1), x = pos(s), off = x - bx, i = st.indexOf(s), p = by(g, s.id); let w = bw - Math.abs(off), nx = bx + off / 2, sharp = Math.abs(off) < 0.55;
        if (w <= 0.6) { s.on = false; view.alive[i] = 0; g.tvRt({ k: 'fall', i, x: Math.round(x * 10) / 10, w: bw }); if (!p.gone) g.pad(p, { type: 'wait', title: `${s.blocks.length - 1} pisos`, sub: 'Se te ha ido el bloque', bad: true, buzz: true }); return; }
        if (sharp) { nx = bx; w = Math.min(FULL, bw + (++s.best % 3 ? 0 : 1)); } else s.best = 0;
        s.blocks.push([Math.round(nx * 100) / 100, Math.round(w * 100) / 100]); s.still = 0; g.tvRt({ k: 'drop', i, b: s.blocks.at(-1), sharp, x: Math.round(x * 100) / 100, cut: bw }); g.padRt(p, { k: 'floor', n: s.blocks.length - 1, sharp });
      };
      await g.live({
        ms: 60000, hz: 30,
        input: (p, v) => { const s = st.find((q) => q.id === p.id); if (v === 'tap' && s?.on && s.still > 0.28) drop(s); },
        tick: (dt) => {
          for (const s of st) { if (!s.on) continue; s.still += dt; s.ph += dt * Math.min(4.6, 1.7 + s.blocks.length * 0.13); const p = by(g, s.id); if (p.gone || s.still > 9) { s.on = false; view.alive[st.indexOf(s)] = 0; g.tvRt({ k: 'fall', i: st.indexOf(s), x: Math.round(pos(s) * 10) / 10, w: s.blocks.at(-1)[1] }); if (!p.gone) g.pad(p, { type: 'wait', title: 'Se te ha ido el tiempo', sub: 'Había que soltar el bloque', bad: true }); } }
          g.tvRt({ k: 's', x: st.map((s) => (s.on ? Math.round(pos(s) * 100) / 100 : null)) });
          return !st.some((s) => s.on);
        },
      });
      const top = [...st].sort((a, b) => b.blocks.length - a.blocks.length)[0]; if (top.blocks.length > 12) g.medal(by(g, top.id), 'Rascacielos', `Torre de ${top.blocks.length - 1} pisos`, 'tower');
      const built = new Map(st.map((s) => [s.id, s.blocks.length - 1])); g.awardRank(rankBy(g.active.filter((p) => built.get(p.id)), (p) => -built.get(p.id)));
      await g.wait(1600); await g.board(3800);
    }
  },
};

// ---------- parejas ----------
export const pairs = {
  id: 'pairs', name: 'Parejas', min: 1, tag: 'Reflejos', kids: true,
  pitch: 'El memory de toda la vida, pero a la carrera y cada uno con su móvil.',
  how: ['Todos tenéis las mismas cartas boca abajo en el móvil.', 'Dales la vuelta de dos en dos y busca las parejas.', 'La tele enseña quién va por delante.'],
  async run(g) {
    const n = g.len(1, 2, 3);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n];
      const total = g.kids ? 6 : 8, faces = shuffle(PICTOS).slice(0, total).map((x) => x[0]), cards = shuffle([...faces, ...faces]), st = new Map(g.active.map((p) => [p.id, { got: new Set(), tries: 0 }])), done = [];
      const view = { type: 'pairs', total, got: Object.fromEntries(g.active.map((p) => [p.id, 0])), done }, ms = 100000;
      await g.countdown(view, { type: 'wait', title: 'Memoria lista', sub: 'Las cartas salen en tu móvil' }); g.tv(view, ms); g.pads(() => ({ type: 'pairs', cards, got: [] }));
      await g.live({
        ms, hz: 2, tick: () => g.active.every((p) => done.includes(p.id) || !p.connected) && done.length > 0,
        input: (p, v) => {
          const s = st.get(p.id), [a, b] = Array.isArray(v) ? v : []; if (!s || done.includes(p.id) || !Number.isInteger(a) || !Number.isInteger(b) || a === b || !cards[a]) return;
          s.tries++; if (cards[a] !== cards[b] || s.got.has(cards[a])) return;
          s.got.add(cards[a]); view.got[p.id] = s.got.size; if (p.view?.type === 'pairs') p.view.got = cards.map((c, i) => (s.got.has(c) ? i : -1)).filter((i) => i >= 0); g.tvRt({ k: 'got', id: p.id, n: s.got.size });
          if (s.got.size < total) return;
          done.push(p.id); g.tvRt({ k: 'home', id: p.id }); if (done.length === 1 && st.size > 1) g.room.host.say('first', { a: p.name });
          g.pad(p, { type: 'wait', title: `${done.length}.º en acabar`, sub: `${s.tries} intentos`, ok: true });
        },
      });
      const sharp = [...st].filter(([id]) => done.includes(id)).sort((a, b) => a[1].tries - b[1].tries)[0]; if (sharp && sharp[1].tries <= total * 1.6) g.medal(by(g, sharp[0]), 'Memoria de elefante', `${total} parejas en ${sharp[1].tries} intentos`, 'pairs');
      g.awardRank([...done.map((id) => [by(g, id)]).filter((l) => !l[0].gone), ...rankBy(g.active.filter((p) => st.has(p.id) && !done.includes(p.id) && st.get(p.id).got.size), (p) => -st.get(p.id).got.size)]);
      await g.board();
    }
  },
};

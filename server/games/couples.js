// Juegos de parejas (de una a cinco a la vez) y los tres que son solo para dos.
import { HALVES, MEYOU, MELD, TALK, TRUTHS, TASKS, KISSES, STAKES } from '../content/couples.js';
import { norm, sample, shuffle, rankBy } from '../stage.js';
import { duosOf, openDuos, rolesOf, awardDuo, awardDuos } from './crew.js';
import { bout, BOUTS } from './bouts.js';

const four = (l) => l.map((label, i) => ({ id: 'ABCD'[i], label, mark: i }));
const card = (p) => ({ id: p.id, label: p.name, avatar: p.avatar, wear: p.wear || undefined, skin: p.skin || undefined, color: p.color });
const rest = (g, on) => g.pads({ type: 'wait', title: 'Esta la miras', sub: 'Vuelves en la siguiente' }, g.active.filter((p) => !on.includes(p)));
/** Quién juega esta ronda en cada pareja: [{ d, a, b }]. */
export const cast = (g, r) => duosOf(g).map((d) => ({ d, r: rolesOf(d, r) })).filter((x) => x.r).map(({ d, r: [a, b] }) => ({ d, a, b }));
const rowsOf = (l, f) => l.map((x) => ({ ids: [x.a.id, x.b.id], ...f(x) }));
const close = (ok, yes, no) => (p) => ({ type: 'wait', title: ok.has(p.id) ? yes : no, sub: 'Mira la tele', ok: ok.has(p.id) });

export const halves = {
  id: 'halves', name: 'Media naranja', min: 2, pair: true, tag: 'Parejas', kids: true,
  pitch: 'Contestas por ti y tu pareja adivina qué has puesto. A ver cuánto os conocéis.',
  how: ['Una persona contesta lo que de verdad piensa.', 'La otra adivina qué ha contestado. Prohibido chivarse.', 'Si coincidís, puntos para la pareja. Luego se cambian los papeles.'],
  async run(g) {
    await openDuos(g, 'Sentaos donde os veáis las caras');
    const n = g.len(6, 8, 12);
    for (const [i, [text, ...opts]] of g.deal('halves', HALVES, n).entries()) {
      g.round = [i + 1, n]; const l = cast(g, i), who = l.flatMap((x) => [x.a, x.b]), options = four(opts), of = new Map(l.map((x) => [x.b, x.a]));
      const got = await g.ask({ ms: 25000, who, tv: { type: 'match', kicker: 'Media naranja', text, options, rows: rowsOf(l, () => ({ note: ['contesta', 'adivina'] })) },
        pad: (p) => ({ type: 'choice', title: of.has(p) ? `${text}. ¿Qué ha puesto ${of.get(p).name}?` : `${text}. Tú, ¿qué dices?`, options }), others: { type: 'wait', title: 'Esta la miras', sub: 'Vuelves en la siguiente' },
        check: (p, v) => (options.some((o) => o.id === v) ? { v } : null) });
      const ok = new Set(), rows = rowsOf(l, (x) => { const u = got.get(x.a.id)?.v, w = got.get(x.b.id)?.v, hit = !!u && u === w; if (hit) { awardDuo(g, x.d, 500); ok.add(x.a.id).add(x.b.id); } return { says: [u, w].map((k) => options.find((o) => o.id === k)?.label || 'En blanco'), ok: hit }; });
      await g.show({ type: 'match', kicker: 'Media naranja', text, rows, over: true, good: ok.size > 0 }, 5500, close(ok, '¡Os conocéis!', 'Pues no'));
      if (i === Math.ceil(n / 2) - 1 && n > 4) await g.board();
    }
    g.round = null; await g.board();
  },
};

export const meyou = {
  id: 'meyou', name: 'Tú o yo', min: 2, pair: true, tag: 'Parejas', kids: true,
  pitch: '¿Quién ronca más? Señalad a la vez, y más os vale señalar a la misma persona.',
  how: ['Sale una pregunta sobre vosotros dos.', 'Cada cual elige en su móvil: tú o la otra persona.', 'Si coincidís, sumáis. Si no, tenéis conversación para la vuelta.'],
  async run(g) {
    await openDuos(g, 'Mirad la tele, no a la otra persona');
    const n = g.len(7, 10, 15); let run = new Map();
    for (const [i, what] of g.deal('meyou', MEYOU, n).entries()) {
      g.round = [i + 1, n]; const l = cast(g, i), text = `¿Quién ${what}?`, mate = new Map(l.flatMap((x) => [[x.a, x], [x.b, x]]));
      const got = await g.ask({ ms: 14000, who: [...mate.keys()], tv: { type: 'match', kicker: 'Señalad a la vez', text, rows: rowsOf(l, () => ({})) },
        pad: (p) => { const x = mate.get(p), q = x.a === p ? x.b : x.a; return { type: 'choice', title: text, options: [{ ...card(p), label: 'Yo' }, card(q)] }; }, others: { type: 'wait', title: 'Esta la miras', sub: 'Vuelves en la siguiente' },
        check: (p, v) => ([mate.get(p).a.id, mate.get(p).b.id].includes(v) ? { v } : null) });
      const ok = new Set(), rows = rowsOf(l, (x) => { const u = got.get(x.a.id)?.v, w = got.get(x.b.id)?.v, hit = !!u && u === w, s = hit ? (run.get(x.d) || 0) + 1 : 0; run.set(x.d, s); if (hit) { awardDuo(g, x.d, 300 + 100 * Math.min(3, s - 1)); ok.add(x.a.id).add(x.b.id); } return { says: [u, w].map((k) => (k ? g.players.find((p) => p.id === k).name : 'En blanco')), ok: hit, tag: s > 1 ? `${s} seguidas` : undefined }; });
      await g.show({ type: 'match', kicker: 'Señalad a la vez', text, rows, over: true, good: ok.size > 0 }, 4600, close(ok, '¡De acuerdo!', 'Habrá que hablarlo'));
    }
    g.round = null; await g.board();
  },
};

/** Misma palabra aunque cambie el plural o el artículo. */
export const same = (a, b) => { const f = (w) => norm(w).replace(/^(el|la|los|las|un|una|unos|unas) (?=\S)/, '').replace(/ /g, ''), s = (w) => w.replace(/(?<=[^aeiou])es$|s$/, ''); const x = f(a), y = f(b); return !!x && (x === y || (x.length > 3 && s(x) === s(y)) || x + 'es' === y || y + 'es' === x); };
export const meld = {
  id: 'meld', name: 'La misma palabra', min: 2, pair: true, tag: 'Parejas', kids: true,
  pitch: 'Dos palabras y una misión: escribir a la vez la misma. Sin hablar.',
  how: ['Salen dos palabras. Piensa en una que las una.', 'Si escribís la misma, premio. Si no, vuestras dos palabras son las siguientes.', 'Tenéis cuatro intentos para acabar pensando lo mismo.'],
  async run(g) {
    await openDuos(g, 'Prohibido hablar y hacer señas');
    const n = g.len(2, 3, 5);
    for (const [i, start] of g.deal('meld', MELD, n).entries()) {
      g.round = [i + 1, n]; const st = new Map(cast(g, i).map((x) => [x.d, { ...x, now: start, all: [start], done: 0 }]));
      for (let k = 1; k <= 4; k++) {
        const l = [...st.values()].filter((x) => !x.done && x.a.connected && x.b.connected), all = [...st.values()], mine = new Map(l.flatMap((x) => [[x.a, x], [x.b, x]])); if (!l.length) break;
        const got = await g.ask({ ms: 26000, who: [...mine.keys()], tv: { type: 'match', kicker: `Intento ${k} de 4`, text: 'Pensad lo mismo', rows: rowsOf(all, (x) => ({ base: x.now, ok: x.done > 0 || undefined, tag: x.done ? `A la ${['primera', 'segunda', 'tercera', 'cuarta'][x.done - 1]}` : undefined })) },
          pad: (p) => ({ type: 'text', title: `${mine.get(p).now[0]} y ${mine.get(p).now[1]}`, sub: '¿Qué palabra las une?', max: 20 }), others: { type: 'wait', title: 'Mira la tele' },
          check: (p, v) => { const w = String(v).trim().slice(0, 20), x = mine.get(p); return !norm(w) ? { error: 'Escribe una palabra' } : x.all.flat().some((q) => same(q, w)) ? { error: 'Esa ya ha salido' } : { v: w }; } });
        const ok = new Set(), rows = rowsOf(all, (x) => {
          if (!l.includes(x)) return { base: x.now, ok: x.done > 0 }; const u = got.get(x.a.id)?.v, w = got.get(x.b.id)?.v, hit = !!u && !!w && same(u, w);
          if (hit) { x.done = k; awardDuo(g, x.d, [1000, 800, 600, 400][k - 1]); ok.add(x.a.id).add(x.b.id); } if (u && w) { x.now = [u, w]; x.all.push(x.now); } return { says: [u || 'En blanco', w || 'En blanco'], ok: hit };
        });
        await g.show({ type: 'match', kicker: `Intento ${k} de 4`, text: ok.size ? '¡Telepatía!' : 'Casi. Ahora, con esas dos', rows, over: true, good: ok.size > 0 }, 5200, close(ok, '¡La misma!', 'Seguid buscando'));
      }
      await g.board(3500);
    }
  },
};

// ---------- el lazarillo ----------
/** Laberinto perfecto de S×S: por casilla, a dónde se puede ir. */
export function maze(S) {
  const go = Array.from({ length: S * S }, () => ''), seen = new Set([0]), stack = [0], D = { U: [0, -1, 'D'], D: [0, 1, 'U'], L: [-1, 0, 'R'], R: [1, 0, 'L'] };
  while (stack.length) {
    const c = stack.at(-1), x = c % S, y = (c - x) / S, l = Object.entries(D).filter(([, [dx, dy]]) => x + dx >= 0 && y + dy >= 0 && x + dx < S && y + dy < S && !seen.has(c + dx + dy * S));
    if (!l.length) { stack.pop(); continue; } const [k, [dx, dy, back]] = sample(l), q = c + dx + dy * S; go[c] += k; go[q] += back; seen.add(q); stack.push(q);
  }
  return go;
}
/** Pasos hasta la salida desde cada casilla. */
export function steps(go, S, end) { const d = Array(S * S).fill(-1), q = [end]; d[end] = 0; for (const c of q) for (const k of go[c]) { const n = c + { U: -S, D: S, L: -1, R: 1 }[k]; if (d[n] < 0) { d[n] = d[c] + 1; q.push(n); } } return d; }
const flip = (go, S) => { const T = { U: 'L', L: 'U', D: 'R', R: 'D' }; return go.map((_, i) => [...go[(i % S) * S + Math.floor(i / S)]].map((k) => T[k]).join('')); }; // en diagonal: mismo camino, otro dibujo
export const blind = {
  id: 'blind', name: 'El lazarillo', min: 2, pair: true, tag: 'Parejas', kids: true,
  pitch: 'Uno ve el laberinto y no puede moverse. El otro se mueve y no ve nada. Gritad.',
  how: ['Una persona ve el mapa en su móvil y da las indicaciones.', 'La otra mueve la ficha a ciegas con las flechas.', 'Gana la pareja que antes salga. Y ojo, que las demás también gritan.'],
  async run(g) {
    await openDuos(g, 'Preparad la garganta');
    const n = g.len(2, 2, 4), S = g.kids ? 5 : 6, end = S * S - 1;
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; let base; do base = maze(S); while (steps(base, S, end)[0] < S * 2 + 1); const far = steps(base, S, end)[0];
      const l = cast(g, r).map((x, i) => { const go = i % 2 ? flip(base, S) : base; return { ...x, go, left: steps(go, S, end), at: 0, seen: [0], bumps: 0, out: 0 }; }), of = new Map(l.map((x) => [x.b, x])), eye = new Map(l.map((x) => [x.a, x]));
      const view = { type: 'mazes', S, rows: rowsOf(l, (x) => ({ at: 0, seen: [0], left: 100 })) }, pad = (wait) => (p) => (of.has(p) ? { type: 'dpad', hint: `Escucha a ${of.get(p).a.name}` } : eye.has(p) ? { type: 'maze', S, go: eye.get(p).go, at: eye.get(p).at, mate: eye.get(p).b.name, wait } : { type: 'wait', title: 'Esta la miras', sub: 'Puedes despistar' });
      await g.countdown(view, pad(true)); const ms = g.kids ? 90000 : 75000; g.pads(pad()); g.tv(view, ms); let time = 0; const out = [];
      await g.live({ ms, hz: 10, tick: (dt) => { time += dt; return l.every((x) => x.out || !x.a.connected || !x.b.connected); },
        input: (p, k) => {
          const x = of.get(p); if (!x || x.out || !'UDLR'.includes(k) || typeof k !== 'string' || k.length !== 1) return;
          if (!x.go[x.at].includes(k)) { x.bumps++; g.padRt(p, { k: 'bump' }); g.padRt(x.a, { k: 'bump' }); return g.tvRt({ k: 'bump', i: l.indexOf(x) }); }
          x.at += { U: -S, D: S, L: -1, R: 1 }[k]; if (!x.seen.includes(x.at)) x.seen.push(x.at); const v = view.rows[l.indexOf(x)]; v.at = x.at; v.seen = x.seen; v.left = Math.round(x.left[x.at] / far * 100);
          if (x.at === end) { x.out = time; out.push(x); v.done = out.length; for (const q of [x.a, x.b]) g.pad(q, { type: 'wait', title: '¡Fuera!', sub: 'Habéis salido', ok: true }); }
          g.padRt(x.a, { k: 'at', n: x.at }); g.tvRt({ k: 'at', i: l.indexOf(x), n: x.at, left: v.left, done: v.done });
        } });
      awardDuos(g, out.map((x) => [x.d])); for (const x of l) if (!x.out) awardDuo(g, x.d, Math.round((1 - Math.min(1, x.left[x.at] / far)) * 20) * 10);
      const won = new Set(out.flatMap((x) => [x.a.id, x.b.id])); await g.show({ ...view, over: true, walls: l.map((x) => x.go) }, 5000, close(won, '¡Habéis salido!', 'Sigue ahí dentro')); await g.board(3500);
    }
  },
};

const BEATS = [['Tocad a la vez', 'Miraos y tocad cuando queráis', 0], ['Sin contar en voz alta', 'Solo con la mirada', 0], ['Contad hasta cinco por dentro', 'Y tocad al llegar', 5000], ['Con los ojos cerrados', 'Fiaos del oído', 0], ['Contad hasta siete por dentro', 'Sin mirar a nadie', 7000]];
export const sync = {
  id: 'sync', name: 'Al unísono', min: 2, pair: true, tag: 'Parejas', kids: true,
  pitch: 'Tocad los dos móviles en el mismo instante. Por milisegundos se rompen las parejas.',
  how: ['No hay cuenta atrás: poneos de acuerdo con la mirada.', 'Tocad la pantalla los dos a la vez.', 'Gana la pareja con menos milisegundos de diferencia.'],
  async run(g) {
    await openDuos(g, 'Miraos a los ojos');
    const n = g.len(3, 5, 7);
    for (let r = 0; r < n; r++) {
      const [text, sub] = BEATS[r % BEATS.length]; g.round = [r + 1, n]; const l = cast(g, r), hit = new Map(), of = new Map(l.flatMap((x) => [[x.a, x], [x.b, x]])), view = { type: 'match', kicker: sub, text, rows: rowsOf(l, () => ({})) };
      const pad = { type: 'tap', label: '¡Ya!', art: 'sync' }; rest(g, [...of.keys()]); g.pads(pad, [...of.keys()]); g.tv(view, 18000);
      await g.live({ ms: 18000, hz: 10, tick: () => l.every((x) => (hit.has(x.a) || !x.a.connected) && (hit.has(x.b) || !x.b.connected)),
        input: (p, v) => { if (v !== 'tap' || !of.has(p) || hit.has(p)) return; hit.set(p, g.when(p, false)); g.pad(p, { type: 'wait', title: 'Tocado', sub: 'A ver tu pareja…' }); g.tvRt({ k: 'hit', id: p.id }); } });
      const dif = (x) => (hit.has(x.a) && hit.has(x.b) ? Math.round(Math.abs(hit.get(x.a) - hit.get(x.b)) * g.room.speed) : null), done = l.filter((x) => dif(x) != null), best = Math.min(...done.map(dif)), ok = new Set();
      for (const x of done) { const d = dif(x); awardDuo(g, x.d, Math.max(100, Math.round((1000 - d) / 20) * 10) + (l.length > 1 && d === best ? 300 : 0)); if (d === best || d < 60) ok.add(x.a.id).add(x.b.id); }
      await g.show({ ...view, timer: undefined, kicker: 'Diferencia', rows: rowsOf(l, (x) => { const d = dif(x); return { big: d == null ? 'Sin tocar' : `${d} ms`, ok: d != null && d === best, tag: d != null && d < 40 ? 'Una sola persona' : undefined }; }), over: true, good: ok.size > 0 }, 4800, close(ok, '¡Al unísono!', 'Cada cual por su lado'));
    }
    g.round = null; await g.board();
  },
};

export const legs = {
  id: 'legs', name: 'Tres piernas', min: 2, pair: true, tag: 'Parejas', kids: true,
  pitch: 'Una pierna cada uno y una sola carrera. Quien toque dos veces seguidas, al suelo.',
  how: ['Cada persona es una pierna.', 'Tocad por turnos: tú, yo, tú, yo.', 'Si alguien toca dos veces seguidas, la pareja se cae y pierde un segundo.'],
  async run(g) {
    await openDuos(g, 'Marcad el ritmo en voz alta');
    const n = g.len(2, 3, 4), L = g.kids ? 40 : 56;
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const l = cast(g, r).map((x) => ({ ...x, n: 0, last: null, down: 0, fell: 0, out: 0 })), of = new Map(l.flatMap((x) => [[x.a, x], [x.b, x]])), on = [...of.keys()], view = { type: 'legs', rows: rowsOf(l, () => ({ x: 0 })) };
      rest(g, on); const pad = { type: 'tap', label: 'Tu pierna', art: 'foot' }; await g.countdown(view, null); g.pads(pad, on); g.tv(view, 40000); let time = 0; const out = [];
      await g.live({ ms: 40000, hz: 15, tick: (dt) => { time += dt; g.tvRt({ k: 'x', xs: l.map((x) => [Math.round(x.n / L * 1000) / 10, time < x.down ? 1 : 0]) }); return l.every((x) => x.out || !x.a.connected || !x.b.connected) || (l.length > 2 && out.length >= l.length - 1); },
        input: (p, v) => {
          const x = of.get(p); if (v !== 'tap' || !x || x.out || time < x.down) return;
          if (x.last === p) { x.down = time + 1; x.fell++; x.last = null; for (const q of [x.a, x.b]) g.padRt(q, { k: 'no' }); return g.tvRt({ k: 'fall', i: l.indexOf(x) }); }
          x.last = p; if (++x.n >= L) { x.out = time; out.push(x); view.rows[l.indexOf(x)].done = out.length; g.tvRt({ k: 'home', i: l.indexOf(x), n: out.length }); for (const q of [x.a, x.b]) g.pad(q, { type: 'wait', title: out.length === 1 ? '¡Primera pareja!' : '¡Meta!', sub: 'Vaya compenetración', ok: true }); }
        } });
      const slow = rankBy(l.filter((x) => !x.out), (x) => -x.n); awardDuos(g, [...out.map((x) => [x.d]), ...slow.map((q) => q.map((x) => x.d))]); view.rows.forEach((v, i) => { v.x = l[i].n / L * 100; v.fell = l[i].fell; });
      await g.show({ ...view, over: true, win: undefined }, 4000, close(new Set(out[0] ? [out[0].a.id, out[0].b.id] : []), '¡Primera pareja!', 'Otra vez será')); await g.board(3500);
    }
  },
};

// ---------- solo para dos ----------
export const talk = {
  id: 'talk', name: 'De sobremesa', min: 2, max: 2, duo: true, tag: 'Parejas',
  pitch: 'Cartas para hablar con calma. Aquí no gana nadie, o ganáis los dos.',
  how: ['Sale una carta. Contestad los dos, en voz alta y sin prisa.', 'Cuando acabéis, decid en el móvil qué os ha parecido.', 'Si coincidís, un corazón para los dos.'],
  async run(g) {
    const n = g.len(5, 7, 10); let hearts = 0; const [a, b] = g.players, options = [{ id: 'love', label: 'Me ha llegado', art: 'r_love' }, { id: 'ja', label: 'Me ha hecho reír', art: 'r_ja' }, { id: 'wow', label: 'No me lo esperaba', art: 'r_wow' }, { id: 'zz', label: 'Pasemos a otra', art: 'r_zz' }];
    for (const [i, text] of g.deal('talk', TALK, n).entries()) {
      g.round = [i + 1, n]; const first = i % 2 ? b : a, view = { type: 'paper2', text, kicker: `Empieza ${first.name}`, ids: [a.id, b.id], hearts, read: text, hush: true };
      const got = await g.ask({ ms: 240000, tv: view, pad: { type: 'choice', title: text, options }, check: (p, v) => (options.some((o) => o.id === v) ? { v } : null), sent: 'Escucha' }), l = [...got.values()].map((x) => x.v), hit = l.length === 2 && l[0] === l[1] && l[0] !== 'zz';
      if (hit) hearts++; for (const p of g.active) if (l.length && !l.every((v) => v === 'zz')) g.award(p, hit ? 300 : 150);
      await g.show({ ...view, read: undefined, hearts, kicker: hit ? 'Un corazón para los dos' : 'Seguimos', got: Object.fromEntries([...got].map(([id, x]) => [id, x.v])), hit }, 3000, { type: 'wait', title: hit ? 'Lo mismo los dos' : 'Otra carta', sub: 'Mira la tele', ok: hit });
    }
    g.round = null; await g.show({ type: 'big', art: 'r_love', title: hearts ? `${hearts} ${hearts === 1 ? 'corazón' : 'corazones'}` : 'Lo que cuenta es hablarlo', sub: 'Guardad las respuestas, que valen más que los puntos' }, 4500);
  },
};

const KINDS = { truth: ['Verdad', TRUTHS, 300, 'eye'], task: ['Reto', TASKS, 500, 'spark'], kiss: ['Beso', KISSES, 400, 'kiss'] };
export const dares = {
  id: 'dares', name: 'Verdad, reto o beso', min: 2, max: 2, duo: true, tag: 'Parejas',
  pitch: 'Tú eliges el riesgo y tu pareja decide si ha valido.',
  how: ['Por turnos, elegid verdad, reto o beso.', 'Haced lo que diga la carta. Rajarse también es una opción, pero no da puntos.', 'La otra persona dice en su móvil si lo da por bueno.'],
  async run(g) {
    const n = g.len(6, 8, 12), used = {}, decks = Object.fromEntries(Object.keys(KINDS).map((k) => [k, g.deal(`dares${k}`, KINDS[k][1], Math.min(n, KINDS[k][1].length))])), first = [...g.players];
    for (let i = 0; i < n; i++) {
      g.round = [i + 1, n]; const p = first[i % 2], q = first[(i + 1) % 2]; if (p.gone || q.gone) break; const mine = used[p.id] ||= []; // nada de la misma clase tres veces seguidas
      const ks = Object.keys(KINDS).filter((k) => !(mine.at(-1) === k && mine.at(-2) === k) && decks[k].length), options = ks.map((k) => ({ id: k, label: KINDS[k][0], sub: `${KINDS[k][2]} puntos`, art: KINDS[k][3] }));
      const got = await g.ask({ ms: 20000, who: [p], tv: { type: 'turn', id: p.id, sub: '¿Verdad, reto o beso?' }, pad: { type: 'choice', title: '¿Qué va a ser?', options }, others: { type: 'wait', title: `Elige ${p.name}`, sub: 'Tú, a esperar con una sonrisa' }, check: (_, v) => (ks.includes(v) ? { v } : null) });
      const k = got.get(p.id)?.v || sample(ks), [name, , pts] = KINDS[k], text = decks[k].pop(); mine.push(k); const view = { type: 'paper2', kind: k, art: KINDS[k][3], kicker: `${name} para ${p.name}`, text, ids: [p.id, q.id], read: text, hush: true };
      const say = await g.ask({ ms: 120000, who: [q], tv: view, pad: { type: 'choice', title: `¿Lo ha hecho ${p.name}?`, options: [{ id: 'wow', label: 'Sobresaliente', art: 'r_love' }, { id: 'ok', label: 'Vale, aprobado', art: 'r_ja' }, { id: 'no', label: 'Se ha rajado', art: 'hen' }] }, others: { type: 'wait', title: name, sub: text }, check: (_, v) => (['wow', 'ok', 'no'].includes(v) ? { v } : null), sent: 'Sentencia dictada' });
      const v = say.get(q.id)?.v || 'ok'; if (v !== 'no') { g.award(p, pts + (v === 'wow' ? 200 : 0)); if (k === 'kiss') g.award(q, 100); } blow(g, p, q, k, v);
      await g.show({ ...view, read: undefined, stamp: { wow: 'Sobresaliente', ok: 'Aprobado', no: 'Gallina' }[v], hit: v !== 'no' }, 3200, (x) => ({ type: 'wait', title: x === p ? { wow: '¡Sobresaliente!', ok: 'Aprobado', no: 'Gallina' }[v] : 'Que conste en acta', sub: 'Mira la tele', ok: v !== 'no' }));
    }
    g.round = null; await g.board(4000);
  },
};
/** Un beso se nota en las caras de la tele. */
const blow = (g, p, q, k, v) => { if (k === 'kiss' && v !== 'no') g.room.tv?.send({ t: 'throw', from: p.id, to: q.id, k: 'kiss' }); };

export const stakes = {
  id: 'stakes', name: 'El que pierda, friega', min: 2, max: 2, duo: true, tag: 'Parejas', kids: true,
  pitch: 'Cinco duelos relámpago y algo muy serio en juego: quién friega.',
  how: ['Elegid qué os jugáis esta noche.', 'Cinco duelos distintos, de reflejos, dedos y cabeza.', 'Quien pierda, cumple. La tele es testigo.'],
  async run(g) {
    const opts = g.deal('stakes', STAKES, 4), options = opts.map(([label], i) => ({ id: 'ABCD'[i], label, mark: i }));
    const got = await g.ask({ ms: 25000, tv: { type: 'quiz', kicker: 'La apuesta', text: 'Quien pierda…', options }, pad: { type: 'choice', title: 'Quien pierda…', options }, check: (p, v) => (options.some((o) => o.id === v) ? { v } : null) });
    const pick = sample([...got.values()].map((x) => x.v)) || 'A', [label, doing] = opts['ABCD'.indexOf(pick)];
    await g.show({ type: 'big', art: 'stakes', title: label, sub: 'Eso es lo que hay en juego. Al mejor de cinco' }, 4000, { type: 'wait', title: 'Aceptado', sub: label, art: 'stakes' });
    const [a, b] = g.players, won = [0, 0], kinds = shuffle(Object.keys(BOUTS)); let r = 0;
    while (Math.max(...won) < 3 && r < 8) { if (a.gone || b.gone) break; g.round = [won[0] + won[1] + 1, 5]; const w = await bout(g, kinds[r % kinds.length], [a, b], { wins: won, stake: label }); r++; if (w >= 0) { won[w]++; g.award([a, b][w], 400); } }
    g.round = null; const w = won[0] === won[1] ? -1 : won[0] > won[1] ? 0 : 1; if (w >= 0) g.award([a, b][w], 600);
    const lose = w < 0 ? null : [a, b][1 - w]; await g.show({ type: 'big', ids: lose ? [lose.id] : [a.id, b.id], title: lose ? `A ${lose.name} le toca ${doing}` : 'Empate: os toca a medias', sub: w < 0 ? 'Repartid como buenamente podáis' : `${won[w]} a ${won[1 - w]}. La tele es testigo` }, 6000, (p) => ({ type: 'wait', title: p === lose ? `Te toca ${doing}` : 'Te libras', sub: p === lose ? 'Sin rechistar' : 'Y que se note', ok: p !== lose, bad: p === lose }));
  },
};

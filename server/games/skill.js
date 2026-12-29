// Dedos rápidos y dedos finos.
import { clamp, int, rankBy, rnd, sample, shuffle } from '../stage.js';
import { THROWS } from '../palette.js';

const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100, on = (p) => p.connected && !p.gone, es = (x) => String(x).replace('.', ',');

// ---------- Topos ----------
export const moles = {
  id: 'moles', name: 'Topos', min: 1, tag: 'Reflejos', kids: true,
  pitch: 'Salen topos en tu móvil. Dales antes de que se escondan, sobre todo si tienen cara conocida.',
  how: ['Salen topos por los agujeros de tu móvil: dales con el dedo.', 'Si el topo tiene la cara de alguien, le quitas puntos a esa persona.', 'Al erizo, ni tocarlo. Pincha y resta.'],
  async run(g) {
    const n = g.len(1, 2, 3), len = 24;
    for (let r = 0; r < n; r++) {
      g.round = n > 1 ? [r + 1, n] : null; const ps = g.active, base = []; let t = 0.5, a = -1, b = -1; // mismos agujeros y a la vez para toda la mesa
      while (t < len - 1) { let i; do i = int(0, 8); while (i === a || i === b); b = a; a = i; const f = t / len, x = Math.random(); base.push([r2(t), i, x < 0.16 ? 'spike' : x < 0.27 ? 'gold' : x < 0.5 && ps.length > 1 ? 'face' : 'mole', r2((g.kids ? 1.7 : 1.25) - f * (g.kids ? 0.5 : 0.5))]); t += (g.kids ? 0.95 : 0.72) - f * 0.3; }
      const st = ps.map((p) => ({ p, pts: 0, hits: 0, seen: new Set(), who: base.map((e) => (e[2] === 'face' ? sample(ps.filter((q) => q !== p)) : null)) })), of = new Map(st.map((s) => [s.p, s])), view = { type: 'moles', ids: ps.map((p) => p.id), n: ps.map(() => 0) }, sp = g.room.speed;
      const pad = (p) => ({ type: 'moles', seq: base.map(([at, i, k, life], j) => { const q = of.get(p)?.who[j]; return { t: at / sp, i, k, life: life / sp, a: q?.avatar, c: q?.color }; }) }); await g.countdown(view, (p) => ({ ...pad(p), wait: true })); g.pads(pad); g.tv(view, len * 1000); const t0 = performance.now(); let dirty = false;
      const add = (s, x) => { const was = s.pts; s.pts = Math.max(0, s.pts + x); view.n[ps.indexOf(s.p)] = s.pts; dirty = true; return s.pts - was; };
      await g.live({ ms: len * 1000, hz: 10, input: (p, v) => {
        const s = of.get(p), e = base[v]; if (!s || !Number.isInteger(v) || !e || s.seen.has(v)) return; const dt = (g.when(p, false) - g.lag(p, false) - t0) / 1000 * sp - e[0]; if (dt < -0.25 || dt > e[3] + 0.4) return; s.seen.add(v); const left = clamp(1 - dt / e[3], 0, 1);
        if (e[2] === 'spike') { add(s, -50); g.tvRt({ k: 'ouch', id: p.id }); return g.padRt(p, { k: 'pt', i: e[1], n: -50 }); } s.hits++;
        if (e[2] === 'face') { const q = of.get(s.who[v]); add(q, -30); add(s, 40); g.tvRt({ k: 'bonk', id: p.id, to: q.p.id }); g.padRt(q.p, { k: 'robbed', by: p.name }); return g.padRt(p, { k: 'pt', i: e[1], n: 40 }); }
        const x = e[2] === 'gold' ? 80 : 15 + Math.round(left * 5) * 5; add(s, x); g.padRt(p, { k: 'pt', i: e[1], n: x });
      }, tick: () => { const from = r2((performance.now() - t0) / 1000); for (const p of ps) if (p.view?.type === 'moles') p.view.from = from; if (dirty) { dirty = false; g.tvRt({ k: 'n', n: view.n }); } } }); // quien vuelve a entrar sigue por donde va el juego
      const l = rankBy(st.filter((s) => !s.p.gone && s.pts), (s) => -s.pts).map((q) => q.map((s) => s.p)), w = l[0] || []; if (st.length === 1) g.award(st[0].p, Math.min(1000, st[0].pts)); else g.awardRank(l);
      await g.show({ ...view, over: true, win: w[0]?.id, hits: st.map((s) => s.hits) }, 4000, (p) => ({ type: 'wait', title: w.includes(p) ? '¡Martillo de oro!' : `${of.get(p)?.hits || 0} topos`, sub: 'Mira la tele', ok: w.includes(p) })); await g.board();
    }
  },
};

// ---------- ¡Manotazo! ----------
const TINTS = ['#FF5D5D', '#4C9BFF', '#FFC91F', '#2FBF71'], THINGS = [...THROWS, 'balloon', 'plush'];
export const snap = {
  id: 'snap', name: '¡Manotazo!', min: 2, tag: 'Reflejos', kids: true,
  pitch: 'Cartas una tras otra. Cuando salgan dos iguales seguidas, ¡manotazo!',
  how: ['La tele va sacando cartas, cada vez más deprisa.', 'Si la carta es igual que la anterior, toca el móvil antes que nadie.', 'Mismo dibujo y mismo color. Si tocas cuando no es, pagas.'],
  async run(g) {
    const goal = g.len(6, 9, 14), st = g.active.map((p) => ({ p, pts: 0, wins: 0, bad: 0 })), of = new Map(st.map((s) => [s.p, s])), view = { type: 'snap', ids: st.map((s) => s.p.id), n: st.map(() => 0), card: null, left: goal }, pad = { type: 'tap', label: '¡Manotazo!', art: 'snap' }, draw = () => [sample(THINGS), sample(TINTS)];
    await g.countdown(view, { ...pad, label: 'Espera a que haya dos iguales' }); g.pads(pad); let was = draw(), turn = 0, made = 0, since = 0, taps = [], open = false;
    const same = (a, b) => a[0] === b[0] && a[1] === b[1], input = (p, v) => {
      const s = of.get(p); if (v !== 'tap' || !s) return; if (open) { if (!taps.some((x) => x.s === s)) { taps.push({ s, t: g.when(p) }); g.tvRt({ k: 'slap', id: p.id }); } return; }
      if (s.block === turn) return; s.block = turn; const x = Math.min(100, s.pts); s.pts -= x; s.bad++; view.n[st.indexOf(s)] = s.pts; g.tvRt({ k: 'wrong', id: p.id, n: view.n }); g.padRt(p, { k: 'no' });
    };
    view.card = was; view.turn = turn; g.tv(view); await g.wait(1100, { input });
    while (made < goal && st.filter((s) => on(s.p)).length > (st.length > 1 ? 1 : 0)) {
      turn++; since++; let c; if (since > 2 && Math.random() < 0.2 + since * 0.07) c = [...was]; else do c = Math.random() < 0.45 ? (Math.random() < 0.5 ? [was[0], sample(TINTS)] : [sample(THINGS), was[1]]) : draw(); while (same(c, was));
      const hit = same(c, was); view.card = c; view.turn = turn; was = c; if (!hit) { g.tv(view); await g.wait(Math.max(g.kids ? 850 : 560, (g.kids ? 1500 : 1150) - turn * 11), { input }); continue; }
      taps = []; open = true; since = 0; made++; view.left = goal - made; const t0 = performance.now(); g.tv(view); await g.wait(1500, { input, presence: () => {}, hz: 20, tick: () => taps.length >= st.filter((s) => on(s.p)).length }); open = false;
      taps.sort((a, b) => a.t - b.t); taps.forEach((x, i) => { const n = [300, 200, 150, 100, 80, 60, 50, 40, 30, 20][i]; x.s.pts += n; if (!i) x.s.wins++; }); view.n = st.map((s) => s.pts);
      await g.show({ ...view, order: taps.slice(0, 5).map((x) => [x.s.p.id, Math.max(1, Math.round((x.t - t0) * g.room.speed))]) }, 2600); g.pads(pad); was = draw(); view.card = was; turn++; view.turn = turn; g.tv(view); await g.wait(1100, { input });
    }
    const l = rankBy(st.filter((s) => !s.p.gone && s.pts), (s) => -s.pts).map((q) => q.map((s) => s.p)), w = l[0] || []; g.awardRank(l); const hasty = [...st].sort((a, b) => b.bad - a.bad)[0]; if (hasty.bad > 2) g.medal(hasty.p, 'Mano larga', `${hasty.bad} manotazos al aire`, 'snap');
    await g.show({ ...view, card: null, over: true, win: w[0]?.id }, 3800, (p) => ({ type: 'wait', title: w.includes(p) ? '¡Manos de rayo!' : `${of.get(p)?.wins || 0} manotazos ganados`, sub: 'Mira la tele', ok: w.includes(p) })); await g.board();
  },
};

// ---------- Color traidor y Del 1 al 25: cada cual a su ritmo en el móvil ----------
/** Carrera de aciertos: `make()` da la ficha del mando y `ok(i, v)` dice si la respuesta número `i` es buena. */
async function sprint(g, { goal, make, ok, ms, slow, word }) {
  const st = g.active.map((p) => ({ p, n: 0, hold: 0, t: 0 })), of = new Map(st.map((s) => [s.p, s])), fin = [], view = { type: 'lanes', ids: st.map((s) => s.p.id), n: st.map(() => 0), goal, word };
  await g.countdown(view, { ...make(), wait: true }); g.pads(make()); g.tv(view, ms); const t0 = performance.now(); let dirty = false, grace = null;
  await g.live({ ms, hz: 12, input: (p, v) => {
    const s = of.get(p); if (!s || s.n >= goal || !v || v.i !== s.n) return; const now = (g.when(p, false) - t0) / 1000 * g.room.speed; if (now < s.hold - 0.12) return g.padRt(p, { k: 'at', i: s.n });
    if (!ok(s.n, v.v)) { s.hold = now + slow; g.tvRt({ k: 'slip', id: p.id }); return; } s.n++; s.t = now; if (p.view && 'at' in p.view) p.view.at = s.n; view.n[st.indexOf(s)] = s.n; dirty = true;
    if (s.n === goal) { fin.push(s); fin.sort((a, b) => a.t - b.t); g.tvRt({ k: 'fin', id: p.id, s: s.t.toFixed(1) }); g.pad(p, { type: 'wait', title: `${es(s.t.toFixed(2))} s`, sub: `${fin.indexOf(s) + 1}.º en acabar`, ok: true, buzz: true }); }
  }, tick: (dt) => { if (dirty) { dirty = false; g.tvRt({ k: 'n', n: view.n }); } if (fin.length && grace === null) grace = 14; if (grace !== null) grace -= dt; return st.every((s) => s.n >= goal || !on(s.p)) || (grace !== null && grace < 0); } });
  const l = rankBy(st.filter((s) => !s.p.gone && s.n), (s) => -s.n * 1e4 + s.t).map((q) => q.map((s) => s.p)), w = l[0] || []; if (st.length === 1) g.award(st[0].p, st[0].n / goal * 500 + (st[0].n === goal ? 500 * clamp(1.6 - st[0].t / (ms / 1000) * 2, 0, 1) : 0)); else g.awardRank(l);
  await g.show({ ...view, over: true, win: w[0]?.id, s: st.map((s) => (s.n === goal ? es(s.t.toFixed(1)) : null)) }, 3800, (p) => ({ type: 'wait', title: w.includes(p) ? '¡Dedos de fuego!' : of.get(p)?.n >= goal ? `${es(of.get(p).t.toFixed(2))} s` : `${of.get(p)?.n || 0} de ${goal}`, sub: 'Mira la tele', ok: w.includes(p) })); return fin[0];
}
export const INKS = [['rojo', '#E5383B'], ['azul', '#2F7DF0'], ['verde', '#1FA35B'], ['amarillo', '#F0B400']];
export const stroop = {
  id: 'stroop', name: 'Color traidor', min: 1, tag: 'Reflejos', kids: true,
  pitch: 'Pone rojo, pero está en azul. ¿Qué tocas? Tu cerebro se va a enfadar.',
  how: ['Sale una palabra pintada de otro color.', 'Toca el color de la tinta, no lo que pone.', 'Ojo, que a ratos cambia: cuando diga «Lo que pone», toca lo que pone.'],
  async run(g) {
    const n = g.len(1, 2, 3); for (let r = 0; r < n; r++) {
      g.round = n > 1 ? [r + 1, n] : null; const goal = g.kids ? 16 : 26, seq = []; let last = -1; for (let i = 0; i < goal; i++) { let w = int(0, 3), k; do k = int(0, 3); while (k === w); const m = !g.kids && i > 9 && Math.floor(i / 5) % 2 ? 1 : 0; if ((m ? w : k) === last && Math.random() < 0.7) [w, k] = [k, w]; last = m ? w : k; seq.push([w, k, m]); }
      await sprint(g, { goal, ms: 60000, slow: 1, word: 'colores', make: () => ({ type: 'stroop', seq, inks: INKS, at: 0 }), ok: (i, v) => v === (seq[i][2] ? seq[i][0] : seq[i][1]) }); await g.board();
    }
  },
};
export const upto = {
  id: 'upto', name: 'Del 1 al 25', min: 1, tag: 'Reflejos', kids: true,
  pitch: 'Veinticinco números revueltos y un dedo con prisa.',
  how: ['En tu móvil hay números desordenados.', 'Tócalos en orden, del más bajo al más alto.', 'En la segunda ronda se cuenta hacia atrás. Gana quien antes acabe.'],
  async run(g) {
    const n = g.len(1, 2, 3), side = g.kids ? 4 : 5, goal = side * side; for (let r = 0; r < n; r++) {
      g.round = n > 1 ? [r + 1, n] : null; const cells = shuffle(Array.from({ length: goal }, (_, i) => i + 1)), back = r % 2 === 1; const best = await sprint(g, { goal, ms: 90000, slow: 0.35, word: back ? 'hacia atrás' : 'números', make: () => ({ type: 'upto', cells, side, back, at: 0 }), ok: (i, v) => v === (back ? goal - i : i + 1) });
      if (best && !back && !g.kids) await g.record(best.p, r2(goal / best.t), 'números por segundo'); await g.board();
    }
  },
};

// ---------- Corte perfecto ----------
const polar = (f, n = 72) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, r = f(a); return [r1(50 + Math.cos(a) * r), r1(50 + Math.sin(a) * r)]; });
export const FOODS = [
  { name: 'Una pizza', c: '#F2B84B', d: 'pizza', p: polar(() => 42) },
  { name: 'Una pera', c: '#B7D34B', d: 'seed', p: polar((a) => 30 + 11 * Math.sin(a) - 5 * Math.cos(2 * a) + 2 * Math.cos(a)) },
  { name: 'Una sandía', c: '#FF5D6E', d: 'melon', p: [...Array.from({ length: 37 }, (_, i) => [r1(50 + Math.cos(i / 36 * Math.PI) * 46), r1(26 + Math.sin(i / 36 * Math.PI) * 48)])] },
  { name: 'Un corazón de chocolate', c: '#8A5A3C', d: '', p: Array.from({ length: 72 }, (_, i) => { const t = i / 72 * Math.PI * 2; return [r1(50 + 2.6 * 16 * Math.sin(t) ** 3), r1(46 - 2.6 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)))]; }) },
  { name: 'Un huevo frito', c: '#FFFFFF', d: 'egg', p: polar((a) => 36 + 5 * Math.sin(3 * a + 1) + 3 * Math.cos(5 * a)) },
  { name: 'Un pez', c: '#5CB8E6', d: 'fish', p: [[4, 50], [16, 34], [34, 26], [54, 28], [70, 42], [92, 24], [87, 50], [92, 76], [70, 58], [54, 72], [34, 74], [16, 66]] },
  { name: 'Un calcetín', c: '#FF83C0', d: '', p: [[34, 4], [64, 4], [64, 50], [86, 66], [92, 82], [82, 94], [62, 94], [36, 76], [32, 60]] },
  { name: 'Una estrella', c: '#FFC91F', d: '', p: Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 20 : 47; return [r1(50 + Math.cos(a) * r), r1(52 + Math.sin(a) * r)]; }) },
];
const area = (p) => Math.abs(p.reduce((s, [x, y], i) => { const [u, w] = p[(i + 1) % p.length]; return s + x * w - u * y; }, 0)) / 2;
/** Qué parte queda a un lado de la recta que pasa por `a` y `b`, de 0 a 1. */
export function share(poly, a, b) {
  const nx = b[1] - a[1], ny = a[0] - b[0], side = (p) => (p[0] - a[0]) * nx + (p[1] - a[1]) * ny; const out = []; // el trozo de polígono que queda a un lado
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], s = side(p), t = side(q); if (s >= 0) out.push(p); if ((s > 0 && t < 0) || (s < 0 && t > 0)) { const k = s / (s - t); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); } }
  return out.length > 2 ? area(out) / area(poly) : 0;
}
const PARTS = [[0.5, 'por la mitad'], [0.5, 'por la mitad'], [1 / 3, 'para que quede un tercio'], [0.25, 'para que quede un cuarto'], [0.1, 'para que quede una décima parte']];
export const slice = {
  id: 'slice', name: 'Corte perfecto', min: 1, tag: 'Habilidad', kids: true,
  pitch: 'Un corte limpio, dos trozos iguales. O eso dirás tú.',
  how: ['En tu móvil sale algo que hay que cortar.', 'Pasa el dedo de lado a lado, como un cuchillo.', 'La tele pesa los trozos. Gana quien más se acerque a lo que pide.'],
  async run(g) {
    const n = g.len(3, 5, 7), foods = g.deal('slice', FOODS, Math.min(n, FOODS.length)); let sure = null;
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const f = foods[r % foods.length], [part, text] = g.kids ? PARTS[0] : PARTS[r < 2 ? r : 2 + (r - 2) % 3], turn = f.d === 'melon' ? 0 : rnd(-0.6, 0.6), poly = f.p.map(([x, y]) => [r1(50 + (x - 50) * Math.cos(turn) - (y - 50) * Math.sin(turn)), r1(50 + (x - 50) * Math.sin(turn) + (y - 50) * Math.cos(turn))]), shape = { poly, c: f.c, d: f.d, turn: r1(turn * 57.2958) }, ask = `${f.name}, ${text}`;
      const num2 = (q) => Array.isArray(q) && q.length === 2 && q.every((x) => Number.isFinite(x) && x > -80 && x < 180), got = await g.ask({ ms: 14000, tv: { type: 'slice', ...shape, text: ask }, pad: { type: 'slice', ...shape, title: ask }, sent: 'Cortado', check: (p, v) => { if (!v || !num2(v.a) || !num2(v.b) || Math.hypot(v.a[0] - v.b[0], v.a[1] - v.b[1]) < 12) return null; const s = share(poly, v.a, v.b); return s > 0.004 && s < 0.996 ? { v: { a: v.a.map(r1), b: v.b.map(r1), s } } : null; } });
      const res = [...got].map(([id, a]) => { const m = Math.min(a.v.s, 1 - a.v.s), off = Math.abs(m - part) * 100; return { id, a: a.v.a, b: a.v.b, pc: r1(m * 100), off, pts: Math.round((Math.max(0, 1000 - off * 38) + (off < 4 ? 150 * a.left : 0)) / 10) * 10 }; }).sort((a, b) => a.off - b.off);
      for (const x of res) g.award(g.players.find((p) => p.id === x.id), x.pts); if (res[0] && (!sure || res[0].off < sure.off)) sure = res[0];
      await g.show({ type: 'slice', ...shape, text: ask, over: true, part: r1(part * 100), cuts: res.map(({ id, a, b, pc, pts }) => ({ id, a, b, pc, pts })) }, 5600 + res.length * 250, (p) => { const x = res.find((q) => q.id === p.id); return { type: 'wait', title: x ? `${es(x.pc)} %` : 'Sin cortar', sub: x ? `+${x.pts}. Buscábamos ${es(r1(part * 100))} %` : 'Se ha enfriado', ok: x && x.off < 5, bad: !x || x.off > 15 }; }); if (r % 2 || r === n - 1) await g.board();
    }
    if (sure && sure.off < 1.5) g.medal(g.players.find((p) => p.id === sure.id), 'Pulso de cirugía', `Un corte a ${es(r1(sure.off))} puntos de clavarlo`, 'slice');
  },
};

// ---------- Círculo perfecto ----------
/** Nota de 0 a 100 de un trazo: lo redondo que es, si se cierra y si da la vuelta entera. */
export function roundness(pts) {
  const n = pts.length; if (n < 12) return 0; let mx = 0, my = 0; for (const [x, y] of pts) { mx += x / n; my += y / n; }
  let uu = 0, uv = 0, vv = 0, a = 0, b = 0; for (const [x, y] of pts) { const u = x - mx, v = y - my, q = (u * u + v * v) / 2; uu += u * u; uv += u * v; vv += v * v; a += u * q; b += v * q; } // el círculo que mejor encaja: pasarse un poco al cerrar no mueve el centro
  const det = uu * vv - uv * uv; if (Math.abs(det) < 1e-6 * uu * uu + 1e-9) return 0; const cx = mx + (a * vv - b * uv) / det, cy = my + (b * uu - a * uv) / det, rs = pts.map((p) => Math.hypot(p[0] - cx, p[1] - cy)), mean = rs.reduce((x, y) => x + y, 0) / n; if (mean < 6 || mean > 80) return 0;
  const at = (p) => Math.atan2(p[1] - cy, p[0] - cx), dev = Math.sqrt(rs.reduce((x, r) => x + (r - mean) ** 2, 0) / n) / mean, miss = 1 - new Set(pts.map((p) => Math.floor((at(p) + Math.PI) / (Math.PI * 2) * 23.999))).size / 24, gap = Math.max(0, Math.min(...pts.slice(-Math.ceil(n / 3)).map((p) => Math.hypot(pts[0][0] - p[0], pts[0][1] - p[1]))) / mean - 0.1);
  let turn = 0; for (let i = 1; i < n; i++) { const d = at(pts[i]) - at(pts[i - 1]); turn += Math.atan2(Math.sin(d), Math.cos(d)); } const over = Math.max(0, Math.abs(turn) / (Math.PI * 2) - 1.2);
  return Math.round(clamp(100 - dev * 260 - gap * 14 - miss * 90 - over * 30, 0, 100) * 10) / 10;
}
const TASKS = [['Un círculo perfecto', 'De un solo trazo y sin levantar el dedo'], ['Con la otra mano', 'La que no usas ni para rascarte'], ['Con los ojos cerrados', 'Mirad a quien haga trampas'], ['Con el móvil al revés', 'Dadle media vuelta'], ['Con el pulgar', 'Y sujetando el móvil con la misma mano'], ['Con la nariz', 'Limpiad la pantalla después']];
export const circle = {
  id: 'circle', name: 'Círculo perfecto', min: 1, tag: 'Habilidad', kids: true,
  pitch: 'Dibuja un círculo de un trazo. La tele le pone nota, y no es amable.',
  how: ['Dibuja un círculo en tu móvil, de un solo trazo.', 'Al levantar el dedo, ya está enviado. No hay goma.', 'La tele te pone nota, de cero a cien. Luego se complica.'],
  async run(g) {
    const n = g.len(3, 4, 6), tasks = [TASKS[0], ...shuffle(TASKS.slice(1))]; let top = null;
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const [title, sub] = tasks[r % tasks.length];
      const got = await g.ask({ ms: 15000, tv: { type: 'circles', title, sub }, pad: { type: 'circle', title, sub }, sent: 'A ver qué nota saca', check: (p, v) => { if (!Array.isArray(v) || v.length < 8 || v.length > 400 || v.length % 2 || !v.every((x) => Number.isFinite(x) && x >= 0 && x <= 100)) return null; const pts = []; for (let i = 0; i < v.length; i += 2) pts.push([v[i], v[i + 1]]); return { v: { pts: v.map(r1), s: roundness(pts) } }; } });
      const res = [...got].map(([id, a]) => ({ id, d: a.v.pts, s: a.v.s, pts: Math.round(Math.max(20, (a.v.s - 40) / 60 * 1000 + (a.v.s > 85 ? 100 * a.left : 0)) / 10) * 10 })).sort((a, b) => b.s - a.s); for (const x of res) g.award(g.players.find((p) => p.id === x.id), x.pts); if (res[0] && (!top || res[0].s > top.s)) top = res[0];
      await g.show({ type: 'circles', title, over: true, list: res }, 5200 + res.length * 250, (p) => { const x = res.find((q) => q.id === p.id); return { type: 'wait', title: x ? `${es(x.s)} de 100` : 'Hoja en blanco', sub: x ? `+${x.pts}` : 'Eso es arte moderno', ok: x && x.s > 85, bad: !x || x.s < 55 }; }); if (r % 2 || r === n - 1) await g.board();
    }
    if (top && top.s > 93) g.medal(g.players.find((p) => p.id === top.id), 'Compás humano', `Un círculo de ${es(top.s)}`, 'circle');
  },
};

// ---------- La grúa ----------
const TOYS = { big: [100, 0.095], mid: [150, 0.07], gold: [300, 0.044] };
export const crane = {
  id: 'crane', name: 'La grúa', min: 1, tag: 'Habilidad', kids: true,
  pitch: 'La máquina de peluches de la feria. Sin gastar monedas, pero con la misma rabia.',
  how: ['Tu gancho va de un lado a otro en la tele.', 'Toca el móvil para bajarlo justo encima de un peluche.', 'Si lo coges torcido, se resbala. El dorado es pequeño y vale el triple.'],
  async run(g) {
    const n = g.len(1, 2, 3), ms = 40000;
    for (let r = 0; r < n; r++) {
      g.round = n > 1 ? [r + 1, n] : null; const pile = () => shuffle(['big', 'big', 'mid', 'gold']).map((k, i) => [r2(0.14 + i * 0.24 + rnd(-0.03, 0.03)), k]), st = g.active.map((p, i) => ({ p, toys: pile(), t: i * 0.7, w: g.kids ? 1.25 : 1.7, x: 0.5, y: 0, s: 'go', at: 0, has: -1, slip: false, pts: 0, n: 0, slips: 0 })), of = new Map(st.map((s) => [s.p, s]));
      const pose = () => st.map((s) => [r2(s.x), r2(s.y), s.has]), view = { type: 'cranes', ids: st.map((s) => s.p.id), toys: st.map((s) => s.toys), n: st.map(() => 0), f: pose() }, pad = { type: 'tap', label: '¡Baja!', art: 'crane' }, sweep = (s, t = s.t) => 0.5 + 0.44 * Math.sin(t * s.w);
      await g.countdown(view, { ...pad, label: 'Busca tu gancho en la tele' }); g.pads(pad); g.tv(view, ms);
      await g.live({ ms, hz: 30, input: (p, v) => { const s = of.get(p); if (v !== 'tap' || !s || s.s !== 'go') return; s.x = sweep(s, s.t - g.lag(p) / 1000 * g.room.speed); s.s = 'down'; s.at = 0; g.tvRt({ k: 'drop', id: p.id }); }, tick: (dt) => {
        for (const [i, s] of st.entries()) {
          s.at += dt; if (s.s === 'go') { s.t += dt; s.x = sweep(s); s.y = 0; continue; }
          if (s.s === 'down') { s.y = Math.min(1, s.at / 0.42); if (s.y < 1) continue; const l = s.toys.map(([x, k], j) => [Math.abs(x - s.x) / TOYS[k][1], j]).filter(([, j]) => s.toys[j][1]).sort((a, b) => a[0] - b[0])[0]; s.has = l && l[0] < 1.9 ? l[1] : -1; s.slip = l?.[0] > 1; s.s = 'up'; s.at = 0; continue; }
          s.y = Math.max(0, 1 - s.at / 0.75); if (s.has >= 0 && s.slip && s.y < 0.45) { s.toys[s.has] = [r2(clamp(s.x + rnd(-0.06, 0.06), 0.08, 0.92)), s.toys[s.has][1]]; s.has = -1; s.slips++; g.tvRt({ k: 'slip', id: s.p.id, toys: s.toys, i }); g.padRt(s.p, { k: 'no' }); }
          if (s.y > 0) continue; if (s.has >= 0) { const k = s.toys[s.has][1], pts = TOYS[k][0]; s.pts += pts; s.n++; s.toys.splice(s.has, 1); if (!s.toys.length) s.toys.push(...pile()); s.w *= 1.1; view.n[i] = s.pts; g.tvRt({ k: 'got', id: s.p.id, i, toy: k, n: s.pts, toys: s.toys }); g.padRt(s.p, { k: 'floor', n: s.n, sharp: true, toy: 1 }); } s.has = -1; s.s = 'go'; s.at = 0;
        } g.tvRt({ k: 'f', f: pose() });
      } });
      const l = rankBy(st.filter((s) => !s.p.gone && s.pts), (s) => -s.pts).map((q) => q.map((s) => s.p)), w = l[0] || []; if (st.length === 1) g.award(st[0].p, Math.min(1000, st[0].pts)); else g.awardRank(l); const sad = [...st].sort((a, b) => b.slips - a.slips)[0]; if (sad.slips > 2) g.medal(sad.p, 'Manos de mantequilla', `Se le resbalaron ${sad.slips} peluches`, 'crane');
      await g.show({ ...view, toys: st.map((s) => s.toys), f: st.map(() => [0.5, 0, -1]), over: true, win: w[0]?.id }, 4000, (p) => ({ type: 'wait', title: w.includes(p) ? '¡La feria es tuya!' : `${of.get(p)?.n || 0} ${of.get(p)?.n === 1 ? 'peluche' : 'peluches'}`, sub: 'Mira la tele', ok: w.includes(p) })); await g.board();
    }
  },
};

// ---------- Alunizaje ----------
const WORLDS = [['La Luna', 10], ['Marte', 14], ['Júpiter', 20], ['El Sol, de noche', 26]];
export const lander = {
  id: 'lander', name: 'Alunizaje', min: 1, tag: 'Habilidad', kids: true,
  pitch: 'Posa la nave con suavidad. O haz un cráter con tu nombre.',
  how: ['Tu nave cae sola. Mantén pulsado para encender el motor.', 'Toca el suelo despacio, con la barra en verde, o te estrellas.', 'El combustible se acaba. Y cuanto antes te poses, más puntos.'],
  async run(g) {
    const n = g.len(2, 3, 4);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const [name, grav] = WORLDS[r], push = grav * 2.1, limit = g.kids ? 19 : 13, tank = Math.sqrt(200 / grav) * (g.kids ? 1.7 : 1.15), st = g.active.map((p) => ({ p, y: 100, v: -6, fire: false, fuel: tank, end: '', t: 0, hit: 0 })), of = new Map(st.map((s) => [s.p, s]));
      const pose = () => st.map((s) => [r1(s.y), r1(s.v), r2(s.fuel / tank), s.fire && s.fuel > 0 && !s.end ? 1 : 0]), view = { type: 'moon', ids: st.map((s) => s.p.id), world: name, i: r, limit, f: pose(), end: {} }, pad = { type: 'hold', hint: 'Mantén pulsado para frenar', plain: true };
      await g.countdown(view, { ...pad, hint: 'Prepara el dedo…', wait: true }); g.pads(pad); g.tv(view, 30000); let time = 0;
      await g.live({ ms: 30000, hz: 30, input: (p, v) => { const s = of.get(p); if (s && !s.end) s.fire = v === 1; }, tick: (dt) => {
        time += dt; for (const s of st) { if (s.end) continue; if (!on(s.p)) s.fire = false; const burn = s.fire && s.fuel > 0; if (burn) s.fuel -= dt; s.v += (burn ? push - grav : -grav) * dt; s.y += s.v * dt; if (s.y > 104) { s.y = 104; s.v = Math.min(0, s.v); }
          if (s.y <= 0) { s.y = 0; s.hit = -s.v; s.t = time; s.end = s.hit > limit ? 'boom' : 'ok'; s.v = 0; view.end[s.p.id] = s.end; g.tvRt({ k: 'down', id: s.p.id, end: s.end, v: r1(s.hit) }); g.pad(s.p, { type: 'wait', title: s.end === 'ok' ? (s.hit < limit * 0.4 ? '¡Como una pluma!' : '¡Posada!') : '¡Cráter!', sub: s.end === 'ok' ? 'A plantar la bandera' : 'Demasiada prisa', ok: s.end === 'ok', bad: s.end !== 'ok', buzz: s.end !== 'ok' }); } }
        g.tvRt({ k: 'f', f: pose() }); return st.every((s) => s.end);
      } });
      const good = st.filter((s) => s.end === 'ok' && !s.p.gone), fast = Math.min(...good.map((s) => s.t)); for (const s of good) { s.pts = Math.round((400 + 300 * (1 - s.hit / limit) + 300 * clamp(1 - (s.t / fast - 1) * 1.4, 0, 1)) / 10) * 10; g.award(s.p, s.pts); } const win = [...good].sort((a, b) => b.pts - a.pts)[0];
      await g.show({ ...view, f: pose(), over: true, win: win?.p.id, pts: Object.fromEntries(good.map((s) => [s.p.id, s.pts])) }, 4200, (p) => { const s = of.get(p); return { type: 'wait', title: s?.pts ? `+${s.pts}` : 'Se busca piloto', sub: 'Mira la tele', ok: !!s?.pts, bad: !s?.pts }; }); if (r % 2 || r === n - 1) await g.board();
    }
  },
};

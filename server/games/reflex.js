import { COLORS } from '../palette.js';
import { rnd, int, sample, shuffle, rankBy, RANK_POINTS } from '../stage.js';

const TRAPS = [['¡Azul!', '#4C9BFF'], ['¡Casi!', '#FFC91F'], ['¡Pato!', '#FF9330'], ['¡Todavía no!', '#FF5D5D'], ['¡Berde!', '#A583FF'], ['¡Pera!', '#FF83C0']];

export const reflex = {
  id: 'reflex', name: 'Semáforo', min: 1, tag: 'Reflejos', kids: true,
  pitch: 'Toca cuando la tele se ponga en verde. Ni antes, ni después.',
  how: ['Todo el móvil es un botón.', 'Tócalo en cuanto la tele se ponga VERDE.', 'Ojo con las trampas: quien toque antes de tiempo queda fuera de la ronda.'],
  async run(g) {
    const n = g.len(4, 6, 9);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n];
      const early = new Set(); const hits = new Map();
      let go = 0;
      const input = (p, v) => {
        if (v !== 'tap' || early.has(p.id) || hits.has(p.id)) return;
        if (!go) { early.add(p.id); g.tvRt({ k: 'early', id: p.id }); return g.pad(p, { type: 'wait', title: '¡Demasiado pronto!', sub: 'Fuera de esta ronda', bad: true, buzz: true }); }
        const t = Math.max(1, Math.round(g.when(p) - go));
        hits.set(p.id, t); g.tvRt({ k: 'hit', id: p.id, ms: t });
        g.pad(p, { type: 'wait', title: `${t} ms`, sub: '¡Buen dedo!', ok: true });
        if (all()) g.cur?.end();
      };
      const all = () => g.online.every((p) => early.has(p.id) || hits.has(p.id));
      const presence = () => { if (go && all()) g.cur?.end(); };
      g.pads({ type: 'tap', label: 'Espera al verde', art: 'reflex' });
      const signal = async (label, bg, ms) => { g.tv({ type: 'light', label, bg, early: [...early], hits: [] }); await g.wait(ms, { input, presence }); };
      await signal('Espera…', '#15151F', rnd(1500, 4000));
      const traps = Math.random() < 0.25 ? 0 : int(1, g.kids ? 1 : 3);
      for (const [label, bg] of shuffle(TRAPS).slice(0, traps)) {
        await signal(label, bg, rnd(700, 1300));
        await signal('Espera…', '#15151F', rnd(800, 3000));
      }
      if (g.online.some((p) => !early.has(p.id))) {
        go = performance.now();
        await signal('¡Ya!', '#2FBF71', 3000);
      }
      const groups = rankBy(g.active.filter((p) => hits.has(p.id)), (p) => hits.get(p.id));
      g.awardRank(groups);
      await g.board(4000);
    }
  },
};

export const stop = {
  id: 'stop', name: 'Crono ciego', min: 1, tag: 'Reflejos', kids: true,
  pitch: 'Para el reloj en el segundo exacto… sin ver el reloj.',
  how: ['La tele marca un tiempo objetivo y arranca el crono.', 'A los pocos segundos, el crono se esconde.', 'Toca el móvil justo cuando creas que llega al objetivo.'],
  async run(g) {
    const n = g.len(3, 5, 7);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n];
      const goal = int(5, g.kids ? 8 : 14);
      const hits = new Map();
      g.pads({ type: 'wait', title: `Objetivo: ${goal} segundos`, sub: 'Prepárate' });
      await g.show({ type: 'clock', goal, state: 'ready' }, 3500);
      const t0 = performance.now();
      const speed = g.room.speed;
      const all = () => { if (hits.size && g.online.every((p) => hits.has(p.id))) g.cur?.end(); };
      g.pads({ type: 'tap', label: `Para en ${goal}`, art: 'stop' });
      const view = { type: 'clock', goal, state: 'run', hide: 2.5, need: g.active.map((p) => p.id), done: [] };
      g.tv(view);
      await g.live({
        ms: (goal + 5) * 1000, hz: 5, presence: all,
        tick: () => { view.elapsed = (performance.now() - t0) / 1000 * speed; },
        input: (p, v) => {
          if (v !== 'tap' || hits.has(p.id)) return;
          hits.set(p.id, Math.round((g.when(p) - t0) * speed) / 1000);
          view.done.push(p.id); g.tvRt({ k: 'done', ids: view.done });
          g.pad(p, { type: 'wait', title: '¡Parado!', sub: '¿Habrás clavado el tiempo?', ok: true });
          all();
        },
      });
      const who = g.active.filter((p) => hits.has(p.id));
      const groups = rankBy(who, (p) => Math.round(Math.abs(hits.get(p.id) - goal) * 100));
      g.awardRank(groups);
      const answers = groups.flat().map((p) => ({ id: p.id, text: hits.get(p.id).toFixed(2).replace('.', ',') + ' s', good: Math.abs(hits.get(p.id) - goal) < 0.1, gain: g.gains.get(p.id) || 0 }));
      await g.show({ type: 'numbers', text: 'El objetivo era…', value: String(goal), unit: 'segundos', answers }, 6000,
        (p) => ({ type: 'wait', title: hits.has(p.id) ? `${hits.get(p.id).toFixed(2).replace('.', ',')} s` : 'No has parado', sub: `Objetivo: ${goal} s` }));
      g.gains.clear();
    }
  },
};

export const memory = {
  id: 'memory', name: 'Simón', min: 1, tag: 'Reflejos', kids: true,
  pitch: 'Memoriza la secuencia de colores y repítela en el móvil.',
  how: ['La tele enciende los colores en orden.', 'Repite la secuencia en tu móvil.', 'Cada ronda es más larga. Dos fallos y fuera.'],
  async run(g) {
    const fails = new Map(g.players.map((p) => [p.id, 0]));
    const alive = () => g.active.filter((p) => fails.get(p.id) < 2);
    const start = g.kids ? 2 : 3, max = start + g.len(5, 7, 10);
    for (let n = start; n < max && alive().some((p) => p.connected); n++) {
      g.round = [n - start + 1, max - start];
      const seq = [];
      while (seq.length < n) { const c = int(0, 3); if (seq.length < 2 || seq.at(-1) !== c || seq.at(-2) !== c) seq.push(c); }
      const step = Math.max(330, 700 - n * 35);
      g.pads((p) => (fails.get(p.id) < 2 ? { type: 'wait', title: 'Memoriza', sub: 'Mira la tele' } : { type: 'wait', title: 'Eliminado', sub: 'Dos fallos: a mirar' }));
      await g.show({ type: 'simon', seq, step: step / g.room.speed, play: true }, 1000 + n * step + 300);
      const got = await g.ask({
        ms: 6000 + n * 1400, who: alive(), tv: { type: 'simon', seq: [], len: n },
        pad: { type: 'simon', len: n }, others: { type: 'wait', title: 'Eliminado', sub: 'Mira la tele' },
        check: (p, v) => Array.isArray(v) && v.length <= n && { v }, sent: '¿Estará bien?',
      });
      const ok = (p) => got.get(p.id)?.v.join() === seq.join();
      const played = alive();
      g.race(got, (id) => played.some((p) => p.id === id && ok(p)), { base: n * 100, top: n * 50 }); for (const p of played) if (!ok(p)) { fails.set(p.id, fails.get(p.id) + 1); }
      await g.show({ type: 'simon', seq, all: true, good: played.filter(ok).map((p) => p.id), bad: played.filter((p) => !ok(p)).map((p) => p.id), out: g.active.filter((p) => fails.get(p.id) >= 2).map((p) => p.id) }, 3800,
        (p) => (played.includes(p) ? { type: 'wait', title: ok(p) ? '¡Perfecto!' : 'Fallaste', sub: ok(p) ? `+${n * 100}` : fails.get(p.id) < 2 ? 'Te queda una vida' : 'Eliminado', ok: ok(p), bad: !ok(p) } : { type: 'wait', title: 'Eliminado', sub: 'Mira la tele' }));
    }
    g.gains.clear();
  },
};

// Mismo personaje con un único cambio: m = gesto, l = mirada, r = giro en grados, a = silueta.
const PAIRS = [
  [{ m: 'smile' }, { m: 'sad' }], [{ l: -1 }, { l: 1 }], [{ m: 'smile' }, { m: 'wink' }], [{ m: 'sleep' }, { m: 'happy' }],
  [{ a: 5 }, { a: 0 }], [{ a: 2, r: 0 }, { a: 2, r: 180 }], [{ m: 'wow' }, { m: 'smile' }], [{ a: 3 }, { a: 9 }],
  [{ m: 'dizzy' }, { m: 'wow' }], [{ a: 11, r: -14 }, { a: 11, r: 14 }], [{ a: 1 }, { a: 4 }], [{ a: 7 }, { a: 10 }],
];
export const odd = {
  id: 'odd', name: 'El intruso', min: 1, tag: 'Reflejos', kids: true,
  pitch: 'Uno de los dibujos es distinto. Encuéntralo el primero.',
  how: ['En tu móvil aparece una cuadrícula casi igual.', 'Toca el único dibujo diferente.', 'Si fallas, te quedas congelado un segundo.'],
  async run(g) {
    const n = g.len(4, 6, 9);
    const pairs = g.deal('odd', PAIRS, n);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n];
      const skin = { a: int(0, 11), c: sample(COLORS) };
      const [common, rare] = shuffle(pairs[r]).map((v) => ({ ...skin, ...v }));
      const cols = g.kids ? 3 + Math.floor(r / 2) : Math.min(7, 4 + Math.floor(r / 2)), size = cols * (cols + 1);
      const at = new Map(g.players.map((p) => [p.id, int(0, size - 1)]));
      const frozen = new Map(); const found = [];
      await g.show({ type: 'big', title: 'Atención…', sub: 'Mirad cada uno vuestro móvil' }, 1800, { type: 'wait', title: 'Atención…', sub: 'Sale en tu móvil' });
      g.pads((p) => ({ type: 'odd', cols, size, common, rare, at: at.get(p.id) }), g.active);
      const view = { type: 'find', common, rare, found, total: g.active.length, t0: 0 };
      g.tv(view, 25000);
      const t0 = performance.now();
      const all = () => { if (g.online.every((p) => found.some((f) => f.id === p.id))) g.cur?.end(); };
      await g.live({
        ms: 25000, hz: 2, presence: all, tick: () => false,
        input: (p, v) => {
          if (found.some((f) => f.id === p.id) || (frozen.get(p.id) || 0) > performance.now()) return;
          if (v !== at.get(p.id)) { frozen.set(p.id, performance.now() + 900); return g.padRt(p, { k: 'no' }); }
          g.award(p, RANK_POINTS[found.length]);
          const f = { id: p.id, t: Math.round((g.when(p) - t0) / 100) / 10 };
          found.push(f); g.tvRt({ k: 'found', f });
          g.pad(p, { type: 'wait', title: '¡Encontrado!', sub: `Puesto ${found.length}`, ok: true });
          all();
        },
      });
      await g.board(3800);
    }
  },
};

export const balloon = {
  id: 'balloon', name: 'El globo', min: 1, tag: 'Reflejos', kids: true,
  pitch: 'Infla para ganar más… pero si explota, te quedas a cero.',
  how: ['Pulsa INFLAR: cada soplido vale más puntos.', 'Pulsa GUARDAR para asegurarlos.', 'Nadie sabe cuándo explota. Si explota, cero en esta ronda.'],
  async run(g) {
    const n = g.len(3, 5, 7);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n];
      const st = new Map(g.active.map((p) => [p.id, { n: 0, max: int(4, 34), s: 'up' }]));
      const val = (k) => Math.round(k * 20 + k * k * 1.2);
      const view = { type: 'balloons', b: {} };
      for (const [id, s] of st) view.b[id] = { n: 0, v: 0, s: s.s };
      g.tv(view, 22000);
      g.pads({ type: 'duo', v: 0, a: { id: 'pump', label: 'Inflar' }, b: { id: 'bank', label: 'Guardar' } });
      const put = (p) => { const s = st.get(p.id); if (p.view?.type === 'duo') p.view.v = val(s.n); view.b[p.id] = { n: s.n, v: val(s.n), s: s.s }; g.tvRt({ k: 'balloon', id: p.id, b: view.b[p.id] }); };
      const all = () => { if (g.active.every((p) => !p.connected || st.get(p.id)?.s !== 'up')) g.cur?.end(); };
      const bank = (p) => { const s = st.get(p.id); s.s = 'safe'; g.award(p, val(s.n)); put(p); };
      await g.live({
        ms: 22000, hz: 2, presence: all, tick: () => false,
        input: (p, v) => {
          const s = st.get(p.id);
          if (!s || s.s !== 'up') return;
          if (v === 'pump') {
            s.n++;
            if (s.n > s.max) { s.s = 'pop'; put(p); g.pad(p, { type: 'wait', title: '¡PUM!', sub: 'Ha explotado: 0 puntos', bad: true, buzz: true }); all(); } else { put(p); g.padRt(p, { k: 'val', v: val(s.n) }); }
          } else if (v === 'bank' && s.n) { bank(p); g.pad(p, { type: 'wait', title: `+${val(s.n)}`, sub: 'Puntos a salvo', ok: true }); all(); }
        },
      });
      // Se acabó el tiempo: quien no guardó se lleva la mitad.
      for (const p of g.active) { const s = st.get(p.id); if (s?.s === 'up' && s.n) { s.s = 'safe'; g.award(p, val(s.n) / 2); put(p); } }
      await g.wait(1500);
      await g.board(3800);
    }
  },
};

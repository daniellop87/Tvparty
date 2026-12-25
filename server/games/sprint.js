import { rnd, shuffle, clamp } from '../stage.js';

/** Cuenta zancadas válidas: alternando pies y con un ritmo humanamente posible. */
function stepper() {
  const last = new Map();
  return (p, v) => {
    if (v !== 'L' && v !== 'R') return false;
    const now = performance.now(), l = last.get(p.id);
    if (l && (l.v === v || now - l.t < 45)) return false;
    last.set(p.id, { v, t: now });
    return true;
  };
}

export const race = {
  id: 'race', name: 'Carrera loca', icon: '🏃', color: '#1F6B2B', min: 1, tag: 'Acción', kids: true,
  pitch: 'Alterna los pies a toda velocidad hasta la meta.',
  how: ['Pulsa IZQUIERDA y DERECHA alternando.', 'Repetir el mismo pie no sirve de nada.', 'El primero en cruzar la meta gana la carrera.'],
  async run(g) {
    const n = g.len(1, 3, 5), goal = g.kids ? 60 : 90;
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n];
      const pos = new Map(g.active.map((p) => [p.id, 0])); const fin = [];
      const view = { type: 'race', goal, pos: Object.fromEntries(pos), fin };
      await g.countdown(view, { type: 'run', wait: true });
      g.pads({ type: 'run' }); g.tv(view, 40000);
      const step = stepper(); let grace = null, dirty = false;
      await g.live({
        ms: 40000, hz: 15,
        input: (p, v) => {
          if (!pos.has(p.id) || fin.includes(p.id) || !step(p, v)) return;
          pos.set(p.id, pos.get(p.id) + 1); dirty = true;
          if (pos.get(p.id) >= goal) { fin.push(p.id); g.pad(p, { type: 'wait', title: `¡Meta! ${fin.length}.º`, sub: 'Recupera el aliento', ok: true }); }
        },
        tick: (dt) => {
          if (dirty) { view.pos = Object.fromEntries(pos); g.tvRt({ k: 'pos', pos: view.pos, fin }); dirty = false; }
          if (fin.length && grace === null) grace = 8;
          if (grace !== null) grace -= dt;
          return g.online.every((p) => fin.includes(p.id)) || grace < 0;
        },
      });
      const by = (id) => g.players.find((p) => p.id === id);
      const rest = g.active.filter((p) => !fin.includes(p.id) && pos.get(p.id)).sort((a, b) => pos.get(b.id) - pos.get(a.id));
      g.awardRank([...fin.map((id) => [by(id)]), ...rest.map((p) => [p])]);
      await g.wait(1200);
      await g.board();
    }
  },
};

export const teamsOf = (g) => {
  const list = shuffle(g.active); const m = new Map();
  list.forEach((p, i) => m.set(p.id, i % 2));
  return m;
};
export const TEAM = ['Rojos', 'Azules'];

export const tug = {
  id: 'tug', name: 'Tira y afloja', icon: '🪢', color: '#7A3B12', min: 2, tag: 'Acción', kids: true,
  pitch: 'Dos equipos, una cuerda. ¡Tirad todos a la vez!',
  how: ['El móvil te dice tu equipo: rojos o azules.', 'Alterna los dos botones para tirar.', 'Gana el equipo que arrastre al otro. Los equipos cambian cada ronda.'],
  async run(g) {
    const n = g.len(2, 3, 5);
    for (let r = 0; r < n; r++) {
      if (g.active.length < 2) return;
      g.round = [r + 1, n];
      const team = teamsOf(g); const size = [0, 0];
      for (const t of team.values()) size[t]++;
      const view = { type: 'tug', x: 0, teams: Object.fromEntries(team) };
      await g.countdown(view, (p) => ({ type: 'run', wait: true, team: team.get(p.id) }));
      g.pads((p) => ({ type: 'run', team: team.get(p.id), pull: true })); g.tv(view, 25000);
      const step = stepper(); const mine = new Map(); const force = [0, 0]; let x = 0, v = 0;
      await g.live({
        ms: 25000, hz: 20,
        input: (p, val) => { const t = team.get(p.id); if (t === undefined || !step(p, val)) return; force[t] += 1 / size[t]; mine.set(p.id, (mine.get(p.id) || 0) + 1); },
        tick: (dt) => {
          v = v * (1 - 3 * dt) + (force[1] - force[0]) * 9; force[0] = force[1] = 0;
          x = clamp(x + v * dt, -100, 100); view.x = x;
          g.tvRt({ k: 'x', x: Math.round(x * 10) / 10 });
          return Math.abs(x) >= 100;
        },
      });
      const win = Math.abs(x) < 1 ? -1 : x < 0 ? 0 : 1;
      for (const p of g.active) if (team.has(p.id) && mine.get(p.id)) g.award(p, win < 0 ? 400 : team.get(p.id) === win ? 1000 : 200);
      await g.show({ ...view, win, x }, 3500, (p) => ({ type: 'wait', title: win < 0 ? 'Empate' : team.get(p.id) === win ? '¡Habéis ganado!' : 'Habéis perdido', sub: 'Mira la tele', ok: team.get(p.id) === win }));
      await g.board(3500);
    }
  },
};

export const jump = {
  id: 'jump', name: '¡Salta!', icon: '🦘', color: '#0E5E9C', min: 1, tag: 'Acción', kids: true,
  pitch: 'Un solo botón: saltar. Los obstáculos van cada vez más rápido.',
  how: ['Busca tu personaje en la pista.', 'Toca el móvil para saltar los obstáculos.', 'Tienes dos vidas. Gana el último que siga corriendo.'],
  async run(g) {
    const n = g.len(1, 2, 3);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n];
      const ps = g.active;
      const gap = Math.min(14, 110 / ps.length);
      const st = ps.map((p, i) => ({ p, x: 14 + i * gap, y: 0, vy: 0, lives: 2, safe: 0, d: 0 }));
      const of = new Map(st.map((s) => [s.p.id, s]));
      const view = { type: 'runner', ids: ps.map((p) => p.id), xs: st.map((s) => s.x) };
      await g.countdown(view, { type: 'tap', label: '¡SALTA!', color: '#38BDF8' });
      g.pads({ type: 'tap', label: '¡SALTA!', color: '#38BDF8', keep: true }); g.tv(view);
      let ob = [], next = 1.2, time = 0; const out = [];
      await g.live({
        ms: 100000, hz: 30,
        input: (p, v) => { const s = of.get(p.id); if (v === 'tap' && s?.lives && s.y === 0) s.vy = 66; },
        tick: (dt) => {
          time += dt;
          const speed = (g.kids ? 42 : 55) + time * (g.kids ? 0.9 : 1.6);
          if ((next -= dt) <= 0) { ob.push({ x: 172, w: rnd(3, 5 + Math.min(4, time / 12)), h: rnd(5, 9) }); next = Math.max(0.95, rnd(1.1, 2.4) - time / 60); }
          for (const o of ob) o.x -= speed * dt;
          ob = ob.filter((o) => o.x > -12);
          const fell = [];
          for (const s of st) {
            if (!s.lives) continue;
            if (s.vy || s.y) { s.y += s.vy * dt; s.vy -= 175 * dt; if (s.y <= 0) { s.y = 0; s.vy = 0; } }
            s.safe = Math.max(0, s.safe - dt);
            if (s.p.gone) { s.lives = 0; continue; }
            if (!s.safe && ob.some((o) => Math.abs(o.x - s.x) < o.w / 2 + 1.8 && s.y < o.h - 1)) {
              s.lives--; s.safe = 1.3;
              if (!s.lives) { fell.push(s.p); g.pad(s.p, { type: 'wait', title: '¡Tropezón!', sub: `Has aguantado ${Math.round(time)} segundos`, bad: true, buzz: true }); } else g.padRt(s.p, { k: 'no' });
            }
          }
          if (fell.length) out.unshift(fell);
          g.tvRt({ k: 'f', p: st.map((s) => [Math.round(s.y * 10) / 10, s.lives, s.safe > 0 ? 1 : 0]), ob: ob.map((o) => [Math.round(o.x * 10) / 10, Math.round(o.w * 10) / 10, Math.round(o.h * 10) / 10]), v: speed, time });
          const left = st.filter((s) => s.lives).length;
          return left === 0 || (left === 1 && ps.length > 1);
        },
      });
      const win = st.filter((s) => s.lives && !s.p.gone).map((s) => s.p);
      g.awardRank([...(win.length ? [win] : []), ...out]);
      if (ps.length === 1) g.award(ps[0], time * 10);
      await g.wait(1200);
      await g.board();
    }
  },
};

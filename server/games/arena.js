import { rnd, int, clamp, sample } from '../stage.js';
import { teamsOf, crewWins, sideWon } from './crew.js';

export const W = 160, H = 90;
const r1 = (n) => Math.round(n * 10) / 10;

class Body {
  constructor(p, x, y, r = 4) { Object.assign(this, { p, x, y, r, vx: 0, vy: 0, ix: 0, iy: 0, on: true }); }
  /** Mueve según el joystick; velocidad punta = acc / drag. */
  move(dt, acc, drag) {
    this.vx += (this.ix * acc - this.vx * drag) * dt; this.vy += (this.iy * acc - this.vy * drag) * dt;
    this.x += this.vx * dt; this.y += this.vy * dt;
  }
  wall() {
    if (this.x < this.r) { this.x = this.r; this.vx = Math.abs(this.vx) * 0.5; } else if (this.x > W - this.r) { this.x = W - this.r; this.vx = -Math.abs(this.vx) * 0.5; }
    if (this.y < this.r) { this.y = this.r; this.vy = Math.abs(this.vy) * 0.5; } else if (this.y > H - this.r) { this.y = H - this.r; this.vy = -Math.abs(this.vy) * 0.5; }
  }
}
/** Separa dos cuerpos que se tocan y rebota (bounce > 1 añade energía). Devuelve si chocan. */
function hit(a, b, bounce) {
  let dx = b.x - a.x, dy = b.y - a.y; const min = a.r + b.r;
  let d = Math.hypot(dx, dy);
  if (d >= min) return false;
  if (d < 0.01) { dx = rnd(-1, 1); dy = rnd(-1, 1); d = Math.hypot(dx, dy) || 1; }
  const nx = dx / d, ny = dy / d, push = (min - Math.min(d, min)) / 2;
  a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
  const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (rel > 0) { const j = rel * (1 + bounce) / 2; a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny; }
  return true;
}
const pairs = (list, fn) => { for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) fn(list[i], list[j]); };
const ring = (g, radius) => g.active.map((p, i, l) => { const a = (i / l.length) * Math.PI * 2; return new Body(p, W / 2 + Math.cos(a) * radius, H / 2 + Math.sin(a) * radius); });
const steer = (bodies) => {
  const of = new Map(bodies.map((b) => [b.p.id, b]));
  return (p, v) => {
    const b = of.get(p.id);
    if (!b || !Number.isFinite(v?.x) || !Number.isFinite(v?.y)) return;
    const m = Math.max(1, Math.hypot(v.x, v.y)); b.ix = v.x / m; b.iy = v.y / m;
  };
};
/** Joystick para todos; el móvil suelta la palanca al desconectarse. */
const idle = (bodies) => { for (const b of bodies) if (!b.p.connected) { b.ix = 0; b.iy = 0; } };
const frame = (g, bodies, extra) => g.tvRt({ k: 'f', p: bodies.map((b) => [r1(b.x), r1(b.y), b.on ? 1 : 0, b.hot ? 1 : 0]), ...extra });
const base = (field, bodies, extra) => ({ type: 'arena', field, ents: bodies.map((b) => ({ id: b.p.id, x: b.x, y: b.y, r: b.r, team: b.team })), ...extra });

export const sumo = {
  id: 'sumo', name: 'Sumo', min: 2, tag: 'Acción', kids: true,
  pitch: 'Echa a los demás de la isla a empujones. ¡Y se encoge!',
  how: ['El móvil es un joystick: arrastra el dedo.', 'Coge carrerilla y empuja a los demás fuera.', 'La isla se hace pequeña. Gana quien quede en pie.'],
  async run(g) {
    const n = g.len(2, 4, 6);
    for (let r = 0; r < n; r++) {
      if (g.active.length < 2) return;
      g.round = [r + 1, n];
      const bodies = ring(g, 27); const out = []; let R = 42, time = 0;
      const view = base('island', bodies, { r: R });
      await g.countdown(view, { type: 'stick', hint: 'Prepárate…' });
      g.pads({ type: 'stick', hint: '¡Empuja!' }); g.tv(view);
      await g.live({
        ms: 75000, hz: 30, input: steer(bodies),
        tick: (dt) => {
          time += dt; idle(bodies); if (time > 5) R = Math.max(0, R - 0.85 * dt);
          const live = bodies.filter((b) => b.on); const fell = []; const fx = [];
          for (const b of live) b.move(dt, 95, 1.9);
          pairs(live, (a, b) => { if (hit(a, b, 1.5)) fx.push([r1((a.x + b.x) / 2), r1((a.y + b.y) / 2)]); });
          for (const b of live) if (b.p.gone || Math.hypot(b.x - W / 2, b.y - H / 2) > R) {
            b.on = false; fell.push(b.p);
            g.pad(b.p, { type: 'wait', title: '¡Al agua!', sub: 'Mira quién gana', bad: true, buzz: true });
          }
          if (fell.length) out.unshift(fell);
          view.r = R; frame(g, bodies, { r: r1(R), fx });
          return bodies.filter((b) => b.on).length <= 1;
        },
      });
      const win = bodies.filter((b) => b.on && !b.p.gone).map((b) => b.p);
      g.awardRank([...(win.length ? [win] : []), ...out]);
      await g.wait(1300);
      await g.board(3800);
    }
  },
};

export const tag = {
  id: 'tag', name: 'Patata caliente', min: 2, tag: 'Acción', kids: true,
  pitch: 'Pilla-pilla con bomba: tócale a otro antes de que explote.',
  how: ['Muévete con el joystick del móvil.', 'Si llevas la patata, toca a alguien para pasársela.', 'Cuando explota, quien la lleve queda fuera.'],
  async run(g) {
    const n = g.len(1, 2, 3);
    for (let r = 0; r < n; r++) {
      if (g.active.length < 2) return;
      g.round = [r + 1, n];
      const bodies = ring(g, 34); const out = [];
      const view = base('yard', bodies, {});
      await g.countdown(view, { type: 'stick', hint: 'Prepárate…' });
      g.pads({ type: 'stick', hint: '¡Corre!' }); g.tv(view);
      const live = () => bodies.filter((b) => b.on);
      let fuse = 0, calm = 0.6;
      const say = (b) => g.padRt(b.p, { k: 'hot', on: !!b.hot });
      const light = () => { const l = live(); const hot = l.length >= 6 ? 2 : 1; for (let k = 0; k < hot; k++) { const c = sample(l.filter((b) => !b.hot)); c.hot = true; c.cool = 0.8; say(c); } fuse = rnd(9, 16); };
      await g.live({
        ms: 180000, hz: 30, input: steer(bodies),
        tick: (dt) => {
          idle(bodies); const fx = []; const l = live();
          for (const b of l) {
            if (b.p.gone) { b.on = false; b.hot = false; continue; }
            b.cool = Math.max(0, (b.cool || 0) - dt);
            b.move(dt, b.hot ? 118 : 100, 2.2); b.wall();
          }
          pairs(l, (a, b) => {
            if (!hit(a, b, 0.6) || !a.hot === !b.hot) return;
            const [from, to] = a.hot ? [a, b] : [b, a];
            if (from.cool > 0) return;
            from.hot = false; to.hot = true; to.cool = 0.7; from.cool = 0; say(from); say(to); fx.push([r1(to.x), r1(to.y)]);
          });
          let boom = null;
          if (calm > 0) { calm -= dt; if (calm <= 0 && live().length > 1) light(); } else if ((fuse -= dt) <= 0 || !live().some((b) => b.hot)) {
            boom = [];
            for (const b of live()) if (b.hot) { b.on = false; b.hot = false; boom.push([r1(b.x), r1(b.y)]); out.unshift([b.p]); g.pad(b.p, { type: 'wait', title: '¡BUM!', sub: 'Te ha explotado la patata', bad: true, buzz: true }); }
            calm = 1.8;
          }
          frame(g, bodies, { fx, boom, fuse: calm > 0 ? null : r1(fuse) });
          return live().length <= 1;
        },
      });
      const win = live().filter((b) => !b.p.gone).map((b) => b.p);
      g.awardRank([...(win.length ? [win] : []), ...out]);
      await g.wait(1300);
      await g.board();
    }
  },
};

export const soccer = {
  id: 'soccer', name: 'Fútbol chapas', min: 2, tag: 'Equipos', kids: true,
  pitch: 'Dos equipos, un balón y muchos empujones.',
  how: ['El móvil te dice tu equipo y es tu joystick.', 'Choca con el balón para chutar: a más velocidad, más fuerte.', 'Gana el equipo con más goles al acabar el tiempo.'],
  async run(g) {
    const n = g.len(1, 2, 3);
    for (let r = 0; r < n; r++) {
      if (g.active.length < 2) return;
      g.round = [r + 1, n];
      const team = teamsOf(g); const score = [0, 0]; const scorers = new Map();
      const bodies = g.active.map((p) => Object.assign(new Body(p, 0, 0), { team: team.get(p.id) }));
      const ball = new Body(null, W / 2, H / 2, 3);
      const place = () => {
        for (const t of [0, 1]) { const l = bodies.filter((b) => b.team === t); l.forEach((b, i) => Object.assign(b, { x: t ? 120 : 40, y: (H * (i + 1)) / (l.length + 1), vx: 0, vy: 0 })); }
        Object.assign(ball, { x: W / 2, y: H / 2 + rnd(-6, 6), vx: 0, vy: 0 });
      };
      place();
      const ms = g.len(60000, 80000, 100000);
      const view = base('pitch', bodies, { ball: [ball.x, ball.y], score });
      const pad = (hint) => (p) => ({ type: 'stick', hint, team: team.get(p.id) });
      await g.countdown(view, pad('Prepárate…'));
      g.pads(pad('¡A por el balón!')); g.tv(view, ms);
      let pause = 0, last = null;
      await g.live({
        ms, hz: 30, input: steer(bodies),
        tick: (dt) => {
          idle(bodies); let goal = null; const fx = [];
          if (pause > 0) { pause -= dt; if (pause <= 0) place(); } else {
            for (const b of bodies) if (!b.p.gone) { b.move(dt, 100, 2.1); b.wall(); } else b.on = false;
            pairs(bodies.filter((b) => b.on), (a, b) => hit(a, b, 0.7));
            ball.move(dt, 0, 0.55);
            for (const b of bodies) if (b.on && hit(b, ball, 1.3)) {
              const d = Math.hypot(ball.x - b.x, ball.y - b.y) || 1;
              ball.vx += ((ball.x - b.x) / d) * 9; ball.vy += ((ball.y - b.y) / d) * 9; last = b; fx.push([r1(ball.x), r1(ball.y)]);
            }
            const sp = Math.hypot(ball.vx, ball.vy); if (sp > 130) { ball.vx *= 130 / sp; ball.vy *= 130 / sp; }
            if (Math.abs(ball.y - H / 2) < 15 && (ball.x < 2 || ball.x > W - 2)) {
              const t = ball.x < W / 2 ? 1 : 0; score[t]++; goal = t; pause = 2;
              if (last?.team === t) { scorers.set(last.p, (scorers.get(last.p) || 0) + 1); }
              ball.x = clamp(ball.x, -4, W + 4);
            } else {
              const mouth = Math.abs(ball.y - H / 2) < 15;
              if (!mouth && ball.x < 3) { ball.x = 3; ball.vx = Math.abs(ball.vx); } else if (!mouth && ball.x > W - 3) { ball.x = W - 3; ball.vx = -Math.abs(ball.vx); }
              if (ball.y < 3) { ball.y = 3; ball.vy = Math.abs(ball.vy); } else if (ball.y > H - 3) { ball.y = H - 3; ball.vy = -Math.abs(ball.vy); }
            }
          }
          view.ball = [r1(ball.x), r1(ball.y)];
          frame(g, bodies, { ball: view.ball, score, fx, goal, by: goal !== null && last?.team === goal ? last.p.id : null });
          return new Set(bodies.filter((b) => !b.p.gone).map((b) => b.team)).size < 2;
        },
      });
      const win = score[0] === score[1] ? -1 : score[0] > score[1] ? 0 : 1;
      sideWon(g, win); for (const b of bodies) if (!b.p.gone) g.award(b.p, (win < 0 ? 500 : b.team === win ? 1000 : 200) + 250 * (scorers.get(b.p) || 0));
      await g.show({ type: 'big', title: win < 0 ? '¡Empate!' : crewWins(g, win), sub: `${score[0]} – ${score[1]}`, ids: win < 0 ? [] : bodies.filter((b) => b.team === win).map((b) => b.p.id) }, 3800,
        (p) => ({ type: 'wait', title: win < 0 ? 'Empate' : team.get(p.id) === win ? '¡Victoria!' : 'Derrota', sub: `${score[0]} – ${score[1]}`, ok: team.get(p.id) === win }));
      await g.board();
    }
  },
};

export const stars = {
  id: 'stars', name: 'Lluvia de estrellas', min: 1, tag: 'Acción', kids: true,
  pitch: 'Atrapa lo que brilla y esquiva las bombas.',
  how: ['Mueve el dedo a izquierda y derecha.', 'Coge estrellas. Y los diamantes, que valen por tres.', 'Esquiva las bombas: te quitan puntos y te marean un momento.'],
  async run(g) {
    const n = g.len(1, 2, 3);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n];
      const bodies = g.active.map((p, i, l) => Object.assign(new Body(p, (W * (i + 1)) / (l.length + 1), 82), { pts: 0, daze: 0 }));
      const view = base('sky', bodies, { items: [] });
      await g.countdown(view, { type: 'stick', hint: 'Izquierda y derecha', flat: true });
      g.pads({ type: 'stick', hint: '¡Atrapa!', flat: true }); g.tv(view, 45000);
      let items = [], next = 0, time = 0;
      await g.live({
        ms: 45000, hz: 30, input: steer(bodies),
        tick: (dt) => {
          time += dt; idle(bodies); const fx = [];
          if ((next -= dt) <= 0) {
            const k = Math.random(); items.push({ x: int(5, W - 5), y: -4, v: rnd(24, 38) + time * 0.5, k: k < 0.62 ? 0 : k < 0.74 ? 1 : 2 });
            next = rnd(0.5, 1) / (1 + bodies.length * 0.35 + time / 40);
          }
          for (const b of bodies) {
            b.on = !b.p.gone; b.iy = 0; b.daze = Math.max(0, b.daze - dt); b.hot = b.daze > 0;
            if (b.on) { b.move(dt, b.daze ? 0 : 240, 3); b.y = 82; b.vy = 0; b.wall(); }
          }
          items = items.filter((it) => {
            it.y += it.v * dt;
            if (it.y > 76 && it.y < 87) {
              const near = bodies.filter((b) => b.on && !b.daze && Math.abs(b.x - it.x) < 6).sort((a, b) => Math.abs(a.x - it.x) - Math.abs(b.x - it.x))[0];
              if (near) {
                const d = [1, 3, -2][it.k]; near.pts = Math.max(0, near.pts + d); if (d < 0) { near.daze = 1.2; g.padRt(near.p, { k: 'no' }); }
                fx.push([r1(near.x), 76, d]); return false;
              }
            }
            return it.y < H + 5;
          });
          frame(g, bodies, { items: items.map((i) => [r1(i.x), r1(i.y), i.k]), fx, pts: bodies.map((b) => b.pts) });
        },
      });
      for (const b of bodies) g.award(b.p, b.pts * 40);
      await g.board();
    }
  },
};

export const FLOOR = { cols: 16, rows: 9, size: 10 };
export const floor = {
  id: 'floor', name: 'Suelo frágil', min: 2, tag: 'Acción', kids: true,
  pitch: 'El suelo se cae a trozos por donde pisas. No te pares.',
  how: ['Muévete con el joystick del móvil.', 'Cada baldosa que pisas se rompe al momento.', 'Quédate en pie más que nadie y deja a los demás sin camino.'],
  async run(g) {
    const n = g.len(2, 3, 5), { cols, rows, size } = FLOOR;
    for (let r = 0; r < n; r++) {
      if (g.active.length < 2) return;
      g.round = [r + 1, n];
      const bodies = ring(g, 34); for (const b of bodies) b.r = 3.6;
      const tiles = Array(cols * rows).fill(0), fuse = new Map(), out = []; let time = 0, wild = 6;
      const view = base('floor', bodies, { tiles }); await g.countdown(view, { type: 'stick', hint: 'Prepárate…' }); g.pads({ type: 'stick', hint: '¡No te pares!' }); g.tv(view);
      await g.live({
        ms: 90000, hz: 30, input: steer(bodies),
        tick: (dt) => {
          idle(bodies); time += dt; const live = bodies.filter((b) => b.on), fx = [], ch = [], fell = [], crack = (i, s) => { if (!tiles[i]) { tiles[i] = 1; fuse.set(i, s); ch.push([i, 1]); } };
          for (const b of live) { b.move(dt, 90, 2); b.wall(); }
          pairs(live, (a, b) => { if (hit(a, b, 1.1)) fx.push([r1((a.x + b.x) / 2), r1((a.y + b.y) / 2)]); });
          // Con el tiempo también se agrietan baldosas sueltas: nadie aguanta escondido.
          if (time > 8 && (wild -= dt) <= 0) { wild = Math.max(0.12, 0.9 - time * 0.02); crack(int(0, tiles.length - 1), 1.1); }
          for (const [i, s] of fuse) if (s <= dt) { fuse.delete(i); tiles[i] = 2; ch.push([i, 2]); } else fuse.set(i, s - dt);
          for (const b of live) {
            const i = Math.min(rows - 1, Math.floor(b.y / size)) * cols + Math.min(cols - 1, Math.floor(b.x / size));
            if (tiles[i] === 2 || b.p.gone) { b.on = false; fell.push(b.p); g.pad(b.p, { type: 'wait', title: '¡Al vacío!', sub: 'Mira quién aguanta', bad: true, buzz: true }); } else if (time > 0.8) crack(i, Math.max(0.42, 0.85 - time * 0.01));
          }
          if (fell.length) out.unshift(fell);
          frame(g, bodies, { fx, ch: ch.length ? ch : undefined }); return bodies.filter((b) => b.on).length <= 1;
        },
      });
      const win = bodies.filter((b) => b.on && !b.p.gone).map((b) => b.p); g.awardRank([...(win.length ? [win] : []), ...out]); await g.wait(1300); await g.board(3800);
    }
  },
};

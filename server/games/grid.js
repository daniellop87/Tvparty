import { int, shuffle } from '../stage.js';
import { teamsOf, sideWon } from './crew.js';

const DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
const BACK = { U: 'D', D: 'U', L: 'R', R: 'L' };

export const tron = {
  id: 'tron', name: 'Motos de luz', min: 2, tag: 'Acción', kids: true,
  pitch: 'Tu moto deja un muro de luz. Encierra a los demás.',
  how: ['Gira con las flechas del móvil.', 'No choques con las paredes ni con las estelas.', 'La última moto en pie gana la ronda.'],
  async run(g) {
    const n = g.len(3, 5, 7), W = 96, H = 48;
    for (let r = 0; r < n; r++) {
      if (g.active.length < 2) return;
      g.round = [r + 1, n];
      const cells = new Array(W * H).fill(0);
      const ps = shuffle(g.active), half = Math.ceil(ps.length / 2);
      const m = ps.map((p, i) => { // dos columnas enfrentadas
        const left = i < half, k = left ? i : i - half, tot = left ? half : ps.length - half;
        return { p, x: left ? 12 : W - 13, y: Math.round((H * (k + 1)) / (tot + 1)), d: left ? 'R' : 'L', q: [], on: true };
      });
      m.forEach((b, i) => { cells[b.y * W + b.x] = i + 1; });
      const heads = () => m.map((b) => [b.x, b.y, b.on ? 1 : 0]);
      const view = { type: 'grid', mode: 'tron', W, H, cells, ids: ps.map((p) => p.id), heads: heads() };
      await g.countdown(view, { type: 'dpad', hint: 'Prepárate…' });
      g.pads({ type: 'dpad' }); g.tv(view);
      const out = []; let acc = 0, time = 0;
      await g.live({
        ms: 90000, hz: 30,
        input: (p, v) => { const b = m.find((x) => x.p === p); if (!b || !DIRS[v] || b.q.length > 2) return; const last = b.q.at(-1) || b.d; if (v !== last && v !== BACK[last]) b.q.push(v); },
        tick: (dt) => {
          time += dt; acc += dt;
          const step = 1 / ((g.kids ? 7 : 10) + time * 0.12);
          if (acc < step) return false;
          acc = Math.min(acc - step, step);
          const set = []; const dead = []; const live = m.filter((b) => b.on);
          for (const b of live) { b.d = b.q.shift() || b.d; b.x += DIRS[b.d][0]; b.y += DIRS[b.d][1]; }
          for (const b of live) {
            const wall = b.x < 0 || b.y < 0 || b.x >= W || b.y >= H;
            if (b.p.gone || wall || cells[b.y * W + b.x] || live.some((o) => o !== b && o.x === b.x && o.y === b.y)) dead.push(b);
          }
          for (const b of live) if (!dead.includes(b)) { const c = b.y * W + b.x; cells[c] = m.indexOf(b) + 1; set.push([c, cells[c]]); }
          for (const b of dead) { // la estela del caído desaparece y deja sitio
            b.on = false; const id = m.indexOf(b) + 1;
            for (let c = 0; c < cells.length; c++) if (cells[c] === id) { cells[c] = 0; set.push([c, 0]); }
            g.pad(b.p, { type: 'wait', title: '¡Crash!', sub: 'Mira quién gana', bad: true, buzz: true });
          }
          if (dead.length) out.unshift(dead.map((b) => b.p));
          view.heads = heads(); g.tvRt({ k: 'g', set, heads: view.heads });
          return m.filter((b) => b.on).length <= 1;
        },
      });
      const win = m.filter((b) => b.on && !b.p.gone).map((b) => b.p);
      g.awardRank([...(win.length ? [win] : []), ...out]);
      await g.wait(1300);
      await g.board(3500);
    }
  },
};

export const paint = {
  id: 'paint', name: 'Pinta el suelo', min: 2, tag: 'Acción', kids: true,
  pitch: 'Cubre de tu color todo lo que puedas. Se puede pisar al rival.',
  how: ['Muévete con las flechas del móvil.', 'Por donde pasas, pintas. También encima de los demás.', 'Coge los botes para soltar un manchurrón.'],
  run: (g) => runPaint(g, false),
};
export const splat = {
  id: 'splat', name: 'Guerra de pintura', min: 2, tag: 'Equipos', kids: true,
  pitch: 'Dos equipos, dos pinturas. Que no quede suelo del color rival.',
  how: ['Muévete con las flechas del móvil. Pintas del color de tu equipo.', 'Tapa la pintura del rival y defiende la tuya.', 'Los botes sueltan un manchurrón enorme.'],
  run: (g) => runPaint(g, true),
};

async function runPaint(g, crews) {
  {
    const n = g.len(1, 2, 3), W = 40, H = 20;
    for (let r = 0; r < n; r++) {
      if (g.active.length < 2) return;
      g.round = [r + 1, n];
      const cells = new Array(W * H).fill(0); const team = crews ? teamsOf(g) : null, ps = shuffle(g.active), mine = ps.map(() => 0), side = (i) => (team ? team.get(ps[i].id) : i);
      const m = ps.map((p, i) => { const a = (i / ps.length) * Math.PI * 2; return { p, x: Math.round(W / 2 + Math.cos(a) * W * 0.36), y: Math.round(H / 2 + Math.sin(a) * H * 0.34), d: null }; });
      let drops = [];
      const heads = () => m.map((b) => [b.x, b.y, b.p.gone ? 0 : 1]);
      const view = { type: 'grid', mode: 'paint', W, H, cells, ids: ps.map((p) => p.id), heads: heads(), drops, teams: team && Object.fromEntries(team) };
      await g.countdown(view, (p) => ({ type: 'dpad', hint: 'Prepárate…', team: team?.get(p.id) }));
      g.pads((p) => ({ type: 'dpad', team: team?.get(p.id) })); g.tv(view, 45000);
      let t = 2;
      await g.live({
        ms: 45000, hz: g.kids ? 6 : 8,
        input: (p, v) => { const b = m.find((x) => x.p === p); if (b && DIRS[v]) b.d = v; },
        tick: (dt) => {
          const set = [];
          const dye = (x, y, i) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const c = y * W + x; const k = side(i) + 1; if (cells[c] !== k) { cells[c] = k; mine[i]++; set.push([c, k]); } };
          for (const [i, b] of m.entries()) {
            if (b.p.gone) continue;
            if (b.d) { b.x = Math.max(0, Math.min(W - 1, b.x + DIRS[b.d][0])); b.y = Math.max(0, Math.min(H - 1, b.y + DIRS[b.d][1])); }
            dye(b.x, b.y, i);
            const k = drops.findIndex((d) => d[0] === b.x && d[1] === b.y);
            if (k >= 0) { drops.splice(k, 1); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) < 4) dye(b.x + dx, b.y + dy, i); }
          }
          if ((t -= dt) <= 0 && drops.length < 4) { drops.push([int(1, W - 2), int(1, H - 2)]); t = 3; }
          view.heads = heads(); view.drops = drops; g.tvRt({ k: 'g', set, heads: view.heads, drops });
        },
      });
      const tot = (team ? [0, 1] : m).map((_, i) => cells.reduce((s, c) => s + (c === i + 1), 0));
      if (team) { const win = tot[0] === tot[1] ? -1 : tot[0] > tot[1] ? 0 : 1; sideWon(g, win); m.forEach((b, i) => { if (b.d) g.award(b.p, mine[i] * 3 + (side(i) === win ? 700 : 0)); }); g.pads((p) => ({ type: 'wait', title: win < 0 ? 'Empate' : team.get(p.id) === win ? '¡Suelo conquistado!' : 'Os han tapado', sub: `${tot[0]} a ${tot[1]} casillas`, ok: team.get(p.id) === win, team: team.get(p.id) })); await g.wait(1500); } else m.forEach((b, i) => { if (b.d) g.award(b.p, tot[i] * 8); });
      await g.wait(1500);
      await g.board();
    }
  }
}

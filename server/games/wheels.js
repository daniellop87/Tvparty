// Movimiento con más recorrido: carreras al volante, tortillas al aire y minigolf.
import { clamp, rankBy, rnd, shuffle } from '../stage.js';

const num = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : 0), r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100, obj = (v) => v && typeof v === 'object', on = (p) => p.connected && !p.gone;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- Al volante ----------
export const ROADS = [
  [[25, 40], [30, 16], [60, 12], [85, 26], [112, 12], [140, 20], [143, 50], [125, 67], [95, 56], [62, 68], [32, 64]],
  [[20, 34], [28, 14], [58, 13], [80, 22], [84, 40], [104, 42], [114, 18], [140, 16], [146, 46], [128, 66], [94, 67], [66, 60], [44, 46], [26, 58]],
  [[18, 40], [24, 14], [50, 14], [60, 38], [84, 46], [94, 20], [120, 12], [146, 28], [140, 60], [106, 68], [62, 67], [30, 64]],
];
export const SEG = 160;
/** Circuito cerrado y suave que pasa por los puntos, en trozos de la misma longitud. */
export function road(pts) {
  const n = pts.length, raw = [];
  for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map((k) => pts[(i + k + n) % n]); for (let j = 0; j < 40; j++) { const t = j / 40; raw.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); } }
  const len = raw.map((p, i) => Math.hypot(p[0] - raw[(i + 1) % raw.length][0], p[1] - raw[(i + 1) % raw.length][1])), total = len.reduce((a, b) => a + b, 0), out = []; let at = 0, i = 0;
  for (let k = 0; k < SEG; k++) { const want = k / SEG * total; while (at + len[i] < want) at += len[i++]; const f = (want - at) / len[i], a = raw[i], b = raw[(i + 1) % raw.length]; out.push([r1(a[0] + (b[0] - a[0]) * f), r1(a[1] + (b[1] - a[1]) * f)]); } return out;
}
export const wheel = {
  id: 'wheel', name: 'Al volante', min: 1, tag: 'Movimiento', kids: true,
  pitch: 'El móvil es tu volante. Tres vueltas, cero carnés y ningún seguro.',
  how: ['Coge el móvil de pie, delante de ti, con las dos manos.', 'Gíralo como un volante para tomar las curvas. El coche acelera solo.', 'Pisa las flechas para salir disparado, y no te salgas a la hierba.'],
  async run(g) {
    const n = g.len(1, 2, 3), roads = shuffle(ROADS), laps = g.kids ? 2 : 3, W = 13;
    for (let r = 0; r < n; r++) {
      g.round = n > 1 ? [r + 1, n] : null; const path = road(roads[r]), dir = (i) => { const a = path[(i + SEG) % SEG], b = path[(i + 3) % SEG]; return Math.atan2(b[1] - a[1], b[0] - a[0]); }, boost = [Math.round(SEG * 0.3), Math.round(SEG * 0.72)];
      const st = shuffle(g.active).map((p, k) => { const i = SEG - 5 - Math.floor(k / 2) * 3, a = dir(i), s = (k % 2 ? 1 : -1) * 2.9, q = path[i]; return { p, x: q[0] - Math.sin(a) * s, y: q[1] + Math.cos(a) * s, a, v: 0, d: 0, i, lap: -1, turbo: 0, done: 0 }; }), of = new Map(st.map((s) => [s.p, s])), fin = [];
      const pose = () => st.map((s) => [r1(s.x), r1(s.y), r2(s.a), s.turbo > 0 ? 1 : 0]), far = (s) => s.lap * SEG + s.i, view = { type: 'karts', ids: st.map((s) => s.p.id), path, w: W, boost, laps, c: pose(), l: st.map(() => 0), fin }, pad = { type: 'motion', kind: 'wheel', art: 'wheel', hint: 'Gira el volante' };
      await g.countdown(view, { ...pad, hint: 'Móvil de pie, y prepara las manos', wait: true }); g.pads(pad); g.tv(view, 90000); let time = 0, grace = null, tick = 0;
      await g.live({ ms: 90000, hz: 30, input: (p, v) => { const s = of.get(p); if (s && obj(v)) s.d = num(v.d, -60, 60) / 42; }, tick: (dt) => {
        time += dt;
        for (const s of st) {
          if (s.done && s.done < time - 1.2) continue; // el que llega se aparta de la pista
          let best = 1e9, bi = s.i; for (let k = -5; k <= 10; k++) { const j = (s.i + k + SEG) % SEG, q = path[j], e = (q[0] - s.x) ** 2 + (q[1] - s.y) ** 2; if (e < best) { best = e; bi = j; } }
          if (s.i > SEG - 14 && bi < 14) s.lap++; else if (s.i < 14 && bi > SEG - 14) s.lap--; s.i = bi; best = Math.sqrt(best);
          if (best > 17) { [s.x, s.y] = path[s.i]; s.a = dir(s.i); s.v = 6; g.padRt(s.p, { k: 'no', m: 'De vuelta a la pista' }); continue; }
          const grass = best > W / 2 + 0.4, max = (g.kids ? 21 : 27) * (grass ? 0.48 : 1) * (s.turbo > 0 ? 1.5 : 1) * (far(s) < Math.max(...st.map(far)) - SEG * 0.4 ? 1.1 : 1); s.turbo -= dt; s.v += clamp(max - s.v, -45 * dt, 22 * dt);
          const q = path[(s.i + 9) % SEG], help = clamp(wrap(Math.atan2(q[1] - s.y, q[0] - s.x) - s.a), -1, 1) * (g.kids ? 1.7 : 0.8); s.a = wrap(s.a + (clamp(s.d, -1.15, 1.15) * 2.5 + (on(s.p) ? help : help * 3)) * Math.min(1, s.v / 12) * dt); s.x += Math.cos(s.a) * s.v * dt; s.y += Math.sin(s.a) * s.v * dt;
          if (boost.includes(s.i) && !grass && s.turbo < -0.6) { s.turbo = 0.9; g.tvRt({ k: 'turbo', id: s.p.id }); g.padRt(s.p, { k: 'good', m: '¡Turbo!' }); }
          if (!s.done && far(s) >= laps * SEG) { s.done = time; fin.push(s.p.id); g.tvRt({ k: 'fin', id: s.p.id, n: fin.length }); g.pad(s.p, { type: 'wait', title: `${fin.length}.º en meta`, sub: `${time.toFixed(1).replace('.', ',')} s`, ok: fin.length < 4 }); }
        }
        const live = st.filter((s) => !s.done); for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const a = live[i], b = live[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.1; if (d < 3.6) { const p = (3.6 - d) / 2; a.x -= dx / d * p; a.y -= dy / d * p; b.x += dx / d * p; b.y += dy / d * p; const m = (a.v + b.v) / 2; a.v = m * 0.97; b.v = m * 0.97; } }
        const m = { k: 'f', c: pose() }; if (tick++ % 6 === 0) m.l = st.map((s) => clamp(s.lap, 0, laps)), m.o = [...fin, ...rankBy(live, (s) => -far(s)).flat().map((s) => s.p.id)]; g.tvRt(m);
        if (fin.length && grace === null) grace = 14; if (grace !== null) grace -= dt; return st.every((s) => s.done || !on(s.p)) || (grace !== null && grace < 0);
      } });
      const by = (id) => g.players.find((p) => p.id === id), rest = rankBy(st.filter((s) => !s.done && on(s.p)), (s) => -far(s)).map((l) => l.map((s) => s.p)); if (st.length === 1) g.award(st[0].p, st[0].done ? clamp(1900 - st[0].done * 25, 300, 1000) : 200); else g.awardRank([...fin.map((id) => [by(id)]), ...rest]);
      const top = fin[0] || rest[0]?.[0]?.id; await g.show({ ...view, c: pose(), l: st.map((s) => clamp(s.lap, 0, laps)), over: true, win: top }, 4000, (p) => ({ type: 'wait', title: p.id === top ? '¡A lo grande!' : 'Fin de la carrera', sub: 'Mira la tele', ok: p.id === top })); await g.board();
    }
  },
};

// ---------- Vuelta a la tortilla ----------
export const omelet = {
  id: 'omelet', name: 'Vuelta a la tortilla', min: 1, tag: 'Movimiento', kids: true,
  pitch: 'Un golpe de muñeca y la tortilla vuela. Recógela, que el suelo no perdona.',
  how: ['El móvil es la sartén: llévalo tumbado, con la pantalla hacia arriba.', 'Da un golpe de muñeca hacia arriba para lanzarla, sin soltar el móvil.', 'Déjalo plano antes de que caiga. Y no te pases, que hay techo.'],
  async run(g) {
    const n = g.len(1, 2, 3);
    for (let r = 0; r < n; r++) {
      g.round = n > 1 ? [r + 1, n] : null; const st = g.active.map((p) => ({ p, x: 0, y: 0, pts: 0, run: 0, n: 0, best: 0, up: 0, f: 0, off: 0 })), of = new Map(st.map((s) => [s.p, s])), view = { type: 'pans', ids: st.map((s) => s.p.id), n: st.map(() => 0) }, pad = { type: 'motion', kind: 'pan', art: 'omelet', hint: '¡Dale la vuelta!', grip: true }, roof = g.kids ? 1.01 : 0.88;
      await g.countdown(view, { ...pad, hint: 'Sartén plana…', wait: true }); g.pads(pad); g.tv(view, 32000);
      await g.live({ ms: 32000, hz: 20, input: (p, v) => {
        const s = of.get(p); if (!s || !obj(v)) return; if (typeof v.swing !== 'number') { s.x = num(v.x, -1, 1); s.y = num(v.y, -1, 1); return; } if (s.up > 0 || s.off > 0) return;
        s.f = num(v.swing, 0, 1); s.up = s.f > roof ? 0.45 : 0.75 + s.f * 1.05; g.tvRt({ k: 'up', id: p.id, f: r2(s.f), ms: Math.round(s.up * 1000 / g.room.speed), stuck: s.f > roof || undefined }); g.padRt(p, { k: 'fly', ms: Math.round(s.up * 1000 / g.room.speed) });
      }, tick: (dt) => {
        for (const [i, s] of st.entries()) {
          if (s.off > 0) { s.off -= dt; if (s.off <= 0) g.padRt(s.p, { k: 'fresh' }); } if (s.up <= 0) continue; s.up -= dt; if (s.up > 0) continue; s.up = 0;
          const slope = Math.hypot(s.x, s.y), bad = s.f > roof ? 'roof' : slope > (g.kids ? 0.75 : 0.5) ? 'floor' : ''; let won = 0;
          if (bad) { s.run = 0; s.off = 1.6; } else { s.run++; s.n++; won = Math.round(10 + s.f * 45 + Math.min(5, s.run - 1) * 6 + (slope < 0.15 ? 10 : 0)); s.pts += won; s.best = Math.max(s.best, s.f); view.n[i] = s.pts; }
          g.tvRt({ k: 'land', id: s.p.id, bad, n: s.pts, won, run: s.run }); g.padRt(s.p, bad ? { k: 'no', m: bad === 'roof' ? '¡Al techo! Más suave' : '¡Al suelo! Sartén plana', lost: 1 } : { k: 'good', m: s.run > 2 ? `¡${s.run} seguidas!` : `+${won}` });
        }
      } });
      const l = rankBy(st.filter((s) => !s.p.gone && s.pts), (s) => -s.pts).map((q) => q.map((s) => s.p)), w = l[0] || []; if (st.length === 1) g.award(st[0].p, Math.min(1000, st[0].pts * 1.6)); else g.awardRank(l);
      const high = st.filter((s) => s.n).sort((a, b) => b.best - a.best)[0]; if (high && st.length > 2) g.medal(high.p, 'Rozando el techo', `Una tortilla a ${(high.best * 3 + 0.5).toFixed(1).replace('.', ',')} metros`, 'omelet');
      await g.show({ ...view, over: true, win: w[0]?.id }, 4000, (p) => ({ type: 'wait', title: w.includes(p) ? '¡Qué muñeca!' : `${of.get(p)?.n || 0} vueltas`, sub: 'Mira la tele', ok: w.includes(p) })); await g.board();
    }
  },
};

// ---------- Minigolf de salón ----------
export const HOLES = [
  { s: [20, 40], h: [138, 40], w: [[76, 24, 8, 32]] },
  { s: [20, 64], h: [140, 16], w: [[50, 30, 8, 50], [100, 0, 8, 50]] },
  { s: [80, 70], h: [80, 11], w: [[56, 36, 48, 7]], sand: [[80, 24, 7]] },
  { s: [18, 40], h: [142, 40], w: [[116, 20, 7, 14], [116, 46, 7, 14], [62, 30, 20, 20]], sand: [[100, 40, 8]] },
  { s: [18, 16], h: [142, 64], w: [[44, 0, 7, 46], [80, 34, 7, 46], [116, 0, 7, 46]] },
  { s: [80, 40], h: [18, 14], w: [[56, 18, 7, 44], [97, 18, 7, 44], [56, 62, 48, 6]], sand: [[30, 40, 8]] },
];
/** Un instante de una bola: rueda, rebota y, si pasa despacio por el hoyo, entra. */
export function rollBall(b, hole, dt) {
  const R = 1.7, steps = 4; for (let k = 0; k < steps; k++) {
    const t = dt / steps, sp = Math.hypot(b.vx, b.vy); if (!sp) return false; const sand = (hole.sand || []).some(([x, y, r]) => Math.hypot(b.x - x, b.y - y) < r), left = Math.max(0, sp - (sp * (sand ? 3.6 : 0.95) + 7) * t); b.vx *= left / sp; b.vy *= left / sp;
    b.x += b.vx * t; if (b.x < R || b.x > 160 - R) { b.x = clamp(b.x, R, 160 - R); b.vx *= -0.8; } for (const [x, y, w, h] of hole.w) if (b.x > x - R && b.x < x + w + R && b.y > y - R && b.y < y + h + R) { b.x = b.vx > 0 ? x - R : x + w + R; b.vx *= -0.8; }
    b.y += b.vy * t; if (b.y < R || b.y > 80 - R) { b.y = clamp(b.y, R, 80 - R); b.vy *= -0.8; } for (const [x, y, w, h] of hole.w) if (b.x > x - R && b.x < x + w + R && b.y > y - R && b.y < y + h + R) { b.y = b.vy > 0 ? y - R : y + h + R; b.vy *= -0.8; }
    if (Math.hypot(b.x - hole.h[0], b.y - hole.h[1]) < 3 && left < 48) { b.x = hole.h[0]; b.y = hole.h[1]; b.vx = b.vy = 0; return true; }
  } return false;
}
const MAX = 6;
export const golf = {
  id: 'golf', name: 'Minigolf de salón', min: 1, tag: 'Movimiento', kids: true,
  pitch: 'Apunta con el móvil, balancea el brazo y a ver dónde acaba la bola.',
  how: ['Ladea el móvil para girar tu flecha en la tele.', 'Cuando apunte donde quieres, balancea el brazo. Cuanto más fuerte, más lejos.', 'Todos jugáis a la vez. Mete la bola en menos golpes que nadie.'],
  async run(g) {
    const n = g.len(2, 3, 5), holes = [...HOLES.slice(0, 2), ...shuffle(HOLES.slice(2))];
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const H = holes[r % holes.length], st = g.active.map((p, i) => ({ p, x: H.s[0], y: H.s[1] + (i - (g.active.length - 1) / 2) * 1.4, vx: 0, vy: 0, n: 0, tilt: 0, old: [], in: 0 })), of = new Map(st.map((s) => [s.p, s])), order = [];
      const aim = (s, t = s.tilt) => Math.atan2(H.h[1] - s.y, H.h[0] - s.x) + t * 2, still = (s) => !s.vx && !s.vy, pose = () => st.map((s) => [r1(s.x), r1(s.y), still(s) && !s.in && s.n < MAX ? r2(aim(s)) : null, s.n, s.in ? 1 : 0]), view = { type: 'golf', ids: st.map((s) => s.p.id), hole: H, b: pose(), max: MAX }, pad = { type: 'motion', kind: 'putt', art: 'golf', hint: 'Apunta y golpea', grip: true };
      await g.countdown(view, { ...pad, hint: 'Mira tu flecha en la tele', wait: true }); g.pads(pad); g.tv(view, 60000); let time = 0;
      await g.live({ ms: 60000, hz: 30, input: (p, v) => {
        const s = of.get(p); if (!s || !obj(v)) return; if (typeof v.swing !== 'number') { s.tilt = num(v.x, -1, 1); return; } if (!still(s) || s.in || s.n >= MAX) return;
        const a = aim(s, s.old[0] ?? s.tilt), f = num(v.swing, 0.04, 1), sp = 14 + 104 * f; s.n++; s.vx = Math.cos(a) * sp; s.vy = Math.sin(a) * sp; g.tvRt({ k: 'putt', id: p.id, f: r2(f) }); g.padRt(p, { k: 'good', m: `Golpe ${s.n} de ${MAX}` }); // vale la puntería de antes del golpe, que al balancear se mueve
      }, tick: (dt) => {
        time += dt; for (const s of st) { s.old.push(s.tilt); if (s.old.length > 10) s.old.shift(); if (still(s)) continue; if (rollBall(s, H, dt)) { s.in = time; order.push(s.p.id); g.tvRt({ k: 'in', id: s.p.id, n: s.n }); g.pad(s.p, { type: 'wait', title: s.n === 1 ? '¡Hoyo en uno!' : `Dentro en ${s.n}`, sub: 'Mira la tele', ok: true, buzz: true }); } else if (still(s) && s.n >= MAX) g.pad(s.p, { type: 'wait', title: 'Se acabaron los golpes', sub: 'La próxima, más suave', bad: true }); }
        g.tvRt({ k: 'f', b: pose() }); return st.every((s) => s.in || !on(s.p) || (s.n >= MAX && still(s)));
      } });
      for (const s of st) if (s.in) g.award(s.p, [1000, 800, 650, 500, 400, 300][s.n - 1] + Math.max(0, 100 - order.indexOf(s.p.id) * 25)); else if (s.n) g.award(s.p, Math.max(0, 200 - Math.hypot(s.x - H.h[0], s.y - H.h[1]) * 4));
      const ace = st.find((s) => s.in && s.n === 1); if (ace) g.medal(ace.p, 'Hoyo en uno', 'Y en el salón de casa', 'golf'); const low = Math.min(...st.filter((s) => s.in).map((s) => s.n)), win = st.filter((s) => s.in && s.n === low).map((s) => s.p.id);
      await g.show({ ...view, b: pose(), over: true, win }, 4200, (p) => ({ type: 'wait', title: win.includes(p.id) ? '¡Qué pulso!' : of.get(p)?.in ? `En ${of.get(p).n} golpes` : 'La bola sigue por ahí', sub: 'Mira la tele', ok: win.includes(p.id) })); if (r === n - 1 || r % 2) await g.board();
    }
  },
};

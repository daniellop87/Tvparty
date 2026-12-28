// Juegos con los sensores del móvil. El móvil manda números ya masticados; aquí se decide quién gana.
// Sin sensores, o sin permiso, el mando ofrece lo mismo con el dedo.
import { STEADY, HOLSTER, SHAKES } from '../content/motion.js';
import { clamp, int, rnd, rankBy, sample, shuffle } from '../stage.js';
import { openDuos, awardDuo, awardDuos } from './crew.js';
import { cast } from './couples.js';

const num = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : 0), r2 = (x) => Math.round(x * 100) / 100, obj = (v) => v && typeof v === 'object';
const on = (p) => p.connected && !p.gone;
const out = (title, sub = 'Mira la tele') => ({ type: 'wait', title, sub, bad: true, buzz: true });

export const nitro = {
  id: 'nitro', name: 'La bomba de nitro', min: 2, tag: 'Movimiento', kids: true,
  pitch: 'Un móvil es nitroglicerina. Os lo pasáis de mano en mano, y pobre de quien lo sacuda.',
  how: ['Un móvil se convierte en bomba. La tele dice quién lo sujeta.', 'Pasadlo despacio cuando toque. Cada meneo calienta la nitro.', 'Si explota en tus manos, pierdes. Si explota al pasarla, perdéis los dos.'],
  async run(g) {
    const n = g.len(2, 3, 5), owners = shuffle(g.active);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const ring = shuffle(g.active.filter(on)); if (ring.length < 2) break;
      const able = owners.filter((p) => on(p) && p.sense), pool = able.length ? able : ring, own = pool[r % pool.length]; let i = 0, state = 'pass', left = 7, heat = 0, e = 0, time = 0, boom = false, turns = 0;
      const view = { type: 'nitro', ids: ring.map((p) => p.id), own: own.id, who: ring[0].id, state, heat: 0 }, holder = () => ring[i % ring.length];
      const tell = () => { const w = holder(), nx = ring[(i + 1) % ring.length]; view.who = w.id; view.state = state; g.tvRt({ k: 'who', id: w.id, next: nx.id, s: state }); g.padRt(own, { k: 'who', name: w.name, s: state }); for (const p of ring) if (p !== own) g.pad(p, { type: 'wait', title: p === w ? (state === 'pass' ? '¡Cógela tú!' : 'La tienes tú') : p === nx ? 'Vas después' : 'Aléjate un poco', sub: `El móvil de ${own.name} es la bomba` }); };
      await g.show({ ...view, state: 'intro' }, 5000, (p) => ({ type: 'wait', title: p === own ? 'Tu móvil es la bomba' : `La bomba es el móvil de ${own.name}`, sub: p === own ? 'Dáselo a quien diga la tele' : 'Id con cuidado', art: 'nitro' }));
      g.pad(own, { type: 'motion', kind: 'still', art: 'nitro', bomb: true, hint: `Para ${holder().name}` }); g.tv(view); tell();
      await g.live({ ms: 90000, hz: 10, input: (p, v) => { if (p === own && obj(v)) e = num(v.e, 0, 40); },
        tick: (dt) => {
          time += dt; left -= dt; if (!on(own)) return true; const lim = state === 'pass' ? 3 : 1.4;
          heat = clamp(heat + Math.max(0, e - lim) * dt * (9 + time * 0.45) - dt * 1.5, 0, 100); g.tvRt({ k: 'h', h: Math.round(heat), e: r2(e) }); if (time % 1 < dt) g.padRt(own, { k: 'h', h: Math.round(heat) });
          if (heat >= 100) { boom = true; return true; }
          if (left <= 0) { if (state === 'pass') { state = 'hold'; left = rnd(4, 7); turns++; } else { state = 'pass'; left = 4.5; i++; } tell(); }
        } });
      const hot = new Set(boom ? (state === 'pass' && turns ? [holder(), ring[(i - 1 + ring.length) % ring.length]] : [holder()]) : []);
      for (const p of ring) if (!hot.has(p) && (boom || turns)) g.award(p, boom ? 500 : 300);
      await g.show({ ...view, state: 'end', boom, heat: Math.round(heat), out: [...hot].map((p) => p.id), over: true }, 5000, (p) => ({ type: 'wait', title: !boom ? 'Nitro a salvo' : hot.has(p) ? '¡Bum!' : 'Te has librado', sub: 'Mira la tele', ok: !hot.has(p), bad: hot.has(p) }));
      await g.board(3500);
    }
  },
};

export const waiter = {
  id: 'waiter', name: 'La bandeja', min: 1, tag: 'Movimiento', kids: true,
  pitch: 'Tu móvil es una bandeja con una copa encima. El barco se mueve. Suerte.',
  how: ['Pon el móvil tumbado, con la pantalla hacia arriba.', 'Inclínalo para que la copa no llegue al borde.', 'Cada vez hay más oleaje. Gana quien más aguante.'],
  async run(g) {
    const n = g.len(1, 2, 3);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const st = g.active.map((p) => ({ p, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, t: 0, out: false })), of = new Map(st.map((s) => [s.p, s])), view = { type: 'trays', ids: st.map((s) => s.p.id), at: st.map(() => [0, 0]), wave: [0, 0], out: [] }, pad = { type: 'motion', kind: 'tilt', art: 'waiter', tray: true, hint: 'Que no se caiga la copa' };
      await g.countdown(view, { ...pad, wait: true }); g.pads(pad); g.tv(view); let time = 0, next = 0, a = 0, wx = 0, wy = 0;
      await g.live({ ms: 75000, hz: 30, input: (p, v) => { const s = of.get(p); if (s && obj(v)) { s.tx = num(v.x, -1, 1); s.ty = num(v.y, -1, 1); } },
        tick: (dt) => {
          time += dt; if ((next -= dt) <= 0) { next = rnd(1, 2.4); a = rnd(0, 6.28); } const f = (g.kids ? 0.25 : 0.4) + time * (g.kids ? 0.012 : 0.022); wx += (Math.cos(a) * f - wx) * dt * 3; wy += (Math.sin(a) * f - wy) * dt * 3;
          for (const s of st) if (!s.out) {
            s.vx += ((s.tx * 2.6 + wx) - s.vx * 1.1) * dt; s.vy += ((s.ty * 2.6 + wy) - s.vy * 1.1) * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.t = time;
            if (Math.hypot(s.x, s.y) > 1 || !on(s.p)) { s.out = true; view.out.push(s.p.id); g.tvRt({ k: 'out', id: s.p.id }); g.pad(s.p, out('¡Crash!', `${Math.round(time)} segundos en pie`)); }
          }
          view.at = st.map((s) => [r2(s.x), r2(s.y)]); view.wave = [r2(wx), r2(wy)]; g.tvRt({ k: 's', at: view.at, w: view.wave }); for (const s of st) if (!s.out) g.padRt(s.p, { k: 'at', x: r2(s.x), y: r2(s.y) });
          return st.filter((s) => !s.out).length < (st.length > 1 ? 2 : 1);
        } });
      const alive = st.filter((s) => !s.out); for (const s of alive) s.t += 1; if (st.length === 1) g.award(st[0].p, Math.min(1000, st[0].t * 16)); else g.awardRank(rankBy(st, (s) => -s.t).map((l) => l.map((s) => s.p)));
      await g.show({ ...view, over: true, win: alive.length === 1 ? alive[0].p.id : undefined }, 2600, (p) => ({ type: 'wait', title: of.get(p) && !of.get(p).out ? '¡Qué servicio!' : 'Copa rota', sub: 'Mira la tele', ok: !!of.get(p) && !of.get(p).out })); await g.board(3500);
    }
  },
};

export const western = {
  id: 'western', name: 'Duelo del oeste', min: 2, tag: 'Movimiento', kids: true,
  pitch: 'Móvil al cinto, apuntando al suelo. Y cuando la tele lo diga, desenfunda.',
  how: ['Baja el brazo con el móvil apuntando al suelo.', 'Súbelo de golpe cuando la tele diga «¡Desenfunda!».', 'Ojo, que hay palabras que se parecen. Quien se adelante, fuera.'],
  async run(g) {
    const n = g.len(4, 6, 8);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const ps = g.active, down = new Set(), early = new Set(), hits = new Map(), ids = ps.map((p) => p.id); let phase = 'ready', left = 9, go = 0; const words = shuffle(HOLSTER).slice(0, int(0, g.kids ? 1 : 3)), view = { type: 'west', ids, word: 'Móviles al cinto', phase, down: [], early: [], hits: {} };
      const say = (w, ph, t) => { phase = ph; left = t; view.word = w; view.phase = ph; g.tvRt({ k: 'word', w, s: ph }); };
      const pad = { type: 'motion', kind: 'draw', art: 'western', hint: 'Apunta al suelo' }; g.pads(pad); g.tv(view);
      await g.live({ ms: 45000, hz: 40,
        input: (p, v) => {
          if (early.has(p) || hits.has(p) || !ids.includes(p.id)) return;
          if (v === 'down') { down.add(p); view.down = [...down].map((q) => q.id); return g.tvRt({ k: 'down', id: p.id, on: 1 }); } if (v !== 'up' || !down.has(p)) return;
          if (phase === 'ready') { down.delete(p); view.down = [...down].map((q) => q.id); return g.tvRt({ k: 'down', id: p.id, on: 0 }); }
          if (phase !== 'go') { early.add(p); view.early.push(p.id); g.tvRt({ k: 'early', id: p.id }); return g.pad(p, out('¡Te has disparado en el pie!', 'Fuera de esta ronda')); }
          const t = Math.max(1, Math.round((g.when(p) - go) * g.room.speed)); hits.set(p, t); view.hits[p.id] = t; g.tvRt({ k: 'hit', id: p.id, ms: t }); g.pad(p, { type: 'wait', title: `${t} ms`, sub: '¡Pum!', ok: true });
        },
        tick: (dt) => {
          left -= dt; const all = ps.filter(on); if (phase === 'ready' && all.length && all.every((p) => down.has(p))) left = Math.min(left, 0.4); if (!all.some((p) => !early.has(p) && !hits.has(p))) return true;
          if (left > 0) return; if (phase === 'go') return true; if (phase === 'ready' || phase === 'trap') return say('…', 'wait', rnd(1.4, 4)); const w = words.pop(); if (w) say(w, 'trap', 1.1); else { go = performance.now(); say('¡Desenfunda!', 'go', 3); }
        } });
      g.awardRank(rankBy([...hits.keys()].filter((p) => !p.gone), (p) => hits.get(p))); const best = [...hits].sort((a, b) => a[1] - b[1])[0]?.[0];
      await g.show({ ...view, phase: 'end', win: best?.id, over: true }, 3600, (p) => ({ type: 'wait', title: p === best ? '¡Nadie desenfunda como tú!' : hits.has(p) ? `${hits.get(p)} ms` : 'Ni has desenfundado', sub: 'Mira la tele', ok: p === best }));
      if (r % 2 || r === n - 1) await g.board(3500);
    }
  },
};

export const freeze = {
  id: 'freeze', name: 'Estatuas de verdad', min: 2, tag: 'Movimiento', kids: true,
  pitch: 'Mientras suene la música, baila con el móvil en la mano. Cuando pare, ni respires.',
  how: ['Baila con el móvil en la mano: cuanto más te muevas, más puntos.', 'Cuando pare la música, quédate como una estatua.', 'El móvil lo nota todo. Con tres pilladas, a la grada.'],
  async run(g) {
    const n = g.len(4, 6, 9), st = g.active.map((p) => ({ p, e: 0, d: 0, lives: 3, safe: 0 })), of = new Map(st.map((s) => [s.p, s])), view = { type: 'freeze', ids: st.map((s) => s.p.id), s: 'dance', d: st.map(() => 0), l: st.map(() => 3) }, pad = { type: 'motion', kind: 'shake', art: 'freeze', hint: '¡Baila!' };
    await g.countdown(view, { ...pad, wait: true }); g.pads(pad); g.tv(view); let state = 'dance', left = rnd(5, 8), grace = 0, turn = 1; const set = (s) => { state = view.s = s; g.tvRt({ k: 'state', s, n: turn, of: n }); for (const x of st) if (x.lives) g.padRt(x.p, { k: 'say', m: s === 'dance' ? '¡Baila!' : '¡Congelado todo!', on: s === 'dance' ? 1 : 0 }); }; set('dance');
    await g.live({ ms: 200000, hz: 15, input: (p, v) => { const s = of.get(p); if (s && obj(v)) s.e = num(v.e, 0, 40); },
      tick: (dt) => {
        left -= dt; grace -= dt; if (left <= 0) { if (state === 'dance') { left = rnd(3, 4.6); grace = 1; set('stop'); } else { if (++turn > n) return true; left = rnd(3.5, 8); set('dance'); } }
        for (const [i, s] of st.entries()) { if (!s.lives || !on(s.p)) continue; s.safe -= dt; if (state === 'dance') s.d += Math.min(s.e, 14) * dt; else if (grace <= 0 && s.safe <= 0 && s.e > (g.kids ? 2.6 : 1.7)) { s.lives--; s.safe = 1.5; view.l[i] = s.lives; g.tvRt({ k: 'seen', id: s.p.id, l: s.lives }); if (s.lives) g.padRt(s.p, { k: 'no', m: `¡Te he visto! Te quedan ${s.lives}` }); else g.pad(s.p, out('A la grada', 'La estatua se ha movido')); } }
        view.d = st.map((s) => Math.round(s.d)); g.tvRt({ k: 's', d: view.d, e: st.map((s) => r2(s.lives ? s.e : 0)) }); return !st.some((s) => s.lives && on(s.p));
      } });
    g.awardRank(rankBy(st.filter((s) => !s.p.gone), (s) => -(s.lives * 1e4 + Math.round(s.d))).map((l) => l.map((s) => s.p))); const w = rankBy(st, (s) => -(s.lives * 1e4 + Math.round(s.d)))[0].map((s) => s.p);
    await g.show({ ...view, s: 'end', win: w[0].id, over: true }, 3800, (p) => ({ type: 'wait', title: w.includes(p) ? '¡Estatua de oro!' : 'Buen baile', sub: 'Mira la tele', ok: w.includes(p) })); await g.board();
  },
};

export const bottle = {
  id: 'bottle', name: 'Agita la botella', min: 1, tag: 'Movimiento', kids: true,
  pitch: 'Diez segundos para agitar el móvil como si no hubiera mañana. Y luego, el tapón.',
  how: ['Agarra bien el móvil. Muy bien.', 'Agítalo sin parar durante diez segundos.', 'Cuanta más espuma, más alto llega tu tapón.'],
  async run(g) {
    const n = g.len(2, 3, 5), subs = ['¡Agitad!', ...shuffle(SHAKES.slice(1))];
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const st = g.active.map((p) => ({ p, e: 0, f: 0 })), of = new Map(st.map((s) => [s.p, s])), text = subs[r % subs.length], view = { type: 'bottles', ids: st.map((s) => s.p.id), f: st.map(() => 0), text }, pad = { type: 'motion', kind: 'shake', art: 'bottle', hint: text };
      await g.countdown(view, { ...pad, wait: true }); g.pads(pad); g.tv(view, 10000);
      await g.live({ ms: 10000, hz: 15, input: (p, v) => { const s = of.get(p); if (s && obj(v)) s.e = num(v.e, 0, 40); }, tick: (dt) => { for (const s of st) s.f += Math.min(s.e, 26) * dt; view.f = st.map((s) => Math.round(s.f * 10) / 10); g.tvRt({ k: 's', f: view.f, e: st.map((s) => Math.round(s.e)) }); } });
      const m = (s) => Math.round(s.f * 1.2) / 10; if (st.length === 1) g.award(st[0].p, Math.min(1000, st[0].f * 5)); else g.awardRank(rankBy(st.filter((s) => !s.p.gone), (s) => -m(s)).map((l) => l.map((s) => s.p))); const hi = Math.max(...st.map(m));
      await g.show({ ...view, pop: true, h: st.map(m), over: true }, 5200, (p) => ({ type: 'wait', title: of.has(p) ? `${String(m(of.get(p))).replace('.', ',')} metros` : 'Mira la tele', sub: 'De tapón', ok: of.has(p) && m(of.get(p)) === hi })); await g.board(3500);
    }
  },
};

export const safe = {
  id: 'safe', name: 'La caja fuerte', min: 1, tag: 'Movimiento', kids: true,
  pitch: 'Gira el móvil como la rueda de una caja fuerte y siente los clics. Tres números y a correr.',
  how: ['Coge el móvil de pie, delante de ti, y gíralo como un volante.', 'Los clics se aceleran cuando te acercas al número.', 'Aguanta encima un momento para fijarlo. Son tres.'],
  async run(g) {
    const n = g.len(1, 2, 3);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const code = [sample([-1, 1]) * int(35, 110)]; for (let k = 1; k < 3; k++) code.push(-Math.sign(code[k - 1]) * int(25, 120));
      const st = g.active.map((p) => ({ p, d: 0, k: 0, on: 0, q: -1, t: 0 })), of = new Map(st.map((s) => [s.p, s])), done = [], view = { type: 'safes', ids: st.map((s) => s.p.id), d: st.map(() => 0), k: st.map(() => 0), done: [] }, pad = { type: 'motion', kind: 'dial', art: 'safe', hint: 'Escucha los clics' };
      await g.countdown(view, { ...pad, wait: true }); g.pads(pad); g.tv(view, 80000);
      await g.live({ ms: 80000, hz: 15, input: (p, v) => { const s = of.get(p); if (s && obj(v)) s.d = num(v.d, -180, 180); },
        tick: (dt) => {
          for (const [i, s] of st.entries()) {
            if (s.k > 2 || !on(s.p)) continue; const off = Math.abs(s.d - code[s.k]), tol = g.kids ? 11 : 7, q = off < tol ? 4 : off < 16 ? 3 : off < 32 ? 2 : off < 60 ? 1 : 0; if (q !== s.q) { s.q = q; g.padRt(s.p, { k: 'near', q }); }
            s.on = q === 4 ? s.on + dt : 0; if (s.on > 0.8) { s.on = 0; s.q = -1; s.k++; view.k[i] = s.k; g.tvRt({ k: 'lock', id: s.p.id, n: s.k }); if (s.k > 2) { done.push(s); view.done.push(s.p.id); g.tvRt({ k: 'open', id: s.p.id, n: done.length }); g.pad(s.p, { type: 'wait', title: done.length === 1 ? '¡La primera caja!' : '¡Abierta!', sub: 'Llénate los bolsillos', ok: true }); } else g.padRt(s.p, { k: 'lock', n: s.k }); }
          }
          view.d = st.map((s) => Math.round(s.d)); g.tvRt({ k: 's', d: view.d }); return st.filter((s) => s.k < 3 && on(s.p)).length < (st.length > 2 ? 2 : 1);
        } });
      const slow = rankBy(st.filter((s) => s.k < 3 && s.k && !s.p.gone), (s) => -s.k); g.awardRank([...done.filter((s) => !s.p.gone).map((s) => [s.p]), ...slow.map((l) => l.map((s) => s.p))]);
      await g.show({ ...view, over: true }, 3200, (p) => ({ type: 'wait', title: of.get(p)?.k > 2 ? 'Botín asegurado' : 'Ha saltado la alarma', sub: 'Mira la tele', ok: of.get(p)?.k > 2 })); await g.board(3500);
    }
  },
};

export const duet = {
  id: 'duet', name: 'Baile sincronizado', min: 2, pair: true, tag: 'Movimiento', kids: true,
  pitch: 'Dos móviles, un solo baile. Moveos exactamente igual y a la vez.',
  how: ['Poneos frente a frente, con el móvil en la misma mano.', 'Moveos a la vez y del mismo modo, sin parar.', 'Quedarse quietos no vale: la tele quiere baile.'],
  async run(g) {
    await openDuos(g, 'Buscad sitio para bailar'); const n = g.len(2, 3, 4);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const l = cast(g, r).map((x) => ({ ...x, s: 0, q: 0 })), of = new Map(l.flatMap((x) => [[x.a, { x: 0, y: 0, e: 0 }], [x.b, { x: 0, y: 0, e: 0 }]])), who = [...of.keys()], view = { type: 'duet', rows: l.map((x) => ({ ids: [x.a.id, x.b.id], s: 0, q: 0 })) }, pad = { type: 'motion', kind: 'dance', art: 'duet', hint: 'Igual que tu pareja' };
      g.pads({ type: 'wait', title: 'Esta la miras', sub: 'Puedes hacer de jurado' }, g.active.filter((p) => !of.has(p))); await g.countdown(view); g.pads(pad, who); g.tv(view, 22000); let time = 0;
      await g.live({ ms: 22000, hz: 10, input: (p, v) => { const s = of.get(p); if (s && obj(v)) { s.x = num(v.x, -1, 1); s.y = num(v.y, -1, 1); s.e = num(v.e, 0, 40); } },
        tick: (dt) => { time += dt; for (const [i, x] of l.entries()) { const a = of.get(x.a), b = of.get(x.b), live = Math.min(1, Math.min(a.e, b.e) / 1.5), same = Math.max(0, 1 - Math.hypot(a.x - b.x, a.y - b.y) * 0.9), beat = 1 - Math.min(1, Math.abs(a.e - b.e) / Math.max(4, a.e, b.e)); x.q += (live * (same * 0.6 + beat * 0.4) - x.q) * 0.3; x.s += x.q * dt; view.rows[i].s = Math.round(x.s / 22 * 100); view.rows[i].q = r2(x.q); } g.tvRt({ k: 's', s: view.rows.map((v) => v.s), q: view.rows.map((v) => v.q) }); } });
      const rank = rankBy(l, (x) => -Math.round(x.s / 22 * 100)); if (l.length > 1) awardDuos(g, rank.map((q) => q.map((x) => x.d))); else if (l.length) awardDuo(g, l[0].d, Math.round(l[0].s / 22 * 100) * 10); const top = new Set((rank[0] || []).flatMap((x) => [x.a, x.b]));
      await g.show({ ...view, over: true, win: (rank[0] || []).map((x) => l.indexOf(x)) }, 4200, (p) => ({ type: 'wait', title: top.has(p) ? '¡Vaya compenetración!' : 'Cada pie por su lado', sub: 'Mira la tele', ok: top.has(p) })); await g.board(3500);
    }
  },
};

export const tremor = {
  id: 'tremor', name: 'Pulso de piedra', min: 1, tag: 'Movimiento', kids: true,
  pitch: 'Sujeta el móvil sin que tiemble. La tele dibuja tu pulso, y no perdona.',
  how: ['Sostén el móvil en la mano, con el brazo en el aire. Sobre la mesa no vale.', 'Cada temblor te quita vida.', 'La tele irá pidiendo cosas raras. Gana quien quede en pie.'],
  async run(g) {
    const n = g.len(1, 2, 3);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const st = g.active.map((p) => ({ p, e: 0, hp: 100, t: 0 })), of = new Map(st.map((s) => [s.p, s])), asks = g.deal('steady', STEADY, 8), view = { type: 'tremor', ids: st.map((s) => s.p.id), e: st.map(() => 0), hp: st.map(() => 100), text: 'Quietos' }, pad = { type: 'motion', kind: 'still', art: 'tremor', hint: 'Ni un temblor' };
      await g.countdown(view, { ...pad, wait: true }); g.pads(pad); view.text = asks[0]; g.tv(view); let time = 0, at = 0;
      await g.live({ ms: 70000, hz: 10, input: (p, v) => { const s = of.get(p); if (s && obj(v)) s.e = num(v.e, 0, 40); },
        tick: (dt) => {
          time += dt; const k = Math.min(asks.length - 1, Math.floor(time / 8.5)); if (k !== at) { at = k; view.text = asks[k]; g.tvRt({ k: 'ask', m: asks[k] }); } if (time < 1.5) return;
          const lim = Math.max(g.kids ? 0.45 : 0.22, (g.kids ? 1.5 : 1.1) - time * 0.02); for (const s of st) if (s.hp > 0) { s.t = time; s.hp -= Math.min(6, Math.max(0, s.e - lim)) * dt * 16; if (s.hp <= 0 || !on(s.p)) { s.hp = 0; g.tvRt({ k: 'out', id: s.p.id }); g.pad(s.p, out('Pulso de gelatina', `${Math.round(time)} segundos`)); } }
          view.hp = st.map((s) => Math.round(s.hp)); view.e = st.map((s) => r2(s.hp > 0 ? s.e : 0)); g.tvRt({ k: 's', e: view.e, hp: view.hp, lim: r2(lim) }); return st.filter((s) => s.hp > 0).length < (st.length > 1 ? 2 : 1);
        } });
      const v = (s) => (s.hp > 0 ? 1000 + Math.round(s.hp) : s.t); if (st.length === 1) g.award(st[0].p, Math.min(1000, st[0].t * 15)); else g.awardRank(rankBy(st.filter((s) => !s.p.gone), (s) => -v(s)).map((l) => l.map((s) => s.p))); const w = [...st].sort((a, b) => v(b) - v(a))[0];
      await g.show({ ...view, over: true, win: st.length > 1 ? w.p.id : undefined }, 3000, (p) => ({ type: 'wait', title: p === w.p ? '¡Pulso de piedra!' : 'Te ha podido el café', sub: 'Mira la tele', ok: p === w.p })); await g.board(3500);
    }
  },
};

/** Por dónde va el cable en el instante `t`, de -1 a 1. La tele usa la misma cuenta. */
export const bend = (w, t) => { const f = Math.min(1, t / 3); return f * (Math.sin(t * w[0] + w[1]) * 0.45 + Math.sin(t * w[2] + w[3]) * 0.3); };
export const gap = (t, kids) => Math.max(kids ? 0.24 : 0.15, (kids ? 0.42 : 0.34) - t * 0.005);
export const wire = {
  id: 'wire', name: 'El cable', min: 1, tag: 'Movimiento', kids: true,
  pitch: 'Una anilla, un cable retorcido y tu pulso. Si roza, calambrazo.',
  how: ['Pon el móvil tumbado e inclínalo a los lados para mover tu anilla.', 'Sigue el cable en la tele sin rozarlo.', 'Con cinco calambres, fuera. Gana quien menos toque.'],
  async run(g) {
    const n = g.len(1, 2, 3), ms = 42000;
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const w = [rnd(0.7, 1), rnd(0, 6), rnd(1.5, 2.1), rnd(0, 6)].map(r2), st = g.active.map((p) => ({ p, x: 0, tx: 0, hits: 0, safe: 0, t: 0 })), of = new Map(st.map((s) => [s.p, s])), view = { type: 'wire', ids: st.map((s) => s.p.id), x: st.map(() => 0), hits: st.map(() => 0), w, at: 0, kids: g.kids }, pad = { type: 'motion', kind: 'tilt', art: 'wire', flat: true, hint: 'Sigue el cable en la tele' };
      await g.countdown(view, { ...pad, wait: true }); g.pads(pad); g.tv(view, ms); let time = 0;
      await g.live({ ms, hz: 30, input: (p, v) => { const s = of.get(p); if (s && obj(v)) s.tx = num(v.x, -1, 1); },
        tick: (dt) => {
          time += dt; const c = bend(w, time), wide = gap(time, g.kids);
          for (const [i, s] of st.entries()) { if (s.hits > 4 || !on(s.p)) continue; s.t = time; s.safe -= dt; s.x += (s.tx - s.x) * Math.min(1, dt * 9); if (time > 2 && s.safe <= 0 && Math.abs(s.x - c) > wide) { s.hits++; s.safe = 1.3; view.hits[i] = s.hits; g.tvRt({ k: 'zap', id: s.p.id, n: s.hits }); if (s.hits > 4) g.pad(s.p, out('Frito', 'Cinco calambres')); else g.padRt(s.p, { k: 'no', m: `¡Calambre! Van ${s.hits}` }); } }
          view.x = st.map((s) => r2(s.x)); view.at = r2(time); g.tvRt({ k: 's', at: view.at, x: view.x }); return !st.some((s) => s.hits < 5 && on(s.p));
        } });
      const v = (s) => (s.hits > 4 ? 1000 - s.t : s.hits); if (st.length === 1) g.award(st[0].p, st[0].hits > 4 ? st[0].t * 10 : 1000 - st[0].hits * 120); else g.awardRank(rankBy(st.filter((s) => !s.p.gone), v).map((l) => l.map((s) => s.p))); const lo = Math.min(...st.map(v));
      await g.show({ ...view, over: true }, 2600, (p) => { const s = of.get(p); return { type: 'wait', title: !s ? 'Mira la tele' : s.hits ? `${s.hits} ${s.hits === 1 ? 'calambre' : 'calambres'}` : '¡Ni un roce!', sub: 'Mira la tele', ok: !!s && v(s) === lo }; }); await g.board(3500);
    }
  },
};

export const angle = {
  id: 'angle', name: 'Ángulo perfecto', min: 1, tag: 'Movimiento', kids: true,
  pitch: 'La tele pide un ángulo y tú inclinas el móvil a ojo. Sin transportador.',
  how: ['Tumbado son cero grados. De pie, noventa.', 'Inclina el móvil hasta el ángulo que pide la tele.', 'Pulsa «Fijar» sin mover la muñeca. Gana quien más se acerque.'],
  async run(g) {
    const n = g.len(4, 6, 9); let was = 0;
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; let deg; do deg = int(8, 84); while (Math.abs(deg - was) < 12); was = deg; const view = { type: 'angle', deg }, ps = g.active;
      const got = await g.ask({ ms: 16000, tv: view, pad: { type: 'motion', kind: 'angle', art: 'angle', hint: `${deg} grados`, button: 'Fijar' }, check: (p, v) => (obj(v) && Number.isFinite(v.lock) ? { v: Math.round(clamp(v.lock, 0, 90)) } : null), sent: 'Fijado' });
      const off = (p) => Math.abs(got.get(p.id).v - deg), l = ps.filter((p) => got.has(p.id)); for (const p of l) g.award(p, Math.max(0, 1000 - off(p) * 45) + (off(p) < 9 ? 200 * got.get(p.id).left : 0)); const lo = Math.min(...l.map(off));
      await g.show({ ...view, need: undefined, done: undefined, marks: l.sort((a, b) => off(a) - off(b)).map((p) => [p.id, got.get(p.id).v]), over: true }, 5000, (p) => ({ type: 'wait', title: got.has(p.id) ? `${got.get(p.id).v} grados` : 'Sin fijar', sub: got.has(p.id) ? (off(p) ? `Te has ido por ${off(p)}` : '¡Clavado!') : 'Mira la tele', ok: got.has(p.id) && off(p) === lo }));
      if (r === Math.ceil(n / 2) - 1 && n > 4) await g.board(3500);
    }
    g.round = null; await g.board();
  },
};

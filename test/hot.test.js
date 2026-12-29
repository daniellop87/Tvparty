import test from 'node:test';
import assert from 'node:assert/strict';
import { draw, handScore, risk, mindPts, far } from '../server/games/hot.js';
import { HIGHER, GEAR } from '../server/content/hot.js';
import { GAMES, NEW, EASY, byId } from '../server/games/index.js';
import { HOLES, ROADS, SEG, road, rollBall } from '../server/games/wheels.js';
import { FOODS, roundness, share } from '../server/games/skill.js';
import { Client, boot } from './bot.js';

const hand = (...l) => { const h = { cards: [], state: 'in', x2: false, life: false }; for (const c of l) draw(h, c); return h; };

test('«Una más»: suma, dobla, salva y arruina', () => {
  assert.equal(handScore(hand(5, 7)), 240);
  assert.equal(handScore(hand(5, 'x2', 7)), 480);
  assert.equal(hand(5, 7, 5).state, 'bust'); assert.equal(handScore(hand(5, 7, 5)), 0);
  const saved = hand(5, 'life', 5); assert.equal(saved.state, 'in'); assert.equal(saved.life, false); assert.deepEqual(saved.cards, [5]);
  const seven = hand(1, 2, 3, 4, 5, 6, 7); assert.equal(seven.state, 'seven'); assert.equal(handScore(seven), 28 * 20 + 1000);
  assert.equal(risk(hand(5), [5, 5, 1, 2]), 0.5); assert.equal(risk(hand(5, 'life'), [5, 5]), 0);
});

test('«Telepatía» premia coincidir con una sola persona', () => {
  assert.ok(mindPts(2, 8) > mindPts(3, 8) && mindPts(3, 8) > mindPts(5, 8) && mindPts(5, 8) > mindPts(8, 8)); assert.equal(mindPts(1, 8), 0);
});

test('los datos de «¿Más o menos?» dan para cinco rondas sin empates dudosos', () => {
  for (const s of HIGHER) { assert.ok(s.l.length >= 10, s.q); assert.equal(new Set(s.l.map((x) => x[0])).size, s.l.length); for (const x of s.l) { assert.ok(x[1] > 0, x[0]); assert.ok(s.l.filter((y) => far(x[1], y[1], s.year)).length >= 6, x[0]); } }
  assert.equal(new Set(GEAR.map((x) => x[1])).size, GEAR.length); assert.ok(GEAR.length >= 40);
});

test('el catálogo por clases: las listas existen y la tele sigue lo que se mira', async () => {
  for (const id of [...NEW, ...EASY]) assert.ok(byId[id], id);
  const s = await boot(); try {
    const tv = await new Client(s.port).open({ t: 'tv' }), { code } = await tv.until((m) => m.t === 'hello'), p = await new Client(s.port).open({ t: 'join', code, name: 'Ana', avatar: 1 }); await p.until((m) => m.t === 'joined');
    p.send({ t: 'cmd', c: 'browse', tag: 'Reflejos' }); const r = await tv.until((m) => m.t === 'room' && m.browse === 'Reflejos'); assert.equal(byId[r.selected].tag, 'Reflejos');
    p.send({ t: 'cmd', c: 'browse', tag: '<b>' }); await tv.until((m) => m.t === 'room' && !m.browse);
    assert.ok(GAMES.length === 111);
  } finally { await s.close(); }
});

test('los récords se guardan y solo cuentan si se superan', async () => {
  const s = await boot(); try {
    const tv = await new Client(s.port).open({ t: 'tv' }), { code } = await tv.until((m) => m.t === 'hello'), p = await new Client(s.port).open({ t: 'join', code, name: 'Ana', avatar: 1 }); await p.until((m) => m.t === 'joined');
    p.send({ t: 'cmd', c: 'select', game: 'flappy' }); p.send({ t: 'cmd', c: 'start' }); await tv.until((m) => m.t === 'view');
    const r = [...s.hub.rooms.values()].find((x) => x.code === code), g = r.stage, who = g.players[0];
    assert.equal(await g.record(who, 10, 'metros'), true); assert.deepEqual(g.best(), { v: 10, name: 'Ana', unit: 'metros' }); assert.equal(await g.record(who, 9, 'metros'), false); assert.equal(g.best().v, 10);
  } finally { await s.close(); }
});

test('minigolf: los seis hoyos se pueden hacer con los golpes que hay', () => {
  for (const [n, H] of HOLES.entries()) {
    let from = [{ x: H.s[0], y: H.s[1] }], hits = 0, done = false;
    while (!done && hits < 4) {
      hits++; const next = [];
      for (const o of from) for (let t = -1; t <= 1 && !done; t += 0.04) for (const f of [0.15, 0.3, 0.45, 0.6, 0.8, 1]) {
        const a = Math.atan2(H.h[1] - o.y, H.h[0] - o.x) + t * 2, v = 14 + 104 * f, b = { ...o, vx: Math.cos(a) * v, vy: Math.sin(a) * v }; let k = 0, ok = false;
        while ((b.vx || b.vy) && k++ < 900 && !ok) ok = rollBall(b, H, 1 / 30); if (ok) { done = true; break; }
        assert.ok(k < 900, 'la bola se para'); assert.ok(!H.w.some(([x, y, w, h]) => b.x > x && b.x < x + w && b.y > y && b.y < y + h), 'la bola no se queda dentro de una pared'); next.push({ x: b.x, y: b.y });
      }
      from = next.filter((_, i) => i % 23 === 0);
    }
    assert.ok(done, `el hoyo ${n + 1} no sale en cuatro golpes`);
  }
});

test('corte y círculo: la báscula y la nota son justas', () => {
  const box = [[0, 0], [100, 0], [100, 100], [0, 100]], q = share(box, [-5, 25], [105, 25]); assert.equal(share(box, [50, -5], [50, 105]), 0.5); assert.ok(Math.abs(Math.min(q, 1 - q) - 0.25) < 1e-9);
  for (const f of FOODS) for (let a = 0; a < 3; a += 0.4) { // toda figura se puede partir en dos, y las dos partes suman el total
    let best = 1; for (let d = -50; d <= 50; d++) { const c = [50 - Math.sin(a) * d, 50 + Math.cos(a) * d], p = [c[0] - Math.cos(a) * 90, c[1] - Math.sin(a) * 90], r = [c[0] + Math.cos(a) * 90, c[1] + Math.sin(a) * 90], s = share(f.p, p, r); best = Math.min(best, Math.abs(s - 0.5)); assert.ok(Math.abs(s + share(f.p, r, p) - 1) < 1e-6, f.name); } assert.ok(best < 0.02, f.name);
  }
  const ring = (g, n = 90, end = 1) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2 * end, r = g(a); return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r]; });
  assert.ok(roundness(ring(() => 35)) > 98); const egg = roundness(ring((a) => 32 + 5 * Math.cos(2 * a))); assert.ok(egg > 50 && egg < 80, String(egg)); assert.ok(roundness(ring(() => 35, 60, 0.5)) < 50); assert.ok(roundness([...Array(40)].map((_, i) => [i * 2, 50])) < 30);
});

test('circuitos: cerrados, dentro de la tele y sin que la pista se pise a sí misma', () => {
  for (const pts of ROADS) {
    const r = road(pts), d = (i, j) => Math.hypot(r[i][0] - r[j][0], r[i][1] - r[j][1]); assert.equal(r.length, SEG); assert.ok(r.every((_, i) => d(i, (i + 1) % SEG) < 5));
    assert.ok(r.every(([x, y]) => x > 8 && x < 152 && y > 8 && y < 72), 'fuera: ' + r.filter(([x, y]) => !(x > 8 && x < 152 && y > 8 && y < 72)).join(' '));
    for (let i = 0; i < SEG; i++) for (let j = i + 22; j < SEG && SEG - j + i >= 22; j++) assert.ok(d(i, j) > 16, `se tocan en ${r[i]} y ${r[j]}: ${d(i, j)}`);
  }
});

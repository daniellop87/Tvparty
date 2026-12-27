import test from 'node:test';
import assert from 'node:assert/strict';
import { draw, handScore, risk, mindPts, far } from '../server/games/hot.js';
import { HIGHER, GEAR } from '../server/content/hot.js';
import { GAMES, NEW, EASY, byId } from '../server/games/index.js';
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
    assert.ok(GAMES.length === 100);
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

import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../server/index.js';
import { boot, Client, Bot } from './bot.js';
import { norm } from '../server/stage.js';
import { makeSum } from '../server/games/quiz.js';
import TRIVIA from '../server/content/trivia.js';
import { layCross, soup, score5 } from '../server/games/wordplay.js';
import { CROSS, FIVE } from '../server/content/wordplay.js';
import { solve, makeBoard, near } from '../server/games/boggle.js';
import { matchAnswer, waveScore } from '../server/games/teams.js';
import { SURVEY } from '../server/content/teams.js';
import { BAG, share, use } from '../server/items.js';
import ESTIMATE from '../server/content/estimate.js';

const open = [];
afterEach(async () => { for (const s of open.splice(0)) await s.close(); });
const settle = () => new Promise((r) => setTimeout(r, 80));

async function room(n, speed = 1) {
  const s = await boot(speed); open.push(s);
  const tv = await new Client(s.port).open({ t: 'tv' });
  const hello = await tv.until((m) => m.t === 'hello');
  const ps = [];
  for (let i = 0; i < n; i++) ps.push(await join(s, hello.code, 'J' + i));
  return { s, tv, ps, code: hello.code, hello };
}
async function join(s, code, name, extra) {
  const c = await new Bot(s.port).open(); const j = c.until((m) => m.t === 'joined' || m.t === 'err');
  c.send({ t: 'join', code, name, avatar: 3, ...extra }); c.answer = await j; return c;
}

test('admite 10 jugadores con colores distintos y rechaza al undécimo', async () => {
  const { s, tv, ps, code } = await room(10);
  assert.ok(ps.every((p) => p.answer.t === 'joined'));
  await settle();
  assert.equal(new Set(tv.room.players.map((p) => p.color)).size, 10);
  assert.equal((await join(s, code, 'Once')).answer.t, 'err');
});

test('rechaza códigos inexistentes y evita nombres repetidos', async () => {
  const { s, tv, code } = await room(0);
  assert.equal((await join(s, 'ZZZZ', 'A')).answer.code, 'room');
  await join(s, code, 'Ana'); await join(s, code, 'ana');
  await settle();
  assert.deepEqual(tv.room.players.map((p) => p.name), ['Ana', 'ana 2']);
});

test('solo manda el anfitrión, y el relevo es automático', async () => {
  const { s, tv, ps } = await room(3);
  ps[1].send({ t: 'cmd', c: 'select', game: 'trivia' });
  let up = tv.until((m) => m.t === 'room' && m.selected === 'math');
  ps[0].send({ t: 'cmd', c: 'select', game: 'math' });
  await up;
  up = tv.until((m) => m.t === 'room' && m.vip === ps[1].id);
  ps[0].close(); await up;
  up = tv.until((m) => m.t === 'room' && m.selected === 'trivia');
  ps[1].send({ t: 'cmd', c: 'select', game: 'trivia' }); await up;
});

test('quien manda saca a alguien, también a media partida, y decide si puede volver', async () => {
  const { s, tv, ps, code } = await room(4); ps[1].send({ t: 'cmd', c: 'kick', id: ps[2].id }); await settle(); assert.equal(tv.room.players.length, 4);
  ps[0].send({ t: 'cmd', c: 'kick', id: ps[0].id }); await settle(); assert.equal(tv.room.players.length, 4, 'no se saca a sí mismo');
  let bye = ps[3].until((m) => m.t === 'left'); ps[0].send({ t: 'cmd', c: 'kick', id: ps[3].id }); assert.match((await bye).m, /volver/); assert.equal((await join(s, code, 'J3')).answer.t, 'joined');
  const key = 'k'.repeat(32), x = await join(s, code, 'Pesado', { key }); assert.equal(x.answer.t, 'joined'); const go = tv.until((m) => m.t === 'room' && m.phase === 'game'); ps[0].send({ t: 'cmd', c: 'start' }); await go;
  bye = x.until((m) => m.t === 'left'); ps[0].send({ t: 'cmd', c: 'kick', id: x.id, ban: 1 }); await bye; await settle(); assert.ok(!tv.room.players.some((p) => p.id === x.id && !p.gone)); assert.equal(tv.room.phase, 'game');
  assert.match((await join(s, code, 'Otro', { token: x.token, resume: true })).answer.m, /sacado/); ps[0].send({ t: 'cmd', c: 'pardon', id: x.id }); await settle(); assert.equal((await join(s, code, 'Pesado', { token: x.token })).answer.t, 'joined');
});

test('quien se desconecta a media partida vuelve con su mando y su puesto', async () => {
  const { s, tv, ps, code } = await room(2, 20);
  ps[0].send({ t: 'cmd', c: 'select', game: 'estimate' }); ps[0].send({ t: 'cmd', c: 'start' });
  await ps[1].until((m) => m.t === 'view' && m.v.type === 'number');
  const { token, id } = ps[1]; ps[1].close();
  const back = await new Client(s.port).open();
  const view = back.until((m) => m.t === 'view');
  back.send({ t: 'join', code, token, resume: true });
  assert.equal((await view).v.type, 'number'); assert.equal(back.id, id);
  assert.equal(tv.room.players.length, 2);
  // La tele también puede recargarse sin perder la sala.
  const tv2 = await new Client(s.port).open(); const h = tv2.until((m) => m.t === 'hello');
  tv2.send({ t: 'tv', token: tv.msgs.find((m) => m.t === 'hello').token });
  assert.equal((await h).code, code);
});

test('entradas malformadas no tumban el servidor', async () => {
  const { s, tv, ps } = await room(2, 20);
  const junk = [null, 1, 'x', {}, [], { x: 'a', y: null }, { p: ['a', 1] }, { p: [1] }, { word: {} }, { typing: 5 }];
  for (const game of ['crossword', 'search', 'hidden', 'letters', 'draw', 'sumo', 'bomb', 'memory', 'balloon', 'tron']) {
    ps[0].send({ t: 'cmd', c: 'select', game }); ps[0].send({ t: 'cmd', c: 'start' });
    await tv.until((m) => m.t === 'view' && m.v.type !== 'intro' && m.v.game === game);
    for (let a = 0; a < 6; a++) for (const v of junk) for (const p of ps) p.send({ t: 'in', v, a });
    const up = tv.until((m) => m.t === 'room' && m.phase === 'lobby');
    await new Promise((r) => setTimeout(r, 150));
    assert.equal(tv.room.phase, 'game', game);
    ps[0].send({ t: 'cmd', c: 'lobby' }); await up;
    await new Promise((r) => setTimeout(r, 1100));
  }
});

test('el maratón encadena cinco juegos y corona a alguien', { timeout: 120000 }, async () => {
  const { s, tv, ps } = await room(4, 40);
  for (const p of ps) p.play(50);
  const end = tv.until((m) => m.t === 'view' && m.v.champions, 110000);
  ps[0].send({ t: 'cmd', c: 'opts', len: 0 }); ps[0].send({ t: 'cmd', c: 'marathon' });
  const { v } = await end;
  assert.equal(v.champions.length, 4); assert.equal(v.marathon.left, 0);
});

test('crucigramas bien cruzados, sopas con solución y colores de letras', () => {
  for (let i = 0; i < 40; i++) {
    const laid = layCross(CROSS, 12, 17, 11), at = new Map();
    assert.equal(laid.length, 12);
    for (const o of laid) [...o.w].forEach((c, k) => { const q = `${o.x + (o.dir ? 0 : k)},${o.y + (o.dir ? k : 0)}`; assert.ok(!at.has(q) || at.get(q) === c); at.set(q, c); });
    // Ninguna secuencia de letras seguidas puede ser algo que no hayamos colocado.
    for (const flip of [0, 1]) for (let y = 0; y < 17; y++) {
      const row = Array.from({ length: 18 }, (_, x) => at.get(flip ? `${y},${x}` : `${x},${y}`) || ' ').join('');
      for (const s of row.split(/ +/)) if (s.length > 1) assert.ok(laid.some((o) => o.w === s), s);
    }
    const { cells, spots } = soup(['perro', 'gato', 'raton'], 8, [[1, 0], [0, 1], [1, 1]]);
    for (const o of spots) { const n = o.w.length - 1; assert.equal([...o.w].map((_, k) => cells[(o.a[1] + (o.b[1] - o.a[1]) / n * k) * 8 + o.a[0] + (o.b[0] - o.a[0]) / n * k]).join(''), o.w); }
  }
  assert.equal(score5('perro', 'carro').join(''), '00222'); assert.equal(score5('oooll', 'lobos').join(''), '12010');
  assert.ok(FIVE.every((w) => /^[a-zñ]{5}$/.test(w)));
});

test('letras en guerra: caminos válidos y tableros con palabras de sobra', () => {
  assert.ok(solve([...'casatrepo'], 3).has('casa') === false && solve([...'cosarnpel'], 3).size > 5);
  for (let i = 0; i < 6; i++) {
    const { cells, words } = makeBoard(5); assert.ok(words.size >= 80, String(words.size));
    for (const [w, path] of words) { assert.equal(path.map((c) => cells[c]).join(''), w); assert.equal(new Set(path).size, path.length); assert.ok(path.every((c, k) => !k || near(c, path[k - 1], 5))); }
  }
});

test('lo más típico entiende variantes y no confunde respuestas', () => {
  for (const [q, a] of SURVEY) { assert.equal(a.length, 6, q); assert.equal(a.reduce((s, x) => s + x[1], 0), 100, q); a.forEach((x, i) => { assert.equal(matchAnswer(x[0], a), i, x[0]); x.slice(2).forEach((y) => assert.equal(matchAnswer(y, a), i, `${q}: ${y}`)); }); }
  const keys = SURVEY[0][1]; assert.equal(matchAnswer('LLAVE', keys), 0); assert.equal(matchAnswer('mi teléfono', keys), 1); assert.equal(matchAnswer('elefante', keys), -1);
  assert.deepEqual([0, 4, 8, 15, 40].map(waveScore), [4, 4, 3, 2, 0]);
});

test('los tomatazos llegan a la tele y al móvil, sin ráfagas ni a uno mismo', async () => {
  const { tv, ps } = await room(2); await settle();
  const got = []; tv.on = (m) => m.t === 'throw' && got.push(m); const hit = ps[1].until((m) => m.t === 'splat');
  ps[0].send({ t: 'throw', to: ps[1].id, k: 'tomato' }); ps[0].send({ t: 'throw', to: ps[1].id, k: 'pie' }); // dos juntos, que la red a veces los amontona
  for (let i = 0; i < 8; i++) ps[0].send({ t: 'throw', to: ps[1].id, k: 'hen' });
  ps[1].send({ t: 'throw', to: ps[1].id, k: 'pie' }); ps[1].send({ t: 'throw', to: ps[0].id, k: 'piano' });
  assert.equal((await hit).from, 'J0'); await settle(); assert.deepEqual(got.map((m) => m.k), ['tomato', 'pie']);
});

test('el botín: reparto, robos, escudo, doble y a quién no se deja', async () => {
  const { s, tv, ps } = await room(3); const R = [...s.hub.rooms.values()][0], [a, b, c] = R.players, SC = new Map([[a.id, 1000], [b.id, 600], [c.id, 100]]);
  const rank = () => [a, b, c].map((p) => ({ p, score: SC.get(p.id) })).sort((x, y) => y.score - x.score);
  const g = share(rank(), new Map([[a.id, 800], [b.id, 200]])); assert.equal(g.filter((x) => x.id === c.id).length, 2); assert.equal(g.filter((x) => x.id === a.id && x.why === 'star').length, 1); assert.equal(g.length, 3);
  for (let i = 0; i < 9; i++) share(rank(), new Map()); assert.equal(c.bag.length, BAG); assert.equal(new Set(c.bag).size, BAG);
  assert.deepEqual(share(rank().map((x) => ({ ...x, score: 0 })), new Map()), []); assert.deepEqual(share(rank().slice(0, 1), new Map()), []);
  const st = { scores: SC, active: [a, b, c], ranking: rank, stats: new Map([a, b, c].map((p) => [p.id, {}])), room: { speed: 1 } }, total = () => [...SC.values()].reduce((x, y) => x + y);
  const go = (p, k, to) => { p.used = 0; p.bag = [k]; return use(st, p, k, to?.id); };
  assert.equal(go(c, 'steal', a).n, 150); assert.equal(SC.get(a.id), 850); assert.equal(SC.get(c.id), 250); assert.equal(total(), 1700); assert.deepEqual(c.bag, []);
  assert.ok(go(b, 'steal', a).error, 'tregua'); assert.deepEqual(b.bag, ['steal']); assert.ok(go(b, 'steal', b).error); assert.ok(use(st, b, 'ice', a.id).error);
  a.calm = 0; go(a, 'shield'); assert.ok(a.fx.shield); const r = go(b, 'ice', a); assert.ok(r.blocked); assert.equal(b.hex.k, 'ice'); assert.ok(!a.hex && !a.fx.shield);
  assert.ok(go(a, 'robin').error); const h = go(c, 'robin'); assert.equal(h.to, a.id); assert.equal(h.hits.length, 2);
  a.fx.shield = true; const sum = total(), rb = go(c, 'robin'); assert.ok(rb.blocked && rb.n > 0); assert.equal(total(), sum); SC.set(a.id, SC.get(a.id) - rb.n); SC.set(c.id, SC.get(c.id) + rb.n);
  const was = SC.get(c.id); go(c, 'storm'); assert.equal(SC.get(c.id), was); assert.equal(SC.get(b.id), 615); st.closed = true; assert.ok(go(c, 'storm').error);
  assert.ok([...SC.values()].every((x) => x >= 0));
  // Fuera de una partida se guarda; apagado, no se usa.
  a.bag = ['storm']; const no = ps[0].until((m) => m.t === 'toast'); ps[0].send({ t: 'use', k: 'storm' }); assert.match((await no).m, /Guárdala/); assert.deepEqual(a.bag, ['storm']);
  tv.send({ t: 'cmd', c: 'opts', items: false }); await settle(); assert.equal(R.opts.items, false);
});

test('el hielo cae también en juegos en directo, no se pisa y se devuelve si no llega a caer', async () => {
  const { s, tv, ps } = await room(2); const R = [...s.hub.rooms.values()][0], [a, b] = R.players;
  tv.send({ t: 'cmd', c: 'select', game: 'stars' }); tv.send({ t: 'cmd', c: 'start' }); await tv.until((m) => m.t === 'view' && m.v.type === 'intro');
  const st = R.stage; a.bag = ['steal', 'storm', 'ice']; b.bag = [];
  const no = (k) => { a.used = 0; const w = ps[0].until((m) => m.t === 'toast'); ps[0].send({ t: 'use', k, to: b.id }); return w; };
  assert.match((await no('steal')).m, /nada que robar/); assert.match((await no('storm')).m, /Aún no hay puntos/); assert.equal(a.bag.length, 3);
  a.used = 0; ps[0].send({ t: 'use', k: 'ice', to: b.id }); await settle(); assert.equal(b.hex.k, 'ice'); assert.deepEqual(a.bag, ['steal', 'storm']);
  a.bag = ['ink']; b.calm = 0; assert.match((await no('ink')).m, /ya tiene una/); a.bag = ['steal', 'storm'];
  const hex = ps[1].until((m) => m.t === 'hex', 15000); const idle = () => ['wait', 'brief'].includes(ps[1].view.type); while (idle()) { st.skip(); await settle(); assert.ok(b.hex || !idle()); }
  while (!st.cur?.live) { st.skip(); await settle(); } assert.equal((await hex).k, 'ice'); assert.equal(b.hex, null);
  // Si la partida acaba sin que le toque jugar, la jugarreta vuelve a su bolsa; y los regalos del final se anuncian.
  st.scores.set(a.id, 500); b.hex = { k: 'ice', from: a.name, by: a.id }; const got = ps[1].until((m) => m.t === 'bag' && m.got); R.finish(st); assert.ok(a.bag.includes('ice')); assert.equal(b.hex, null); assert.equal((await got).got.why, 'next');
  st.abort();
});

test('en los juegos sin marcador entre rondas también caen jugarretas', { timeout: 20000 }, async () => {
  const { s, ps, tv } = await room(3, 20); const R = [...s.hub.rooms.values()][0]; ps.forEach((p) => p.play(30));
  R.opts.len = 1; R.start('estimate'); const m = await tv.until((x) => x.t === 'view' && x.v.type === 'numbers' && x.v.gifts, 15000); assert.ok(m.v.gifts.length); R.toLobby();
});

test('al acabar sale la tabla de la sesión, y el presentador no cuenta dos veces lo mismo', { timeout: 30000 }, async () => {
  const { s, ps, tv } = await room(3, 20); const R = [...s.hub.rooms.values()][0]; ps.forEach((p) => p.play(30)); R.opts.len = 0; const said = []; R.host.say = (k) => { said.push(k); };
  for (let i = 1; i < 4; i++) {
    const at = said.length; R.start('reflex'); const m = await tv.until((x) => x.t === 'view' && x.v.type === 'session' && x.v.n === i, 25000), r = m.v.rows;
    assert.equal(r.length, 3); assert.ok(r[0].stars >= r[1].stars && r[1].stars >= r[2].stars); assert.deepEqual(r.map((x) => x.was).sort(), [0, 1, 2]); for (const x of r) assert.equal(x.stars, R.players.find((p) => p.id === x.id).stars);
    const k = said.slice(at).filter((x) => /^s(first|lead|hold|tie|climb|fall|run|near|mid)$/.test(x)); assert.equal(k.length, 1); if (i === 1) assert.equal(k[0], 'sfirst');
  }
  R.toLobby();
});

test('modalidades: bandos, parejas y en pareja', async () => {
  const { fits, lineup, verdict } = await import('../server/modes.js'), { teamsOf, duosOf } = await import('../server/games/crew.js'), { s, tv, ps } = await room(5); const R = [...s.hub.rooms.values()][0], P = R.players, toast = (c) => c.until((m) => m.t === 'toast');
  ps[0].send({ t: 'cmd', c: 'mode', mode: 'sexes' }); ps[0].send({ t: 'side', v: 0 }); ps[1].send({ t: 'side', v: 0 }); ps[2].send({ t: 'side', v: 1 }); ps[3].send({ t: 'side', v: 9 }); await settle();
  assert.deepEqual(P.map((p) => p.side ?? null), [0, 0, 1, null, null]); let l = lineup('sexes', P).list; assert.deepEqual(l.map((x) => x.ps.length).sort(), [2, 3]); assert.ok(l[1].ps.length >= 2); // quien da igual va al bando pequeño
  R.start('boats'); const g = R.stage, t = teamsOf(g); assert.equal(t.get(P[0].id), 0); assert.equal(t.get(P[1].id), 0); assert.equal(t.get(P[2].id), 1); assert.deepEqual(R.names, ['Chicas', 'Chicos']); R.toLobby(); assert.equal(R.names, null);
  R.command({ c: 'mode', mode: 'pairs' }); ps[0].send({ t: 'mate', id: P[1].id }); await settle(); assert.equal(P[1].mate, P[0].id);
  ps[2].send({ t: 'mate', id: P[0].id }); await settle(); assert.equal(P[0].mate, P[2].id); assert.equal(P[1].mate, null); // cambiar de pareja deja suelta a la anterior
  l = lineup('pairs', P).list; assert.deepEqual(l.map((x) => x.ps.length).sort(), [2, 3]); R.start('halves'); assert.ok(duosOf(R.stage).some((d) => d.ps.includes(P[0]) && d.ps.includes(P[2]))); assert.equal(P.filter((p) => p.mate).length, 4); R.toLobby();
  R.start('boats'); const u = teamsOf(R.stage); assert.equal(u.get(P[0].id), u.get(P[2].id)); assert.equal(new Set(u.values()).size, 2); R.toLobby();
  R.command({ c: 'mode', mode: 'duo' }); const no = toast(ps[0]); R.start('talk', P[0].conn); assert.match((await no).m, /es para dos/); assert.equal(R.phase, 'lobby');
  assert.ok(!fits({ min: 2, duo: true }, 'free', 2)); assert.ok(!fits({ min: 2, pair: true }, 'sexes', 6)); assert.ok(fits({ min: 2, pair: true }, 'duo', 2)); assert.ok(lineup('sexes', [{ side: 0 }]).error); assert.ok(lineup('pairs', P.slice(0, 3)).error);
  const two = [{ k: 'a', name: 'A', ps: [{ id: 1 }, { id: 2 }] }, { k: 'b', name: 'B', ps: [{ id: 3 }] }], score = [{ id: 1, score: 100 }, { id: 2, score: 300 }, { id: 3, score: 250 }];
  assert.deepEqual(verdict(two, score).map((r) => r.win), [false, true]); assert.deepEqual(verdict(two, score, [2, 1]).map((r) => r.win), [true, false]); assert.ok(verdict(two, []).every((r) => !r.win)); assert.ok(tv);
});

test('el marcador de bandos sale tras el podio y va sumando la noche', async () => {
  const { s, tv, ps } = await room(4, 20), R = [...s.hub.rooms.values()][0]; R.command({ c: 'mode', mode: 'sexes' }); R.players.forEach((p, i) => R.takeSide(p, i % 2));
  for (const n of [1, 2]) { R.start('trivia'); await settle(); const st = R.stage; R.players.forEach((p, i) => st.scores.set(p.id, i % 2 ? 100 : 500)); const got = tv.until((m) => m.t === 'view' && m.v.type === 'sides', 5000), night = tv.until((m) => m.t === 'view' && m.v.type === 'session', 5000); R.finish(st); st.abort(); const { v } = await got; assert.deepEqual(v.rows.map((r) => [r.name, r.win, r.wins]), [['Chicas', true, n], ['Chicos', false, 0]]); await night; assert.equal(R.players[0].view.crew.win, true); R.toLobby(); }
  R.command({ c: 'reset' }); assert.equal(R.tally.size, 0); assert.ok(ps);
});

test('cada jugarreta llega al móvil de quien la hace y de quien la sufre', { timeout: 20000 }, async () => {
  const { s, ps } = await room(3, 5); const R = [...s.hub.rooms.values()][0], [a, b, c] = R.players; R.start('stars'); const st = R.stage; st.scores.set(a.id, 100); st.scores.set(b.id, 900); st.scores.set(c.id, 300);
  const use = (p, k, to) => { p.bag = [k]; p.used = 0; for (const q of R.players) q.calm = 0; R.useItem(p, { k, to: to?.id }); }, hit = (i, f) => ps[i].until((m) => m.t === 'hit' && f(m), 3000);
  use(a, 'steal', b); assert.ok((await hit(0, (m) => m.role === 'won')).n > 0); const sore = await hit(1, (m) => m.role === 'lost'); assert.ok(sore.n < 0); assert.equal(sore.by, a.id);
  use(a, 'storm'); assert.equal((await hit(2, (m) => m.k === 'storm')).role, 'lost'); b.fx = { shield: true }; use(c, 'steal', b); assert.equal((await hit(1, (m) => m.blocked)).role, 'saved'); assert.equal((await hit(2, (m) => m.blocked)).role, 'lost'); R.toLobby();
});

test('contenido y utilidades', () => {
  assert.equal(norm('  ¡Camión, ÑU! '), 'camion ñu');
  for (const q of TRIVIA) assert.equal(new Set(q.slice(1, 5)).size, 4, q[0]);
  assert.equal(new Set(TRIVIA.map((q) => q[0])).size, TRIVIA.length);
  for (const q of ESTIMATE) assert.ok(Number.isInteger(q[1]), q[0]);
  for (let i = 0; i < 3000; i++) {
    const m = makeSum(i % 14, i % 2 === 0);
    assert.equal(m.wrong.length, 3); assert.ok(!m.wrong.includes(m.res) && m.res >= 0);
    // eslint-disable-next-line no-eval
    assert.equal(eval(m.text.replace('−', '-').replace('×', '*').replace('÷', '/')), m.res);
  }
});

test('el reloj de los juegos en directo va a tiempo real, sea cual sea su ritmo', async () => {
  const { Stage } = await import('../server/stage.js');
  for (const hz of [2, 5, 30]) {
    let t = 0; const g = Object.create(Stage.prototype); g.players = []; g.room = { speed: 1 };
    const t0 = performance.now(); await g.live({ ms: 1300, hz, tick: (dt) => { t += dt; } });
    const real = (performance.now() - t0) / 1000;
    assert.ok(real - t < 1.4 / hz + 0.1, `${hz} pasos por segundo: ${t.toFixed(2)} de ${real.toFixed(2)} s`);
  }
});

test('el presentador llama a la gente por su nombre y se calla si se lo piden', async () => {
  const { tv, ps, s } = await room(2); tv.send({ t: 'audio' });
  await settle(); const m = tv.msgs.find((x) => x.t === 'say' && /J[01]/.test(x.text)); assert.ok(!m.clips && !/[{}!]{2}|\{/.test(m.text));
  ps[0].send({ t: 'cmd', c: 'opts', host: false }); await settle(); let said = 0; tv.on = (x) => { if (x.t === 'say') said++; };
  [...s.hub.rooms.values()][0].host.say('join', { a: 'J0' }, 2); await settle(); assert.equal(said, 0);
});

test('tutti frutti, penaltis y orden: reglas', async () => {
  const { fits, shoot } = await import('../server/games/party.js'); const { ORDER, PICTOS } = await import('../server/content/party.js');
  assert.ok(fits('Águila', 'A') && fits('la mesa', 'M') && !fits('casa', 'M') && !fits('M', 'M') && fits('Elefante', 'E'));
  assert.equal(shoot(4, 4, 0.5, 0.9).goal, false); assert.equal(shoot(3, 5, 0, 0).goal, true); assert.equal(shoot(0, 5, 0.05, 0.9).miss, 'fuera'); assert.equal(shoot(null, 1, 1, 1).goal, false);
  for (const o of ORDER) { assert.equal(o.items.length, 4); o.items.forEach((x, i) => assert.ok(!i || o.items[i - 1][1] < x[1], o.q)); }
  assert.equal(new Set(PICTOS.map((x) => x[1])).size, PICTOS.length);
});

test('música: melodías, archivos propios, YouTube y pulso', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { MELODIES, HITS } = await import('../server/content/music.js'), { mine, own } = await import('../server/songs.js'), { pulseOf } = await import('../server/games/music.js');
  assert.ok(MELODIES.length >= 30 && new Set(MELODIES.map((m) => m.title)).size === MELODIES.length); assert.equal(new Set(HITS.map((x) => x.title)).size, HITS.length);
  const { RECORDINGS } = await import('../server/content/recordings.js'), credits = RECORDINGS.length ? fs.readFileSync(new URL('../public/musica/CREDITOS.txt', import.meta.url), 'utf8') : '';
  assert.ok(new Set(RECORDINGS.map((s) => s.title)).size === RECORDINGS.length);
  const from = fs.readFileSync(new URL('../server/content/ORIGENES.md', import.meta.url), 'utf8'); for (const m of MELODIES) assert.ok(from.includes(`| ${m.title} |`), `Sin origen: ${m.title}`);
  for (const s of RECORDINGS) { assert.ok(fs.statSync(new URL(`../public${s.file}`, import.meta.url)).size > 1e5, s.title); assert.ok(credits.includes(s.title), s.title); }
  for (const m of MELODIES) assert.ok(m.notes.every(([n, d]) => (n === null || (n > 52 && n < 90)) && d > 0), m.title);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'canciones-')); fs.writeFileSync(path.join(dir, '01 - Queen - Uno.mp3'), 'x'.repeat(100)); fs.writeFileSync(path.join(dir, 'nota.txt'), 'x');
  fs.writeFileSync(path.join(dir, 'youtube.txt'), '# lista\nhttps://youtu.be/abcdefghijk | Una | 1999 | 30\nhttps://www.youtube.com/watch?v=ABCDEFGHIJK&t=3 | Dos | 2001\nesto no | X | 1990\nhttps://youtu.be/abcdefghijk | Tres\n');
  const [s, ...more] = mine(dir); assert.equal(s.title, 'Queen - Uno'); assert.equal(more.length, 0); assert.ok(!/Queen/.test(s.file));
  assert.deepEqual(own(dir).map((c) => [c.id, c.year, c.at]), [['abcdefghijk', 1999, 30], ['ABCDEFGHIJK', 2001, 0], ['abcdefghijk', null, 0]]);
  const http = await import('node:http'), { addClip, dropClip } = await import('../server/songs.js'); let status = 200;
  const yt = http.createServer((q, res) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify({ title: 'Grupo - Tema | nuevo (Official Video)' }))); await new Promise((ok) => yt.listen(0, ok)); const o = { dir, base: `http://127.0.0.1:${yt.address().port}` };
  assert.deepEqual(await addClip({ url: 'https://youtu.be/zzzzzzzzzzz?t=42', year: '2010' }, o), { id: 'zzzzzzzzzzz', title: 'Grupo - Tema nuevo', year: 2010, at: 42 });
  assert.match((await addClip({ url: 'https://youtu.be/zzzzzzzzzzz' }, o)).error, /ya está/); assert.match((await addClip({ url: 'https://example.com/a' }, o)).error, /enlace/);
  const { trackId } = await import('../server/songs.js'); assert.equal(trackId('https://m.soundcloud.com/un-grupo/mi-tema?si=1#t=1:05'), 'sc:un-grupo/mi-tema'); for (const x of ['https://soundcloud.com/un-grupo', 'https://soundcloud.com/un-grupo/sets/uno', 'https://malo.com/soundcloud.com/a/b', 'https://soundcloud.com/discover/sets']) assert.equal(trackId(x), undefined, x);
  const sc = { url: 'https://soundcloud.com/un-grupo/mi-tema#t=1:05', title: 'Tema', year: 1999 }; assert.deepEqual(await addClip(sc, o), { id: 'sc:un-grupo/mi-tema', title: 'Tema', year: 1999, at: 65 }); assert.match((await addClip(sc, o)).error, /ya está/); dropClip('sc:un-grupo/mi-tema', dir);
  status = 401; assert.match((await addClip({ url: 'https://youtu.be/yyyyyyyyyyy' }, o)).error, /no se deja poner fuera de YouTube/); yt.close(); assert.equal((await addClip({ url: 'https://youtu.be/yyyyyyyyyyy', title: 'A mano' }, { ...o, base: 'http://127.0.0.1:9' })).title, 'A mano');
  assert.equal(own(dir).length, 5); dropClip('zzzzzzzzzzz', dir); assert.equal(own(dir).length, 4); assert.match(fs.readFileSync(path.join(dir, 'youtube.txt'), 'utf8'), /# lista/);
  const { addList } = await import('../server/songs.js'); assert.deepEqual(addList('https://youtu.be/listalista1 | Uno | 1980 |  | mayores\r\nnada\nhttps://youtu.be/listalista2 | Dos | 1990 | 12 | cantar\nhttps://youtu.be/listalista1 | Otra', dir), { added: 2 });
  assert.deepEqual(own(dir).slice(-2), [{ id: 'listalista1', title: 'Uno', year: 1980, at: 0, kids: false }, { id: 'listalista2', title: 'Dos', year: 1990, at: 12, sing: true }]); assert.match(addList('https://youtu.be/listalista1 | Uno', dir).error, /ninguna/);
  const { port } = await room(1).then((r) => r.s); const u = `http://127.0.0.1:${port}`;
  const res = await fetch(u + s.file, { headers: { range: 'bytes=10-19' } }); assert.equal(res.status, 206); assert.equal((await res.text()).length, 10);
  assert.equal((await fetch(`${u}/canciones/youtube.txt`)).status, 404); assert.equal((await fetch(`${u}/canciones/..%2fpackage.json`)).status, 404); fs.rmSync(dir, { recursive: true });
  const at = (gap, n = 12) => Array.from({ length: n }, (_, i) => i * gap);
  assert.equal(pulseOf(at(500), 500).err, 0); assert.equal(pulseOf(at(1000), 500).err, 0); assert.ok(pulseOf(at(550), 500).err > 9); assert.equal(pulseOf(at(500, 3), 500), null);
});

test('los ajustes piden código la primera vez, contraseña después, y no sueltan la clave', async () => {
  const { Settings } = await import('../server/settings.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ajustes-')), file = path.join(dir, '.ajustes.json');
  const settings = new Settings(file), voice = { apply() { this.n = (this.n || 0) + 1; }, status: { state: 'ready' }, sample: async () => 'local-x.mp3', say: async () => null, learn() {} };
  const s = createServer({ settings, voice }); await new Promise((r) => s.server.listen(0, r)); const at = `http://127.0.0.1:${s.server.address().port}/api/ajustes`; let jar = '';
  const go = async (method, p, m, head = { 'x-tvparty': '1' }) => { const r = await fetch(at + p, { method, headers: { ...head, cookie: jar }, body: m && JSON.stringify(m) }), c = r.headers.get('set-cookie'); if (c) { assert.match(c, /HttpOnly; SameSite=Strict/); jar = c.split(';')[0]; } return [r.status, await r.json()]; };
  assert.deepEqual(await go('GET', ''), [401, { error: 'Entra otra vez.', first: true }]); assert.equal((await go('POST', '', { voice: 'no' }))[0], 401);
  assert.equal((await go('POST', '/entrar', { code: 'NO', pass: 'secreto123' }))[0], 403); const code = settings.code(); assert.equal((await go('POST', '/entrar', { code, pass: 'corta' }))[0], 400);
  assert.equal((await go('POST', '/entrar', { code: code.toLowerCase(), pass: 'secreto123' }))[0], 200); assert.equal((await go('POST', '/entrar', { code, pass: 'otra-clave' }))[0], 403);
  assert.equal((await go('POST', '', { voice: 'mujer' }, {}))[0], 403); assert.equal((await go('POST', '', { voice: 'mujer' }))[1].voice, 'mujer'); assert.equal(voice.n, 1);
  for (const bad of [{ pin: '12' }, { pin: 'abcd' }, { limit: 5 }, { url: 'javascript:1' }, { voice: 'x' }]) assert.equal((await go('POST', '', bad))[0], 400);
  settings.save({ elevenKey: 'sk_supersecreta' }); const seen = await go('POST', '', { pin: '2468', url: 'https://tv.example.com/' }); assert.ok(seen[1].hasKey && !JSON.stringify(seen).includes('supersecreta')); assert.equal(seen[1].url, 'https://tv.example.com');
  assert.equal(fs.statSync(file).mode & 0o777, 0o600); assert.ok(!fs.readFileSync(file, 'utf8').includes('secreto123')); assert.equal((await fetch(at.replace('/api/ajustes', '/audio/.ajustes.json'))).status, 404);
  // abrir sala: con PIN; quien ya tiene sala vuelve sin él
  const tv = await new Client(s.server.address().port).open({ t: 'tv' }); await tv.until((m) => m.t === 'pin'); tv.send({ t: 'tv', pin: '1111' }); assert.match((await tv.until((m) => m.t === 'pin')).bad, /no es/); tv.send({ t: 'tv', pin: '2468' }); const hi = await tv.until((m) => m.t === 'hello'); assert.match(hi.url || JSON.stringify(hi), /tv\.example\.com/);
  const again = await new Client(s.server.address().port).open({ t: 'tv', token: hi.token }); await again.until((m) => m.t === 'hello');
  assert.equal((await go('POST', '/clave', { old: 'mal', pass: 'nueva-clave' }))[0], 403); const old = jar; assert.equal((await go('POST', '/clave', { old: 'secreto123', pass: 'nueva-clave' }))[0], 200); assert.equal((await go('GET', ''))[0], 200); jar = old; assert.equal((await go('GET', ''))[0], 401);
  jar = ''; for (let i = 0; i < 10; i++) await go('POST', '/entrar', { pass: 'x' }); assert.equal((await go('POST', '/entrar', { pass: 'nueva-clave' }))[0], 429);
  tv.close(); again.close(); s.server.closeAllConnections(); await new Promise((r) => s.server.close(r)); fs.rmSync(dir, { recursive: true });
});

test('las cartas encajan en la frase con las contracciones del español', async () => {
  const { fit } = await import('../server/games/laughs.js'), { BLANKS, CARDS } = await import('../server/content/laughs.js');
  assert.deepEqual(fit('Por culpa de ___.', 'el gato'), ['Por culpa del ___.', 'gato']); assert.deepEqual(fit('Gracias a ___.', 'el gato'), ['Gracias al ___.', 'gato']);
  assert.deepEqual(fit('Vienen a por ___.', 'el gato'), ['Vienen a por ___.', 'el gato']); assert.deepEqual(fit('Por culpa de ___.', 'un gato'), ['Por culpa de ___.', 'un gato']);
  for (const b of BLANKS) { assert.equal(b.split('___').length, 2, b); for (const c of CARDS) assert.ok(!/ (de|a) el /.test(' ' + fit(b, c).reduce((t, x) => t.replace('___', x)))); }
  assert.ok(CARDS.length >= 10 * 6 + 10 && new Set(CARDS).size === CARDS.length); // diez manos de seis, y para reponer
});

test('cada juego tiene su explicación, y se pasa cuando todos la entienden o lo pide quien manda', { timeout: 20000 }, async () => {
  const { GUIDE } = await import('../server/content/guide.js'), { GAMES } = await import('../server/games/index.js');
  assert.deepEqual(Object.keys(GUIDE).sort(), GAMES.map((g) => g.id).sort());
  for (const [id, l] of Object.entries(GUIDE)) { assert.equal(l.length, 4, id); for (const t of l) assert.ok(t.length > 14 && t.length < 190 && /[.!?…]$/.test(t), `${id}: ${t}`); }
  const { s, tv, ps } = await room(3, 5); const R = [...s.hub.rooms.values()][0], page = (n) => tv.until((m) => m.t === 'view' && m.v.type === 'intro' && m.v.page === n, 8000), past = () => tv.until((m) => m.t === 'view' && m.v.type !== 'intro' && m.v.game, 3000);
  const a = page(0), b = page(1); R.start('trivia'); assert.equal((await a).v.short, false); assert.equal(ps[0].view.type, 'brief'); await b;
  ps[0].send({ t: 'in', v: 'ok' }); ps[1].send({ t: 'in', v: 'ok' }); await settle(); assert.ok(R.stage.briefing); const out = past(); ps[2].send({ t: 'in', v: 'ok' }); await out; assert.equal(R.stage.briefing, null); R.toLobby();
  // La segunda vez, solo el resumen; y con alguien nuevo en la mesa, otra vez entera.
  const c = page(0); R.start('trivia'); assert.equal((await c).v.short, true); const go = past(); ps[0].send({ t: 'cmd', c: 'skip' }); await go; R.toLobby();
  R.taught.get('trivia').delete(R.players[1].id); const d = page(0); R.start('trivia'); assert.equal((await d).v.short, false); const jump = past(); ps[0].send({ t: 'cmd', c: 'skip' }); await jump; R.toLobby();
});

test('acertar antes da más puntos, y el retardo de la red no penaliza', async () => {
  const { s } = await room(4, 5); const R = [...s.hub.rooms.values()][0]; R.start('trivia'); const st = R.stage, [a, b, c, d] = R.players;
  const got = new Map([[a.id, { v: 1, left: 0.4, t: 9000 }], [b.id, { v: 1, left: 0.9, t: 1500 }], [c.id, { v: 2, left: 0.95, t: 700 }], [d.id, { v: 1, left: 0.7, t: 4500 }]]);
  const pts = st.race(got, (_, x) => x.v === 1); assert.equal(pts.size, 3); assert.ok(pts.get(b.id) > pts.get(d.id) && pts.get(d.id) > pts.get(a.id) && pts.get(a.id) > 400); assert.ok(pts.get(b.id) - pts.get(a.id) > 250); assert.ok(pts.get(b.id) <= 1000);
  assert.deepEqual(st.swift.map((x) => x.id), [b.id, d.id, a.id]); assert.equal(st.swift[0].s, '1,5');
  a.conn.lag = 80; R.tv.lag = 20; assert.equal(st.lag(a), 100); assert.ok(Math.abs(performance.now() - 100 - st.when(a)) < 5); assert.equal(st.lag(a, false), 80); st.abort();
});

test('juegos con videoclip: canciones distintas, sin repetir hasta que se acaben y sin los vídeos que fallan', async () => {
  const { playlist } = await import('../server/games/disco.js'), g = { kids: false, room: { opts: { sound: 0 }, dud: new Set() } };
  const a = playlist(g, 12), b = playlist(g, 12); assert.equal(new Set([...a, ...b].map((s) => s.title)).size, 24); assert.ok(a.every((s) => s.song && !s.id));
  for (let i = 0; i < 8; i++) { const l = playlist(g, 18); assert.equal(new Set(l.map((s) => s.title)).size, 18); }
  assert.ok(playlist({ ...g, kids: true }, 12).length === 12);
});

test('con vídeo, el reloj espera a que suene; si el vídeo falla, se pasa a otro', { timeout: 20000 }, async () => {
  const { Stage } = await import('../server/stage.js'); const { s, tv } = await room(2), R = s.hub.rooms.values().next().value;
  const g = new Stage(R, { id: 'hits' }, R.opts), view = (id) => ({ type: 'clip', id, at: 0, title: 'X' });
  let early = false; tv.on = (m) => { if (m.t === 'view' && m.v.id === 'aaaaaaaaaaa') { assert.equal(m.v.timer, undefined); setTimeout(() => { early = !!g.tvView?.timer; tv.send({ t: 'roll', id: 'aaaaaaaaaaa' }); }, 300); } if (m.t === 'view' && m.v.id === 'bbbbbbbbbbb') tv.send({ t: 'dud', id: 'bbbbbbbbbbb' }); };
  const clock = tv.until((m) => m.t === 'rt' && m.k === 'timer'), t0 = Date.now(), v = view('aaaaaaaaaaa');
  assert.equal(await g.cue(v, 5000), true); assert.ok(Date.now() - t0 >= 280 && !early); assert.ok((await clock).timer.left > 4500); assert.ok(v.timer);
  const t1 = Date.now(); assert.equal(await g.cue(view('bbbbbbbbbbb'), 5000), false); assert.ok(Date.now() - t1 < 2000);
  assert.equal(await g.cue(view('bbbbbbbbbbb'), 5000), false); assert.equal(await g.ask({ ms: 5000, tv: view('bbbbbbbbbbb'), pad: { type: 'number' }, check: () => ({ v: 1 }) }), null);
});

test('la lista de serie viene puesta, se quita a trozos o entera, y convive con la de casa', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), S = await import('../server/songs.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lista-')), n = S.STOCK.length, one = S.STOCK[100];
  assert.ok(n > 1400 && new Set(S.STOCK.map((c) => c.id)).size === n && new Set(S.STOCK.map((c) => c.title)).size === n); assert.ok(S.STOCK.filter((c) => c.kids !== false).length >= 30);
  assert.equal(S.clips(dir).length, n); S.dropClip(one.id, dir); S.dropClip(one.id, dir); assert.equal(S.clips(dir).length, n - 1); assert.equal(S.stock(dir).gone, 1);
  S.addList(`https://youtu.be/${one.id} | La mía | 1999\nhttps://youtu.be/nuevanueva1 | Otra | 2000`, dir); assert.equal(S.clips(dir).length, n + 1); assert.equal(S.clips(dir)[0].title, 'La mía');
  S.setStock({ on: false }, dir); assert.equal(S.clips(dir).length, 2); assert.equal(S.stock(dir).on, false); S.setStock({ on: true, back: true }, dir); assert.deepEqual([S.stock(dir).gone, S.clips(dir).length], [0, n + 1]); fs.rmSync(dir, { recursive: true });
});

test('con YouTube, todas las rondas llevan vídeo; sin él, se nota enseguida y suenan las melodías', { timeout: 40000 }, async () => {
  const { Stage } = await import('../server/stage.js'), { song, tune, films } = await import('../server/games/music.js'), { chairs } = await import('../server/games/disco.js');
  const play = async (def, on, len = 0) => {
    const { s, tv, ps } = await room(2), R = s.hub.rooms.values().next().value, seen = [], ids = []; R.speed = 40; R.audible = true; R.opts.len = len; R.opts.host = false;
    tv.on = (m) => { if (m.t !== 'view') return; const v = m.v, id = v.track?.id || v.type === 'clip' && v.id; if (['listen', 'tuning', 'chairs'].includes(v.type) && !v.reveal && !v.over) seen.push([v.type, id ? 'video' : v.track?.song || v.song ? 'melodia' : '']); if (id && !v.reveal && ids.at(-1)?.[1] !== id) ids.push([v.type, id]); if (id && !v.reveal) tv.send({ t: on ? 'roll' : 'dud', id }); };
    for (const p of ps) p.play?.(40); const g = new Stage(R, def, R.opts); R.stage = g; await def.run(g).catch((e) => { if (!/abort/i.test(String(e))) throw e; }); return { seen, ids, R, g };
  };
  const a = await play(song, true); assert.ok(a.seen.length > 4); assert.ok(a.seen.every((x) => x[1] === 'video'), JSON.stringify(a.seen)); assert.equal(a.R.heard, true); await tune(a.g); assert.equal(a.seen.filter((x) => x[0] === 'tuning').length, 1);
  assert.equal(a.ids[0][0], 'tuning'); assert.equal(new Set(a.ids.map((x) => x[1])).size, a.ids.length); assert.equal(a.ids.length, a.seen.length - 1, 'la de la prueba es la primera de la partida');
  const { timeline } = await import('../server/games/disco.js'); for (const def of [chairs, timeline]) { const x = await play(def, true); assert.equal(x.R.tuned, null, `${def.id} no la aprovecha`); }
  const b = await play(song, false); assert.deepEqual(b.seen.filter((x) => x[0] === 'tuning').length, 3); assert.ok(b.seen.filter((x) => x[0] === 'listen').length >= 4 && b.seen.filter((x) => x[0] === 'listen').every((x) => x[1] === 'melodia')); assert.equal(films(b.g, () => true).length, 0); assert.equal(b.R.dud.size, 0, 'los vídeos no tienen la culpa'); b.R.deaf = 0; assert.ok(films(b.g, () => true).length > 1400);
  const c = await play(chairs, false); assert.ok(c.seen.some((x) => x[0] === 'chairs' && x[1] === 'melodia'));
});

test('un vídeo que no se deja se aparta sin culpar a YouTube, y las teles cuentan qué ha pasado', async () => {
  const { s, tv } = await room(1), R = s.hub.rooms.values().next().value;
  for (const id of ['a1', 'a2', 'a3', 'a4']) R.flop(id, 150); assert.equal(R.deaf, 0); assert.equal(R.dud.size, 4);
  tv.send({ t: 'dud', id: 'zz', code: 'mudo', ua: 'Web0S\u0007', log: ['0.0 abre', { x: 1 }] }); await new Promise((ok) => { setTimeout(ok, 80); });
  const f = s.hub.films[0]; assert.deepEqual([f.ok, f.code, f.ua, f.log.length], [false, 'mudo', 'Web0S ', 2]); assert.ok(R.mutes); R.flop('b1', 'mudo'); R.flop('b2', 'mudo'); assert.ok(R.deaf > Date.now());
});

test('SoundCloud: escoge la grabación buena, sigue donde iba y solo entra cuando YouTube falla', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), http = await import('node:http'), { Cloud, choose } = await import('../server/soundcloud.js'), { cloudList } = await import('../server/songs.js');
  const t = (title, user, x) => ({ kind: 'track', title, user: { username: user }, permalink_url: `https://soundcloud.com/${user.toLowerCase().replace(/\W/g, '-')}/${title.toLowerCase().replace(/\W+/g, '-')}`, access: 'playable', sharing: 'public', embeddable_by: 'all', duration: 2e5, playback_count: 5, ...x });
  const l = [t('Hello (Remix)', 'DJ Paco', { playback_count: 1e9 }), t('Hello', 'Otra Gente', { playback_count: 1e8 }), t('Hello', 'Adele', { access: 'preview' }), t('Adele - Hello', 'subidas', { access: 'blocked' })];
  assert.equal(choose('Hello, de Adele', l), l[2]); assert.equal(choose('Goodbye, de Adele', l), null); assert.equal(choose('Hello, de Adele', [t('Hello', 'Adele', { permalink_url: 'javascript:alert(1)' })]), null);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nube-')); let asks = 0, stop = 0; const srv = http.createServer((q, r) => { if (q.url === '/oauth/token') return r.writeHead(q.headers.authorization.startsWith('Basic ') ? 200 : 401).end('{"access_token":"x","expires_in":3600}'); asks++; if (stop && asks > stop) return r.writeHead(429).end(); r.end(JSON.stringify(/Adele/.test(q.url) ? l : [])); }); await new Promise((ok) => { srv.listen(0, ok); });
  const base = `http://127.0.0.1:${srv.address().port}`, songs = [{ id: 'aaaaaaaaaaa', title: 'Hello, de Adele', year: 2015, kids: false }, { id: 'bbbbbbbbbbb', title: 'Nada, de Nadie' }, { id: 'ccccccccccc', title: 'Hello, de Adele' }], c = new Cloud({ data: { cloud: { id: 'i', secret: 's' } } }, { dir, songs, api: base, auth: base, gap: 1 });
  try {
    stop = 2; await c.run(); assert.match(c.status.error, /mañana/); assert.equal(c.status.done, 2); stop = 0; asks = 0; await c.run(); assert.equal(asks, 1); assert.deepEqual([c.status.done, c.status.found, c.on], [3, 2, false]);
    assert.deepEqual(cloudList(dir)[0], { id: 'sc:adele/hello', title: 'Hello, de Adele', year: 2015, at: 0, kids: false });
  } finally { srv.close(); fs.rmSync(dir, { recursive: true }); }
});

test('la música de fondo: cada momento, la suya, y lo que se borra deja de sonar', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), { check, files, score } = await import('../server/score.js'), { GAMES } = await import('../server/games/index.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'amb-')); fs.writeFileSync(path.join(dir, 'Mi fiesta.mp3'), 'x'); fs.writeFileSync(path.join(dir, 'nota.txt'), 'x'); const c = (p, m) => check(p, m, GAMES, dir);
  assert.equal(files(dir).length, 1); assert.deepEqual(c('lobby', { list: ['f:Mi fiesta.mp3', 't:gala', 'f:../x.mp3', 't:nada'], vol: 9 }), { value: { list: ['f:Mi fiesta.mp3', 't:gala'], vol: 1.5 } }); assert.deepEqual(c('gala', {}), { value: null }); assert.ok(c('nada', {}).error); assert.ok(c('g:song', { off: true }).error); assert.deepEqual(c(`g:${GAMES.find((g) => g.tag === 'Palabras').id}`, { off: true }).value, { off: true });
  const conf = { lobby: { list: ['f:Mi fiesta.mp3', 't:gala'] }, final: { off: true } }, s = score(conf, dir); assert.match(s.lobby.l[0].u, /^\/canciones\/amb[\w-]+\.mp3$/); assert.deepEqual([s.lobby.l[1], s.final], [{ t: 'gala' }, { off: 1 }]);
  fs.unlinkSync(path.join(dir, 'Mi fiesta.mp3')); assert.deepEqual(score(conf, dir).lobby.l, [{ t: 'gala' }]); fs.rmSync(dir, { recursive: true });
});

test('aunque YouTube rechace muchas canciones, la partida sigue con vídeos; y sin YouTube, «¿De qué año es?» también suena', { timeout: 40000 }, async () => {
  const { Stage } = await import('../server/stage.js'), { song, hits, films } = await import('../server/games/music.js'), { timeline } = await import('../server/games/disco.js'), { Settings } = await import('../server/settings.js'), fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'no-'));
  const play = async (def, answer, deaf = 0) => {
    const { s, tv, ps } = await room(2), R = s.hub.rooms.values().next().value, seen = []; let n = 0; s.hub.settings = new Settings(path.join(dir, `${def.id}${deaf}.json`)); R.speed = 40; R.audible = true; R.opts.len = 2; R.opts.host = false; R.deaf = deaf;
    tv.on = (m) => { const v = m.v, id = m.t === 'view' && (v.track?.id || v.type === 'clip' && v.id); if (m.t !== 'view') return; if (['listen', 'clip', 'timeline'].includes(v.type) && !v.reveal) seen.push(id ? 'video' : v.track?.song || v.song ? 'melodia' : 'nada'); if (id && !v.reveal) tv.send(answer(n++) ? { t: 'roll', id } : { t: 'dud', id, code: 150 }); };
    for (const p of ps) p.play?.(40); const g = new Stage(R, def, R.opts); R.stage = g; await def.run(g).catch((e) => { if (!/abort/i.test(String(e))) throw e; }); return { seen, R, g, s };
  };
  try {
    for (const def of [song, hits]) { const a = await play(def, (n) => n % 4 === 3); assert.ok(a.seen.length > 25 && a.seen.every((x) => x === 'video'), `${def.id}: ${a.seen}`); assert.equal(a.R.deaf, 0); const no = Object.keys(a.s.hub.settings.data.refused); assert.ok(no.length > 15); a.R.dud.clear(); assert.ok(!films(a.g, () => true).some((v) => no.includes(v.id))); }
    for (const def of [hits, timeline]) { const b = await play(def, () => false, Date.now() + 1e6); assert.ok(b.seen.length > 5 && b.seen.every((x) => x === 'melodia'), `${def.id}: ${b.seen}`); }
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('la letra: solo versiones de esa canción, la que dura como el vídeo, y solo la ve el jurado', { timeout: 40000 }, async () => {
  const { fit, pick, parse, split } = await import('../server/lyrics.js'), { blackout } = await import('../server/games/disco.js'), { Stage } = await import('../server/stage.js');
  const lrc = (n) => Array.from({ length: 12 }, (_, i) => `[00:${String(i * 4 + n).padStart(2, '0')}.50] verso inventado ${n} ${i}`).join('\n');
  assert.deepEqual(split('Un tema, de Alguien'), ['Un tema', 'Alguien']); assert.deepEqual(parse('[01:02.50] hola\n[ar: x]\n[00:01.00]'), [[62.5, 'hola']]);
  const l = fit('Un tema, de Alguien', [{ trackName: 'Un Tema', artistName: 'ALGUIEN', duration: 200, syncedLyrics: lrc(1) }, { trackName: 'Otro', artistName: 'Alguien', duration: 180, syncedLyrics: lrc(2) }, { trackName: 'Un tema (radio)', artistName: 'Alguien y más', duration: 180, syncedLyrics: lrc(3) }, { trackName: 'Un tema', artistName: 'Alguien', duration: 180, syncedLyrics: null }]);
  assert.equal(l.length, 2); assert.equal(pick(l, 181).lines[0][1], 'verso inventado 3 0'); assert.equal(pick(l, 181).sync, true); assert.equal(pick(l, 240).sync, false); assert.equal(pick([], 1), null);
  for (const on of [true, false]) {
    const { s, tv, ps } = await room(3), R = s.hub.rooms.values().next().value, saw = new Map(ps.map((p) => [p, 0])), bad = []; R.speed = 12; R.audible = true; R.opts.host = false; R.opts.len = 0; s.hub.settings = { data: { lyrics: on }, pin: '' }; s.hub.lyrics.find = async () => l; let star = null, rt = 0;
    tv.on = (m) => { if (m.t !== 'view') return; const v = m.v, id = v.track?.id; if (id) tv.send({ t: 'roll', id }); if (v.type === 'solo') { star = v.star; if (id) { setTimeout(() => tv.send({ t: 'pos', id, at: 41, dur: 180 }), 60); setTimeout(() => tv.send({ t: 'pos', id, at: 47, dur: 180 }), 400); } } };
    for (const p of ps) { p.play?.(40); const old = p.on; p.on = (m) => { old?.call(p, m); if (m.t === 'view' && m.v.type === 'lyrics') { saw.set(p, saw.get(p) + 1); if (p.id === star || !m.v.sync || Math.abs(m.v.at - 41) > 1) bad.push([p.id, star, m.v.at]); } if (m.t === 'rt' && m.k === 'at') rt++; }; }
    const g = new Stage(R, blackout, R.opts); R.stage = g; await blackout.run(g).catch((e) => { if (!/abort/i.test(String(e))) throw e; });
    const n = [...saw.values()].reduce((a, b) => a + b, 0); if (on) { assert.ok(n >= 4, String(n)); assert.deepEqual(bad, []); assert.ok(rt > 0); } else assert.equal(n, 0);
  }
});

test('bingo de bolas: solo vale lo que ha salido, hay que cantarlo, y mentir sale caro', { timeout: 30000 }, async () => {
  const { Stage } = await import('../server/stage.js'), { balls } = await import('../server/games/bingo.js'), { CALLS, NICK } = await import('../server/content/bingo.js'); assert.equal(new Set(NICK).size, 90); assert.equal(CALLS[21], '¡El veintidós! | Los dos patitos.');
  const { s, tv, ps } = await room(3), R = s.hub.rooms.values().next().value, said = [], out = new Set(), big = []; R.speed = 25; R.opts.host = true; R.opts.len = 0; const say = R.host.say.bind(R.host); R.host.say = (k, ...a) => { said.push(k); return say(k, ...a); };
  const rts = []; tv.on = (m) => { if (m.t === 'rt') rts.push(m); if (m.t !== 'view') return; if (m.v.type === 'balls' && m.v.n) out.add(m.v.n); if (m.v.type === 'big') big.push(m.v.title); };
  let lied = false, early = false; ps.forEach((p, i) => { let v = null, got = [], line = false; p.on = (m) => { if (m.t === 'view') { v = m.v; if (v.type === 'balls') { got = [...v.got]; line = v.line; } if (v.type === 'tap') p.send({ t: 'in', v: 'tap' }); if (v.type === 'choice') p.send({ t: 'in', v: v.options[0].id, a: v.ask }); } if (m.t === 'rt' && m.k === 'yes') got.push(m.i); if (m.t === 'rt' && m.k === 'line') line = true; };
    p.iv = setInterval(() => { if (v?.type !== 'balls') return; if (i === 2 && !lied) { lied = true; return p.send({ t: 'in', v: 'shout' }); } if (i === 2 && !early) { const j = v.cells.findIndex((n) => !out.has(n)); if (j >= 0) { early = true; return p.send({ t: 'in', v: j }); } } const j = v.cells.findIndex((n, x) => out.has(n) && !got.includes(x)); if (j >= 0) return p.send({ t: 'in', v: j }); if (got.length === 9 || (!line && [0, 3, 6].some((r) => [0, 1, 2].every((x) => got.includes(r + x))))) p.send({ t: 'in', v: 'shout' }); }, 25); });
  const g = new Stage(R, balls, R.opts); R.stage = g; await balls.run(g).catch((e) => { if (!/abort/i.test(String(e))) throw e; }); await settle();
  assert.equal(rts.filter((m) => m.k === 'line').length, 1); assert.equal(rts.filter((m) => m.k === 'bingo').length, 1); assert.ok(rts.some((m) => m.k === 'lie')); assert.ok(said.includes('bfalse') && said.includes('linea') && said.includes('bingo') && said.includes('bhello')); assert.ok(big.length >= 4, big.join()); assert.ok(Math.max(...g.ranking().map((r) => r.score)) >= 1000);
});

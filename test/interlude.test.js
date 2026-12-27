import test from 'node:test';
import assert from 'node:assert/strict';
import { boot, Bot, Client } from './bot.js';
import { CREWS, EVENTS } from '../server/interlude.js';

async function room(n, speed = 25) {
  const s = await boot(speed); test.after(() => s.close()); const tv = await new Client(s.port).open({ t: 'tv' }), { code } = await tv.until((m) => m.t === 'hello'), ps = [];
  for (let i = 0; i < n; i++) { const b = await new Bot(s.port).open({ t: 'join', code, name: 'P' + i, avatar: i }); await b.until((m) => m.t === 'joined'); ps.push(b); }
  const R = [...s.hub.rooms.values()][0]; R.opts.len = 0; R.opts.items = false; return { R, tv, ps };
}
/** Juega una ronda concreta y devuelve su final. */
async function play({ R, tv, ps }, id, crew, stars, kids = false) {
  const all = (crew ? CREWS : EVENTS).map((e) => e.id); R.games = 1; R.opts.kids = kids; R.extras = all.filter((x) => x !== id); R.players.forEach((p, i) => { p.stars = stars[i]; });
  const end = tv.until((m) => m.t === 'view' && m.v.type === 'between' && m.v.state === 'end', 9000); R.start(crew ? 'boats' : 'reflex'); const { v } = await end; assert.equal(v.id, id);
  const now = new Map(R.players.map((p) => [p.id, p.stars])); for (const r of v.rows) { assert.ok(now.get(r.id) >= 0); assert.equal(now.get(r.id), r.stars + v.moves[r.id], `${id}: la tele y el marcador no cuentan lo mismo`); }
  R.toLobby(); return v;
}
for (const [name, list, crew] of [['sueltas', EVENTS, false], ['por equipos', CREWS, true]]) test(`rondas sorpresa ${name}: todas acaban y cuadran las cuentas`, { timeout: 60000 }, async () => {
  const x = await room(5); x.ps.forEach((p) => p.play(20));
  for (const e of list) for (const st of [[9, 4, 3, 2, 0], [0, 8, 1, 3, 2]]) { const v = await play(x, e.id, crew, st); if (['steal', 'tax', 'last', 'heist'].includes(e.id)) assert.equal(Object.values(v.moves).reduce((a, b) => a + b, 0), 0, `${e.id} no puede inventar estrellas`); }
});
test('regalarse mutuamente da dos; robar a quien vigila sale mal', { timeout: 20000 }, async () => {
  const x = await room(3, 12), [a, b, c] = x.R.players.map((p) => p.id), on = (i, v) => { x.ps[i].on = (m) => m.t === 'view' && m.v.type === 'choice' && x.ps[i].send({ t: 'in', v, a: m.v.ask }); };
  on(0, b); on(1, a); on(2, a); let v = await play(x, 'gift', false, [1, 1, 1]); assert.deepEqual([a, b, c].map((i) => v.moves[i]), [3, 2, 0]);
  on(0, b); on(1, '_'); on(2, a); v = await play(x, 'steal', false, [4, 4, 4]); assert.deepEqual([a, b, c].map((i) => v.moves[i]), [-2, 1, 1]);
});
test('no sale en el primer juego, ni apagada, ni en modo peques con las de quitar', { timeout: 20000 }, async () => {
  const { R, tv } = await room(3), first = async () => { const p = tv.until((m) => m.t === 'view' && (m.v.type === 'intro' || m.v.type === 'between'), 4000); R.start('reflex'); const t = (await p).v; R.toLobby(); return t; };
  assert.equal((await first()).type, 'intro'); R.games = 1; assert.equal((await first()).type, 'between'); R.opts.extra = false; assert.equal((await first()).type, 'intro');
  R.opts.extra = true; R.opts.kids = true; R.players.forEach((p, i) => { p.stars = i * 3; }); for (let i = 0; i < 12; i++) { const v = await first(); assert.ok(EVENTS.find((e) => e.id === v.id).kids, v.id); }
});

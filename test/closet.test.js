import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { CLOSET, FREE, Profiles, has, opened, outfit } from '../server/closet.js';
import { boot, Bot, Client } from './bot.js';

const key = (c) => c.repeat(32), ALL = [...CLOSET.who, ...CLOSET.wear, ...CLOSET.skin, ...CLOSET.cheer];

test('cada cosa del vestuario tiene su dibujo, y todas las caras salen enteras', () => {
  const el = () => ({ setAttribute() {}, classList: { add() {}, remove() {} }, style: {}, querySelector: () => ({ style: {} }), firstChild: { style: {} } });
  const box = { document: { createElement: el, querySelectorAll: () => [] }, setInterval() {}, Path2D: class {} }; box.window = box; vm.createContext(box);
  for (const f of ['art', 'avatars', 'antics']) vm.runInContext(fs.readFileSync(new URL(`../public/js/${f}.js`, import.meta.url), 'utf8'), box);
  assert.equal(box.ART.SHAPES, CLOSET.who.length); assert.equal(box.ART.WEAR.length, CLOSET.wear.length); assert.equal(box.ART.SKIN.length, CLOSET.skin.length); assert.equal(box.ART.DANCES.length, CLOSET.cheer.length);
  // Cada golpe tiene sus dos capas, y ninguna sale rota en ningún personaje.
  for (const [k, g] of Object.entries(box.ART.GRIME)) for (let a = 0; a < box.ART.SHAPES; a++) for (const n of [1, 5]) { const b = box.ART.BODIES[a], r = () => 0.37, s = JSON.stringify([g.skin(b, r, n, b.t), g.over(b, r, n, b.t)]); assert.doesNotMatch(s, /NaN|undefined|Infinity|null/, `${k} ${a}`); }
  for (const d of box.ART.DANCES) for (const b of box.ART.BODIES) assert.equal((typeof d.hands === 'function' ? d.hands(b) : d.hands).length, d.body.length);
  for (let a = 0; a < box.ART.SHAPES; a++) for (const m of ['idle', 'rage', 'sob', 'cool', 'party', 'scared']) {
    const e = box.ART.who({ avatar: a, color: '#FF5D5D', wear: a % CLOSET.wear.length, skin: a % CLOSET.skin.length }, m, 'still'); assert.doesNotMatch(e.innerHTML, /NaN|undefined|Infinity/, `${CLOSET.who[a].name} ${m}`);
  }
});

test('todo se puede conseguir, y lo que no se ha ganado no cuela', () => {
  const locked = ALL.filter((x) => x.need || x.stat); assert.equal(locked.length, ALL.length - FREE - 5); assert.equal(new Set(ALL.map((x) => x.id)).size, ALL.length);
  const needs = locked.filter((x) => x.need).map((x) => x.need); assert.equal(new Set(needs).size, needs.length); assert.ok(Math.min(...needs) < 1000);
  const p = new Profiles(null).get(key('a')); assert.deepEqual(outfit(p, { avatar: 18, wear: 1, skin: 8, cheer: 9 }, { avatar: 3 }), { avatar: 3, wear: 0, skin: 0, cheer: 0 }); assert.deepEqual(outfit(p, { avatar: 'x', wear: -1, skin: 1e9 }, { avatar: 3 }), { avatar: 3, wear: 0, skin: 0, cheer: 0 });
  assert.deepEqual(opened({ ...p, points: 1e7, wins: 99, games: 99, last: 99, thrown: 999, streak: 9 }).length, locked.length);
});

test('lo ganado se guarda en disco y vuelve tras reiniciar', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ves-')), file = path.join(dir, 'v.json');
  try {
    const a = new Profiles(file), p = a.get(key('b')); const got = a.credit(p, key('b'), { score: 2000, win: true, thrown: 3 }); assert.ok(got.length >= 1 && got[0].name);
    for (let i = 0; i < 5; i++) a.credit(p, key('b'), { score: 100, last: true }); while (a.busy) await a.busy;
    const q = new Profiles(file).get(key('b')); assert.equal(q.points, 2500); assert.equal(q.wins, 1); assert.equal(q.last, 5); assert.ok(has(q, 'a42')); assert.equal(q.run, 0);
    fs.writeFileSync(file, '{roto'); const e = console.error; console.error = () => {}; const c = new Profiles(file); console.error = e; assert.equal(c.map.size, 0); assert.ok(fs.existsSync(file + '.roto'));
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('una partida suma, avisa al móvil y a la tele, y se puede estrenar', { timeout: 30000 }, async () => {
  const s = await boot(25);
  try {
    const tv = await new Client(s.port).open({ t: 'tv' }), { code } = await tv.until((m) => m.t === 'hello'), ps = [];
    for (const c of ['c', 'd']) { const p = await new Bot(s.port).open(), j = p.until((m) => m.t === 'closet'); p.send({ t: 'join', code, name: 'N' + c, avatar: 41, key: key(c) }); p.first = await j; ps.push(p); }
    assert.equal(ps[0].first.points, 0); assert.ok(tv.room.players.every((p) => p.avatar < FREE)); assert.doesNotMatch(JSON.stringify(tv.room), /cccccc/); // la clave no sale de su móvil
    for (const r of s.hub.rooms.values()) for (const p of r.players) p.prof.points = 550;
    const un = tv.until((m) => m.t === 'unlock', 20000), got = Promise.any(ps.map((p) => p.until((m) => m.t === 'closet' && m.got, 20000))); for (const p of ps) p.play(60);
    ps[0].send({ t: 'cmd', c: 'opts', len: 0 }); ps[0].send({ t: 'cmd', c: 'select', game: 'higher' }); ps[0].send({ t: 'cmd', c: 'start' });
    const g = await got, u = await un; assert.equal(g.got[0].id, 'a18'); assert.ok(u.news.length);
    const who = u.news[0].id, bot = ps.find((p) => p.msgs.some((m) => m.t === 'joined' && m.id === who)) || ps[0], ok = tv.until((m) => m.t === 'room' && m.players.some((p) => p.avatar === 18), 5000); bot.send({ t: 'dress', avatar: 18, wear: 0, skin: 0, cheer: 0 }); await ok;
    const ch = tv.until((m) => m.t === 'cheer', 3000); bot.send({ t: 'cheer' }); assert.equal((await ch).id, who);
    for (const p of ps) p.close(); tv.close();
  } finally { await s.close(); }
});

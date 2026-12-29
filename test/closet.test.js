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
    fs.writeFileSync(file, '{roto'); const e = console.error; console.error = () => {}; const c = new Profiles(file); console.error = e; assert.equal(c.map.get(key('b')).points, 2500); assert.ok(fs.existsSync(file + '.roto')); while (c.busy) await c.busy; // vuelve de la copia del día, hecha tras la primera partida
    const z = path.join(dir, '.copias'); for (let i = 1; i < 9; i++) fs.writeFileSync(path.join(z, `vestuario-2020-01-0${i}.json`), '{}'); for (const f of c.copies().slice(-1)) fs.unlinkSync(path.join(z, f)); c.save(); while (c.busy) await c.busy; assert.equal(c.copies().length, 7); assert.ok(!c.copies().includes('vestuario-2020-01-01.json'));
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

test('el perfil: código, fusión, cambio de código y quién es quién', () => {
  const ps = new Profiles(null), a = ps.get(key('a')), b = ps.get(key('b')); a.points = 300; b.points = 1000; a.streak = 3;
  const ca = ps.code(key('a'), a), cb = ps.code(key('b'), b); assert.match(ca, /^[A-Z]+-[2-9A-Z]{4}-[2-9A-Z]{2}$/); assert.equal(ps.code(key('a'), a), ca);
  assert.equal(ps.find(' ' + ca.toLowerCase().replace(/-/g, ' ')).key, key('a')); assert.equal(ps.find('GATO'), null); assert.equal(ps.find(undefined), null); assert.equal(ps.find('__proto__'), null);
  ps.merge(key('a'), key('b')); assert.equal(b.points, 1300); assert.equal(b.streak, 3); assert.equal(ps.find(ca), null); ps.merge(key('b'), key('b')); ps.merge(null, key('b')); assert.equal(b.points, 1300);
  const cn = ps.rekey(key('b'), key('e'), b); assert.notEqual(cn, cb); assert.equal(ps.find(cb), null); assert.equal(ps.find(cn).key, key('e')); assert.equal(ps.map.size, 1);
});

test('cambiar de móvil a media noche: mismo sitio, mismos puntos, y la tele no ve el código', { timeout: 20000 }, async () => {
  const s = await boot(5);
  try {
    const tv = await new Client(s.port).open({ t: 'tv' }), { code } = await tv.until((m) => m.t === 'hello'), R = s.hub.rooms.values().next().value;
    const enter = async (k, name, x) => { const c = await new Client(s.port).open(), j = c.until((m) => m.t === 'joined'); c.send({ t: 'join', code, name, avatar: 5, key: k, ...x }); c.in = await j; return c; }, ask = async (c, m, t = m.t) => { const w = c.until((x) => x.t === t); c.send(m); return w; };
    const old = await enter(key('a'), 'Marta'); R.players[0].prof.points = 5000; R.players[0].stars = 7; const me = await ask(old, { t: 'me' }); assert.ok(me.code && me.qr.size > 20 && !me.key);
    const neu = await new Client(s.port).open(); assert.match((await ask(neu, { t: 'claim', code: 'GATO-0000-00', key: key('b') })).error, /no es de nadie/);
    const q = await ask(neu, { t: 'claim', code: me.code, key: key('b') }); assert.deepEqual([q.ask.name, q.ask.points, q.ask.mine, q.ask.key], ['Marta', 5000, 0, undefined]);
    const d = (await ask(neu, { t: 'claim', code: me.code, key: key('b'), go: true })).done; assert.equal(d.key, key('a')); assert.equal(d.avatar, 5); assert.ok(d.open.length);
    const bye = old.until((m) => m.t === 'replaced'), j = neu.until((m) => m.t === 'joined'); neu.send({ t: 'join', code, name: 'Marta', avatar: 5, key: d.key }); assert.equal((await j).id, old.in.id); await bye; assert.equal(R.here.length, 1); assert.equal(R.here[0].stars, 7); assert.equal(R.here[0].name, 'Marta');
    // código nuevo: la clave de antes ya no abre nada, y si la respuesta se pierde, el móvil lo sabe al volver
    const r = await ask(neu, { t: 'me', renew: key('f') }); assert.equal(r.key, key('f')); assert.notEqual(r.code, me.code); assert.match((await ask(neu, { t: 'claim', code: me.code, key: key('b') })).error, /no es de nadie/);
    neu.close(); const back = await enter(key('a'), 'Marta', { next: key('f') }); assert.equal(back.in.next, true); assert.equal(back.in.id, old.in.id);
    const thief = await enter(key('a'), 'Otro'); assert.notEqual(thief.in.id, old.in.id); assert.equal(R.here[1].prof.points, 0);
    assert.doesNotMatch(JSON.stringify(tv.msgs), new RegExp(`${me.code}|${r.code}|a{32}|f{32}`));
    // a fuerza de probar no se entra
    const bad = await new Client(s.port).open(); let last; for (let i = 0; i < 12; i++) last = await ask(bad, { t: 'claim', code: 'OSO-2222-2' + i }); assert.match(last.error, /Demasiados/); assert.match((await ask(bad, { t: 'claim', code: r.code })).error, /Demasiados/);
    for (const c of [tv, back, thief, bad]) c.close();
  } finally { await s.close(); }
});

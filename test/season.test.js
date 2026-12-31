// Las épocas del año y la recomendación de Haz Piña.
import test from 'node:test';
import assert from 'node:assert/strict';
import { IDS, SEASONS, back, open, seasonOf, year } from '../server/season.js';
import { GAMES, SEASONAL, byId } from '../server/games/index.js';
import { EXTRA } from '../server/content/season.js';
import { Shop } from '../server/shop.js';
import { boot, Bot } from './bot.js';

test('siempre hay una época, y las fechas señaladas caen en la suya', () => {
  for (let t = Date.UTC(2027, 0, 1); t < Date.UTC(2029, 0, 1); t += 864e5) assert.ok(SEASONS[seasonOf(new Date(t).toISOString().slice(0, 10))]);
  for (const [d, id] of [['2026-12-24', 'navidad'], ['2026-12-31', 'nochevieja'], ['2027-01-01', 'nochevieja'], ['2027-01-06', 'reyes'], ['2027-01-20', 'invierno'], ['2027-02-14', 'amor'], ['2027-03-28', 'pascua'], ['2028-02-29', 'carnaval'], ['2027-05-10', 'primavera'], ['2027-08-01', 'verano'], ['2027-09-15', 'cole'], ['2027-10-31', 'halloween'], ['2027-11-15', 'otono']]) assert.equal(seasonOf(d), id, d);
});

test('cada época tiene juegos que existen y contenido propio', () => {
  for (const id of IDS) { for (const g of [...SEASONS[id].like, ...SEASONAL[id] || []]) assert.ok(byId[g], `${id}: ${g}`); assert.ok(Object.keys(EXTRA[id] || {}).length > 5, id); }
  for (const g of GAMES) for (const s of g.season || []) assert.ok(IDS.includes(s), `${g.id}: ${s}`);
});

test('los juegos de temporada solo se abren en sus fechas', async () => {
  for (const g of GAMES.filter((x) => x.season)) for (const y of year('2027-01-07')) assert.equal(open(g, y.from), g.season.includes(y.id));
  assert.equal(year('2026-12-29').length, 12); assert.deepEqual(year('2026-12-29')[0], { id: 'nochevieja', from: '2026-12-29', to: '2027-01-01' }); assert.equal(back(byId.doors, '2027-01-20'), '2027-10-24');
  const s = await boot(20, false); try {
    const tv = await new Bot(s.port).open(), hi = tv.until((m) => m.t === 'hello'); tv.send({ t: 'tv' }); const h = await hi, R = [...s.hub.rooms.values()][0], shut = GAMES.find((g) => !open(g)).id;
    assert.deepEqual(h.games.map((g) => g.id), GAMES.filter((g) => open(g)).map((g) => g.id)); assert.ok(h.games.length < GAMES.length);
    const c = await new Bot(s.port).open(), j = c.until((m) => m.t === 'joined'); c.send({ t: 'join', code: R.code, name: 'Ana', avatar: 0 }); await j;
    const no = c.until((m) => m.t === 'toast'); R.start(shut, c.ws && { send: (m) => R.vip.conn.send(m) }); assert.match((await no).m, /de temporada: vuelve el \d+ de /); assert.equal(R.phase, 'lobby');
    c.send({ t: 'cmd', c: 'select', game: shut }); await c.until((m) => m.t === 'room'); assert.notEqual(R.selected, shut);
  } finally { await s.close(); }
});

test('la venta: los de temporada piden pase y no salen como juego del día', () => {
  const clock = { t: Date.UTC(2027, 9, 24, 12) }, s = new Shop({ data: { shop: { on: true, key: 'sk_test_x', owner: { name: 'a', nif: 'b', address: 'c', email: 'd@e.es' } } }, url: 'https://x.es' }, { now: () => clock.t });
  for (let i = 0; i < 130; i++) { assert.equal(s.gate('doors'), 'lock'); assert.ok(!byId[s.daily].season); clock.t += 864e5; }
});

test('en la sala se quita y se pone el ambiente, y siempre manda el calendario', async () => {
  const s = await boot(20); try {
    const tv = await new Bot(s.port).open(), made = tv.until((m) => m.t === 'hello'); tv.send({ t: 'tv' }); await made;
    const R = [...s.hub.rooms.values()][0], c = await new Bot(s.port).open(), j = c.until((m) => m.t === 'joined'); c.send({ t: 'join', code: R.code, name: 'Ana', avatar: 0 }); await j;
    assert.equal(R.season, seasonOf());
    const put = async (season) => { const k = c.until((m) => m.t === 'room' && m.opts.season === season); c.send({ t: 'cmd', c: 'opts', season }); return k; };
    assert.equal((await put('off')).season, undefined); assert.equal(R.season, null);
    c.send({ t: 'cmd', c: 'opts', season: 'halloween' }); assert.equal((await put('auto')).season.id, seasonOf());
  } finally { await s.close(); }
});

test('la música se elige por época, país y estilo', async () => {
  const { STOCK } = await import('../server/songs.js'), { count, suits, tagsOf, tidy } = await import('../server/content/themes.js'), { films } = await import('../server/games/music.js');
  assert.deepEqual([...tagsOf({ title: 'Hijo de la luna, de Mecano', year: 1986 })].sort(), ['80', 'es']); assert.ok(tagsOf({ title: 'Karol G - Provenza', year: 2022 }).has('co')); assert.ok(tagsOf({ title: 'La mía', marks: 'mayores, Rock, España' }).has('es')); assert.deepEqual(tidy(['es', 'x', 'es', 3]), ['es']); assert.deepEqual(tidy('es'), []);
  for (const t of count(STOCK, []).tags) assert.ok(t.n >= 12, `${t.name}: ${t.n}`);
  const g = (songs) => ({ kids: false, room: { dud: new Set(), opts: { songs, sound: 2 } } }), all = films(g(), () => true).length, some = films(g(['es', '80', 'mx']), () => true); assert.ok(some.length >= 12 && some.length < all); assert.ok(some.every((s) => s.year >= 1980 && s.year < 1990));
  assert.ok(films(g(['es', '80']), () => true, 'era').some((s) => s.year > 2000)); assert.equal(films(g(['it', 'rap']), () => true).length, all, 'sin bastantes, de todo'); assert.ok(suits({ title: 'x' }, []));
});

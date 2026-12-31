import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EventEmitter } from 'node:events';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tvparty-'));
process.env.AUDIO_DIR = dir;
const { catalog, hash } = await import('../server/audio.js');
const { record, writeManifest } = await import('../scripts/audio.mjs');
const { client, Voice } = await import('../server/voice.js');
const { Local } = await import('../server/local-voice.js');
const { cut, split } = await import('../server/pieces.js');
const { LINES } = await import('../server/content/host.js');
const { createServer } = await import('../server/index.js');
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const { GAMES } = await import('../server/games/index.js');
await import('../public/js/tunes.js'); const { TUNES } = globalThis;
const src = fs.readFileSync(new URL('../public/js/sound.js', import.meta.url), 'utf8');
const opts = { musicModel: 'mm' };
async function fake(handler) {
  const seen = [], s = http.createServer((req, res) => {
    let b = ''; req.on('data', (d) => { b += d; }).on('end', () => { const r = { url: req.url, key: req.headers['xi-api-key'], body: b && JSON.parse(b) }; seen.push(r); handler(res, r, seen.length); });
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  return { seen, call: client({ key: 'k', base: `http://127.0.0.1:${s.address().port}`, pause: 5 }), close: () => new Promise((r) => { s.closeAllConnections(); s.close(r); }) };
}
const sound = (res) => res.writeHead(200, { 'content-type': 'audio/mpeg' }).end(Buffer.alloc(1000, 7));

test('el catálogo cubre todos los efectos y canciones que usa la tele', () => {
  const all = catalog(), has = (kind) => all.filter((x) => x.kind === kind).map((x) => x.key);
  assert.equal(new Set(all.map((x) => x.id)).size, all.length);
  const names = [...src.slice(src.indexOf('var fx = {'), src.indexOf('// ---------- canciones')).matchAll(/(?:^|[\s,{]|fx\.)(\w+)(?:: | = )function/gm)].map((m) => m[1]).filter((n) => n !== 'simon');
  assert.deepEqual([...new Set(names)].sort(), has('sfx').sort());
  assert.deepEqual(Object.keys(TUNES.songs).sort(), has('music').sort());
  for (const x of all) if (x.secs) assert.ok(x.kind === 'music' ? x.secs >= 3 && x.secs <= 600 : x.secs >= 0.5 && x.secs <= 30, x.key);
});

test('las melodías son compases de 16 y casan con su acorde en los tiempos fuertes', () => {
  const SONGS = { ...TUNES.songs }; for (const g of GAMES) SONGS[g.id] = TUNES.get(g.id);
  for (const [name, s] of Object.entries(SONGS)) {
    for (const p of [...s.melody, ...s.answer, ...s.bass]) assert.equal(p.length, 16, `${name}: ${p}`);
    let good = 0, n = 0;
    s.melody.forEach((bar, i) => { for (const k of [0, 8]) { if (bar[k] === '.') continue; n++; if (s.chords[i % s.chords.length].some((c) => (parseInt(bar[k], 36) - c) % 12 === 0)) good++; } });
    assert.ok(good / n >= 0.6, `${name}: ${good} de ${n}`);
  }
});

test('cada juego y cada momento tienen su propia canción, siempre la misma', () => {
  const all = [...Object.keys(TUNES.songs), ...GAMES.map((g) => g.id)], seen = new Map();
  for (const id of all) { const s = TUNES.get(id), tune = s.melody.join('|'); assert.ok(!seen.has(tune), `${id} suena como ${seen.get(tune)}`); seen.set(tune, id); assert.equal(TUNES.get(id), s); }
  for (const g of GAMES) { assert.ok(TUNES.cast[g.id], `falta el estilo de ${g.id}`); assert.ok(!TUNES.songs[g.id]); const s = TUNES.get(g.id); assert.ok(s.melody.join('').replace(/\./g, '').length >= 40, g.id); for (const v of [s.lead, s.comp]) assert.match(src, new RegExp(`^ {4}${v}: function \\(f, t\\)`, 'm')); }
  const used = {}; for (const g of GAMES) { const s = TUNES.get(g.id), k = [s.style, s.root, s.bpm].join(); assert.ok(!used[k], `${g.id} y ${used[k]} se parecen demasiado`); used[k] = g.id; }
});

test('graba, reintenta si la API está saturada y sigue donde lo dejó', async () => {
  const items = catalog(), some = ['efectos', 'musica', 'voces'].map((g) => items.find((x) => x.group === g));
  const f = await fake((res, r, n) => (n === 1 ? res.writeHead(429).end('{"detail":{"status":"too_many_concurrent_requests","message":"espera"}}') : sound(res)));
  const r = await record({ dir, items, todo: some, call: f.call, voice: new Voice({ call: f.call, dir, voice: 'v1' }), opts, log() {}, jobs: 2 }); await f.close();
  assert.deepEqual([r.ok, r.failed.length, f.seen.length], [3, 0, 4]);
  assert.ok(f.seen.every((x) => x.key === 'k'));
  assert.equal(f.seen.find((x) => x.url === '/v1/music').body.model_id, 'mm');
  const tts = f.seen.find((x) => x.url === '/v1/text-to-speech/v1?output_format=mp3_44100_128'); assert.equal(tts.body.language_code, 'es');
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'))); assert.equal(m.music.lobby, `${some[1].id}.mp3`);
});

test('sin créditos o con la clave mala se para enseguida, sin perder lo grabado', async () => {
  const items = catalog(), todo = items.slice(3, 13);
  const f = await fake((res, r, n) => (n > 2 ? res.writeHead(401, { 'content-type': 'application/json' }).end('{"detail":{"status":"quota_exceeded","message":"no quedan"}}') : sound(res)));
  await assert.rejects(record({ dir, items, todo, call: f.call, opts, log() {}, jobs: 1 }), /créditos/); await f.close();
  assert.equal(f.seen.length, 3); assert.ok(fs.existsSync(path.join(dir, `${todo[1].id}.mp3`)) && !fs.existsSync(path.join(dir, `${todo[2].id}.mp3`)));
  const g = await fake((res) => res.writeHead(200, { 'content-type': 'text/html' }).end('x'.repeat(500)));
  assert.equal((await record({ dir, items, todo: [todo[5]], call: g.call, opts, log() {} })).failed.length, 1); await g.close();
});

test('el servidor entrega las grabaciones enteras o por trozos, y nada más', async () => {
  const s = createServer(); const srv = s.server || s; await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}/audio/`, name = fs.readdirSync(dir).find((x) => x.endsWith('.mp3'));
  assert.ok((await (await fetch(`${base}manifest.json`)).json()).sfx);
  const part = await fetch(base + name, { headers: { range: 'bytes=0-1' } }); assert.equal(part.status, 206); assert.equal(part.headers.get('content-range'), 'bytes 0-1/1000'); assert.equal((await part.arrayBuffer()).byteLength, 2);
  assert.equal((await (await fetch(base + name)).arrayBuffer()).byteLength, 1000);
  assert.equal((await fetch(base + name, { headers: { range: 'bytes=5000-' } })).status, 416);
  for (const bad of ['..%2fpackage.json', '%2e%2e%2f.env', 'nada.mp3']) assert.equal((await fetch(base + bad)).status, 404);
  srv.closeAllConnections(); srv.close();
});

test('el presentador graba cada frase una sola vez y respeta el tope diario', async () => {
  const f = await fake((res, r) => (r.url.startsWith('/v2/voices') ? res.writeHead(200, { 'content-type': 'application/json' }).end('{"voices":[{"voice_id":"en1","name":"A","labels":{"language":"en"}},{"voice_id":"es1","name":"B","labels":{"language":"es"}}]}') : sound(res)));
  const v = new Voice({ call: f.call, dir, limit: 30, log() {} });
  const [a, b] = await Promise.all([v.speak('¡Hola, Ana!'), v.speak('¡Hola, Ana!')]); assert.equal(a, b); assert.ok(fs.existsSync(path.join(dir, a)));
  assert.equal(await v.speak('¡Hola, Ana!'), a); assert.deepEqual(f.seen.map((x) => x.url), ['/v2/voices?page_size=100', '/v1/text-to-speech/es1?output_format=mp3_44100_128']);
  assert.equal(await v.speak('Una frase bastante más larga que el tope'), null); assert.equal(f.seen.length, 2); await f.close();
  const g = await fake((res) => res.writeHead(401, { 'content-type': 'application/json' }).end('{"detail":{"status":"invalid_api_key","message":"mal"}}'));
  const w = new Voice({ call: g.call, dir, voice: 'x', log() {} }); assert.equal(await w.speak('uno'), null); assert.equal(await w.speak('dos'), null); assert.equal(g.seen.length, 1); await g.close();
});

test('la voz gratuita guarda cada frase, atiende primero lo urgente y no rompe nada si se cae', async () => {
  const w = new EventEmitter(), asked = []; let hold = null;
  w.send = (m) => { asked.push(m.text); hold = () => { fs.writeFileSync(m.file, 'x'); w.emit('message', { id: m.id }); }; };
  const v = new Local({ dir, voice: 'mujer', log() {}, start: async () => w });
  assert.equal(await v.say('Aún no está'), null); await v.open(); v.stock = () => {}; w.emit('message', { ready: true });
  v.learn('LUCÍA', true); await new Promise((r) => setTimeout(r, 20)); const warm = asked.length; assert.equal(warm, 1); assert.match(asked[0], /Lucía/);
  const p = v.say('Leo le roba +350'); hold(); assert.equal(asked[1], 'Leo le roba más trescientos cincuenta'); hold(); const [c] = await p; assert.match(c.file, /^local-mujer-[\w-]+\.mp3$/);
  assert.deepEqual(await v.say('Leo le roba +350'), [c]); assert.equal(asked.filter((t) => /roba/.test(t)).length, 1);
  assert.ok(v.queue.every((j) => !/\{|^!/.test(j.text)));
  v.falls = 9; const q = v.say('Se cae'); w.emit('exit'); assert.equal(await q, null); assert.equal(await v.say('Otra'), null);
});

test('con alguien nuevo solo se graba su nombre', async () => {
  const f = await fake((res) => sound(res)), v = new Voice({ call: f.call, dir, voice: 'n1', log() {} }), sent = () => f.seen.splice(0).map((x) => x.body.text).sort();
  const say = (t, vars) => v.say(t.replace(/\{(\w)\}/g, (_, k) => vars[k]), cut(t, vars));
  const T = '¡{a} y {b} están a un suspiro!';
  const l = await say(T, { a: 'Lucía', b: 'Leo' }); assert.deepEqual(sent(), ['están a un suspiro!', 'y', '¡Leo!', '¡Lucía!'].sort()); assert.equal(l.length, 4); assert.match(l[0].file, /^nombre-lucia-\w+\.mp3$/);
  await say(T, { a: 'Leo', b: 'LUCÍA' }); assert.deepEqual(sent(), []);
  await say(T, { a: 'Leo', b: 'Noa' }); assert.deepEqual(sent(), ['¡Noa!']);
  await say('{a} suma y sigue.', { a: 'Noa' }); assert.deepEqual(sent(), ['suma y sigue.']);
  // otro arranque del servidor, misma carpeta
  await new Voice({ call: f.call, dir, voice: 'n1', log() {} }).say('Leo suma y sigue.', cut('{a} suma y sigue.', { a: 'Leo' })); assert.deepEqual(sent(), []);
  const s = split('Ana le roba 350 a Ana María', ['Ana', 'Ana María', 'Al']); assert.deepEqual(s.map((p) => [p.text, !!p.name]), [['Ana', true], ['le roba', false], ['350', true], ['a', false], ['Ana María', true]]);
  assert.equal(split('Analiza esto', ['Ana']), null);
  await f.close();
});

test('todo lo fijo del presentador se puede dejar grabado de antemano', () => {
  const all = new Set(catalog().filter((x) => x.kind === 'voice').map((x) => x.text));
  for (const t of Object.values(LINES).flat()) for (const p of cut(t)) assert.ok(p.name || all.has(p.text) || !/\{/.test(t), `${t}: ${p.text}`);
});

test('las frases del presentador solo usan huecos que se rellenan', () => {
  for (const [k, l] of Object.entries(LINES)) for (const t of l) assert.ok([...t.matchAll(/\{(.*?)\}/g)].every((m) => ['a', 'b', 't'].includes(m[1])), `${k}: ${t}`);
  for (const k of ['join', 'flop', 'late', 'out', 'win', 'teamwin', 'mob', 'fooled']) assert.ok(LINES[k].some((t) => t[0] !== '!'), `${k} necesita una frase apta para peques`);
});

test('en un servidor lento el presentador no se calla: usa lo que ya tiene grabado', async () => {
  const { Host } = await import('../server/host.js'), sent = [], had = new Set(LINES.ok.filter((t) => !/\{/.test(t)));
  const voice = { wait: 30, has: (t) => had.has(t), soon: (t) => had.has(t), prepare() {}, say: async (t) => (had.has(t) ? [{ file: 'x.mp3', gap: 0 }] : null) };
  const room = { opts: { host: true, sound: 2, kids: true }, audible: true, speed: 1, players: [{ id: 'a', name: 'Ana' }], tv: { send: (m) => sent.push(m) } }, h = new Host(room, voice);
  await h.say('ok', { a: 'Ana' }); assert.ok(sent[0].clips && !/[|<]/.test(sent[0].text));
  voice.soon = () => true; for (let i = 0; i < 60; i++) { h.until = 0; await h.say('ok', { a: 'Ana' }); } // promete y no llega
  assert.ok(sent.length > 5 && sent.filter((m) => m.clips).every((m, i, l) => l.findIndex((x) => x.text === m.text) === i), 'ninguna repetida');
  const n = sent.length; h.until = 0; await h.say('ok', { a: 'Ana' }); assert.equal(sent.length, n, 'agotadas, se calla');
  const { BANTER } = await import('../server/content/banter.js'); for (const l of Object.values(BANTER)) assert.ok(l.length > 3);
  for (const [k, l] of Object.entries(LINES)) if (!['heat', 'hello'].includes(k)) assert.ok(l.some((t) => t[0] !== '!' && !/\{/.test(t)), `${k} necesita una frase sin nombres`);
});

test('todo lo que no lleva nombres viene ya grabado con las dos voces', async () => {
  const { script, VOICES, VOCES } = await import('../server/local-voice.js'), v = new Local({ dir, log() {} });
  for (const x of Object.keys(VOICES)) { const lost = script().filter((t) => !fs.existsSync(path.join(VOCES, v.file(t, x).name))); assert.deepEqual(lost, [], `npm run voces -- ${x}`); }
  v.voice = 'mujer'; assert.equal((await v.say(LINES.go[0])).length, 1); // aunque el motor no haya arrancado
});

test('se acuerda de las rachas y las marcas de la voz no salen en pantalla', async () => {
  const { Host } = await import('../server/host.js'), { plain } = await import('../server/pieces.js'), sent = [];
  const h = new Host({ opts: { host: true, sound: 2 }, speed: 1, players: [], tv: { send: (m) => sent.push(m) } }, null);
  assert.equal(h.runs(['a'], ['b']), null); h.runs(['a'], ['b']); assert.deepEqual(h.runs(['a'], ['b']), ['streak', 'a']); assert.deepEqual(h.runs(['b'], []), ['back', 'b']);
  await h.speak('<sigh> Nadie. | Ni uno.'); assert.equal(sent[0].text, 'Nadie. Ni uno.');
  assert.equal(plain('¡Uy! <laugh>'), '¡Uy!');
});

test('pasa lista una sola vez y reparte los nombres entre todo el mundo', async () => {
  const { Host } = await import('../server/host.js');
  const sent = [], voice = { wait: 30, has: () => true, soon: () => true, prepare() {}, learn() {}, say: async (t) => [{ file: `${t}.mp3`, gap: 0 }] };
  const players = ['Ana', 'Luis', 'Marta', 'Pablo'].map((name, i) => ({ id: 'p' + i, name })), view = { type: 'intro' };
  const room = { opts: { host: true, sound: 2, kids: true }, audible: true, speed: 1000, players, tvView: view, stage: { active: players }, tv: { send: (m) => sent.push(m) } }, h = new Host(room, voice);
  assert.ok(h.heard);
  assert.ok(h.extra() > 5000); await h.roster(h.arrived, view);
  assert.deepEqual(sent[0].ids, players.map((p) => p.id)); assert.equal(sent[0].clips.length, 6); assert.ok(players.every((p) => sent[0].text.includes(`¡${p.name}!`)));
  assert.equal(h.extra(), 0, 'no se repite en cada juego');
  const n = new Map(players.map((p) => [p.id, 0])), ids = players.map((p) => p.id);
  for (let i = 0; i < 40; i++) { const id = h.who(ids); n.set(id, n.get(id) + 1); h.called ||= new Map(); h.called.set(id, (h.called.get(id) || 0) + 1); }
  assert.deepEqual([...n.values()], [10, 10, 10, 10]);
});

test('los números y las siglas se le dan a la voz con letras', async () => {
  const { spell, words } = await import('../server/numbers.js');
  for (const [n, t] of [[0, 'cero'], [16, 'dieciséis'], [21, 'veintiuno'], [56, 'cincuenta y seis'], [100, 'cien'], [206, 'doscientos seis'], [1024, 'mil veinticuatro'], [1969, 'mil novecientos sesenta y nueve'], [21000, 'veintiún mil'], [100000, 'cien mil']]) assert.equal(words(n), t);
  for (const [a, b] of [['1989.', 'Mil novecientos ochenta y nueve.'], ['A 100 °C.', 'A cien grados.'], ['¿Cuánto es 7 × 8?', '¿Cuánto es siete por ocho?'], ['del 1 al 20', 'del uno al veinte'], ['W.', 'Uve doble.'], ['«www»', '«uve doble, uve doble, uve doble»'], ['21 puntos', 'Veintiún puntos'], ['1.500 más', 'Mil quinientos más'], ['El 3,5 y el 1º', 'El 3,5 y el 1º'], ['J2 y Wanda', 'J2 y Wanda'], ['¡Ana!', '¡Ana!']]) assert.equal(spell(a), b);
});

test('se graba todo de una tirada, se cuenta el consumo y el tono distingue grabaciones', async () => {
  const f = await fake((res) => sound(res)), d = fs.mkdtempSync(path.join(os.tmpdir(), 'todo-')), used = []; const mk = (x) => new Voice({ call: f.call, dir: d, voice: 'v1', limit: 10, used: (n, apart) => used.push([n, apart]), log() {}, ...x });
  try {
    const v = mk(), job = { on: true, done: 0, bad: 0 }, l = ['Primera frase larga.', 'Segunda frase larga.', 'Tercera.']; assert.equal(v.left(l).length, 3); await v.all(l, job);
    assert.deepEqual([job.on, job.done, v.left(l).length, v.today], [false, 3, 0, 0]); assert.equal(used.reduce((n, x) => n + x[0], 0), l.join('').length); assert.ok(used.every((x) => x[1]));
    await v.say(l[0]); assert.equal(used.length, 3); await v.say('¡Hola!'); assert.deepEqual(used.at(-1), [6, false]);
    assert.equal(mk({ tone: { stability: 0.35, style: 0.5 } }).file('a'), v.file('a')); assert.notEqual(mk({ tone: { stability: 0.8, style: 0.5 } }).file('a'), v.file('a')); assert.equal(mk({ tone: { stability: 0.8 } }).left(l).length, 3);
  } finally { await f.close(); fs.rmSync(d, { recursive: true, force: true }); }
});

test('lo que ocupa grabarlo todo, por secciones', async () => {
  const { Speaker } = await import('../server/speaker.js'), v = new Speaker({ voice: 'no' }), l = v.sizes; assert.ok(l.length >= 6);
  for (const [id, n, c] of l) { assert.equal(n, v.script[id].length); assert.equal(c, v.script[id].join('').length); assert.ok(c > n); }
});

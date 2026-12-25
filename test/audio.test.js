import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tvparty-'));
process.env.AUDIO_DIR = dir;
const { catalog, hash } = await import('../server/audio.js');
const { client, record, request, writeManifest } = await import('../scripts/audio.mjs');
const { createServer } = await import('../server/index.js');
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const src = fs.readFileSync(new URL('../public/js/sound.js', import.meta.url), 'utf8');
const opts = { voice: 'v1', voiceModel: 'vm', musicModel: 'mm' };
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
  assert.deepEqual([...src.matchAll(/^ {4}(\w+): \{ bpm/gm)].map((m) => m[1]).sort(), has('music').sort());
  for (const x of all) if (x.secs) assert.ok(x.kind === 'music' ? x.secs >= 3 && x.secs <= 600 : x.secs >= 0.5 && x.secs <= 30, x.key);
});

test('la tele y el servidor calculan la misma clave para cada pregunta', () => {
  const twin = new Function(`${src.match(/function hash\(s\) \{.*\}/)[0]}; return hash;`)();
  for (const t of ['', '¿Cuál es el planeta más grande?', 'Ñandú · ½']) assert.equal(twin(t), hash(t));
});

test('las melodías son compases de 16 y casan con su acorde en los tiempos fuertes', () => {
  const SONGS = new Function(`return ${src.slice(src.indexOf('var SONGS = ') + 12, src.indexOf('var musicOn')).replace(/;\s*$/, '')}`)();
  for (const [name, s] of Object.entries(SONGS)) {
    for (const p of [...s.melody, ...s.answer, ...s.bass]) assert.equal(p.length, 16, `${name}: ${p}`);
    let good = 0, n = 0;
    s.melody.forEach((bar, i) => { for (const k of [0, 8]) { if (bar[k] === '.') continue; n++; if (s.chords[i % 4].some((c) => (parseInt(bar[k], 36) - c) % 12 === 0)) good++; } });
    assert.ok(good / n >= 0.6, `${name}: ${good} de ${n}`);
  }
});

test('graba, reintenta si la API está saturada y sigue donde lo dejó', async () => {
  const items = catalog(), some = ['efectos', 'musica', 'voces'].map((g) => items.find((x) => x.group === g));
  const f = await fake((res, r, n) => (n === 1 ? res.writeHead(429).end('{"detail":{"status":"too_many_concurrent_requests","message":"espera"}}') : sound(res)));
  const r = await record({ dir, items, todo: some, call: f.call, opts, log() {}, jobs: 2 }); await f.close();
  assert.deepEqual([r.ok, r.failed.length, f.seen.length], [3, 0, 4]);
  assert.ok(f.seen.every((x) => x.key === 'k'));
  assert.equal(f.seen.find((x) => x.url === '/v1/music').body.model_id, 'mm');
  assert.equal(request(some[2], opts)[0], '/v1/text-to-speech/v1?output_format=mp3_44100_128');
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

// La música de fondo propia: subirla por trozos, ponerla en un momento y que llegue a la tele.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Client } from './bot.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fondo-')); process.env.SONGS_DIR = path.join(dir, 'c'); process.env.AUDIO_DIR = path.join(dir, 'a');
const { createServer } = await import('../server/index.js'), { Settings } = await import('../server/settings.js');

test('subir música en cualquier formato que suene en la tele, y ponerla', async (t) => {
  const settings = new Settings(path.join(dir, 'a.json')); await settings.setPass('secreto123'); const s = createServer({ settings }); await new Promise((ok) => { s.server.listen(0, ok); }); const port = s.server.address().port, at = `http://127.0.0.1:${port}`; t.after(() => { for (const c of s.wss.clients) c.terminate(); s.server.close(); s.server.closeAllConnections(); fs.rmSync(dir, { recursive: true, force: true }); });
  const cookie = (await fetch(`${at}/api/ajustes/entrar`, { method: 'POST', headers: { 'x-tvparty': '1' }, body: '{"pass":"secreto123"}' })).headers.get('set-cookie').split(';')[0], headers = { cookie, 'x-tvparty': '1' }, put = async (name, data, from = 0, fin = true, id = 'abcdefgh12') => { const r = await fetch(`${at}/api/ajustes/cancion?en=ambiente&nombre=${encodeURIComponent(name)}&id=${id}&desde=${from}${fin ? '&fin=1' : ''}`, { method: 'PUT', headers, body: data }); return { ...(await r.json()), status: r.status }; };
  const a = Buffer.alloc(512 * 1024, 1), b = Buffer.alloc(1000, 2); assert.equal((await put('Mi canción.MP3', a, 0, false)).saved, undefined); assert.equal((await put('Mi canción.MP3', b, 5)).status, 409); const m = await put('Mi canción.MP3', b, a.length); assert.equal(m.saved, 'Mi canción.MP3'); const f = m.ambient[0], r = await fetch(at + f.url); assert.equal(r.headers.get('content-type'), 'audio/mpeg'); assert.ok(Buffer.from(await r.arrayBuffer()).equals(Buffer.concat([a, b])));
  for (const x of ['m4a', 'aac', 'ogg', 'oga', 'opus', 'flac', 'wav', 'webm']) { const y = await put(`x.${x}`, b); assert.equal(y.saved, `x.${x}`); assert.match((await fetch(at + y.ambient.find((z) => z.name === `x.${x}`).url)).headers.get('content-type'), /^audio\//); } assert.match((await put('x.wma', b)).error, /MP3/); assert.ok((await put('../../fuera.mp3', b)).saved); assert.ok(!fs.existsSync(path.join(dir, 'fuera.mp3')));
  const tv = await new Client(port).open({ t: 'tv' }); await tv.until((x) => x.t === 'hello'); const got = tv.until((x) => x.t === 'score'); await fetch(`${at}/api/ajustes/ambiente`, { method: 'POST', headers, body: JSON.stringify({ place: 'g:sumo', list: ['f:Mi canción.MP3'], vol: 0.5 }) }); assert.deepEqual((await got).score['g:sumo'], { l: [{ u: f.url }], v: 0.5 }); tv.close();
});

test('cada versión de la web tiene su dirección: ninguna caché puede enseñar la vieja', async (t) => {
  const s = createServer({}); await new Promise((ok) => { s.server.listen(0, ok); }); const at = `http://127.0.0.1:${s.server.address().port}`; t.after(() => { s.server.close(); s.server.closeAllConnections(); });
  for (const p of ['/', '/tv', '/jugar', '/admin', '/descargar', '/planes']) {
    const html = await (await fetch(at + p)).text(), l = [...html.matchAll(/(?:src|href)="(\/(?:js|css)\/[^"]+)"/g)].map((m) => m[1]); assert.ok(l.length > 1, p);
    for (const u of new Set(l)) { assert.match(u, /\?v=[0-9a-f]{8}$/); const r = await fetch(at + u); assert.equal(r.status, 200); assert.match(r.headers.get('cache-control'), /immutable/); await r.arrayBuffer(); }
  }
  { const a = await fetch(at + '/firetv'), b = await fetch(at + '/app/tele'); assert.equal(a.headers.get('content-type'), 'application/vnd.android.package-archive'); assert.equal((await a.arrayBuffer()).byteLength, (await b.arrayBuffer()).byteLength); }
  for (const u of ['/js/tv.js', '/js/tv.js?v=00000000']) assert.equal((await fetch(at + u)).headers.get('cache-control'), 'no-cache');
});

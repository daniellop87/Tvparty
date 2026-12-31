import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), A = 'a'.repeat(40), B = 'b'.repeat(40), C = 'c'.repeat(40);
const until = async (f, ms = 40000) => { const t = Date.now(); for (;;) { const v = await f().catch(() => null); if (v) return v; if (Date.now() - t > ms) throw new Error('tiempo agotado'); await new Promise((r) => { setTimeout(r, 150); }); } };

/** Una instalación como la del servidor (sin .git) contra un GitHub de mentira. */
test('se actualiza sola, rechaza la que no arranca y vuelve atrás con la que se cae', { timeout: 110000 }, async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tv-')), base = path.join(tmp, 'base'), data = path.join(tmp, 'datos'); fs.mkdirSync(base);
  const copy = (to) => { fs.mkdirSync(to, { recursive: true }); for (const d of ['server', 'public', 'package.json', 'package-lock.json']) fs.cpSync(path.join(ROOT, d), path.join(to, d), { recursive: true, filter: (f) => !/public.voces.|\.apk$/.test(f) }); };
  copy(base); fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(base, 'node_modules'));
  const tars = {}; const pack = (sha, change) => { const d = path.join(tmp, 'repo-' + sha); copy(d); change(d); const f = path.join(tmp, `${sha}.tgz`); execFileSync('tar', ['-czf', f, '-C', tmp, path.basename(d)]); tars[sha] = f; };
  const add = (d, t) => fs.appendFileSync(path.join(d, 'server/index.js'), t);
  pack(A, (d) => fs.writeFileSync(path.join(d, 'public/nuevo.txt'), 'A')); pack(B, (d) => fs.writeFileSync(path.join(d, 'server/index.js'), 'throw new Error("rota");')); pack(C, (d) => add(d, '\nif (process.env.TVPARTY_SHA) setTimeout(() => process.exit(9), 1500);\n'));
  let green = null; const asked = [];
  const hub = http.createServer((q, r) => {
    asked.push(q.url); if (q.url === '/repos/daniellop87/Tvparty') return r.end('{"default_branch":"rama/principal"}');
    if (q.url.includes('/actions/')) return r.end(JSON.stringify({ workflow_runs: green ? [{ head_sha: green }] : [] }));
    const f = tars[q.url.split('/').pop()]; if (!f) return r.writeHead(404).end(); r.end(fs.readFileSync(f));
  }); await new Promise((r) => { hub.listen(0, r); });
  const port = 20000 + Math.floor(Math.random() * 20000); let log = '';
  const env = { ...process.env, PORT: port, AUDIO_DIR: data, VOZ: 'no', TVPARTY_ORIGEN: `http://127.0.0.1:${hub.address().port}`, TVPARTY_CADA: '400' }; delete env.TVPARTY_HIJO;
  const app = spawn(process.execPath, [path.join(base, 'server/index.js')], { env }); app.stdout.on('data', (d) => { log += d; }); app.stderr.on('data', (d) => { log += d; });
  const at = `http://127.0.0.1:${port}`, version = async () => (await (await fetch(`${at}/salud/version`)).json()).version, over = new Promise((r) => { app.on('exit', r); });
  const state = () => JSON.parse(fs.readFileSync(path.join(data, '.versiones/estado.json')));
  try {
    await until(async () => await version() === 'instalada'); await until(async () => asked.some((u) => u.includes('branch=rama%2Fprincipal&event=push&status=success')));
    assert.equal(await version(), 'instalada', 'sin pruebas en verde no se toca nada');
    green = A; await until(async () => await version() === A); assert.equal(await (await fetch(`${at}/nuevo.txt`)).text(), 'A');
    green = B; await until(async () => state().bad?.includes(B)); assert.equal(await version(), A); assert.match(log, /no arranca \(Error: rota\)/);
    green = C; await until(async () => state().bad?.includes(C)); await until(async () => await version() === A); assert.match(log, /Vuelve la anterior/);
    app.kill('SIGTERM'); assert.equal(await over, 0); await assert.rejects(fetch(`${at}/salud`));
  } catch (e) { e.message += `\n${log}`; throw e; } finally { app.kill('SIGKILL'); hub.close(); hub.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true }); }
});

test('no se cambia de versión con gente jugando', async () => {
  const { calm } = await import('../server/updater.js'), hub = (on, ago) => ({ touched: Date.now() - ago, rooms: new Map([['ABCD', { players: [{ connected: on }] }]]) });
  assert.equal(calm(hub(true, 1000)), false); assert.equal(calm(hub(false, 1000)), true); assert.equal(calm(hub(true, 30 * 60000)), true); assert.equal(calm({ rooms: new Map() }), true);
});

test('la app descargada lleva la dirección de su servidor sin romper la firma', async () => {
  const { stamp, ID } = await import('../server/stamp.js'), { readFileSync } = await import('node:fs'), { createHash } = await import('node:crypto');
  const raw = readFileSync(new URL('../public/apps/tvparty-mando.apk', import.meta.url)), a = stamp(stamp(raw, 'http://viejo'), 'https://juego.example'), sum = (b) => createHash('sha256').update(b).digest('hex');
  const parts = (b) => { const end = b.lastIndexOf('PK\x05\x06', undefined, 'latin1'), dir = b.readUInt32LE(end + 16), n = Number(b.readBigUInt64LE(dir - 24)); return { data: b.subarray(0, dir - n - 8), block: b.subarray(dir - n - 8, dir), list: b.subarray(dir, end + 16) }; };
  const x = parts(raw), y = parts(a); assert.equal(sum(x.data), sum(y.data)); assert.equal(sum(x.list), sum(y.list)); assert.equal(y.block.length % 4096, 0);
  assert.ok(y.block.includes('https://juego.example') && !y.block.includes('http://viejo')); const id = Buffer.alloc(4); id.writeUInt32LE(ID); assert.ok(y.block.includes(id));
  assert.equal(stamp(Buffer.from('no es un apk'), 'x').toString(), 'no es un apk');
  // El QR abre la app solo si el servidor dice que es suya, con la huella de la firma que lleva de verdad.
  const { createServer } = await import('../server/index.js'), s = createServer({}); await new Promise((ok) => { s.server.listen(0, ok); });
  const res = await fetch(`http://127.0.0.1:${s.server.address().port}/.well-known/assetlinks.json`), [link] = await res.json(); s.server.close(); s.server.closeAllConnections(); assert.match(res.headers.get('content-type'), /json/); assert.equal(link.target.package_name, 'casa.tvparty.mando');
  const print = link.target.sha256_cert_fingerprints[0].replace(/:/g, '').toLowerCase(); let real = false; for (let i = raw.indexOf('APK Sig Block 42') - 40000; i < raw.length - 4 && !real; i++) if (i >= 0 && raw[i] === 0x30 && raw[i + 1] === 0x82) real = createHash('sha256').update(raw.subarray(i, i + 4 + raw.readUInt16BE(i + 2))).digest('hex') === print; assert.ok(real);
});

test('forzar no espera a nadie, y volver aparta la versión de ahora', async () => {
  const { Updater } = await import('../server/updater.js'), { write, read } = await import('../server/launcher.js'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vuelve-')); let swaps = 0;
  try {
    for (const s of [A, B]) { fs.mkdirSync(path.join(dir, s, 'server'), { recursive: true }); fs.writeFileSync(path.join(dir, s, 'server/index.js'), ''); }
    write(dir, { base: 'x', sha: A }); const u = new Updater({ dir, base: dir, sha: A, idle: () => false, swap: () => { swaps++; }, log() {} }); u.latest = async () => B;
    await u.check(); assert.equal(u.state, 'wait'); assert.equal(swaps, 0); await u.force(); assert.equal(swaps, 1); assert.deepEqual([read(dir).sha, read(dir).prev], [B, A]);
    const v = new Updater({ dir, base: dir, sha: B, idle: () => true, swap: () => { swaps++; }, log() {} }); v.latest = u.latest; assert.equal(v.status.prev, A.slice(0, 7)); assert.equal(v.back(), true); assert.equal(read(dir).sha, A); assert.ok(read(dir).bad.includes(B));
    const w = new Updater({ dir, base: dir, sha: A, idle: () => true, swap: () => { swaps++; }, log() {} }); w.latest = u.latest; await w.check(); assert.equal(swaps, 1); assert.equal(w.prev, ''); assert.equal(new Updater({ dir, base: dir, sha: '', idle: () => true }).back(), false);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

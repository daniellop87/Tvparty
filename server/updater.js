// La aplicación se pone al día sola: mira GitHub, baja la última versión que haya pasado las pruebas,
// comprueba que arranca y, cuando no hay nadie jugando, se cambia por ella.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { fork, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { read, write } from './launcher.js';

const REPO = 'daniellop87/Tvparty', WORKFLOW = 'pruebas.yml', EVERY = 5 * 60000, QUIET = 20 * 60000, exec = promisify(execFile);
const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });
const wait = (ms) => new Promise((r) => { setTimeout(r, ms).unref?.(); });

export class Updater {
  /** `idle`: si se puede reiniciar sin fastidiar a nadie. `swap`: cerrar y pedir la versión nueva. */
  constructor({ dir, base, sha, idle, swap, log = console.log, origin = process.env.TVPARTY_ORIGEN, every = Number(process.env.TVPARTY_CADA) || EVERY }) {
    Object.assign(this, { dir, base, sha, idle, swap, log, every, state: 'ok', error: '', at: 0, busy: null });
    this.api = origin || 'https://api.github.com'; this.code = origin || 'https://codeload.github.com';
  }
  start() { const go = () => { this.timer = setTimeout(async () => { await this.check(); go(); }, this.state === 'wait' ? Math.min(30000, this.every) : this.every); this.timer.unref(); }; this.first = setTimeout(() => { this.check(); }, Math.min(20000, this.every)); this.first.unref(); go(); return this; }
  stop() { clearTimeout(this.timer); clearTimeout(this.first); }
  get status() { return { state: this.state, error: this.error, sha: this.sha.slice(0, 7), at: this.at, prev: this.prev === null ? null : this.prev.slice(0, 7) }; }
  check() { return this.busy ||= this.look().catch((e) => { this.state = 'error'; if (this.error !== e.message) this.log(`Actualización: ${e.message}`); this.error = e.message; }).finally(() => { this.busy = null; }); }

  /** Sin esperar a que acaben de jugar: lo pide quien manda. */
  async force() { this.now = true; try { await this.busy; await this.check(); } finally { this.now = false; } }
  get free() { return this.now || this.idle(); }
  /** La que había antes, o la que se instaló a mano. La de ahora se aparta para que no vuelva sola. */
  get prev() { if (!this.sha) return null; const p = read(this.dir).prev; return p && p !== this.sha && fs.existsSync(path.join(this.dir, p, 'server', 'index.js')) ? p : ''; }
  back() { const prev = this.prev; if (prev === null) return false; const s = read(this.dir); write(this.dir, { ...s, sha: prev || undefined, prev: undefined, bad: [...(s.bad || []), this.sha].slice(-20) }); this.log('Vuelta a la versión anterior.'); return true; }

  async json(p) {
    const r = await fetch(this.api + p, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'tvparty' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(r.status === 403 || r.status === 429 ? 'GitHub pide esperar un rato.' : `GitHub responde ${r.status}.`); return r.json();
  }
  /** La última versión de la rama principal con todas las pruebas en verde. */
  async latest() {
    const { default_branch: branch } = await this.json(`/repos/${REPO}`);
    const { workflow_runs: [r] = [] } = await this.json(`/repos/${REPO}/actions/workflows/${WORKFLOW}/runs?branch=${encodeURIComponent(branch)}&event=push&status=success&per_page=1`);
    return /^[0-9a-f]{40}$/.test(r?.head_sha || '') ? r.head_sha : null;
  }
  async look() {
    const sha = await this.latest(); this.at = Date.now();
    if (!sha || sha === this.sha || read(this.dir).bad?.includes(sha)) { this.state = 'ok'; this.error = ''; return; }
    if (!this.free) { if (this.state !== 'wait') this.log(`Hay versión nueva (${sha.slice(0, 7)}). Se pondrá cuando acabéis.`); this.state = 'wait'; this.error = ''; return; }
    this.state = 'get'; this.error = '';
    if (!fs.existsSync(path.join(this.dir, sha, 'server', 'index.js'))) await this.fetch(sha);
    if (!this.free) { this.state = 'wait'; return; } // alguien ha entrado mientras tanto
    const s = read(this.dir); write(this.dir, { ...s, sha, prev: this.sha || undefined }); this.clean([sha, this.sha]);
    this.log(`Cambiando a la versión ${sha.slice(0, 7)}.`); this.swap();
  }
  clean(keep) { for (const f of fs.readdirSync(this.dir)) if (f !== 'estado.json' && !keep.includes(f)) fs.rmSync(path.join(this.dir, f), { recursive: true, force: true }); }

  async fetch(sha) {
    this.clean([this.sha, read(this.dir).prev]); const tmp = path.join(this.dir, `baja-${sha}`), tar = `${tmp}.tgz`;
    try {
      fs.mkdirSync(tmp, { recursive: true });
      const r = await fetch(`${this.code}/${REPO}/tar.gz/${sha}`, { headers: { 'user-agent': 'tvparty' }, signal: AbortSignal.timeout(20 * 60000) }); if (!r.ok) throw new Error(`La descarga responde ${r.status}.`);
      await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(tar));
      await exec('tar', ['-xzf', tar, '-C', tmp, '--strip-components=1']); fs.rmSync(tar, { force: true });
      for (const d of ['android', 'test', 'canciones', 'audio', 'node_modules']) fs.rmSync(path.join(tmp, d), { recursive: true, force: true });
      await this.modules(tmp);
      try { await this.trial(tmp); } catch (e) { const s = read(this.dir); write(this.dir, { ...s, bad: [...(s.bad || []), sha].slice(-20) }); throw new Error(`La versión ${sha.slice(0, 7)} no arranca (${e.message}). Se queda la de ahora.`); }
      fs.renameSync(tmp, path.join(this.dir, sha));
    } finally { fs.rmSync(tar, { force: true }); fs.rmSync(tmp, { recursive: true, force: true }); }
  }
  /** Las librerías solo se bajan si han cambiado. */
  async modules(root) {
    const need = (d) => { const p = JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')); return JSON.stringify([p.dependencies, p.optionalDependencies]); };
    if (need(root) === need(this.base)) return fs.symlinkSync(path.join(this.base, 'node_modules'), path.join(root, 'node_modules'));
    await exec(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: root, timeout: 10 * 60000, env: { ...process.env, npm_config_cache: path.join(this.dir, 'npm') } });
  }
  /** Arranque de prueba, en otro puerto y sin tocar los datos de verdad. */
  async trial(root) {
    const port = await freePort(), data = path.join(root, '.prueba'), env = { ...process.env, TVPARTY_HIJO: '1', PORT: String(port), AUDIO_DIR: data, SONGS_DIR: data, VOZ: 'no' }; for (const k of ['ELEVENLABS_API_KEY', 'TVPARTY_VERSIONES', 'TVPARTY_SHA', 'TVPARTY_BASE']) delete env[k];
    fs.mkdirSync(data, { recursive: true }); let out = '', dead = false;
    const c = fork(path.join(root, 'server', 'index.js'), [], { env, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] }); c.stderr.on('data', (d) => { out = (out + d).slice(-2000); }); c.on('exit', () => { dead = true; }); c.on('error', () => { dead = true; });
    try {
      const ok = async (p) => { try { return (await fetch(`http://127.0.0.1:${port}${p}`, { signal: AbortSignal.timeout(3000) })).ok; } catch { return false; } };
      for (let i = 0; !await ok('/salud'); i++) { if (dead || i > 80) throw new Error(/(\w*Error: .*)/.exec(out)?.[1] || 'no responde'); await wait(500); }
      for (const p of ['/tv', '/jugar', '/js/tv.js', '/js/mando.js']) if (!await ok(p)) throw new Error(`falta ${p}`);
    } finally { c.kill('SIGKILL'); fs.rmSync(data, { recursive: true, force: true }); }
  }
}
/** Sin gente, o con móviles olvidados que llevan un buen rato sin tocar nada. */
export const calm = (hub) => ![...hub.rooms.values()].some((r) => r.players.some((p) => p.connected)) || Date.now() - (hub.touched || 0) > QUIET;

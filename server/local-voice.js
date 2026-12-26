// Voz gratuita del presentador: Supertonic 3 (licencia MIT) dentro de este servidor. Sin claves
// y sin mandar los nombres a nadie. El modelo (unos 130 MB) se baja solo la primera vez.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFile, fork } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { AUDIO_DIR, catalog, hash } from './audio.js';
import { LINES } from './content/host.js';

const MODEL = 'sherpa-onnx-supertonic-3-tts-int8-2026-05-11';
const URL_ = `https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/${MODEL}.tar.bz2`;
const SHA = '82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427';
/** Las dos que pronuncian la c y la z como en España, y las más expresivas. */
const VOICES = { hombre: 5, mujer: 1 };
const KEEP = 4000; // frases guardadas como mucho, unos 150 MB

async function model(root, log, tell) {
  const dir = path.join(root, MODEL); if (fs.existsSync(path.join(dir, 'voice.bin'))) return dir;
  log('Presentador: bajando la voz gratuita (130 MB, solo esta vez)…');
  const tmp = fs.mkdtempSync(path.join(root, '.voz-'));
  try {
    const tar = path.join(tmp, 'm.tar.bz2'), res = await fetch(URL_, { signal: AbortSignal.timeout(1800000) }); if (!res.ok) throw new Error(`la descarga responde ${res.status}`);
    const sum = createHash('sha256'), fd = fs.openSync(tar, 'w');
    try { const total = Number(res.headers.get('content-length')) || 0; let n = 0; for await (const b of res.body) { sum.update(b); fs.writeSync(fd, b); n += b.length; if (total) tell('download', Math.round(n / total * 100)); } } finally { fs.closeSync(fd); }
    if (sum.digest('hex') !== SHA) throw new Error('el archivo descargado no es el esperado');
    await promisify(execFile)('tar', ['xjf', tar, '-C', tmp]).catch((e) => { throw new Error(`no se puede descomprimir (¿falta bzip2?): ${e.message}`); });
    fs.renameSync(path.join(tmp, MODEL), dir); return dir;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

export class Local {
  constructor({ dir = AUDIO_DIR, voice = 'hombre', log = console.log, start = null } = {}) {
    Object.assign(this, { dir, voice, log, queue: [], jobs: new Map(), names: new Set(), ready: false, closed: false, state: 'start', percent: 0, fault: '', falls: 0, seq: 0, live: 0, wait: 4000 });
    this.start = start || (async () => fork(fileURLToPath(new URL('./local-worker.js', import.meta.url)), [await model(dir, log, (s, n) => { this.state = s; this.percent = n; })]));
  }
  /** Cambiar de una a otra no reinicia nada: el modelo trae las dos. */
  use(voice) { if (voice === this.voice) return; this.voice = voice; this.names.clear(); for (const j of this.queue) if (!j.live) { this.jobs.delete(j.name); j.done(null); } this.queue = this.queue.filter((j) => j.live); if (this.ready) this.stock(); }
  close() { this.closed = true; this.ready = false; for (const j of [this.now, ...this.queue]) j?.done(null); this.now = null; this.queue = []; this.jobs.clear(); clearTimeout(this.later); this.worker?.kill(); }
  async open() {
    if (this.closed) return; this.state = 'start';
    try {
      createRequire(import.meta.url).resolve('sherpa-onnx-node');
      fs.mkdirSync(this.dir, { recursive: true });
      const old = fs.readdirSync(this.dir).filter((f) => /^local-.*\.mp3$/.test(f)); if (old.length > KEEP) old.map((f) => [f, fs.statSync(path.join(this.dir, f)).mtimeMs]).sort((a, b) => b[1] - a[1]).slice(KEEP).forEach(([f]) => fs.unlinkSync(path.join(this.dir, f)));
      const w = this.worker = await this.start(); this.state = 'start'; if (this.closed) return w.kill();
      w.on('message', (m) => {
        if (this.closed) return; if (m.ready) { this.ready = true; this.state = 'ready'; this.fault = ''; this.log(`Presentador: voz gratuita lista (${this.voice}).`); this.stock(); return this.next(); }
        const j = this.now; this.now = null; if (j) { this.jobs.delete(j.name); j.done(m.error ? null : j.name); if (m.error) this.log(`Presentador: ${m.error}`); } this.next();
      });
      w.on('error', () => {});
      w.on('exit', () => {
        if (this.closed) return; this.ready = false; this.state = 'start'; for (const j of [this.now, ...this.queue]) j?.done(null); this.now = null; this.queue = []; this.jobs.clear();
        if (++this.falls < 4) setTimeout(() => this.open(), 5000 * this.falls).unref(); else { this.state = 'error'; this.fault = 'La voz gratuita no funciona en este equipo.'; this.log(`Presentador: ${this.fault} Habla la tele.`); }
      });
    } catch (e) { this.state = 'error'; this.fault = e.code === 'MODULE_NOT_FOUND' ? 'Este sistema no admite la voz gratuita.' : `No se ha podido preparar la voz gratuita: ${e.message}`; this.log(`Presentador: ${this.fault}`); }
  }
  /** Una frase cada vez. Lo que hace falta ya va delante; lo adelantado, solo si nadie espera. */
  next() {
    clearTimeout(this.later); if (!this.ready || this.now || !this.queue.length) return;
    const i = this.queue.findIndex((j) => j.live), wait = 1500 - (Date.now() - this.live);
    if (i < 0 && wait > 0) { this.later = setTimeout(() => this.next(), wait); this.later.unref?.(); return; }
    const [j] = this.queue.splice(Math.max(0, i), 1); this.now = j; this.worker.send({ id: ++this.seq, sid: VOICES[j.voice], text: j.text, file: path.join(this.dir, j.name) });
  }
  make(text, live, voice = this.voice) {
    // Con mayúsculas se deletrea, y los signos sueltos no se leen.
    const t = text.replace(/\p{Lu}{4,}/gu, (w) => w[0] + w.slice(1).toLocaleLowerCase('es')).replace(/[−-](?=\d)/g, 'menos ').replace(/\+(?=\d)/g, 'más ').trim();
    const name = `local-${voice}-${hash(t)}-${hash(`${t.length}${t}`)}.mp3`; if (fs.existsSync(path.join(this.dir, name))) return Promise.resolve(name);
    if (!this.ready || !VOICES[voice] || !/[\p{L}\d]/u.test(t)) return Promise.resolve(null);
    let j = this.jobs.get(name);
    if (!j) { j = { name, voice, text: t }; j.end = new Promise((r) => { j.done = r; }); this.jobs.set(name, j); this.queue.push(j); }
    if (live) { j.live = true; this.live = Date.now(); }
    this.next(); return j.end;
  }
  /** La misma puerta que la de ElevenLabs. Aquí van frases enteras: no cuestan nada y suenan mejor. */
  async say(text) { const file = await this.make(text, true); return file && [{ file, gap: 0 }]; }
  /** Las presentaciones de los juegos y las frases sin nombres se preparan al arrancar, una sola vez. */
  stock() { for (const x of catalog()) if (/^(intro|frase)-/.test(x.key) && x.kind === 'voice') this.make(x.text); }
  /** Con cada nombre nuevo deja preparadas, en los ratos libres, las frases que lo mencionan. */
  learn(name, kids) {
    const key = `${name}|${kids}`; if (!this.ready || this.names.has(key)) return; this.names.add(key);
    const rest = this.queue; this.queue = []; // antes que lo que no tiene prisa
    for (const t of Object.values(LINES).flat()) if (/\{a\}/.test(t) && !/\{[bt]\}/.test(t) && !(kids && t[0] === '!')) this.make(t.replace(/^!/, '').replaceAll('{a}', name));
    this.queue.push(...rest); this.next();
  }
}

// Lo que se cambia desde /ajustes. Se guarda en un archivo oculto de la carpeta de audio, que solo
// puede leer el servidor. Lo que no se haya tocado sale de las variables de entorno.
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { AUDIO_DIR } from './audio.js';

const derive = promisify(scrypt), sha = (s) => createHash('sha256').update(s).digest('hex'), same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
export const FILE = path.join(AUDIO_DIR, '.ajustes.json');
const MONTH = 30 * 864e5, LETTERS = 'BCDFGHJKLMNPRSTVXZ23456789';

/** Como mucho `max` fallos cada `ms`, vengan de donde vengan: tras un proxy no hay IP de la que fiarse. */
export class Brake {
  constructor(max, ms) { this.max = max; this.ms = ms; this.fails = []; }
  get on() { const t = Date.now() - this.ms; this.fails = this.fails.filter((x) => x > t); return this.fails.length >= this.max; }
  hit() { this.fails.push(Date.now()); }
}

export class Settings {
  constructor(file = FILE) { this.file = file; this.data = {}; this.brake = new Brake(10, 5 * 60000); this.load(); }
  load() { try { this.data = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw new Error(`No se puede leer ${this.file}: ${e.message}`); } }
  save(patch) {
    const next = { ...this.data, ...patch }; for (const k of Object.keys(next)) if (next[k] === undefined || next[k] === '') delete next[k];
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`; fs.writeFileSync(tmp, JSON.stringify(next, null, 1), { mode: 0o600 }); fs.renameSync(tmp, this.file); this.data = next;
  }
  // ---------- valores, con el entorno de respaldo ----------
  get key() { return this.data.elevenKey || process.env.ELEVENLABS_API_KEY || ''; }
  get voice() { return this.data.voice || (process.env.ELEVENLABS_API_KEY ? 'elevenlabs' : ['hombre', 'mujer', 'no'].find((v) => v === process.env.VOZ?.toLowerCase()) || 'hombre'); }
  get elevenVoice() { return this.data.elevenVoice || process.env.ELEVENLABS_VOICE_ID || ''; }
  get elevenModel() { return this.data.elevenModel || process.env.ELEVENLABS_VOICE_MODEL || 'eleven_flash_v2_5'; }
  get elevenTone() { return this.data.elevenTone || { stability: 0.35, style: 0.5 }; }
  get limit() { return this.data.limit || Number(process.env.ELEVENLABS_DAILY_CHARS) || 20000; }
  get whole() { return this.data.whole ?? process.env.ELEVENLABS_WHOLE === '1'; }
  get url() { return (this.data.url || process.env.PUBLIC_URL || '').replace(/\/+$/, ''); }
  get pin() { return this.data.pin || ''; }

  // ---------- quién puede entrar ----------
  get claimed() { return !!this.data.pass; }
  /** Hasta que se elige contraseña, solo entra quien pueda leer el registro del servidor. */
  code() { if (!this.data.code) this.save({ code: Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join('') }); return this.data.code; }
  async setPass(pass) { const salt = randomBytes(16).toString('hex'); this.save({ pass: `${salt}:${(await derive(pass, salt, 32)).toString('hex')}`, code: undefined, sessions: [] }); }
  async check(pass) { const [salt, h] = (this.data.pass || ':').split(':'); return !!h && same((await derive(pass, salt, 32)).toString('hex'), h); }
  isCode(c) { return !!this.data.code && same(sha(c.toUpperCase().replace(/[^A-Z0-9]/g, '')), sha(this.data.code)); }
  open() { const t = randomBytes(32).toString('hex'); this.save({ sessions: [...(this.data.sessions || []).filter((s) => s.until > Date.now()), { id: sha(t), until: Date.now() + MONTH }].slice(-10) }); return t; }
  valid(t) { return !!t && (this.data.sessions || []).some((s) => s.until > Date.now() && same(s.id, sha(t))); }
  is(s, t) { return !!t && same(s.id, sha(t)); }
  close(t) { this.save({ sessions: (this.data.sessions || []).filter((s) => s.id !== sha(t)) }); }
}

// El presentador usa siempre este altavoz; qué voz hay detrás se cambia en marcha desde los ajustes.
import fs from 'node:fs';
import path from 'node:path';
import { AUDIO_DIR, bits } from './audio.js';
import { QUESTIONS, SOLUTIONS } from './content/spoken.js';
import { GAMES } from './games/index.js';
import { FIXED, lesson, title } from './host.js';
import { Local, script } from './local-voice.js';
import { plain } from './pieces.js';
import { client, Voice } from './voice.js';

export class Speaker {
  constructor(settings) { this.settings = settings; this.local = null; this.eleven = null; this.book = null; this.apply(); }
  get mode() { return this.settings.voice; }
  get engine() { return this.mode === 'elevenlabs' ? this.eleven : this.mode === 'no' ? null : this.local; }
  get wait() { return this.engine?.wait; }
  call() { return client({ key: this.settings.key, base: process.env.ELEVENLABS_BASE_URL, tries: 1, pause: 400, timeout: 8000 }); }
  /** Pone la voz que digan los ajustes. */
  apply() {
    const s = this.settings, mode = s.voice;
    if (this.job) this.job.on = false;
    if (mode === 'elevenlabs' && s.key) {
      const old = this.eleven; this.eleven = new Voice({ call: this.call(), voice: s.elevenVoice || undefined, model: s.elevenModel || undefined, tone: s.elevenTone, used: (n, apart) => this.count(n, apart), limit: s.limit, whole: s.whole });
      if (old) { this.eleven.spent = old.spent; this.eleven.day = old.day; }
    } else this.eleven = null;
    if (mode === 'hombre' || mode === 'mujer') this.free().use(mode); else { this.local?.close(); this.local = null; }
  }
  free() { if (!this.local) { this.local = new Local(); this.local.open(); } return this.local; }
  async say(text, pieces) { return !this.engine ? null : this.engine.steady ? this.engine.say(text) : this.engine.say(plain(text), pieces); }
  has(text) { return !!this.engine?.has(text); }
  /** Solo la gratuita puede ir justa: la otra contesta siempre igual de rápido. */
  soon(text) { return this.engine?.soon ? this.engine.soon(text) : true; }
  /** La gratuita trae casi todo grabado; con la otra, si falla, habla la tele. */
  get steady() { return !!this.engine?.steady; }
  prepare(text) { this.engine?.prepare?.(text); }
  learn(name, kids) { this.engine?.learn(name, kids); }
  /** Para el botón de escuchar. Las gratuitas se pueden probar sin elegirlas, si el motor ya está en marcha. */
  async sample(which, text) {
    if (which === 'elevenlabs') return this.eleven ? (await this.eleven.say(text))?.[0].file : null;
    return this.local?.make(text, true, which);
  }
  // ---------- cuánto se gasta ----------
  /** Caracteres mandados a ElevenLabs por día: [en partidas, grabando de una tirada]. */
  get spent() { if (!this.book) try { this.book = JSON.parse(fs.readFileSync(path.join(AUDIO_DIR, '.consumo.json'), 'utf8')); } catch { this.book = {}; } return this.book; }
  count(n, apart) {
    const d = this.spent[new Date().toLocaleDateString('sv', { timeZone: 'Europe/Madrid' })] ||= [0, 0]; d[apart ? 1 : 0] += n;
    if (!this.writing) { this.writing = setTimeout(() => { this.writing = null; this.keep(); }, 3000); this.writing.unref(); }
  }
  keep() { try { fs.mkdirSync(AUDIO_DIR, { recursive: true }); const f = path.join(AUDIO_DIR, '.consumo.json'); fs.writeFileSync(`${f}.tmp`, JSON.stringify(this.spent)); fs.renameSync(`${f}.tmp`, f); } catch (e) { console.error('Consumo de voz:', e.message); } }
  get usage() {
    const day = (t) => new Date(t).toLocaleDateString('sv', { timeZone: 'Europe/Madrid' }), from = day(Date.now() - 29 * 864e5), add = (l) => l.reduce((s, x) => [s[0] + x[0], s[1] + x[1]], [0, 0]), l = Object.entries(this.spent);
    return { today: this.spent[day(Date.now())] || [0, 0], month: add(l.filter(([d]) => d >= from).map((x) => x[1])), all: add(l.map((x) => x[1])), days: l.sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 30) };
  }

  // ---------- grabarlo todo con ElevenLabs ----------
  /** Lo que se dice sin nombres, por bloques y sin repetir. Los nombres se graban al entrar cada cual. */
  get script() {
    if (this.lines) return this.lines; const seen = new Set(), take = (l) => [...new Set([...l].map(plain))].filter((t) => t && !seen.has(t) && seen.add(t));
    const l = { preguntas: take(QUESTIONS), soluciones: take(SOLUTIONS), juegos: take(GAMES.flatMap((g) => [title(g), `${title(g)} | ${g.pitch}`])), reglas: take(GAMES.flatMap(lesson)), comentarios: take(FIXED), nombres: take(bits()), otras: take(script()) };
    return (this.lines = Object.fromEntries(['juegos', 'comentarios', 'nombres', 'reglas', 'preguntas', 'soluciones', 'otras'].filter((k) => l[k].length).map((k) => [k, l[k]])));
  }
  /** Lo que ocupa cada bloque entero: [id, frases, caracteres]. No hace falta clave para saberlo. */
  get sizes() { return Object.entries(this.script).map(([id, l]) => [id, l.length, l.reduce((n, t) => n + t.length, 0)]); }
  /** Las frases de un bloque, y si están grabadas. */
  async texts(id) { const v = this.eleven, l = v && this.script[id]; if (!l) return []; await v.who(); const no = new Set(v.left(l)); return l.map((t) => [t, no.has(t) ? 0 : 1]); }
  async plan() {
    const v = this.eleven; if (!v) return null; await v.who(); const sum = (l) => l.reduce((n, t) => n + t.length, 0);
    return { groups: Object.entries(this.script).map(([id, l]) => { const left = v.left(l); return { id, total: l.length, left: left.length, chars: sum(left), steps: [25, 100, 250, 500].filter((n) => n < left.length).map((n) => [n, sum(left.slice(0, n))]) }; }), job: this.job && { on: this.job.on, done: this.job.done, total: this.job.total, bad: this.job.bad, error: this.job.error, id: this.job.id } };
  }
  async record(id, max = Infinity) {
    const v = this.eleven, l = v && this.script[id]; if (!l || this.recording) return; await v.who(); if (this.recording) return; const left = v.left(l).slice(0, max), job = this.job = { on: true, done: 0, bad: 0, total: left.length, error: '', id };
    v.all(left, job).catch((e) => { job.on = false; job.error = e.message; });
  }
  get recording() { return !!this.job?.on; }
  get status() {
    if (this.mode === 'no') return { state: 'off' };
    if (this.mode === 'elevenlabs') return !this.eleven ? { state: 'key' } : { state: this.eleven.fault ? 'error' : 'ready', error: this.eleven.fault, spent: this.eleven.today };
    return { state: this.local.state, percent: this.local.percent, error: this.local.fault };
  }
}

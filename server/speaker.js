// El presentador usa siempre este altavoz; qué voz hay detrás se cambia en marcha desde los ajustes.
import { Local } from './local-voice.js';
import { plain } from './pieces.js';
import { client, Voice } from './voice.js';

export class Speaker {
  constructor(settings) { this.settings = settings; this.local = null; this.eleven = null; this.apply(); }
  get mode() { return this.settings.voice; }
  get engine() { return this.mode === 'elevenlabs' ? this.eleven : this.mode === 'no' ? null : this.local; }
  get wait() { return this.engine?.wait; }
  call() { return client({ key: this.settings.key, base: process.env.ELEVENLABS_BASE_URL, tries: 1, pause: 400, timeout: 8000 }); }
  /** Pone la voz que digan los ajustes. */
  apply() {
    const s = this.settings, mode = s.voice;
    if (mode === 'elevenlabs' && s.key) {
      const old = this.eleven; this.eleven = new Voice({ call: this.call(), voice: s.elevenVoice || undefined, model: process.env.ELEVENLABS_VOICE_MODEL || undefined, limit: s.limit, whole: s.whole });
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
  get status() {
    if (this.mode === 'no') return { state: 'off' };
    if (this.mode === 'elevenlabs') return !this.eleven ? { state: 'key' } : { state: this.eleven.fault ? 'error' : 'ready', error: this.eleven.fault, spent: this.eleven.today };
    return { state: this.local.state, percent: this.local.percent, error: this.local.fault };
  }
}

// Voz del presentador con ElevenLabs. Cada frase se graba una vez y queda en AUDIO_DIR.
import fs from 'node:fs';
import path from 'node:path';
import './env.js';
import { AUDIO_DIR, hash } from './audio.js';

export class Fatal extends Error {}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function client({ key, base = 'https://api.elevenlabs.io', pause = 1500, tries = 5, timeout = 300000 }) {
  return async function call(route, body) {
    for (let n = 0; ; n++) {
      let res;
      try {
        res = await fetch(base + route, {
          method: body ? 'POST' : 'GET', headers: { 'xi-api-key': key, ...(body && { 'content-type': 'application/json' }) },
          body: body && JSON.stringify(body), signal: AbortSignal.timeout(timeout),
        });
      } catch (e) {
        if (n < Math.min(3, tries)) { await sleep(pause * 2 ** n); continue; }
        throw new Fatal(`No se puede conectar con ElevenLabs: ${e.cause?.message || e.message}`);
      }
      if (res.ok) return res;
      const raw = await res.text(); let d = raw; try { d = JSON.parse(raw).detail ?? raw; } catch { /* no era JSON */ }
      const status = d?.status || d?.code || '', msg = `${res.status} ${d?.message || (typeof d === 'string' ? d : JSON.stringify(d))}`.slice(0, 300);
      // La cuota agotada también llega como 401 o 429: ahí insistir no sirve.
      if (/quota|credits/i.test(status + msg)) throw new Fatal(`Sin créditos suficientes: ${msg}`);
      if ((res.status === 429 || res.status >= 500) && n < tries) { await sleep((Number(res.headers.get('retry-after')) || 0) * 1000 || pause * 2 ** n); continue; }
      if (res.status === 401) throw new Fatal(`ElevenLabs rechaza la clave: ${msg}`);
      throw new Error(msg);
    }
  };
}

export class Voice {
  constructor({ call, dir = AUDIO_DIR, voice, model = 'eleven_flash_v2_5', limit = 20000, log = console.error }) {
    Object.assign(this, { call, dir, voice, model, limit, log }); this.spent = 0; this.day = 0; this.rest = 0; this.busy = new Map();
  }
  /** La voz elegida o, si no hay, la primera de la cuenta que hable español. */
  async who() {
    if (this.voice) return this.voice;
    this.finding ||= (async () => {
      const { voices = [] } = await (await this.call('/v2/voices?page_size=100')).json();
      const es = voices.find((v) => v.labels?.language === 'es' || v.verified_languages?.some((l) => l.language === 'es')) || voices[0];
      if (!es) throw new Fatal('Tu cuenta no tiene voces: indica una en ELEVENLABS_VOICE_ID');
      this.name = es.name; return (this.voice = es.voice_id);
    })().finally(() => { this.finding = null; });
    return this.finding;
  }
  file(text) { return `voz-${hash(`${this.voice}|${this.model}|${text}`)}-${hash(text)}.mp3`; }
  has(text) { return !!this.voice && fs.existsSync(path.join(this.dir, this.file(text))); }
  /** Graba la frase si hace falta y devuelve su archivo. */
  async make(text) {
    await this.who();
    const name = this.file(text), file = path.join(this.dir, name);
    if (fs.existsSync(file)) return name;
    if (!this.busy.has(name)) this.busy.set(name, (async () => {
      const body = { text, model_id: this.model, voice_settings: { stability: 0.35, similarity_boost: 0.8, style: 0.5, use_speaker_boost: true } };
      if (/v2_5|v3/.test(this.model)) body.language_code = 'es';
      const res = await this.call(`/v1/text-to-speech/${encodeURIComponent(this.voice)}?output_format=mp3_44100_128`, body), data = Buffer.from(await res.arrayBuffer());
      if (!/^audio\//.test(res.headers.get('content-type') || '') || data.length < 200) throw new Error('la respuesta no es audio');
      fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(`${file}.tmp`, data); fs.renameSync(`${file}.tmp`, file); this.spent += text.length;
      return name;
    })().finally(() => this.busy.delete(name)));
    return this.busy.get(name);
  }
  /** Para la partida: nunca falla. Sin voz disponible devuelve null y habla la tele. */
  async speak(text) {
    const now = Date.now(), day = Math.floor(now / 864e5); if (day !== this.day) { this.day = day; this.spent = 0; }
    if (now < this.rest) return null;
    if (!this.has(text) && this.spent + text.length > this.limit) return null;
    try { return await this.make(text); } catch (e) {
      // Con la clave mala o sin créditos no se insiste en cada frase.
      this.rest = now + (e instanceof Fatal ? 600000 : 15000); this.log(`Presentador: ${e.message}`); return null;
    }
  }
}

/** La voz configurada en el entorno, o null. */
export function fromEnv() {
  const e = process.env; if (!e.ELEVENLABS_API_KEY) return null;
  return new Voice({ call: client({ key: e.ELEVENLABS_API_KEY, base: e.ELEVENLABS_BASE_URL, tries: 1, pause: 400, timeout: 8000 }), voice: e.ELEVENLABS_VOICE_ID, model: e.ELEVENLABS_VOICE_MODEL || undefined, limit: Number(e.ELEVENLABS_DAILY_CHARS) || undefined });
}

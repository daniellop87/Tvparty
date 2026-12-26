// Voz del presentador con ElevenLabs. Cada trozo fijo y cada nombre se graban una vez y quedan en AUDIO_DIR.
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
  constructor({ call, dir = AUDIO_DIR, voice, model = 'eleven_flash_v2_5', limit = 20000, whole = false, log = console.error }) {
    Object.assign(this, { call, dir, voice, model, limit, whole, log }); this.spent = 0; this.day = 0; this.rest = 0; this.busy = new Map();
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
  /** Los nombres llevan el suyo en el archivo y no distinguen mayúsculas: LUCÍA y Lucía son la misma grabación. */
  file(text, name) {
    if (name) { const n = text.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es'), slug = n.normalize('NFD').replace(/[^a-z0-9]+/g, '').slice(0, 24); return `${/^\d+$/.test(n) ? 'cifra' : 'nombre'}-${slug || 'x'}-${hash(`${this.voice}|${this.model}|${n}`)}.mp3`; }
    return `voz-${hash(`${this.voice}|${this.model}|${text}`)}-${hash(text)}.mp3`;
  }
  has(text, name) { return !!this.voice && fs.existsSync(path.join(this.dir, this.file(text, name))); }
  /** Graba la frase si hace falta y devuelve su archivo. */
  async make(text, isName) {
    await this.who();
    const name = this.file(text, isName), file = path.join(this.dir, name);
    if (fs.existsSync(file)) return name;
    if (!this.busy.has(name)) this.busy.set(name, (async () => {
      const body = { text: isName ? said(text) : text, model_id: this.model, voice_settings: { stability: 0.35, similarity_boost: 0.8, style: 0.5, use_speaker_boost: true } };
      if (/v2_5|v3/.test(this.model)) body.language_code = 'es';
      const res = await this.call(`/v1/text-to-speech/${encodeURIComponent(this.voice)}?output_format=mp3_44100_128`, body), data = Buffer.from(await res.arrayBuffer());
      if (!/^audio\//.test(res.headers.get('content-type') || '') || data.length < 200) throw new Error('la respuesta no es audio');
      fs.mkdirSync(this.dir, { recursive: true }); fs.writeFileSync(`${file}.tmp`, data); fs.renameSync(`${file}.tmp`, file); this.spent += text.length;
      return name;
    })().finally(() => this.busy.delete(name)));
    return this.busy.get(name);
  }
  /** Deja el nombre grabado en cuanto se sabe. */
  learn(name) { this.say(name, [{ text: name, name: true, gap: 0 }]); }
  /** Para la partida: nunca falla. Sin voz disponible devuelve null y habla la tele. */
  async speak(text, pieces) { return (await this.say(text, pieces))?.[0].file ?? null; }
  /** Igual, por trozos: [{ file, gap }]. Si la frase entera ya está grabada, se usa esa, que suena mejor. */
  async say(text, pieces) {
    const now = Date.now(), day = Math.floor(now / 864e5); if (day !== this.day) { this.day = day; this.spent = 0; }
    if (now < this.rest) return null;
    try {
      await this.who();
      const l = !pieces?.length || this.whole || this.has(text) ? [{ text, gap: 0 }] : pieces;
      const cost = l.reduce((n, p) => n + (this.has(p.text, p.name) ? 0 : p.text.length), 0);
      if (cost && this.spent + cost > this.limit) return null;
      const files = await Promise.all(l.map((p) => this.make(p.text, p.name)));
      return l.map((p, i) => ({ file: files[i], gap: p.gap }));
    } catch (e) {
      // Con la clave mala o sin créditos no se insiste en cada frase.
      this.rest = now + (e instanceof Fatal ? 600000 : 15000); this.log(`Presentador: ${e.message}`); return null;
    }
  }
}

/** Cómo se manda un nombre: con entonación de presentador y sin que TODO MAYÚSCULAS se deletree. */
const said = (n) => (/^\d+$/.test(n) ? n : `¡${n.length > 3 && n === n.toLocaleUpperCase('es') ? n[0] + n.slice(1).toLocaleLowerCase('es') : n}!`);

/** La voz configurada en el entorno, o null. */
export function fromEnv() {
  const e = process.env; if (!e.ELEVENLABS_API_KEY) return null;
  return new Voice({ call: client({ key: e.ELEVENLABS_API_KEY, base: e.ELEVENLABS_BASE_URL, tries: 1, pause: 400, timeout: 8000 }), voice: e.ELEVENLABS_VOICE_ID, model: e.ELEVENLABS_VOICE_MODEL || undefined, limit: Number(e.ELEVENLABS_DAILY_CHARS) || undefined, whole: e.ELEVENLABS_WHOLE === '1' });
}

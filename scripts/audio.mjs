#!/usr/bin/env node
// Graba voces, efectos y música con ElevenLabs. Uso: npm run audio -- --ayuda
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import { AUDIO_DIR, catalog } from '../server/audio.js';

const HELP = `Graba el sonido del juego con ElevenLabs.

  npm run audio                      enseña qué falta y pregunta antes de gastar
  npm run audio -- --solo=musica     solo un grupo (o varios: efectos,voces,preguntas,musica)
  npm run audio -- --rehacer=lobby   vuelve a grabar lo que coincida con ese nombre
  npm run audio -- --si              no pregunta
  npm run audio -- --voces           lista las voces de tu cuenta

Variables (en el entorno o en un archivo .env):
  ELEVENLABS_API_KEY      obligatoria
  ELEVENLABS_VOICE_ID     voz del presentador; si falta, la primera de tu cuenta
  ELEVENLABS_VOICE_MODEL  eleven_multilingual_v2
  ELEVENLABS_MUSIC_MODEL  music_v2_5

La carpeta de destino se cambia con AUDIO_DIR, que también debe tener el servidor.`;

const GROUPS = ['efectos', 'voces', 'preguntas', 'musica'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class Fatal extends Error {}

export function client({ key, base = 'https://api.elevenlabs.io', pause = 1500 }) {
  return async function call(route, body) {
    for (let n = 0; ; n++) {
      let res;
      try {
        res = await fetch(base + route, {
          method: body ? 'POST' : 'GET', headers: { 'xi-api-key': key, ...(body && { 'content-type': 'application/json' }) },
          body: body && JSON.stringify(body), signal: AbortSignal.timeout(300000),
        });
      } catch (e) {
        if (n < 3) { await sleep(pause * 2 ** n); continue; }
        throw new Fatal(`No se puede conectar con ElevenLabs: ${e.cause?.message || e.message}`);
      }
      if (res.ok) return res;
      const raw = await res.text(); let d = raw; try { d = JSON.parse(raw).detail ?? raw; } catch { /* no era JSON */ }
      const status = d?.status || d?.code || '', msg = `${res.status} ${d?.message || (typeof d === 'string' ? d : JSON.stringify(d))}`.slice(0, 300);
      // La cuota agotada también llega como 401 o 429: ahí insistir no sirve.
      if (/quota|credits/i.test(status + msg)) throw new Fatal(`Sin créditos suficientes: ${msg}`);
      if ((res.status === 429 || res.status >= 500) && n < 5) { await sleep((Number(res.headers.get('retry-after')) || 0) * 1000 || pause * 2 ** n); continue; }
      if (res.status === 401) throw new Fatal(`ElevenLabs rechaza la clave: ${msg}`);
      throw new Error(msg);
    }
  };
}

export function request(it, { voice, voiceModel, musicModel }) {
  if (it.kind === 'sfx') return ['/v1/sound-generation?output_format=mp3_44100_128', { text: it.text, duration_seconds: it.secs, prompt_influence: 0.5 }];
  if (it.kind === 'music') return ['/v1/music', { prompt: it.text, music_length_ms: it.secs * 1000, model_id: musicModel, force_instrumental: true }];
  return [`/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, { text: it.text, model_id: voiceModel, voice_settings: { stability: 0.4, similarity_boost: 0.8, style: 0.45, use_speaker_boost: true } }];
}

/** Índice que lee la tele: solo lo que existe de verdad en la carpeta. */
export function writeManifest(dir, items) {
  const m = { sfx: {}, music: {}, voice: {} };
  for (const it of items) if (fs.existsSync(path.join(dir, `${it.id}.mp3`))) m[it.kind][it.key] = `${it.id}.mp3`;
  const tmp = path.join(dir, `manifest.${process.pid}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(m)); fs.renameSync(tmp, path.join(dir, 'manifest.json'));
  return m;
}

export async function record({ dir, items, todo, call, opts, log = console.log, jobs = 3 }) {
  fs.mkdirSync(dir, { recursive: true });
  const queue = [...todo], failed = []; let ok = 0, fatal = null;
  const worker = async () => {
    for (let it; !fatal && (it = queue.shift());) {
      try {
        const res = await call(...request(it, opts)), data = Buffer.from(await res.arrayBuffer());
        if (!/^audio\//.test(res.headers.get('content-type') || '') || data.length < 200) throw new Error('la respuesta no es audio');
        const file = path.join(dir, `${it.id}.mp3`); fs.writeFileSync(`${file}.tmp`, data); fs.renameSync(`${file}.tmp`, file);
        writeManifest(dir, items); log(`  ${++ok}/${todo.length}  ${it.group}  ${it.key}`);
      } catch (e) {
        if (e instanceof Fatal) { fatal = e; break; }
        failed.push(it); log(`  fallo en ${it.key}: ${e.message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: jobs }, worker));
  writeManifest(dir, items);
  if (fatal) { fatal.ok = ok; throw fatal; }
  return { ok, failed };
}

async function main() {
  try { process.loadEnvFile?.(); } catch { /* sin .env */ }
  const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=') || true]; }));
  const odd = Object.keys(args).filter((k) => !['ayuda', 'help', 'solo', 'rehacer', 'si', 'voces'].includes(k));
  if (args.ayuda || args.help) return console.log(HELP);
  if (odd.length) throw new Fatal(`No conozco --${odd[0]}.\n\n${HELP}`);
  const only = args.solo ? String(args.solo).split(',') : GROUPS, wrong = only.find((g) => !GROUPS.includes(g));
  if (wrong) throw new Fatal(`No hay ningún grupo «${wrong}». Los que hay: ${GROUPS.join(', ')}`);

  const dir = process.env.AUDIO_DIR ? path.resolve(process.env.AUDIO_DIR) : AUDIO_DIR, items = catalog();
  const todo = items.filter((it) => only.includes(it.group) && (args.rehacer ? args.rehacer === true || it.key.includes(args.rehacer) : !fs.existsSync(path.join(dir, `${it.id}.mp3`))));
  if (!args.voces) {
    console.log(`Carpeta: ${dir}\n\nPor grabar:`);
    for (const g of GROUPS) {
      const l = todo.filter((it) => it.group === g), secs = l.reduce((n, it) => n + (it.secs || 0), 0), chars = l.reduce((n, it) => n + it.text.length, 0);
      console.log(`  ${g.padEnd(10)} ${String(l.length).padStart(4)}  ${!l.length ? '' : secs ? `${Math.round(secs)} segundos de audio` : `${chars} caracteres de voz`}`);
    }
    if (!todo.length) { if (fs.existsSync(dir)) writeManifest(dir, items); return console.log('\nEstá todo grabado.'); }
  }
  const key = process.env.ELEVENLABS_API_KEY; if (!key) throw new Fatal('\nFalta ELEVENLABS_API_KEY: ponla en el entorno o en el archivo .env');
  const call = client({ key, base: process.env.ELEVENLABS_BASE_URL });
  let voice = process.env.ELEVENLABS_VOICE_ID;
  if (args.voces || (!voice && todo.some((it) => it.kind === 'voice'))) {
    const { voices = [] } = await (await call('/v2/voices?page_size=100')).json();
    if (args.voces) return voices.forEach((v) => console.log(`  ${v.voice_id}  ${v.name}`));
    if (!voices.length) throw new Fatal('Tu cuenta no tiene voces: indica una en ELEVENLABS_VOICE_ID');
    voice = voices[0].voice_id; console.log(`\nVoz: ${voices[0].name}. Para elegir otra, --voces y ELEVENLABS_VOICE_ID.`);
  }
  if (!args.si) {
    if (!process.stdin.isTTY) throw new Fatal('\nEsto gasta créditos de tu cuenta. Añade --si para confirmarlo.');
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout }), a = await rl.question('\nEsto gasta créditos de tu cuenta de ElevenLabs. ¿Grabar? (s/N) '); rl.close();
    if (!/^s/i.test(a)) return console.log('Nada grabado.');
  }
  const r = await record({ dir, items, todo, call, opts: { voice, voiceModel: process.env.ELEVENLABS_VOICE_MODEL || 'eleven_multilingual_v2', musicModel: process.env.ELEVENLABS_MUSIC_MODEL || 'music_v2_5' } });
  console.log(`\n${r.ok} grabados${r.failed.length ? `, ${r.failed.length} con fallo. Repite el comando para reintentarlos.` : '.'} Recarga la tele para oírlos.`);
  if (r.failed.length) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) main().catch((e) => { console.error(e instanceof Fatal ? `${e.message}${e.ok ? `\n${e.ok} ya están guardados; al repetir el comando se sigue por donde iba.` : ''}` : e); process.exitCode = 1; });

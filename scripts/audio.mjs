#!/usr/bin/env node
// Graba por adelantado frases fijas, preguntas, efectos y música con ElevenLabs.
// Los comentarios con nombres se graban solos durante la partida (server/host.js).
// Uso: npm run audio -- --ayuda
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import { AUDIO_DIR, catalog } from '../server/audio.js';
import { client, Fatal, Voice } from '../server/voice.js';

const HELP = `Deja grabado el sonido del juego con ElevenLabs. Los comentarios del presentador
sobre los jugadores se graban solos durante la partida: no dependen de esto.

  npm run audio                      enseña qué falta y pregunta antes de gastar
  npm run audio -- --solo=musica     solo un grupo (o varios: efectos,voces,preguntas,musica)
  npm run audio -- --rehacer=lobby   vuelve a grabar lo que coincida con ese nombre
  npm run audio -- --si              no pregunta
  npm run audio -- --voces           lista las voces de tu cuenta

Variables (en el entorno o en un archivo .env):
  ELEVENLABS_API_KEY      obligatoria
  ELEVENLABS_VOICE_ID     voz del presentador; si falta, la primera de tu cuenta en español
  ELEVENLABS_VOICE_MODEL  eleven_flash_v2_5
  ELEVENLABS_MUSIC_MODEL  music_v2_5

La carpeta de destino se cambia con AUDIO_DIR, que también debe tener el servidor.`;

const GROUPS = ['efectos', 'voces', 'preguntas', 'musica'];
export function request(it, { musicModel }) {
  if (it.kind === 'sfx') return ['/v1/sound-generation?output_format=mp3_44100_128', { text: it.text, duration_seconds: it.secs, prompt_influence: 0.5 }];
  return ['/v1/music', { prompt: it.text, music_length_ms: it.secs * 1000, model_id: musicModel, force_instrumental: true }];
}

/** Índice que lee la tele: solo lo que existe de verdad en la carpeta. */
export function writeManifest(dir, items) {
  const m = { sfx: {}, music: {} };
  for (const it of items) if (m[it.kind] && fs.existsSync(path.join(dir, `${it.id}.mp3`))) m[it.kind][it.key] = `${it.id}.mp3`;
  const tmp = path.join(dir, `manifest.${process.pid}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(m)); fs.renameSync(tmp, path.join(dir, 'manifest.json'));
  return m;
}

export async function record({ dir, items, todo, call, voice, opts, log = console.log, jobs = 3 }) {
  fs.mkdirSync(dir, { recursive: true });
  const queue = [...todo], failed = []; let ok = 0, fatal = null;
  const worker = async () => {
    for (let it; !fatal && (it = queue.shift());) {
      try {
        if (it.kind === 'voice') { await voice.make(it.text); log(`  ${++ok}/${todo.length}  ${it.group}  ${it.key}`); continue; }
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
  const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.join('=') || true]; }));
  const odd = Object.keys(args).filter((k) => !['ayuda', 'help', 'solo', 'rehacer', 'si', 'voces'].includes(k));
  if (args.ayuda || args.help) return console.log(HELP);
  if (odd.length) throw new Fatal(`No conozco --${odd[0]}.\n\n${HELP}`);
  const only = args.solo ? String(args.solo).split(',') : GROUPS, wrong = only.find((g) => !GROUPS.includes(g));
  if (wrong) throw new Fatal(`No hay ningún grupo «${wrong}». Los que hay: ${GROUPS.join(', ')}`);

  const dir = AUDIO_DIR, items = catalog(), key = process.env.ELEVENLABS_API_KEY;
  const call = key && client({ key, base: process.env.ELEVENLABS_BASE_URL }), voice = new Voice({ call, dir, voice: process.env.ELEVENLABS_VOICE_ID, model: process.env.ELEVENLABS_VOICE_MODEL || undefined });
  if (key && !args.voces && only.some((g) => g === 'voces' || g === 'preguntas')) { await voice.who(); if (voice.name) console.log(`Voz: ${voice.name}. Para elegir otra, --voces y ELEVENLABS_VOICE_ID.`); }
  const ready = (it) => (it.kind === 'voice' ? voice.has(it.text) : fs.existsSync(path.join(dir, `${it.id}.mp3`)));
  const todo = items.filter((it) => only.includes(it.group) && (args.rehacer ? args.rehacer === true || it.key.includes(args.rehacer) : !ready(it)));
  if (!args.voces) {
    console.log(`Carpeta: ${dir}\n\nPor grabar:`);
    for (const g of GROUPS) {
      const l = todo.filter((it) => it.group === g), secs = l.reduce((n, it) => n + (it.secs || 0), 0), chars = l.reduce((n, it) => n + it.text.length, 0);
      console.log(`  ${g.padEnd(10)} ${String(l.length).padStart(4)}  ${!l.length ? '' : secs ? `${Math.round(secs)} segundos de audio` : `${chars} caracteres de voz`}`);
    }
    if (!todo.length) { if (fs.existsSync(dir)) writeManifest(dir, items); return console.log('\nEstá todo grabado.'); }
  }
  if (!key) throw new Fatal('\nFalta ELEVENLABS_API_KEY: ponla en el entorno o en el archivo .env');
  if (args.voces) { const { voices = [] } = await (await call('/v2/voices?page_size=100')).json(); return voices.forEach((v) => console.log(`  ${v.voice_id}  ${v.name}${v.labels?.language ? `  (${v.labels.language})` : ''}`)); }
  if (!args.si) {
    if (!process.stdin.isTTY) throw new Fatal('\nEsto gasta créditos de tu cuenta. Añade --si para confirmarlo.');
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout }), a = await rl.question('\nEsto gasta créditos de tu cuenta de ElevenLabs. ¿Grabar? (s/N) '); rl.close();
    if (!/^s/i.test(a)) return console.log('Nada grabado.');
  }
  if (args.rehacer) for (const it of todo) if (it.kind === 'voice' && voice.has(it.text)) fs.unlinkSync(path.join(dir, voice.file(it.text)));
  const r = await record({ dir, items, todo, call, voice, opts: { musicModel: process.env.ELEVENLABS_MUSIC_MODEL || 'music_v2_5' } });
  console.log(`\n${r.ok} grabados${r.failed.length ? `, ${r.failed.length} con fallo. Repite el comando para reintentarlos.` : '.'} Recarga la tele para oírlos.`);
  if (r.failed.length) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) main().catch((e) => { console.error(e instanceof Fatal ? `${e.message}${e.ok ? `\n${e.ok} ya están guardados; al repetir el comando se sigue por donde iba.` : ''}` : e); process.exitCode = 1; });

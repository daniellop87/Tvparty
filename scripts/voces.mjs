// Graba con la voz gratuita todo lo que dice el presentador sin nombres y lo deja en public/voces.
// Uso: npm run voces            (lo que falte, con las dos voces)
//      npm run voces -- mujer   (solo una)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Local, SLOW, brief, model, script, VOCES, VOICES } from '../server/local-voice.js';
import { QUESTIONS, SOLUTIONS } from '../server/content/spoken.js';
import { GAMES } from '../server/games/index.js';
import { lesson } from '../server/host.js';
import { AUDIO_DIR } from '../server/audio.js';

const rules = GAMES.map(lesson);
const which = process.argv[2] ? [process.argv[2]] : Object.keys(VOICES), v = new Local({ dir: VOCES }), texts = script(), once = new Set([...QUESTIONS, ...SOLUTIONS, ...rules.flatMap((l) => l.slice(1))].map((t) => v.file(t).t)), twice = new Set(rules.map((l) => v.file(l[0]).t)); // las preguntas, de una toma
fs.mkdirSync(VOCES, { recursive: true }); fs.mkdirSync(AUDIO_DIR, { recursive: true });
const want = which.flatMap((x) => texts.map((t) => ({ ...v.file(t, x), sid: VOICES[x] }))), names = new Set(want.map((x) => x.name));
for (const f of fs.readdirSync(VOCES)) if (which.some((x) => f.startsWith(`local-${x}-`)) && !names.has(f)) fs.unlinkSync(path.join(VOCES, f)); // frases que ya no se dicen
const todo = want.filter((x) => !fs.existsSync(path.join(VOCES, x.name)));
console.log(`${want.length} frases, faltan ${todo.length}.`);
if (todo.length) {
  // Un proceso por núcleo con un solo hilo rinde más que uno con todos.
  const dir = await model(AUDIO_DIR, console.log, () => {}), queue = [...todo.entries()]; let bad = 0, done = 0;
  await Promise.all(Array.from({ length: Math.min(8, Math.max(1, os.availableParallelism())) }, async () => {
    const w = fork(fileURLToPath(new URL('../server/local-worker.js', import.meta.url)), [dir, '1']), until = () => new Promise((r, j) => { w.once('message', r); w.once('exit', () => j(new Error('El sintetizador se ha caído.'))); });
    w.setMaxListeners(0); await until();
    for (let q; (q = queue.shift());) {
      const [i, x] = q, m = until(); w.send({ id: i, speed: brief(x.t) ? SLOW : undefined, sid: x.sid, text: x.t, file: path.join(VOCES, x.name), rate: 64, steps: 12, takes: once.has(x.t) && !brief(x.t) ? 1 : twice.has(x.t) ? 2 : 4, calm: once.has(x.t) });
      const r = await m; if (r.error) { bad++; console.log(`${x.t}: ${r.error}`); }
      if (++done % 50 === 0) console.log(`${done}/${todo.length}`);
    }
    w.removeAllListeners('exit'); w.kill();
  }));
  console.log(bad ? `Han fallado ${bad}; repite la orden.` : 'Listo.'); process.exitCode = bad ? 1 : 0;
}

// Catálogo de todo lo que se puede grabar con ElevenLabs. Lo usan el generador
// (scripts/audio.mjs) y el servidor. Sin grabaciones, el juego sintetiza sus sonidos.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAMES } from './games/index.js';
import TRIVIA from './content/trivia.js';
import ESTIMATE from './content/estimate.js';
import { SURVEY } from './content/teams.js';

export const AUDIO_DIR = path.resolve(process.env.AUDIO_DIR || fileURLToPath(new URL('../audio', import.meta.url)));

/** FNV-1a. La tele calcula lo mismo en sound.js para encontrar la voz de cada pregunta. */
export function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}

const SFX = {
  join: [0.8, 'Cheerful short pop with a rising two-note marimba, player joins a party game'],
  move: [0.5, 'Tiny soft wooden click, menu cursor move'],
  start: [1.6, 'Bright upbeat brass and marimba stinger, game show round begins'],
  count: [0.5, 'Single round countdown beep, warm wooden mallet hit, medium pitch'],
  go: [0.9, 'Bright start signal, higher pitched bell hit with a short whoosh, go!'],
  tick: [0.5, 'One single dry clock tick'],
  done: [0.5, 'Soft bubble pop confirmation'],
  good: [1, 'Happy correct answer chime, three rising glockenspiel notes'],
  bad: [1, 'Funny wrong answer, short descending muted trombone, two notes'],
  hit: [0.5, 'Rubbery cartoon bump, two bouncy balls colliding'],
  boom: [1.8, 'Big cartoon explosion with a comedic debris tail'],
  pop: [0.6, 'Balloon bursting, sharp and clean'],
  star: [0.6, 'Magical sparkle pickup, tiny bells'],
  board: [1, 'Scoreboard reveal, quick rising xylophone run'],
  win: [3, 'Triumphant short fanfare with brass, claps and confetti cannon, party game winner'],
  goal: [2, 'Small crowd cheering with a joyful brass hit'],
  flip: [0.5, 'Quick playing card flip'],
  whoosh: [0.6, 'Object thrown through the air, fast cartoon whoosh'],
  splat: [0.8, 'Juicy tomato splat hitting a wall, wet and funny'],
  smack: [0.5, 'Slipper slap, sharp comedic smack'],
  kiss: [0.6, 'Loud exaggerated cartoon kiss, mwah'],
  cluck: [1, 'Startled rubber chicken squawk'],
  evil: [1.2, 'Mischievous sneaky pizzicato strings, cartoon prank'],
  freeze: [1, 'Ice crackling and freezing instantly with a glassy shimmer'],
  drum: [1.6, 'Snare drum roll ending in a cymbal crash, award ceremony'],
};

const STYLE = 'Instrumental, no vocals, extremely catchy hook in the first two seconds, loopable, steady tempo, no fade in, no fade out, clean modern mix for a family party video game. ';
const MUSIC = {
  lobby: [60, '112 BPM funky pop in C major. Bouncy slap bass, marimba hook, finger snaps and claps, whistled answer phrase. Sunny, playful, everybody taps their feet.'],
  groove: [60, '118 BPM feel-good disco funk in C major. Tight drums, muted guitar, clavinet riff, short brass stabs. Leaves room for people talking.'],
  think: [60, '92 BPM light quiz-show groove in A minor. Pizzicato strings, woodblocks, soft bass, glockenspiel motif. Curious and discreet.'],
  action: [60, '144 BPM energetic chiptune meets big beat in A minor. Driving drums, arpeggiated synth riff, punchy bass. Frantic and fun.'],
  sneaky: [60, '104 BPM swinging cartoon spy music in A minor. Tiptoe upright bass, muted trumpet, brushes, vibraphone. Mischievous.'],
  final: [40, '128 BPM euphoric celebration in C major. Brass fanfare hook, four on the floor, claps, piano chords. We have a winner.'],
};

/** Frases sueltas del presentador; se elige una al azar de cada grupo. */
const SAY = {
  win: ['¡Y tenemos campeones!', '¡Se acabó! ¡Menuda partida!', '¡Un aplauso, que se lo han ganado!', 'Los demás... ya si eso, otro día.'],
  awards: ['¡Señoras y señores, la gala de premios!', 'Llega el momento más esperado: ¡los premios!'],
  teams: ['¡Sol contra Luna! Que cada uno busque a los suyos.', '¡Por equipos! Hoy aquí se rompen familias.'],
  board: ['Vamos con la clasificación.', 'A ver, a ver, cómo va esto.', 'Uy, uy, uy, qué igualado está.'],
  rush: ['¡Hora loca! ¡Todo vale doble!'],
};

/** Lista completa: { id, kind, key, text, secs?, group } */
export function catalog() {
  const out = [];
  const add = (kind, group, key, text, secs) => out.push({ id: `${kind}-${key}-${hash(text + (secs || ''))}`, kind, group, key, text, secs });
  for (const [k, [secs, text]] of Object.entries(SFX)) add('sfx', 'efectos', k, text, secs);
  for (const [k, [secs, text]] of Object.entries(MUSIC)) add('music', 'musica', k, STYLE + text, secs);
  for (const g of GAMES) add('voice', 'voces', `intro-${g.id}`, `¡${g.name.replace(/[¡!]/g, '')}! ${g.pitch}`);
  for (const [k, list] of Object.entries(SAY)) list.forEach((t, i) => add('voice', 'voces', `${k}-${i}`, t));
  const seen = new Set();
  for (const text of [...TRIVIA, ...ESTIMATE, ...SURVEY].map((q) => q[0])) {
    const k = `q-${hash(text)}`; if (seen.has(k)) continue; seen.add(k);
    add('voice', 'preguntas', k, text);
  }
  return out;
}

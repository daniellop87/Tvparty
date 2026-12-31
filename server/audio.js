// Catálogo de todo lo que se puede grabar con ElevenLabs. Lo usan el generador
// (scripts/audio.mjs) y el servidor. Sin grabaciones, el juego sintetiza sus sonidos.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './env.js';
import { GAMES } from './games/index.js';
import { FIXED } from './host.js';
import { fixed, plain } from './pieces.js';
import { LINES } from './content/host.js';
import { POWERS, REBOUND } from './games/boggle.js';
import { HEIST } from './games/social.js';
import TRIVIA from './content/trivia.js';
import ESTIMATE from './content/estimate.js';
import { SURVEY } from './content/teams.js';

export const AUDIO_DIR = path.resolve(process.env.AUDIO_DIR || fileURLToPath(new URL('../audio', import.meta.url)));

/** FNV-1a: nombra cada archivo por su contenido, así lo que cambia se vuelve a grabar. */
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
  splash: [1, 'Bucket of water thrown on someone, cartoon splash'],
  pop2: [0.5, 'Tiny soft bubble blip, cute and quick'],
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
  dong: [2.5, 'Deep old town clock tower bell, one single solemn strike'],
  ding: [1, 'Two quick higher church chimes, ding dong quarter strike'],
  evil: [1.2, 'Mischievous sneaky pizzicato strings, cartoon prank'],
  freeze: [1, 'Ice crackling and freezing instantly with a glassy shimmer'],
  drum: [1.6, 'Snare drum roll ending in a cymbal crash, award ceremony'],
};

const LINES_WITH_NAMES = Object.values(LINES).flat().filter((t) => /\{/.test(t));

const STYLE = 'Instrumental, no vocals, extremely catchy hook in the first two seconds, loopable, steady tempo, no fade in, no fade out, clean modern mix for a family party video game. ';
const MUSIC = {
  lobby: [60, '112 BPM funky pop in C major. Bouncy slap bass, marimba hook, finger snaps and claps, whistled answer phrase. Sunny, playful, everybody taps their feet.'],
  lobby2: [60, '104 BPM sunny whistled folk-pop in F major. Ukulele strums, whistle hook, brushed drums. Friends arriving at a party.'],
  lobby3: [60, '122 BPM sixties soul party in D major. Hammond organ riff, tambourine, walking bass, handclaps. Cheerful and cheeky.'],
  market: [60, '132 BPM Balkan fairground polka in D minor. Accordion lead, tuba bass, claps. Haggling, mischief, comic tension.'],
  ranking: [50, '116 BPM proud marching band in B flat major. Snare rolls, trumpets, sousaphone. The parade of the standings.'],
  gala: [50, '126 BPM swinging big band awards show in C major. Brass, walking bass, ride cymbal. Red carpet, tongue in cheek.'],
  final: [40, '128 BPM euphoric celebration in C major. Brass fanfare hook, four on the floor, claps, piano chords. We have a winner.'],
};

/** Los trozos fijos de las frases con nombre. */
export const bits = () => fixed([...LINES_WITH_NAMES, ...Object.values(POWERS).flatMap((p) => p.say), ...REBOUND, ...Object.values(HEIST).flat()]);

/** Lista completa: { id, kind, key, text, secs?, group }. Las voces se nombran según la voz elegida (voice.js). */
export function catalog() {
  const out = [];
  const add = (kind, group, key, text, secs) => out.push({ id: `${kind}-${key}-${hash(text + (secs || ''))}`, kind, group, key, text, secs });
  for (const [k, [secs, text]] of Object.entries(SFX)) add('sfx', 'efectos', k, text, secs);
  for (const [k, [secs, text]] of Object.entries(MUSIC)) add('music', 'musica', k, STYLE + text, secs);
  const seen = new Set(), voice = (group, key, raw) => { const text = plain(raw); if (!seen.has(text)) { seen.add(text); add('voice', group, key, text); } };
  for (const g of GAMES) voice('voces', `intro-${g.id}`, `¡${g.name.replace(/[¡!]/g, '')}! ${g.pitch}`);
  FIXED.forEach((t, i) => voice('voces', `frase-${i}`, t));
  bits().forEach((t, i) => voice('voces', `trozo-${i}`, t));
  for (const [t] of [...TRIVIA, ...ESTIMATE, ...SURVEY]) voice('preguntas', `q-${hash(t)}`, t);
  return out;
}

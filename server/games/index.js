import { trivia, estimate, math, count } from './quiz.js';
import { bluff, quip, likely, impostor } from './social.js';
import { draw, bomb } from './words.js';
import { reflex, stop, memory, odd, balloon } from './reflex.js';
import { race, tug, jump } from './sprint.js';
import { sumo, tag, soccer, stars } from './arena.js';
import { tron, paint } from './grid.js';

// El orden es el de la parrilla de la tele (6 × 4).
export const GAMES = [
  sumo, soccer, tag, tron, paint, stars,
  jump, race, tug, reflex, stop, balloon,
  memory, odd, count, math, trivia, estimate,
  draw, bomb, bluff, quip, likely, impostor,
];
export const byId = Object.fromEntries(GAMES.map((g) => [g.id, g]));

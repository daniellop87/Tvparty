import { trivia, estimate, math, count } from './quiz.js';
import { bluff, quip, likely, impostor } from './social.js';
import { draw, bomb } from './words.js';
import { reflex, stop, memory, odd, balloon } from './reflex.js';
import { race, tug, jump } from './sprint.js';
import { sumo, tag, soccer, stars } from './arena.js';
import { tron, paint } from './grid.js';
import { crossword, search, hidden, panel, letters, taboo, mime, duel } from './wordplay.js';

// El orden es el de la parrilla de la tele (8 × 4), por categorías.
export const GAMES = [
  crossword, search, hidden, panel, letters, bomb, trivia, duel,
  estimate, math, taboo, mime, draw, bluff, impostor, quip,
  likely, sumo, soccer, tag, tron, paint, stars, jump,
  race, tug, reflex, stop, balloon, memory, odd, count,
];
export const byId = Object.fromEntries(GAMES.map((g) => [g.id, g]));

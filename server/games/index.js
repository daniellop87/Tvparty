import { trivia, estimate, math, count } from './quiz.js';
import { bluff, quip, likely, impostor, thieves } from './social.js';
import { draw, bomb } from './words.js';
import { reflex, stop, memory, odd, balloon } from './reflex.js';
import { race, tug, jump } from './sprint.js';
import { sumo, tag, soccer, stars } from './arena.js';
import { tron, paint, splat } from './grid.js';
import { crossword, search, hidden, panel, letters, taboo, mime, duel } from './wordplay.js';

import { boggle } from './boggle.js';
import { codes, survey, wave, sketch, boats } from './teams.js';

// El orden es el de la parrilla de la tele (10 × 4), por categorías.
export const GAMES = [
  boggle, crossword, search, hidden, panel, letters, bomb, trivia, estimate, math,
  codes, survey, wave, sketch, splat, boats, taboo, mime, duel, soccer,
  tug, thieves, bluff, impostor, quip, likely, draw, sumo, tag, tron,
  paint, stars, jump, race, reflex, stop, balloon, memory, odd, count,
];
export const byId = Object.fromEntries(GAMES.map((g) => [g.id, g]));

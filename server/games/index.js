import { trivia, estimate, math, count } from './quiz.js';
import { bluff, quip, likely, impostor, thieves } from './social.js';
import { draw, bomb } from './words.js';
import { reflex, stop, memory, odd, balloon } from './reflex.js';
import { race, tug, jump } from './sprint.js';
import { sumo, tag, soccer, stars, floor } from './arena.js';
import { tron, paint, splat } from './grid.js';
import { crossword, search, hidden, panel, letters, taboo, mime, duel } from './wordplay.js';

import { boggle } from './boggle.js';
import { tutti, order, zoom, penalty, whosaid, knowme, statues, tower, pairs } from './party.js';
import { song, opening, remix, hum, karaoke, hits, pulse } from './music.js';
import { codes, survey, wave, sketch, boats } from './teams.js';

// El orden es el de la parrilla de la tele (12 por fila), por categorías.
export const GAMES = [
  boggle, crossword, search, hidden, panel, letters, bomb, tutti, trivia, estimate, math,
  order, zoom,  codes, survey, wave, sketch, splat, boats, taboo, mime, duel, soccer,
  tug, penalty, thieves, bluff, impostor, quip, likely, draw, whosaid, knowme, sumo, tag, tron,
  paint, stars, jump, race, floor, statues, reflex, stop, balloon, memory, odd, count, tower, pairs,
  song, opening, remix, hum, karaoke, hits, pulse,
];
export const byId = Object.fromEntries(GAMES.map((g) => [g.id, g]));

import { trivia, estimate, math, count } from './quiz.js';
import { bluff, impostor, thieves } from './social.js';
import { draw, bomb } from './words.js';
import { reflex, stop, memory, odd, balloon } from './reflex.js';
import { race, tug, jump } from './sprint.js';
import { sumo, tag, soccer, stars, floor } from './arena.js';
import { tron, paint, splat } from './grid.js';
import { crossword, search, hidden, panel, letters, taboo, mime, duel } from './wordplay.js';

import { boggle } from './boggle.js';
import { tutti, order, zoom, penalty, whosaid, knowme, statues, tower, pairs } from './party.js';
import { song, opening, remix, hum, karaoke, hits, pulse } from './music.js';
import { quip, cards, comic, clash, saga, tone, likely } from './laughs.js';
import { seven, poker, minds, ship, flappy, holes, bridge, higher, ducks, tiles } from './hot.js';
import { halves, meyou, meld, blind, sync, legs, talk, dares, stakes } from './couples.js';
import { mirror, champions, dare } from './sides.js';
import { nitro, waiter, western, freeze, bottle, safe, duet, tremor, wire, angle } from './motion.js';
import { micro, bowl, katana, tennis, fishing, marbles } from './swing.js';
import { codes, survey, wave, sketch, boats } from './teams.js';

// El orden es el de la parrilla de la tele (17 por fila), por categorías.
export const GAMES = [
  quip, cards, comic, clash, saga, tone, likely, whosaid, bluff, impostor, thieves, knowme, minds, draw,
  seven, poker, ducks,
  boggle, crossword, search, hidden, panel, letters, bomb, tutti, trivia, estimate, math, higher, order, zoom,
  codes, survey, wave, mirror, champions, dare, sketch, splat, boats, taboo, mime, duel, ship, soccer, tug, penalty, sumo,
  tag, tron, paint, stars, jump, race, floor, statues, holes, bridge, flappy, tiles, reflex, stop, balloon, memory, odd,
  count, tower, pairs, song, opening, remix, hum, karaoke, hits, pulse,
  halves, meyou, meld, blind, sync, legs, talk, dares, stakes,
  nitro, waiter, western, freeze, bottle, safe, duet, tremor, wire, angle,
  micro, bowl, katana, tennis, fishing, marbles,
];
/** Lo último en llegar: el mando lo enseña aparte. */
export const NEW = new Set(['halves', 'meyou', 'meld', 'blind', 'sync', 'legs', 'mirror', 'champions', 'dare', 'talk', 'dares', 'stakes', 'nitro', 'waiter', 'western', 'freeze', 'bottle', 'safe', 'duet', 'tremor', 'wire', 'angle', 'micro', 'bowl', 'katana', 'tennis', 'fishing', 'marbles']);
/** Para romper el hielo: se entienden en diez segundos y juega todo el mundo a la vez. */
export const EASY = new Set(['quip', 'trivia', 'reflex', 'seven', 'stars', 'likely', 'flappy', 'bridge', 'ducks', 'draw', 'balloon', 'sumo', 'halves', 'meyou', 'mirror', 'bottle', 'micro']);
export const byId = Object.fromEntries(GAMES.map((g) => [g.id, g]));

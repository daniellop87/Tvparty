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
import { wheel, omelet, golf } from './wheels.js';
import { moles, snap, stroop, upto, slice, circle, crane, lander } from './skill.js';
import { bingo, chairs, djs, timeline, blackout, lipsync, throne } from './disco.js';
import { santa, grapes, roscon, battle, masks, eggs, cheat, doors, chestnut, cupid, dictate, topfour } from './season.js';
import { balls } from './bingo.js';
import { codes, survey, wave, sketch, boats } from './teams.js';

// El orden es el de la parrilla de la tele (19 por fila), por categorías; al final, los de temporada.
export const GAMES = [
  quip, cards, comic, clash, saga, tone, likely, whosaid, bluff, impostor, thieves, knowme, minds, draw,
  balls, seven, poker, ducks,
  boggle, crossword, search, hidden, panel, letters, bomb, tutti, trivia, estimate, math, higher, order, zoom,
  codes, survey, wave, mirror, champions, dare, sketch, splat, boats, taboo, mime, duel, ship, soccer, tug, penalty, sumo,
  tag, tron, paint, stars, jump, race, floor, statues, holes, bridge, flappy, tiles, reflex, stop, balloon, memory, odd,
  count, tower, pairs, moles, snap, stroop, upto, slice, circle, crane, lander, song, opening, remix, hum, karaoke, hits, pulse,
  bingo, chairs, djs, timeline, blackout, lipsync, throne,
  halves, meyou, meld, blind, sync, legs, talk, dares, stakes, dictate, topfour,
  nitro, waiter, western, freeze, bottle, safe, duet, tremor, wire, angle,
  micro, bowl, katana, tennis, fishing, marbles, wheel, omelet, golf,
  santa, grapes, roscon, battle, masks, eggs, cheat, doors, chestnut, cupid,
];
/** Lo último en llegar: el mando lo enseña aparte. */
export const NEW = new Set(['balls', 'santa', 'grapes', 'roscon', 'battle', 'masks', 'eggs', 'cheat', 'doors', 'chestnut', 'cupid', 'dictate', 'topfour', 'bingo', 'chairs', 'djs']);
/** Para romper el hielo: se entienden en diez segundos y juega todo el mundo a la vez. */
export const EASY = new Set(['quip', 'trivia', 'reflex', 'seven', 'stars', 'likely', 'flappy', 'bridge', 'ducks', 'draw', 'balloon', 'sumo', 'halves', 'meyou', 'mirror', 'bottle', 'micro', 'moles', 'slice', 'circle', 'bingo', 'chairs', 'balls']);
export const byId = Object.fromEntries(GAMES.map((g) => [g.id, g]));
/** Los juegos propios de cada época: { navidad: ['santa', …] }. */
export const SEASONAL = GAMES.reduce((m, g) => { for (const s of g.season || []) (m[s] ||= []).push(g.id); return m; }, {});

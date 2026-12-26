// Lo que el presentador lee en voz alta tal cual, sin nombres de nadie: se puede dejar grabado.
import TRIVIA from './trivia.js';
import ESTIMATE from './estimate.js';
import BLUFF from './bluff.js';
import { SURVEY } from './teams.js';
import { LIKELY, QUIP } from './prompts.js';

/** En los huecos se oye un pitido. */
export const aloud = (t) => t.replace(/_{3}/g, 'bip');
export const QUESTIONS = new Set([...[...TRIVIA, ...ESTIMATE, ...BLUFF, ...SURVEY].map((q) => q[0]), ...QUIP, ...LIKELY].map(aloud));

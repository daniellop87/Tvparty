// Lo que el presentador lee en voz alta tal cual, sin nombres de nadie: se puede dejar grabado.
import TRIVIA from './trivia.js';
import ESTIMATE from './estimate.js';
import BLUFF from './bluff.js';
import { SURVEY } from './teams.js';
import { LIKELY, QUIP } from './prompts.js';
import { SECRETS } from './party.js';
import { TALK, TRUTHS, TASKS, KISSES } from './couples.js';
import { MINDS } from './hot.js';
import { CLASH, BLANKS, COMICS } from './laughs.js';
import { EXTRA } from './season.js';
const extra = (k) => Object.values(EXTRA).flatMap((x) => x[k] || []);

export const likely = (x) => `¿Quién tiene más pinta de ${x}?`;
/** Una viñeta: el sitio, una pausa y lo que dice quien habla primero. */
export const scene = ([where, line]) => `${where}. | ${line}`;
/** En los huecos se oye un pitido. */
export const aloud = (t) => t.replace(/_{3}/g, 'bip');
export const QUESTIONS = new Set([...[...TRIVIA, ...extra('trivia'), ...ESTIMATE, ...BLUFF, ...SURVEY].map((q) => q[0]), ...QUIP, ...extra('quip'), ...[...LIKELY, ...extra('likely')].map(likely), ...SECRETS, ...MINDS, ...extra('minds'), ...CLASH, ...BLANKS, ...COMICS.map(scene), ...TALK, ...extra('talk'), ...TRUTHS, ...TASKS, ...KISSES].map(aloud));
/** La solución, en voz alta. */
export const solution = (x) => { const t = String(x).replace(/[.]$/, ''); return `${t[0].toLocaleUpperCase('es')}${t.slice(1)}.`; };
export const SOLUTIONS = new Set([...TRIVIA, ...extra('trivia'), ...BLUFF].map((q) => solution(q[1])));

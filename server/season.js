// El calendario: qué época es y qué le toca. Todo va por la fecha de España, y siempre hay alguna.
const DAY = 864e5;
/** Domingo de Pascua (algoritmo de Butcher), en días desde 1970: de ahí cuelgan Carnaval y Semana Santa. */
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return Date.UTC(y, Math.floor(n / 31) - 1, n % 31 + 1) / DAY;
}
/** `days` son [mes, día] de inicio y fin; `moon`, días respecto al Domingo de Pascua. Manda la primera que encaje. `like`: juegos de siempre que pegan con ella. */
export const SEASONS = {
  amor: { name: 'San Valentín', say: 'Se juega de dos en dos', art: 'cupid', color: '#FF5D7A', days: [2, 8, 2, 14], like: ['halves', 'meyou', 'talk', 'dares', 'sync', 'meld', 'legs', 'blind', 'stakes', 'topfour'] },
  carnaval: { name: 'Carnaval', say: 'Aquí nadie es quien dice', art: 'masks', color: '#A583FF', moon: [-52, -46], like: ['lipsync', 'impostor', 'bluff', 'mime', 'tone', 'freeze', 'chairs', 'quip'] },
  pascua: { name: 'Semana Santa', say: 'Hay huevos escondidos', art: 'eggs', color: '#8FD14F', moon: [-9, 1], like: ['hidden', 'search', 'pairs', 'odd', 'panel', 'bingo', 'survey', 'moles'] },
  navidad: { name: 'Navidad', say: 'Turrón, familia y piques', art: 'tree', color: '#2FA866', days: [12, 1, 12, 28], like: ['balls', 'bingo', 'survey', 'karaoke', 'hum', 'taboo', 'draw', 'knowme', 'cards'] },
  nochevieja: { name: 'Nochevieja', say: 'Doce uvas y un año nuevo', art: 'grapes', color: '#FFC91F', days: [12, 29, 1, 1], like: ['balls', 'bingo', 'blackout', 'lipsync', 'chairs', 'bottle', 'likely', 'timeline', 'whosaid'] },
  reyes: { name: 'Reyes', say: 'Cuidado con el haba', art: 'roscon', color: '#E0A458', days: [1, 2, 1, 6], like: ['crane', 'thieves', 'zoom', 'champions', 'seven', 'pairs', 'balloon', 'estimate'] },
  invierno: { name: 'Invierno', say: 'Manta, sofá y bolas de nieve', art: 'flake', color: '#5DB7F2', days: [1, 7, 2, 29], like: ['boggle', 'crossword', 'tower', 'talk', 'poker', 'trivia', 'saga', 'omelet'] },
  primavera: { name: 'Primavera', say: 'Todo florece, también los piques', art: 'daisy', color: '#FF83C0', days: [3, 1, 6, 14], like: ['golf', 'moles', 'mirror', 'tennis', 'katana', 'flappy', 'stars', 'bridge'] },
  verano: { name: 'Verano', say: 'Calor, siesta y globos de agua', art: 'shades', color: '#FF9330', days: [6, 15, 9, 10], like: ['fishing', 'bottle', 'ducks', 'boats', 'waiter', 'soccer', 'marbles', 'splat'] },
  cole: { name: 'Vuelta al cole', say: 'Boli, libreta y chuletas', art: 'cheat', color: '#4C9BFF', days: [9, 11, 9, 30], like: ['tutti', 'math', 'trivia', 'order', 'stroop', 'letters', 'snap', 'sketch'] },
  halloween: { name: 'Halloween', say: 'Truco, trato o susto', art: 'pumpkin', color: '#FF7A2E', days: [10, 24, 11, 1], like: ['impostor', 'bluff', 'nitro', 'saga', 'thieves', 'floor', 'holes', 'safe'] },
  otono: { name: 'Otoño', say: 'Castañas y tardes de sofá', art: 'chestnut', color: '#C9793A', days: [10, 1, 11, 30], like: ['crossword', 'order', 'comic', 'codes', 'estimate', 'wave', 'hidden', 'circle'] },
};
export const IDS = Object.keys(SEASONS);
export const today = (now = Date.now()) => new Date(now).toLocaleDateString('sv', { timeZone: 'Europe/Madrid' });
/** La época de una fecha «2026-12-29». */
export function seasonOf(date = today()) {
  const [y, m, d] = date.split('-').map(Number), at = m * 100 + d, moon = Date.UTC(y, m - 1, d) / DAY - easter(y);
  return IDS.find((id) => { const { days: s, moon: k } = SEASONS[id]; if (k) return moon >= k[0] && moon <= k[1]; const a = s[0] * 100 + s[1], b = s[2] * 100 + s[3]; return a <= b ? at >= a && at <= b : at >= a || at <= b; });
}
/** Mezcla lo de la época con lo de siempre: como mucho, una de cada tres. */
export const share = (n) => Math.min(4, Math.ceil(n / 3));
/** Si un juego se puede jugar en esa fecha: los de temporada, solo mientras dura la suya. */
export const open = (g, date) => !g.season || g.season.includes(seasonOf(date));
/** El año que viene por delante: cada época con su próximo tramo de días, empezando por la de ahora. */
export function year(date = today()) {
  const t0 = Date.parse(date), iso = (n) => new Date(t0 + n * DAY).toISOString().slice(0, 10), l = [];
  for (let n = 0, last = null; n < 400; n++) { const d = iso(n), id = seasonOf(d); if (id === last?.id) last.to = d; else { last = { id, from: d, to: d }; if (!l.some((x) => x.id === id)) l.push(last); } }
  return l;
}
/** Cuándo vuelve un juego de temporada. */
export const back = (g, date) => year(date).find((x) => g.season.includes(x.id))?.from;
export const day = (d, month = 'long') => new Date(`${d}T12:00:00Z`).toLocaleDateString('es', { day: 'numeric', month, timeZone: 'Europe/Madrid' });

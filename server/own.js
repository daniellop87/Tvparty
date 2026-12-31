// Lo que quien lleva el negocio cambia desde Administración sin tocar código: los textos de la web,
// las preguntas propias y qué juegos hay. Se guarda con el resto de ajustes.
import { Oops } from './shop.js';

/** Textos de la web: nombre, lo que viene de serie y lo más que cabe. «{juegos}» es cuántos hay. */
export const TEXTS = {
  note: ['Aviso arriba de todas las páginas', '', 140, 'Vacío, no sale. Sirve para una oferta o una avería.'], noteUrl: ['Adónde lleva el aviso', '', 200, 'Opcional: /planes o una dirección con https.'],
  h1: ['Portada: titular', 'Tu salón se va a liar.', 90], lead: ['Portada: debajo del titular', '{juegos} juegos en la tele, y el mando es tu móvil. Escaneáis un código y a picarse: de 1 a 10 personas, sin consola y sin instalar nada.', 300, '«{juegos}» se cambia solo por los que haya.'], cta: ['Portada: botón', 'Jugar gratis en esta pantalla', 40],
  endT: ['Portada: cierre', '¿Quién friega hoy?', 90], endL: ['Portada: debajo del cierre', 'Decididlo jugando.', 200],
  plansT: ['Planes: titular', 'Paga uno. Juega todo el salón.', 90], plansL: ['Planes: debajo del titular', 'Un pago y ya está. Aquí nada se renueva a escondidas.', 250],
  barsT: ['Locales: titular', 'Tu pantalla, sus móviles y una razón para venir el martes', 110], barsL: ['Locales: debajo del titular', 'Para bares, hoteles, campings, cumpleaños y fiestas de empresa. Cada mesa es un equipo, y en una hora hay ganador.', 300],
  seoT: ['Google: título de la portada', 'Sofarra: juegos para la tele con el móvil como mando', 70], seoD: ['Google: descripción de la portada', '{juegos} minijuegos en español para jugar en familia o con amigos. La tele es el tablero y cada móvil, un mando. De 1 a 10 personas, sin instalar nada.', 200],
  insta: ['Instagram', '', 200, 'La dirección completa de tu perfil. Sale al pie de la web.'], tiktok: ['TikTok', '', 200],
};
const line = (s, n) => String(s ?? '').replace(/[\p{C}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n), URLS = { noteUrl: /^(\/[^/\\\s]\S*|\/|https:\/\/[\w.-]+\.\w+\S*)$/, insta: /^https:\/\/[\w.-]+\.\w+\S*$/, tiktok: /^https:\/\/[\w.-]+\.\w+\S*$/ };
/** Solo se guarda lo que sea distinto de lo de serie: así, lo demás mejora con las actualizaciones. */
export function texts(m) {
  const out = {}; for (const [k, [name, std, max]] of Object.entries(TEXTS)) { const v = line(m?.[k], max); if (v && URLS[k] && !URLS[k].test(v)) throw new Oops(`${name}: escribe la dirección completa, con https.`); if (v && v !== std) out[k] = v; }
  if (Array.isArray(m?.faq)) { out.faq = m.faq.slice(0, 40).map((x) => [line(x?.[0], 200), line(x?.[1], 1200)]).filter((x) => x[0] || x[1]); if (out.faq.some((x) => !x[0] || !x[1])) throw new Oops('A cada pregunta le hace falta su respuesta.'); if (!out.faq.length) delete out.faq; }
  return out;
}

/** Barajas que admiten contenido propio. Cada línea, una carta; al final, «peques» si también vale para ellos. */
export const DECKS = {
  trivia: ['Preguntas de trivial', '¿De qué color es el caballo blanco de Santiago? | Blanco | Negro | Marrón | Gris | peques', 'Pregunta | la buena | una mala | otra | otra. Salen en «Trivial relámpago» y en el de equipos.'],
  likely: ['¿A quién le pega?', 'dormirse en una boda', 'Situaciones que completan «¿Quién va a…?».'],
  quip: ['Frase loca', 'Lo peor que puedes encontrar en el bolso de la abuela', 'Frases para rematar con la mayor tontería.'],
  draw: ['Palabras para dibujar', 'croqueta | peques', 'Salen en los juegos de dibujo.'],
};
export function cards(key, text) {
  const seen = new Set(), out = [];
  for (const [i, raw] of String(text ?? '').split('\n').entries()) {
    const l = raw.split('|').map((x) => line(x, 160)); if (!l.join('')) continue;
    const kid = l.length > 1 && /^(peques|1)$/i.test(l.at(-1)) ? (l.pop(), 1) : 0, bad = (t) => { throw new Oops(`${DECKS[key][0]}, línea ${i + 1}: ${t}`); };
    if (key === 'trivia') { if (l.length !== 5 || l.some((x) => !x)) bad('hacen falta la pregunta, la buena y tres malas, separadas por «|».'); if (new Set(l.slice(1).map((x) => x.toLowerCase())).size < 4) bad('hay dos respuestas iguales.'); }
    else if (l.length !== 1) bad('sobra un «|».');
    if (seen.has(l[0].toLowerCase())) continue; seen.add(l[0].toLowerCase()); out.push([...l, kid]);
  }
  if (out.length > 2000) throw new Oops('Como mucho, 2.000 por lista.'); return out;
}
export const lines = (list = []) => list.map((x) => x.slice(0, -1).join(' | ') + (x.at(-1) ? ' | peques' : '')).join('\n');

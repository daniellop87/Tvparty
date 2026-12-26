// La voz calcula lo que dura una frase por sus letras: «1969» en cifras le sale atropellado.
const ONES = ' uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(' ');
const TENS = '   treinta cuarenta cincuenta sesenta setenta ochenta noventa'.split(' '), CENTS = ' ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos'.split(' ');
const short = (t) => t.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');

export function words(n) {
  if (n === 0) return 'cero'; if (n === 100) return 'cien';
  if (n >= 1000) { const k = Math.floor(n / 1000), r = n % 1000; return `${k > 1 ? `${short(words(k))} ` : ''}mil${r ? ` ${words(r)}` : ''}`; }
  if (n >= 100) return `${CENTS[Math.floor(n / 100)]}${n % 100 ? ` ${words(n % 100)}` : ''}`;
  return n < 30 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` y ${ONES[n % 10]}` : ''}`;
}
/** Cifras, signos y siglas, como se dicen. Lo que no está claro (decimales, ordinales, horas) se deja como venía. */
export const spell = (text) => text.replace(/\bwww\b/gi, 'uve doble, uve doble, uve doble').replace(/(^|[^\p{L}])W(?!\p{L})/gu, '$1Uve doble').replace(/\s*°C/g, ' grados').replace(/(\d)\s*×\s*(?=\d)/g, '$1 por ').replace(/(\d)\s*%/g, '$1 por ciento')
  .replace(/(?<![\d.,:/\p{L}])(\d{1,3}(?:\.\d{3})+|\d{1,6})(?![\d\p{L}ºª°]|[.,:/]\d)/gu, (all, d, at, whole) => {
    const n = Number(d.replace(/\./g, '')); if (n > 999999) return all;
    const t = words(n), next = /^\s+(\p{L}+)/u.exec(whole.slice(at + all.length))?.[1], w = next && !/^(al?|y|o|u|de|del|en|por|más|menos|con|contra|es|son|para)$/i.test(next) ? short(t) : t;
    return /(^|[.!?¡¿|>]\s*)$/.test(whole.slice(0, at)) ? w[0].toUpperCase() + w.slice(1) : w;
  });

// Corta las frases del presentador en trozos fijos y nombres. Así cada trozo y cada nombre
// se graban una sola vez en la vida, y con alguien nuevo solo hay que grabar su nombre.

/** Lo que se lee: sin las marcas de pausa, risa o suspiro, que son para la voz. */
export const plain = (t) => t.replace(/<\w+>/g, '').replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();

/** Silencio, en segundos, según el signo que había en el corte. */
const pause = (s) => (/[.!?…]/.test(s) ? 0.24 : /[,;:]/.test(s) ? 0.11 : 0.03);

/** De [fijo, nombre, fijo, nombre…] a [{ text, name?, gap }]; `gap` es la pausa que va detrás. */
function join(bits) {
  const out = [];
  bits.forEach((bit, i) => {
    if (i % 2) { if (/[\p{L}\d]/u.test(bit)) out.push({ text: bit, name: true, gap: 0.03 }); return; }
    const [, before, text] = /^([\s!?.,;:…]*)(.*?)[\s¡¿]*$/su.exec(bit);
    if (out.length && before) out.at(-1).gap = pause(before);
    if (/[\p{L}\d]/u.test(text)) out.push({ text, gap: pause(text.at(-1)) });
  });
  return out;
}
/** Una plantilla: «{a} suma y sigue.» */
export const cut = (t, vars = {}) => join(plain(t.replace(/^!/, '')).split(/\{(\w)\}/).map((x, i) => (i % 2 ? String(vars[x] ?? 'Alex') : x)));
/** Un texto ya montado: se buscan en él los nombres de quienes juegan. Sin nombres, null: va entero. */
export function split(text, names) {
  const l = names.filter(Boolean).sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!l.length) return null;
  const who = `(?<![\\p{L}\\d])(?:${l.join('|')})(?![\\p{L}\\d])`;
  if (!new RegExp(who, 'u').test(text)) return null;
  return join(text.split(new RegExp(`(${who}|\\d+)`, 'u'))); // las cifras cambian cada vez: van aparte, como los nombres
}
/** Los trozos fijos de unas plantillas, para dejarlos grabados de antemano. */
export const fixed = (templates) => [...new Set(templates.flatMap((t) => cut(t).filter((p) => !p.name).map((p) => p.text)))];

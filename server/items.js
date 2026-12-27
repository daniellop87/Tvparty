// El botín: jugarretas que se ganan puntuando mucho o yendo por detrás, y que se gastan contra los demás.
import { randomInt } from 'node:crypto';

const sample = (l) => l[randomInt(l.length)];
export const BAG = 3; // las que caben
/** `to`: hay que elegir víctima. `up` y `down`: lo que pesa en el reparto para quien va delante y para quien va detrás. */
export const ITEMS = {
  steal: { name: 'Mano larga', what: 'Le robas parte de sus puntos a quien tú digas.', to: true, up: 1, down: 3 },
  robin: { name: 'Robin Hood', what: 'Quita puntos a quien va ganando y los reparte entre el resto.', up: 0, down: 3 },
  double: { name: 'Doble', what: 'Lo próximo que ganes vale el doble.', up: 2, down: 3 },
  shield: { name: 'Escudo', what: 'Para el próximo ataque y se lo devuelve a quien lo lanza.', up: 3, down: 1 },
  ice: { name: 'Congelador', what: 'En cuanto le toque jugar, tendrá que romper el hielo a golpes.', to: true, up: 2, down: 2 },
  ink: { name: 'Calamar', what: 'Le llena el móvil de tinta en cuanto le toque jugar.', to: true, up: 2, down: 2 },
  storm: { name: 'Tomatina', what: 'Llueven tomates sobre todo el mundo menos sobre ti. Cada cual pierde 50.', up: 2, down: 1 },
};
const TEXT = {
  steal: ['{a} le birla {n} puntos a {b}', '{b} tenía {n} puntos más hace un segundo. Pregunta a {a}', '{a} mete la mano en el bolsillo de {b}: {n} puntos'],
  poor: ['{a} intenta robar a {b}, pero ahí no hay ni pelusas'],
  robin: ['{a} quita {n} puntos a {b} y los reparte. Qué detalle'],
  double: ['{a} va a por el doble'], shield: ['{a} se pone a cubierto'],
  ice: ['{a} mete a {b} en el congelador'], ink: ['{a} suelta un calamar en el móvil de {b}'],
  storm: ['¡Tomatina! Cortesía de {a}'], blocked: ['{b} tenía escudo. A {a} le sale el tiro por la culata'],
};
export const say = (k, v) => sample(TEXT[k]).replace(/\{(\w)\}/g, (_, x) => v[x]);

/** Mete una jugarreta en la bolsa; no repite si puede evitarlo. Devuelve cuál, o null si está llena. */
export function give(p, behind) {
  p.bag ||= []; if (p.bag.length >= BAG) return null;
  const w = behind ? 'down' : 'up', ks = Object.keys(ITEMS).filter((k) => ITEMS[k][w] && !p.bag.includes(k));
  let x = randomInt(ks.reduce((n, k) => n + ITEMS[k][w], 0)); const k = ks.find((q) => (x -= ITEMS[q][w]) < 0);
  p.bag.push(k); return k;
}

/** Reparto tras un marcador: algo para quien va detrás (más cuanto más lejos) y para quien ha hecho la ronda de su vida. */
export function share(rank, gains) {
  const out = [], top = rank[0]?.score || 0, last = rank.at(-1); if (rank.length < 2 || !top) return out;
  const add = (p, why) => { const k = give(p, why !== 'star'); if (k) out.push({ id: p.id, k, why }); };
  if (last.score < top) { add(last.p, 'last'); if (last.score < top * 0.45) add(last.p, 'last'); }
  if (rank.length > 5 && rank.at(-2).score < top * 0.6) add(rank.at(-2).p, 'behind');
  const best = rank.map((r) => [r.p, gains.get(r.p.id) || 0]).sort((a, b) => b[1] - a[1]);
  if (best[0][1] >= 500 && best[0][0] !== last.p && best[0][1] > (best[1]?.[1] || 0)) add(best[0][0], 'star');
  return out;
}

/** Gasta una jugarreta. Devuelve { error } o lo que ha pasado, para contarlo en la tele. */
export function use(stage, p, k, to) {
  const it = ITEMS[k], now = Date.now(), pts = (q) => stage.scores.get(q.id) || 0, move = (q, n) => stage.scores.set(q.id, Math.max(0, pts(q) + n)), tens = (x) => Math.round(x / 10) * 10;
  if (!it || !p.bag?.includes(k)) return { error: 'Esa ya no la tienes.' };
  if (stage.closed) return { error: 'Tarde. Guárdala para el próximo juego.' };
  if (now - (p.used || 0) < 1200) return { error: 'De una en una.' };
  const all = stage.active; let b = it.to ? all.find((q) => q.id === to && q !== p) : null; if (it.to && !b) return { error: 'Elige a quién.' };
  if ((k === 'ice' || k === 'ink') && b.hex) return { error: `${b.name} ya tiene una esperando.` };
  if (k === 'steal' && !pts(b)) return { error: `${b.name} no tiene nada que robar.` };
  if (k === 'storm' && !all.some((q) => q !== p && pts(q))) return { error: 'Aún no hay puntos que mojar.' };
  if (it.to && now < (b.calm || 0)) return { error: `Dale un respiro a ${b.name}.` };
  if (k === 'robin') { b = stage.ranking()[0]?.p; if (!b || b === p) return { error: 'Vas en cabeza: no te vas a robar a ti.' }; if (pts(b) < 100) return { error: 'Aún no hay nada que repartir.' }; }
  if ((k === 'shield' || k === 'double') && p.fx?.[k]) return { error: 'Ya la tienes en marcha.' };
  p.bag.splice(p.bag.indexOf(k), 1); p.used = now; p.fx ||= {};
  const out = { k, from: p.id, to: b?.id, n: 0, hits: [] }, names = { a: p.name, b: b?.name };
  let who = p, victim = b;
  if (b && it.to) b.calm = now + 9000 / stage.room.speed;
  if (b?.fx?.shield) { b.fx.shield = false; out.blocked = true; [who, victim] = [b, p]; }
  if (k === 'steal') { const n = Math.min(400, pts(victim), Math.max(50, tens(pts(victim) * 0.15))); out.n = n; move(victim, -n); move(who, n); const s = stage.stats.get(who.id); s.stolen = (s.stolen || 0) + n; }
  else if (k === 'robin') { let n = Math.min(400, tens(pts(b) * 0.15)); if (out.blocked) { n = Math.min(n, pts(p)); move(p, -n); move(b, n); } out.n = n; if (!out.blocked) { const rest = all.filter((q) => q !== b), each = Math.floor(n / rest.length); move(b, -n); out.each = each; for (const q of rest) move(q, each); out.hits = rest.map((q) => q.id); } }
  else if (k === 'ice' || k === 'ink') { victim.hex = { k, from: who.name, by: p.id }; } else if (k === 'storm') { for (const q of all) if (q !== p) { if (q.fx?.shield) { q.fx.shield = false; out.saved = (out.saved || []).concat(q.id); } else { move(q, -50); out.hits.push(q.id); } } } else p.fx[k] = true;
  out.text = say(out.blocked ? 'blocked' : k === 'steal' && !out.n ? 'poor' : k, { ...names, n: out.n });
  return out;
}

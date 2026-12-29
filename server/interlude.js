// Rondas sorpresa entre partida y partida: aquí no se juega por los puntos de un juego, sino por las estrellas de toda la noche.
import { int, rnd, sample, shuffle } from './stage.js';
import { teamsOf, crewWins } from './games/crew.js';

const plural = (n) => `${Math.abs(n)} ${Math.abs(n) === 1 ? 'estrella' : 'estrellas'}`;
const card = (p) => ({ id: p.id, label: p.name, avatar: p.avatar, wear: p.wear || undefined, skin: p.skin || undefined, color: p.color });
const top = (l) => { const n = new Map(); for (const x of l) n.set(x, (n.get(x) || 0) + 1); const hi = Math.max(0, ...n.values()); return sample([...n].filter((e) => e[1] === hi).map((e) => e[0])); };

/** Lo que comparte cualquier ronda: la vista de la tele, quién juega y el reparto final. */
class Bonus {
  constructor(g, ev, ps, team) { Object.assign(this, { g, ev, ps, team, moves: new Map(), links: [], why: new Map() }); }
  view(state, more) { return { type: 'between', id: this.ev.id, art: this.ev.art, title: this.ev.title, sub: this.ev.sub, state, rows: this.ps.map((p) => ({ id: p.id, stars: p.stars })), teams: this.team ? Object.fromEntries(this.team) : undefined, ...more }; }
  tag(p) { return this.team ? { team: this.team.get(p.id) } : {}; }
  /** Pregunta a quien toque; quien no contesta se queda fuera, o con lo que diga `lazy`. */
  async pick(options, { who = this.ps, title = this.ev.ask, ms = 14000, lazy } = {}) {
    const of = (p) => (typeof options === 'function' ? options(p) : options);
    const got = await this.g.ask({ ms, who, tv: this.view('ask', { star: who.length === 1 ? who[0].id : undefined }), pad: (p) => ({ type: 'choice', title, options: of(p), ...this.tag(p) }), others: { type: 'wait', title: this.ev.title, sub: who.length === 1 ? `Decide ${who[0].name}. Es buen momento para hacerle la pelota` : 'Mira la tele' }, check: (p, v) => (of(p).some((o) => o.id === v) ? { v } : null) });
    return new Map(who.filter((p) => !p.gone).map((p) => [p, got.has(p.id) ? got.get(p.id).v : lazy?.(p)]).filter((e) => e[1] !== undefined));
  }
  who(id) { return this.ps.find((p) => p.id === id); }
  /** Apunta estrellas; nadie baja de cero, y se devuelve lo que se ha movido de verdad. */
  add(p, n, why) { const was = this.moves.get(p) || 0, next = Math.max(-p.stars, was + n); this.moves.set(p, next); if (why) this.why.set(p, why); return next - was; }
  /** Pasa estrellas de una persona a otra: solo las que tenga. */
  pass(a, b, n, whyA, whyB) { const k = -this.add(a, -n); this.why.set(a, k ? whyA : 'Han metido la mano y no había nada'); this.add(b, k, k ? whyB : `${a.name} no tenía ni una`); this.links.push([a.id, b.id, k]); return k; }
  async close(text, more = {}, line) {
    const g = this.g, room = g.room, l = this.ps.filter((p) => !p.gone).map((p) => [p, this.moves.get(p) || 0]), end = this.view('end', { ...more, text, moves: Object.fromEntries(l.map(([p, n]) => [p.id, n])), links: this.links });
    for (const [p, n] of l) p.stars += n;
    g.tv(end, 0);
    for (const [p, n] of l) {
      const why = this.why.get(p); g.pad(p, { type: 'wait', title: n > 0 ? `+${plural(n)}` : n < 0 ? `Pierdes ${plural(n)}` : 'Te quedas como estabas', sub: why || `Llevas ${plural(p.stars)}`, ok: n > 0, bad: n < 0, ...this.tag(p) });
      if (n) p.conn?.send({ t: 'hit', k: 'star', role: n > 0 ? 'won' : 'lost', n, text: why || (n > 0 ? '¡A la saca!' : 'Adiós, estrellas') });
    }
    room.sync(); const best = [...l].sort((a, b) => b[1] - a[1])[0], worst = [...l].sort((a, b) => a[1] - b[1])[0];
    const [k, a, b] = line || (best[1] > 0 && (best[1] >= -worst[1]) ? ['bwin', best[0]] : worst[1] < 0 ? ['blose', worst[0]] : ['bmeh']); room.host.say(k, { a: a?.name, b: b?.name }, 2);
    await g.wait(6500);
  }
}

const others = (b) => (p) => b.ps.filter((q) => q !== p).map(card), ranked = (ps) => [...ps].sort((a, b) => b.stars - a.stars);
const SIDES = [{ id: 'cara', label: 'Cara', art: 'sun' }, { id: 'cruz', label: 'Cruz', art: 'moon' }];

export const EVENTS = [
  { id: 'gift', art: 'gift', title: 'Buzón de regalos', sub: 'Regala una estrella. Si os elegís entre vosotros, son dos', ask: '¿A quién le regalas una estrella?', kids: true, min: 3,
    async run(b) {
      const got = await b.pick(others(b)), pair = [];
      for (const [p, id] of got) { const q = b.who(id); if (!q) continue; b.links.push([p.id, id, 1]); b.add(q, 1, `Regalo de ${p.name}`); if (got.get(q) === p.id) { b.add(p, 1, `¡Regalo mutuo con ${q.name}!`); if (!pair.includes(p)) pair.push(p, q); } }
      await b.close(pair.length ? `${pair[0].name} y ${pair[1].name} se han elegido` : got.size ? 'Qué detalle' : 'Nadie regala nada. Qué familia', {}, pair.length && ['bmutual', pair[0], pair[1]]);
    } },
  { id: 'steal', art: 'steal', title: 'Manos largas', sub: 'Roba una estrella, o vigila: a quien pilles robándote le quitas una', ask: '¿A quién le robas una estrella?', min: 3,
    async run(b) {
      const got = await b.pick((p) => [...others(b)(p), { id: '_', label: 'Me quedo vigilando', art: 'eye' }]), caught = [];
      for (const [p, id] of shuffle([...got])) { const q = b.who(id); if (!q) continue; if (got.get(q) === '_') { b.pass(p, q, 1, `${q.name} estaba vigilando`, `Has pillado a ${p.name}`); caught.push(p); } else b.pass(q, p, 1, `Te ha robado ${p.name}`, `Se la quitas a ${q.name}`); }
      const eyes = [...got].filter((e) => e[1] === '_').map((e) => e[0].id); await b.close(caught.length ? `${caught[0].name} se topa con vigilancia` : eyes.length === got.size ? 'Todo el mundo vigilando y nadie robando' : 'Contad los bolsillos', { eyes }, caught.length && ['bcaught', caught[0]]);
    } },
  { id: 'bet', art: 'double', title: 'Cara o cruz', sub: 'Si aciertas ganas dos estrellas. Si fallas, las pierdes', ask: '¿Te la juegas?', min: 2,
    async run(b) {
      const got = await b.pick([...SIDES, { id: '_', label: 'Paso, que soy prudente', art: 'lock' }]), side = sample(['cara', 'cruz']);
      b.g.pads({ type: 'wait', title: 'La moneda está en el aire', sub: 'No respires' }); await b.g.show(b.view('spin', { side, bets: Object.fromEntries([...got].map(([p, v]) => [p.id, v])) }), 3600);
      for (const [p, v] of got) if (v !== '_') b.add(p, v === side ? 2 : -2, `Ha salido ${side}`); await b.close(`¡${side === 'cara' ? 'Cara' : 'Cruz'}!`, { side });
    } },
  { id: 'chest', art: 'lock', title: 'Cuatro cofres', sub: 'Uno guarda tres estrellas, pero solo si lo abre una persona. Otro muerde', ask: 'Elige un cofre', kids: true, min: 2,
    async run(b) {
      const got = await b.pick(['A', 'B', 'C', 'D'].map((id, i) => ({ id, label: `Cofre ${id}`, mark: i }))), loot = shuffle([3, 1, 0, b.g.kids ? 0 : -2]), open = { A: loot[0], B: loot[1], C: loot[2], D: loot[3] };
      for (const [p, v] of got) { const crowd = [...got.values()].filter((x) => x === v).length > 1, n = open[v] === 3 && crowd ? 1 : open[v]; b.add(p, n, open[v] === 3 ? (crowd ? 'Era el bueno, pero hay que repartir' : '¡El tesoro entero!') : open[v] < 0 ? 'Este cofre mordía' : open[v] ? 'Algo es algo' : 'Vacío. Ni telarañas'); }
      const w = [...got].find(([p]) => b.moves.get(p) === 3); await b.close(w ? `${w[0].name} abre el tesoro` : `El tesoro estaba en el ${Object.keys(open).find((k) => open[k] === 3)}`, { open, picks: Object.fromEntries([...got].map(([p, v]) => [p.id, v])) });
    } },
  { id: 'wheel', art: 'spin', title: 'La ruleta', sub: 'Le toca a quien le toque. Lo bueno y lo malo', kids: true, min: 2,
    async run(b) {
      const p = sample(b.ps), rest = b.ps.filter((q) => q !== p), king = ranked(rest)[0]; b.g.pads({ type: 'wait', title: 'Gira la ruleta', sub: 'Cruza los dedos' });
      await b.g.show(b.view('spin', { pick: p.id }), 5400);
      const fates = [[3, () => { b.add(p, 3, 'Te ha tocado el gordo'); return `¡Tres estrellas para ${p.name}!`; }], [2, () => { for (const q of rest) b.add(q, 1, `Invita ${p.name}, sin saberlo`); return `Una estrella para todo el mundo, menos para ${p.name}`; }]];
      if (!b.g.kids) fates.push([2, () => { b.add(p, -2, 'La ruleta no perdona'); return `${p.name} pierde dos estrellas`; }], [2, () => { for (const q of shuffle(rest).slice(0, Math.max(1, Math.min(3, p.stars)))) b.pass(p, q, 1, 'Te toca invitar', `Invita ${p.name}`); return `${p.name} invita a una ronda`; }]);
      if (king.stars > 1) fates.push([3, () => { b.pass(king, p, 2, `${p.name} te quita dos`, `Se las quitas a ${king.name}`); return `${p.name} le quita dos a ${king.name}`; }]);
      const bag = fates.flatMap(([n, f]) => Array(n).fill(f)); await b.close(sample(bag)(), { pick: p.id });
    } },
  { id: 'tax', art: 'crown', title: 'El impuesto', sub: 'Quien lleva más estrellas regala dos. A quien quiera', ask: 'Te toca pagar. ¿A quién le das dos estrellas?', kids: true, min: 3, ok: (ps) => { const [a, c] = ranked(ps); return a.connected && a.stars > 2 && a.stars > c.stars; },
    async run(b) { const p = ranked(b.ps)[0], got = await b.pick(others(b), { who: [p], ms: 13000, lazy: () => sample(b.ps.filter((q) => q !== p)).id }), q = b.who(got.get(p)); if (q) b.pass(p, q, 2, 'Hacienda somos todos', `Gentileza de ${p.name}`); await b.close(q ? `${p.name} paga a ${q.name}` : 'Se ha ido sin pagar', {}, q && ['bwin', q]); } },
  { id: 'last', art: 'rocket', title: 'El comodín', sub: 'Quien va en último lugar le quita dos estrellas a quien quiera', ask: 'Tu momento. ¿A quién le quitas dos estrellas?', min: 3, ok: (ps) => { const l = ranked(ps), a = l.at(-1); return a.connected && a.stars < l.at(-2).stars && l[0].stars > 1; },
    async run(b) { const p = ranked(b.ps).at(-1), got = await b.pick(() => b.ps.filter((q) => q !== p && q.stars).map(card), { who: [p], ms: 13000, lazy: () => ranked(b.ps)[0].id }), q = b.who(got.get(p)); if (q) b.pass(q, p, 2, `Cortesía de ${p.name}`, `Se las quitas a ${q.name}`); await b.close(q ? `${p.name} elige a ${q.name}` : 'Comodín perdonado'); } },
  { id: 'grab', art: 'star', title: '¡Píllala!', sub: 'Toca cuando salga la estrella: dos para el primer toque, una para el segundo. Con la bomba, quietos', kids: true, min: 2, live: true,
    async run(b) {
      const g = b.g, out = new Set(), won = []; g.pads((p) => ({ type: 'tap', label: 'Espera…', art: 'star', ...b.tag(p) })); await g.show(b.view('ask'), 6500);
      let t = 0, sig = ''; const plan = [], bombs = int(1, 2); let at = rnd(1.2, 2.6); for (let i = 0; i < bombs; i++) { plan.push([at, 'mine'], [at + 1.1, '']); at += 1.1 + rnd(1, 2.4); } plan.push([at, 'star'], [at + 3.5, 'end']);
      g.tv(b.view('play', { out: [] })); await g.live({ ms: 20000, hz: 30,
        tick: (dt) => { t += dt; while (plan.length && t >= plan[0][0]) { sig = plan.shift()[1]; if (sig !== 'end') g.tvRt({ k: 'sig', s: sig }); } return sig === 'end' || won.length > 1 || won.length + out.size >= b.ps.filter((p) => p.connected && !p.gone).length; },
        input: (p, v) => { if (v !== 'tap' || out.has(p) || won.includes(p)) return; const ok = sig === 'star'; if (ok) won.push(p); else out.add(p); g.pad(p, { type: 'wait', title: ok ? '¡Tuya!' : 'Demasiado pronto', sub: 'Mira la tele', ok, bad: !ok }); g.tvRt({ k: 'grab', id: p.id, ok }); } });
      won.forEach((p, i) => b.add(p, i ? 1 : 2, i ? 'Por un pelo' : 'Qué dedo')); if (!g.kids) for (const p of out) b.add(p, -1, 'Eso no era la estrella'); await b.close(won[0] ? `${won[0].name} la caza` : 'Se ha escapado');
    } },
];

/** Las de equipos: mismos bandos que en el juego que viene detrás. */
export const CREWS = [
  { id: 'pull', art: 'tug', title: 'Tirón de estrellas', sub: 'Machacad el móvil. El equipo más rápido le quita una estrella a cada rival', kids: true, min: 2,
    async run(b) {
      const g = b.g, n = [0, 0], size = [0, 0], last = new Map(); for (const p of b.ps) size[b.team.get(p.id)]++; g.pads((p) => ({ type: 'tap', label: 'Prepárate', art: 'fist', ...b.tag(p) })); await g.show(b.view('ask'), 6000);
      const score = () => n.map((x, i) => x / (size[i] || 1)); g.tv(b.view('play'), 7000); g.pads((p) => ({ type: 'tap', label: '¡Dale!', art: 'fist', ...b.tag(p) })); let beat = 0;
      await g.live({ ms: 7000, hz: 12, tick: () => { if (++beat % 2) { const [x, y] = score(); g.tvRt({ k: 'pull', x: (x - y) / Math.max(12, x + y) }); } }, input: (p, v) => { const now = performance.now(); if (v !== 'tap' || now - (last.get(p) || 0) < 55 / g.room.speed) return; last.set(p, now); n[b.team.get(p.id)]++; } });
      const [x, y] = score(), w = x === y ? -1 : x > y ? 0 : 1; if (w >= 0) { const win = shuffle(b.ps.filter((p) => b.team.get(p.id) === w)); let pot = 0; for (const p of b.ps) if (b.team.get(p.id) !== w) pot -= b.add(p, -1, 'Han tirado más fuerte'); win.forEach((p, i) => b.add(p, Math.max(1, Math.floor(pot / win.length) + (i < pot % win.length ? 1 : 0)), 'Brazos de acero')); } await b.close(w < 0 ? 'Empate' : crewWins(g, w), { win: w });
    } },
  { id: 'flip', art: 'double', title: 'Moneda de equipo', sub: 'Cada equipo vota cara o cruz. Acertar da dos a cada cual; fallar quita una', ask: '¿Qué dice tu equipo?', min: 2,
    async run(b) {
      const got = await b.pick(SIDES), side = sample(['cara', 'cruz']), say = [0, 1].map((t) => { const l = [...got].filter(([p]) => b.team.get(p.id) === t).map((e) => e[1]); return l.length ? top(l) : null; });
      b.g.pads({ type: 'wait', title: 'La moneda está en el aire', sub: 'No respires' }); await b.g.show(b.view('spin', { side, bets: Object.fromEntries(b.ps.map((p) => [p.id, say[b.team.get(p.id)] || '_'])) }), 3600);
      for (const p of b.ps) { const v = say[b.team.get(p.id)]; if (v) b.add(p, v === side ? 2 : -1, `Votasteis ${v} y ha salido ${side}`); } await b.close(`¡${side === 'cara' ? 'Cara' : 'Cruz'}!`, { side });
    } },
  { id: 'pact', art: 'thieves', title: 'El pacto', sub: 'Si todo tu equipo comparte, dos para cada cual. Si solo traiciona una persona, tres para ella', ask: '¿Compartes o traicionas?', min: 4,
    async run(b) {
      const got = await b.pick([{ id: 'si', label: 'Comparto', art: 'r_love' }, { id: 'no', label: 'Me lo quedo todo', art: 'steal' }], { lazy: () => 'si' }); let rat = null; const eyes = [];
      for (const t of [0, 1]) { const l = [...got].filter(([p]) => b.team.get(p.id) === t), bad = l.filter((e) => e[1] === 'no').map((e) => e[0]); eyes.push(...bad.map((p) => p.id)); if (!bad.length) for (const [p] of l) b.add(p, 2, 'Da gusto con vosotros'); else if (bad.length === 1) { rat = bad[0]; b.add(rat, 3, 'Sin amigos, pero con estrellas'); for (const [p] of l) if (p !== rat) b.why.set(p, `${rat.name} se lo ha quedado todo`); } else for (const p of bad) b.why.set(p, 'Demasiadas traiciones a la vez'); }
      await b.close(rat ? `${rat.name} ha traicionado a su equipo` : eyes.length ? 'Cuanta más traición, menos botín' : 'Todo el mundo ha compartido', { rats: eyes }, rat && ['btraitor', rat]);
    } },
  { id: 'heist', art: 'steal', title: 'El golpe', sub: 'Votad a un rival: el más votado pierde dos estrellas y se las reparte tu equipo', ask: '¿A quién desplumáis?', min: 4,
    async run(b) {
      const got = await b.pick((p) => b.ps.filter((q) => b.team.get(q.id) !== b.team.get(p.id)).map(card)), hit = []; for (const t of [0, 1]) { const l = [...got].filter(([p]) => b.team.get(p.id) === t); if (!l.length) continue; const q = b.who(top(l.map((e) => e[1]))); hit.push(q); for (const [p] of shuffle(l).slice(0, 2)) b.pass(q, p, l.length > 1 ? 1 : 2, 'Os habían echado el ojo', `De parte de ${q.name}`); }
      await b.close(hit.length ? `Desplume para ${hit.map((q) => q.name).join(' y ')}` : 'Nadie se atreve', {}, hit.length && ['blose', hit[0]]);
    } },
];

/** Decide si toca, elige una que no haya salido hace poco y la juega. */
export async function interlude(g) {
  const ps = g.active.filter((p) => p.connected); if (!g.opts.extra || !g.room.games || ps.length < 2) return;
  const crew = (g.def.tag === 'Equipos' || g.mode === 'sexes') && ps.length > 3, can = (e) => ps.length >= e.min && (!g.kids || e.kids) && (!e.ok || e.ok(ps)), list = (crew ? CREWS : EVENTS).filter(can), past = g.room.extras ||= [], fresh = list.filter((e) => !past.includes(e.id)); if (!list.length) return;
  const ev = sample(fresh.length ? fresh : list.filter((e) => e.id !== past.at(-1)).concat(list.length < 2 ? list : [])); if (fresh.length < 2) past.splice(0, past.length - 1); past.push(ev.id);
  const team = crew ? teamsOf(g) : null; g.preset = team && new Map(team);
  g.room.host.say(`b_${ev.id}`, {}, 2); g.bonus = true; try { await ev.run(new Bonus(g, ev, ps, team)); } finally { g.bonus = false; }
  for (const s of g.stats.values()) Object.assign(s, { n: 0, t: 0, missed: 0 }); // no cuenta para los premios del juego
}

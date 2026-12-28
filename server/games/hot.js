// Partidas cortas de «una más»: parar a tiempo, faroles, apuestas y un solo dedo.
import { int, rnd, sample, shuffle, norm, clamp, rankBy } from '../stage.js';
import { MINDS, HIGHER, DUCKS, GEAR } from '../content/hot.js';

const r1 = (n) => Math.round(n * 10) / 10;
const es = (n) => String(n).replace('.', ',');
const wait = (title, sub, x) => ({ type: 'wait', title, sub, ...x });

// ---------- Una más ----------
/** Hay tantas cartas de cada número como dice el número: un doce, cuantos más queden, más miedo da. */
const pack = () => shuffle([...Array.from({ length: 12 }, (_, i) => Array(i + 1).fill(i + 1)).flat(), 'x2', 'x2', 'x2', 'life', 'life', 'life', 'life']);
export const handScore = (h) => (h.state === 'bust' ? 0 : h.cards.reduce((a, b) => a + b, 0) * 20 * (h.x2 ? 2 : 1) + (h.cards.length >= 7 ? 1000 : 0));
export const risk = (h, deck) => (h.life || !deck.length ? 0 : deck.filter((c) => h.cards.includes(c)).length / deck.length);
export function draw(h, card) {
  h.last = card;
  if (card === 'x2') h.x2 = true; else if (card === 'life') h.life = true;
  else if (!h.cards.includes(card)) { h.cards.push(card); if (h.cards.length >= 7) h.state = 'seven'; }
  else if (h.life) { h.life = false; h.last = 'saved'; } else { h.bad = card; h.state = 'bust'; }
}
export const seven = {
  id: 'seven', name: 'Una más', min: 1, tag: 'Suerte', kids: true,
  pitch: 'Pide otra carta o plántate. Si te sale una repetida, lo pierdes todo.',
  how: ['Cada carta suma puntos. Una repetida te deja a cero.', 'En cada turno decides: otra carta, o me planto.', 'Hay un 1, dos doses, tres treses… Siete cartas distintas, premio gordo.'],
  async run(g) {
    const n = g.len(3, 5, 7);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; let deck = pack();
      const take = () => { if (!deck.length) deck = pack(); return deck.pop(); };
      const hands = new Map(g.active.map((p) => [p, { cards: [], state: 'in', x2: false, life: false }]));
      const live = () => [...hands].filter(([p, h]) => h.state === 'in' && !p.gone).map((e) => e[0]);
      const view = (x) => ({ type: 'flip', rows: [...hands].map(([p, h]) => ({ id: p.id, ...h, cards: [...h.cards], pts: handScore(h) })), ...x });
      const deal = async (who, ms) => {
        for (const p of who) { const h = hands.get(p); draw(h, take()); }
        await g.show(view({ dealt: who.map((p) => p.id) }), ms, (p) => { const h = hands.get(p); if (!h) return wait('Mira la tele', ''); const mine = who.includes(p); return h.state === 'bust' ? wait('¡Repetida!', mine ? `Otro ${h.bad}. A cero` : 'Esta ronda ya no puntúas', { bad: true, buzz: mine }) : h.state === 'seven' ? wait('¡Siete distintas!', `${handScore(h)} puntos`, { ok: true }) : h.state === 'stay' ? wait('Te has plantado', `${handScore(h)} puntos a salvo`, { ok: true }) : wait(h.last === 'x2' ? '¡Doble!' : h.last === 'life' ? '¡Una vida!' : h.last === 'saved' ? '¡Te salva la vida!' : `Un ${h.last}`, `Llevas ${handScore(h)}`, { ok: true }); });
      };
      await deal(live(), 2600);
      while (live().length && ![...hands.values()].some((h) => h.state === 'seven')) {
        const who = live(), got = await g.ask({
          ms: 9000, who, tv: view(), check: (p, v) => (v === 'go' || v === 'stay' ? { v } : null), sent: 'Decidido', others: wait('Mira la tele', 'A ver quién se pasa'),
          pad: (p) => { const h = hands.get(p); return { type: 'choice', title: `Llevas ${handScore(h)}`, options: [{ id: 'go', label: 'Otra carta', sub: h.life ? 'Tienes una vida: sin riesgo' : `${Math.round(risk(h, deck) * 100)} % de repetir`, art: 'pairs' }, { id: 'stay', label: 'Me planto', sub: `+${handScore(h)} seguros`, art: 'shield' }] }; },
        });
        for (const p of who) if (got.get(p.id)?.v !== 'go') hands.get(p).state = 'stay';
        const go = who.filter((p) => hands.get(p).state === 'in' && !p.gone); if (go.length) await deal(go, 2000);
      }
      for (const [p, h] of hands) if (h.state === 'in') h.state = 'stay';
      for (const [p, h] of hands) g.award(p, handScore(h));
      await g.show(view({ over: true }), 3200, (p) => { const s = hands.has(p) ? handScore(hands.get(p)) : 0; return wait(s ? `+${s}` : 'Cero patatero', s ? 'Bien parado' : 'La avaricia rompe el saco', { ok: !!s, bad: !s }); });
      if (r < n - 1) await g.board(3800);
    }
  },
};

// ---------- Cara de póker ----------
const FRUIT = [['lemon', 'limones', 'un limón'], ['melon', 'sandías', 'una sandía'], ['egg', 'huevos', 'un huevo'], ['sock', 'calcetines', 'un calcetín'], ['cactus', 'cactus', 'un cactus']];
export const poker = {
  id: 'poker', name: 'Cara de póker', min: 3, tag: 'Suerte',
  pitch: 'Pon una carta boca abajo y jura que es la buena. El resto decide si mientes.',
  how: ['En tu turno, elige una carta en secreto. Todos dirán que es la que toca.', 'El resto vota: me lo creo, o es mentira.', 'Quien acierta, puntúa. Quien engaña, puntúa por cada incauto; y si era un farol, más.'],
  async run(g) {
    const turns = Array.from({ length: g.active.length > 5 ? g.len(1, 1, 2) : g.len(1, 2, 3) }, () => shuffle(g.active)).flat(); let i = 0;
    for (const p of turns) {
      i++; if (p.gone || !p.connected || g.active.filter((x) => x.connected).length < 2) continue;
      g.round = [i, turns.length];
      const [want, ...rest] = shuffle(FRUIT), honest = Math.random() < 0.62, hand = shuffle([honest ? want : rest[0], rest[1], rest[2]]);
      const base = { type: 'farol', id: p.id, want: want[0], name: want[1], one: want[2] };
      const got = await g.ask({ ms: 15000, who: [p], tv: { ...base, state: 'pick' }, sent: 'Pon cara de póker', check: (q, v) => (hand[v] ? { v: hand[v] } : null),
        pad: { type: 'choice', title: `Dirás: «Es ${want[2]}». ¿Qué pones de verdad?`, options: hand.map((f, k) => ({ id: k, label: f[2][0].toUpperCase() + f[2].slice(1), sub: f === want ? 'Dices la verdad' : 'Es un farol', art: f[0] })) },
        others: wait(`Es el turno de ${p.name}`, 'Vigila esa cara') });
      const card = got.get(p.id)?.v || sample(hand), lie = card !== want, who = g.active.filter((x) => x !== p);
      const votes = await g.ask({ ms: 13000, who, tv: { ...base, state: 'vote' }, sent: 'Votado', check: (q, v) => (v === 'si' || v === 'no' ? { v } : null), others: wait('Aguanta el tipo', lie ? 'Que no se te note' : 'Parece mentira, pero es verdad'),
        pad: { type: 'choice', title: `${p.name} dice que es ${want[2]}`, options: [{ id: 'si', label: 'Me lo creo', art: 'r_love' }, { id: 'no', label: '¡Mentira!', art: 'thieves' }] } });
      const said = (x) => who.filter((q) => votes.get(q.id)?.v === x), right = said(lie ? 'no' : 'si'), wrong = said(lie ? 'si' : 'no');
      g.race(votes, (id) => right.some((q) => q.id === id), { base: 300, top: 200 });
      const cast = right.length + wrong.length, gain = cast ? Math.round(wrong.length / cast * (lie ? 1000 : 700)) : 0; g.award(p, gain);
      await g.show({ ...base, state: 'flip', card: card[0], lie, yes: said('si').map((q) => q.id), no: said('no').map((q) => q.id), gain, over: true }, 6000,
        (q) => (q === p ? wait(gain ? `+${gain}` : 'No ha colado', wrong.length ? `Has engañado a ${wrong.length}` : 'Se te lee la cara', { ok: !!gain, bad: !gain }) : right.includes(q) ? wait('¡Bien visto!', '+400', { ok: true }) : wait(lie ? 'Te la han colado' : 'Era verdad', lie ? 'Era un farol' : 'Qué desconfianza', { bad: true })));
    }
    g.round = null; await g.board();
  },
};

// ---------- Telepatía ----------
const stem = (s) => norm(s).replace(/^(el|la|los|las|un|una|unos|unas|mi|mis|al) /, '').replace(/([aeiou])s$/, '$1').replace(/([^aeiou ])es$/, '$1');
/** Coincidir con una sola persona es lo mejor; con todo el mundo, casi nada. */
export const mindPts = (size, all) => (size < 2 ? 0 : size === 2 ? 1000 : size >= all && all > 3 ? 200 : size === 3 ? 700 : 400);
export const minds = {
  id: 'minds', name: 'Telepatía', min: 3, tag: 'Adivinar', kids: true,
  pitch: 'Escribe lo mismo que otra persona. Pero solo una: si coincidís muchos, vale menos.',
  how: ['Sale un tema y cada cual escribe una palabra.', 'Si coincides justo con otra persona, 1000 puntos.', 'Con dos, 700. Con más, menos. Sin nadie, cero.'],
  async run(g) {
    const l = g.deal('minds', MINDS, g.len(4, 6, 9)); let i = 0;
    for (const q of l) {
      g.round = [++i, l.length]; const who = g.active;
      const got = await g.ask({ ms: 26000, tv: { type: 'minds', text: q, read: q }, pad: { type: 'text', title: q, sub: 'Una palabra. Piensa en quién tienes al lado', max: 24 }, sent: 'Enviado por telepatía', check: (p, v) => { const t = String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 24); return stem(t).length > 1 ? { v: t } : { error: 'Escribe algo más' }; } });
      const by = new Map(); for (const p of who) { const a = got.get(p.id); if (!a) continue; const k = stem(a.v); if (!by.has(k)) by.set(k, { word: a.v, ps: [] }); by.get(k).ps.push(p); }
      const groups = [...by.values()].map((x) => ({ ...x, pts: mindPts(x.ps.length, got.size) })).sort((a, b) => b.pts - a.pts || b.ps.length - a.ps.length), pts = new Map();
      for (const x of groups) for (const p of x.ps) { g.award(p, x.pts); pts.set(p, [x.pts, x.ps]); }
      await g.show({ type: 'minds', text: q, over: true, groups: groups.map((x) => ({ word: x.word, ids: x.ps.map((p) => p.id), pts: x.pts })) }, 5200 + groups.length * 350,
        (p) => { const [n, ps] = pts.get(p) || [0, []]; return wait(n ? `+${n}` : 'Nadie más', n ? ps.length === 2 ? `¡Conexión total con ${ps.find((x) => x !== p).name}!` : `Lo habéis puesto ${ps.length}` : 'Tu mente va por libre', { ok: !!n, bad: !n }); });
      if (i % 3 === 0 && i < l.length) await g.board(3800);
    }
    g.round = null; await g.board();
  },
};

// ---------- Nave en apuros ----------
export const ship = {
  id: 'ship', name: 'Nave en apuros', min: 2, tag: 'Equipos', kids: true, coop: true,
  pitch: 'Todos en la misma nave. Tu móvil da órdenes que solo puede cumplir otra persona. ¡A gritos!',
  how: ['Arriba, en tu móvil, sale una orden: dila en voz alta.', 'El botón que hace falta lo tiene otra persona. ¡Que lo pulse!', 'Si suena el silencio de radio, no toquéis nada. O llegáis todos, o no llega nadie.'],
  async run(g) {
    const levels = g.len(2, 3, 4), per = g.kids ? 3 : 4; let hull = g.kids ? 14 : 10; const max = hull, done = new Map(g.active.map((p) => [p.id, 0])); let level = 0;
    for (; level < levels && hull > 0; level++) {
      g.round = [level + 1, levels]; const ps = g.active.filter((p) => p.connected); if (!ps.length) return;
      const gear = shuffle(GEAR), need = Math.round((5 + level * 2) * (ps.length + 1) * 0.6) + 3, pads = new Map(), orders = new Map(), of = new Map();
      for (const p of ps) { const l = gear.splice(0, ps.length > 9 ? Math.min(per, 4) : per).map(([ask, label]) => ({ id: label, label, ask })); pads.set(p, l); for (const c of l) of.set(c.id, p); }
      const view = { type: 'ship', level: level + 1, hull, max, got: 0, goal: need, crew: ps.map((p) => p.id), hush: false };
      await g.countdown(view, (p) => (pads.has(p) ? { type: 'ship', controls: pads.get(p).map(({ id, label }) => ({ id, label })), wait: true } : wait('Mira la tele', '')));
      let hush = 0, soon = rnd(11, 17), time = 0;
      const life = (g.kids ? 15 : 11.5) - level * 1.2 + Math.min(2, ps.length * 0.2);
      const issue = (p) => {
        const busy = new Set([...orders.values()].map((o) => o.id)), all = [...of].filter(([id, q]) => !busy.has(id) && !q.gone && q.connected), far = all.filter(([, q]) => q !== p), l = far.length && Math.random() < 0.88 ? far : all.length ? all : [...of];
        const id = sample(l)[0], o = { id, text: `¡${sample(['Pulsa', 'Activa', 'Enciende', 'Aporrea', 'Dale a'])} ${pads.get(of.get(id)).find((c) => c.id === id).ask}!`.replace('Dale a el ', 'Dale al '), left: life, life }; orders.set(p, o); tell(p);
      };
      const tell = (p) => { const o = orders.get(p); if (p.view?.type === 'ship') { p.view.order = o && { text: o.text, left: o.left * 1000 / g.room.speed, total: o.life * 1000 / g.room.speed }; g.padRt(p, { k: 'order', o: p.view.order, hush: hush > 0 }); } };
      g.pads((p) => (pads.has(p) ? { type: 'ship', controls: pads.get(p).map(({ id, label }) => ({ id, label })) } : wait('Mira la tele', 'Entras en el próximo nivel'))); g.tv(view); for (const p of ps) issue(p);
      const send = (k, x) => g.tvRt({ k, hull: view.hull = hull, got: view.got, ...x });
      await g.live({ ms: 110000, hz: 10,
        input: (p, v) => {
          if (!pads.has(p) || !pads.get(p).some((c) => c.id === v)) return;
          if (hush > 0) { hull--; send('oops', { id: p.id, why: '¡Chis!' }); return g.padRt(p, { k: 'no' }); }
          const e = [...orders].find(([, o]) => o.id === v); if (!e) { if ((p.oops || 0) < time) { p.oops = time + 0.6; g.padRt(p, { k: 'no' }); } return; }
          const [q] = e; orders.delete(q); view.got++; for (const x of new Set([p, q])) { done.set(x.id, (done.get(x.id) || 0) + 1); g.award(x, 60); }
          send('ok', { id: p.id, by: q.id, what: v }); g.padRt(p, { k: 'yes' }); if (view.got < need) issue(q);
        },
        tick: (dt) => {
          time += dt;
          if (hush > 0) { hush -= dt; if (hush <= 0) { view.hush = false; send('hush', { on: false }); for (const p of ps) tell(p); } return hull <= 0; }
          if ((soon -= dt) <= 0) { soon = rnd(13, 20); hush = 3.2; view.hush = true; send('hush', { on: true }); for (const p of ps) tell(p); return false; }
          for (const p of ps) { const o = orders.get(p); if (p.gone || !p.connected) { orders.delete(p); continue; } if (!o || !of.get(o.id)?.connected) { issue(p); continue; } if ((o.left -= dt) <= 0) { hull--; send('late', { id: p.id, what: o.id }); g.padRt(p, { k: 'no' }); issue(p); } }
          return hull <= 0 || view.got >= need || !ps.some((p) => p.connected);
        } });
      for (const p of ps) p.oops = 0; const ok = hull > 0 && view.got >= need;
      if (hull > 0 && !ok) hull = 0; view.hull = hull; view.hush = false; if (ok) for (const p of ps) g.award(p, 300);
      await g.show({ ...view, count: undefined, go: undefined, over: ok ? 'ok' : 'bad', last: level === levels - 1 }, 4500, wait(ok ? (level === levels - 1 ? '¡Habéis llegado!' : '¡Nivel superado!') : 'La nave ha hecho ¡puf!', ok ? '+300 para cada cual' : 'La próxima, gritad más', { ok, bad: !ok })); if (!ok) break; hull = Math.min(max, hull + 2);
    }
    g.round = null; if (level === levels) for (const p of g.active) g.award(p, 500);
    const best = g.active.filter((p) => done.get(p.id)).sort((a, b) => done.get(b.id) - done.get(a.id))[0]; if (best) g.medal(best, 'Capitanía de honor', `${done.get(best.id)} órdenes resueltas`, 'ship');
    await g.board();
  },
};

// ---------- Gallina al vuelo ----------
export const flappy = {
  id: 'flappy', name: 'Gallina al vuelo', min: 1, tag: 'Reflejos', kids: true,
  pitch: 'Un toque, un aleteo. Pasa entre las vallas y aguanta más que nadie.',
  how: ['Toca el móvil para aletear. Si no tocas, caes.', 'Pasa por los huecos sin rozar las vallas.', 'Tienes dos vidas por ronda. ¿Quién llega más lejos?'],
  async run(g) {
    const n = g.len(2, 4, 6);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const ps = g.active, st = ps.map((p, i) => ({ p, x: 24 + (ps.length > 1 ? i * 40 / (ps.length - 1) : 14), y: 34, vy: 0, lives: 2, safe: 1.5, far: 0 })), of = new Map(st.map((s) => [s.p.id, s]));
      const view = { type: 'flappy', ids: ps.map((p) => p.id), xs: st.map((s) => s.x), best: g.best() };
      await g.countdown(view, { type: 'tap', label: 'Aletea', art: 'flappy' }); g.pads({ type: 'tap', label: 'Aletea', art: 'flappy' }); g.tv(view);
      let pipes = [], next = 1.4, time = 0, dist = 0, mid = 37;
      await g.live({ ms: 120000, hz: 30,
        input: (p, v) => { const s = of.get(p.id); if (v === 'tap' && s?.lives) s.vy = -(g.kids ? 34 : 38); },
        tick: (dt) => {
          time += dt; const v = (g.kids ? 26 : 32) + time * (g.kids ? 0.35 : 0.6); dist += v * dt / 5;
          if ((next -= dt) <= 0) { mid = clamp(mid + rnd(-20, 20), 18, 56); pipes.push([172, mid, Math.max(g.kids ? 27 : 19, (g.kids ? 34 : 29) - time * 0.16)]); next = 46 / v; }
          for (const o of pipes) o[0] -= v * dt; pipes = pipes.filter((o) => o[0] > -10);
          for (const s of st) {
            if (!s.lives) continue; if (s.p.gone) { s.lives = 0; continue; }
            s.vy = Math.min(70, s.vy + (g.kids ? 84 : 105) * dt); s.y += s.vy * dt; if (s.y < 3) { s.y = 3; s.vy = 0; } s.safe = Math.max(0, s.safe - dt);
            const hit = s.y > 70 || pipes.some((o) => Math.abs(o[0] - s.x) < 6 && Math.abs(s.y - o[1]) > o[2] / 2 - 2.4);
            if (s.y > 70) { s.y = 69; s.vy = -36; }
            if (hit && !s.safe) { s.lives--; s.safe = 2; s.far = Math.round(dist); if (!s.lives) { g.pad(s.p, wait('¡Desplumada!', `Has volado ${s.far} metros`, { bad: true, buzz: true })); g.tvRt({ k: 'out', id: s.p.id, far: s.far }); } else { g.padRt(s.p, { k: 'no' }); g.tvRt({ k: 'hit', id: s.p.id }); } }
          }
          g.tvRt({ k: 'f', p: st.map((s) => [r1(s.y), s.lives, s.safe > 0 ? 1 : 0, r1(s.vy)]), o: pipes.map((o) => o.map(r1)), v, d: Math.round(dist) });
          const left = st.filter((s) => s.lives).length; return !left || (left === 1 && ps.length > 1 && (time > 25 || st.filter((s) => !s.lives).every((s) => s.far < dist - 12)));
        } });
      for (const s of st) if (s.lives) s.far = Math.round(dist) + 1; g.awardRank(rankBy(st.filter((s) => !s.p.gone).map((s) => s.p), (p) => -of.get(p.id).far)); if (ps.length === 1) g.award(ps[0], st[0].far * 5);
      const top = [...st].sort((a, b) => b.far - a.far)[0]; await g.wait(1100); if (top) await g.record(top.p, Math.round(top.far), 'metros'); if (r < n - 1) await g.board(3600);
    }
    g.round = null; await g.board();
  },
};

// ---------- Agujeros glotones ----------
const LOOT = [['egg', 4.4], ['key', 4.8], ['sock', 5.4], ['melon', 6.4], ['pizza', 7.6], ['icecream', 8.4], ['cat', 9.6], ['cactus', 10.4], ['penguin', 11.4], ['teapot', 12.4], ['umbrella', 14.5], ['tv', 17]];
export const holes = {
  id: 'holes', name: 'Agujeros glotones', min: 1, tag: 'Acción', kids: true,
  pitch: 'Eres un agujero con hambre. Traga, crece, y luego trágate a los demás.',
  how: ['Muévete con el joystick y pasa por debajo de las cosas.', 'Empieza por lo pequeño: cuanto más tragas, más creces.', 'Si eres bastante más grande, puedes tragarte a quien quieras.'],
  async run(g) {
    const n = g.len(1, 2, 3), W = 160, H = 90;
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const ps = g.active, hs = ps.map((p, i) => { const a = i / ps.length * Math.PI * 2; return { p, x: 80 + Math.cos(a) * 56, y: 45 + Math.sin(a) * 32, ix: 0, iy: 0, r: 6, off: 0, ate: 0, safe: 2 }; }), of = new Map(hs.map((x) => [x.p.id, x]));
      let id = 0, time = 0; const items = new Map(), put = () => { const top = Math.min(LOOT.length, 4 + Math.floor(time / 7)), k = Math.min(int(0, top - 1), int(0, top - 1)), z = LOOT[k][1]; items.set(++id, [id, r1(rnd(z, W - z)), r1(rnd(z, H - z)), k]); return items.get(id); };
      while (items.size < 26 + ps.length * 2) put();
      const view = { type: 'holes', ids: ps.map((p) => p.id), at: hs.map((x) => [r1(x.x), r1(x.y), x.r, 1]), loot: LOOT, items: [...items.values()] };
      await g.countdown(view, { type: 'stick', hint: 'Prepárate…' }); g.pads({ type: 'stick', hint: '¡A comer!' }); const len = g.kids ? 60000 : 75000; g.tv(view, len);
      await g.live({ ms: len, hz: 25, input: (p, v) => { const x = of.get(p.id); if (!x || !Number.isFinite(v?.x) || !Number.isFinite(v?.y)) return; const m = Math.max(1, Math.hypot(v.x, v.y)); x.ix = v.x / m; x.iy = v.y / m; },
        tick: (dt) => {
          time += dt; const gone = [], add = [], fx = [];
          for (const x of hs) {
            x.safe = Math.max(0, x.safe - dt); if (x.p.gone) { x.off = 9; continue; } if (!x.p.connected) x.ix = x.iy = 0;
            if (x.off > 0) { x.off -= dt; if (x.off <= 0) { x.x = rnd(10, W - 10); x.y = rnd(10, H - 10); x.safe = 2.5; } continue; }
            const v = 44 - Math.min(16, x.r * 0.9); x.x = clamp(x.x + x.ix * v * dt, x.r * 0.5, W - x.r * 0.5); x.y = clamp(x.y + x.iy * v * dt, x.r * 0.5, H - x.r * 0.5);
            for (const it of items.values()) { const z = LOOT[it[3]][1]; if (z * 0.75 < x.r && Math.hypot(it[1] - x.x, it[2] - x.y) < x.r * 0.85) { items.delete(it[0]); gone.push([it[0], hs.indexOf(x)]); x.r = Math.min(21, Math.sqrt(x.r * x.r + z * z * 0.12)); x.ate += Math.round(z); } }
          }
          for (const a of hs) for (const b of hs) if (a !== b && !(a.off > 0) && !(b.off > 0) && !b.safe && a.r > b.r * 1.18 && Math.hypot(a.x - b.x, a.y - b.y) < a.r * 0.8) { b.off = 2.4; a.r = Math.min(21, Math.sqrt(a.r * a.r + b.r * b.r * 0.4)); a.ate += Math.round(b.r * 3); b.r = Math.max(6, b.r * 0.7); fx.push([ps.indexOf(a.p), ps.indexOf(b.p)]); g.padRt(b.p, { k: 'no' }); }
          while (items.size < 26 + ps.length * 2) add.push(put()); view.items = [...items.values()]; view.at = hs.map((x) => [r1(x.x), r1(x.y), r1(x.r), x.off > 0 ? 0 : x.safe ? 2 : 1]); g.tvRt({ k: 'f', p: view.at, gone, add, fx }); return hs.every((x) => x.p.gone);
        } });
      g.awardRank(rankBy(hs.filter((x) => !x.p.gone).map((x) => x.p), (p) => -of.get(p.id).ate)); const big = [...hs].sort((a, b) => b.ate - a.ate)[0];
      await g.wait(900); if (big) await g.record(big.p, big.ate, 'bocados'); await g.board();
    }
  },
};

// ---------- Puente de cristal ----------
export const bridge = {
  id: 'bridge', name: 'Puente de cristal', min: 2, tag: 'Acción', kids: true,
  pitch: 'Izquierda o derecha: un cristal aguanta y el otro no. Fíjate en quien se cae.',
  how: ['En cada paso eliges: izquierda o derecha.', 'Si el cristal se rompe, vuelta a empezar.', 'El camino bueno es el mismo para todos. Mira, recuerda y cruza antes que nadie.'],
  async run(g) {
    const n = g.len(2, 3, 5);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const N = (g.kids ? 5 : 7) + Math.min(3, r), path = Array.from({ length: N }, () => sample(['L', 'R'])), ps = g.active, st = new Map(ps.map((p) => [p.id, { p, row: 0, side: '', wait: 0, best: 0 }])), home = [];
      const view = { type: 'bridge', n: N, ids: ps.map((p) => p.id), at: Object.fromEntries(ps.map((p) => [p.id, [0, '']])), home }, pad = { type: 'run', hint: 'Izquierda o derecha', arrows: true };
      await g.countdown(view, { ...pad, wait: true }); g.pads(pad); g.tv(view, 60000); let time = 0, grace = null;
      await g.live({ ms: 60000, hz: 10, input: (p, v) => {
        const s = st.get(p.id); if (!s || (v !== 'L' && v !== 'R') || home.includes(p.id) || s.wait > time) return; const ok = path[s.row] === v;
        g.tvRt({ k: 'step', id: p.id, row: s.row + 1, side: v, ok }); s.side = v;
        if (!ok) { s.best = Math.max(s.best, s.row); s.row = 0; s.side = ''; s.wait = time + 1.5; view.at[p.id] = [0, '']; return g.padRt(p, { k: 'no', back: 1 }); }
        s.row++; s.best = Math.max(s.best, s.row); s.wait = time + 0.28; view.at[p.id] = [s.row, v]; g.padRt(p, { k: 'step', n: s.row, of: N });
        if (s.row === N) { home.push(p.id); g.tvRt({ k: 'home', id: p.id }); g.pad(p, wait(`¡Has cruzado! ${home.length}.º`, 'Ahora disimula: no digas el camino', { ok: true })); }
      }, tick: (dt) => { time += dt; if (home.length && grace === null) grace = 14; if (grace !== null) grace -= dt; return g.online.every((p) => !st.has(p.id) || home.includes(p.id)) || (grace !== null && grace < 0); } });
      const rest = ps.filter((p) => !p.gone && !home.includes(p.id)); g.awardRank([...home.map((id) => [st.get(id).p]), ...rankBy(rest.filter((p) => st.get(p.id).best), (p) => -st.get(p.id).best)]);
      await g.show({ ...view, count: undefined, go: undefined, path, over: true }, 2600, (p) => wait(home.includes(p.id) ? `${home.indexOf(p.id) + 1}.º en cruzar` : 'Te has quedado en el puente', 'Así era el camino', { ok: home.includes(p.id) })); await g.board(3800);
    }
  },
};

// ---------- ¿Más o menos? ----------
export const far = (a, b, year) => (year ? Math.abs(a - b) >= 4 : Math.max(a, b) / Math.min(a, b) >= 1.2);
const show = (s, v) => (s.year ? String(v) : `${v >= 10000 ? Math.round(v).toLocaleString('de-DE') : es(v)}${s.unit ? ' ' + s.unit : ''}`);
export const higher = {
  id: 'higher', name: '¿Más o menos?', min: 1, tag: 'Saber', kids: true,
  pitch: 'Ya sabes el dato de una cosa. ¿La siguiente tiene más, o menos?',
  how: ['La tele enseña dos cosas y el dato de la primera.', 'Decide si la segunda tiene más o menos.', 'Cada acierto seguido vale más. Un fallo, y la racha vuelve a cero.'],
  async run(g) {
    const sets = g.deal('higher', HIGHER, g.len(2, 3, 5)), per = 5, runs = new Map(g.players.map((p) => [p, 0])), top = new Map(); let i = 0;
    for (const s of sets) {
      const pool = shuffle(s.l); let a = pool.pop();
      for (let k = 0; k < per; k++) {
        const j = pool.findIndex((x) => far(x[1], a[1], s.year)); if (j < 0) break; const b = pool.splice(j, 1)[0], more = b[1] > a[1]; g.round = [++i, sets.length * per];
        const view = { type: 'higher', q: s.q, a: { name: a[0], text: show(s, a[1]) }, b: { name: b[0] }, first: !k };
        const got = await g.ask({ ms: k ? 9000 : 12000, tv: view, check: (p, v) => (v === 'mas' || v === 'menos' ? { v } : null), pad: (p) => ({ type: 'choice', title: `${b[0]} ${s.year ? '¿va después?' : ''}`.trim(), options: [{ id: 'mas', label: s.year ? 'Más tarde' : 'Más', sub: `que ${a[0]}`, art: 'up' }, { id: 'menos', label: s.year ? 'Antes' : 'Menos', sub: runs.get(p) > 1 ? `Racha de ${runs.get(p)}. No la pierdas` : `que ${a[0]}`, art: 'down' }] }) });
        const yes = [], no = []; for (const p of g.active) { const v = got.get(p.id)?.v; if (v && (v === 'mas') === more) { runs.set(p, runs.get(p) + 1); top.set(p, Math.max(top.get(p) || 0, runs.get(p))); yes.push(p); } else { runs.set(p, 0); if (v) no.push(p); } }
        g.race(got, (id) => yes.some((p) => p.id === id), { base: 100, top: 200, plus: (p) => Math.min(6, runs.get(p)) * 100 });
        await g.show({ ...view, b: { name: b[0], text: show(s, b[1]) }, more, over: true, yes: yes.map((p) => p.id), no: no.map((p) => p.id), runs: Object.fromEntries([...runs].map(([p, x]) => [p.id, x])) }, 4200, (p) => { const x = runs.get(p); return wait(x ? (x > 1 ? `¡Racha de ${x}!` : '¡Bien!') : 'Se acabó la racha', x ? `+${100 + Math.min(6, x) * 100}` : show(s, b[1]), { ok: !!x, bad: !x }); });
        a = b;
      }
    }
    g.round = null; const best = [...top].sort((x, y) => y[1] - x[1])[0]; if (best?.[1] > 2) await g.record(best[0], best[1], 'aciertos seguidos'); await g.board();
  },
};

// ---------- Carrera de patos ----------
export const TINTS = ['#FFC91F', '#4C9BFF', '#FF6FA8', '#2FBF71', '#A583FF'];
export const ducks = {
  id: 'ducks', name: 'Carrera de patos', min: 1, tag: 'Suerte', kids: true,
  pitch: 'Apuesta por un pato mientras corren. Cuanto antes te decidas, más ganas.',
  how: ['Cinco patos y ninguna garantía.', 'Elige el tuyo: si apuestas pronto, vale el triple que al final.', 'Después, toca el móvil para animarlo. Algo ayuda.'],
  async run(g) {
    const n = g.len(3, 4, 6);
    for (let r = 0; r < n; r++) {
      g.round = [r + 1, n]; const names = g.deal('ducks', DUCKS, 5), d = names.map((name, i) => ({ name, x: 0, v: rnd(5.4, 6.6), next: rnd(0.8, 2), mood: '', push: 0 })), bets = new Map(), fin = [], close = 52;
      const view = { type: 'ducks', ducks: d.map((x, i) => ({ name: x.name, tint: TINTS[i] })), x: d.map(() => 0), bets: {}, close };
      g.pads(wait('¡A sus puestos!', 'Ve echándoles el ojo')); await g.countdown(view); g.pads({ type: 'choice', title: '¿Por quién apuestas?', options: d.map((x, i) => ({ id: i, label: x.name, art: 'duck', tint: TINTS[i] })) }); g.tv(view);
      let lead = 0, shut = false, time = 0, taps = new Map(); const worth = () => Math.max(300, Math.round((1000 - lead / close * 700) / 50) * 50);
      await g.live({ ms: 60000, hz: 15, input: (p, v) => {
        if (!bets.has(p)) { if (shut || !Number.isInteger(v) || !d[v]) return; bets.set(p, { i: v, w: worth() }); view.bets[p.id] = [v, worth()]; g.tvRt({ k: 'bet', id: p.id, i: v, w: worth() }); return g.pad(p, { type: 'tap', label: `¡${d[v].name}!`, art: 'duck', tint: TINTS[v] }); }
        if (v !== 'tap' || (taps.get(p) || 0) > time) return; taps.set(p, time + 0.09); const i = bets.get(p).i; d[i].push = Math.min(1.1, d[i].push + 0.12 / [...bets.values()].filter((b) => b.i === i).length);
      }, tick: (dt) => {
        time += dt; const ev = [];
        for (const [i, x] of d.entries()) { if (x.x >= 100) continue; x.push = Math.max(0, x.push - dt * 0.9); if ((x.next -= dt) <= 0) { x.next = rnd(1.1, 2.8); const z = Math.random(), late = x.x < lead - 9; x.mood = z < (late ? 0.42 : 0.2) ? 'turbo' : z > (late ? 0.95 : 0.8) ? 'nap' : ''; x.v = x.mood === 'turbo' ? rnd(9.5, 12) : x.mood === 'nap' ? rnd(0.6, 1.8) : rnd(4.4, 7.4); if (x.mood) ev.push([i, x.mood]); } x.x = Math.min(100, x.x + (x.v + x.push) * dt); if (x.x >= 100) fin.push(i); }
        lead = Math.max(...d.map((x) => x.x)); if (!shut && (lead >= close || g.online.every((p) => bets.has(p)))) { shut = true; for (const p of g.active) if (!bets.has(p)) g.pad(p, wait('Apuestas cerradas', 'Este lo ves desde la orilla', { bad: true })); g.tvRt({ k: 'shut' }); }
        view.x = d.map((x) => r1(x.x)); g.tvRt({ k: 'f', x: view.x, mood: d.map((x) => x.mood), w: shut ? 0 : worth(), ev, fin }); return fin.length >= 3;
      } });
      for (const [p, b] of bets) { const at = fin.indexOf(b.i); g.award(p, at === 0 ? b.w : at === 1 ? b.w * 0.4 : at === 2 ? b.w * 0.15 : 0); }
      await g.show({ ...view, count: undefined, go: undefined, fin, over: true }, 4000, (p) => { const b = bets.get(p), at = b ? fin.indexOf(b.i) : -1; return wait(!b ? 'Sin apuesta' : at === 0 ? `¡Gana ${d[b.i].name}!` : at > 0 ? `${d[b.i].name}, ${at + 1}.º` : `${d[b.i].name} sigue en ello`, at === 0 ? `+${b.w}` : at > 0 ? 'Algo se rasca' : 'Hoy no se cena pato', { ok: at === 0, bad: at < 0 }); }); await g.board(3800);
    }
  },
};

// ---------- Teclas locas ----------
export const tiles = {
  id: 'tiles', name: 'Teclas locas', min: 1, tag: 'Reflejos', kids: true,
  pitch: 'Toca siempre la tecla oscura de abajo. Rápido, pero sin fallar.',
  how: ['En tu móvil bajan teclas. Toca la oscura de la fila de abajo.', 'Si tocas donde no es, te quedas en blanco un segundo.', 'Gana quien antes acabe la canción. Y siempre se puede ir más rápido.'],
  async run(g) {
    const n = g.len(2, 3, 5);
    for (let r = 0; r < n; r++) {
      const cols = g.kids ? 3 : 4, goal = g.kids ? 25 : 40 + r * 5; g.round = [r + 1, n]; const seq = []; while (seq.length < goal) { const c = int(0, cols - 1); if (c !== seq.at(-1) || Math.random() < 0.3) seq.push(c); }
      const pos = new Map(g.active.map((p) => [p.id, 0])), t = new Map(), hold = new Map(), fin = [], view = { type: 'race', goal, pos: Object.fromEntries(pos), fin, keys: true, best: g.best() };
      await g.countdown(view, { type: 'tiles', cols, seq, at: 0, wait: true }); g.pads({ type: 'tiles', cols, seq, at: 0 }); g.tv(view, 60000); let time = 0, dirty = false, grace = null; const t0 = performance.now(), speed = g.room.speed;
      await g.live({ ms: 60000, hz: 15, input: (p, v) => {
        const i = pos.get(p.id); if (i == null || fin.includes(p.id)) return; if (v?.i !== i || (hold.get(p.id) || 0) > time) return g.padRt(p, { k: 'at', at: i });
        if (v.c !== seq[i]) { hold.set(p.id, time + 0.8); return; } pos.set(p.id, i + 1); if (p.view?.type === 'tiles') p.view.at = i + 1; dirty = true;
        if (i + 1 === goal) { fin.push(p.id); t.set(p.id, Math.round((performance.now() - t0) * speed / 10) / 100); g.pad(p, wait(`${es(t.get(p.id).toFixed(2))} s`, `${fin.length}.º en acabar`, { ok: true })); }
      }, tick: (dt) => { time += dt; if (dirty) { dirty = false; view.pos = Object.fromEntries(pos); g.tvRt({ k: 'pos', pos: view.pos, fin }); } if (fin.length && grace === null) grace = 12; if (grace !== null) grace -= dt; return g.online.every((p) => !pos.has(p.id) || fin.includes(p.id)) || (grace !== null && grace < 0); } });
      const by = (id) => g.players.find((p) => p.id === id), rest = g.active.filter((p) => pos.get(p.id) && !fin.includes(p.id)); g.awardRank([...fin.map((id) => [by(id)]), ...rankBy(rest, (p) => -pos.get(p.id))]); await g.wait(1000);
      if (fin.length) { const s = t.get(fin[0]); await g.record(by(fin[0]), Math.round(goal / s * 100) / 100, 'teclas por segundo'); } await g.board(3800);
    }
  },
};

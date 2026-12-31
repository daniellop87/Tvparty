// El bingo de bolas, con el presentador de maestro de ceremonias: canta cada número con su mote, regaña a quien
// se despista y, cada pocas bolas, para el bombo y se mete con alguien por su nombre.
import { shuffle, sample, int } from '../stage.js';
import { NICK, call } from '../content/bingo.js';

const ROWS = [[0, 1, 2], [3, 4, 5], [6, 7, 8]], on = (p) => p.connected && !p.gone;
export const balls = {
  id: 'balls', name: 'Bingo', min: 1, tag: 'Suerte', kids: true,
  pitch: 'El de toda la vida, con un presentador que no se calla ni debajo del bombo.',
  how: ['Tu móvil es el cartón: nueve números. Cuando salga uno tuyo, táchalo.', 'Al completar una fila, grita línea con el botón. Al llenarlo todo, ¡bingo! Si no lo cantas, no vale.', 'Cada pocas bolas el presentador para el bombo: cajas, regalos y cambios de cartón.'],
  async run(g) {
    const host = g.room.host, H = (k, v, prio = 2) => host.say(k, v, prio), sp = g.room.speed, pool = shuffle(Array.from({ length: 90 }, (_, i) => i + 1)).slice(0, g.len(28, 34, 40));
    const st = new Map(g.active.map((p) => [p, { p, cells: shuffle([...pool]).slice(0, 9).sort((a, b) => a - b), got: [], lock: 0, near: false }])), all = [...st.values()], live = () => all.filter((s) => on(s.p)), out = [];
    let line = null, win = null, gold = 0, bet = null, stamp = null, t = 0;
    const cards = () => Object.fromEntries(all.map((s) => [s.p.id, s.cells.map((_, i) => (s.got.includes(i) ? 1 : 0)).join('')]));
    const row = (s) => ROWS.some((r) => r.every((i) => s.got.includes(i))), pad = (s) => { if (st.has(s.p)) g.pad(s.p, { type: 'balls', cells: s.cells, got: [...s.got], line: !!line }); }, pads = () => all.forEach(pad);
    const keep = (s) => { if (s.p.view?.type === 'balls') s.p.view.got = [...s.got]; }; // quien vuelve encuentra su cartón como estaba
    const near = (s) => { if (!s.near && s.got.length === 8 && all.length > 1) { s.near = true; H('bnear', { a: s.p.name }); } };
    /** Tacha de regalo un número que aún no tenga. */
    const gift = (s) => { const l = s.cells.map((_, i) => i).filter((i) => !s.got.includes(i)); if (l.length < 2) return false; s.got.push(sample(l)); return true; };
    const input = (p, v) => {
      const s = st.get(p); if (!s || win || Date.now() < s.lock) return;
      if (v === 'shout') {
        if (!line && row(s)) { line = p; g.award(p, 300); H('linea', { a: p.name }); for (const q of all) { if (q.p.view?.type === 'balls') q.p.view.line = true; g.padRt(q.p, { k: 'line', me: q === s, name: p.name }); } return g.tvRt({ k: 'line', id: p.id }); }
        if (s.got.length === 9) { win = p; g.award(p, 1000); return g.tvRt({ k: 'bingo', id: p.id }); }
        const ms = 3500 / sp; s.lock = Date.now() + ms; g.award(p, -60); g.padRt(p, { k: 'lie', ms }); g.tvRt({ k: 'lie', id: p.id }); if (Date.now() - (stamp || 0) > 5000 / sp) { stamp = Date.now(); H('bfalse', { a: p.name }); } return;
      }
      if (!Number.isInteger(v) || v < 0 || v > 8 || s.got.includes(v)) return;
      const n = s.cells[v]; if (!out.includes(n)) { const ms = 2000 / sp; s.lock = Date.now() + ms; g.award(p, -20); return g.padRt(p, { k: 'no', i: v, ms }); }
      s.got.push(v); keep(s); g.award(p, n === gold ? 150 : 20); g.padRt(p, { k: 'yes', i: v, gold: n === gold || undefined }); g.tvRt({ k: 'mark', id: p.id, i: v }); near(s);
    };
    const by = (id) => all.find((s) => s.p.id === id), rank = () => live().sort((a, b) => b.got.length - a.got.length), calm = async () => { const left = Math.min(5000 / sp, host.until - Date.now()); if (left > 0) await g.wait(left * sp); };
    // ---------- el presentador para el bombo ----------
    const stops = {
      async swap() {
        const l = rank(), a = l[0], b = l.at(-1); if (l.length < 2 || a.got.length - b.got.length < 1) return false; H('bswap', { a: a.p.name, b: b.p.name });
        [a.cells, b.cells] = [b.cells, a.cells]; [a.got, b.got] = [b.got, a.got]; a.near = b.near = false;
        await g.show({ type: 'big', hush: true, ids: [a.p.id, b.p.id], title: '¡Cambio de cartón!', sub: `${a.p.name} y ${b.p.name}, dadle las gracias al bombo` }, 4200, (p) => (p === a.p ? { type: 'wait', title: `Tienes el cartón de ${b.p.name}`, sub: 'Se siente', bad: true } : p === b.p ? { type: 'wait', title: `¡Tienes el cartón de ${a.p.name}!`, sub: 'De nada', ok: true } : { type: 'wait', title: 'Cambio de cartón', sub: 'Esta vez te has librado' }));
      },
      async box() {
        const l = live(); if (l.length < 2) return false; const s = by(host.who(l.map((x) => x.p.id))), prizes = shuffle(['one', 'all', 'less']); H('bbox', { a: s.p.name });
        const got = await g.ask({ ms: 11000, who: [s.p], tv: { type: 'big', hush: true, ids: [s.p.id], title: `${s.p.name}, elige una caja`, sub: 'Los demás: aconsejad, aunque sea mal' }, pad: { type: 'choice', title: 'Una caja. Sin mirar', options: ['A', 'B', 'C'].map((id, i) => ({ id, mark: i, label: `Caja ${i + 1}` })) }, check: (p, v) => 'ABC'.includes(v) && v.length === 1 && { v }, others: { type: 'wait', title: `Elige ${s.p.name}`, sub: 'Gritadle un número' } });
        const k = prizes['ABC'.indexOf(got.get(s.p.id)?.v || 'A')]; let title, sub;
        if (k === 'one') { gift(s); title = '¡Un número de regalo!'; sub = `${s.p.name} tacha uno por la cara`; } else if (k === 'all') { for (const x of l) if (x !== s) gift(x); title = 'Regalo… para los demás'; sub = `Todos tachan uno menos ${s.p.name}`; } else { const was = s.got.length; if (was) s.got.splice(int(0, was - 1), 1); s.near = false; title = 'Goma de borrar'; sub = was ? `A ${s.p.name} se le destacha un número` : `${s.p.name} no tenía nada que borrar`; }
        await g.show({ type: 'big', hush: true, ids: [s.p.id], title, sub }, 3600, { type: 'wait', title, sub, ok: k !== 'less' }); near(s);
      },
      async race() {
        H('brace', { a: live().length > 1 ? host.name(host.who(live().map((x) => x.p.id))) : null }); await g.show({ type: 'big', hush: true, art: 'balls', title: 'Un número gratis', sub: 'Para el dedo más rápido. Todavía no…' }, 3600 + int(0, 2200), { type: 'wait', title: 'Prepara el dedo', sub: 'Toca cuando cambie la pantalla' });
        const tap = new Map(); let first = 0; g.tv({ type: 'big', hush: true, art: 'balls', title: '¡Ya!', sub: 'Toca, toca, toca' }); for (const s of all) g.pad(s.p, { type: 'tap', label: '¡Mío!', art: 'balls' });
        await g.live({ ms: 5000, hz: 20, input: (p, v) => { if (v === 'tap' && !tap.has(p)) { tap.set(p, g.when(p)); first ||= Date.now(); } }, tick: () => first && Date.now() - first > 350 / sp });
        const w = [...tap].sort((a, b) => a[1] - b[1])[0]?.[0], s = w && st.get(w), ok = s && gift(s); await g.show({ type: 'big', hush: true, ...(w ? { ids: [w.id] } : { art: 'balls' }), title: w ? `¡Para ${w.name}!` : 'Se lo queda el bombo', sub: !w ? 'Nadie ha tocado' : ok ? 'Un número tachado por la cara' : 'Pero le falta tan poco que no hay regalo' }, 2800, (p) => ({ type: 'wait', title: p === w ? '¡Tuyo!' : w ? `Ha sido ${w.name}` : 'Nadie', sub: 'Vuelve el bombo', ok: p === w })); if (s) near(s);
      },
      async parity() {
        const l = live(); H('bparity', { a: l.length > 1 ? host.name(host.who(l.map((x) => x.p.id))) : null }); const got = await g.ask({ ms: 9000, tv: { type: 'big', hush: true, art: 'balls', title: '¿Par o impar?', sub: 'La próxima bola tiene la respuesta' }, pad: { type: 'choice', title: 'La próxima bola será…', options: [{ id: 'A', mark: 0, label: 'Par' }, { id: 'B', mark: 1, label: 'Impar' }] }, check: (p, v) => (v === 'A' || v === 'B') && { v } });
        bet = new Map([...got].map(([id, a]) => [id, a.v === 'A' ? 0 : 1]));
      },
    };
    const order = shuffle(['swap', 'box', 'race', 'parity']), every = 5; let k = 0; H('bhello', { a: all.length > 1 ? sample(all).p.name : null }); pads();
    for (let i = 0; i < pool.length && !win; i++) {
      if (i && i % every === 0 && !live().some((s) => s.got.length === 9)) { await calm(); for (let tries = 0; tries < 4; tries++) if ((await stops[order[k++ % 4]]()) !== false) break; await calm(); pads(); }
      const n = pool[i]; gold = i % 9 === 6 ? n : 0; out.push(n); t = 0; const has = all.filter((s) => s.cells.includes(n)), luck = bet; bet = null;
      if (gold) { H('bgold', { a: all.length > 1 ? sample(all).p.name : null }); }
      g.room.sync(); g.tv({ type: 'balls', n, nick: NICK[n - 1], gold: !!gold || undefined, i: i + 1, past: out.slice(0, -1).reverse().slice(0, 9), cards: cards(), line: line?.id, luck: luck && [...luck].filter(([, v]) => v === n % 2).map(([id]) => id) });
      if (luck) for (const [id, v] of luck) { const s = by(id), ok = v === n % 2; if (!s) continue; if (ok) g.award(s.p, 80); g.toast(s.p, ok ? '¡Acertaste! +80' : `Era ${n % 2 ? 'impar' : 'par'}`); }
      host.speak(call(n), { prio: 2, quiet: true, pieces: null }); let told = false;
      await g.live({ ms: g.kids ? 11000 : 9000, hz: 10, input, tick: (dt) => {
        t += dt; if (win) return true; if (g.kids && t > 3.5 && !told) { told = true; for (const s of has) { const c = s.cells.indexOf(n); if (!s.got.includes(c)) g.padRt(s.p, { k: 'hint', i: c }); } }
        const idle = has.every((s) => !on(s.p) || s.got.includes(s.cells.indexOf(n))), rest = Date.now() > host.until; if (live().some((s) => s.got.length === 9 || (!line && row(s)))) return t > 6; return idle ? t > 3 && rest : t > (g.kids ? 7.5 : 5) && rest;
      } });
      if (win) break; const lazy = live().filter((s) => has.includes(s) && !s.got.includes(s.cells.indexOf(n))), mute = live().find((s) => s.got.length === 9 || (!line && row(s)));
      if (mute) H('bquiet', { a: mute.p.name }, 1); else if (lazy.length && all.length > 1 && int(0, 2)) H('bsleep', { a: host.name(host.who(lazy.map((s) => s.p.id))) }, 1);
    }
    // Sin bolas, aún se puede tachar lo que falte y cantarlo.
    if (!win) { g.tv({ type: 'balls', last: true, i: pool.length, past: [...out].reverse().slice(0, 9), cards: cards(), line: line?.id }); await g.live({ ms: 9000, hz: 5, input, tick: () => !!win }); }
    if (win) H('bingo', { a: win.name }); const best = Math.max(...all.map((s) => s.got.length));
    await g.show({ type: 'balls', hush: true, over: true, win: win?.id, line: line?.id, cards: cards(), i: out.length, past: [...out].reverse().slice(0, 9) }, 6500, (p) => { const c = st.get(p)?.got.length || 0; return { type: 'wait', title: p === win ? '¡Bingo!' : `${c} de 9`, sub: p === win ? '+1000' : win ? `Bingo de ${win.name}` : 'Nadie ha cantado bingo', ok: p === win || (!win && c === best) }; });
  },
};

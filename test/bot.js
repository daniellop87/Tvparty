import WebSocket from 'ws';
import { createServer } from '../server/index.js';

import { solve } from '../server/games/boggle.js';
import { CROSS, FIVE } from '../server/content/wordplay.js';

const WORDS = CROSS.map((c) => c[0]);
const r = (n) => Math.floor(Math.random() * n);
const pick = (l) => l[Math.floor(Math.random() * l.length)];

/** Con todos los juegos abiertos, también los de otras épocas. */
export async function boot(speed, always = true) {
  const s = createServer({ speed, always });
  await new Promise((r) => s.server.listen(0, r));
  const { port } = s.server.address();
  return { ...s, port, close: () => new Promise((r) => { for (const c of s.wss.clients) c.terminate(); for (const x of s.hub.rooms.values()) x.stage?.abort(); s.server.close(r); }) };
}

export class Client {
  constructor(port) { this.port = port; this.msgs = []; this.waits = []; this.view = null; this.room = null; }
  async open(first) {
    this.ws = new WebSocket(`ws://127.0.0.1:${this.port}/ws`);
    this.ws.on('message', (d) => {
      const m = JSON.parse(d); this.msgs.push(m); if (this.msgs.length > 200) this.msgs.shift();
      if (m.t === 'view') this.view = m.v;
      if (m.t === 'room') this.room = m;
      if (m.t === 'bag') this.bag = m.list;
      if (m.t === 'joined') { this.token = m.token; this.id = m.id; }
      this.on?.(m);
      this.waits = this.waits.filter((w) => !(w.f(m) && (w.r(m), true)));
    });
    this.ws.on('close', () => { clearInterval(this.iv); this.iv = null; });
    await new Promise((r, j) => { this.ws.on('open', r); this.ws.on('error', j); });
    if (first) this.send(first);
    return this;
  }
  send(m) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(m)); }
  until(f, ms = 5000) {
    const e = new Error('tiempo agotado esperando un mensaje');
    return new Promise((r, j) => { const t = setTimeout(() => j(e), ms); this.waits.push({ f, r: (m) => { clearTimeout(t); r(m); } }); });
  }
  close() { clearInterval(this.iv); this.ws.close(); }
}

/** Jugador automático: responde a cualquier mando con entradas plausibles. */
export class Bot extends Client {
  play(ms = 60) {
    this.iv = setInterval(() => {
      const v = this.view; if (!v) return;
      if (Math.random() < 0.02 && this.room) this.send({ t: 'throw', to: pick(this.room.players).id, k: pick(['tomato', 'pie', 'slipper', 'hen', 'kiss']) });
      if (this.bag?.length && v.type === 'wait' && Math.random() < 0.2) this.send({ t: 'use', k: pick(this.bag).k, to: pick(this.room.players).id });
      const go = (x) => this.send({ t: 'in', v: x, a: v.ask });
      switch (v.type) {
        case 'choice': if (v.title === '¿Se ve y se oye el vídeo?') break; // eso lo dice la tele
          go(pick(v.options).id); break;
        case 'react': go(pick(['ja', 'love', 'wow', 'zz'])); break;
        case 'text': go('respuesta ' + pick(['azul', 'verde', 'roja', this.id])); break;
        case 'number': go(/año/.test(v.title) ? String(1960 + Math.floor(Math.random() * 65)) : String(Math.floor(Math.random() * 100))); break;
        case 'secret': go(1); break;
        case 'motion': { const f = Math.random, k = v.kind; if (k === 'draw') { this.dw = this.dw === 'down' ? 'up' : 'down'; go(this.dw === 'up' && f() < 0.8 ? (this.dw = 'down') : this.dw); } else if (k === 'swing') { if (f() < 0.12) go({ swing: f(), x: f() * 2 - 1 }); } else if (k === 'pan' || k === 'putt') { if (f() < 0.1) go({ swing: f() * 0.9, x: 0 }); else go({ x: f() * 0.6 - 0.3, y: f() * 0.4 - 0.2 }); } else if (k === 'wheel') go({ d: f() * 40 - 20 }); else if (k === 'angle') go({ lock: r(90) }); else if (k === 'dial') go({ d: f() * 360 - 180 }); else go({ x: f() * 2 - 1, y: f() * 2 - 1, z: f() * 2 - 1, e: f() * (k === 'still' ? 4 : 20) }); break; }
        case 'grape': case 'tap': case 'lyrics': if (Math.random() < 0.3) go('tap'); break;
        case 'run': this.f = this.f === 'L' ? 'R' : 'L'; go(this.f); break;
        case 'stick': go({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1 }); break;
        case 'dpad': go(pick(['U', 'D', 'L', 'R'])); break;
        case 'simon': go(Array.from({ length: v.len }, () => Math.floor(Math.random() * 4))); break;
        case 'odd': go(Math.random() < 0.5 ? v.at : 0); break;
        case 'duo': go(Math.random() < 0.8 ? 'pump' : 'bank'); break;
        case 'draw': go({ n: 1, c: '#FF5D5D', w: 14, p: Array.from({ length: 20 }, () => Math.random() * 1000) }); break;
        case 'guess': go(pick(['casa', 'perro', 'sol'])); break;
        case 'ready': go(1); break;
        case 'moles': if (!v.wait) { const now = performance.now(); if (this.mq !== v.seq) { this.mq = v.seq; this.mt = now; } const j = v.seq.findIndex((e) => (now - this.mt) / 1000 > e.t && (now - this.mt) / 1000 < e.t + e.life); if (j >= 0) go(j); } break;
        case 'stroop': case 'upto': if (this.sq !== v) { this.sq = v; this.ti = v.at; } if (!v.wait && this.ti < (v.seq || v.cells).length) { const i = this.ti++; go({ i, v: v.seq ? v.seq[i][v.seq[i][2] ? 0 : 1] : v.back ? v.cells.length - i : i + 1 }); } break;
        case 'slice': go({ a: [r(100), -5], b: [r(100), 105] }); break;
        case 'circle': { const l = []; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28, q = 30 + Math.random() * 6; l.push(50 + Math.cos(a) * q, 50 + Math.sin(a) * q); } go(l); break; }
        case 'balls': go(Math.random() < 0.06 ? 'shout' : r(9)); break;
        case 'bingo': if (Math.random() < 0.25) go(r(9)); break;
        case 'brief': if (!v.ok) go('ok'); break;
        case 'card': go(Math.random() < 0.7 ? 'ok' : 'pass'); break;
        case 'judge': if (Math.random() < 0.1) go('foul'); break;
        case 'cross': go({ id: Math.floor(Math.random() * v.words.length), w: pick(WORDS) }); break;
        case 'soup': go({ a: [r(v.S), r(v.S)], b: [r(v.S), r(v.S)] }); break;
        case 'hidden': go(pick(FIVE)); break;
        case 'letters': go(v.tiles.slice(0, 3 + r(3)).join('')); break;
        case 'boggle': {
          if (this.cells !== v.cells) { this.cells = v.cells; this.paths = [...solve(v.cells, v.S).values()].filter((p) => p.length < 7); }
          if (v.powers.length && Math.random() < 0.3) go({ use: pick(v.powers), to: pick(v.rank)[0] }); else if (Math.random() < 0.25) go({ w: Math.random() < 0.8 ? pick(this.paths) : [0, 1, 2] }); break;
        }
        case 'clue': go({ w: pick(['cosa', 'verano', 'grande', 'cocina']), n: 1 + r(v.max) }); break;
        case 'codes': { const free = v.words.map((w, i) => i).filter((i) => !v.words[i].s); go(v.stop && Math.random() < 0.1 ? 'stop' : pick(free)); break; }
        case 'wave': go(v.mode === 'clue' ? 'café' : { x: r(100), ok: Math.random() < 0.1 }); break;
        case 'beat': go(Math.round(performance.now())); break;
        case 'tutti': go({ a: v.cats.map((c, i) => (Math.random() < 0.9 ? v.letter + pick(['asa', 'ola', 'ito']) + i : 'zz')), stop: Math.random() < 0.05 ? 1 : 0 }); break;
        case 'order': go(v.items.map((i) => i.id).sort(() => Math.random() - 0.5)); break;
        case 'goal': go(r(6)); break;
        case 'hold': go(Math.random() < 0.8 ? 1 : 0); break;
        case 'pairs': go([r(v.cards.length), r(v.cards.length)]); break;
        case 'tiles': if (this.sq !== v.seq) { this.sq = v.seq; this.ti = v.at; } if (!v.wait && this.ti < v.seq.length) { go({ i: this.ti, c: v.seq[this.ti] }); this.ti++; } break;
        case 'garden': go(Array.from({ length: v.W * v.H }, (_, c) => c).filter((c) => !v.dug[c] && !v.mine?.includes(c)).sort(() => Math.random() - 0.5).slice(0, v.n)); break;
        case 'roscon': go(!v.first && Math.random() < 0.3 ? 'stay' : pick(v.free.map((f, i) => (f ? i : -1)).filter((i) => i >= 0))); break;
        case 'copy': if (!v.wait) go(Math.random() < 0.02 ? 'tell' : Math.random() < 0.75 ? 1 : 0); break;
        case 'pixels': if (!v.look) go({ i: r(v.S * v.S), c: pick(['r', 'b', 'y', '.']) }); break;
        case 'ship': if (!v.wait) go(pick(v.controls).id); break;
        case 'bomb': go({ typing: 'ca' }); go({ word: pick(['casa', 'perro', 'mapa', 'tomate', 'camino', 'pelota', 'sombrero', 'cantar']) }); break;
      }
    }, ms);
  }
}

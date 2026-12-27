import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES } from '../server/games/index.js';
import { boot, Bot, Client } from './bot.js';

// Cada juego se juega entero con bots, con el reloj acelerado, con 10 jugadores y con el mínimo.
const errors = [];
const original = console.error;
console.error = (...a) => { errors.push(a.map((x) => x?.stack || x).join(' ')); original(...a); };

describe('partidas completas con bots', { concurrency: 12 }, () => {
 for (const game of GAMES) {
  for (const n of new Set([game.max || 10, game.min])) {
    it(`${game.id} con ${n}`, { timeout: 100000 }, async () => {
      const s = await boot(25);
      try {
        const tv = await new Client(s.port).open({ t: 'tv' });
        const { code } = await tv.until((m) => m.t === 'hello');
        const bots = [];
        for (let i = 0; i < n; i++) {
          const b = await new Bot(s.port).open(); const j = b.until((m) => m.t === 'joined');
          b.send({ t: 'join', code, name: 'Bot' + i, avatar: i % 12 }); await j; b.play(60); bots.push(b);
        }
        const types = new Set(); tv.on = (m) => { if (m.t === 'view') types.add(m.v.type); };
        bots[0].send({ t: 'cmd', c: 'opts', len: 0, kids: n !== 10 });
        if (game.duo) bots[0].send({ t: 'cmd', c: 'mode', mode: 'duo' });
        bots[0].send({ t: 'cmd', c: 'select', game: game.id });
        const end = tv.until((m) => m.t === 'view' && m.v.type === 'final', 90000);
        bots[0].send({ t: 'cmd', c: 'start' });
        const { v } = await end;
        assert.equal(v.game, game.id);
        assert.equal(v.ranking.length, n);
        assert.ok(v.ranking.every((r) => Number.isFinite(r.score) && r.score >= 0));
        assert.ok(types.has('intro'));
        assert.deepEqual(errors, []);
        for (const b of bots) b.close(); tv.close();
      } finally { await s.close(); }
    });
  }
}
});

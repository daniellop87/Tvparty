/* Pantallas de los juegos de pulso, puntería y volante. Mismo trato que moves.js. */
(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, K = window.KIT, INK = ART.INK, S = window.SCENES, text = K.text, disc = K.disc, oval = K.oval, box = K.box, ring = K.ring, who = K.who, P = function (id) { return TV.P(id); };
  var OK = '#1E9E5A', NO = '#D32F2F', cut = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, es = function (x) { return String(x).replace('.', ','); }, idx = function (v, id) { return v.ids.indexOf(id); };
  function paint(c, icon, x, y, size, rot, color) { ART.paint(c, icon, x, y, size, rot || 0, { a: color || '#C98BFF', p: '#fff', g: '#D3D6E0' }); }
  function begin(root, v) { if (!v.over) K.countOver(root, v); else if (v.win) SFX.play('win'); }
  /** Reparte 160×80 en casillas iguales, lo más grandes que quepan. */
  function cells(n, ratio) {
    var best = null; for (var c = 1; c <= n; c++) { var r = Math.ceil(n / c), w = 160 / c, t = 80 / r, s = Math.min(w, t * (ratio || 1)); if (!best || s > best.s) best = { s: s, c: c, r: r, w: w, h: t }; }
    return Array.apply(null, Array(n)).map(function (_, i) { var row = Math.floor(i / best.c), last = row === best.r - 1 ? n - row * best.c : best.c, off = (160 - last * best.w) / 2; return { x: off + (i % best.c + 0.5) * best.w, y: (row + 0.5) * best.h, w: best.w, h: best.h }; });
  }
  function name(c, id, x, y, z, col) { var s = P(id).name; text(c, s.length > 11 ? s.slice(0, 10) + '…' : s, x, y, z, col || INK, 700); }
  /** Tira de jugadores sobre el lienzo: `f(id, i)` da el dato y el ánimo. */
  function strip(v, f) { var el = h('div.hudrow' + (v.ids.length > 6 ? '.many' : '')); function draw(ids) { fill(el, (ids || v.ids).map(function (id) { var d = f(id, idx(v, id)); return h('span.hud', { style: { borderColor: P(id).color } }, who(id, d[1] || ''), h('i', null, P(id).name), h('b', null, d[0])); })); } draw(); return { el: el, draw: draw }; }

  // ---------- Al volante ----------
  S.karts = function (v, root) {
    var at = v.c.map(function (q) { return q.slice(); }), to = v.c, l = v.l, fx = K.sparks(), done = {}, order = v.ids, key = '', n = v.path.length, bits = [];
    var hud = strip(v, function (id, i) { return [done[id] ? done[id] + '.º' : v.over ? '' : Math.min(v.laps, l[i] + 1) + '/' + v.laps, v.win === id ? 'love' : '']; }); if (!v.over) v.fin.forEach(function (id, i) { done[id] = i + 1; });
    var trace = function (c) { c.beginPath(); v.path.forEach(function (q) { c.lineTo(q[0], q[1]); }); c.closePath(); c.lineJoin = 'round'; };
    var b; root.appendChild(hud.el); b = K.board(root, 160, 80, function (c, dt, now) {
      c.fillStyle = '#8BD07A'; c.fillRect(0, 0, 160, 80); c.fillStyle = 'rgba(255,255,255,.13)'; for (var i = 0; i < 8; i += 2) c.fillRect(i * 20, 0, 20, 80);
      trace(c); c.lineWidth = v.w + 2.4; c.strokeStyle = '#fff'; c.stroke(); trace(c); c.setLineDash([3, 3]); c.strokeStyle = '#FF5D5D'; c.stroke(); c.setLineDash([]); trace(c); c.lineWidth = v.w; c.strokeStyle = '#4A4D5E'; c.stroke(); trace(c); c.lineWidth = 0.4; c.setLineDash([2.5, 3.5]); c.strokeStyle = 'rgba(255,255,255,.4)'; c.stroke(); c.setLineDash([]);
      var side = function (i) { var a = v.path[i], q = v.path[(i + 2) % n]; return Math.atan2(q[1] - a[1], q[0] - a[0]); };
      c.save(); c.translate(v.path[0][0], v.path[0][1]); c.rotate(side(0)); for (i = 0; i < 8; i++) for (var j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : INK; c.fillRect(j * 1.2 - 1.2, (i / 8 - 0.5) * v.w, 1.2, v.w / 8); } c.restore();
      v.boost.forEach(function (k) { c.save(); c.translate(v.path[k][0], v.path[k][1]); c.rotate(side(k)); for (i = 0; i < 3; i++) { c.beginPath(); var x = i * 2.6 - 4 + (now * 5 % 2.6); c.moveTo(x, -3.6); c.lineTo(x + 2.2, 0); c.lineTo(x, 3.6); c.lineWidth = 1.1; c.strokeStyle = '#FFC91F'; c.stroke(); } c.restore(); });
      bits = bits.filter(function (q) { q.t -= dt; if (q.t < 0) return false; disc(c, q.x, q.y, 0.6 + (0.5 - q.t) * 2.4, 'rgba(255,255,255,' + q.t + ')'); return true; });
      v.ids.map(function (id, i) { return i; }).sort(function (a, b2) { return at[a][1] - at[b2][1]; }).forEach(function (i) {
        var id = v.ids[i], q = at[i], g = to[i], k = Math.min(1, dt * 20), da = g[2] - q[2]; da = Math.atan2(Math.sin(da), Math.cos(da)); q[0] += (g[0] - q[0]) * k; q[1] += (g[1] - q[1]) * k; q[2] += da * k; if (done[id] && !v.over) c.globalAlpha = 0.45;
        if (g[3] && Math.random() < 0.7) bits.push({ x: q[0] - Math.cos(q[2]) * 2.6, y: q[1] - Math.sin(q[2]) * 2.6, t: 0.5 });
        c.save(); c.translate(q[0], q[1]); c.rotate(q[2]); c.fillStyle = 'rgba(21,21,31,.25)'; box(c, -2.7, -1.5, 5.8, 3.9, 1); c.fillStyle = INK; [[-2.1, -2.3], [1, -2.3], [-2.1, 1.3], [1, 1.3]].forEach(function (w) { box(c, w[0], w[1], 1.5, 1, 0.3); }); c.fillStyle = P(id).color; box(c, -2.8, -1.7, 5.8, 3.4, 1.2); c.fillStyle = '#fff'; box(c, 1.5, -1.1, 0.8, 2.2, 0.3); c.restore();
        ART.paintWho(c, P(id), q[0], q[1] - 1.5, 5.4, { mood: g[3] || v.win === id ? 'happy' : '' }); c.globalAlpha = 1;
      }); fx.draw(c, dt);
    }, '.wide');
    begin(root, v); return { stop: b.stop, rt: function (m) {
      if (m.k === 'f') { to = m.c; if (m.l) { l = m.l; if (m.o) order = m.o; var s = order.join() + l.join(); if (s !== key) { key = s; hud.draw(order); } } }
      if (m.k === 'turbo') { var q = at[idx(v, m.id)]; fx.add(q[0], q[1] - 4, { s: '¡Turbo!', z: 3.6, c: INK, d: 0.8 }); SFX.play('go'); }
      if (m.k === 'fin') { done[m.id] = m.n; q = at[idx(v, m.id)]; fx.add(q[0], q[1] - 4, { s: m.n + '.º', z: 8, c: INK, d: 1.4 }); SFX.play(m.n === 1 ? 'win' : 'good'); }
    } };
  };

  // ---------- Vuelta a la tortilla ----------
  S.pans = function (v, root) {
    var C = cells(v.ids.length, 0.85), n = v.n.slice(), fx = K.sparks(), s = v.ids.map(function () { return { f: 0, t: 9, d: 1, off: 0, bad: '', hop: 0 }; });
    var b = K.board(root, 160, 80, function (c, dt, now) {
      v.ids.forEach(function (id, i) {
        var q = C[i], r = Math.min(q.w * 0.31, q.h * 0.26), top = q.y - q.h / 2 + 1, base = q.y + q.h * 0.2, o = s[i], x = q.x - r * 0.16, room = base - top - r * 0.5; o.t += dt; o.off = Math.max(0, o.off - dt); o.hop = Math.max(0, o.hop - dt * 5);
        c.fillStyle = i % 2 ? '#FFF3D6' : '#FFEBC2'; c.fillRect(q.x - q.w / 2, q.y - q.h / 2, q.w, q.h); c.fillStyle = '#E8CF96'; c.fillRect(q.x - q.w / 2, q.y - q.h / 2, q.w, 1.2);
        var fly = o.t < o.d, k = o.t / o.d, y = base - r * 0.18, rot = 0; if (fly) { var up = o.stuck ? Math.min(1, k * 1.15) : 4 * k * (1 - k); y -= up * room * (o.stuck ? 1 : 0.25 + o.f * 0.72); rot = k * Math.PI * (o.stuck ? 1 : 1 + Math.round(o.f * 2) * 2); }
        var dip = o.hop * r * 0.2; c.fillStyle = INK; c.save(); c.translate(x, base + dip); c.rotate(-0.06); box(c, r * 0.8, -r * 0.05, r * 0.95, r * 0.2, r * 0.1); c.restore(); oval(c, x, base + dip, r, r * 0.3, INK); oval(c, x, base + dip - r * 0.05, r * 0.86, r * 0.21, '#3A3C4C');
        if (o.off && o.bad === 'floor') { oval(c, q.x - r * 0.6, q.y + q.h * 0.44, r * 0.62, r * 0.13, '#E5A52B'); oval(c, q.x - r * 0.6, q.y + q.h * 0.43, r * 0.5, r * 0.08, '#FFC91F'); } else if (o.off && o.bad === 'roof') { oval(c, x, top + r * 0.12, r * 0.76, r * 0.15, '#FFC91F'); for (var j = 0; j < 3; j++) { c.fillStyle = '#FFC91F'; box(c, x + (j - 1) * r * 0.36 - r * 0.05, top + r * 0.1, r * 0.1, r * (0.16 + (1.6 - o.off) * 0.16 * (j + 1) / 2), r * 0.05); } } else { c.save(); c.translate(x, y + dip); var th = Math.cos(rot); c.scale(1, 0.28 + Math.abs(Math.sin(rot)) * 0.5); disc(c, 0, r * 0.1, r * 0.74, '#D8921C'); disc(c, 0, 0, r * 0.74, th > 0 ? '#FFC91F' : '#F0AE22'); [[-0.3, -0.2], [0.25, 0.1], [-0.05, 0.35], [0.35, -0.3]].forEach(function (d) { disc(c, d[0] * r, d[1] * r, r * 0.09, '#D8921C'); }); c.restore(); }
        ART.paintWho(c, P(id), q.x - q.w * 0.5 + r * 0.55, q.y + q.h * 0.36, r * 0.72, { mood: o.off ? 'cry' : fly ? 'wow' : v.win === id ? 'love' : 'happy', look: fly ? [0, -1] : null }); name(c, id, q.x + r * 0.1, q.y + q.h * 0.42, Math.min(4.4, r * 0.3)); text(c, String(n[i]), q.x + q.w * 0.5 - r * 0.62, top + r * 0.42, r * 0.46, INK, 800);
      }); fx.draw(c, dt);
    });
    begin(root, v); return { stop: b.stop, rt: function (m) {
      var i = idx(v, m.id), o = s[i], q = C[i]; if (!o) return; if (m.k === 'up') { o.t = 0; o.d = m.ms / 1000; o.f = m.f; o.stuck = m.stuck; o.hop = 1; SFX.play('move'); }
      if (m.k === 'land') { n[i] = m.n; o.t = 9; o.bad = m.bad; o.off = m.bad ? 1.6 : 0; o.hop = 1; if (m.bad) { fx.add(q.x, q.y, { s: m.bad === 'roof' ? '¡Al techo!' : '¡Al suelo!', z: Math.min(6, q.w * 0.14), c: NO, d: 1.1 }); SFX.play('hit'); } else { fx.add(q.x, q.y - q.h * 0.05, { s: m.run > 2 ? '¡' + m.run + ' seguidas!' : '+' + m.won, z: Math.min(5.4, q.w * 0.12), c: OK, d: 0.9 }); SFX.play('good'); } }
    } };
  };

  // ---------- Minigolf ----------
  S.golf = function (v, root) {
    var at = v.b.map(function (q) { return q.slice(); }), to = v.b, H = v.hole, fx = K.sparks(), key = '', hud = strip(v, function (id, i) { var q = to[i]; return [q[4] ? 'En ' + q[3] : q[3] + '/' + v.max, q[4] ? 'happy' : q[3] >= v.max ? 'cry' : '']; }), b;
    root.appendChild(hud.el); b = K.board(root, 160, 80, function (c, dt, now) {
      c.fillStyle = '#2E9E63'; c.fillRect(0, 0, 160, 80); c.fillStyle = '#3FB676'; for (var i = 0; i < 16; i++) for (var j = i % 2; j < 8; j += 2) c.fillRect(i * 10, j * 10, 10, 10);
      (H.sand || []).forEach(function (s) { disc(c, s[0], s[1], s[2], '#F1D796'); disc(c, s[0] - 1, s[1] - 1, s[2] * 0.72, '#F8E5B4'); }); H.w.forEach(function (w) { c.fillStyle = 'rgba(21,21,31,.22)'; box(c, w[0] + 1, w[1] + 1.4, w[2], w[3], 1.6); c.fillStyle = '#B5703C'; box(c, w[0], w[1], w[2], w[3], 1.6); c.fillStyle = '#D18E55'; box(c, w[0] + 1, w[1] + 0.9, w[2] - 2, Math.max(1, w[3] - 3), 1); });
      disc(c, H.s[0], H.s[1], 1, 'rgba(255,255,255,.5)'); disc(c, H.h[0], H.h[1], 2.9, '#155E39'); disc(c, H.h[0], H.h[1], 2.4, INK); var fl = H.h[1] > 16 ? -1 : 1, fy = H.h[1] - 13; if (fl < 0) { c.strokeStyle = '#fff'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(H.h[0], H.h[1]); c.lineTo(H.h[0], fy); c.stroke(); c.fillStyle = '#FF5D5D'; c.beginPath(); c.moveTo(H.h[0], fy); c.lineTo(H.h[0] + 7, fy + 2 + Math.sin(now * 4) * 0.4); c.lineTo(H.h[0], fy + 4.4); c.fill(); } else ring(c, H.h[0], H.h[1], 4.2 + Math.sin(now * 3) * 0.6, 0.5, '#fff');
      v.ids.forEach(function (id, i) {
        var q = at[i], g = to[i], k = Math.min(1, dt * 22); q[0] += (g[0] - q[0]) * k; q[1] += (g[1] - q[1]) * k; if (g[4]) return; var col = P(id).color;
        if (g[2] !== null && !v.over && !v.wait) { q[2] = q[2] === null || q[2] === undefined ? g[2] : q[2] + (g[2] - q[2]) * Math.min(1, dt * 14); c.save(); c.translate(q[0], q[1]); c.rotate(q[2]); c.fillStyle = col; c.strokeStyle = INK; c.lineWidth = 0.35; c.beginPath(); c.moveTo(3, -0.55); c.lineTo(9, -0.55); c.lineTo(9, -1.7); c.lineTo(12.5, 0); c.lineTo(9, 1.7); c.lineTo(9, 0.55); c.lineTo(3, 0.55); c.closePath(); c.fill(); c.stroke(); c.restore(); } else q[2] = null;
        disc(c, q[0] + 0.4, q[1] + 0.6, 1.7, 'rgba(21,21,31,.3)'); disc(c, q[0], q[1], 1.7, INK); disc(c, q[0], q[1], 1.35, col); disc(c, q[0] - 0.4, q[1] - 0.45, 0.4, '#fff');
      }); fx.draw(c, dt);
    }, '.wide'); begin(root, v);
    if (v.over) root.appendChild(h('div.stampin', null, v.win && v.win.length ? h('div', null, v.win.slice(0, 5).map(function (id) { return who(id, 'love'); })) : null, h('b', null, v.win && v.win.length ? 'El mejor, en ' + v.b[idx(v, v.win[0])][3] + (v.b[idx(v, v.win[0])][3] === 1 ? ' golpe' : ' golpes') : 'El hoyo gana')));
    return { stop: b.stop, rt: function (m) {
      if (m.k === 'f') { to = m.b; var s = to.map(function (q) { return q[3] + '' + q[4]; }).join(); if (s !== key) { key = s; hud.draw(); } }
      if (m.k === 'putt') SFX.play('hit'); if (m.k === 'in') { fx.add(H.h[0], Math.max(12, H.h[1] - 4), { s: m.n === 1 ? '¡Hoyo en uno!' : '¡Dentro!', z: 6, c: '#fff', d: 1.2 }); fx.add(H.h[0], H.h[1], { r: 12, c: '#fff' }); SFX.play(m.n === 1 ? 'win' : 'good'); }
    } };
  };

  // ---------- Topos ----------
  S.moles = function (v, root) {
    var C = cells(v.ids.length), n = v.n, fx = K.sparks(), hit = v.ids.map(function () { return 0; }), bad = v.ids.map(function () { return 0; });
    var b = K.board(root, 160, 80, function (c, dt, now) {
      c.fillStyle = '#A9DD8C'; c.fillRect(0, 0, 160, 80); c.fillStyle = 'rgba(255,255,255,.16)'; for (var g = 0; g < 40; g++) oval(c, (g * 37) % 160, (g * 23) % 80, 2.4, 0.8, 'rgba(255,255,255,.2)');
      v.ids.forEach(function (id, i) {
        var q = C[i], r = Math.min(q.w * 0.34, q.h * 0.3), y = q.y + r * 0.42; hit[i] = Math.max(0, hit[i] - dt * 1.6); bad[i] = Math.max(0, bad[i] - dt * 1.4); var up = 0.82 + Math.sin(now * 2.2 + i * 1.7) * 0.12 - hit[i] * 0.75;
        oval(c, q.x, y, r * 1.12, r * 0.42, '#7A5236'); oval(c, q.x, y - r * 0.03, r * 0.94, r * 0.31, '#3F2A1E'); c.save(); c.beginPath(); c.rect(q.x - r * 1.3, y - r * 3, r * 2.6, r * 3); c.ellipse(q.x, y, r * 0.94, r * 0.3, 0, 0, Math.PI); c.clip(); ART.paintWho(c, P(id), q.x, y - r * up + r * 0.35, r * 1.75, { mood: hit[i] > 0.1 ? 'dizzy' : bad[i] ? 'cry' : v.win === id ? 'love' : 'happy' }); c.restore();
        if (hit[i] > 0.25) paint(c, 'fist', q.x + r * 0.55, y - r * 1.15 + (1 - hit[i]) * r * 0.5, r * 0.9, 0.5, '#FF5D5D'); name(c, id, q.x, y + r * 0.72, Math.min(4.4, r * 0.32)); text(c, String(n[i]), q.x + r * 0.98, y - r * 1.2, r * 0.4, INK, 800, 'rgba(255,255,255,.75)');
      }); fx.draw(c, dt);
    }); begin(root, v);
    return { stop: b.stop, rt: function (m) {
      if (m.k === 'n') n = m.n; var i, q; if (m.k === 'bonk') { i = idx(v, m.to); q = C[i]; hit[i] = 1; fx.add(q.x, q.y - q.h * 0.1, { s: '−30', z: 5, c: NO, d: 0.8 }); q = C[idx(v, m.id)]; fx.add(q.x - q.w * 0.2, q.y - q.h * 0.1, { s: '+40', z: 4.4, c: OK, d: 0.8 }); SFX.play('hit'); }
      if (m.k === 'ouch') { i = idx(v, m.id); bad[i] = 1; q = C[i]; fx.add(q.x, q.y, { s: '¡Ay!', z: 6, c: NO, d: 0.9 }); SFX.play('bad'); }
    } };
  };

  // ---------- ¡Manotazo! ----------
  var lastCard = null, lastTurn = -1;
  S.snap = function (v, root) {
    var card = function (q, cls) { return h('div.snapc' + cls, { style: { background: q[1] } }, h('span', null, ART.icon(q[0]))); }, men = {}, row = h('div.snapmen' + (v.ids.length > 7 ? '.many' : ''), null, v.ids.map(function (id, i) { return men[id] = h('div.snapman', null, who(id, v.win === id ? 'love' : ''), h('span', null, P(id).name), h('b', null, v.n[i])); })), same = v.turn === lastTurn, deck;
    if (v.over) deck = h('h1', null, 'Se acabó la baraja'); else if (!v.card) deck = h('div.snapdeck', null, h('div.snapc.back', null, ART.icon('snap'))); else deck = h('div.snapdeck', null, lastCard && v.turn === lastTurn + 1 ? card(lastCard, '.old') : null, card(v.card, same ? '' : '.fresh'));
    if (v.order) deck = h('div.snapres', null, card(v.card, '.old'), card(v.card, ''), h('ol', null, v.order.length ? v.order.map(function (o, i) { return h('li', { style: { animationDelay: i * 0.1 + 's' } }, who(o[0], i ? '' : 'love'), h('span', null, P(o[0]).name), h('b', null, es((o[1] / 1000).toFixed(2)) + ' s')); }) : h('li', null, h('span', null, 'Nadie se ha enterado'))));
    if (!v.order && v.card) { lastCard = v.card; lastTurn = v.turn; if (!same && !v.go) SFX.play('move'); } if (v.order) SFX.play(v.order.length ? 'win' : 'bad');
    fill(root, h('div.snapv', null, deck, v.over || v.left == null ? null : h('p', null, v.left ? 'Quedan ' + v.left + (v.left === 1 ? ' pareja' : ' parejas') : 'La última pareja'), row)); begin(root, v);
    return { rt: function (m) { var e = men[m.id]; if (!e) return; if (m.k === 'slap') { e.classList.add('slapped'); SFX.play('hit'); } if (m.k === 'wrong') { FX.restart(e, 'wrongly'); v.ids.forEach(function (id, i) { men[id].lastChild.textContent = m.n[i]; }); SFX.play('bad'); } } };
  };

  // ---------- Color traidor y Del 1 al 25 ----------
  S.lanes = function (v, root) {
    var els = {}, set = function (id, n, s) { var e = els[id], f = n / v.goal; e.bar.style.width = 8 + f * 92 + '%'; e.num.textContent = s ? s + ' s' : n; }, box2 = h('div.lanev' + (v.ids.length > 6 ? '.many' : ''), null, h('h1', null, v.word === 'colores' ? 'La tinta, no la palabra' : v.word === 'números' ? 'Del 1 al ' + v.goal : 'Al revés: del ' + v.goal + ' al 1'), v.ids.map(function (id) { var bar = h('i', { style: { background: P(id).color } }, who(id, v.win === id ? 'love' : '')), num = h('b'); els[id] = { bar: bar, num: num, el: h('div.lanerow', null, h('span', null, P(id).name), h('div', null, bar), num) }; return els[id].el; }));
    fill(root, box2); v.ids.forEach(function (id, i) { set(id, v.n[i], v.s && v.s[i]); }); begin(root, v);
    return { rt: function (m) { if (m.k === 'n') v.ids.forEach(function (id, i) { if (!els[id].fin) set(id, m.n[i]); }); var e = els[m.id]; if (m.k === 'slip') { FX.restart(e.el, 'wrongly'); SFX.play('bad'); } if (m.k === 'fin') { set(m.id, v.goal, es(m.s)); e.fin = true; e.el.classList.add('laned'); SFX.play('done'); } } };
  };

  // ---------- Corte perfecto ----------
  S.slice = function (v, root) {
    var svg = TP.svg('svg', { viewBox: '-12 -8 124 116', class: 'foodv' }), list = null, t = [];
    if (!v.over) { svg.appendChild(TP.food(v)); var knife = TP.svg('path', { d: 'M50 -6V106', class: 'cutline' }); svg.appendChild(knife); }
    else {
      var w = v.cuts[0], A = w && w.a, B = w && w.b, dx = w ? B[0] - A[0] : 0, dy = w ? B[1] - A[1] : 1, l = Math.sqrt(dx * dx + dy * dy) || 1; dx /= l; dy /= l;
      [1, -1].forEach(function (s, i) { var nx = -dy * s, ny = dx * s, g = TP.svg('g', { class: 'foodhalf' }); if (w) { var p = [[A[0] - dx * 300, A[1] - dy * 300], [A[0] + dx * 300, A[1] + dy * 300]], q = p.concat([[p[1][0] + nx * 300, p[1][1] + ny * 300], [p[0][0] + nx * 300, p[0][1] + ny * 300]]), cl = TP.svg('clipPath', { id: 'half' + i }); cl.appendChild(TP.svg('polygon', { points: q.join(' ') })); svg.appendChild(cl); var inn = TP.svg('g', { 'clip-path': 'url(#half' + i + ')' }); inn.appendChild(TP.food(v)); g.appendChild(inn); t.push(setTimeout(function () { g.setAttribute('style', 'transform: translate(' + nx * 4 + 'px,' + ny * 4 + 'px)'); if (!i) SFX.play('win'); }, 1500)); } else if (!i) g.appendChild(TP.food(v)); svg.appendChild(g); });
      v.cuts.slice().reverse().forEach(function (q) { var a = q.a, b = q.b, x = b[0] - a[0], y = b[1] - a[1], k = Math.sqrt(x * x + y * y) || 1; x /= k; y /= k; var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, z = q === w ? 62 : 54, e = TP.svg('path', { d: 'M' + (mx - x * z) + ' ' + (my - y * z) + 'L' + (mx + x * z) + ' ' + (my + y * z), stroke: P(q.id).color, 'stroke-width': q === w ? 2 : 1.4, 'stroke-linecap': 'round', class: 'cutdone' }); svg.appendChild(e); if (q !== w) t.push(setTimeout(function () { e.setAttribute('opacity', 0.25); }, 1500)); }); SFX.play('hit');
      list = h('ol.cutlist', null, v.cuts.map(function (q, i) { return h('li', { style: { animationDelay: 0.3 + i * 0.15 + 's' } }, who(q.id, i ? '' : 'love'), h('span', null, P(q.id).name), h('b', null, es(q.pc) + ' %'), h('small', null, '+' + q.pts)); }));
    }
    fill(root, h('div.slicev' + (v.over ? '.cutup' : ''), null, v.over ? h('div.cutleft', null, svg, h('h1', null, v.text), h('p', null, 'Había que dejar un trozo del ' + es(v.part) + ' %')) : svg, v.over ? v.cuts.length ? list : h('h1', null, 'Nadie se ha atrevido') : h('h1', null, v.text))); if (!v.over) K.countOver(root, v);
    return { stop: function () { t.forEach(clearTimeout); } };
  };

  // ---------- Círculo perfecto ----------
  S.circles = function (v, root) {
    if (!v.over) { var svg = TP.svg('svg', { viewBox: '0 0 100 100', class: 'circdemo' }); svg.appendChild(TP.svg('circle', { cx: 50, cy: 50, r: 40 })); fill(root, h('div.circv', null, svg, h('div', null, h('h1', null, v.title), h('p', null, v.sub)))); return null; }
    if (!v.list.length) { fill(root, h('div.big', null, ART.icon('circle'), h('h1', null, 'Nadie ha dibujado nada'))); return null; }
    var C = cells(v.list.length, 0.86), t = 0, dinged = false, b = K.board(root, 160, 80, function (c, dt) {
      t += dt; if (!dinged && t > 1.6) { dinged = true; SFX.play('win'); } v.list.forEach(function (o, i) {
        var q = C[i], s = Math.min(q.w * 0.94, q.h * 0.8), x0 = q.x - s / 2, y0 = q.y - q.h / 2 + q.h * 0.02, k = cut((t - i * 0.08) / 1.3, 0, 1), m = Math.max(2, Math.floor(o.d.length / 2 * k)); c.fillStyle = '#fff'; box(c, q.x - q.w * 0.47, q.y - q.h * 0.48, q.w * 0.94, q.h * 0.96, 3);
        c.beginPath(); for (var j = 0; j < m; j++) c.lineTo(x0 + o.d[j * 2] / 100 * s, y0 + o.d[j * 2 + 1] / 100 * s); c.lineWidth = s * 0.045; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = P(o.id).color; c.stroke();
        if (k >= 1) text(c, es(o.s), q.x, y0 + s * 0.5, s * 0.24, o.s > 85 ? OK : o.s < 55 ? NO : INK, 800, 'rgba(255,255,255,.9)'); var z = Math.min(q.h * 0.17, 7); ART.paintWho(c, P(o.id), q.x - q.w * 0.47 + z * 0.75, q.y + q.h * 0.38, z, { mood: k < 1 ? 'wow' : i === 0 ? 'love' : o.s < 55 ? 'cry' : '' }); name(c, o.id, q.x + z * 0.35, q.y + q.h * 0.4, Math.min(4.2, q.h * 0.09, q.w * 0.12));
      });
    }); SFX.play('go'); return { stop: b.stop };
  };

  // ---------- La grúa ----------
  var TOY = { big: ['#FF83C0', 0.21], mid: ['#4C9BFF', 0.165], gold: ['#FFC91F', 0.115] };
  S.cranes = function (v, root) {
    var C = cells(v.ids.length, 1.1), at = v.f.map(function (q) { return q.slice(); }), to = v.f, toys = v.toys, n = v.n.slice(), fx = K.sparks(), glad = {}, sad = {};
    var b = K.board(root, 160, 80, function (c, dt, now) {
      v.ids.forEach(function (id, i) {
        var q = C[i], w = Math.min(q.w * 0.94, q.h * 1.35), H = q.h * 0.94, x0 = q.x - w / 2, y0 = q.y - H / 2, top = y0 + H * 0.13, floor = y0 + H * 0.8, g = to[i], a = at[i], k = Math.min(1, dt * 24), m = P(id); a[0] += (g[0] - a[0]) * k; a[1] += (g[1] - a[1]) * k; glad[id] = Math.max(0, (glad[id] || 0) - dt); sad[id] = Math.max(0, (sad[id] || 0) - dt);
        c.fillStyle = m.color; box(c, x0, y0, w, H, 2.4); c.fillStyle = '#EAF5FF'; box(c, x0 + w * 0.03, top, w * 0.94, floor - top + H * 0.02, 1.2); c.fillStyle = '#C9DDF0'; c.fillRect(x0 + w * 0.03, floor - H * 0.03, w * 0.94, H * 0.05); c.fillStyle = '#fff'; box(c, x0 + w * 0.03, floor + H * 0.035, w * 0.94, H * 0.145, 1.2);
        var X = function (x) { return x0 + w * (0.05 + x * 0.9); }, doll = function (kind, x, y, r) { var s = TOY[kind][1] * w; paint(c, 'plush', x, y - s / 2, s, r || 0, TOY[kind][0]); if (kind === 'gold') ring(c, x, y - s / 2, s * (0.62 + Math.sin(now * 5) * 0.04), 0.25, '#E0A000'); };
        toys[i].forEach(function (o, j) { if (g[2] !== j) doll(o[1], X(o[0]), floor, 0); }); var cx = X(a[0]), deep = floor - top - w * 0.12, cy = top + w * 0.05 + a[1] * deep, held = g[2] >= 0 && toys[i][g[2]]; c.fillStyle = INK; c.fillRect(x0 + w * 0.03, top, w * 0.94, 0.7); c.fillRect(cx - 0.25, top, 0.5, cy - top); if (held) doll(held[1], cx, cy + w * (0.04 + TOY[held[1]][1]), Math.sin(now * 14) * 0.1);
        c.save(); c.translate(cx, cy); c.strokeStyle = INK; c.lineWidth = w * 0.014; c.lineCap = 'round'; c.lineJoin = 'round'; var op = held || a[1] < 0.02 && g[1] === 0 ? 0.05 : 0.075; [-1, 1].forEach(function (s) { c.beginPath(); c.moveTo(0, 0); c.lineTo(s * w * op, w * 0.045); c.lineTo(s * w * op * 0.7, w * 0.1); c.stroke(); }); c.fillStyle = INK; box(c, -w * 0.03, -w * 0.025, w * 0.06, w * 0.04, w * 0.01); c.restore();
        var z = H * 0.17; ART.paintWho(c, m, x0 + z * 0.75, y0 + H * 0.905, z, { mood: glad[id] ? 'love' : sad[id] ? 'cry' : v.win === id ? 'love' : '' }); name(c, id, q.x + z * 0.35, y0 + H * 0.915, Math.min(4.2, H * 0.085, w * 0.12)); text(c, String(n[i]), x0 + w * 0.5, y0 + H * 0.07, Math.min(5, H * 0.115), INK, 800);
      }); fx.draw(c, dt);
    }); begin(root, v);
    return { stop: b.stop, rt: function (m) { if (m.k === 'f') { to = m.f; return; } var i = m.i, q = C[i]; if (m.k === 'drop') SFX.play('move'); if (m.k === 'slip') { toys[i] = m.toys; sad[m.id] = 1.4; fx.add(q.x, q.y, { s: '¡Se cae!', z: Math.min(6, q.w * 0.14), c: NO, d: 0.9 }); SFX.play('bad'); } if (m.k === 'got') { toys[i] = m.toys; n[i] = m.n; glad[m.id] = 1.4; fx.add(q.x, q.y - q.h * 0.15, { s: m.toy === 'gold' ? '¡El dorado!' : '¡Tuyo!', z: Math.min(6, q.w * 0.14), c: OK, d: 0.9 }); SFX.play(m.toy === 'gold' ? 'win' : 'good'); } } };
  };

  // ---------- Alunizaje ----------
  var SKY = [['#1E2140', '#D9DCE6', '#B4B8C8'], ['#5A2437', '#E58A55', '#C46B3B'], ['#3A2A5E', '#E8C08A', '#C99A62'], ['#5E1414', '#FFB52E', '#F08A12']];
  S.moon = function (v, root) {
    var at = v.f.map(function (q) { return q.slice(); }), to = v.f, end = Object.assign({}, v.end), fx = K.sparks(), N = v.ids.length, w = Math.min(32, 160 / N), x0 = 80 - (N - 1) * w / 2, sky = SKY[v.i], G = 66, s = Math.min(13, w * 0.62), when = {};
    var b = K.board(root, 160, 80, function (c, dt, now) {
      c.fillStyle = sky[0]; c.fillRect(0, 0, 160, 80); for (var i = 0; i < 46; i++) disc(c, (i * 47.3) % 160, (i * 29.7) % 62, 0.25 + (i % 3) * 0.13 + Math.sin(now * 2 + i) * 0.08, 'rgba(255,255,255,.75)'); c.fillStyle = sky[2]; c.beginPath(); c.moveTo(0, 80); for (i = 0; i <= 160; i += 8) c.lineTo(i, G - 2 - Math.abs(Math.sin(i * 0.09)) * 5); c.lineTo(160, 80); c.fill(); c.fillStyle = sky[1]; c.fillRect(0, G, 160, 14); for (i = 0; i < 9; i++) oval(c, 8 + i * 18.6, G + 5 + (i % 3) * 3, 3, 0.8, sky[2]);
      text(c, v.world, 80, 6, 4.4, 'rgba(255,255,255,.8)', 700);
      v.ids.forEach(function (id, i) {
        var a = at[i], g = to[i], k = Math.min(1, dt * 22), x = x0 + i * w, e = end[id]; a[0] += (g[0] - a[0]) * k; a[1] = g[1]; var y = G - s * 0.42 - a[0] / 100 * (G - s * 0.42 - 11), fast = -g[1], col = P(id).color, bad = fast > v.limit; if (e && !when[id]) when[id] = now; var since = e ? now - when[id] : 0;
        if (!e) { c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x - w * 0.06, 11, w * 0.12, G - 11); }
        if (e === 'boom') { oval(c, x, G + 0.6, s * 0.7, s * 0.16, INK); for (var j = 0; j < 4; j++) disc(c, x + Math.sin(j * 2.1) * s * 0.3, G - 2 - (now * 3 + j * 2.5) % 9, 1 + (now * 3 + j * 2.5) % 9 * 0.18, 'rgba(120,120,135,.35)'); ART.paintWho(c, P(id), x, G - s * 0.3, s * 0.62, { mood: 'dizzy' }); }
        else { if (g[3]) { c.fillStyle = '#FFC91F'; c.beginPath(); c.moveTo(x - s * 0.13, y + s * 0.4); c.lineTo(x + s * 0.13, y + s * 0.4); c.lineTo(x, y + s * (0.8 + Math.random() * 0.4)); c.fill(); } paint(c, 'pod', x, y, s, 0, col); disc(c, x, y - s * 0.13, s * 0.19, '#fff'); ART.paintWho(c, P(id), x, y - s * 0.13, s * 0.34, { mood: e ? 'happy' : bad ? 'wow' : '' }); if (e) { var fh = Math.min(1, since * 2) * s * 0.75, fx0 = x + s * 0.58; c.fillStyle = '#fff'; c.fillRect(fx0, G - fh, 0.4, fh); c.fillStyle = col; c.fillRect(fx0 + 0.4, G - fh, s * 0.3, s * 0.2); } }
        if (!e) { var bx = x - s * 0.72, bh = 14, by = cut(y - 7, 11, G - 16); c.fillStyle = 'rgba(255,255,255,.22)'; box(c, bx - 0.6, by, 1.2, bh, 0.6); var f = cut(fast / v.limit / 2, 0, 1) * bh; c.fillStyle = bad ? '#FF5D5D' : '#4BE08A'; box(c, bx - 0.6, by + bh - f, 1.2, f, 0.6); c.fillStyle = '#fff'; c.fillRect(bx - 1, by + bh / 2 - 0.15, 2, 0.3); }
        c.fillStyle = 'rgba(21,21,31,.25)'; box(c, x - w * 0.36, 73.6, w * 0.72, 1.3, 0.6); c.fillStyle = INK; box(c, x - w * 0.36, 73.6, w * 0.72 * g[2], 1.3, 0.6); name(c, id, x, 77.6, Math.min(3.4, w * 0.155)); if (v.pts) text(c, v.pts[id] ? '+' + v.pts[id] : 'Cráter', x, G - s * 1.15, Math.min(5, w * 0.26), v.win === id ? '#FFC91F' : '#fff', 800);
      }); fx.draw(c, dt);
    }); begin(root, v);
    return { stop: b.stop, rt: function (m) { if (m.k === 'f') to = m.f; if (m.k === 'down') { end[m.id] = m.end; var x = x0 + idx(v, m.id) * w; if (m.end === 'boom') { fx.add(x, G, { r: 14, c: '#FFC91F', d: 0.7 }); fx.add(x, G - 8, { s: '¡Bum!', z: 6, c: '#FFC91F', d: 1 }); SFX.play('boom'); } else { fx.add(x, G - 12, { s: '¡Posada!', z: Math.min(4.6, w * 0.24), c: '#fff', d: 1 }); SFX.play('good'); } } } };
  };
})();

/* Pantallas de los juegos de movimiento. Mismo trato que scenes.js: vista y contenedor, y devuelve { rt, stop }. */
(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, K = window.KIT, INK = ART.INK, S = window.SCENES, text = K.text, disc = K.disc, oval = K.oval, box = K.box, ring = K.ring, who = K.who, P = function (id) { return TV.P(id); };
  var OK = '#1E9E5A', NO = '#D32F2F', cut = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  /** Icono en el lienzo con su color de acento. */
  function paint(c, icon, x, y, size, rot, color) { ART.paint(c, icon, x, y, size, rot, { a: color || '#4FC3A1', p: '#fff', g: '#D3D6E0' }); }
  /** La cuenta atrás, salvo en la pantalla del resultado. */
  function begin(root, v) { if (!v.over) K.countOver(root, v); }
  /** Reparte el lienzo de 160×80 en casillas lo más grandes posible. */
  function cells(n, ratio) {
    var best = null; for (var c = 1; c <= n; c++) { var r = Math.ceil(n / c), w = 160 / c, t = 80 / r, s = Math.min(w, t * (ratio || 1)); if (!best || s > best.s) best = { s: s, c: c, r: r, w: w, h: t }; }
    return Array.apply(null, Array(n)).map(function (_, i) { var row = Math.floor(i / best.c), last = row === best.r - 1 ? n - row * best.c : best.c, off = (160 - last * best.w) / 2; return { x: off + (i % best.c + 0.5) * best.w, y: (row + 0.5) * best.h, w: best.w, h: best.h }; });
  }
  var idx = function (v, id) { return v.ids.indexOf(id); }, name = function (c, id, x, y, z, col) { var s = P(id).name; text(c, s.length > 11 ? s.slice(0, 10) + '…' : s, x, y, z, col || INK, 700); };
  var lives = function (n, max) { return h('span.mlives', null, Array.apply(null, Array(max)).map(function (_, i) { return h('i' + (i < n ? '.on' : '')); })); };

  S.trays = function (v, root) {
    var at = v.at.map(function (a) { return a.slice(); }), to = v.at, wave = v.wave, out = {}, fx = K.sparks(), C = cells(v.ids.length); v.out.forEach(function (id) { out[id] = 1; });
    var b = K.board(root, 160, 80, function (c, dt, now) {
      c.fillStyle = '#CDEBF7'; c.fillRect(0, 0, 160, 80); c.fillStyle = 'rgba(255,255,255,.5)'; for (var w = 0; w < 5; w++) { c.beginPath(); for (var x = 0; x <= 160; x += 4) c.lineTo(x, 12 + w * 16 + Math.sin(x / 12 + now * 1.6 + w) * (1.5 + Math.abs(wave[0]) * 3)); c.lineTo(160, 14 + w * 16); c.lineTo(0, 14 + w * 16); c.fill(); }
      v.ids.forEach(function (id, i) {
        var q = C[i], r = Math.min(q.w, q.h) * 0.36, cx = q.x + wave[0] * r * 0.16, cy = q.y - r * 0.12 + wave[1] * r * 0.16, k = Math.min(1, dt * 24); at[i][0] += (to[i][0] - at[i][0]) * k; at[i][1] += (to[i][1] - at[i][1]) * k; var d = Math.sqrt(at[i][0] * at[i][0] + at[i][1] * at[i][1]);
        oval(c, q.x, cy + r * 0.24, r, r * 0.96, 'rgba(21,21,31,.14)'); disc(c, cx, cy, r, out[id] ? '#B9BDC9' : '#fff'); ring(c, cx, cy, r * 0.94, r * 0.07, out[id] ? '#9AA0B0' : d > 0.7 ? NO : P(id).color);
        if (out[id]) { paint(c, 'broken', cx, cy, r * 0.8, 0); ART.paintWho(c, P(id), cx + r * 0.8, cy + r * 0.7, r * 0.7, { mood: 'cry' }); } else { paint(c, 'waiter', cx + at[i][0] * r * 0.86, cy + at[i][1] * r * 0.86, r * 0.78, at[i][0] * 0.25, P(id).color); ART.paintWho(c, P(id), cx + r * 0.8, cy + r * 0.7, r * 0.7, { mood: d > 0.65 ? 'wow' : v.win === id ? 'happy' : '' }); }
        name(c, id, q.x - r * 0.15, q.y + r * 1.13, Math.min(4.2, r * 0.24));
      }); fx.draw(c, dt);
    });
    begin(root, v); if (v.win) SFX.play('win');
    return { stop: b.stop, rt: function (m) { if (m.k === 's') { to = m.at; wave = m.w; } if (m.k === 'out') { out[m.id] = 1; var q = C[idx(v, m.id)]; fx.add(q.x, q.y, { s: '¡Crash!', z: 6, c: NO, d: 1 }); fx.add(q.x, q.y, { r: 16, c: NO }); SFX.play('hit'); } } };
  };

  S.bottles = function (v, root) {
    var f = v.f.slice(), to = v.f, e = v.ids.map(function () { return 0; }), n = v.ids.length, w = Math.min(26, 156 / n), x0 = 80 - (n - 1) * w / 2, t = 0, popped = false, hi = v.h ? Math.max.apply(null, v.h.concat(1)) : 1, bub = [];
    var b = K.board(root, 160, 80, function (c, dt, now) {
      c.fillStyle = v.pop ? '#BEE3FF' : '#FFE9A8'; c.fillRect(0, 0, 160, 80); c.fillStyle = v.pop ? '#7CC98F' : '#F3C95B'; c.fillRect(0, 72, 160, 8); t += dt;
      if (v.pop && !popped && t > 0.5) { popped = true; SFX.play('boom'); }
      v.ids.forEach(function (id, i) {
        f[i] += (to[i] - f[i]) * Math.min(1, dt * 8); var x = x0 + i * w, sh = v.pop ? 0 : Math.min(1, e[i] / 18), s = Math.min(w * 1.15, v.pop ? 17 : 34), y = (v.pop ? 72 : 60) - s / 2, rot = Math.sin(now * 38 + i) * sh * 0.32;
        if (v.pop && popped) { var k = Math.min(1, (t - 0.5) / 1.7), up = 1 - Math.pow(1 - k, 3), top = y - s * 0.5 - up * v.h[i] / hi * 38; c.strokeStyle = '#fff'; c.lineWidth = s * 0.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y - s * 0.4); c.lineTo(x, top + 2); c.stroke(); box(c, x - s * 0.1, top - s * 0.12, s * 0.2, s * 0.2, 0.6); c.fillStyle = INK; box(c, x - s * 0.1, top - s * 0.12, s * 0.2, s * 0.2, 0.6); text(c, String(Math.round(v.h[i] * up * 10) / 10).replace('.', ',') + ' m', x, top - s * 0.34, Math.min(4.6, w * 0.26), INK, 800, 'rgba(255,255,255,.8)'); }
        paint(c, 'bottle', x, y, s, rot, P(id).color);
        if (!v.pop) { var lv = Math.min(1, f[i] / 230); c.fillStyle = 'rgba(21,21,31,.14)'; box(c, x - w * 0.36, 5, w * 0.72, 4, 2); c.fillStyle = P(id).color; box(c, x - w * 0.36, 5, w * 0.72 * Math.max(0.06, lv), 4, 2); ART.paintWho(c, P(id), x, 21, Math.min(14, w * 0.8), { mood: sh > 0.6 ? 'angry' : '', rot: rot * 0.6 }); if (sh > 0.2 && Math.random() < dt * 14) bub.push({ x: x, y: y, vx: (Math.random() - 0.5) * 24, vy: -14 - Math.random() * 20, t: 0 }); name(c, id, x, 76.4, Math.min(3.8, w * 0.22)); } else { name(c, id, x, 76.4, Math.min(3.8, w * 0.22)); }
      });
      bub = bub.filter(function (q) { q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 40 * dt; disc(c, q.x, q.y, 1.4 * (1 - q.t), '#fff'); return q.t < 0.9; });
      if (!v.pop) text(c, v.text, 80, 66.5, 6.4, INK, 800, 'rgba(255,255,255,.75)');
    });
    begin(root, v); return { stop: b.stop, rt: function (m) { if (m.k === 's') { to = m.f; e = m.e; } } };
  };

  S.safes = function (v, root) {
    var d = v.d.slice(), to = v.d, k = v.k.slice(), done = v.done.slice(), fx = K.sparks(), C = cells(v.ids.length);
    var b = K.board(root, 160, 80, function (c, dt, now) {
      c.fillStyle = '#2B2D3F'; c.fillRect(0, 0, 160, 80);
      v.ids.forEach(function (id, i) {
        var q = C[i], s = Math.min(q.w, q.h) * 0.74, x = q.x, y = q.y - s * 0.08, open = done.indexOf(id) >= 0; d[i] += (to[i] - d[i]) * Math.min(1, dt * 12);
        c.fillStyle = open ? '#FFE27A' : '#4A4E68'; box(c, x - s / 2, y - s / 2, s, s, s * 0.1); c.fillStyle = open ? '#FFC91F' : '#5F6484'; box(c, x - s * 0.44, y - s * 0.44, s * 0.88, s * 0.88, s * 0.07);
        if (open) { paint(c, 'crown', x, y - s * 0.1, s * 0.4, Math.sin(now * 3) * 0.1); text(c, done.indexOf(id) + 1 + '.º', x, y + s * 0.27, s * 0.17, INK, 800); }
        else { c.save(); c.translate(x, y); c.rotate(d[i] * Math.PI / 180); disc(c, 0, 0, s * 0.29, P(id).color); c.fillStyle = INK; for (var t = 0; t < 12; t++) { c.rotate(Math.PI / 6); c.fillRect(-0.25, -s * 0.28, 0.5, s * (t % 3 ? 0.035 : 0.06)); } box(c, -s * 0.035, -s * 0.22, s * 0.07, s * 0.44, 0.5); box(c, -s * 0.22, -s * 0.035, s * 0.44, s * 0.07, 0.5); c.restore(); for (t = 0; t < 3; t++) disc(c, x + (t - 1) * s * 0.13, y - s * 0.375, s * 0.038, t < k[i] ? '#5CFFB1' : '#2B2D3F'); }
        ART.paintWho(c, P(id), x - s * 0.44, y + s * 0.42, s * 0.3, { mood: open ? 'happy' : '', look: [Math.sin(d[i] / 40), 0] }); name(c, id, x + s * 0.05, y + s * 0.6, Math.min(4, s * 0.12), '#fff');
      }); fx.draw(c, dt);
    });
    begin(root, v); return { stop: b.stop, rt: function (m) { if (m.k === 's') to = m.d; if (m.k === 'lock') { k[idx(v, m.id)] = m.n; var q = C[idx(v, m.id)]; fx.add(q.x, q.y, { s: '¡Clac!', z: 5, c: '#5CFFB1', d: 0.8 }); SFX.play('hit'); } if (m.k === 'open') { done.push(m.id); q = C[idx(v, m.id)]; fx.add(q.x, q.y, { r: 22, c: '#FFC91F', d: 0.7 }); SFX.play(m.n === 1 ? 'win' : 'goal'); } } };
  };

  /** El pulso de cada persona, dibujado como en un osciloscopio. */
  S.tremor = function (v, root) {
    var n = v.ids.length, H = 68 / n, e = v.e, hp = v.hp, lim = 1, out = {}, tr = v.ids.map(function () { return []; }), acc = 0, side = 1, title = h('h1', null, v.over ? 'Fin del pulso' : v.text), top = h('div.mtop', null, title);
    root.appendChild(top); hp.forEach(function (x, i) { if (!x) out[v.ids[i]] = 1; });
    var b = K.board(root, 160, 68, function (c, dt) {
      c.fillStyle = '#0F1720'; c.fillRect(0, 0, 160, 68); c.strokeStyle = 'rgba(120,255,190,.09)'; c.lineWidth = 0.2; for (var g = 0; g <= 160; g += 8) { c.beginPath(); c.moveTo(g, 0); c.lineTo(g, 68); c.stroke(); }
      acc += dt; while (acc > 0.05) { acc -= 0.05; side = -side; tr.forEach(function (l, i) { l.push(out[v.ids[i]] ? 0 : side * e[i] * (0.7 + Math.random() * 0.3)); if (l.length > 104) l.shift(); }); }
      v.ids.forEach(function (id, i) {
        var y = H * (i + 0.5), a = H * 0.42, u = a / 3; c.fillStyle = 'rgba(255,93,93,.07)'; c.fillRect(24, y - a, 104, a - lim * u); c.fillRect(24, y + lim * u, 104, a - lim * u); c.strokeStyle = out[id] ? '#4A5568' : P(id).color; c.lineWidth = Math.min(0.9, H * 0.07); c.lineJoin = 'round'; c.beginPath(); tr[i].forEach(function (z, k) { c.lineTo(128 - (tr[i].length - 1 - k), y + cut(z * u, -a, a)); }); c.stroke();
        var s = Math.min(13, H * 0.86); ART.paintWho(c, P(id), 9, y, s, { mood: out[id] ? 'cry' : v.win === id ? 'happy' : e[i] > lim ? 'nervous' : '', rot: out[id] ? 0 : (Math.random() - 0.5) * Math.min(0.3, e[i] * 0.06) });
        c.fillStyle = 'rgba(255,255,255,.14)'; box(c, 133, y - 1.3, 22, 2.6, 1.3); if (hp[i] > 0) { c.fillStyle = hp[i] > 50 ? '#5CFFB1' : hp[i] > 25 ? '#FFC91F' : '#FF5D5D'; box(c, 133, y - 1.3, Math.max(2, 22 * hp[i] / 100), 2.6, 1.3); } if (H > 8) name(c, id, 144, y - H * 0.24, Math.min(3.4, H * 0.24), '#fff');
      });
    });
    begin(root, v); if (v.win) SFX.play('win');
    return { stop: b.stop, rt: function (m) { if (m.k === 's') { e = m.e; hp = m.hp; lim = m.lim; } if (m.k === 'ask') { title.textContent = m.m; FX.restart(title, 'popin'); SFX.play('go'); } if (m.k === 'out') { out[m.id] = 1; SFX.play('bad'); ART.feel(m.id, 'cry', 2500); } } };
  };

  // La misma cuenta que server/games/motion.js
  function bend(w, t) { var f = cut(t / 3, 0, 1); return f * (Math.sin(t * w[0] + w[1]) * 0.45 + Math.sin(t * w[2] + w[3]) * 0.3); }
  function gap(t, kids) { return Math.max(kids ? 0.24 : 0.15, (kids ? 0.42 : 0.34) - t * 0.005); }
  S.wire = function (v, root) {
    var n = v.ids.length, w = 160 / n, x = v.x.slice(), to = v.x, hits = v.hits.slice(), at = v.at, real = v.at, zap = {}, fx = K.sparks(), half = Math.min(w * 0.42, 34);
    var b = K.board(root, 160, 80, function (c, dt, now) {
      if (!v.count && !v.over) { at += dt; at += (real - at) * Math.min(1, dt * 5); } c.fillStyle = '#1C1E30'; c.fillRect(0, 0, 160, 80);
      v.ids.forEach(function (id, i) {
        var cx = w * (i + 0.5), Y = 56, dead = hits[i] > 4; zap[id] = Math.max(0, (zap[id] || 0) - dt); if (i % 2) { c.fillStyle = 'rgba(255,255,255,.035)'; c.fillRect(i * w, 0, w, 80); } x[i] += (to[i] - x[i]) * Math.min(1, dt * 28);
        c.strokeStyle = zap[id] ? '#FFF27A' : dead ? '#4A4E68' : '#D9DCE8'; c.lineWidth = 1.3; c.lineJoin = 'round'; c.beginPath(); for (var y = 0; y <= 80; y += 2) c.lineTo(cx + bend(v.w, Math.max(0, at + (Y - y) / 17)) * half, y); c.stroke();
        var g = gap(at, v.kids) * half, rx = cx + x[i] * half; if (!dead) { c.beginPath(); c.ellipse(rx, Y, g + 0.8, Math.max(1.4, g * 0.42), 0, 0, Math.PI * 2); c.lineWidth = 1.6; c.strokeStyle = zap[id] ? '#fff' : P(id).color; c.stroke(); if (zap[id]) for (var k = 0; k < 4; k++) { c.beginPath(); c.moveTo(rx, Y); c.lineTo(rx + (Math.random() - 0.5) * 18, Y + (Math.random() - 0.5) * 16); c.lineWidth = 0.6; c.strokeStyle = '#FFF27A'; c.stroke(); } }
        ART.paintWho(c, P(id), dead ? cx : rx, Y + Math.min(10, w * 0.4) + 1, Math.min(13, w * 0.72), { mood: dead ? 'dizzy' : zap[id] ? 'wow' : v.over && !hits[i] ? 'happy' : '', rot: zap[id] ? Math.sin(now * 60) * 0.3 : 0 }); for (k = 0; k < 5; k++) disc(c, cx + (k - 2) * Math.min(2.4, w * 0.14), 77, Math.min(0.85, w * 0.05), k < hits[i] ? '#FF5D5D' : 'rgba(255,255,255,.25)'); name(c, id, cx, 4.5, Math.min(3.8, w * 0.2), '#fff');
      }); fx.draw(c, dt);
    });
    begin(root, v); return { stop: b.stop, rt: function (m) { if (m.k === 's') { to = m.x; real = m.at; } if (m.k === 'zap') { var i = idx(v, m.id); hits[i] = m.n; zap[m.id] = 0.6; fx.add(w * (i + 0.5), 40, { s: '¡Bzzz!', z: Math.min(5, w * 0.3), c: '#FFF27A', d: 0.8 }); SFX.play('bad'); } } };
  };

  S.freeze = function (v, root) {
    var state = v.s, d = v.d, e = v.ids.map(function () { return 0; }), l = v.l.slice(), C = cells(v.ids.length, 1.2), fx = K.sparks(), flash = 0, beat = 0, seen = {}, COL = ['#FF5D7A', '#FFC91F', '#4FC3A1', '#4F9DFF', '#A583FF'];
    var tune = function () { if (v.count) return; if (state === 'stop') TV.air([], null); else if (state === 'dance') TV.air(['g:freeze', 'games'], 'freeze'); };
    var b = K.board(root, 160, 80, function (c, dt, now) {
      var stop = state === 'stop'; flash = Math.max(0, flash - dt * 2); beat += stop ? 0 : dt * 2; for (var i = 0; i < 16; i++) for (var j = 0; j < 8; j++) { c.fillStyle = COL[(i * 3 + j * 5 + Math.floor(beat)) % 5]; c.globalAlpha = stop ? 0.12 : 0.32; c.fillRect(i * 10 + 0.3, j * 10 + 0.3, 9.4, 9.4); } c.globalAlpha = 1; if (stop) { c.fillStyle = 'rgba(190,227,255,.55)'; c.fillRect(0, 0, 160, 80); }
      v.ids.forEach(function (id, k) {
        var q = C[k], s = Math.min(q.w, q.h) * 0.52, m = Math.min(1, e[k] / 12), out = !l[k]; seen[id] = Math.max(0, (seen[id] || 0) - dt); if (out) c.globalAlpha = 0.35; oval(c, q.x, q.y + s * 0.42, s * 0.42, s * 0.09, 'rgba(21,21,31,.2)');
        ART.paintWho(c, P(id), q.x + Math.sin(now * 9 + k) * m * s * 0.2, q.y - s * 0.05 - Math.abs(Math.sin(now * 11 + k)) * m * s * 0.3, s, { rot: Math.sin(now * 10 + k * 2) * m * 0.4 + (seen[id] ? Math.sin(now * 40) * 0.2 : 0), mood: out ? 'cry' : seen[id] ? 'dizzy' : v.win === id ? 'love' : stop ? 'wow' : m > 0.4 ? 'happy' : '' }); c.globalAlpha = 1;
        for (var z = 0; z < 3; z++) disc(c, q.x + (z - 1) * s * 0.16, q.y - s * 0.68, s * 0.055, z < l[k] ? '#FF5D7A' : 'rgba(21,21,31,.2)'); var nm = P(id).name; text(c, (nm.length > 10 ? nm.slice(0, 9) + '…' : nm) + '  ' + d[k], q.x, q.y + s * 0.66, Math.min(4, s * 0.2), INK, 700, 'rgba(255,255,255,.85)');
      });
      if (flash || stop) text(c, state === 'end' ? '¡Se acabó el baile!' : stop ? '¡Estatuas!' : '¡A bailar!', 80, 8, 7 + flash * 4, INK, 800, 'rgba(255,255,255,.9)'); fx.draw(c, dt);
    });
    begin(root, v); tune(); if (v.win) SFX.play('win');
    return { stop: b.stop, rt: function (m) { if (m.k === 's') { d = m.d; e = m.e; } if (m.k === 'state') { state = m.s; flash = 1; tune(); SFX.play(state === 'stop' ? 'freeze' : 'go'); } if (m.k === 'seen') { var i = idx(v, m.id); l[i] = m.l; seen[m.id] = 1; fx.add(C[i].x, C[i].y, { s: m.l ? '¡Te he visto!' : '¡Fuera!', z: 5, c: NO, d: 1.1 }); SFX.play('bad'); } } };
  };

  S.nitro = function (v, root) {
    var bomb = h('div.nbomb', null, ART.icon('nitro')), face = h('div.nface'), t1 = h('h1'), t2 = h('p'), bar = h('i'), heat = h('div.nheat', null, bar), el = h('div.nitro', null, h('div.nmid', null, face, bomb), t1, t2, heat);
    var set = function (n) { heat.style.setProperty('--h', n / 100); bar.style.width = n + '%'; bomb.style.setProperty('--h', n / 100); el.classList.toggle('hotn', n > 60); };
    var say = function (id, s, next) { fill(face, who(id, s === 'pass' ? 'wow' : 'nervous')); t1.textContent = (s === 'pass' ? 'Pasádsela a ' : 'La sujeta ') + P(id).name; t2.textContent = s === 'pass' ? 'Despacio, que quema' : next ? 'Después, ' + P(next).name : ''; FX.restart(t1, 'popin'); };
    fill(root, el); set(v.heat || 0);
    if (v.state === 'intro') { fill(face, who(v.own, 'wow')); t1.textContent = 'La bomba es el móvil de ' + P(v.own).name; t2.textContent = 'Dádselo a ' + P(v.who).name + ', con mucho cuidado'; }
    else if (v.state === 'end') { if (v.boom) { el.classList.add('boomed'); fill(face, v.out.map(function (id) { return who(id, 'dizzy'); })); t1.textContent = '¡Bum!'; t2.textContent = v.out.map(function (id) { return P(id).name; }).join(' y ') + (v.out.length > 1 ? ', la culpa es de los dos' : ', menudo pulso'); SFX.play('boom'); FX.quake(true); FX.burst(bomb, { n: 70, v: 80, colors: ['#FF5D5D', '#FFC91F', INK, '#fff'] }); } else { fill(face); t1.textContent = 'Nitro a salvo'; t2.textContent = 'Nadie ha volado por los aires'; SFX.play('win'); } }
    else say(v.who, v.state);
    return { rt: function (m) { if (m.k === 'who') { say(m.id, m.s, m.next); SFX.play(m.s === 'pass' ? 'go' : 'tick'); } if (m.k === 'h') { set(m.h); bomb.style.transform = 'rotate(' + (Math.random() - 0.5) * Math.min(30, m.e * 3 + m.h / 8) + 'deg)'; if (m.h > 60) SFX.play('tick'); } } };
  };

  S.west = function (v, root) {
    var word = h('h1', null, v.word), men = {}, el = h('div.west.s-' + v.phase, null, h('i.wsun'), word, h('div.wrow', null, v.ids.map(function (id) { var note = h('b', null, v.hits[id] != null ? v.hits[id] + ' ms' : v.early.indexOf(id) >= 0 ? 'Se adelantó' : ''), e = h('div.wman' + (v.down.indexOf(id) >= 0 ? '.down' : '') + (v.early.indexOf(id) >= 0 ? '.outw' : '') + (v.win === id ? '.winw' : ''), null, ART.icon('cowboy', 'wcow'), who(id, v.win === id ? 'happy' : v.early.indexOf(id) >= 0 ? 'cry' : v.phase === 'end' ? 'sad' : 'angry'), h('span', null, P(id).name), note); men[id] = { el: e, note: note }; return e; })));
    fill(root, el); if (v.phase === 'end') { word.textContent = v.win ? '¡' + P(v.win).name + ' desenfunda primero!' : 'Ni un disparo'; SFX.play(v.win ? 'win' : 'bad'); }
    return { rt: function (m) {
      if (m.k === 'word') { word.textContent = m.w; el.className = 'west s-' + m.s; if (m.s !== 'wait') { FX.restart(word, 'popin'); SFX.play(m.s === 'go' ? 'boom' : 'go'); } if (m.s === 'go') FX.quake(); }
      var q = men[m.id]; if (!q) return; if (m.k === 'down') { q.el.classList.toggle('down', !!m.on); if (m.on) SFX.play('move'); } if (m.k === 'early') { q.el.classList.add('outw'); q.note.textContent = 'Se adelantó'; ART.feel(m.id, 'cry', 2500); SFX.play('bad'); } if (m.k === 'hit') { q.note.textContent = m.ms + ' ms'; q.el.classList.add('shot'); FX.burst(q.el, { n: 18, v: 40 }); SFX.play('hit'); }
    } };
  };

  S.duet = function (v, root) {
    var rows = v.rows.map(function (r, i) { var bar = h('i', { style: { width: r.s + '%' } }), n = h('b', null, r.s), a = who(r.ids[0], v.over ? 'happy' : 'smile'), b = who(r.ids[1], v.over ? 'happy' : 'smile'), heart = ART.icon('r_love', 'dheart'); return { bar: bar, n: n, a: a, b: b, heart: heart, q: 0, el: h('div.drow' + (v.win && v.win.indexOf(i) >= 0 ? '.wind' : ''), null, h('div.dduo', null, a, heart, b), h('div.dinfo', null, h('span', null, P(r.ids[0]).name + ' y ' + P(r.ids[1]).name), h('div.dbar', null, bar)), n) }; }), raf;
    fill(root, h('div.duetv.d' + Math.min(5, rows.length), null, h('h1', null, v.over ? 'Así habéis bailado' : 'Moveos igual y a la vez'), h('div', null, rows.map(function (r) { return r.el; })))); begin(root, v); if (v.over) SFX.play('win');
    if (!v.over) (function loop(t) { raf = requestAnimationFrame(loop); rows.forEach(function (r, i) { var a = Math.sin((t || 0) / 170 + i) * 24 * r.q; r.a.style.transform = 'rotate(' + a + 'deg) translateY(' + -Math.abs(a) / 3 + 'px)'; r.b.style.transform = 'rotate(' + a + 'deg) translateY(' + -Math.abs(a) / 3 + 'px)'; r.heart.style.transform = 'scale(' + (0.3 + r.q) + ')'; r.heart.style.opacity = 0.2 + r.q * 0.8; }); })();
    return { stop: function () { cancelAnimationFrame(raf); }, rt: function (m) { if (m.k === 's') rows.forEach(function (r, i) { r.q = m.q[i]; r.bar.style.width = m.s[i] + '%'; r.n.textContent = m.s[i]; }); } };
  };

  S.angle = function (v, root) {
    if (!v.marks) { fill(root, h('div.big.anglev', null, h('h1.deg', null, v.deg + '°'), h('p', null, 'Tumbado, cero. De pie, noventa. A ojo.'))); return; }
    var svg = TP.svg('svg', { viewBox: '-6 -8 132 114' }), pt = function (d, r) { var a = d * Math.PI / 180; return [Math.cos(a) * r, 100 - Math.sin(a) * r]; }, line = function (d, r, c, w) { var p = pt(d, r); svg.appendChild(TP.svg('path', { d: 'M0 100L' + p[0] + ' ' + p[1], stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', fill: 'none' })); };
    svg.appendChild(TP.svg('path', { d: 'M0 0A100 100 0 0 1 100 100H0z', fill: '#fff' })); for (var i = 0; i <= 90; i += 10) { var p = pt(i, 94), q = pt(i, 100); svg.appendChild(TP.svg('path', { d: 'M' + p + 'L' + q, stroke: '#C0C4D0', 'stroke-width': 1 })); }
    v.marks.slice().reverse().forEach(function (m) { line(m[1], 86, P(m[0]).color, 2.4); }); line(v.deg, 104, INK, 3.4); SFX.play(v.marks.length && v.marks[0][1] === v.deg ? 'win' : 'good');
    fill(root, h('div.angv', null, svg, h('div', null, h('h1', null, v.deg + '°'), h('ol', null, v.marks.map(function (m, i) { var o = Math.abs(m[1] - v.deg); return h('li', { style: { animationDelay: i * 0.08 + 's' } }, who(m[0], o < 4 ? 'happy' : o > 20 ? 'dizzy' : 'smile'), h('span', null, P(m[0]).name), h('b', null, m[1] + '°'), h('small', null, o ? 'a ' + o : '¡clavado!')); })))));
  };

  S.micro = function (v, root) {
    var phone = h('div.gphone.g-' + (v.g || 'none'), null, h('i')), say = h('h1', null, v.say), bar = h('i'), men = {}, el = h('div.microv', null, h('div.gstage', null, phone), say, h('div.gbar', null, bar), h('div.grow', null, v.ids.map(function (id, i) { var l = lives(v.l[i], 3), e = h('div.gman' + (v.l[i] ? '' : '.outw') + (v.win === id ? '.okg' : ''), null, who(id, v.win === id ? 'love' : ''), h('span', null, P(id).name), v.n ? h('b', null, v.n[i]) : l); men[id] = { el: e, l: l }; return e; })));
    fill(root, el); begin(root, v); if (v.over) SFX.play('win');
    return { rt: function (m) { if (m.k === 'do') { phone.className = 'gphone g-' + m.g; say.textContent = m.m; FX.restart(say, 'popin'); bar.style.transition = 'none'; bar.style.width = '100%'; void bar.offsetWidth; bar.style.transition = 'width ' + m.ms + 'ms linear'; bar.style.width = '0%'; Object.keys(men).forEach(function (id) { men[id].el.classList.remove('okg', 'nog'); }); SFX.play('go'); } var q = men[m.id]; if (!q) return; if (m.k === 'ok') { q.el.classList.add('okg'); SFX.play('done'); } if (m.k === 'miss') { q.el.classList.add('nog'); if (!m.l) q.el.classList.add('outw'); fill(q.l, Array.prototype.slice.call(lives(m.l, 3).childNodes)); ART.feel(m.id, 'dizzy', 1200); SFX.play('bad'); } } };
  };

  var PINS = []; [0, 1, 2, 3].forEach(function (r) { for (var j = 0; j <= r; j++) PINS.push([(j - r / 2) * 0.5, r]); });
  S.bowl = function (v, root) {
    var C = cells(v.ids.length, 0.55), L = v.ids.map(function (id, i) { return { up: v.up[i].slice(), ball: null, fly: [] }; }), fx = K.sparks(), title = h('h1', null, v.text); root.appendChild(h('div.mtop', null, title));
    var b = K.board(root, 160, 80, function (c, dt) {
      c.fillStyle = '#5B3A2A'; c.fillRect(0, 0, 160, 80);
      v.ids.forEach(function (id, i) {
        var q = C[i], H = q.h * 0.94, w = Math.min(q.w * 0.6, H * 0.42), x = q.x, top = q.y - H / 2, l = L[i], u = w * 0.36, Y = function (r) { return top + H * 0.3 - r * w * 0.17; };
        c.fillStyle = '#3B2419'; box(c, x - w * 0.62, top, w * 1.24, H, 1.5); c.fillStyle = '#EBC38A'; c.fillRect(x - w / 2, top, w, H); c.fillStyle = 'rgba(160,100,50,.22)'; for (var k = 1; k < 5; k++) c.fillRect(x - w / 2 + k * w / 5, top, 0.25, H);
        for (k = 9; k >= 0; k--) if (l.up.indexOf(k) >= 0) pin(c, x + PINS[k][0] * u * 1.5, Y(PINS[k][1]), w * 0.1, 0);
        l.fly = l.fly.filter(function (f) { f.t += dt; pin(c, f.x + f.vx * f.t, f.y - 9 * f.t + 14 * f.t * f.t, w * 0.1, f.t * f.vx); return f.t < 0.8; });
        if (l.ball) { var o = l.ball; o.t += dt * (0.75 + o.f * 0.9); var p = Math.min(1, o.t), by = top + H * 0.86 - p * H * 0.62, bx = x + cut(o.x, -1.12, 1.12) * u * 1.5 * p; if (p < 1 || o.t < 1.25) { disc(c, bx, by, w * 0.12 * (1 - p * 0.25), P(id).color); disc(c, bx - w * 0.03, by - w * 0.03 + Math.sin(o.t * 30) * w * 0.03, w * 0.022, INK); } if (p >= 1 && !o.hit) { o.hit = 1; o.fall.forEach(function (k) { l.up.splice(l.up.indexOf(k), 1); l.fly.push({ x: x + PINS[k][0] * u * 1.5, y: Y(PINS[k][1]), vx: (PINS[k][0] - o.x) * 9 + (Math.random() - 0.5) * 8, t: 0 }); }); SFX.play(o.fall.length ? 'hit' : 'bad'); fx.add(x, top + H * 0.42, { s: o.fall.length === 10 ? '¡Pleno!' : o.fall.length ? String(o.fall.length) : Math.abs(o.x) > 1.05 ? 'Canaleta' : 'Nada', z: Math.min(9, w * 0.34), c: o.fall.length ? OK : NO, d: 1.4 }); if (o.fall.length === 10) SFX.play('win'); ART.feel(id, o.fall.length > 5 ? 'happy' : 'sad', 1500); } }
        ART.paintWho(c, P(id), x, top + H * 0.87, w * 0.36, {}); var s = Math.min(4, w * 0.18), out = x + w * 0.66 + s * 1.6, wide = q.w > w * 2; if (wide) { text(c, String(v.tot[i]), out + s * 0.4, top + H * 0.75, s * 1.9, '#FFD84D', 800); if (v.note) text(c, v.note[i], out + s * 0.6, top + H * 0.58, s * 0.8, '#fff', 700); } c.fillStyle = 'rgba(21,21,31,.72)'; var nw = Math.min(q.w * 0.96, P(id).name.length * s * 0.62 + s); box(c, x - nw / 2, top + H - s * 1.25, nw, s * 1.35, s * 0.4); name(c, id, x, top + H - s * 0.55, s, '#fff'); if (!wide) text(c, String(v.tot[i]), x, top + H * 0.66, s * 1.6, INK, 800);
      }); fx.draw(c, dt);
    });
    return { stop: b.stop, rt: function (m) { if (m.k === 'roll') { L[idx(v, m.id)].ball = { x: m.x, f: m.f, fall: m.fall, t: 0 }; SFX.play('move'); } } };
  };
  function pin(c, x, y, r, rot) { c.save(); c.translate(x, y); c.rotate(rot || 0); oval(c, 0, 0, r * 0.62, r, '#fff'); disc(c, 0, -r * 1.15, r * 0.42, '#fff'); c.fillStyle = '#E5484D'; c.fillRect(-r * 0.4, -r * 0.86, r * 0.8, r * 0.2); c.restore(); }

  S.katana = function (v, root) {
    var RES = { hit: '¡Tajo!', block: '¡Parada!', early: 'Al aire', slow: 'Sin atacar', none: '—' }, rows = v.rows.map(function (r, i) { var res = v.res && v.res[i], t = h('b', null, res ? RES[res] : v.state === 'ready' ? 'contra' : ''), won = res === 'hit' || res === 'early' ? 0 : res && res !== 'none' ? 1 : -1, el = h('div.krow' + (res ? '.r-' + res : ''), null, h('div.kman' + (won === 0 ? '.kw' : ''), null, who(r.ids[0], won === 0 ? 'happy' : won === 1 ? 'sad' : 'angry'), h('span', null, P(r.ids[0]).name, h('small', null, 'Ataca'))), h('div.kmid', null, ART.icon('katana', 'kblade'), t, ART.icon('shield', 'kshield')), h('div.kman' + (won === 1 ? '.kw' : ''), null, who(r.ids[1], won === 1 ? 'happy' : won === 0 ? 'dizzy' : 'wow'), h('span', null, P(r.ids[1]).name, h('small', null, 'Defiende')))); return { el: el, t: t }; });
    fill(root, h('div.katv.k' + rows.length, null, h('h1', null, v.state === 'ready' ? 'Poneos de frente' : v.state === 'end' ? 'Honor y cosquillas' : 'Cuando queráis…'), rows.map(function (r) { return r.el; })));
    return { rt: function (m) { var r = rows[m.i]; if (!r) return; if (m.k === 'swing') { r.el.classList.add('swing'); SFX.play('move'); } if (m.k === 'cut') { r.el.classList.remove('swing'); r.el.classList.add('r-' + m.res); r.t.textContent = RES[m.res]; SFX.play(m.res === 'block' ? 'star' : m.res === 'hit' ? 'hit' : 'bad'); if (m.res === 'block') FX.burst(r.t, { n: 22, colors: ['#FFC91F', '#fff'] }); var lose = v.rows[m.i].ids[m.res === 'hit' || m.res === 'early' ? 1 : 0]; ART.feel(lose, 'dizzy', 1600); } } };
  };

  S.tennis = function (v, root) {
    var ids = Object.keys(v.teams), crew = [0, 1].map(function (t) { return ids.filter(function (i) { return v.teams[i] === t; }); }), ball = null, to = v.to, side = v.side, fx = K.sparks(), swing = {}, COL = TP.TEAM;
    root.appendChild(K.versus(v.score, v.point)); var b = K.board(root, 160, 66, function (c, dt, now) {
      c.fillStyle = '#2E9E6B'; c.fillRect(0, 0, 160, 66); c.fillStyle = '#3A6FD8'; c.fillRect(14, 8, 132, 50); c.strokeStyle = '#fff'; c.lineWidth = 0.7; c.strokeRect(14, 8, 132, 50); c.strokeRect(46, 8, 68, 50); c.beginPath(); c.moveTo(46, 33); c.lineTo(114, 33); c.stroke(); c.fillStyle = '#fff'; c.fillRect(79.4, 4, 1.2, 58);
      crew.forEach(function (l, t) { l.forEach(function (id, k) { var me = id === to && !v.over && v.point == null, s = me ? 17 : Math.min(9, 50 / Math.max(1, l.length)), x = t ? me ? 133 : 153 : me ? 27 : 7, y = me ? 33 : 8 + (k + 0.5) * 50 / l.length; swing[id] = Math.max(0, (swing[id] || 0) - dt * 3); if (me) { disc(c, x, y, 12 + Math.sin(now * 8), 'rgba(255,255,255,.25)'); } paint(c, 'tennis', x + (t ? -1 : 1) * s * 0.55, y, s * 0.8, (t ? -1 : 1) * (0.4 - swing[id] * 1.8), COL && COL[t]); ART.paintWho(c, P(id), x, y, s, { mood: v.point === t ? 'happy' : v.point != null ? 'sad' : me ? 'wow' : '', look: [t ? -1 : 1, 0] }); if (me) text(c, P(id).name, x, y + 14, 4.6, '#fff', 800, 'rgba(21,21,31,.6)'); }); });
      if (ball) { ball.t += dt * 1000; var p = ball.t / ball.ms, x0 = side ? 31 : 129, x1 = side ? 129 : 31, x = x0 + (x1 - x0) * p, up = Math.sin(Math.min(1, p) * Math.PI) * 13; oval(c, x, 40, 2, 0.8, 'rgba(21,21,31,.3)'); disc(c, x, 35 - up, 2.5, '#E4F94D'); c.lineWidth = 0.5; c.strokeStyle = '#fff'; c.beginPath(); c.arc(x + 2, 35 - up, 2.2, 2, 4.2); c.stroke(); var r = Math.max(0, 1 - p); if (r < 0.7) ring(c, side ? 129 : 31, 35, 4 + r * 26, 0.8, 'rgba(255,255,255,' + (1 - r) + ')'); if (p > 1.6) ball = null; }
      if (v.point != null) text(c, v.rally > 2 ? v.rally + ' golpes' : v.miss ? 'Se le va a ' + v.miss : 'Punto', 80, 33, 8, '#fff', 800, 'rgba(21,21,31,.7)'); fx.draw(c, dt);
    });
    if (v.point != null) SFX.play('goal');
    return { stop: b.stop, rt: function (m) { if (m.k === 'fly') { ball = { t: 0, ms: m.ms }; to = m.id; side = m.side; } if (m.k === 'pock') { swing[m.id] = 1; SFX.play('hit'); fx.add(side ? 129 : 31, 22, { s: m.good ? '¡Perfecto!' : '¡Toc!', z: m.good ? 6 : 4, c: '#fff', d: 0.8 }); } } };
  };

  S.fishing = function (v, root) {
    var n = v.ids.length, w = 160 / n, F = v.ids.map(function (id, i) { return { kg: v.kg[i], s: 'wait', t: 0, m: '' }; }), fx = K.sparks(), shoal = Array.apply(null, Array(7)).map(function (_, i) { return { x: i * 25, y: 44 + (i * 13) % 30, v: 4 + i % 3 * 3, z: 5 + i % 4 * 2 }; });
    var b = K.board(root, 160, 80, function (c, dt, now) {
      c.fillStyle = '#FFE3C2'; c.fillRect(0, 0, 160, 34); disc(c, 128, 15, 8, '#FFC06B'); c.fillStyle = '#4FA9D8'; c.beginPath(); c.moveTo(0, 80); for (var x = 0; x <= 160; x += 4) c.lineTo(x, 34 + Math.sin(x / 9 + now * 1.4) * 0.8); c.lineTo(160, 80); c.fill(); c.fillStyle = 'rgba(16,60,110,.35)'; c.fillRect(0, 58, 160, 22);
      shoal.forEach(function (f) { f.x += f.v * dt; if (f.x > 172) f.x = -12; c.globalAlpha = 0.28; oval(c, f.x, f.y, f.z * 0.6, f.z * 0.26, '#0E3C66'); c.beginPath(); c.moveTo(f.x - f.z * 0.5, f.y); c.lineTo(f.x - f.z, f.y - f.z * 0.28); c.lineTo(f.x - f.z, f.y + f.z * 0.28); c.fillStyle = '#0E3C66'; c.fill(); c.globalAlpha = 1; });
      v.ids.forEach(function (id, i) {
        var f = F[i], cx = w * (i + 0.5), s = Math.min(15, w * 0.68), bob = Math.sin(now * 1.7 + i) * 0.7, dip = f.s === 'bite' ? 5 + Math.sin(now * 40) : f.s === 'nibble' ? Math.max(0, Math.sin((now - f.at) * 14)) * 1.8 : 0, y = 33 + bob; f.t += dt; if (f.at == null) f.at = now; c.fillStyle = '#8A5A3C'; c.beginPath(); c.moveTo(cx - s * 0.62, y); c.lineTo(cx + s * 0.62, y); c.lineTo(cx + s * 0.42, y + s * 0.34); c.lineTo(cx - s * 0.42, y + s * 0.34); c.fill();
        ART.paintWho(c, P(id), cx - s * 0.12, y - s * 0.42, s * 0.86, { mood: v.win === id ? 'love' : f.s === 'bite' ? 'wow' : f.s === 'catch' ? f.w ? 'happy' : 'yuck' : f.s === 'scare' || f.s === 'gone' ? 'sad' : '' }); var tx = cx + s * 0.72, ty = y - s * (f.s === 'catch' ? 1.2 : 0.95), fy = 46 + dip; c.strokeStyle = INK; c.lineWidth = 0.7; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx + s * 0.2, y - s * 0.2); c.quadraticCurveTo(cx + s * 0.55, y - s * 0.95, tx, ty + (f.s === 'bite' ? 3 : 0)); c.stroke(); c.lineWidth = 0.25; c.beginPath(); c.moveTo(tx, ty + (f.s === 'bite' ? 3 : 0)); c.lineTo(tx, f.s === 'catch' ? ty + 7 : fy); c.stroke();
        if (f.s === 'catch') { if (f.w) paint(c, 'fishing', tx, ty + 10, 6 + f.w, Math.sin(now * 20) * 0.3, P(id).color); else text(c, 'Bota', tx, ty + 10, 3.4, INK, 800); } else { disc(c, tx, fy, 1.3, '#fff'); disc(c, tx, fy - 0.7, 1.1, '#F0483E'); if (f.s === 'bite') { ring(c, tx, fy, 3 + (now * 12) % 5, 0.5, '#fff'); text(c, '¡Ahora!', cx, 57, Math.min(6.5, w * 0.34), '#fff', 800, NO); } }
        text(c, f.kg + ' kg', cx, 68, Math.min(6, w * 0.32), '#fff', 800); name(c, id, cx, 74.5, Math.min(3.8, w * 0.2), '#fff');
      }); fx.draw(c, dt);
    });
    begin(root, v); if (v.win) SFX.play('win');
    return { stop: b.stop, rt: function (m) { if (m.k !== 'f') return; var i = idx(v, m.id), f = F[i]; f.s = m.s; f.at = null; f.kg = m.kg; f.w = m.w; var cx = w * (i + 0.5); if (m.s === 'bite') SFX.play('go'); if (m.s === 'nibble') SFX.play('tick'); if (m.s === 'catch') { fx.add(cx, 14, { s: m.w ? m.m + ' +' + m.w : m.m, z: Math.min(5.5, w * 0.24), c: m.w ? OK : NO, d: 1.5 }); SFX.play(m.w > 4 ? 'win' : m.w ? 'good' : 'bad'); } if (m.s === 'scare') { fx.add(cx, 56, { s: '¡Chof!', z: Math.min(5, w * 0.26), c: '#fff', d: 0.9 }); SFX.play('bad'); } if (m.s === 'gone') fx.add(cx, 56, { s: 'Se escapa', z: Math.min(4.4, w * 0.22), c: '#fff', d: 0.9 }); } };
  };

  S.marbles = function (v, root) {
    if (v.over) SFX.play(v.good.length ? 'good' : 'bad'); else SFX.play('go');
    fill(root, h('div.marbv' + (v.over ? '.open' : v.ask ? '' : '.rock'), null, h('div.mcase', null, v.over ? Array.apply(null, Array(v.n)).map(function (_, i) { return h('i', { style: { animationDelay: i * 0.18 + 's', background: ART.path ? TP.MARKS[i % TP.MARKS.length] : '#fff' } }); }) : h('b', null, '?')),
      h('h1', null, v.over ? v.n === 1 ? 'Había una canica' : 'Había ' + v.n + ' canicas' : v.ask ? '¿Cuántas había?' : 'Ladead el móvil y escuchad'), v.over ? h('div.msays', null, v.says.map(function (s) { return h('span.chip' + (v.good.indexOf(s[0]) >= 0 ? '.okm' : ''), null, who(s[0], v.good.indexOf(s[0]) >= 0 ? 'happy' : 'sad'), P(s[0]).name, h('b', null, s[1])); })) : null));
  };
})();

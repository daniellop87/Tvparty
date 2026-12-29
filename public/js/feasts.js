/* Pantallas de los juegos de temporada. Mismo trato que moves.js. */
(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, svg = TP.svg, K = window.KIT, INK = ART.INK, S = window.SCENES, text = K.text, disc = K.disc, oval = K.oval, box = K.box, ring = K.ring, who = K.who, P = function (id) { return TV.P(id); };
  var OK = '#1E9E5A', NO = '#D32F2F', cut = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, idx = function (v, id) { return v.ids.indexOf(id); };
  function paint(c, icon, x, y, size, rot, color) { ART.paint(c, icon, x, y, size, rot || 0, { a: color || '#C98BFF', p: '#fff', g: '#D3D6E0' }); }
  function short(id, n) { var s = P(id).name; return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function begin(root, v) { if (!v.over) K.countOver(root, v); else SFX.play('win'); }
  function strip(v, f) { var el = h('div.hudrow' + (v.ids.length > 6 ? '.many' : '')); function draw() { fill(el, v.ids.map(function (id, i) { var d = f(id, i); return h('span.hud', { style: { borderColor: P(id).color } }, who(id, d[1] || ''), h('i', null, P(id).name), h('b', null, d[0])); })); } draw(); return { el: el, draw: draw }; }
  /** Varias cosas con su retraso, que se cancelan juntas. */
  function later() { var t = []; return { at: function (ms, f) { t.push(setTimeout(f, ms)); }, stop: function () { t.forEach(clearTimeout); } }; }

  // ---------- El amigo invisible ----------
  S.present = function (v, root) {
    var r = v.reveal, L = later(), to = P(v.to), gift = ART.icon('gift');
    if (v.shut) SFX.play('drum'); else if (r) SFX.play('win');
    fill(root, h('div.present' + (v.shut ? '.shut' : '') + (r ? '.done' : ''), null,
      h('div.prwho', null, who(v.to, v.shut ? 'wow' : r ? 'laugh' : 'happy'), h('div', null, h('p', null, 'Un regalo para'), h('h2', null, to.name))),
      v.shut ? h('div.prbox', null, gift) : h('div.prtag', null, ART.icon('gift'), h('h1' + (v.gift.length > 26 ? '.long' : ''), null, FX.words(v.gift))),
      v.shut ? null : h('p.prq', null, r ? 'Era de ' + P(r.correct[0]).name : '¿Quién ha sido?'),
      v.ids ? h('div.prids' + (v.ids.length > 6 ? '.many' : ''), null, v.ids.map(function (id) { var ok = r && r.correct[0] === id, l = r && r.picks[id] || []; return h('div' + (r ? ok ? '.ok' : '.off' : ''), null, who(id, r ? ok ? 'smug' : 'idle' : ['think', 'sly', 'smile'][Math.floor(Math.random() * 3)]), h('b', null, P(id).name), l.length ? h('span', null, l.map(function (i) { return who(i, ok ? 'happy' : 'sad'); })) : null); })) : null));
    if (!v.shut && !r) L.at(60, function () { var t = root.querySelector('.prtag'); if (t) FX.burst(t, { n: 46, v: 70, colors: ['#FF5DA2', '#FFC91F', '#fff', '#4C9BFF'] }); SFX.play('star'); });
    if (r) L.at(350, function () { var t = root.querySelector('.prids .ok'); if (t) { FX.burst(t, { n: 30, v: 50, colors: ['#FFC91F', '#fff', P(r.correct[0]).color] }); FX.ring(t, '#FFC91F', 18); } });
    return { stop: L.stop };
  };

  // ---------- Las doce uvas ----------
  S.grapes = function (v, root) {
    var L = later(), n = 0, at = {}, hand = svg('path', { d: 'M100 104V40', class: 'ghand' }), big = svg('path', { d: 'M100 104V62', class: 'ghand b' }), dial = svg('svg', { viewBox: '0 0 200 232', class: 'gclock' }), note = h('p.gnote', null, v.over ? '¡Feliz año!' : 'Atentos al reloj');
    [['path', { d: 'M20 232V78L100 6l80 72v154z', fill: '#B0563B' }], ['path', { d: 'M6 86L100 0l94 86', fill: 'none', stroke: '#7E3825', 'stroke-width': 13, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }], ['circle', { cx: 100, cy: 104, r: 64, fill: '#7E3825' }], ['circle', { cx: 100, cy: 104, r: 56, fill: '#FFF7E3' }]].forEach(function (x) { dial.appendChild(svg(x[0], x[1])); });
    for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6; dial.appendChild(svg('circle', { cx: 100 + Math.sin(a) * 46, cy: 104 - Math.cos(a) * 46, r: i % 3 ? 2.4 : 4.4, fill: INK })); } dial.appendChild(big); dial.appendChild(hand); dial.appendChild(svg('circle', { cx: 100, cy: 104, r: 6, fill: INK }));
    var bell = h('div.gbell'); bell.innerHTML = '<svg viewBox="0 0 100 100"><path d="M50 8c26 0 28 26 30 48l10 16H10l10-16C22 34 24 8 50 8z" fill="#FFC91F"/><path d="M10 72h80" stroke="#E09B00" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="86" r="9" fill="#15151F"/></svg>';
    var rows = v.ids.map(function (id, i) {
      var g = v.ate[i].map(function (q) { return h('i' + (q ? '.q' + q : v.over ? '.no' : '')); }), face = h('span.gface', null, who(id, v.over ? v.full.indexOf(id) >= 0 ? 'love' : v.choke[i] ? 'sick' : 'happy' : 'smile'));
      at[id] = { g: g, el: h('div.grow', null, face, h('b', null, P(id).name), h('span.gs', null, g), v.over ? h('em', null, v.full.indexOf(id) >= 0 ? '¡Las doce!' : v.choke[i] ? v.choke[i] + (v.choke[i] === 1 ? ' atragantón' : ' atragantones') : '') : null) }; return at[id].el;
    });
    fill(root, h('div.grapesv', null, h('div.gtower', null, bell, dial, note), h('div.grows' + (v.ids.length > 6 ? '.many' : ''), null, rows))); begin(root, v);
    if (v.over) { hand.style.transform = 'rotate(360deg)'; big.style.transform = 'rotate(360deg)'; L.at(200, function () { FX.burst(bell, { n: 60, v: 90, colors: ['#FFC91F', '#fff', '#A6D84B', '#FF5DA2'] }); }); }
    return { stop: L.stop, rt: function (m) {
      if (m.k === 'dong') { var q = m.c === 'cuarto'; SFX.play(q ? 'ding' : 'dong'); FX.restart(bell, q ? 'swing2' : 'swing'); if (q) { note.textContent = 'Los cuartos… ¡quietos!'; note.className = 'gnote warn'; } else { n = m.n + 1; note.textContent = String(n); note.className = 'gnote n'; void note.offsetWidth; note.className = 'gnote n on'; hand.style.transform = 'rotate(' + n * 30 + 'deg)'; big.style.transform = 'rotate(' + (330 + n * 2.5) + 'deg)'; } }
      if (m.k === 'ate' && at[m.id]) { at[m.id].g[m.n].className = 'q' + m.q + ' in'; SFX.play('pop2'); }
      if (m.k === 'choke' && at[m.id]) { FX.restart(at[m.id].el, 'choke'); ART.feel(m.id, 'sick', 1600); SFX.play('bad'); }
    } };
  };

  // ---------- El roscón ----------
  function wedge(i, r0, r1) { var g = 0.012, a = (i / 16 + g / 4) * Math.PI * 2 - Math.PI / 2, b = ((i + 1) / 16 - g / 4) * Math.PI * 2 - Math.PI / 2, p = function (t, r) { return (100 + Math.cos(t) * r).toFixed(1) + ' ' + (100 + Math.sin(t) * r).toFixed(1); }; return 'M' + p(a, r1) + 'A' + r1 + ' ' + r1 + ' 0 0 1 ' + p(b, r1) + 'L' + p(b, r0) + 'A' + r0 + ' ' + r0 + ' 0 0 0 ' + p(a, r0) + 'z'; }
  function mid(i, r) { var t = (i + 0.5) / 16 * Math.PI * 2 - Math.PI / 2; return [100 + Math.cos(t) * r, 100 + Math.sin(t) * r]; }
  var FRUIT = ['#E2483F', '#2FBF71', '#FF9330', '#E2483F', '#FFC91F'];
  S.roscon = function (v, root) {
    var cake = svg('svg', { viewBox: '-4 -4 208 208', class: 'rcake' }), L = later(), fresh = v.cut || [], pic = h('div.rpics');
    for (var i = 0; i < 16; i++) {
      var g = v.gone[i], m = mid(i, 74), now = fresh.indexOf(i) >= 0;
      cake.appendChild(svg('path', { d: wedge(i, 42, 98), fill: g ? '#fff' : i % 2 ? '#E09B45' : '#E8A955', class: now ? 'rnew' : '' })); if (g) { var val = g.v, e = typeof val === 'number' ? h('b', null, val) : ART.icon(val === 'king' ? 'kingfig' : 'bean'), d = h('div.rpic' + (now ? '.now' : ''), { style: { left: (m[0] + 4) / 2.08 + '%', top: (m[1] + 4) / 2.08 + '%' } }, e); pic.appendChild(d); if (g.ids.length) { var o = mid(i, 104); pic.appendChild(h('div.rby', { style: { left: (o[0] + 4) / 2.08 + '%', top: (o[1] + 4) / 2.08 + '%' } }, g.ids.slice(0, 3).map(function (id) { return who(id, typeof val === 'number' ? 'yum' : val === 'king' ? 'starry' : 'ouch'); }))); } continue; }
      if (v.lumps[i]) { var u = mid(i, 72); cake.appendChild(svg('circle', { cx: u[0], cy: u[1], r: 11, fill: '#C98232' })); cake.appendChild(svg('circle', { cx: u[0] - 2, cy: u[1] - 2.500, r: 8.5, fill: '#F2BE6E' })); }
      var f = mid(i, 88), z = mid(i, 56); cake.appendChild(svg('circle', { cx: f[0], cy: f[1], r: 5, fill: FRUIT[i % 5] })); cake.appendChild(svg('circle', { cx: z[0], cy: z[1], r: 2.6, fill: '#fff' }));
      var t = mid(i, v.lumps[i] ? 72 : 73), num = svg('text', { x: t[0], y: t[1] + 5, class: 'rnum' }, String(i + 1)); cake.appendChild(num);
    }
    var kinds = fresh.map(function (i) { return v.gone[i].v; }); if (v.over) SFX.play('board'); else if (kinds.indexOf('king') >= 0) SFX.play('win'); else if (kinds.indexOf('bean') >= 0) SFX.play('bad'); else if (kinds.length) SFX.play('good');
    fresh.forEach(function (i, j) { if (typeof v.gone[i].v === 'number') return; L.at(300 + j * 120, function () { var e = pic.querySelectorAll('.now')[0]; if (e) FX.burst(e, { n: 34, v: 60, colors: ['#FFC91F', '#fff', '#E2483F'] }); }); });
    fill(root, h('div.rosconv', null, h('div.rwrap', null, cake, pic), h('div.rside', null, h('h1', null, v.over ? 'Así era por dentro' : v.cut ? 'A ver qué ha salido' : '¿Otro trozo?'), h('div.rrows' + (v.rows.length > 6 ? '.many' : ''), null, v.rows.map(function (r) { return h('div.rrow.' + r.state, null, who(r.id, r.state === 'bean' ? 'cry' : r.state === 'safe' ? 'smug' : 'yum'), h('span', null, h('b', null, P(r.id).name), h('small', null, r.state === 'bean' ? 'Paga el roscón' : r.state === 'safe' ? 'Se planta' : 'Sigue comiendo')), h('strong', null, r.sum)); })))));
    return { stop: L.stop };
  };

  // ---------- A bolazo limpio ----------
  S.battle = function (v, root) {
    var L = later(), C = {}, ball = v.wet ? '#4C9BFF' : '#fff', act = v.act || {}, up = v.rows.filter(function (r) { return r.life > 0 || (v.fell || []).indexOf(r.id) >= 0; }), out = v.rows.filter(function (r) { return up.indexOf(r) < 0; });
    var hitBy = {}; (v.shots || []).forEach(function (s) { if (s.hit) hitBy[s.to] = (hitBy[s.to] || 0) + 1; });
    var say = { load: 'Carga', duck: 'Se agacha', 'throw': 'Lanza', none: 'Duda' }, art = { load: v.wet ? 'balloonw' : 'snowball', duck: 'shield', 'throw': 'battle' };
    var card = function (r) { var a = act[r.id], fell = (v.fell || []).indexOf(r.id) >= 0, was = r.life + (hitBy[r.id] || 0); was = Math.min(3, was); var hearts = [0, 1, 2].map(function (i) { return h('i' + (i < was ? '' : '.gone')); }); return C[r.id] = h('div.bman' + (a === 'duck' ? '.duck' : '') + (v.win === r.id ? '.win' : ''), { style: { borderColor: P(r.id).color } }, h('span.bact' + (a ? '.on' : ''), null, a ? [art[a] ? ART.icon(art[a]) : null, say[a]] : ''), h('div.bbody', null, who(r.id, v.win === r.id ? 'love' : a === 'duck' ? 'scared' : a === 'throw' ? 'evil' : 'smile')), h('b', null, P(r.id).name), h('span.blife', null, hearts), h('span.bammo', null, [0, 1, 2].map(function (i) { return h('i' + (i < r.ammo ? '.on' : '')); })), fell ? h('em.bfell', null, '¡Al balcón!') : null); };
    fill(root, h('div.battlev' + (v.wet ? '.wet' : ''), null, h('div.balcony', null, out.length ? [h('small', null, 'En el balcón'), out.map(function (r) { return C[r.id] = h('span', null, who(r.id, v.pour ? 'evil' : 'smile'), h('b', null, P(r.id).name)); })] : h('small', null, v.over ? 'Fin de la batalla' : v.turn ? 'Turno ' + v.turn : 'El balcón está vacío, de momento')), h('div.bfield' + (up.length > 5 ? '.many' : ''), null, up.map(card))));
    if (v.shots) { v.shots.forEach(function (s, i) {
      L.at(700 + i * 240, function () { var a = C[s.from], b = C[s.to]; if (!a || !b) return; SFX.play('whoosh'); FX.fly(a.querySelector('.who') || a, b.querySelector('.who') || b, ball, function () { if (s.hit) { SFX.play('splat'); FX.burst(b, { n: 26, v: 46, colors: [ball, '#CDE6FF', '#fff'] }); FX.restart(b, 'bhit'); ART.feel(s.to, 'cold', 2600); var l = b.querySelectorAll('.blife i:not(.gone)'); if (l.length) l[l.length - 1].className = 'gone pop'; } else { SFX.play('pop'); FX.ring(b, '#4C9BFF', 12); } }, 0); });
    }); if (v.pour) L.at(900 + v.shots.length * 240, function () { var b = C[v.pour]; if (b) { SFX.play('splash'); FX.burst(b, { n: 40, v: 40, colors: ['#4C9BFF', '#8CC0FF', '#fff'] }); FX.restart(b, 'bhit'); ART.feel(v.pour, 'cold', 2600); } }); }
    if (v.over) SFX.play('win'); return { stop: L.stop };
  };

  // ---------- Baile de máscaras ----------
  S.masks = function (v, root) {
    var n = v.folk.length, w = 160 / n, X = function (s) { return w * (s + 0.5); }, r = Math.min(21, w * 0.78), sp = v.sp || 1, t0 = null, r2 = v.reveal, say = h('h1.mhead', null, v.ask != null ? r2 ? 'Aquí estaba' : ['¿Dónde está ', h('u', null, v.folk[v.ask].name), '?'] : 'Quédate con las caras'), last = -1;
    var person = function (i) { var f = v.folk[i]; return f.p ? P(f.p) : { id: 'x' + i, avatar: f.avatar, color: f.color }; };
    fill(root, h('div.mtop', null, say)); if (r2) SFX.play(r2.correct.length ? 'good' : 'bad');
    var b = K.board(root, 160, 66, function (c, dt, now) {
      if (t0 == null) t0 = now; var t = (now - t0) * sp * 1000 - 3000, k = Math.floor(t / v.beat), at = v.start.slice(), pos = [], i, s;
      c.fillStyle = '#3B2355'; c.fillRect(0, 0, 160, 66); for (i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#4A2D69' : '#432860'; c.fillRect(i * 18, 0, 18, 46); } c.fillStyle = '#5E3A2A'; c.fillRect(0, 46, 160, 20); for (i = 0; i < 12; i++) disc(c, i * 14.5 + 3, 4 + Math.sin(i * 1.3) * 1.5, 1.2, ['#FFC91F', '#FF83C0', '#4C9BFF'][(i + Math.floor(now * 2)) % 3]);
      if (v.still) at = v.end; else { for (i = 0; i < Math.min(k, v.swaps.length); i++) { s = v.swaps[i]; var q = at[s[0]]; at[s[0]] = at[s[1]]; at[s[1]] = q; } if (k !== last && k >= 0 && k < v.swaps.length) SFX.play('move'); if (last < 0 && t >= 0 && say.textContent !== 'No los pierdas de vista') say.textContent = 'No los pierdas de vista'; last = k; }
      at.forEach(function (p, site) { pos[p] = [X(site), 34, 1]; });
      if (!v.still && k >= 0 && k < v.swaps.length) { s = v.swaps[k]; var f = t / v.beat - k, e = f * f * (3 - 2 * f), xa = X(s[0]), xb = X(s[1]), arc = Math.sin(f * Math.PI); pos[at[s[0]]] = [xa + (xb - xa) * e, 34 + arc * 11, 1 + arc * 0.14]; pos[at[s[1]]] = [xb + (xa - xb) * e, 34 - arc * 9, 1 - arc * 0.12]; }
      var on = v.still ? 1 : cut((t + 700) / 450, 0, 1), order = pos.map(function (_, i) { return i; }).sort(function (a, b2) { return pos[a][1] - pos[b2][1]; });
      order.forEach(function (i) {
        var q = pos[i], z = r * q[2], hop = v.still ? 0 : Math.abs(Math.sin(now * 7 + i)) * 1.2, show = r2 && i === v.ask, hide = on && !(r2 && (show || true)); oval(c, q[0], q[1] + z * 0.52, z * 0.42, z * 0.1, 'rgba(0,0,0,.3)');
        if (hide && on >= 1) { disc(c, q[0], q[1] - hop, z * 0.46, '#E9E4F2'); disc(c, q[0] - z * 0.03, q[1] - hop - z * 0.03, z * 0.41, '#FBF9FF'); paint(c, 'masks', q[0], q[1] - hop - z * 0.06, z * 0.78, 0, '#A583FF'); } else { ART.paintWho(c, person(i), q[0], q[1] - hop, z, { mood: show ? 'happy' : '' }); if (hide) paint(c, 'masks', q[0], q[1] - hop - (1 - on) * 30, z * 0.78, 0, '#A583FF'); }
        if (!on || r2) text(c, v.folk[i].name.length > 12 ? v.folk[i].name.slice(0, 11) + '…' : v.folk[i].name, q[0], q[1] + z * 0.72, Math.min(4.6, w * 0.16), '#fff', 700); if (show) ring(c, q[0], q[1], z * 0.62 + Math.sin(now * 6), 1.2, '#FFC91F');
      });
      if (v.still) for (i = 0; i < n; i++) { disc(c, X(i), 58, 5, '#FFC91F'); text(c, String(i + 1), X(i), 58.4, 6.4, INK, 800); if (r2 && r2.picks[i]) r2.picks[i].slice(0, 5).forEach(function (id, j, l) { ART.paintWho(c, P(id), X(i) + (j - (l.length - 1) / 2) * 5, 7, 6.4, { mood: i === r2.correct[0] ? 'happy' : 'sad' }); }); }
    }, '.wide');
    return { stop: b.stop };
  };

  // ---------- A la caza del huevo ----------
  S.garden = function (v, root) {
    var fresh = v.fresh || [], fx = K.sparks(), cw = 160 / v.W, ch = 70 / v.H, t0 = null, eggs = fresh.filter(function (c) { return v.dug[c].egg; }), said = {}; if (v.over) SFX.play('win'); else if (fresh.length) SFX.play(eggs.length ? 'good' : 'bad');
    fill(root, h('div.mtop', null, h('h1', null, v.title), h('p', null, v.sub)));
    var b = K.board(root, 160, 70, function (c, dt, now) {
      if (t0 == null) t0 = now; c.fillStyle = '#8BD07A'; c.fillRect(0, 0, 160, 70);
      for (var i = 0; i < v.W * v.H; i++) {
        var x = (i % v.W + 0.5) * cw, y = (Math.floor(i / v.W) + 0.5) * ch, d = v.dug[i], z = Math.min(cw, ch), j = fresh.indexOf(i), k = j < 0 ? 1 : cut((now - t0 - 0.25 - j * 0.1) / 0.35, 0, 1), left = v.left && v.left[i]; c.fillStyle = (i + Math.floor(i / v.W)) % 2 ? 'rgba(255,255,255,.13)' : 'rgba(255,255,255,.05)'; box(c, x - cw * 0.47, y - ch * 0.46, cw * 0.94, ch * 0.92, 2);
        if (d && k > 0) { if (j >= 0 && !said[i]) { said[i] = 1; SFX.play(d.egg ? 'star' : 'pop'); } oval(c, x, y + z * 0.14, z * 0.52, z * 0.3, '#9A6B45'); oval(c, x, y + z * 0.18, z * 0.42, z * 0.21, '#7A5236'); if (d.egg) { var up = Math.sin(k * Math.PI) * 3; paint(c, 'eggs', x - (d.by && d.by !== 'tele' ? cw * 0.14 : 0), y - z * 0.1 - up, z * 0.8 * k, 0, '#FF5DA2'); if (d.by) ART.paintWho(c, P(d.by), x + cw * 0.22, y, z * 0.56, { mood: 'happy' }); } else if (d.n) text(c, String(d.n), x, y + z * 0.04, z * 0.62, ['', '#fff', '#FFE58A', '#FFB84D', '#FF9B7A'][Math.min(4, d.n)], 800); }
        if (!d || k <= 0) { var s = Math.sin(now * 1.6 + i) * 0.3; disc(c, x - z * 0.24 + s, y + z * 0.08, z * 0.25, '#2E9B57'); disc(c, x + z * 0.24 + s, y + z * 0.08, z * 0.25, '#2E9B57'); disc(c, x + s, y - z * 0.1, z * 0.31, '#3FB56A'); disc(c, x - z * 0.08 + s, y - z * 0.17, z * 0.07, 'rgba(255,255,255,.35)'); if (i % 5 === 2) disc(c, x + z * 0.2 + s, y - z * 0.02, z * 0.05, '#FF83C0'); }
        if (left) { paint(c, 'eggs', x - (left.length ? cw * 0.13 : 0), y, z * 0.8, Math.sin(now * 4 + i) * 0.12, '#FFC91F'); left.slice(0, 2).forEach(function (id, q) { ART.paintWho(c, P(id), x + cw * (0.2 + q * 0.12), y, z * 0.56, { mood: 'smug' }); }); }
      } fx.draw(c, dt);
    }, '.wide'); return { stop: b.stop };
  };

  // ---------- La chuleta ----------
  S.cheat = function (v, root) {
    var x = v.x.slice(), on = v.ids.map(function () { return 0; }), oops = v.ids.map(function () { return 0; }), done = {}, s = v.s, was = 0, by = null, fx = K.sparks(), n = v.ids.length, rows = n > 5 ? 2 : 1, per = Math.ceil(n / rows);
    var at = function (i) { var row = Math.floor(i / per), c = row === rows - 1 ? n - row * per : per; return [160 / c * (i % per + 0.5), rows === 1 ? 60 : 44 + row * 24, Math.min(rows === 1 ? 17 : 9.5, 160 / c * 0.42)]; };
    var b = K.board(root, 160, 80, function (c, dt, now) {
      was += dt; c.fillStyle = '#F3E3C3'; c.fillRect(0, 0, 160, 80); c.fillStyle = '#D9BE8C'; c.fillRect(0, 34, 160, 46); c.fillStyle = '#8A5A3C'; box(c, 24, 2, 112, 29, 2); c.fillStyle = '#2C6B52'; box(c, 26, 4, 108, 25, 1);
      text(c, '2 + 2 = pez', 52, 11, 5, 'rgba(255,255,255,.75)', 600); text(c, 'EXAMEN', 109, 11, 5.6, '#fff', 800); if (s === 'write') { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 0.8; c.beginPath(); for (var q = 0; q < 26; q++) c.lineTo(96 + q, 20 + Math.sin(q * 1.1 + 3) * 1.6 * (q < (now * 9) % 26 ? 1 : 0)); c.stroke(); }
      var lx = 80 + (s === 'write' ? Math.sin(now * 1.4) * 5 : 0), look = s === 'look'; if (look) { c.fillStyle = 'rgba(255,93,93,' + (0.14 + 0.06 * Math.sin(now * 14)) + ')'; c.beginPath(); c.moveTo(lx, 18); c.lineTo(-10, 80); c.lineTo(170, 80); c.fill(); }
      c.fillStyle = '#6A4B9A'; c.beginPath(); c.moveTo(lx - 9, 40); c.quadraticCurveTo(lx - 8, 25, lx, 25); c.quadraticCurveTo(lx + 8, 25, lx + 9, 40); c.fill();
      if (s === 'write' || s === 'fake' && was > 0.4) { disc(c, lx, 19, 8.5, '#C9C4D8'); disc(c, lx, 17.5, 7.6, '#B4ADC9'); disc(c, lx, 10.5, 3.3, '#B4ADC9'); c.strokeStyle = '#F2C79E'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(lx + 7, 29); c.lineTo(lx + 12, 20 + Math.sin(now * 12)); c.stroke(); }
      else { disc(c, lx, 18, 9, '#C9C4D8'); disc(c, lx, 20, 7.6, '#F2C79E'); var side = s === 'warn' || s === 'fake' ? 2.4 : Math.sin(now * 5) * 1.4; [[-3.2], [3.2]].forEach(function (e) { disc(c, lx + e[0] + side * 0.4, 19, 2.8, INK); disc(c, lx + e[0] + side * 0.4, 19, 2.1, '#fff'); disc(c, lx + e[0] + side, 19.3, 1, look ? NO : INK); }); c.strokeStyle = INK; c.lineWidth = 0.9; c.beginPath(); if (look) { c.moveTo(lx - 5, 14); c.lineTo(lx - 1.4, 15.6); c.moveTo(lx + 5, 14); c.lineTo(lx + 1.4, 15.6); } c.moveTo(lx - 2.4, 25); c.quadraticCurveTo(lx, look ? 23.4 : 25.6, lx + 2.4, 25); c.stroke(); }
      if (s === 'warn' || s === 'fake') text(c, '¿?', lx + 15, 13, 9, '#FFC91F', 800, INK); if (look) text(c, '¡Os veo!', lx + 26, 18, 6.4, '#fff', 800, NO);
      v.ids.forEach(function (id, i) {
        var p = at(i), z = p[2]; oops[i] = Math.max(0, oops[i] - dt); ART.paintWho(c, P(id), p[0], p[1] - z * 0.62, z * 1.15, { mood: v.over ? v.first === id ? 'love' : x[i] < 50 ? 'sad' : 'happy' : done[id] ? 'smug' : oops[i] ? 'cry' : on[i] ? 'sly' : '', look: on[i] ? [1, 0.6] : s === 'look' ? [0, -1] : null });
        c.fillStyle = '#A8734A'; box(c, p[0] - z * 1.02, p[1] - z * 0.12, z * 2.04, z * 0.9, 1.4); c.fillStyle = '#8A5A3C'; box(c, p[0] - z * 1.02, p[1] + z * 0.6, z * 2.04, z * 0.22, 1); c.save(); c.translate(p[0] + z * 0.36, p[1] + z * 0.2); c.rotate(-0.08); c.fillStyle = '#fff'; box(c, -z * 0.36, -z * 0.26, z * 0.86, z * 0.56, 0.8); c.fillStyle = done[id] ? OK : P(id).color; box(c, -z * 0.28, -z * 0.04, z * 0.7 * x[i] / 100, z * 0.13, 0.6); c.restore(); text(c, done[id] ? '¡Listo!' : Math.round(x[i]) + ' %', p[0] - z * 0.5, p[1] + z * 0.22, z * 0.32, '#fff', 800); text(c, short(id, 11), p[0], p[1] + z * 1.04, Math.min(4.2, z * 0.34), INK, 700);
        if (oops[i]) { c.globalAlpha = Math.min(1, oops[i]); c.strokeStyle = NO; c.lineWidth = 1.3; c.beginPath(); c.moveTo(p[0] + z * 0.05, p[1]); c.lineTo(p[0] + z * 0.8, p[1] + z * 0.42); c.moveTo(p[0] + z * 0.8, p[1]); c.lineTo(p[0] + z * 0.05, p[1] + z * 0.42); c.stroke(); c.globalAlpha = 1; }
      }); fx.draw(c, dt);
    }, '.wide'); begin(root, v);
    return { stop: b.stop, rt: function (m) {
      if (m.k === 'x') { x = m.x; on = m.on; } if (m.k === 'turn') { s = m.s; was = 0; if (m.s === 'warn' || m.s === 'fake') SFX.play('tick'); if (m.s === 'look') SFX.play('evil'); if (m.by) { var q = at(idx(v, m.by)); fx.add(q[0], q[1] - 12, { s: '¡Profe!', z: 6.5, c: NO, d: 1.3 }); } }
      if (m.k === 'caught') { m.ids.forEach(function (id) { var i = idx(v, id), p = at(i); oops[i] = 1.4; fx.add(p[0], p[1] - 14, { s: '¡Zas!', z: 5, c: NO, d: 1.1 }); }); SFX.play('bad'); } if (m.k === 'end') { done[m.id] = 1; x[idx(v, m.id)] = 100; SFX.play('win'); }
    } };
  };

  // ---------- Truco o trato ----------
  var WALL = { sweet: ['#FF9B5E', '#C4552A'], mid: ['#7C7FA8', '#4A4D78'], dark: ['#7A62A6', '#51407A'] };
  S.street = function (v, root) {
    var L = later(), op = v.open, house = v.houses.map(function (x, i) {
      var w = WALL[x.k], o = op && op[i], ids = o ? o.ids : [], g = svg('svg', { viewBox: '0 0 200 190', class: 'shouse' }), add = function (t, a) { g.appendChild(svg(t, a)); };
      add('path', { d: 'M22 190V92h156v98z', fill: w[0] }); add('path', { d: x.k === 'dark' ? 'M4 100L62 30l20 22L104 4l92 96z' : 'M4 100L100 18l96 82z', fill: w[1] }); [[44, 112], [128, 112]].forEach(function (q) { add('rect', { x: q[0], y: q[1], width: 28, height: 28, rx: 5, fill: x.k === 'dark' ? '#FFC91F' : '#FFF0B8', opacity: x.k === 'mid' && q[0] > 100 ? 0.35 : 1 }); add('path', { d: 'M' + (q[0] + 14) + ' ' + q[1] + 'v28M' + q[0] + ' ' + (q[1] + 14) + 'h28', stroke: w[1], 'stroke-width': 4 }); });
      add('path', { d: 'M80 190v-44a20 20 0 0 1 40 0v44z', fill: o ? '#FFE58A' : '#2A1F1A' }); if (!o) add('circle', { cx: 111, cy: 164, r: 3, fill: '#FFC91F' });
      return h('div.sh' + (o ? ids.length ? o.good ? '.good' : '.boo' : '.idle' : ''), { style: { animationDelay: i * 0.08 + 's' } }, h('p.sclue', null, x.clue), h('div.shw', null, g, o ? h('div.sout', { style: { animationDelay: 0.5 + i * 0.35 + 's' } }, ART.icon(o.good ? 'candy' : 'ghost')) : null), h('div.sids', null, ids.map(function (id) { return who(id, o.good ? 'yum' : 'scared'); })), h('b.scandy', null, o && ids.length ? o.good ? '+' + Math.round(x.candy / ids.length / 10) * 10 + (ids.length > 1 ? ' por cabeza' : '') : '¡Susto!' : 'Hasta ' + x.candy));
    });
    fill(root, h('div.streetv', null, h('h1', null, op ? 'Se abren las puertas…' : v.title), h('div.srow', null, house), h('div.shome' + (v.rows.length > 5 ? '.many' : ''), null, v.rows.map(function (r) { return h('span' + ((v.home || []).indexOf(r.id) >= 0 ? '.in' : ''), null, who(r.id, 'smile'), h('i', null, ART.icon('candy'), r.bag), h('i.safe', null, ART.icon('shield'), r.safe)); }))));
    if (op) op.forEach(function (o, i) { if (o.ids.length) L.at(500 + i * 350, function () { SFX.play(o.good ? 'good' : 'evil'); FX.burst(house[i], { n: 24, v: 50, colors: o.good ? ['#FF5DA2', '#FF9330', '#fff'] : ['#C9BCE8', '#fff'] }); if (!o.good) FX.quake(); }); });
    return { stop: L.stop };
  };

  // ---------- Castañada ----------
  S.chestnut = function (v, root) {
    var x = v.x.slice(), to = v.x, s = v.ids.map(function () { return 0; }), pts = v.pts.slice(), D = {}, fx = K.sparks(), leaf = Array.apply(null, Array(12)).map(function (_, i) { return { x: i * 14, y: i * 23 % 70, w: i }; }), hud = strip(v, function (id, i) { return [pts[i], s[i] ? 'ouch' : '']; }); root.appendChild(hud.el);
    var b = K.board(root, 160, 80, function (c, dt, now) {
      c.fillStyle = '#FFE0B0'; c.fillRect(0, 0, 160, 80); disc(c, 24, 20, 9, '#FFC06B'); c.fillStyle = '#E9A35A'; c.beginPath(); c.moveTo(0, 60); c.quadraticCurveTo(50, 44, 95, 60); c.quadraticCurveTo(130, 50, 160, 60); c.lineTo(160, 80); c.lineTo(0, 80); c.fill(); c.fillStyle = '#B9713C'; c.fillRect(0, 74, 160, 6);
      c.fillStyle = '#8A5A3C'; box(c, 74, -4, 12, 79, 3); for (var i = 0; i < 9; i++) disc(c, i * 20, -2 + (i % 2) * 5, 15, ['#D9622B', '#E98A35', '#C94F2A'][i % 3]);
      leaf.forEach(function (l) { l.y += dt * 9; if (l.y > 80) { l.y = -4; l.x = Math.random() * 160; } c.globalAlpha = 0.5; paint(c, 'leaf', l.x + Math.sin(now * 1.4 + l.w) * 5, l.y, 4, now + l.w, l.w % 2 ? '#E98A35' : '#D9622B'); c.globalAlpha = 1; });
      Object.keys(D).forEach(function (k) { var d = D[k]; d.y += d.v * dt; if (d.y > 76) { d.y = 76; } paint(c, { nut: 'chestnut', gold: 'goldnut', burr: 'burr' }[d.k], d.x, d.y, d.k === 'burr' ? 9 : 8, d.y * 0.12 + d.x); });
      v.ids.map(function (_, i) { return i; }).sort(function (a, b2) { return x[b2] - x[a]; }).forEach(function (i) { var id = v.ids[i], g = to[i] - x[i], z = 11; x[i] += g * Math.min(1, dt * 22); oval(c, x[i], 75, 5, 1.2, 'rgba(21,21,31,.25)'); c.fillStyle = '#A8734A'; ART.paintWho(c, P(id), x[i], 69.5 - Math.abs(Math.sin(x[i] * 0.5)) * Math.min(1.4, Math.abs(g)), z, { mood: s[i] ? 'ouch' : v.over && pts[i] === Math.max.apply(null, pts) ? 'love' : 'happy', look: [cut(g / 2, -1, 1), -0.6] }); c.fillStyle = '#8A5A3C'; box(c, x[i] - 4.8, 60.4, 9.6, 4.6, 1.4); c.fillStyle = '#C58A60'; box(c, x[i] - 5.4, 59.8, 10.8, 1.7, 0.8); if (s[i]) text(c, '¡Ay!', x[i], 55, 5, NO, 800); });
      fx.draw(c, dt);
    }, '.wide'); begin(root, v);
    return { stop: b.stop, rt: function (m) { if (m.k !== 'f') return; to = m.x; s = m.s; (m.e || []).forEach(function (e) { var d = D[e[1]]; if (e[0] === 'new') D[e[1]] = { k: e[2], x: e[3], y: -5, v: e[4] }; else if (d) { delete D[e[1]]; if (e[0] === 'hit') { var i = idx(v, e[2]), n = { nut: 60, gold: 250, burr: -60 }[d.k]; pts[i] += n; hud.draw(); fx.add(d.x, 56, { s: (n > 0 ? '+' : '−') + Math.abs(n), z: d.k === 'gold' ? 7 : 4.6, c: n > 0 ? INK : NO, d: 0.8 }); SFX.play(d.k === 'gold' ? 'star' : d.k === 'burr' ? 'bad' : 'pop2'); } else SFX.play('tick'); } }); } };
  };

  // ---------- Flechazo ----------
  S.cupid = function (v, root) {
    var bow = v.rows.map(function () { return [0, 0, 0]; }), hearts = [], arrows = [], fx = K.sparks(), kinds = ['loveheart', 'goldheart', 'broken2'], best = Math.max.apply(null, v.rows.map(function (r) { return r.pts; }));
    var b = K.board(root, 160, 80, function (c, dt, now) {
      var g = c.createLinearGradient(0, 0, 0, 80); g.addColorStop(0, '#FFD3E0'); g.addColorStop(1, '#FFF0E4'); c.fillStyle = g; c.fillRect(0, 0, 160, 80); [[40, 14], [98, 24], [140, 10]].forEach(function (q, i) { var x = (q[0] + now * (2 + i)) % 180 - 10; disc(c, x, q[1], 5, '#fff'); disc(c, x + 6, q[1] - 2, 6.4, '#fff'); disc(c, x + 12, q[1], 5, '#fff'); });
      hearts.forEach(function (q) { paint(c, kinds[q[3]], q[1], q[2], q[3] === 1 ? 10 : 12, Math.sin(now * 2 + q[0]) * 0.1); });
      v.rows.forEach(function (r, i) {
        var q = bow[i], y = r.y, z = Math.min(9, 60 / v.rows.length), pull = q[1] * 4; ART.paintWho(c, P(r.ids[1]), 5, y + z * 0.35, z, { mood: q[1] > 0.1 ? 'angry' : 'smile', look: [1, 0] }); ART.paintWho(c, P(r.ids[0]), 11, y - z * 0.35, z, { mood: v.over && r.pts === best && best > 0 ? 'love' : 'happy', look: [1, cut(q[0], -1, 1)] });
        c.save(); c.translate(17, y); c.rotate(q[0]); c.setLineDash([1.2, 2]); c.strokeStyle = 'rgba(21,21,31,' + (0.12 + q[1] * 0.25) + ')'; c.lineWidth = 0.6; c.beginPath(); for (var k = 0; k < 14; k++) { var tt = k * 0.06, sp = 60 + 95 * q[1]; c.lineTo(6 + sp * tt, 0); } if (!v.over) c.stroke(); c.setLineDash([]); c.strokeStyle = P(r.ids[0]).color; c.lineWidth = 1.7; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 6.6, -1.15, 1.15); c.stroke(); c.strokeStyle = INK; c.lineWidth = 0.5; c.beginPath(); c.moveTo(2.7, -6); c.lineTo(2.2 - pull, 0); c.lineTo(2.7, 6); c.stroke(); c.lineWidth = 1; c.beginPath(); c.moveTo(2.2 - pull, 0); c.lineTo(9.5 - pull, 0); c.stroke(); disc(c, 9.8 - pull, 0, 1.1, '#FF4F79'); c.restore();
        text(c, String(v.over ? r.pts : q[2]), 31, y, Math.min(6, 40 / v.rows.length), INK, 800, 'rgba(255,255,255,.8)');
      });
      arrows.forEach(function (a) { c.save(); c.translate(a[1], a[2]); c.rotate(a[3]); c.strokeStyle = INK; c.lineWidth = 0.9; c.lineCap = 'round'; c.beginPath(); c.moveTo(-6, 0); c.lineTo(1, 0); c.stroke(); disc(c, 1.6, 0, 1.3, '#FF4F79'); c.restore(); }); fx.draw(c, dt);
    }, '.wide'); begin(root, v);
    return { stop: b.stop, rt: function (m) { if (m.k !== 'f') return; bow = m.b; hearts = m.h; arrows = m.a; (m.e || []).forEach(function (e) { var good = e[2] > 0; fx.add(e[0], e[1], { r: 11, c: good ? '#FF4F79' : '#6A6F85' }); fx.add(e[0], e[1], { s: (good ? '+' : '−') + Math.abs(e[2]), z: e[2] > 200 ? 8 : 5.6, c: good ? P(v.rows[e[3]].ids[0]).color === '#FFC91F' ? INK : '#D0245A' : INK, d: 1 }); SFX.play(e[2] > 200 ? 'win' : good ? 'good' : 'bad'); }); } };
  };

  // ---------- Dibujo al dictado ----------
  var INKS = { r: '#FF5D5D', b: '#4C9BFF', y: '#FFC91F', '.': '#ECEEF2' };
  function pixels(s, S1) { return h('div.pxs', { style: { gridTemplateColumns: 'repeat(' + S1 + ', 1fr)' } }, s.split('').map(function (c) { return h('i', { style: { background: INKS[c] } }); })); }
  S.dictate = function (v, root) {
    var at = v.rows.map(function (r) { var bar = h('i', { style: { transform: 'scaleX(' + r.pct / 100 + ')' } }), note = h('b', null, r.done ? r.done + '.º' : r.pct + ' %'); return { bar: bar, note: note, el: h('div.dicr' + (r.done ? '.ok' : ''), null, r.now ? pixels(r.now, v.S) : null, h('div.dicf', null, who(r.ids[0], v.over ? r.done ? 'love' : 'sad' : 'wow'), who(r.ids[1], v.over ? r.done ? 'love' : 'stun' : 'think')), h('span', null, h('b', null, P(r.ids[0]).name + ' y ' + P(r.ids[1]).name), h('div.dbar', null, bar)), note) }; });
    fill(root, h('div.dictv' + (v.over ? '.over' : ''), null, v.over ? h('div.dgoal', null, pixels(v.goal, v.S), h('h1', null, v.name)) : h('h1', null, 'Cuéntaselo sin enseñar la pantalla'), h('div.dicrs.n' + Math.min(5, v.rows.length), null, at.map(function (x) { return x.el; })))); if (v.over) SFX.play(v.rows.some(function (r) { return r.done; }) ? 'win' : 'board');
    return { rt: function (m) { var x = at[m.i]; if (m.k !== 'pct' || !x) return; x.bar.style.transform = 'scaleX(' + m.n / 100 + ')'; x.note.textContent = m.d ? m.d + '.º' : m.n + ' %'; if (m.d && !x.el.classList.contains('ok')) { x.el.classList.add('ok'); FX.burst(x.el, { n: 40, v: 60, colors: ['#FF5D5D', '#4C9BFF', '#FFC91F'] }); SFX.play('win'); } } };
  };
})();

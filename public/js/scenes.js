/* Una función por tipo de pantalla: recibe la vista y el contenedor; devuelve { rt, stop }. */
(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, INK = '#16132B';
  var S = window.SCENES = {};
  var P = function (id) { return TV.P(id); };
  var chip = function (id, extra) { var p = P(id); return h('span.chip', { style: { backgroundColor: p.color } }, p.avatar + ' ' + p.name, extra ? h('b', null, extra) : null); };
  var faces = function (ids) { return h('span.faces', null, ids.map(function (id) { var p = P(id); return h('i', { style: { backgroundColor: p.color }, title: p.name }, p.avatar); })); };

  /** Lienzo de W×H unidades lógicas con bucle de animación. */
  function board(root, W, H, paint, cls) {
    var box = h('div.canvas' + (cls || '')), cv = h('canvas'), c = cv.getContext('2d'), raf, k = 1, last = performance.now();
    box.appendChild(cv); root.appendChild(box);
    function size() { var s = Math.min(box.clientWidth / W, box.clientHeight / H); if (!s) return; cv.width = Math.round(W * s); cv.height = Math.round(H * s); k = s; }
    size(); addEventListener('resize', size);
    (function loop(t) { raf = requestAnimationFrame(loop); var dt = Math.min(0.1, Math.max(0, ((t || last) - last) / 1000)); last = t || last; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H); paint(c, dt); })();
    return { stop: function () { cancelAnimationFrame(raf); removeEventListener('resize', size); }, c: c };
  }
  function text(c, s, x, y, size, color, font) { c.font = (font || '700') + ' ' + size + 'px Rubik, "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color || INK; c.fillText(s, x, y); }
  function disc(c, x, y, r, color) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, Math.PI * 2); c.fillStyle = color; c.fill(); }
  function token(c, p, x, y, r, o) {
    o = o || {}; c.globalAlpha = o.alpha == null ? 1 : o.alpha;
    if (o.team != null) disc(c, x, y, r + 1, TP.TEAM[o.team]); else disc(c, x, y, r + 0.5, INK);
    disc(c, x, y, r, p.color); text(c, p.avatar, x, y + r * 0.08, r * 1.25);
    if (o.name !== false) { c.lineWidth = 0.9; c.strokeStyle = 'rgba(22,19,43,.85)'; c.font = '700 2.7px Rubik, sans-serif'; c.lineJoin = 'round'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText(p.name, x, y - r - 2.3); c.fillStyle = '#fff'; c.fillText(p.name, x, y - r - 2.3); }
    c.globalAlpha = 1;
  }
  /** Chispas y textos que se desvanecen. */
  function sparks() {
    var l = [];
    return {
      add: function (x, y, o) { l.push(Object.assign({ x: x, y: y, t: 0, d: 0.45, r: 5, c: '#fff' }, o)); },
      draw: function (c, dt) { l = l.filter(function (s) { s.t += dt; var f = s.t / s.d; if (f >= 1) return false; c.globalAlpha = 1 - f; if (s.s) text(c, s.s, s.x, s.y - f * 8, s.z || 5, s.c); else { c.beginPath(); c.arc(s.x, s.y, s.r * (0.3 + f), 0, 7); c.lineWidth = 1.6 * (1 - f) + 0.1; c.strokeStyle = s.c; c.stroke(); } c.globalAlpha = 1; return true; }); },
    };
  }
  function countOver(root, v) { if (v.count) { SFX.play('count'); root.appendChild(h('div.count', null, v.count)); } else if (v.go) { SFX.play('go'); root.appendChild(h('div.count.go', null, '¡Ya!')); } }

  // ---------- pantallas de texto ----------
  S.intro = function (v, root) {
    var g = TV.game(v.game);
    fill(root, h('div.intro', null, h('div.icon', null, g.icon), h('div', null, h('h1', null, g.name), h('ol', null, g.how.map(function (t) { return h('li', null, t); })))));
  };
  S.big = function (v, root) { fill(root, h('div.big', null, h('h1', null, v.title), v.sub ? h('p', null, v.sub) : null, v.ids ? h('div.chips', null, v.ids.map(function (i) { return chip(i); })) : null)); };
  S.order = function (v, root) { fill(root, h('div.big', null, h('h1', null, v.title), h('p', null, v.sub), h('ol.turns', null, v.ids.map(function (i) { return h('li', null, chip(i)); })))); };

  S.quiz = function (v, root) {
    var r = v.reveal, n = v.options ? v.options.length : 0;
    if (r) { if (r.correct.length) SFX.play('good'); else if (r.out && r.out.length) SFX.play('bad'); }
    fill(root, h('div.quiz' + (n ? n > 6 ? '.many' : '' : '.solo'), null, h('p.kicker', null, v.kicker), h('h1' + (v.big ? '.huge' : v.text.length > 90 ? '.long' : ''), null, v.text),
      n ? h('div.opts.n' + (n <= 4 ? 4 : n <= 6 ? 6 : 10), null, v.options.map(function (o) {
        var ok = r && r.correct.indexOf(o.id) >= 0, off = r && (r.correct.length ? !ok : r.out && r.out.indexOf(o.id) < 0), picks = r && r.picks[o.id], by = r && r.authors && r.authors[o.id];
        var color = o.color || (o.mark != null ? TP.MARKS[o.mark] : '#fff');
        return h('div.opt' + (ok ? '.ok' : '') + (off ? '.off' : ''), { style: { backgroundColor: color } },
          o.mark != null ? h('em', null, o.id) : o.avatar ? h('em', null, o.avatar) : null,
          h('span.lab', null, o.label, by ? h('small', null, 'de ' + by.map(function (i) { return P(i).name; }).join(' y ')) : null),
          picks && picks.length ? faces(picks) : null);
      })) : null));
  };
  S.numbers = function (v, root) {
    SFX.play('good');
    fill(root, h('div.numbers', null, h('p.kicker', null, v.text), h('h1', null, v.value, v.unit ? h('small', null, ' ' + v.unit) : null),
      h('ol', null, v.answers.map(function (a) { var p = P(a.id); return h('li' + (a.good ? '.good' : ''), { style: { backgroundColor: p.color } }, h('span', null, p.avatar + ' ' + p.name), h('b', null, a.text), h('small', null, '+' + a.gain)); }))));
  };
  S.herd = function (v, root) {
    var f = h('div.herd'); fill(root, f);
    v.items.forEach(function (i) { f.appendChild(h('span', { style: { left: i.x + '%', top: i.y + '%', fontSize: 4.6 * i.s + 'rem', transitionDuration: v.ms + 'ms' } }, i.e)); });
    var t = setTimeout(function () { Array.prototype.forEach.call(f.children, function (el, k) { var i = v.items[k]; el.style.transform = 'translate(' + i.dx + 'rem,' + i.dy + 'rem)'; }); }, 60);
    return { stop: function () { clearTimeout(t); } };
  };
  S.board = function (v, root) {
    SFX.play('board');
    var max = Math.max.apply(null, [1].concat(v.rows.map(function (r) { return r.score; })));
    fill(root, h('div.board', null, h('h1', null, 'Marcador'), v.rows.map(function (r, i) {
      var p = P(r.id);
      return h('div.row', null, h('em', null, i + 1), h('div.track', null, h('div.fill', { style: { backgroundColor: p.color, width: 34 + 66 * r.score / max + '%' } }, h('span', null, p.avatar + ' ' + p.name), h('b', null, r.score))), h('small', null, r.gain ? '+' + r.gain : ''));
    })));
  };
  S.final = function (v, root) {
    SFX.play('win');
    var champ = v.champions, list = champ ? champ.map(function (c, i) { return { id: c.id, place: i && c.stars === champ[i - 1].stars ? champ[i - 1].p : (c.p = i + 1), stars: c.stars }; }) : v.ranking;
    if (champ) list.forEach(function (x, i) { champ[i].p = x.place; });
    var pod = list.slice(0, 3);
    fill(root, h('div.final', null, h('h1', null, champ ? '¡Fin del maratón!' : pod[0] ? '¡Gana ' + list.filter(function (x) { return x.place === 1; }).map(function (x) { return P(x.id).name; }).join(' y ') + '!' : 'Fin de la partida'),
      h('div.podium', null, [1, 0, 2].map(function (k) {
        var r = pod[k]; if (!r) return h('div.step.empty'); var p = P(r.id);
        return h('div.step.s' + k, { style: { backgroundColor: p.color } }, h('span.av', null, p.avatar), h('b', null, p.name), h('em', null, r.place + '.º'), h('small', null, champ ? r.stars + ' ★' : r.score + ' pts · +' + r.stars + ' ★'));
      })),
      list.length > 3 ? h('div.chips', null, list.slice(3).map(function (r) { return chip(r.id, r.place + '.º'); })) : null,
      h('p', null, v.marathon && v.marathon.left ? 'Maratón: quedan ' + v.marathon.left + ' juegos. El siguiente empieza enseguida.' : 'Quien manda elige en su móvil: repetir o cambiar de juego.')));
    confetti(root);
  };
  function confetti(root) {
    var w = h('div.confetti'); root.appendChild(w);
    for (var i = 0; i < 50; i++) w.appendChild(h('i', { style: { left: Math.random() * 100 + '%', backgroundColor: ['#FF5A5F', '#38BDF8', '#FFD93D', '#7BD651', '#FF7AC6'][i % 5], animationDelay: Math.random() * 2.5 + 's', animationDuration: 2.5 + Math.random() * 2 + 's' } }));
  }

  // ---------- dibujo ----------
  S.draw = function (v, root) {
    var cv = h('canvas', { width: 1000, height: 1000 }), c = cv.getContext('2d'), strokes = v.strokes, feed = h('div.feed'), mask = h('div.mask'), a = P(v.artist);
    function line(s, from) { var p = s.p; c.strokeStyle = c.fillStyle = s.c; c.lineWidth = s.w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); if (p.length === 2) { c.arc(p[0], p[1], s.w / 2, 0, 7); c.fill(); return; } c.moveTo(p[from], p[from + 1]); for (var i = from + 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }
    function all() { c.fillStyle = '#fff'; c.fillRect(0, 0, 1000, 1000); strokes.forEach(function (s) { line(s, 0); }); }
    function say(m) { var p = P(m.id); feed.insertBefore(h('div.msg' + (m.ok ? '.ok' : ''), { style: { borderLeftColor: p.color } }, h('b', null, p.name), m.ok ? ' ¡lo ha acertado!' : ' ' + m.text), feed.firstChild); }
    function word(l) { fill(mask, l.map(function (x) { return x === ' ' ? h('i.sp') : h('i' + (x === '_' ? '' : '.on'), null, x === '_' ? '' : x); })); }
    all(); v.feed.forEach(say); word(v.mask);
    fill(root, h('div.draw', null, h('div.paper', null, cv), h('div.side', null, h('p.kicker', null, v.over ? 'La palabra era' : 'Dibuja ' + a.avatar + ' ' + a.name), mask, feed)));
    if (v.over) SFX.play(v.hit.length ? 'good' : 'bad');
    return { rt: function (m) {
      if (m.k === 'stroke') { strokes.push(m.s); line(m.s, 0); }
      else if (m.k === 'more') { var s = strokes[strokes.length - 1]; if (!s) return; var f = Math.max(0, s.p.length - 2); s.p = s.p.concat(m.p); line(s, f); }
      else if (m.k === 'undo') { strokes.pop(); all(); } else if (m.k === 'clear') { strokes = []; all(); }
      else if (m.k === 'feed') { say(m.m); SFX.play(m.m.ok ? 'good' : 'move'); } else if (m.k === 'mask') word(m.mask);
    } };
  };

  S.bomb = function (v, root) {
    var typed = h('div.typed', null, v.typing || '…'), p = P(v.turn), b = h('div.bombi' + (v.boom ? '.boom' : ''), null, v.boom ? '💥' : '💣'), iv;
    if (v.boom) SFX.play('boom'); else iv = setInterval(function () { SFX.play('tick'); }, 600);
    fill(root, h('div.bomb', null, h('div.left', null, b, h('div.syl', null, v.syl.toUpperCase())), h('div.right', null, h('p.kicker', null, v.boom ? 'Le ha explotado a' : 'Le toca a'), h('div.who', { style: { backgroundColor: p.color } }, p.avatar + ' ' + p.name), typed,
      h('div.lives', null, v.order.map(function (id) { var n = v.lives[id]; return h('span' + (n ? '' : '.dead') + (id === v.turn ? '.now' : ''), { style: { backgroundColor: P(id).color } }, P(id).avatar + ' ' + P(id).name + ' ', h('b', null, n ? new Array(n + 1).join('♥') : '✕')); })))));
    return { stop: function () { clearInterval(iv); }, rt: function (m) {
      if (m.k === 'typing') typed.textContent = m.s || '…';
      if (m.k === 'no') { typed.className = 'typed'; void typed.offsetWidth; typed.className = 'typed shake'; SFX.play('bad'); }
      if (m.k === 'pass') { typed.textContent = m.word; typed.className = 'typed ok'; SFX.play('good'); }
    } };
  };

  // ---------- reflejos ----------
  S.light = function (v, root) {
    var list = h('div.chips'); document.getElementById('app').style.backgroundColor = v.bg;
    fill(root, h('div.light', null, h('h1', null, v.label), list));
    v.early.forEach(function (i) { list.appendChild(chip(i, '✕')); });
    if (v.label === '¡YA!') SFX.play('go'); else if (v.label !== 'Espera…') SFX.play('move');
    return { rt: function (m) { if (m.k === 'early') { list.appendChild(chip(m.id, '✕')); SFX.play('bad'); } if (m.k === 'hit') { list.appendChild(chip(m.id, m.t + ' ms')); SFX.play('done'); } } };
  };
  S.clock = function (v, root) {
    var d = h('div.digits', null, '0,0'), t0 = performance.now() - (v.elapsed || 0) * 1000, raf;
    fill(root, h('div.big', null, h('p.kicker', null, 'Parad el crono en'), h('h1', null, v.goal + ' segundos'), v.state === 'run' ? d : h('p', null, 'El reloj arranca enseguida…')));
    if (v.state !== 'run') return {};
    SFX.play('go');
    (function f() { var s = (performance.now() - t0) / 1000; if (s > v.hide) { d.textContent = '?,?'; d.className = 'digits hid'; return; } d.textContent = s.toFixed(1).replace('.', ','); raf = requestAnimationFrame(f); })();
    return { stop: function () { cancelAnimationFrame(raf); } };
  };
  S.simon = function (v, root) {
    var pads = [0, 1, 2, 3].map(function (i) { return h('div.key', { style: { backgroundColor: TP.MARKS[i] } }); }), timers = [];
    var note = h('p.kicker', null, v.play ? 'Memorizad' : v.all ? 'La secuencia era' : 'Repetid ' + v.len + ' colores en el móvil');
    fill(root, h('div.simon', null, note, v.all ? h('div.seq', null, v.seq.map(function (i) { return h('i', { style: { backgroundColor: TP.MARKS[i] } }); })) : h('div.keys', null, pads),
      v.all ? h('div.chips', null, v.good.map(function (i) { return chip(i, '✓'); }), v.bad.map(function (i) { return chip(i, v.out.indexOf(i) >= 0 ? 'fuera' : '✕'); })) : null));
    if (v.all) SFX.play(v.good.length ? 'good' : 'bad');
    if (v.play) v.seq.forEach(function (i, n) { timers.push(setTimeout(function () { SFX.play('simon', i); pads[i].className = 'key lit'; timers.push(setTimeout(function () { pads[i].className = 'key'; }, v.step * 0.62)); }, 700 + n * v.step)); });
    return { stop: function () { timers.forEach(clearTimeout); } };
  };
  S.find = function (v, root) {
    var list = h('div.chips'); fill(root, h('div.big', null, h('h1', null, 'Buscad el intruso'), h('p', null, 'Está en vuestro móvil. ¡Tocadlo!'), h('div.pair', null, v.common + v.common + v.common + '❓' + v.common), list));
    var put = function (f) { list.appendChild(chip(f.id, String(f.t).replace('.', ',') + ' s')); }; v.found.forEach(put);
    return { rt: function (m) { if (m.k === 'found') { put(m.f); SFX.play('good'); } } };
  };
  S.balloons = function (v, root) {
    var row = h('div.balloons'), el = {}; fill(root, row);
    Object.keys(v.b).forEach(function (id) { var p = P(id), ball = h('div.ball', { style: { backgroundColor: p.color } }, p.avatar), val = h('b'); el[id] = { ball: ball, val: val, box: h('div.bl', null, h('div.air', null, ball), val, h('small', null, p.name)) }; row.appendChild(el[id].box); put(id, v.b[id]); });
    function put(id, b) { var e = el[id]; if (!e) return; e.ball.style.transform = 'scale(' + (b.s === 'pop' ? 1 : 0.5 + Math.min(b.n, 34) * 0.036) + ')'; e.val.textContent = b.s === 'pop' ? '¡PUM!' : b.v; e.box.className = 'bl ' + b.s; if (b.s === 'pop') e.ball.textContent = '💥'; }
    return { rt: function (m) { if (m.k === 'balloon') { put(m.id, m.b); SFX.play(m.b.s === 'pop' ? 'pop' : m.b.s === 'safe' ? 'good' : 'move'); } } };
  };

  // ---------- carreras ----------
  S.race = function (v, root) {
    var lanes = h('div.lanes'), el = {}; fill(root, lanes);
    Object.keys(v.pos).forEach(function (id) { var p = P(id); el[id] = h('div.runner', { style: { backgroundColor: p.color } }, h('span', null, p.avatar), h('small', null, p.name)); lanes.appendChild(h('div.lane', null, el[id])); });
    function put(pos, fin) { Object.keys(pos).forEach(function (id) { if (!el[id]) return; el[id].style.left = 84 * Math.min(1, pos[id] / v.goal) + '%'; var k = fin.indexOf(id); if (k >= 0 && !el[id].done) { el[id].done = 1; el[id].appendChild(h('em', null, k + 1 + '.º')); SFX.play('good'); } }); }
    put(v.pos, v.fin); countOver(root, v);
    return { rt: function (m) { if (m.k === 'pos') { put(m.pos, m.fin); SFX.play('hit'); } } };
  };
  S.tug = function (v, root) {
    var knot = h('div.knot', null, '🪢'), side = function (t) { return h('div.crew.c' + t, null, Object.keys(v.teams).filter(function (id) { return v.teams[id] === t; }).map(function (id) { return chip(id); })); };
    fill(root, h('div.tug', null, h('div.crews', null, side(0), side(1)), h('div.rope', null, h('i.goal.l'), h('i.goal.r'), knot), v.win != null ? h('h1', null, v.win < 0 ? '¡Empate!' : '¡Ganan los ' + ['rojos', 'azules'][v.win] + '!') : h('h1', null, '¡Tirad!')));
    var put = function (x) { knot.style.left = 50 + x * 0.42 + '%'; }; put(v.x); countOver(root, v); if (v.win >= 0) SFX.play('win');
    return { rt: function (m) { if (m.k === 'x') put(m.x); } };
  };
  S.runner = function (v, root) {
    var f = null, at = 0, shift = 0, fx = sparks(), prev = null;
    var b = board(root, 160, 64, function (c, dt) {
      c.fillStyle = 'rgba(255,255,255,.12)'; [20, 70, 128].forEach(function (x, i) { var q = ((x - shift * 0.2 * (1 + i * 0.2)) % 190 + 190) % 190 - 15; c.fillRect(q, 8 + i * 5, 20, 5); c.fillRect(q + 4, 5 + i * 5, 10, 4); });
      c.fillStyle = '#FFD93D'; c.fillRect(0, 52, 160, 12); c.fillStyle = '#E0B400';
      if (f) shift += f.v * dt;
      for (var i = -1; i < 12; i++) c.fillRect(i * 16 - shift % 16, 52, 8, 2);
      if (f) { var ex = Math.min(0.08, (performance.now() - at) / 1000) * f.v; f.ob.forEach(function (o) { var x = o[0] - ex; c.fillStyle = INK; c.fillRect(x - o[1] / 2, 52 - o[2], o[1], o[2]); c.fillStyle = '#FF5A5F'; c.fillRect(x - o[1] / 2, 52 - o[2], o[1], 1.6); }); }
      v.ids.forEach(function (id, i) { var s = f ? f.p[i] : [0, 2, 0]; if (!s[1]) return; token(c, P(id), v.xs[i], 48 - s[0] + (s[0] ? 0 : Math.abs(Math.sin(shift / 4 + i)) * -1), 4, { alpha: s[2] && Math.floor(performance.now() / 90) % 2 ? 0.35 : 1 }); text(c, s[1] === 2 ? '♥♥' : '♥', v.xs[i], 57, 3.2, INK); });
      fx.draw(c, dt);
    });
    countOver(root, v);
    return { stop: b.stop, rt: function (m) { if (m.k !== 'f') return; if (prev) m.p.forEach(function (s, i) { if (s[1] < prev[i][1]) { fx.add(v.xs[i], 48, { r: 9, c: '#FF5A5F' }); SFX.play(s[1] ? 'hit' : 'bad'); } }); prev = m.p; f = m; at = performance.now(); } };
  };

  // ---------- arenas ----------
  S.arena = function (v, root) {
    var pos = v.ents.map(function (e) { return { x: e.x, y: e.y, on: 1, hot: 0, a: 1 }; }), tgt = null, R = v.r, r = v.r, fx = sparks(), ball = v.ball && v.ball.slice(), bt = ball, items = [], fuse = null, pts = null, score = v.score, shout = null;
    var head = v.field === 'pitch' ? h('div.score') : null;
    function scoreboard() { if (head) fill(head, h('b', { style: { backgroundColor: TP.TEAM[0] } }, score[0]), h('b', { style: { backgroundColor: TP.TEAM[1] } }, score[1])); }
    if (head) { root.appendChild(head); scoreboard(); }
    var b = board(root, 160, 90, function (c, dt) {
      var k = Math.min(1, dt * 22);
      if (v.field === 'island') { R += (r - R) * k; c.fillStyle = '#0A3E6E'; c.fillRect(0, 0, 160, 90); disc(c, 80, 45, R + 2.5, '#5FB7E8'); disc(c, 80, 45, R + 0.8, '#C99A4B'); disc(c, 80, 45, R - 0.8, '#F2D28B'); }
      else if (v.field === 'yard') { c.fillStyle = '#E8B07A'; c.fillRect(0, 0, 160, 90); c.fillStyle = '#E0A268'; for (var i = 0; i < 16; i++) for (var j = i % 2; j < 9; j += 2) c.fillRect(i * 10, j * 10, 10, 10); }
      else if (v.field === 'pitch') { for (var s = 0; s < 8; s++) { c.fillStyle = s % 2 ? '#2F9E44' : '#37B24D'; c.fillRect(s * 20, 0, 20, 90); } c.strokeStyle = '#fff'; c.lineWidth = 0.7; c.strokeRect(1, 1, 158, 88); c.beginPath(); c.moveTo(80, 1); c.lineTo(80, 89); c.moveTo(92, 45); c.arc(80, 45, 12, 0, 7); c.stroke(); c.strokeRect(1, 24, 18, 42); c.strokeRect(141, 24, 18, 42); c.fillStyle = TP.TEAM[0]; c.fillRect(0, 30, 2, 30); c.fillStyle = TP.TEAM[1]; c.fillRect(158, 30, 2, 30); }
      else { c.fillStyle = '#1B1650'; c.fillRect(0, 0, 160, 90); c.fillStyle = '#5B4BC4'; c.fillRect(0, 86, 160, 4); }
      items.forEach(function (it) { text(c, ['⭐', '💎', '💣'][it[2]], it[0], it[1], 7); });
      v.ents.forEach(function (e, i) {
        var p = pos[i], q = tgt && tgt[i]; if (q) { p.x += (q[0] - p.x) * k; p.y += (q[1] - p.y) * k; p.on = q[2]; p.hot = q[3]; }
        if (!p.on) { p.a = Math.max(0, p.a - dt * 2.5); if (!p.a) return; } else p.a = 1;
        if (p.hot && v.field === 'yard') { disc(c, p.x, p.y, e.r + 2 + Math.sin(performance.now() / (fuse < 4 ? 50 : 120)), '#FF2E2E'); }
        token(c, P(e.id), p.x, p.y, e.r * (p.on ? 1 : p.a), { team: e.team, alpha: p.a * (p.hot && v.field === 'sky' ? 0.45 : 1) });
        if (p.hot && v.field === 'yard') text(c, '🥔', p.x + 3.6, p.y + 3, 5.5);
        if (pts && v.field === 'sky') text(c, pts[i], p.x, 88, 3.4, '#fff');
      });
      if (ball) { ball[0] += (bt[0] - ball[0]) * k; ball[1] += (bt[1] - ball[1]) * k; disc(c, ball[0], ball[1], 3.3, INK); disc(c, ball[0], ball[1], 2.9, '#fff'); text(c, '⚽', ball[0], ball[1] + 0.3, 6); }
      fx.draw(c, dt);
      if (shout) { shout.t -= dt; text(c, shout.s, 80, 42, 17, '#fff', '900'); if (shout.sub) text(c, shout.sub, 80, 56, 7, '#fff'); if (shout.t <= 0) shout = null; }
    });
    countOver(root, v);
    var was = null;
    return { stop: b.stop, rt: function (m) {
      if (m.k !== 'f') return;
      tgt = m.p; if (m.r != null) r = m.r; if (m.ball) bt = m.ball; if (m.items) items = m.items; if (m.pts) pts = m.pts; if ('fuse' in m) fuse = m.fuse;
      (m.fx || []).forEach(function (f) { if (v.field === 'sky') { fx.add(f[0], f[1], { s: (f[2] > 0 ? '+' : '') + f[2], c: f[2] > 0 ? '#FFD93D' : '#FF5A5F' }); SFX.play(f[2] > 0 ? 'star' : 'pop'); } else { fx.add(f[0], f[1], { r: v.field === 'yard' ? 10 : 5 }); SFX.play('hit'); } });
      if (m.boom) { m.boom.forEach(function (x) { fx.add(x[0], x[1], { s: '💥', z: 26, d: 1 }); }); SFX.play('boom'); }
      if (v.field === 'island' && was) m.p.forEach(function (p, i) { if (!p[2] && was[i][2]) { fx.add(p[0], p[1], { s: '💦', z: 12, d: 0.9 }); SFX.play('pop'); } });
      if (m.goal != null) { score = m.score; scoreboard(); shout = { s: '¡GOOOL!', sub: m.by ? 'de ' + P(m.by).name : 'de los ' + v.teams[m.goal].toLowerCase(), t: 1.8 }; SFX.play('goal'); }
      was = m.p;
    } };
  };
  S.grid = function (v, root) {
    var cells = v.cells.slice(), heads = v.heads, drops = v.drops || [], W = v.W, H = v.H, tron = v.mode === 'tron', fx = sparks(), off = document.createElement('canvas'), q = 12, share = tron ? null : h('div.share');
    off.width = W * q; off.height = H * q; var o = off.getContext('2d'), color = v.ids.map(function (i) { return P(i).color; }), tot = v.ids.map(function () { return 0; });
    function cell(i, val) { if (!tron) { if (cells[i]) tot[cells[i] - 1]--; if (val) tot[val - 1]++; } cells[i] = val; var x = i % W, y = (i - x) / W; if (val) { o.fillStyle = color[val - 1]; o.fillRect(x * q, y * q, q, q); } else o.clearRect(x * q, y * q, q, q); }
    var init = cells.slice(); cells = cells.map(function () { return 0; }); init.forEach(function (c, i) { if (c) cell(i, c); });
    if (share) root.appendChild(share);
    function bar() { if (share) fill(share, v.ids.map(function (id, i) { return h('i', { style: { width: tot[i] / (W * H) * 100 + '%', backgroundColor: color[i] } }); })); }
    bar();
    var b = board(root, W, H, function (c, dt) {
      c.fillStyle = tron ? '#05081F' : '#F4F1EA'; c.fillRect(0, 0, W, H);
      c.strokeStyle = tron ? 'rgba(90,120,255,.16)' : 'rgba(22,19,43,.08)'; c.lineWidth = 0.05; c.beginPath(); for (var x = 0; x <= W; x += tron ? 4 : 1) { c.moveTo(x, 0); c.lineTo(x, H); } for (var y = 0; y <= H; y += tron ? 4 : 1) { c.moveTo(0, y); c.lineTo(W, y); } c.stroke();
      c.drawImage(off, 0, 0, W, H);
      drops.forEach(function (d) { text(c, '🪣', d[0] + 0.5, d[1] + 0.5, 1.5); });
      var R = tron ? 1.35 : 0.95;
      heads.forEach(function (p, i) { if (!p[2]) return; var pl = P(v.ids[i]), X = p[0] + 0.5, Y = p[1] + 0.5; disc(c, X, Y, R + 0.18, tron ? '#fff' : INK); disc(c, X, Y, R, pl.color); text(c, pl.avatar, X, Y + 0.1, R * 1.35); if (tron && v.count) text(c, pl.name, X, Y - 2.6, 2, '#fff'); });
      fx.draw(c, dt);
    });
    countOver(root, v);
    return { stop: b.stop, rt: function (m) {
      if (m.k !== 'g') return;
      m.set.forEach(function (s) { cell(s[0], s[1]); });
      m.heads.forEach(function (p, i) { if (!p[2] && heads[i][2]) { fx.add(heads[i][0], heads[i][1], { s: '💥', z: 7, d: 0.9 }); SFX.play('boom'); } });
      heads = m.heads; if (m.drops) drops = m.drops; bar();
    } };
  };
})();

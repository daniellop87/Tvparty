/* Los mandos: una función por tipo. Reciben la vista, el contenedor y `send`. Devuelven { rt, stop }. */
(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, PADS = window.PADS = {};
  var buzz = window.buzz = function (p) { if (navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* sin vibración */ } };
  // «pointerdown» en vez de «click»: responde al tocar, no al levantar el dedo.
  var press = function (fn) { return function (e) { e.preventDefault(); fn(e); }; };
  var me = function (mood, look) { return ART.who(window.ME(), mood, '', look); };
  var teamTag = function (v) { return v.team == null ? null : h('p.team.t' + v.team, null, ART.icon(v.team ? 'moon' : 'sun'), 'Equipo ' + TP.TEAMS[v.team]); };
  var title = function (t) { return h('h2' + (t.length > 70 ? '.long' : ''), null, t.split('___').reduce(function (o, s, i) { return i ? o.concat(h('i.blank'), s) : [s]; }, [])); };
  function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); buzz(120); }

  PADS.wait = function (v, root) {
    if (v.buzz) buzz([80, 40, 160]); else if (v.ok) buzz(25);
    fill(root, h('div.wait' + (v.ok ? '.ok' : ''), null, teamTag(v), v.art ? ART.icon(v.art) : me(v.ok ? 'happy' : v.bad ? 'dizzy' : 'idle', v.ok || v.bad ? null : [0, -1]), h('h1', null, v.title), v.sub ? h('p', null, v.sub) : null));
  };
  PADS.choice = function (v, root, send) {
    fill(root, h('div.choice', null, teamTag(v), title(v.title), h('div.list' + (v.options.length > 5 ? '.two' : ''), null, v.options.map(function (o, i) {
      return h('button', { style: { animationDelay: i * 0.03 + 's' }, onclick: function () { send(o.id); } }, o.mark != null ? h('em', { style: { backgroundColor: TP.MARKS[o.mark] } }, o.id) : o.color ? ART.who(o) : null, h('span', null, o.label));
    }))));
  };
  function form(v, root, input, label, submit) {
    fill(root, h('form.form', { onsubmit: function (e) { e.preventDefault(); submit(input.value); } }, v.art ? ART.icon(v.art) : null, title(v.title), v.sub ? h('p', null, v.sub) : null, input, h('button.main', { type: 'submit' }, label)));
    setTimeout(function () { input.focus(); }, 50);
  }
  PADS.text = function (v, root, send) {
    var i = h(v.area ? 'textarea' : 'input', { maxLength: v.max, autocomplete: 'off', rows: 3, 'aria-label': v.title, enterKeyHint: 'send' });
    if (v.area) i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); send(i.value); } });
    form(v, root, i, v.button || 'Enviar', send);
  };
  PADS.number = function (v, root, send) {
    form({ title: v.title, art: v.art, sub: v.unit ? 'En ' + v.unit : null }, root, h('input.num', { inputMode: 'numeric', pattern: '[0-9]*', maxLength: 12, autocomplete: 'off', 'aria-label': v.title }), 'Enviar', send);
  };
  PADS.guess = function (v, root, send) {
    var i = h('input', { maxLength: v.max, autocomplete: 'off', 'aria-label': v.title, enterKeyHint: 'send' }), log = h('p.near');
    form(v, root, i, 'Probar', function (s) { if (s.trim()) { send(s); log.textContent = s; } i.value = ''; i.focus(); });
    root.firstChild.appendChild(log);
    return { rt: function (m) { if (m.k === 'miss') { log.textContent = m.near ? 'Casi: ' + log.textContent : 'No es «' + log.textContent + '»'; log.className = 'near' + (m.near ? ' hot' : ''); if (m.near) buzz(40); } } };
  };
  PADS.bomb = function (v, root, send) {
    buzz([60, 40, 60]);
    var i = h('input', { maxLength: 24, autocomplete: 'off', autocapitalize: 'off', spellcheck: false, 'aria-label': 'Palabra', enterKeyHint: 'send', oninput: function () { send({ typing: i.value }); } });
    form({ title: 'Una palabra con' }, root, i, 'Pasar la bomba', function (s) { send({ word: s }); i.select(); });
    root.firstChild.insertBefore(h('div.syl', null, v.syl.toUpperCase()), i);
    return { rt: function (m) { if (m.k === 'no') { shake(i); i.select(); } } };
  };

  // ---------- cartas ----------
  PADS.secret = function (v, root, send) {
    var closed = function () { return [ART.icon('impostor'), h('p', null, 'Mantén pulsado para ver')]; }, card = h('div.secret', null, closed());
    var show = function (on) { fill(card, on ? [h('small', null, v.category), h('b' + (v.word ? '' : '.imp'), null, v.word || 'Eres el impostor'), !v.word ? h('p', null, 'Disimula y descubre la palabra') : null, v.mates.length ? h('p', null, 'Tu cómplice: ' + v.mates.join(', ')) : null] : closed()); card.className = 'secret' + (on ? ' on' : ''); };
    card.addEventListener('pointerdown', press(function () { show(true); }));
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (e) { card.addEventListener(e, function () { show(false); }); });
    fill(root, h('div.choice', null, card, h('button.main', { onclick: function () { send(1); } }, v.button)));
  };
  PADS.ready = function (v, root, send) { fill(root, h('div.wait', null, teamTag(v), me('wow'), h('h1', null, v.title), h('p', null, v.sub), h('button.main', { onclick: function () { send(1); } }, v.button))); };
  var face = function (v) { return h('div.word', null, h('b' + (v.word.length > 14 ? '.long' : ''), null, v.word), v.ban.length ? h('ul', null, v.ban.map(function (w) { return h('li', null, w); })) : null); };
  PADS.card = function (v, root, send) {
    var c = face(v); fill(root, h('div.deck', null, c, h('div.pair', null, h('button.alt', { onclick: function () { send('pass'); } }, 'Pasar'), h('button.main', { onclick: function () { send('ok'); buzz(20); } }, 'Acertada'))));
    return { rt: function (m) { if (m.k === 'no') shake(c); } };
  };
  PADS.judge = function (v, root, send) { fill(root, h('div.deck', null, h('p', null, 'Vigila al otro equipo'), face(v), h('button.foul', { onclick: function () { send('foul'); buzz(60); } }, v.label))); };

  // ---------- palabras ----------
  PADS.cross = function (v, root, send) {
    var words = v.words, open = null, box = h('div.xpad'); fill(root, box); list();
    function list() {
      open = null; var keep = root.scrollTop, left = words.filter(function (w) { return !w.by; });
      fill(box, [0, 1].map(function (d) { var l = left.filter(function (w) { return w.dir === d; }); return l.length ? [h('h2', null, d ? 'Verticales' : 'Horizontales'), l.map(function (w) { return h('button', { onclick: function () { edit(w.id); } }, h('em', null, w.n), h('span', null, w.clue, h('i', null, w.pat.map(function (c) { return h('u' + (c ? '.on' : ''), null, c.toUpperCase()); })))); })] : null; }));
      root.scrollTop = keep;
    }
    function edit(id) {
      var w = words[id], n = w.pat.length, i = h('input', { maxLength: n, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, 'aria-label': w.clue, enterKeyHint: 'send', oninput: draw }), cells = h('div.cells', { onclick: function () { i.focus(); } }); open = { id: id, cells: cells, draw: draw };
      function draw() { var t = i.value.toUpperCase(), pat = words[id].pat; fill(cells, pat.map(function (c, k) { return h('b' + (t[k] ? '.typed' : c ? '.on' : ''), null, t[k] || c.toUpperCase()); })); }
      draw(); fill(box, h('form.form', { onsubmit: function (e) { e.preventDefault(); send({ id: id, w: i.value }); } }, h('p', null, w.n + (w.dir ? ' vertical' : ' horizontal') + ', ' + n + ' letras'), title(w.clue), cells, i, h('button.main', { type: 'submit' }, 'Comprobar'), h('button.alt', { type: 'button', onclick: list }, 'Otra definición')));
      open.input = i; i.focus();
    }
    return { rt: function (m) {
      if (m.k === 'cross') { words = m.words; if (!open) list(); else if (words[open.id].by) { TP.toast('Esa ya está resuelta'); list(); } else open.draw(); }
      if (m.k === 'miss' && open && m.id === open.id) { shake(open.cells); open.input.select(); }
      if (m.k === 'hit') { buzz(30); open = null; TP.toast('¡Bien! Es tuya'); }
    } };
  };
  PADS.soup = function (v, root, send) {
    var s = TP.soup(v, function (id) { return window.COLOR(id); }), S = v.S, id = null, a = null, b = null, words = v.words, list = h('p.words'); draw();
    function draw() { fill(list, words.map(function (w) { return h('span' + (w.by ? '.done' : ''), null, w.label); })); }
    function cell(e) { var r = s.el.getBoundingClientRect(); return [Math.max(0, Math.min(S - 1, Math.floor((e.clientX - r.left) / r.width * S))), Math.max(0, Math.min(S - 1, Math.floor((e.clientY - r.top) / r.height * S)))]; }
    // El trazo se ajusta a la recta más cercana (horizontal, vertical o diagonal).
    function snap(p) { var dx = p[0] - a[0], dy = p[1] - a[1], n = Math.max(Math.abs(dx), Math.abs(dy)); if (!n) return a; var t = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4, ux = Math.round(Math.cos(t)), uy = Math.round(Math.sin(t)); while (n && (a[0] + ux * n < 0 || a[0] + ux * n >= S || a[1] + uy * n < 0 || a[1] + uy * n >= S)) n--; return [a[0] + ux * n, a[1] + uy * n]; }
    s.el.addEventListener('pointerdown', press(function (e) { if (id !== null) return; id = e.pointerId; try { s.el.setPointerCapture(id); } catch (x) { /* ya soltado */ } a = b = cell(e); s.live(a, b); }));
    s.el.addEventListener('pointermove', function (e) { if (e.pointerId !== id) return; b = snap(cell(e)); s.live(a, b); });
    ['pointerup', 'pointercancel'].forEach(function (n) { s.el.addEventListener(n, function (e) { if (e.pointerId !== id) return; id = null; s.live(null); if (n === 'pointerup' && (a[0] !== b[0] || a[1] !== b[1])) send({ a: a, b: b }); }); });
    fill(root, h('div.soupad', null, s.el, list));
    return { rt: function (m) { if (m.k === 'mark') { s.mark(m.m); words[m.i].by = m.m.by; draw(); if (m.m.by === v.me) buzz(30); } if (m.k === 'miss') buzz(60); } };
  };
  PADS.hidden = function (v, root, send) {
    var rows = v.rows, cur = '', grid = h('div.five'), keys = h('div.kb'), best = {};
    function draw() {
      best = {}; rows.forEach(function (r) { r.w.split('').forEach(function (c, i) { best[c] = Math.max(best[c] == null ? -1 : best[c], r.m[i]); }); });
      var out = []; for (var y = 0; y < 6; y++) for (var x = 0; x < 5; x++) { var r = rows[y], c = r ? r.w[x] : y === rows.length ? cur[x] : ''; out.push(h('b' + (r ? '.m' + r.m[x] : c ? '.typed' : ''), null, (c || '').toUpperCase())); } fill(grid, out);
      fill(keys, ['qwertyuiop', 'asdfghjklñ', '>zxcvbnm<'].map(function (l) { return h('div', null, l.split('').map(function (c) { return h('button' + (best[c] != null ? '.m' + best[c] : '') + (c === '>' || c === '<' ? '.wide' : ''), { type: 'button', 'aria-label': c === '>' ? 'Enviar' : c === '<' ? 'Borrar' : c, onpointerdown: press(function () { type(c); }) }, c === '>' ? 'Enviar' : c === '<' ? 'Borrar' : c.toUpperCase()); })); }));
    }
    function type(c) { buzz(8); if (c === '<') cur = cur.slice(0, -1); else if (c === '>') { if (cur.length === 5) send(cur); else { TP.toast('Faltan letras'); shake(grid); } return; } else if (cur.length < 5) cur += c; draw(); }
    draw(); fill(root, h('div.hid', null, grid, keys));
    var kd = function (e) { if (e.key === 'Enter') type('>'); else if (e.key === 'Backspace') type('<'); else if (/^[a-zñ]$/i.test(e.key)) type(e.key.toLowerCase()); }; addEventListener('keydown', kd);
    return { stop: function () { removeEventListener('keydown', kd); }, rt: function (m) { if (m.k === 'row') { rows.push({ w: m.w, m: m.m }); cur = ''; draw(); } if (m.k === 'no') shake(grid); } };
  };
  PADS.letters = function (v, root, send) {
    var used = [], best = v.best, word = h('div.cells'), tiles = h('div.nine'), top = h('p');
    function draw() {
      top.textContent = best ? 'Tu mejor palabra: ' + best.toUpperCase() : 'Forma la palabra más larga'; fill(word, used.length ? used.map(function (i) { return h('b.typed', { onclick: function () { used.splice(used.indexOf(i), 1); draw(); } }, v.tiles[i].toUpperCase()); }) : h('b'));
      fill(tiles, v.tiles.map(function (c, i) { return h('button' + (used.indexOf(i) >= 0 ? '.used' : ''), { onpointerdown: press(function () { var k = used.indexOf(i); if (k < 0) used.push(i); else used.splice(k, 1); buzz(8); draw(); }) }, c.toUpperCase()); }));
    }
    draw(); fill(root, h('div.lett', null, top, word, tiles, h('div.pair', null, h('button.alt', { onclick: function () { used = []; draw(); } }, 'Borrar'), h('button.main', { onclick: function () { send(used.map(function (i) { return v.tiles[i]; }).join('')); } }, 'Enviar'))));
    return { rt: function (m) { if (m.k === 'best') { best = m.w; used = []; buzz(30); draw(); } if (m.k === 'no') shake(word); } };
  };

  // ---------- botones ----------
  PADS.tap = function (v, root, send) {
    var b = h('div.push', null, ART.icon(v.art), h('b', null, v.label)), area = h('div.tap', { role: 'button', 'aria-label': v.label, onpointerdown: press(function () { send('tap'); buzz(15); b.className = 'push hit'; }), onpointerup: up, onpointercancel: up }, b); function up() { b.className = 'push'; }
    fill(root, area); return { rt: function (m) { if (m.k === 'no') shake(b); } };
  };
  PADS.run = function (v, root, send) {
    var last = '', mk = function (k) { return h('button.foot', { 'aria-label': k === 'L' ? 'Izquierda' : 'Derecha', onpointerdown: press(function (e) { if (v.wait) return; send(k); e.currentTarget.className = 'foot hit'; if (last !== k) buzz(8); last = k; }), onpointerup: up, onpointercancel: up }, ART.icon(v.team == null ? 'foot' : 'fist', k)); };
    function up(e) { e.currentTarget.className = 'foot'; }
    fill(root, h('div.run' + (v.wait ? '.off' : ''), null, teamTag(v), h('p', null, v.wait ? 'Prepárate' : 'Alterna izquierda y derecha'), h('div.feet', null, mk('L'), mk('R'))));
  };
  PADS.duo = function (v, root, send) {
    var val = h('b.val', null, v.v), ball = ART.icon('balloon'), n = 0, b = function (o, cls, x) { return h('button.' + cls, { onpointerdown: press(function () { send(o.id); buzz(12); }) }, x, o.label); };
    ball.style.setProperty('--a', '#fff'); fill(root, h('div.duo', null, val, b(v.a, 'a', ball), b(v.b, 'main')));
    var grow = function () { ball.style.transform = 'scale(' + (0.55 + Math.min(34, n) * 0.02) + ')'; }; grow();
    return { rt: function (m) { if (m.k === 'val') { val.textContent = m.v; n++; grow(); } } };
  };
  PADS.simon = function (v, root, send) {
    var seq = [], dots = h('p.dots'), r = TP.ring(function (i) { if (seq.length >= v.len) return; seq.push(i); buzz(12); draw(); r.lit(i, true); setTimeout(function () { r.lit(i, false); }, 130); if (seq.length === v.len) send(seq); });
    function draw() { var l = []; for (var i = 0; i < v.len; i++) l.push(h('i', { style: { backgroundColor: seq[i] == null ? '' : TP.MARKS[seq[i]] } })); fill(dots, l); }
    draw(); fill(root, h('div.simon', null, dots, r.el));
  };
  PADS.odd = function (v, root, send) {
    var box = h('div.odd', { style: { gridTemplateColumns: 'repeat(' + v.cols + ',1fr)' } }); fill(root, box);
    var f = function (x) { var e = ART.who({ avatar: x.a, color: x.c }, x.m || 'idle', 'still', x.l ? [x.l, 0] : null); e.style.transform = 'rotate(' + (x.r || 0) + 'deg)'; return e; };
    for (var i = 0; i < v.size; i++) (function (i) { box.appendChild(h('button', { 'aria-label': 'Casilla ' + (i + 1), onpointerdown: press(function () { send(i); }) }, f(i === v.at ? v.rare : v.common))); })(i);
    return { rt: function (m) { if (m.k === 'no') { buzz(150); box.className = 'odd ice'; setTimeout(function () { box.className = 'odd'; }, 900); } } };
  };

  // ---------- mandos de movimiento ----------
  /** Joystick flotante: nace donde se apoya el dedo, y la palanca eres tú. */
  PADS.stick = function (v, root, send) {
    var id = null, ox = 0, oy = 0, x = 0, y = 0, sent = '', base = h('i.base'), knob = h('i.knob', null, me()), eyes = knob.querySelector('.fc'), hint = h('p', null, v.hint), area = h('div.stick' + (v.flat ? '.flat' : ''), null, teamTag(v), hint, base, knob);
    var place = function (el, a, b) { el.style.left = a + 'px'; el.style.top = b + 'px'; }, look = function () { eyes.style.transform = 'translate(' + x * 9 + 'px,' + y * 7 + 'px)'; };
    function rest() { var r = area.getBoundingClientRect(); ox = r.width / 2; oy = r.height * 0.56; place(base, ox, oy); place(knob, ox, oy); look(); }
    function move(e) { if (e.pointerId !== id) return; var r = area.getBoundingClientRect(), R = 66, dx = e.clientX - r.left - ox, dy = e.clientY - r.top - oy, d = Math.hypot(dx, dy); if (d > R) { ox += dx * (1 - R / d); oy += dy * (1 - R / d); dx *= R / d; dy *= R / d; place(base, ox, oy); } x = dx / R; y = dy / R; place(knob, ox + dx, oy + (v.flat ? 0 : dy)); look(); }
    area.addEventListener('pointerdown', press(function (e) { if (id !== null) return; id = e.pointerId; try { area.setPointerCapture(id); } catch (x) { /* ya soltado */ } var r = area.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top; place(base, ox, oy); move(e); }));
    area.addEventListener('pointermove', move);
    ['pointerup', 'pointercancel'].forEach(function (n) { area.addEventListener(n, function (e) { if (e.pointerId === id) { id = null; x = y = 0; rest(); } }); });
    fill(root, area); rest();
    var iv = setInterval(function () { var m = { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 }, s = m.x + ',' + m.y; if (s !== sent && send(m)) sent = s; }, 40);
    return { stop: function () { clearInterval(iv); }, rt: function (m) { if (m.k === 'hot') { area.classList.toggle('hot', m.on); hint.textContent = m.on ? 'Tienes la patata: pásala' : 'Corre'; if (m.on) buzz([100, 50, 100]); } if (m.k === 'no') shake(knob.firstChild); } };
  };
  PADS.dpad = function (v, root, send) {
    var last = '', svg = TP.svg('svg', { viewBox: '0 0 300 300', class: 'dpad' }), arrow = {};
    svg.appendChild(TP.svg('path', { d: 'M125 0h50a25 25 0 0 1 25 25v75h75a25 25 0 0 1 25 25v50a25 25 0 0 1-25 25h-75v75a25 25 0 0 1-25 25h-50a25 25 0 0 1-25-25v-75H25a25 25 0 0 1-25-25v-50a25 25 0 0 1 25-25h75V25a25 25 0 0 1 25-25z', class: 'plus' }));
    [['U', 0], ['R', 90], ['D', 180], ['L', 270]].forEach(function (d) { var g = TP.svg('g', { transform: 'rotate(' + d[1] + ' 150 150)' }); g.appendChild(TP.svg('circle', { cx: 150, cy: 50, r: 38 })); g.appendChild(TP.svg('path', { d: 'M134 58l16-17 16 17' })); arrow[d[0]] = g; svg.appendChild(g); });
    // Cuenta la dirección respecto al centro: se puede deslizar el pulgar sin levantarlo.
    function at(e) { var r = svg.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2; if (Math.hypot(dx, dy) < 18) return; var k = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'); if (k === last) return; last = k; send(k); buzz(10); Object.keys(arrow).forEach(function (n) { arrow[n].setAttribute('class', n === k ? 'on' : ''); }); }
    var wrap = h('div.dwrap', null, h('p', null, v.hint || 'Desliza sin levantar el dedo'), svg);
    wrap.addEventListener('pointerdown', press(function (e) { try { wrap.setPointerCapture(e.pointerId); } catch (x) { /* ya soltado */ } last = ''; at(e); }));
    wrap.addEventListener('pointermove', function (e) { if (e.buttons || e.pointerType === 'touch') at(e); });
    fill(root, wrap);
  };
  PADS.draw = function (v, root, send) {
    var cv = h('canvas', { width: 1000, height: 1000 }), c = cv.getContext('2d'), strokes = v.strokes, ink = v.inks[0], w = 14, id = null, buf = [], fresh = false, lx, ly;
    function seg(s, from) { var p = s.p; c.strokeStyle = c.fillStyle = s.c; c.lineWidth = s.w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); if (p.length === 2) { c.arc(p[0], p[1], s.w / 2, 0, 7); c.fill(); return; } c.moveTo(p[from], p[from + 1]); for (var i = from + 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }
    function all() { c.fillStyle = '#fff'; c.fillRect(0, 0, 1000, 1000); strokes.forEach(function (s) { seg(s, 0); }); }
    function flush() { if (!buf.length) return; send({ n: fresh ? 1 : 0, c: ink, w: w, p: buf }); fresh = false; buf = []; }
    function pt(e) { var r = cv.getBoundingClientRect(), x = Math.round(Math.max(0, Math.min(1000, (e.clientX - r.left) / r.width * 1000))), y = Math.round(Math.max(0, Math.min(1000, (e.clientY - r.top) / r.height * 1000))); if (Math.hypot(x - lx, y - ly) < 5) return; lx = x; ly = y; var s = strokes[strokes.length - 1]; s.p.push(x, y); buf.push(x, y); seg(s, Math.max(0, s.p.length - 4)); if (buf.length > 300) flush(); }
    cv.addEventListener('pointerdown', press(function (e) { if (id !== null) return; id = e.pointerId; try { cv.setPointerCapture(id); } catch (x) { /* ya soltado */ } flush(); fresh = true; lx = ly = -99; strokes.push({ c: ink, w: w, p: [] }); pt(e); }));
    cv.addEventListener('pointermove', function (e) { if (e.pointerId === id) (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(pt); });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function (e) { if (e.pointerId === id) { id = null; flush(); } }); });
    var inks = h('div.inks'), tools = h('div.tools');
    function bars() {
      fill(inks, v.inks.map(function (k) { return h('button' + (k === ink ? '.on' : ''), { 'aria-label': 'Color ' + k, onclick: function () { ink = k; bars(); } }, h('i', { style: { backgroundColor: k } })); }));
      fill(tools, [6, 14, 34].map(function (k) { return h('button' + (k === w ? '.on' : ''), { 'aria-label': 'Grosor ' + k, onclick: function () { w = k; bars(); } }, h('i', { style: { width: k * 0.6 + 4 + 'px', height: k * 0.6 + 4 + 'px' } })); }),
        h('button', { onclick: function () { flush(); strokes.pop(); send({ undo: 1 }); all(); } }, 'Deshacer'), h('button', { onclick: function () { flush(); strokes.length = 0; send({ clear: 1 }); all(); } }, 'Borrar'));
    }
    all(); bars(); fill(root, h('div.draw', null, h('h2', null, v.word), cv, inks, tools));
    var iv = setInterval(flush, 60); return { stop: function () { clearInterval(iv); } };
  };
})();

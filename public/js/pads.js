/* Los mandos: una función por tipo. Reciben la vista, el contenedor y `send`. Devuelven { rt, stop }. */
(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, PADS = window.PADS = {};
  var buzz = window.buzz = function (p) { if (navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* sin vibración */ } };
  // «pointerdown» en vez de «click»: responde al tocar, no al levantar el dedo.
  var press = function (fn) { return function (e) { e.preventDefault(); fn(e); }; };
  var teamTag = function (v) { return v.team == null ? null : h('p.team', { style: { backgroundColor: TP.TEAM[v.team] } }, 'Equipo ' + ['rojo', 'azul'][v.team]); };

  PADS.wait = function (v, root) {
    if (v.buzz) buzz([80, 40, 160]); else if (v.ok) buzz(25);
    fill(root, h('div.wait' + (v.ok ? '.ok' : '') + (v.bad ? '.bad' : ''), null, h('h1', null, v.title), v.sub ? h('p', null, v.sub) : null));
  };
  PADS.choice = function (v, root, send) {
    fill(root, h('div.choice', null, h('h2' + (v.title.length > 80 ? '.long' : ''), null, v.title), h('div.list' + (v.options.length > 6 ? '.two' : ''), null, v.options.map(function (o) {
      return h('button', { style: { backgroundColor: o.color || (o.mark != null ? TP.MARKS[o.mark] : '#fff') }, onclick: function () { send(o.id); } }, o.mark != null ? h('em', null, o.id) : o.avatar ? h('em', null, o.avatar) : null, h('span', null, o.label));
    }))));
  };
  function form(v, root, input, label, submit) {
    fill(root, h('form.form', { onsubmit: function (e) { e.preventDefault(); submit(input.value); } }, h('h2' + (v.title.length > 80 ? '.long' : ''), null, v.title), v.sub ? h('p', null, v.sub) : null, input, h('button.main', { type: 'submit' }, label)));
    setTimeout(function () { input.focus(); }, 50);
  }
  PADS.text = function (v, root, send) {
    var i = h(v.area ? 'textarea' : 'input', { maxLength: v.max, autocomplete: 'off', rows: 3, 'aria-label': v.title, enterKeyHint: 'send' });
    if (v.area) i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); send(i.value); } });
    form(v, root, i, v.button || 'Enviar', send);
  };
  PADS.number = function (v, root, send) {
    form({ title: v.title, sub: v.unit ? 'En ' + v.unit : null }, root, h('input.num', { inputMode: 'numeric', pattern: '[0-9]*', maxLength: 12, autocomplete: 'off', 'aria-label': v.title }), 'Enviar', send);
  };
  PADS.guess = function (v, root, send) {
    var i = h('input', { maxLength: v.max, autocomplete: 'off', 'aria-label': v.title, enterKeyHint: 'send' }), log = h('p.near');
    form(v, root, i, 'Probar', function (s) { if (s.trim()) { send(s); log.textContent = s; } i.value = ''; i.focus(); });
    root.firstChild.appendChild(log);
    return { rt: function (m) { if (m.k === 'miss') { log.textContent = m.near ? '¡Casi, casi! ' + log.textContent : 'No es «' + log.textContent + '»'; log.className = 'near' + (m.near ? ' hot' : ''); if (m.near) buzz(40); } } };
  };
  PADS.bomb = function (v, root, send) {
    buzz([60, 40, 60]);
    var i = h('input', { maxLength: 24, autocomplete: 'off', autocapitalize: 'off', spellcheck: false, 'aria-label': 'Palabra', enterKeyHint: 'send', oninput: function () { send({ typing: i.value }); } });
    form({ title: '¡Te toca! Palabra con «' + v.syl.toUpperCase() + '»' }, root, i, '¡Pasar la bomba!', function (s) { send({ word: s }); i.select(); });
    return { rt: function (m) { if (m.k === 'no') { buzz(120); i.select(); } } };
  };
  PADS.secret = function (v, root, send) {
    var card = h('div.secret', null, h('p', null, 'Mantén pulsado para ver'));
    var show = function (on) { fill(card, on ? [h('small', null, 'Categoría: ' + v.category), v.word ? h('b', null, v.word) : h('b.imp', null, 'Eres el impostor'), !v.word ? h('p', null, 'Disimula y descubre la palabra.') : null, v.mates.length ? h('p', null, 'Tu cómplice: ' + v.mates.join(', ')) : null] : h('p', null, 'Mantén pulsado para ver')); card.className = 'secret' + (on ? ' on' : ''); };
    card.addEventListener('pointerdown', press(function () { show(true); }));
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (e) { card.addEventListener(e, function () { show(false); }); });
    fill(root, h('div.choice', null, card, h('button.main', { onclick: function () { send(1); } }, v.button)));
  };
  PADS.tap = function (v, root, send) {
    fill(root, h('button.tap' + (v.color === '#3A3F4B' ? '.dark' : ''), { style: { backgroundColor: v.color }, onpointerdown: press(function () { send('tap'); buzz(15); }) }, v.label));
    return { rt: function (m) { if (m.k === 'no') { buzz(150); } } };
  };
  PADS.run = function (v, root, send) {
    var last = '', mk = function (k, label) { return h('button.foot', { style: { backgroundColor: v.team == null ? (k === 'L' ? '#FFD93D' : '#7BD651') : TP.TEAM[v.team] }, onpointerdown: press(function (e) { if (v.wait) return; send(k); e.currentTarget.className = 'foot hit'; if (last !== k) buzz(8); last = k; }), onpointerup: up, onpointercancel: up }, h('span', null, v.pull || v.team != null ? '✊' : '👟'), label); };
    function up(e) { e.currentTarget.className = 'foot'; }
    fill(root, h('div.run' + (v.wait ? '.off' : ''), null, teamTag(v), h('p', null, v.wait ? 'Prepárate…' : 'Alterna: izquierda, derecha, izquierda…'), h('div.feet', null, mk('L', 'IZQ'), mk('R', 'DER'))));
  };
  PADS.duo = function (v, root, send) {
    var val = h('b.val', null, v.v), b = function (o, cls) { return h('button.' + cls, { onpointerdown: press(function () { send(o.id); buzz(12); }) }, h('span', null, o.icon), o.label); };
    fill(root, h('div.duo', null, val, b(v.a, 'a'), b(v.b, 'b')));
    return { rt: function (m) { if (m.k === 'val') val.textContent = m.v; } };
  };
  PADS.simon = function (v, root, send) {
    var seq = [], dots = h('p.dots'); draw();
    function draw() { dots.textContent = new Array(seq.length + 1).join('●') + new Array(v.len - seq.length + 1).join('○'); }
    fill(root, h('div.simon', null, dots, h('div.keys', null, [0, 1, 2, 3].map(function (i) { return h('button', { 'aria-label': ['Rojo', 'Azul', 'Amarillo', 'Verde'][i], style: { backgroundColor: TP.MARKS[i] }, onpointerdown: press(function (e) { if (seq.length >= v.len) return; var el = e.currentTarget; seq.push(i); buzz(12); draw(); el.className = 'lit'; setTimeout(function () { el.className = ''; }, 120); if (seq.length === v.len) send(seq); }) }); }))));
  };
  PADS.odd = function (v, root, send) {
    var box = h('div.odd', { style: { gridTemplateColumns: 'repeat(' + v.cols + ',1fr)', fontSize: 62 / v.cols + 'vmin' } }); fill(root, box);
    for (var i = 0; i < v.size; i++) (function (i) { box.appendChild(h('button', { onpointerdown: press(function () { send(i); }) }, i === v.at ? v.rare : v.common)); })(i);
    return { rt: function (m) { if (m.k === 'no') { buzz(150); box.className = 'odd ice'; setTimeout(function () { box.className = 'odd'; }, 900); } } };
  };
  /** Joystick flotante: nace donde se apoya el dedo. */
  PADS.stick = function (v, root, send) {
    var id = null, ox = 0, oy = 0, x = 0, y = 0, sent = '', base = h('i.base'), knob = h('i.knob'), hint = h('p', null, v.hint), area = h('div.stick' + (v.flat ? '.flat' : ''), null, teamTag(v), hint, base, knob);
    var place = function (el, a, b) { el.style.left = a + 'px'; el.style.top = b + 'px'; };
    function rest() { var r = area.getBoundingClientRect(); ox = r.width / 2; oy = r.height * 0.58; place(base, ox, oy); place(knob, ox, oy); }
    function move(e) { if (e.pointerId !== id) return; var r = area.getBoundingClientRect(), R = 62, dx = e.clientX - r.left - ox, dy = e.clientY - r.top - oy, d = Math.hypot(dx, dy); if (d > R) { ox += dx * (1 - R / d); oy += dy * (1 - R / d); dx *= R / d; dy *= R / d; place(base, ox, oy); } x = dx / R; y = dy / R; place(knob, ox + dx, oy + dy); }
    area.addEventListener('pointerdown', press(function (e) { if (id !== null) return; id = e.pointerId; try { area.setPointerCapture(id); } catch (x) { /* ya soltado */ } var r = area.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top; place(base, ox, oy); move(e); }));
    area.addEventListener('pointermove', move);
    ['pointerup', 'pointercancel'].forEach(function (n) { area.addEventListener(n, function (e) { if (e.pointerId === id) { id = null; x = y = 0; rest(); } }); });
    fill(root, area); rest();
    var iv = setInterval(function () { var m = { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 }, s = m.x + ',' + m.y; if (s !== sent && send(m)) sent = s; }, 40);
    return { stop: function () { clearInterval(iv); }, rt: function (m) { if (m.k === 'hot') { area.classList.toggle('hot', m.on); hint.textContent = m.on ? '¡TIENES LA PATATA! Pásala' : '¡Corre!'; if (m.on) buzz([100, 50, 100]); } if (m.k === 'no') buzz(150); } };
  };
  PADS.dpad = function (v, root, send) {
    var last = '', btn = {}, box = h('div.dpad', null, [['U', '▲'], ['L', '◀'], ['R', '▶'], ['D', '▼']].map(function (d) { return btn[d[0]] = h('i.' + d[0], null, d[1]); }));
    // Cuenta la dirección respecto al centro: se puede deslizar el pulgar sin levantarlo.
    function at(e) { var r = box.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2; if (Math.hypot(dx, dy) < 18) return; var k = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'); if (k === last) return; last = k; send(k); buzz(10); Object.keys(btn).forEach(function (n) { btn[n].className = n + (n === k ? ' on' : ''); }); }
    var wrap = h('div.dwrap', null, v.hint ? h('p', null, v.hint) : null, box);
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
      fill(inks, v.inks.map(function (k) { return h('button' + (k === ink ? '.on' : ''), { 'aria-label': 'Color ' + k, style: { backgroundColor: k }, onclick: function () { ink = k; bars(); } }); }));
      fill(tools, [6, 14, 34].map(function (k) { return h('button' + (k === w ? '.on' : ''), { 'aria-label': 'Grosor ' + k, onclick: function () { w = k; bars(); } }, h('i', { style: { width: k * 0.7 + 4 + 'px', height: k * 0.7 + 4 + 'px' } })); }),
        h('button', { onclick: function () { flush(); strokes.pop(); send({ undo: 1 }); all(); } }, 'Deshacer'), h('button', { onclick: function () { flush(); strokes.length = 0; send({ clear: 1 }); all(); } }, 'Borrar'));
    }
    all(); bars(); fill(root, h('div.draw', null, h('h2', null, 'Dibuja: ', h('b', null, v.word)), cv, inks, tools));
    var iv = setInterval(flush, 60); return { stop: function () { clearInterval(iv); } };
  };
})();

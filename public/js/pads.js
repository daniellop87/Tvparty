/* Los mandos: una función por tipo. Reciben la vista, el contenedor y `send`. Devuelven { rt, stop }. */
(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, PADS = window.PADS = {};
  var buzz = window.buzz = function (p) { if (window.MOTION) MOTION.hush([].concat(p).reduce(function (a, b) { return a + b; }, 0)); if (window.TVApp && TVApp.buzz) return TVApp.buzz([].concat(p).join(',')); if (navigator.vibrate) try { navigator.vibrate(p); } catch (e) { /* sin vibración */ } };
  // «pointerdown» en vez de «click»: responde al tocar, no al levantar el dedo.
  var press = function (fn) { return function (e) { e.preventDefault(); fn(e); }; };
  var me = function (mood, look) { return ART.who(window.ME(), mood, '', look); };
  var teamTag = function (v) { return v.team == null ? null : h('p.team.t' + v.team, null, ART.icon(v.team ? 'moon' : 'sun'), (TP.TEAMS[v.team] === ['Sol', 'Luna'][v.team] ? 'Equipo ' : '') + TP.TEAMS[v.team]); };
  var title = function (t) { return h('h2' + (t.length > 70 ? '.long' : ''), null, t.split('___').reduce(function (o, s, i) { return i ? o.concat(h('i.blank'), s) : [s]; }, [])); };
  function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); buzz(120); }

  PADS.wait = function (v, root) {
    if (v.buzz) buzz([80, 40, 160]); else if (v.ok) buzz(25);
    fill(root, h('div.wait' + (v.ok ? '.ok' : ''), null, teamTag(v), v.art ? ART.icon(v.art) : me(v.ok ? 'happy' : v.bad ? 'dizzy' : 'idle', v.ok || v.bad ? null : [0, -1]), h('h1', null, v.title), v.sub ? h('p', null, v.sub) : null, v.tag ? h('b.fastest', null, v.tag) : null));
  };
  /** La explicación, para leerla a su ritmo, y el botón para pasarla. */
  PADS.brief = function (v, root, send) {
    if (v.ok) buzz(20); var g = v.g || {};
    fill(root, h('div.brief', null, h('div.bfh', { style: { '--a': '#fff' } }, ART.icon(v.game), h('h1', null, g.name || 'Cómo se juega')), h('section', null, h('b', null, 'En tu móvil'), h('p', null, v.hand)), h('section', null, h('b', null, 'Puntos'), h('p', null, v.pts)), h('section', null, h('b', null, 'Consejo'), h('p', null, v.tip)),
      h('div.bff', null, h('button.main', { disabled: !!v.ok, onclick: function () { send('ok'); } }, v.ok ? 'Esperando al resto…' : 'Entendido'), v.boss ? h('button.alt', { onclick: v.boss } , 'Empezar ya') : null)));
  };
  /** Reacciones en directo: cuatro botones que se pueden machacar. */
  PADS.react = function (v, root, send) {
    fill(root, h('div.react', null, h('h2', null, '¿Qué te parece?'), h('div.four', null, [['ja', 'Me parto'], ['love', 'Me encanta'], ['wow', '¿Perdona?'], ['zz', 'Zzz']].map(function (x) {
      var b = h('button', { 'aria-label': x[1] }, ART.icon('r_' + x[0]), h('b', null, x[1])); b.addEventListener('pointerdown', press(function () { send(x[0]); buzz(15); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); })); return b;
    }))));
  };
  /** Un dibujo con otro color de acento. */
  function tinted(name, tint) { var e = ART.icon(name); if (tint) e.style.setProperty('--a', tint); return e; }
  PADS.choice = function (v, root, send) {
    fill(root, h('div.choice', null, teamTag(v), title(v.title), h('div.list' + (v.cards ? '.two.hand' : v.options.length > 5 ? '.two' : ''), null, v.options.map(function (o, i) {
      return h('button', { style: { animationDelay: i * 0.03 + 's' }, onclick: function (e) { var b = e.currentTarget, l = b.parentNode.querySelector('.sent'); if (l) l.classList.remove('sent'); b.classList.add('sent'); buzz(12); send(o.id); } }, o.mark != null ? h('em', { style: { backgroundColor: TP.MARKS[o.mark] } }, o.id) : o.color ? ART.who(o) : o.art ? tinted(o.art, o.tint) : null, h('span' + (o.color && /\S{8}/.test(o.label) ? '.lng' : ''), null, o.label, o.sub ? h('small', null, o.sub) : null));
    }))));
  };
  var draft = { k: '', v: '' };
  /** Lo que se está escribiendo no se pierde: vuelve tras un corte de conexión y se manda solo si se acaba el tiempo. */
  function keep(v, input, send) {
    var k = v.ask + '|' + v.title, tm; if (draft.k === k) input.value = draft.v; else draft = { k: k, v: '' };
    input.addEventListener('input', function () { draft = { k: k, v: input.value }; });
    if (v.ask && v.timer && v.timer.left > 1500) tm = setTimeout(function () { if (input.value.trim()) send(input.value); }, v.timer.left - 450);
    return { stop: function () { clearTimeout(tm); } };
  }
  function form(v, root, input, label, submit) {
    fill(root, h('form.form', { onsubmit: function (e) { e.preventDefault(); submit(input.value); } }, teamTag(v), v.art ? ART.icon(v.art) : null, title(v.title), v.sub ? h('p', null, v.sub) : null, input, h('button.main', { type: 'submit' }, label)));
    setTimeout(function () { input.focus(); }, 50);
  }
  PADS.text = function (v, root, send) {
    var i = h(v.area ? 'textarea' : 'input', { maxLength: v.max, autocomplete: 'off', rows: 3, 'aria-label': v.title, enterKeyHint: 'send' });
    if (v.area) i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); send(i.value); } });
    form(v, root, i, v.button || 'Enviar', send); return keep(v, i, send);
  };
  PADS.number = function (v, root, send) {
    var i = h('input.num', { inputMode: 'numeric', pattern: '[0-9]*', maxLength: 12, autocomplete: 'off', 'aria-label': v.title });
    form({ title: v.title, art: v.art, sub: v.unit ? 'En ' + v.unit : null }, root, i, 'Enviar', send); return keep(v, i, send);
  };
  PADS.guess = function (v, root, send) {
    var i = h('input', { maxLength: v.max, autocomplete: 'off', 'aria-label': v.title, enterKeyHint: 'send' }), log = h('p.near');
    form(v, root, i, 'Probar', function (s) { if (s.trim()) { send(s); log.textContent = s; } i.value = ''; i.focus(); });
    root.firstChild.appendChild(log);
    return { rt: function (m) { if (m.k === 'hit') { log.textContent = '¡Está! ' + m.text; log.className = 'near hot'; buzz(30); } if (m.k === 'miss') { log.textContent = m.dup ? 'Esa ya ha salido' : m.near ? 'Casi: ' + log.textContent : 'No es «' + log.textContent + '»'; log.className = 'near' + (m.near ? ' hot' : ''); if (m.near) buzz(40); } } };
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
    var b = h('div.push', null, tinted(v.art, v.tint), h('b', null, v.label)), area = h('div.tap', { role: 'button', 'aria-label': v.label, onpointerdown: press(function () { send('tap'); buzz(15); b.className = 'push hit'; }), onpointerup: up, onpointercancel: up }, b); function up() { b.className = 'push'; }
    if (v.team == null) fill(root, area); else if (v.solo) fill(root, h('div.crewtap', null, teamTag(v), area)); else { var sync = h('p.sync', null, 'Todos a la vez'); fill(root, h('div.crewtap', null, teamTag(v), area, sync)); }
    return { again: function (n) { b.lastChild.textContent = n.label; }, rt: function (m) { if (m.k === 'floor') { b.lastChild.textContent = m.n + (m.toy ? ' peluche' : ' piso') + (m.n === 1 ? '' : 's'); if (m.sharp) buzz([20, 20, 40]); } if (m.k === 'no') shake(b); if (m.k === 'sync' && sync) { sync.textContent = m.q === 1 ? '¡A la vez!' : m.me ? 'Has remado con el ' + Math.round(m.q * 100) + ' %' : 'Te has perdido esa'; sync.className = 'sync' + (m.q === 1 ? ' ok' : ''); if (m.q === 1) buzz(30); } } };
  };
  /** La letra, para quien juzga. Si el vídeo dura como la grabación, avanza sola; si no, se busca con el dedo. */
  PADS.lyrics = function (v, root, send) {
    var t0 = Date.now() - v.at * 1000, now = -1, held = 0, rows = v.lines.map(function (l) { return h('p', null, l[1]); }), list = h('div.verses', { tabindex: 0, 'aria-label': 'Letra de la canción', onpointerdown: function () { held = Date.now(); }, onscroll: function () { if (held && Date.now() - held < 4000) held = Date.now(); } }, rows), note = h('p.now', { role: 'status' });
    function hush(on) { v.cut = on; box.classList.toggle('cut', on); note.textContent = on ? 'Sin música: ¿lo está clavando?' : v.sync ? 'Sigue la letra' : 'La letra va a ojo: búscala con el dedo'; }
    function move() {
      var t = (Date.now() - t0) / 1000 + 0.2, i = -1; while (i + 1 < v.lines.length && v.lines[i + 1][0] <= t) i++; if (i === now) return;
      if (v.sync) { if (rows[now]) rows[now].className = ''; if (rows[i]) rows[i].className = 'on'; } now = i; var e = rows[Math.max(0, i)]; if (Date.now() - held > 4000) list.scrollTo({ top: e.offsetTop - list.clientHeight * 0.32, behavior: 'smooth' });
    }
    var box = h('div.lyrics' + (v.sync ? '.timed' : ''), null, note, list, h('button.main', { onpointerdown: press(function () { send('tap'); buzz(15); }) }, '¡Bravo!')); hush(v.cut); fill(root, box); move(); var iv = setInterval(move, 200);
    return { stop: function () { clearInterval(iv); }, rt: function (m) { if (m.k === 'at') { t0 = Date.now() - m.at * 1000; move(); } if (m.k === 'hush') { hush(m.on); buzz(m.on ? 60 : 20); } } };
  };
  PADS.run = function (v, root, send) {
    var last = '', mk = function (k) { return h('button.foot', { 'aria-label': k === 'L' ? 'Izquierda' : 'Derecha', onpointerdown: press(function (e) { if (v.wait) return; send(k); e.currentTarget.className = 'foot hit'; if (last !== k) buzz(8); last = k; }), onpointerup: up, onpointercancel: up }, ART.icon(v.arrows ? 'left' : v.team == null ? 'foot' : 'fist', v.arrows ? 'arr ' + k : k)); };
    function up(e) { e.currentTarget.className = 'foot'; }
    var say = h('p'), box = h('div.run', null, teamTag(v), say, h('div.feet', null, mk('L'), mk('R'))), again = function (n) { v = n; last = ''; box.className = 'run' + (v.wait ? ' off' : ''); say.textContent = v.wait ? 'Prepárate' : v.hint || 'Alterna izquierda y derecha'; };
    again(v); fill(root, box); return { again: again, rt: function (m) { if (m.k === 'step') { say.textContent = 'Paso ' + m.n + ' de ' + m.of; buzz(20); } if (m.k === 'no') { say.textContent = '¡Crac! Al principio'; shake(box); buzz([160, 60, 80]); } } };
  };
  /** Teclas que bajan: se pinta aquí mismo para que responda al dedo y el servidor solo lo confirma. */
  PADS.tiles = function (v, root, send) {
    var i = v.at, off = 0, lane = h('div.lanes'), say = h('p'), rows = {}, box = h('div.keys', null, say, lane), H = 4;
    function row(k) { var r = h('div.krow'), c; for (c = 0; c < v.cols; c++) r.appendChild(h('i' + (c === v.seq[k] ? '.on' : ''))); return r; }
    function draw() {
      for (var k in rows) if (+k < i || +k > i + H) { lane.removeChild(rows[k]); delete rows[k]; }
      for (k = i; k < Math.min(v.seq.length, i + H + 1); k++) { if (!rows[k]) { rows[k] = row(k); rows[k].style.transform = 'translateY(' + (H - 1 - (k - i) - 1) * 100 + '%)'; lane.appendChild(rows[k]); void rows[k].offsetWidth; } rows[k].style.transform = 'translateY(' + (H - 1 - (k - i)) * 100 + '%)'; }
      say.textContent = v.wait ? 'Prepárate' : i >= v.seq.length ? '¡Hecho!' : 'Quedan ' + (v.seq.length - i);
    }
    lane.addEventListener('pointerdown', press(function (e) {
      if (v.wait || off || i >= v.seq.length) return; var r = lane.getBoundingClientRect(), c = Math.max(0, Math.min(v.cols - 1, Math.floor((e.clientX - r.left) / r.width * v.cols)));
      send({ i: i, c: c }); if (c === v.seq[i]) { i++; buzz(10); return draw(); }
      var cell = rows[i].children[c]; cell.className = 'bad'; buzz(180); lane.className = 'lanes ice'; off = setTimeout(function () { off = 0; cell.className = ''; lane.className = 'lanes'; }, 950);
    }));
    fill(root, box); draw();
    return { again: function (n) { v = n; i = n.at; for (var k in rows) lane.removeChild(rows[k]); rows = {}; draw(); }, stop: function () { clearTimeout(off); }, rt: function (m) { if (m.k === 'at' && m.at !== i) { i = m.at; for (var k in rows) lane.removeChild(rows[k]); rows = {}; draw(); } } };
  };
  /** Nave: arriba la orden que hay que cantar; abajo, los botones que otros te pedirán. */
  PADS.ship = function (v, root, send) {
    var order = h('div.order'), keys = h('div.gear'), box = h('div.ship', null, order, keys), stop;
    function tell(o, hush) {
      if (stop) stop(); stop = null; order.className = 'order' + (hush ? ' hush' : ''); if (hush) { fill(order, h('small', null, 'Silencio de radio'), h('b', null, '¡No toques nada!')); return buzz([200, 80, 200]); }
      if (!o) return fill(order, h('small', null, 'Tu orden'), h('b', null, v.wait ? 'Prepárate para gritar' : 'Un segundo…')); var bar = h('i'); fill(order, h('small', null, 'Dilo en voz alta'), h('b', null, o.text), h('div.fuse', null, bar));
      stop = TP.countdown({ total: o.total, left: o.left }, function (f) { bar.style.transform = 'scaleX(' + f + ')'; if (f < 0.35) order.className = 'order hot'; });
    }
    function gear() { fill(keys, v.controls.map(function (c, i) { return h('button.kb' + i % 4, { onpointerdown: press(function (e) { if (v.wait) return; send(c.id); buzz(15); var b = e.currentTarget; b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); }) }, h('i'), h('b', null, c.label)); })); box.className = 'ship' + (v.wait ? ' off' : ''); }
    gear(); tell(v.order); fill(root, box);
    return { again: function (n) { v = n; gear(); tell(v.order); }, stop: function () { if (stop) stop(); }, rt: function (m) { if (m.k === 'order') tell(m.o, m.hush); if (m.k === 'no') shake(keys); if (m.k === 'yes') { keys.classList.remove('yes'); void keys.offsetWidth; keys.classList.add('yes'); buzz([20, 30, 20]); } } };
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
    var iv = setInterval(function () { var m = { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 }, s = m.x + ',' + m.y; if (s !== sent && send(m)) sent = s; }, 25);
    return { again: function (n) { hint.textContent = n.hint; area.classList.remove('hot'); sent = ''; }, stop: function () { clearInterval(iv); }, rt: function (m) { if (m.k === 'hot') { area.classList.toggle('hot', m.on); hint.textContent = m.on ? 'Tienes la patata: pásala' : 'Corre'; if (m.on) buzz([100, 50, 100]); } if (m.k === 'no') shake(knob.firstChild); } };
  };
  /** El mapa del lazarillo: lo ve quien guía, y la ficha se mueve sola según anda su pareja. */
  PADS.maze = function (v, root) {
    var S = v.S, U = 40, W = S * U, d = '', at = v.at, dot = TP.svg('g', { class: 'mdot' }), svg = TP.svg('svg', { viewBox: '-5 -5 ' + (W + 10) + ' ' + (W + 10), class: 'maze' }), tip = h('p', null, v.wait ? 'Estudia el camino' : 'Dile por dónde ir');
    for (var i = 0; i < S * S; i++) { var x = i % S * U, y = Math.floor(i / S) * U; if (v.go[i].indexOf('R') < 0) d += 'M' + (x + U) + ' ' + y + 'v' + U; if (v.go[i].indexOf('D') < 0) d += 'M' + x + ' ' + (y + U) + 'h' + U; }
    svg.appendChild(TP.svg('rect', { x: W - U + 5, y: W - U + 5, width: U - 10, height: U - 10, rx: 9, class: 'mgoal' })); svg.appendChild(TP.svg('path', { d: 'M0 0h' + W + 'v' + W + 'H0z' + d, class: 'mwall' })); dot.appendChild(TP.svg('circle', { cx: U / 2, cy: U / 2, r: 12 })); svg.appendChild(dot);
    function put() { dot.style.transform = 'translate(' + at % S * U + 'px,' + Math.floor(at / S) * U + 'px)'; } put();
    fill(root, h('div.mzpad', null, h('h2', null, 'Guía a ' + v.mate), svg, tip));
    return { again: function (n) { at = n.at; put(); tip.textContent = 'Dile por dónde ir'; }, rt: function (m) { if (m.k === 'at') { at = m.n; put(); buzz(8); } if (m.k === 'bump') { shake(svg); tip.textContent = '¡Pared!'; } } };
  };
  PADS.dpad = function (v, root, send) {
    var last = '', svg = TP.svg('svg', { viewBox: '0 0 300 300', class: 'dpad' }), arrow = {};
    svg.appendChild(TP.svg('path', { d: 'M125 0h50a25 25 0 0 1 25 25v75h75a25 25 0 0 1 25 25v50a25 25 0 0 1-25 25h-75v75a25 25 0 0 1-25 25h-50a25 25 0 0 1-25-25v-75H25a25 25 0 0 1-25-25v-50a25 25 0 0 1 25-25h75V25a25 25 0 0 1 25-25z', class: 'plus' }));
    [['U', 0], ['R', 90], ['D', 180], ['L', 270]].forEach(function (d) { var g = TP.svg('g', { transform: 'rotate(' + d[1] + ' 150 150)' }); g.appendChild(TP.svg('circle', { cx: 150, cy: 50, r: 38 })); g.appendChild(TP.svg('path', { d: 'M134 58l16-17 16 17' })); arrow[d[0]] = g; svg.appendChild(g); });
    // Cuenta la dirección respecto al centro: se puede deslizar el pulgar sin levantarlo.
    function at(e) { var r = svg.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2; if (Math.hypot(dx, dy) < 18) return; var k = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'); if (k === last) return; last = k; send(k); buzz(10); Object.keys(arrow).forEach(function (n) { arrow[n].setAttribute('class', n === k ? 'on' : ''); }); }
    var tip, wrap = h('div.dwrap', null, teamTag(v), tip = h('p', null, v.hint || 'Desliza sin levantar el dedo'), svg), on = null;
    wrap.addEventListener('pointerdown', press(function (e) { try { wrap.setPointerCapture(e.pointerId); } catch (x) { /* ya soltado */ } last = ''; on = e; at(e); }));
    wrap.addEventListener('pointermove', function (e) { if (e.buttons || e.pointerType === 'touch') { on = e; at(e); } });
    ['pointerup', 'pointercancel'].forEach(function (n) { wrap.addEventListener(n, function () { on = null; }); });
    fill(root, wrap); return { again: function (n) { tip.textContent = n.hint || 'Desliza sin levantar el dedo'; last = ''; if (on) at(on); }, rt: function (m) { if (m.k === 'bump') { shake(svg); last = ''; } } };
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
    var iv = setInterval(flush, 40); return { stop: function () { clearInterval(iv); } };
  };

  // ---------- letras en guerra ----------
  PADS.boggle = function (v, root, send) {
    var S = v.S, path = [], down = null, tap = false, from = 0, thaw = 0, spin = false, until = 0, rush = v.rush, timers = [], special = v.special, rank = v.rank, powers = v.powers, tiles = [], picking = null;
    var word = h('button.bword', { onclick: function () { if (path.length > 1) go(); } }), place = h('span'), pts = h('b', null, v.score), bar = h('div.powers'), foes = h('div.foes'), line = TP.svg('polyline', { class: 'path' }), svg = TP.svg('svg', { viewBox: '0 0 100 100' });
    svg.appendChild(line); var grid = h('div.btiles', { style: { gridTemplateColumns: 'repeat(' + S + ',1fr)' } }, v.cells.map(function (c) { var e = h('b', null, c.toUpperCase()); tiles.push(e); return e; })), veil = h('div.veil'), box = h('div.bbox', null, grid, svg, veil);
    function marks() { tiles.forEach(function (e, i) { e.className = (special[i] || '') + (path.indexOf(i) >= 0 ? ' on' : ''); }); line.setAttribute('points', path.map(function (i) { return (i % S + 0.5) * 100 / S + ',' + (Math.floor(i / S) + 0.5) * 100 / S; }).join(' ')); }
    function show(t, cls) { word.textContent = t; word.className = 'bword' + (cls ? ' ' + cls : ''); }
    function idle() { if (!path.length) show(rush ? 'Todo vale doble' : 'Desliza por las letras', 'dim'); }
    function draw() { marks(); if (path.length) show(path.map(function (i) { return v.cells[i].toUpperCase(); }).join('')); else idle(); }
    function go() { if (path.length > 2) send({ w: path }); path = []; tap = false; draw(); }
    // Solo cuenta el centro de cada letra: así las diagonales salen a la primera.
    function at(e, all) { var r = grid.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; if (spin) { x = 1 - x; y = 1 - y; } x *= S; y *= S; var cx = Math.floor(x), cy = Math.floor(y); if (cx < 0 || cy < 0 || cx >= S || cy >= S || (!all && Math.hypot(x - cx - 0.5, y - cy - 0.5) > 0.4)) return -1; return cy * S + cx; }
    function near(a, b) { return Math.abs(a % S - b % S) <= 1 && Math.abs(Math.floor(a / S) - Math.floor(b / S)) <= 1; }
    function add(i) { var k = path.indexOf(i); if (i < 0) return; if (k >= 0) { if (k === path.length - 2) path.pop(); else return; } else if (!path.length || near(i, path[path.length - 1])) path.push(i); else return; buzz(7); draw(); }
    box.addEventListener('pointerdown', press(function (e) {
      if (until > Date.now()) { send({ melt: 1 }); until -= 300; buzz(12); shake(veil); return; }
      if (down !== null || Date.now() < thaw) return; var i = at(e, true); if (i < 0) return; down = e.pointerId; try { box.setPointerCapture(down); } catch (x) { /* ya soltado */ }
      if (tap && path.length) { if (i === path[path.length - 1] && path.length > 2) { down = null; return go(); } if (!near(i, path[path.length - 1]) || path.indexOf(i) >= 0) path = []; } else path = []; tap = false; from = path.length; add(i);
    }));
    box.addEventListener('pointermove', function (e) { if (e.pointerId === down) (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(function (x) { var n = path.length; add(at(x)); if (path.length !== n && tap !== 'drag') { tap = 'drag'; if (from) { path = path.slice(from); draw(); } } }); });
    ['pointerup', 'pointercancel'].forEach(function (n) { box.addEventListener(n, function (e) { if (e.pointerId !== down) return; down = null; if (tap === 'drag') go(); else { tap = true; } }); });
    function slots() {
      var l = []; for (var i = 0; i < 3; i++) l.push(powers[i] ? h('button' + (picking === i ? '.on' : ''), { onclick: (function (i) { return function () { choose(i); }; })(i) }, ART.icon(powers[i]), h('small', null, TP.POWERS[powers[i]])) : h('span', null, ART.icon('gift'))); fill(bar, l);
    }
    function choose(i) {
      var k = powers[i]; if (k === 'mirror' || k === 'turbo') { send({ use: k }); buzz(20); picking = null; return slots(); }
      picking = picking === i ? null : i; slots(); targets();
    }
    function targets() {
      foes.className = 'foes' + (picking === null ? '' : ' open'); if (picking === null) return; var k = powers[picking];
      fill(foes, h('p', null, { ice: '¿A quién congelas?', ink: '¿A quién manchas?', spin: '¿A quién pones del revés?', steal: '¿A quién robas?' }[k]), h('div', null, rank.filter(function (r) { return r[0] !== window.MYID(); }).map(function (r) { var p = window.PLAYER(r[0]); return h('button', { onclick: function () { send({ use: k, to: r[0] }); buzz([20, 30, 40]); picking = null; slots(); targets(); } }, ART.who(p, 'idle', 'still'), h('b', null, p.name), h('small', null, r[1])); })));
    }
    function seat() { var i = rank.map(function (r) { return r[0]; }).indexOf(window.MYID()); place.textContent = i < 0 || v.solo ? 'Puntos' : i + 1 + '.º'; }
    function off(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function fx(m) {
      var ms = m.s * 1000, from = m.from; box.classList.remove('hit');
      if (m.p === 'turbo') { root.firstChild.classList.add('turbo'); return off(ms, function () { root.firstChild.classList.remove('turbo'); }); }
      buzz([120, 60, 120]); path = []; down = null; tap = false; draw();
      if (m.p === 'ice') { until = Date.now() + ms; fill(veil, ART.icon('ice'), h('b', null, 'Toca para romper el hielo')); veil.className = 'veil ice'; var iv = setInterval(function () { if (Date.now() > until) { clearInterval(iv); until = 0; thaw = Date.now() + 350; veil.className = 'veil'; fill(veil); } }, 80); timers.push(iv); }
      if (m.p === 'ink') { var b = [], i; for (i = 0; i < 7; i++) b.push(h('i', { style: { left: Math.random() * 80 - 5 + '%', top: Math.random() * 80 - 5 + '%', width: 24 + Math.random() * 20 + '%', height: 24 + Math.random() * 20 + '%' } })); if (!until) { fill(veil, b); veil.className = 'veil ink'; } off(ms, function () { if (veil.className === 'veil ink') { veil.className = 'veil'; fill(veil); } }); }
      if (m.p === 'spin') { spin = true; grid.parentNode.classList.add('spun'); off(ms, function () { spin = false; path = []; down = null; draw(); grid.parentNode.classList.remove('spun'); }); }
      TP.toast(from + { ice: ' te ha congelado', ink: ' te ha llenado de tinta', spin: ' te ha puesto del revés', steal: ' te ha robado ' + m.n }[m.p]);
    }
    fill(root, h('div.bogpad', null, h('div.bhead', null, place, pts), word, box, h('div.under', null, bar, foes))); draw(); slots(); seat();
    return { stop: function () { timers.forEach(function (t) { clearTimeout(t); clearInterval(t); }); }, rt: function (m) {
      if (m.k === 'me') { powers = m.powers; pts.textContent = m.score; if (picking !== null && !powers[picking]) picking = null; slots(); targets(); }
      if (m.k === 'word') { buzz(m.pts > 300 ? [30, 30, 60] : 25); show(m.word.toUpperCase() + '  +' + m.pts, 'ok'); if (m.won) TP.toast('¡Regalo! ' + TP.POWERS[m.won]); off(900, function () { if (!path.length) idle(); }); }
      if (m.k === 'no') { show(m.word.toUpperCase() + ': ' + m.why.toLowerCase(), 'bad'); shake(word); off(900, function () { if (!path.length) idle(); }); }
      if (m.k === 'spec') { special = m.special; marks(); } if (m.k === 'rank') { rank = m.rank; seat(); }
      if (m.k === 'fx') fx(m); if (m.k === 'saved') { TP.toast('¡Tu espejo se la ha devuelto!'); buzz(60); } if (m.k === 'rush') { rush = true; root.firstChild.classList.add('rush'); if (!path.length) idle(); }
    } };
  };

  // ---------- equipos, segunda tanda ----------
  var cell = function (w, cls) { return 'cw.' + cls + (w.w.length > 8 ? '.long' : ''); };
  PADS.clue = function (v, root, send) {
    var n = 1, i = h('input', { maxLength: 18, autocomplete: 'off', placeholder: 'Una sola palabra', 'aria-label': 'Pista', enterKeyHint: 'send' }), num = h('div.seg');
    function nums() { var l = []; for (var k = 1; k <= v.max; k++) (function (k) { l.push(h('button' + (k === n ? '.on' : ''), { type: 'button', 'aria-pressed': k === n, onclick: function () { n = k; nums(); } }, k)); })(k); num.style.gridTemplateColumns = 'repeat(' + v.max + ',1fr)'; fill(num, l); } nums();
    fill(root, h('form.form.clue', { onsubmit: function (e) { e.preventDefault(); send({ w: i.value, n: n }); } }, teamTag(v), h('div.cwg', null, v.words.map(function (w, k) { return h('div.' + cell(w, 'k' + v.key[k]) + (w.s != null ? '.gone' : ''), null, w.w); })), h('p', null, 'Las vuestras son las ' + (v.team ? 'negras' : 'amarillas') + '. La roja es la bomba.'), i, h('p.lab', null, '¿Cuántas casillas abarca?'), num, h('button.main', { type: 'submit' }, 'Dar la pista')));
  };
  PADS.codes = function (v, root, send) {
    var mine = null, tally = {}, box = h('div.cwg.big'), stop = v.stop ? h('button.alt', { onclick: function () { mine = 'stop'; send('stop'); draw(); } }, 'Nos plantamos') : null;
    var els = v.words.map(function (w, i) { return h('button.' + cell(w, w.s != null ? 's' + w.s : 'u'), { disabled: w.s != null, onclick: function () { mine = i; send(i); buzz(12); draw(); } }, w.w); }); fill(box, els);
    function draw() { els.forEach(function (b, i) { var n = tally[i] || 0, e = b.querySelector('em'); b.classList.toggle('on', mine === i); if (!n && e) b.removeChild(e); else if (n && e) e.textContent = n; else if (n) b.appendChild(h('em', null, n)); }); if (stop) stop.className = 'alt' + (mine === 'stop' ? ' on' : ''); }
    draw(); fill(root, h('div.choice', null, teamTag(v), h('h2', null, v.clue.w + ', ' + v.clue.n), box, stop));
    return { rt: function (m) { if (m.k === 'votes') { tally = {}; Object.keys(m.votes).forEach(function (id) { tally[m.votes[id]] = (tally[m.votes[id]] || 0) + 1; }); draw(); } } };
  };
  PADS.wave = function (v, root, send) {
    var clue = v.mode === 'clue', d = TP.dial(clue ? v.target : null), ends = h('div.ends', null, h('b', null, v.a), h('b', null, v.b)), sent = 0;
    if (clue) { d.needle(v.target); var i = h('input', { maxLength: 40, autocomplete: 'off', placeholder: 'Tu pista', 'aria-label': 'Pista', enterKeyHint: 'send' }); return fill(root, h('form.form', { onsubmit: function (e) { e.preventDefault(); send(i.value); } }, teamTag(v), h('h2', null, 'Algo que caiga justo aquí'), d.el, ends, i, h('button.main', { type: 'submit' }, 'Dar la pista'))) && undefined; }
    var x = v.x, ok = h('button.main', { onclick: function () { send({ x: x, ok: 1 }); ok.textContent = 'Clavada. Esperando al resto'; ok.className = 'alt'; } }, 'Clavar la aguja'); d.needle(x);
    function move(e) { var r = d.el.getBoundingClientRect(), a = Math.atan2(r.top + r.height * 0.91 - e.clientY, e.clientX - r.left - r.width / 2); if (a < 0) a = a < -Math.PI / 2 ? Math.PI : 0; x = Math.round((1 - a / Math.PI) * 1000) / 10; d.needle(x); var now = Date.now(); if (now - sent > 70) { sent = now; send({ x: x }); } }
    var on = false; d.el.addEventListener('pointerdown', press(function (e) { on = true; try { d.el.setPointerCapture(e.pointerId); } catch (q) { /* ya soltado */ } move(e); })); d.el.addEventListener('pointermove', function (e) { if (on) move(e); }); ['pointerup', 'pointercancel'].forEach(function (n) { d.el.addEventListener(n, function () { if (on) { on = false; send({ x: x }); } }); });
    fill(root, h('div.choice.tune', null, teamTag(v), h('h2', null, v.clue), d.el, ends, h('p', null, 'Arrastra la aguja. La gris es la media del equipo.'), ok));
    return { rt: function (m) { if (m.k === 'needle') d.ghost(m.x); } };
  };

  // ---------- cuarta tanda ----------
  PADS.tutti = function (v, root, send) {
    var note = h('p.near'), t = null, inputs = v.cats.map(function (c) { return h('input', { maxLength: 28, autocomplete: 'off', autocapitalize: 'sentences', placeholder: v.letter + '…', 'aria-label': c, enterKeyHint: 'next', oninput: function () { clearTimeout(t); t = setTimeout(push, 160); }, onkeydown: function (e) { if (e.key !== 'Enter') return; e.preventDefault(); var n = inputs[inputs.indexOf(e.currentTarget) + 1]; if (n) n.focus(); else push(1); } }); }); if (v.a) inputs.forEach(function (i, k) { i.value = v.a[k] || ''; });
    function push(stop) { clearTimeout(t); send({ a: inputs.map(function (i) { return i.value; }), stop: stop === 1 ? 1 : 0 }); }
    var b = h('button.main.stop', { type: 'button', onclick: function () { push(1); } }, '¡Stop!');
    fill(root, h('div.form.tutti', null, h('div.lt', null, v.letter), inputs.map(function (x, i) { return h('label', null, h('span', null, v.cats[i]), x); }), note, b)); setTimeout(function () { inputs[0].focus(); }, 50);
    return { stop: function () { clearTimeout(t); }, rt: function (m) { if (m.k === 'stop') { buzz([80, 50, 80]); note.className = 'near hot'; note.textContent = m.me ? '¡Stop! A ver qué han puesto los demás' : m.by + ' ha parado: ¡cinco segundos!'; b.disabled = true; push(); } } };
  };
  PADS.order = function (v, root, send) {
    var sel = [], list = h('div.list'), ok = h('button.main', { onclick: function () { if (sel.length === 4) send(sel); } }, 'Así está bien');
    function draw() { fill(list, v.items.map(function (o) { var k = sel.indexOf(o.id); return h('button' + (k >= 0 ? '.pick' : ''), { onclick: function () { if (k >= 0) sel.splice(k, 1); else sel.push(o.id); buzz(12); draw(); } }, h('em.slot' + (k >= 0 ? '.on' : ''), null, k >= 0 ? k + 1 : ''), h('span', null, o.label)); })); ok.disabled = sel.length < 4; }
    draw(); fill(root, h('div.choice', null, title(v.title), list, ok));
  };
  PADS.goal = function (v, root, send) {
    fill(root, h('div.goalpad', null, teamTag(v), h('h2', null, v.role === 'kick' ? '¿Dónde tiras?' : '¿Dónde te lanzas?'), h('div.net', null, ['arriba a la izquierda', 'arriba al centro', 'arriba a la derecha', 'abajo a la izquierda', 'abajo al centro', 'abajo a la derecha'].map(function (n, i) { return h('button', { 'aria-label': n, onclick: function () { send(i); buzz(40); } }, v.role === 'kick' ? ART.icon('ball') : ART.icon('mime')); })), h('p', null, v.role === 'kick' ? 'Arriba cuesta más pararlo, pero se puede ir fuera.' : 'Aciertas el lado, y la mitad es tuya.')));
  };
  PADS.hold = function (v, root, send) {
    var ch = me(''), hint = h('p', null, v.hint), area = h('div.hold', { role: 'button', 'aria-label': v.hint }, v.plain ? null : h('div.lamp'), v.plain ? ART.icon(v.art || 'lander') : ch, hint), id = null, state = 'go', on = function (x) { if (v.wait) return; area.classList.toggle('go', x); send(x ? 1 : 0); };
    area.addEventListener('pointerdown', press(function (e) { if (id !== null) return; id = e.pointerId; try { area.setPointerCapture(id); } catch (x) { /* ya soltado */ } on(true); })); ['pointerup', 'pointercancel'].forEach(function (n) { area.addEventListener(n, function (e) { if (e.pointerId !== id) return; id = null; on(false); }); });
    fill(root, area);
    return { again: function (n) { v = n; hint.textContent = n.hint; if (id !== null) on(true); }, stop: function () { if (id !== null) send(0); }, rt: function (m) { if (m.k === 'state') { state = m.s; area.classList.remove('s-go', 's-turn', 's-look'); area.classList.add('s-' + state); hint.textContent = state === 'look' ? '¡Suelta!' : state === 'turn' ? 'Cuidado…' : 'Corre'; if (state === 'turn') buzz(40); } if (m.k === 'caught') { shake(ch); hint.textContent = '¡Te ha visto! Levanta el dedo y vuelve a pulsar'; area.classList.remove('go'); } } };
  };
  PADS.pairs = function (v, root, send) {
    var got = v.got.slice(), up = [], lock = null, els = v.cards.map(function (c, i) { return h('button', { 'aria-label': 'Carta ' + (i + 1), onclick: function () { flip(i); } }, h('i'), ART.icon(c)); });
    function draw() { els.forEach(function (e, i) { e.className = got.indexOf(i) >= 0 ? 'up got' : up.indexOf(i) >= 0 ? 'up' : ''; }); }
    function flip(i) {
      if (lock) { clearTimeout(lock); lock = null; up = []; } if (got.indexOf(i) >= 0 || up.indexOf(i) >= 0) return draw(); up.push(i); buzz(8); draw(); if (up.length < 2) return;
      var a = up[0]; send([a, i]); if (v.cards[a] === v.cards[i]) { got.push(a, i); up = []; buzz(35); draw(); } else lock = setTimeout(function () { lock = null; up = []; draw(); }, 750);
    }
    draw(); fill(root, h('div.memo' + (v.cards.length > 12 ? '.m16' : ''), null, els)); return { stop: function () { clearTimeout(lock); } };
  };
  /** Cartón del bingo de bolas: se tacha y, si hay premio, se grita. */
  PADS.balls = function (v, root, send) {
    var got = v.got.slice(), line = v.line, note = null, head = h('p.bhead', { role: 'status' }), cells = v.cells.map(function (n, i) { return h('button' + (got.indexOf(i) >= 0 ? '.on' : ''), { 'aria-label': 'Número ' + n, 'aria-pressed': String(got.indexOf(i) >= 0), onpointerdown: press(function () { if (got.indexOf(i) < 0 && !box.classList.contains('locked')) { send(i); buzz(12); } }) }, h('b', null, n)); });
    var box = h('div.bcarton.nums', null, cells), go = h('button.main.shoutb', { onpointerdown: press(function () { if (!box.classList.contains('locked')) { send('shout'); buzz(40); } }) });
    function idle() { return 9 - got.length === 0 ? '¡Lo tienes! ¡Canta!' : 9 - got.length === 1 ? '¡Te falta una!' : got.length ? 'Te faltan ' + (9 - got.length) : 'Tacha los números que salgan'; }
    function say(t, ms) { clearTimeout(note); head.textContent = t; if (ms) note = setTimeout(function () { say(idle()); }, ms); }
    function label() { go.textContent = line ? '¡Bingo!' : '¡Línea!'; } function lock(ms) { box.classList.add('locked'); setTimeout(function () { box.classList.remove('locked'); }, ms); }
    label(); say(idle()); fill(root, h('div.bingo', null, head, box, go));
    return { stop: function () { clearTimeout(note); }, rt: function (m) {
      if (m.k === 'yes') { if (got.indexOf(m.i) < 0) got.push(m.i); cells[m.i].className = 'on' + (m.gold ? ' gold' : ''); cells[m.i].setAttribute('aria-pressed', 'true'); say(m.gold ? '¡La de oro! +150' : '¡Tachado!', 1200); buzz(m.gold ? [40, 40, 120] : 30); }
      if (m.k === 'no') { shake(cells[m.i]); lock(m.ms); say('Ese no ha salido. Espera…', m.ms); } if (m.k === 'lie') { shake(go); lock(m.ms); say('¡No tienes nada! -60', m.ms); buzz([80, 40, 160]); }
      if (m.k === 'hint') cells[m.i].classList.add('hint'); if (m.k === 'line') { line = true; label(); say(m.me ? '¡Línea! +300' : 'Línea de ' + m.name, 2600); if (m.me) buzz([40, 40, 40, 40, 160]); }
    } };
  };
  /** Cartón del bingo: nueve canciones; se tacha la que suena. */
  PADS.bingo = function (v, root, send) {
    var got = v.got.slice(), head = h('p.bhead'), note = null, cells = v.cells.map(function (t, i) {
      var k = /\)$/.test(t) ? -1 : t.lastIndexOf(', de '), j = t.indexOf(' - '), s = k > 0 ? [t.slice(0, k), t.slice(k + 5)] : j > 0 ? [t.slice(j + 3), t.slice(0, j)] : [t, ''], b = h('button' + (s[0].length > 18 ? '.long' : ''), { 'aria-label': t }, h('b', null, s[0]), s[1] ? h('small', null, s[1]) : null); b.addEventListener('click', function () { if (got.indexOf(i) < 0 && !box.classList.contains('locked')) { send(i); buzz(12); } }); return b;
    }), box = h('div.bcarton', null, cells);
    function say(t, ms) { clearTimeout(note); head.textContent = t; if (ms) note = setTimeout(function () { say(9 - got.length === 1 ? '¡Te falta una!' : 'Te faltan ' + (9 - got.length)); }, ms); }
    function mark(i) { cells[i].classList.add('on'); cells[i].setAttribute('aria-pressed', 'true'); }
    got.forEach(mark); say(got.length ? 'Te faltan ' + (9 - got.length) : 'Toca la canción que suene'); fill(root, h('div.bingo', null, head, box));
    return { stop: function () { clearTimeout(note); }, rt: function (m) { if (m.k === 'yes') { if (got.indexOf(m.i) < 0) got.push(m.i); mark(m.i); say(m.late ? 'Tarde, pero vale' : '¡Tachada!', 1500); buzz(30); } if (m.k === 'no') { shake(cells[m.i]); box.classList.add('locked'); say('Esa no ha sonado. Espera…', m.ms); setTimeout(function () { box.classList.remove('locked'); }, m.ms); } if (m.k === 'line') say(m.me ? '¡Línea! +400' : 'Línea de ' + m.name, 2600); } };
  };
  PADS.beat = function (v, root, send) {
    var b = h('div.push', null, ART.icon('pulse'), h('b', null, v.label)), up = function () { b.className = 'push'; };
    fill(root, h('div.tap', { role: 'button', 'aria-label': v.label, onpointerdown: press(function () { send(Math.round(performance.now())); buzz(10); b.className = 'push hit'; }), onpointerup: up, onpointercancel: up }, b));
    return { rt: function (m) { if (m.k === 'mute') b.lastChild.textContent = '¡No pares!'; } };
  };
  PADS.moles = function (v, root, send) {
    var t = [], up = {}, say = h('p', null, v.wait ? 'Prepara los dedos' : ''), holes = Array.apply(null, Array(9)).map(function (_, i) { return h('button.molep', { 'aria-label': 'Agujero ' + (i + 1), onpointerdown: press(function () { bonk(i); }) }, h('i'), h('span'), h('b')); });
    function show(j) { var e = v.seq[j], b = holes[e.i]; up[e.i] = j; fill(b.children[1], e.k === 'face' ? ART.who({ avatar: e.a, color: e.c }, 'happy', 'still') : ART.icon(e.k === 'spike' ? 'spike' : 'mole')); b.className = 'molep up k-' + e.k; t.push(setTimeout(function () { if (up[e.i] === j) { delete up[e.i]; b.className = 'molep k-' + e.k; } }, e.life * 1000)); }
    function bonk(i) { var j = up[i]; if (j == null) return; delete up[i]; send(j); buzz(v.seq[j].k === 'spike' ? [80, 40, 80] : 20); holes[i].className = 'molep bonk k-' + v.seq[j].k; }
    function start() { var from = v.from || 0; v.seq.forEach(function (e, j) { if (e.t >= from) t.push(setTimeout(function () { show(j); }, (e.t - from) * 1000)); }); } if (!v.wait) start();
    fill(root, h('div.moleb', null, say, h('div', null, holes)));
    return { again: function (n) { var was = v.wait; v = n; if (was && !n.wait) { say.textContent = '¡A por ellos!'; start(); } }, stop: function () { t.forEach(clearTimeout); }, rt: function (m) {
      if (m.k === 'pt') { var b = holes[m.i].children[2]; b.textContent = (m.n > 0 ? '+' : '−') + Math.abs(m.n); b.className = ''; void b.offsetWidth; b.className = m.n > 0 ? 'on' : 'on neg'; }
      if (m.k === 'robbed') { say.textContent = '¡' + m.by + ' te ha dado! −30'; buzz([60, 40, 60]); }
    } };
  };
  /** Un acierto detrás de otro, sin esperar a la tele. `slow` es lo que se paga por fallar. */
  function quickly(v, send, slow, draw) { var o = { i: v.at || 0, off: 0 }; o.go = function (x, ok, el) { if (v.wait || o.off || o.i >= (v.seq || v.cells).length) return; send({ i: o.i, v: x }); if (ok) { o.i++; buzz(10); return draw(true); } shake(el); o.off = setTimeout(function () { o.off = 0; draw(); }, slow * 1000); draw(); }; return o; }
  PADS.stroop = function (v, root, send) {
    var word = h('h1'), rule = h('p'), left = h('small'), keysb = v.inks.map(function (q, k) { return h('button', { 'aria-label': q[0], style: { background: q[1] }, onpointerdown: press(function () { var e = v.seq[o.i]; if (e) o.go(k, k === e[e[2] ? 0 : 1], paper); }) }); }), paper = h('div.strword', null, rule, word, left), el = h('div.stroopp', null, paper, h('div.strkeys', null, keysb)), o = quickly(v, send, 1, draw);
    function draw(fresh) { var e = v.seq[o.i]; el.className = 'stroopp' + (v.wait || o.off ? ' off' : ''); if (v.wait) { rule.textContent = 'Toca el color de la tinta'; word.textContent = 'Prepárate'; return; } if (!e) return; rule.textContent = o.off ? 'Respira…' : e[2] ? 'Lo que pone' : 'La tinta'; paper.className = 'strword' + (e[2] ? ' said' : ''); word.textContent = v.inks[e[0]][0]; word.style.color = v.inks[e[1]][1]; left.textContent = 'Quedan ' + (v.seq.length - o.i); if (fresh) { word.className = ''; void word.offsetWidth; word.className = 'pop'; } }
    draw(); fill(root, el); return { again: function (n) { v.wait = n.wait; draw(); }, stop: function () { clearTimeout(o.off); }, rt: function (m) { if (m.k === 'at') { o.i = m.i; draw(); } } };
  };
  PADS.upto = function (v, root, send) {
    var say = h('p'), N = v.cells.length, want = function () { return v.back ? N - o.i : o.i + 1; }, b = v.cells.map(function (n) { return h('button', { onpointerdown: press(function (e) { o.go(n, n === want(), e.currentTarget); }) }, n); }), el = h('div.uptop', null, say, h('div', { style: { gridTemplateColumns: 'repeat(' + v.side + ', 1fr)' } }, b)), o = quickly(v, send, 0.35, draw);
    function draw() { el.className = 'uptop' + (v.wait ? ' off' : ''); say.textContent = v.wait ? (v.back ? 'Del ' + N + ' al 1' : 'Del 1 al ' + N) : o.i < N ? 'Busca el ' + want() : '¡Hecho!'; b.forEach(function (e, i) { var n = v.cells[i]; e.classList.toggle('done', v.back ? n > want() : n < want()); }); }
    draw(); fill(root, el); return { again: function (n) { v.wait = n.wait; draw(); }, stop: function () { clearTimeout(o.off); }, rt: function (m) { if (m.k === 'at') { o.i = m.i; draw(); } } };
  };
  PADS.slice = function (v, root, send) {
    var svg = TP.svg('svg', { viewBox: '-12 -8 124 116' }), l = TP.svg('path', { class: 'cutline' }), id = null, a, hint = h('p', null, 'Pasa el dedo de lado a lado'), area = h('div.slab2', null, svg), done = false; svg.appendChild(TP.food(v)); svg.appendChild(l);
    function at(e) { var q = svg.createSVGPoint(); q.x = e.clientX; q.y = e.clientY; q = q.matrixTransform(svg.getScreenCTM().inverse()); return [Math.max(-60, Math.min(160, q.x)), Math.max(-60, Math.min(160, q.y))]; }
    function line(p) { l.setAttribute('d', 'M' + a + 'L' + p); }
    area.addEventListener('pointerdown', press(function (e) { if (done || id !== null) return; id = e.pointerId; try { area.setPointerCapture(id); } catch (x) { /* ya soltado */ } a = at(e); })); area.addEventListener('pointermove', function (e) { if (e.pointerId === id) line(at(e)); });
    ['pointerup', 'pointercancel'].forEach(function (n) { area.addEventListener(n, function (e) { if (e.pointerId !== id) return; id = null; var p = at(e), q = n === 'pointerup' && Math.hypot(p[0] - a[0], p[1] - a[1]) > 12 && TP.crosses(v.poly, a, p); if (!q) { l.setAttribute('d', ''); hint.textContent = 'De lado a lado, que lo cruce entero'; shake(area); return; } done = true; buzz([15, 20, 40]); send({ a: a, b: p }); }); });
    fill(root, h('div.slicep', null, h('h2', null, v.title), area, hint));
  };
  PADS.circle = function (v, root, send) {
    var svg = TP.svg('svg', { viewBox: '0 0 100 100' }), l = TP.svg('polyline'), id = null, p = [], hint = h('p', null, v.sub), area = h('div.ringb', null, svg), done = false; svg.appendChild(l);
    function add(e) { var b = area.getBoundingClientRect(), x = Math.max(0, Math.min(100, (e.clientX - b.left) / b.width * 100)), y = Math.max(0, Math.min(100, (e.clientY - b.top) / b.height * 100)), n = p.length; if (n && Math.hypot(p[n - 1][0] - x, p[n - 1][1] - y) < 0.7) return; p.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]); l.setAttribute('points', p.join(' ')); }
    area.addEventListener('pointerdown', press(function (e) { if (done || id !== null) return; id = e.pointerId; try { area.setPointerCapture(id); } catch (x) { /* ya soltado */ } p = []; add(e); }));
    area.addEventListener('pointermove', function (e) { if (e.pointerId !== id) return; (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e]).forEach(add); });
    ['pointerup', 'pointercancel'].forEach(function (n) { area.addEventListener(n, function (e) { if (e.pointerId !== id) return; id = null; var len = 0, out = [], i, q, step, next = 0; for (i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      if (n === 'pointercancel' || p.length < 12 || len < 60) { p = []; l.setAttribute('points', ''); hint.textContent = 'Más grande, y de un solo trazo'; return shake(area); }
      step = len / 150; for (i = 0, q = 0; i < p.length; i++) { if (i) q += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (q >= next || i === p.length - 1) { out.push(p[i][0], p[i][1]); next = q + step; } } done = true; buzz(25); send(out); }); });
    fill(root, h('div.circp', null, h('h2', null, v.title), area, hint));
  };
})();

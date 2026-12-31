/* Mandos de los juegos de temporada. */
(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, svg = TP.svg, buzz = window.buzz, press = function (f) { return function (e) { e.preventDefault(); f(e); }; };
  function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); buzz(120); }

  /** El jardín: se marcan `n` arbustos y se confirma. */
  PADS.garden = function (v, root, send) {
    var pick = [], go = h('button.main', { disabled: true, onclick: function () { if (pick.length === v.n) { go.textContent = 'Enviado'; send(pick); buzz(20); } } }, v.button), mine = v.mine || [];
    var cells = Array.apply(null, Array(v.W * v.H)).map(function (_, i) {
      var d = v.dug[i], own = mine.indexOf(i) >= 0, b = h('button' + (d ? '.dug' : own ? '.own' : ''), { 'aria-label': 'Arbusto ' + (i + 1) + (own ? ', con un huevo tuyo' : '') }, d ? d.egg ? ART.icon('eggs') : d.n || '' : own ? ART.icon('eggs') : h('i'));
      b.addEventListener('click', function () { if (d) return; if (own) return shake(b); var k = pick.indexOf(i); if (k >= 0) pick.splice(k, 1); else { if (pick.length === v.n) cells[pick.shift()].classList.remove('on'); pick.push(i); } b.classList.toggle('on', pick.indexOf(i) >= 0); buzz(12); go.disabled = pick.length !== v.n; go.textContent = v.button; }); return b;
    });
    fill(root, h('div.gardenp', null, h('h2', null, v.title), h('div.gcells', { style: { gridTemplateColumns: 'repeat(' + v.W + ', 1fr)' } }, cells), go));
  };

  /**
   * Las uvas: una uva con cara que huye por toda la pantalla. Lo que hace va por su cuenta, sin seguir al reloj:
   * mirarla no dice cuándo toca. `wild` (de 0 a 3) manda en lo deprisa que va y en las trampas que pone.
   */
  PADS.grape = function (v, root, send) {
    var W = Math.min(3, v.wild), S = [132, 118, 104, 96][W], box = h('div.vine', { role: 'button', 'aria-label': 'Atrapa la uva' }), say = h('p.vsay', null, v.wait ? 'Prepárate' : 'Una por campanada'), row = h('div.vrow', null, Array.apply(null, Array(12)).map(function () { return h('i'); })), timers = [], pos = null, last = '', stun = 0, dead = false, fake = null;
    function face(kind) { var e = h('div.vg.' + kind); e.innerHTML = '<svg viewBox="0 0 100 100"><g class="vb"><path d="M50 14c-2-7 2-11 8-13" fill="none" stroke="#2E8B4E" stroke-width="6" stroke-linecap="round"/><ellipse cx="50" cy="55" rx="40" ry="42" fill="' + (kind === 'raisin' ? '#7A4A6B' : '#A6D84B') + '"/>' + (kind === 'raisin' ? '<path d="M20 38q12 6 6 18M78 34q-12 8-5 20M34 84q14-8 30 0" fill="none" stroke="#55304A" stroke-width="4" stroke-linecap="round"/>' : '<ellipse cx="34" cy="32" rx="9" ry="6" fill="#EAF7C0" transform="rotate(-35 34 32)"/>') + '<g class="ve"><circle cx="37" cy="50" r="10" fill="#fff"/><circle cx="63" cy="50" r="10" fill="#fff"/><circle class="vp" cx="37" cy="50" r="5" fill="#15151F"/><circle class="vp" cx="63" cy="50" r="5" fill="#15151F"/></g><path class="vm" d="' + (kind === 'raisin' ? 'M36 74q14-9 28 0' : 'M36 69q14 13 28 0') + '" fill="none" stroke="#15151F" stroke-width="5" stroke-linecap="round"/></g></svg>'; return e; }
    var g = face('grape'), leaves = [0, 1, 2, 3].map(function (i) { return h('span.vleaf.l' + i, null, ART.icon('vineleaf')); }); [leaves[0], leaves[1], g, leaves[2], leaves[3]].forEach(function (e) { box.appendChild(e); });
    function later(ms, f) { timers.push(setTimeout(function () { if (!dead) f(); }, ms)); }
    function room() { return [Math.max(0, box.clientWidth - S), Math.max(0, box.clientHeight - S)]; }
    function far() { var m = room(), p, i = 0; do p = [Math.random() * m[0], Math.random() * m[1]]; while (pos && ++i < 12 && Math.abs(p[0] - pos[0]) + Math.abs(p[1] - pos[1]) < (m[0] + m[1]) * 0.3); return p; }
    function put(p, ms, ease) { var dx = pos ? p[0] - pos[0] : 0, dy = pos ? p[1] - pos[1] : 0, d = Math.max(1, Math.abs(dx) + Math.abs(dy)); pos = p; g.style.transition = 'transform ' + ms + 'ms ' + (ease || 'ease-in-out'); g.style.transform = 'translate(' + p[0].toFixed(0) + 'px,' + p[1].toFixed(0) + 'px)'; g.style.setProperty('--lx', (dx / d * 5).toFixed(1) + 'px'); g.style.setProperty('--ly', (dy / d * 5).toFixed(1) + 'px'); }
    function act(c) { g.className = 'vg grape' + (c ? ' ' + c : ''); }
    var MOVES = {
      stroll: function () { put(far(), [1700, 1300, 1000, 820][W]); return [1500, 1150, 850, 700][W]; },
      hop: function () { act('hop'); put(far(), 380, 'cubic-bezier(.3,1.5,.6,1)'); return 700; },
      // Se asoma por un borde: siempre queda a la vista más de media uva.
      peek: function () { var m = room(), k = Math.floor(Math.random() * 3), o = S * 0.42; act('peek'); put([[-o, Math.random() * m[1]], [m[0] + o, Math.random() * m[1]], [Math.random() * m[0], m[1] + o]][k], 320); return 1200; },
      hide: function () { var l = leaves[2 + Math.floor(Math.random() * 2)], x = l.offsetLeft + l.offsetWidth / 2 - S / 2, y = l.offsetTop - S * 0.45; act('hide'); put([x, Math.max(0, y)], 420); return 1400; },
      zigzag: function () { var m = room(), y = Math.random() * m[1], left = pos[0] > m[0] / 2; [0, 1, 2].forEach(function (i) { later(i * 330, function () { put([m[0] * (left ? 1 - (i + 1) / 3 : (i + 1) / 3), Math.max(0, Math.min(m[1], y + (i % 2 ? 90 : -90)))], 320, 'linear'); }); }); return 1150; },
      shrink: function () { act('tiny'); put(far(), 600); return 1250; },
      twins: function () { if (fake) return 0; var f = fake = face('raisin'), p = far(), z = far(); box.insertBefore(f, g); f.style.transform = 'translate(' + pos[0] + 'px,' + pos[1] + 'px)'; void f.offsetWidth; f.style.transition = 'transform .5s'; f.style.transform = 'translate(' + z[0] + 'px,' + z[1] + 'px)'; put(p, 500); later(2300, function () { if (f.parentNode) box.removeChild(f); if (fake === f) fake = null; }); return 1500; },
    }, SETS = [['stroll', 'stroll', 'hop'], ['stroll', 'hop', 'peek', 'hide'], ['stroll', 'hop', 'peek', 'hide', 'zigzag', 'shrink'], ['hop', 'peek', 'hide', 'zigzag', 'shrink', 'twins', 'zigzag']][W];
    function next() { var k; do k = SETS[Math.floor(Math.random() * SETS.length)]; while (k === last && SETS.length > 2 && k !== 'stroll'); last = k; act(''); later((MOVES[k]() || 60) + Math.random() * 260, next); }
    function hit(e, el, more) { var r = el.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return Math.sqrt(x * x + y * y) < Math.max(38, r.width / 2) + more; }
    function mark(e, c) { var r = box.getBoundingClientRect(), d = h('span.vpop' + c, { style: { left: e.clientX - r.left + 'px', top: e.clientY - r.top + 'px' } }); box.appendChild(d); setTimeout(function () { if (d.parentNode) box.removeChild(d); }, 420); }
    box.addEventListener('pointerdown', press(function (e) {
      if (v.wait || stun > Date.now()) return; if (hit(e, g, 14)) { send('tap'); buzz(15); mark(e, '.in'); g.firstChild.classList.remove('squish'); void g.offsetWidth; g.firstChild.classList.add('squish'); return; }
      if (fake && hit(e, fake, 4)) { stun = Date.now() + 700; say.textContent = '¡Puaj, una pasa!'; fake.classList.add('yuck'); buzz([60, 40, 60]); return; } mark(e, '');
    }));
    fill(root, h('div.vinep', null, h('div.vtop', null, row, say), box)); box.style.setProperty('--s', S + 'px'); pos = [room()[0] / 2, room()[1] / 2]; put(pos, 0); if (!v.wait) later(500, next);
    return { stop: function () { dead = true; timers.forEach(clearTimeout); }, rt: function (m) {
      if (m.k === 'yum') { row.children[m.n].className = 'q' + m.q; say.textContent = m.q === 3 ? '¡Al vuelo!' : m.q === 2 ? '¡Ñam!' : 'Por los pelos'; buzz(25); g.classList.add('eaten'); later(260, function () { g.style.transition = 'none'; pos = far(); put(pos, 0); void g.offsetWidth; act('born'); }); }
      if (m.k === 'no') { say.textContent = '¡En los cuartos no!'; shake(box); }
    } };
  };

  /** El roscón: se toca el trozo. */
  PADS.roscon = function (v, root, send) {
    var g = svg('svg', { viewBox: '0 0 200 200', role: 'group', 'aria-label': 'Roscón' }), p = function (t, r) { return (100 + Math.cos(t) * r).toFixed(1) + ' ' + (100 + Math.sin(t) * r).toFixed(1); }, sent = null;
    v.free.forEach(function (free, i) {
      var a = (i / 16 + 0.002) * Math.PI * 2 - Math.PI / 2, b = ((i + 1) / 16 - 0.002) * Math.PI * 2 - Math.PI / 2, m = (a + b) / 2, s = svg('g', { class: free ? 'rslice' : 'rslice gone' }), x = 100 + Math.cos(m) * 74, y = 100 + Math.sin(m) * 74;
      s.appendChild(svg('path', { d: 'M' + p(a, 98) + 'A98 98 0 0 1 ' + p(b, 98) + 'L' + p(b, 42) + 'A42 42 0 0 0 ' + p(a, 42) + 'z', fill: i % 2 ? '#E09B45' : '#E8A955' })); if (free && v.lumps[i]) { s.appendChild(svg('circle', { cx: x, cy: y, r: 12, fill: '#C98232' })); s.appendChild(svg('circle', { cx: x - 2, cy: y - 2.5, r: 9.5, fill: '#F2BE6E' })); } if (free) s.appendChild(svg('text', { x: x, y: y + 5 }, String(i + 1)));
      if (free) { s.setAttribute('role', 'button'); s.setAttribute('aria-label', 'Trozo ' + (i + 1) + (v.lumps[i] ? ', con bulto' : '')); s.addEventListener('pointerdown', press(function () { if (sent) sent.setAttribute('class', 'rslice'); sent = s; s.setAttribute('class', 'rslice on'); buzz(15); send(i); })); } g.appendChild(s);
    });
    fill(root, h('div.rosp', null, h('h2', null, v.first ? 'Coge un trozo' : '¿Otro trozo?'), h('div.rring', null, g, h('div.rsum', null, h('b', null, v.sum), h('small', null, 'en el plato'))), v.first ? h('p', null, 'Uno esconde al rey. Dos, un haba.') : h('button.main', { onclick: function () { buzz(20); send('stay'); } }, 'Me planto con ' + v.sum)));
  };

  /** La chuleta: mantener para copiar y un botón para chivarse. */
  PADS.copy = function (v, root, send) {
    var id = null, off = v.wait, tell = v.tell, s = 'write', say = h('h2'), sub = h('p'), area = h('div.copya', { role: 'button', 'aria-label': 'Mantén pulsado para copiar' }, ART.icon('cheat'), say, sub), snitch = h('button.snitch', { onclick: function () { if (off || !tell) return; tell = 0; buzz([30, 30, 60]); send('tell'); draw(); } }, '¡Profe!');
    function draw() { var on = id !== null && !off; area.className = 'copya s-' + s + (on ? ' on' : ''); say.textContent = off ? 'Prepárate' : s === 'look' ? '¡Quieto todo!' : s === 'warn' || s === 'fake' ? 'Se está girando…' : on ? 'Copiando…' : 'Mantén para copiar'; sub.textContent = off ? 'Mantendrás el dedo aquí para copiar' : 'Suelta cuando se gire el profe'; snitch.disabled = !tell || off; }
    area.addEventListener('pointerdown', press(function (e) { if (id !== null) return; id = e.pointerId; try { area.setPointerCapture(id); } catch (x) { /* ya soltado */ } if (!off) { send(1); buzz(10); } draw(); })); ['pointerup', 'pointercancel'].forEach(function (n) { area.addEventListener(n, function (e) { if (e.pointerId !== id) return; id = null; if (!off) send(0); draw(); }); });
    draw(); fill(root, h('div.copyp', null, area, h('div', null, snitch, h('small', null, tell ? 'Una vez por examen: caza a quien esté copiando' : 'A solas no hay de quién chivarse'))));
    return { again: function (n) { off = n.wait; tell = n.tell; if (id !== null && !off) send(1); draw(); }, stop: function () { if (id !== null) send(0); }, rt: function (m) { if (m.k === 'turn') { s = m.s; if (s === 'warn' || s === 'fake') buzz(35); draw(); } if (m.k === 'caught') { id = null; shake(area); say.textContent = '¡Te ha pillado!'; sub.textContent = 'Levanta el dedo y vuelve a pulsar'; } if (m.k === 'nobody') sub.textContent = 'No había nadie copiando'; } };
  };

  /** Cuadritos de colores: verlos para contarlos, o pintarlos. */
  PADS.pixels = function (v, root, send) {
    var INKS = { r: ['#FF5D5D', 'Rojo'], b: ['#4C9BFF', 'Azul'], y: ['#FFC91F', 'Amarillo'], '.': ['#ECEEF2', 'Borrar'] }, now = (v.goal || v.now).split(''), ink = 'r', last = -1, down = false, col = 'ABCDE';
    var cells = now.map(function (c, i) { return h(v.look ? 'i' : 'button', { style: { background: INKS[c][0] }, 'aria-label': col[i % v.S] + (Math.floor(i / v.S) + 1) }); });
    var grid = h('div.pxg', { style: { gridTemplateColumns: '22px repeat(' + v.S + ', 1fr)' } }); grid.appendChild(h('b')); for (var x = 0; x < v.S; x++) grid.appendChild(h('b', null, col[x])); cells.forEach(function (e, i) { if (i % v.S === 0) grid.appendChild(h('b', null, i / v.S + 1)); grid.appendChild(e); });
    function put(i) { if (i < 0 || i === last) return; last = i; if (now[i] === ink) return; now[i] = ink; cells[i].style.background = INKS[ink][0]; buzz(8); send({ i: i, c: ink }); }
    if (!v.look) { grid.addEventListener('pointerdown', press(function (e) { down = true; last = -1; put(cells.indexOf(e.target)); if (e.target.releasePointerCapture) try { e.target.releasePointerCapture(e.pointerId); } catch (x) { /* nada que soltar */ } })); grid.addEventListener('pointermove', function (e) { if (down) put(cells.indexOf(document.elementFromPoint(e.clientX, e.clientY))); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { grid.addEventListener(n, function () { down = false; }); }); }
    var tools = v.look ? h('p', null, 'Di qué es, y luego fila a fila. No enseñes el móvil.') : h('div.pxt', null, Object.keys(INKS).map(function (k) { return h('button' + (k === ink ? '.on' : ''), { style: { '--c': INKS[k][0] }, 'aria-label': INKS[k][1], onclick: function (e) { ink = k; Array.prototype.forEach.call(e.currentTarget.parentNode.children, function (b) { b.className = b === e.currentTarget ? 'on' : ''; }); buzz(10); } }, INKS[k][1]); }));
    fill(root, h('div.pxp', null, h('h2', null, v.title), grid, tools)); return {};
  };
})();

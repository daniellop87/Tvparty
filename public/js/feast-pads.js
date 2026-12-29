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

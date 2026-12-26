/* Utilidades compartidas. Sintaxis ES2017 a propósito: hay teles con navegadores antiguos. */
(function () {
  'use strict';
  // h('div.clase', {atributos}, hijos…): el texto siempre entra como texto, nunca como HTML.
  function h(sel, props) {
    var parts = sel.split('.'), el = document.createElement(parts[0] || 'div');
    if (parts.length > 1) el.className = parts.slice(1).join(' ');
    var kids = Array.prototype.slice.call(arguments, 2);
    if (props) Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v == null || v === false) return;
      if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'style') Object.keys(v).forEach(function (s) { if (s[0] === '-') el.style.setProperty(s, v[s]); else el.style[s] = v[s]; });
      else if (k === 'class') el.className += ' ' + v;
      else if (k in el && k !== 'list') el[k] = v;
      else el.setAttribute(k, v);
    });
    add(el, kids);
    return el;
  }
  function add(el, kids) {
    kids.forEach(function (k) {
      if (k == null || k === false) return;
      if (Array.isArray(k)) add(el, k);
      else el.appendChild(k.nodeType ? k : document.createTextNode(String(k)));
    });
    return el;
  }
  function fill(el) { while (el.firstChild) el.removeChild(el.firstChild); return add(el, Array.prototype.slice.call(arguments, 1)); }

  // En modo privado localStorage puede fallar.
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem('tvparty:' + k)); } catch (e) { return null; } },
    set: function (k, v) { try { if (v == null) localStorage.removeItem('tvparty:' + k); else localStorage.setItem('tvparty:' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } },
  };

  /** WebSocket que se reconecta solo. */
  function Link(o) {
    var ws, version, tries = 0, dead = false, timer, seen = 0;
    var self = {
      send: function (m) { if (ws && ws.readyState === 1) { ws.send(JSON.stringify(m)); return true; } return false; },
      stop: function () { dead = true; clearTimeout(timer); if (ws) ws.close(); },
      wake: function () { if (dead) return; if (!ws || ws.readyState > 1) { clearTimeout(timer); open(); } else check(); },
    };
    // Al volver de segundo plano el socket puede parecer vivo sin estarlo.
    function check() { var s = seen, w = ws; self.send({ t: 'ping' }); setTimeout(function () { if (w === ws && s === seen && !dead) { w.onclose = null; w.close(); lost(); } }, 2500); }
    function lost() { if (dead) return; o.down(); clearTimeout(timer); timer = setTimeout(open, Math.min(5000, 400 * Math.pow(1.7, tries++))); }
    function open() {
      ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
      ws.onopen = function () { tries = 0; o.up(self); };
      ws.onmessage = function (e) { 
        seen++; var m = JSON.parse(e.data);
        if (m.t !== 'version') return o.message(m);
        if (version && version !== m.v) location.reload(); // el servidor se ha actualizado
        version = m.v;
      };
      ws.onclose = lost;
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) self.wake(); });
    window.addEventListener('online', self.wake);
    open();
    return self;
  }

  var toastTimer;
  function toast(m) { var el = document.getElementById('toast'); el.textContent = m; el.className = 'on'; clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.className = ''; }, 2600); }

  /** Cuenta atrás que pinta barra y segundos a partir de los ms restantes que manda el servidor. */
  function countdown(t, draw) {
    var end = Date.now() + t.left, last = -1;
    var iv = setInterval(step, 100);
    function step() { var left = Math.max(0, end - Date.now()), s = Math.ceil(left / 1000); draw(left / t.total, s, s !== last); last = s; if (!left) clearInterval(iv); }
    step();
    return function () { clearInterval(iv); };
  }
  var NS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs, text) { var e = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); if (text != null) e.textContent = text; return e; }
  /** Sopa de letras en SVG, igual en la tele y en el móvil. `colorOf(id)` da el color de quien marca. */
  function soup(v, colorOf) {
    var S = v.S, svg = s('svg', { viewBox: '0 0 ' + S * 10 + ' ' + S * 10, class: 'soup' }), under = s('g'), live = s('line', { class: 'live' });
    svg.appendChild(under); svg.appendChild(live);
    v.cells.forEach(function (c, i) { svg.appendChild(s('text', { x: i % S * 10 + 5, y: Math.floor(i / S) * 10 + 5.4 }, c.toUpperCase())); });
    var place = function (l, a, b) { l.setAttribute('x1', a[0] * 10 + 5); l.setAttribute('y1', a[1] * 10 + 5); l.setAttribute('x2', b[0] * 10 + 5.01); l.setAttribute('y2', b[1] * 10 + 5); };
    function mark(m) { var l = s('line', { class: m.by ? 'mark' : 'mark lost', stroke: m.by ? colorOf(m.by) : '#C4C8D4' }); place(l, m.a, m.b); under.appendChild(l); }
    v.marks.forEach(mark);
    return { el: svg, mark: mark, live: function (a, b) { if (!a) return live.setAttribute('visibility', 'hidden'); live.setAttribute('visibility', 'visible'); place(live, a, b); } };
  }
  /** Rueda de cuatro colores de Simón. */
  function ring(press) {
    var svg = s('svg', { viewBox: '0 0 200 200', class: 'ring' }), q = [];
    ['M95 95V5A90 90 0 0 0 5 95z', 'M105 95h90A90 90 0 0 0 105 5z', 'M95 105H5a90 90 0 0 0 90 90z', 'M105 105v90a90 90 0 0 0 90-90z'].forEach(function (d, i) {
      var p = s('path', { d: d, fill: MARKS[i], class: 'q', stroke: MARKS[i], 'stroke-width': 6, 'stroke-linejoin': 'round' }); q.push(p); svg.appendChild(p);
      if (press) p.addEventListener('pointerdown', function (e) { e.preventDefault(); press(i); });
    });
    svg.appendChild(s('circle', { cx: 100, cy: 100, r: 30, class: 'hub' }));
    return { el: svg, lit: function (i, on) { q[i].setAttribute('class', on ? 'q lit' : 'q'); } };
  }
  /** Dial de «En la misma onda»: 0 a la izquierda, 100 a la derecha. */
  function dial(target) {
    var svg = s('svg', { viewBox: '0 0 200 112', class: 'wdial' }), pt = function (x, r) { var a = Math.PI * (1 - x / 100); return (100 + Math.cos(a) * r).toFixed(2) + ' ' + (102 - Math.sin(a) * r).toFixed(2); }, zone = s('g', { class: 'zone' }), ticks = '';
    var slice = function (a, b, c) { a = Math.max(0, a); b = Math.min(100, b); return s('path', { d: 'M100 102L' + pt(a, 92) + 'A92 92 0 0 1 ' + pt(b, 92) + 'z', fill: c }); };
    svg.appendChild(s('path', { d: 'M4 102a96 96 0 0 1 192 0z', class: 'rim' })); svg.appendChild(s('path', { d: 'M8 102a92 92 0 0 1 184 0z', class: 'face' })); svg.appendChild(zone);
    for (var i = 5; i < 100; i += 5) ticks += 'M' + pt(i, 90) + 'L' + pt(i, i % 25 ? 85 : 80);
    svg.appendChild(s('path', { d: ticks, class: 'ticks' }));
    function reveal(t) { [[17, '#FFC91F'], [10, '#FF9330'], [4, '#FF5D5D']].forEach(function (z) { zone.appendChild(slice(t - z[0], t + z[0], z[1])); }); }
    if (target != null) reveal(target);
    var ghost = s('path', { d: 'M100 102V24', class: 'ghost' }), hand = s('path', { d: 'M100 102V18', class: 'whand' }), turn = function (e, x) { e.style.transform = 'rotate(' + (x - 50) * 1.8 + 'deg)'; };
    svg.appendChild(ghost); svg.appendChild(hand); svg.appendChild(s('circle', { cx: 100, cy: 102, r: 11, class: 'pin' }));
    return { el: svg, reveal: reveal, needle: function (x) { turn(hand, x); }, ghost: function (x) { ghost.style.opacity = 1; turn(ghost, x); }, hide: function () { hand.style.opacity = 0; } };
  }
  var POWERS = { ice: 'Hielo', ink: 'Tinta', spin: 'Del revés', steal: 'Ladrón', mirror: 'Espejo', turbo: 'Turbo' };
  var MARKS = ['#FF5D5D', '#4C9BFF', '#FFC91F', '#2FBF71'];
  window.TP = { h: h, fill: fill, add: add, store: store, Link: Link, toast: toast, countdown: countdown, MARKS: MARKS, TEAM: ['#FFC02E', '#15151F'], TEAMS: ['Sol', 'Luna'], soup: soup, ring: ring, dial: dial, POWERS: POWERS, svg: s };
})();

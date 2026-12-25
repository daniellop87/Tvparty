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
    var ws, tries = 0, dead = false, timer, seen = 0;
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
      ws.onmessage = function (e) { seen++; o.message(JSON.parse(e.data)); };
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
  window.TP = { h: h, fill: fill, store: store, Link: Link, toast: toast, countdown: countdown, MARKS: ['#FF5A5F', '#38BDF8', '#FFD93D', '#7BD651'], TEAM: ['#FF5A5F', '#38BDF8'] };
})();

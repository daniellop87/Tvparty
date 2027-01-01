/* Efectos dinámicos de la tele: partículas en un lienzo por encima de todo.
   Solo se dibuja mientras hay algo que mover, y si la tele va justa se reduce sola. */
(function () {
  'use strict';
  var cv = document.createElement('canvas'), c = cv.getContext('2d'), bits = [], raf = 0, last = 0, W = 0, H = 0, slow = 0, lite = 1, rem = 10;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PARTY = ['#FF5D5D', '#4C9BFF', '#FFC91F', '#2FBF71', '#FF83C0', '#A583FF'];
  cv.id = 'fx'; document.body.appendChild(cv);
  var K = 1, most = 420;
  // Las partículas no necesitan todos los puntos de la pantalla, y el lienzo vacío se quita: aunque no pinte nada, pesa.
  function size() { W = innerWidth; H = innerHeight; rem = Math.min(W / 96, H / 54); K = Math.min(1, [1280, 960, 720][GEAR.n] / W); cv.width = Math.round(W * K); cv.height = Math.round(H * K); }
  addEventListener('resize', size); cv.style.display = 'none'; GEAR.on(function (g) { size(); lite = [1, 0.5, 0.3][g]; most = [360, 140, 70][g]; });
  var pick = function (l) { return l[Math.floor(Math.random() * l.length)]; }, rnd = function (a, b) { return a + Math.random() * (b - a); };

  function loop(t) {
    raf = 0; var gap = last ? t - last : 16, dt = Math.min(0.05, gap / 1000); last = t;
    slow = slow * 0.94 + gap * 0.06; if (slow > 34 && lite > 0.3) { lite -= 0.1; slow = 20; } // va a tirones: menos partículas a partir de ahora
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    bits = bits.filter(function (b) {
      b.t += dt; if (b.t < 0) return true; var f = b.t / b.d; if (f >= 1 || b.y > H + 60) { if (b.end) b.end(); return false; }
      if (b.path) { // cometa hacia un destino, con estela
        var e = f * f * (3 - 2 * f), x = b.x0 + (b.x1 - b.x0) * e, y = b.y0 + (b.y1 - b.y0) * e - Math.sin(e * Math.PI) * b.up;
        if (Math.random() < 0.8 * lite) bits.push({ x: x, y: y, vx: rnd(-20, 20), vy: rnd(-20, 20), g: 0, t: 0, d: 0.4, s: b.s * 0.5, c: b.c, k: 0, a: 0, w: 0 });
        c.setTransform(K, 0, 0, K, x * K, y * K); c.fillStyle = b.c; c.beginPath(); c.arc(0, 0, b.s, 0, 7); c.fill(); return true;
      }
      b.vy += b.g * dt; b.vx *= 1 - b.drag * dt; b.vy *= 1 - b.drag * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
      if (b.ring) { var q = 1 - Math.pow(1 - f, 3); c.setTransform(K, 0, 0, K, b.x * K, b.y * K); c.globalAlpha = 1 - f; c.lineWidth = b.s * (1 - f) + 0.5; c.strokeStyle = b.c; c.beginPath(); c.arc(0, 0, b.ring * q, 0, 7); c.stroke(); c.globalAlpha = 1; return true; }
      var z = b.s * (f > 0.7 ? (1 - f) / 0.3 : 1), cos = Math.cos(b.a), sin = Math.sin(b.a), flat = b.k === 1 ? Math.abs(Math.cos(b.a * 1.7)) * 0.8 + 0.2 : 1; // el papelillo gira de canto
      c.setTransform(cos * K, sin * K, -sin * flat * K, cos * flat * K, b.x * K, b.y * K); c.fillStyle = b.c;
      if (b.k === 0) { c.beginPath(); c.arc(0, 0, z, 0, 7); c.fill(); } else if (b.k === 1) c.fillRect(-z, -z * 0.6, z * 2, z * 1.2); else { c.beginPath(); c.moveTo(0, -z); c.lineTo(z, z * 0.8); c.lineTo(-z, z * 0.8); c.fill(); }
      return true;
    });
    if (bits.length) go(); else { last = 0; cv.style.display = 'none'; }
  }
  function go() { if (!raf) { cv.style.display = ''; raf = requestAnimationFrame(loop); } }
  function at(e) { if (!e || !e.getBoundingClientRect) return e; var b = e.getBoundingClientRect(); return b.width ? { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height } : null; }

  /** Estallido desde un elemento o un punto. */
  function burst(from, o) {
    var p = at(from); if (!p || calm) return; o = o || {}; var n = Math.round((o.n || 26) * lite), v = (o.v || 46) * rem, l = o.colors || PARTY;
    n = Math.min(n, most - bits.length); if (n <= 0) return;
    for (var i = 0; i < n; i++) {
      var a = o.a == null ? Math.random() * 6.283 : o.a + rnd(-1, 1) * (o.spread || 0.4), q = v * rnd(0.35, 1);
      bits.push({ x: p.x + (o.wide ? rnd(-0.5, 0.5) * p.w : 0), y: p.y + (o.wide ? rnd(-0.5, 0.5) * p.h : 0), vx: Math.cos(a) * q, vy: Math.sin(a) * q, g: (o.g == null ? 70 : o.g) * rem, drag: o.drag || 1.6, t: -(o.late || 0) * Math.random(), d: rnd(0.7, 1.3) * (o.d || 1), s: rnd(0.35, 0.85) * rem * (o.s || 1), c: pick(l), k: Math.floor(Math.random() * 3), a: Math.random() * 6, w: rnd(-9, 9) });
    }
    go();
  }
  function ring(from, color, r) { var p = at(from); if (!p || calm) return; bits.push({ x: p.x, y: p.y, vx: 0, vy: 0, g: 0, drag: 0, t: 0, d: 0.6, s: rem * 1.1, ring: (r || 14) * rem, c: color || '#15151F', a: 0, w: 0 }); go(); }
  /** Cometa de un sitio a otro; `end` al llegar. */
  function fly(from, to, color, end, late) {
    var a = at(from), b = at(to); if (!a || !b || calm) { if (end) end(); return; }
    bits.push({ path: 1, x0: a.x, y0: a.y, x1: b.x, y1: b.y, up: rem * rnd(4, 12), t: -(late || 0), d: 0.75, s: rem * 0.75, c: color, y: 0, end: end }); go();
  }
  /** Cañones de papelillos desde las dos esquinas de abajo. */
  function cannons(colors) {
    [[0, -1.05], [W, -2.09]].forEach(function (k) { burst({ x: k[0], y: H * 0.92 }, { n: 60, a: k[1], spread: 0.38, v: 105, g: 62, drag: 1.1, d: 2.6, s: 1.25, colors: colors, late: 0.35 }); });
  }
  function restart(el, cls) { if (!el || calm) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  var shook = 0;
  /** Temblor de pantalla: `hard` para lo gordo. */
  function quake(hard) { var now = Date.now(); if (GEAR.n || now - shook < 900) return; shook = now; restart(document.getElementById('scene'), hard ? 'quake2' : 'quake'); }
  /** Parte un titular en palabras que entran una detrás de otra. Devuelve los nodos. */
  function words(t, from) {
    var i = 0; return String(t).split(/(\s+)/).map(function (w) { if (!w.trim()) return document.createTextNode(w); var e = document.createElement('span'); e.className = 'wd'; e.style.animationDelay = (from || 0) + Math.min(i++, 16) * 0.045 + 's'; e.textContent = w; return e; });
  }
  /** Un «+500» que sube desde el jugador. */
  function gain(el, n) {
    var p = at(el); if (!p) return; var e = document.createElement('b'); e.className = 'gain'; e.textContent = '+' + n; e.style.left = p.x + 'px'; e.style.top = p.y - p.h / 2 + 'px';
    document.body.appendChild(e); setTimeout(function () { document.body.removeChild(e); }, 1500);
  }
  window.FX = { burst: burst, ring: ring, fly: fly, cannons: cannons, quake: quake, words: words, gain: gain, restart: restart, at: at, stop: function () { bits = []; }, PARTY: PARTY };
})();

/* Los sensores del móvil: inclinación, sacudidas y temblor. Todo se calcula aquí y solo sale el resultado, unas veces por segundo.
   Solo funcionan con HTTPS. En iPhone hay que pedir permiso, y tiene que ser al tocar un botón. */
(function () {
  'use strict';
  var D = window.DeviceMotionEvent, O = window.DeviceOrientationEvent, ask = D && typeof D.requestPermission === 'function', heard = [], st = { x: 0, y: 0, e: 0, still: 0, ready: false }, tilted = false, moved = false, sum = 0, tremble = 0, n = 0, slow = null, ac = null, deaf = 0, prev = { e: 0, still: 0 };
  var RAD = Math.PI / 180, cut = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  function ready() { if (st.ready || !tilted || !moved) return; st.ready = true; heard.forEach(function (f) { f(); }); }
  // x: borde derecho hacia abajo. y: de 0, tumbado, a 1, de pie; -1, boca abajo.
  function tilt(e) { if (e.beta == null || e.gamma == null) return; st.x = Math.cos(e.beta * RAD) * Math.sin(e.gamma * RAD); st.y = Math.sin(e.beta * RAD); st.z = Math.cos(e.beta * RAD) * Math.cos(e.gamma * RAD); tilted = true; ready(); }
  function move(e) {
    var a = e.acceleration, g = e.accelerationIncludingGravity, r = e.rotationRate, m;
    if (a && a.x != null) m = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
    else if (g && g.x != null) { slow = slow || { x: g.x, y: g.y, z: g.z }; ['x', 'y', 'z'].forEach(function (k) { slow[k] += (g[k] - slow[k]) * 0.1; }); m = Math.sqrt(Math.pow(g.x - slow.x, 2) + Math.pow(g.y - slow.y, 2) + Math.pow(g.z - slow.z, 2)); } // sin giroscopio: se resta la gravedad a mano
    else return;
    var turn = r && r.alpha != null ? Math.sqrt(r.alpha * r.alpha + r.beta * r.beta + r.gamma * r.gamma) : 0; // grados por segundo
    moved = true; ready(); if (Date.now() < deaf) return; sum += m; tremble += m + turn * 0.03; n++;
  }
  function listen() { addEventListener('deviceorientation', tilt); addEventListener('devicemotion', move); }
  if (D && O) listen();
  window.MOTION = {
    st: st,
    /** Mientras el móvil vibra, el sensor no cuenta: sería culpa nuestra. */
    hush: function (ms) { deaf = Math.max(deaf, Date.now() + Math.min(900, ms) + 60); }, deaf: function () { return Date.now() < deaf; },
    /** ¿Hace falta tocar un botón para que funcionen? */
    need: function () { return !!ask && !st.ready; },
    ask: function () {
      if (!ask) return Promise.resolve(st.ready);
      return Promise.all([D.requestPermission(), O.requestPermission ? O.requestPermission() : 'granted']).then(function (r) { var ok = r[0] === 'granted' && r[1] === 'granted'; TP.store.set('motion', ok ? 'ok' : 'no'); if (ok) listen(); return ok; }, function () { return false; });
    },
    when: function (f) { if (st.ready) f(); else heard.push(f); },
    /** Lo que se ha movido desde la última vez que se preguntó: sacudida en m/s² y temblor (sacudida y giro). */
    take: function () { var o = { e: n ? cut(sum / n, 0, 40) : 0, still: n ? cut(tremble / n, 0, 40) : 0 }; if (!n && Date.now() < deaf) return prev; prev = o; sum = tremble = n = 0; return o; },
    /** Un clic corto: en iPhone no hay vibración por web. */
    tick: function (f) { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.value = f || 900; o.type = 'square'; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.06); } catch (e) { /* sin sonido */ } }
  };
  // Si ya dijo que sí otra vez, basta con el primer toque: no vuelve a preguntar.
  if (ask && window.TP && TP.store.get('motion') === 'ok') document.addEventListener('click', function again() { document.removeEventListener('click', again); if (!st.ready) window.MOTION.ask(); });
})();
/* El mando de movimiento: enseña lo que nota el sensor y manda el resultado. Si no hay sensor, se juega con el dedo. */
(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, M = window.MOTION, st = M.st, cut = function (v, a, b) { return Math.max(a, Math.min(b, v)); }, r2 = function (x) { return Math.round(x * 100) / 100; };
  var HELP = { tilt: 'Arrastra el dedo', marbles: 'Arrastra a los lados', shake: 'Frota la pantalla', dance: 'Mueve el dedo', still: 'Sigue el punto con el dedo', draw: 'Mantén el dedo puesto y suelta para desenfundar', dial: 'Gira la rueda con el dedo', angle: 'Arrastra arriba y abajo', swing: 'Desliza el dedo de golpe', gesture: 'Toca el gesto que pida la tele', wheel: 'Arrastra a los lados para girar', pan: 'Desliza hacia arriba para lanzar', putt: 'Arrastra para apuntar y pulsa el botón' };
  PADS.motion = function (v, root, send) {
    var kind = v.kind, finger = false, f = { x: 0, y: 0, e: 0, d: 0, a: 45, on: false }, zero = null, dead = false, low = false, swingAt = 0, peak = 0, side = 0, rise = 0, hist = [], heat = 0, near = 0, nextTick = 0, balls = [], t0 = Date.now(), lastDial = 0, turn = 0, aim = { x: 0, y: 0 };
    var HITS = kind === 'swing' || kind === 'pan' || kind === 'putt', flying = 0;
    var hint = h('h2', null, v.hint), note = h('p.mnote'), art = ART.icon(v.art), knob, wheel, trace, vis, needle, cx;
    if (kind === 'tilt') { knob = v.flat ? h('i.mring') : ART.icon('waiter', 'mglass'); vis = h('div.mtray' + (v.flat ? '.flat' : ''), null, knob); }
    else if (kind === 'still' && !v.bomb) { trace = h('canvas', { width: 640, height: 320 }); cx = trace.getContext('2d'); vis = h('div.mscope', null, trace); }
    else if (kind === 'dial') { wheel = h('div.mwheel', null, h('i'), h('i'), h('i')); vis = h('div.mdial', null, h('b.mmark'), wheel, h('span.mlocks', null, h('u'), h('u'), h('u'))); }
    else if (kind === 'wheel') { wheel = ART.icon('wheel'); vis = h('div.mvol', null, wheel); }
    else if (kind === 'pan') { knob = h('i.mtor'); vis = h('div.mtray.mpan', null, knob); }
    else if (kind === 'putt') { needle = h('div.mway', null, ART.icon('up')); vis = h('div.mputt', null, needle, ART.icon('golf')); }
    else if (kind === 'angle') { needle = h('i.marm'); vis = h('div.mang', null, needle); }
    else if (kind === 'marbles') vis = h('div.mbox', null, h('b', null, '?'));
    else vis = h('div.mart' + (v.bomb ? '.bomb' : ''), null, art);
    var dotf = h('i.mfollow'), area = h('div.marea', null, vis, dotf), btn = v.button ? h('button.main', { onclick: function () { buzz(40); send({ lock: r2(value().a) }); } }, v.button) : null, extra = h('div.mextra');
    fill(root, h('div.mopad.k-' + kind, null, v.team == null ? null : h('p.team', null, ART.icon(v.team ? 'moon' : 'sun'), TP.TEAMS[v.team]), hint, area, note, btn, extra));
    function rest() { note.textContent = finger ? HELP[kind] : v.grip ? 'Agárralo fuerte y no lo sueltes' : kind === 'tilt' || kind === 'wheel' ? 'Tócalo para volver a centrarlo' : ''; }
    function useFinger() { finger = true; area.classList.add('byhand'); fill(extra); if (kind === 'gesture') fill(extra, h('div.mges', null, v.list.map(function (g) { return h('button', { onclick: function () { send({ g: g[0] }); buzz(15); } }, g[1]); }))); if (kind === 'putt') fill(extra, power()); rest(); }
    /** Sin sensores, el golpe se carga manteniendo pulsado. */
    function power() { var t = 0, bar = h('i'), b = h('button.main.mpow', null, bar, h('span', null, 'Mantén y suelta')); b.addEventListener('pointerdown', function (e) { e.preventDefault(); t = Date.now(); bar.style.transition = 'width 1.3s linear'; bar.style.width = '100%'; }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { b.addEventListener(n, function () { if (!t) return; var p = cut((Date.now() - t) / 1300, 0.05, 1); t = 0; bar.style.transition = 'none'; bar.style.width = '0'; hitOut(p, 0); }); }); return b; }
    if (!st.ready) {
      if (M.need()) fill(extra, h('button.main', { onclick: function () { M.ask().then(function (ok) { if (dead || finger) return; if (ok) { fill(extra); setTimeout(function () { if (!st.ready && !dead) useFinger(); }, 900); } else useFinger(); }); } }, 'Activar el movimiento'), h('button.alt', { onclick: useFinger }, 'Jugar con el dedo'));
      else setTimeout(function () { if (!st.ready && !dead) useFinger(); }, 700);
    }
    rest();
    // ---- con el dedo
    var id = null, px = 0, py = 0, sx = 0, sy = 0, pt = 0, run = 0;
    area.addEventListener('pointerdown', function (e) { e.preventDefault(); if (!finger) { zero = null; turn = 0; lastDial = Math.atan2(st.x, st.y) * 57.3; return; } id = e.pointerId; try { area.setPointerCapture(id); } catch (x) { /* ya soltado */ } sx = px = e.clientX; sy = py = e.clientY; pt = performance.now(); f.on = true; run = 0; if (kind === 'draw') send('down'); place(e); });
    area.addEventListener('pointermove', function (e) { if (e.pointerId !== id) return; var now = performance.now(), d = Math.hypot(e.clientX - px, e.clientY - py); run += d; if (kind === 'dial') { var b = area.getBoundingClientRect(), a = Math.atan2(e.clientX - b.left - b.width / 2, b.top + b.height / 2 - e.clientY) * 57.3, was = Math.atan2(px - b.left - b.width / 2, b.top + b.height / 2 - py) * 57.3, k = a - was; if (k > 180) k -= 360; if (k < -180) k += 360; f.d = cut(f.d + k, -180, 180); } if (kind === 'wheel') f.d = cut(f.d + (e.clientX - px) * 0.7, -60, 60); if (kind === 'angle') f.a = cut(f.a - (e.clientY - py) * 0.35, 0, 90); px = e.clientX; py = e.clientY; pt = now; place(e); });
    ['pointerup', 'pointercancel'].forEach(function (n) { area.addEventListener(n, function (e) { if (e.pointerId !== id) return; id = null; f.on = false; if (kind === 'draw') send('up'); if (kind === 'swing' || kind === 'pan') { var dx = px - sx, dy = py - sy, l = Math.hypot(dx, dy); if (l > 45 && (kind !== 'pan' || dy < -30)) hitOut(cut(l / 260, 0.1, 1), cut(dx / 150, -1, 1)); } if (kind !== 'tilt' && kind !== 'putt') f.x = f.y = 0; }); });
    function place(e) { f.x = cut(kind === 'putt' ? f.x + (e.clientX - sx) / 160 : (e.clientX - sx) / 80, -1, 1); if (kind === 'putt') sx = e.clientX; f.y = cut((e.clientY - sy) / 80, -1, 1); var b = area.getBoundingClientRect(); aim.x = e.clientX - b.left; aim.y = e.clientY - b.top; }
    // ---- lo que mide
    function value() {
      if (finger) return { x: f.x, y: f.y, z: 1, a: f.a, d: f.d };
      if (!zero || Date.now() - t0 < 150) zero = kind === 'pan' ? { x: cut(st.x, -0.3, 0.3), y: cut(st.y, -0.3, 0.3) } : { x: st.x, y: st.y }; // la sartén, plana de verdad
      var up = Math.hypot(st.x, st.y); if (up > 0.35) { var d = Math.atan2(st.x, st.y) * 57.3, k = d - lastDial; if (k > 180) k -= 360; if (k < -180) k += 360; lastDial = d; turn = cut(turn + k, -180, 180); }
      return { x: cut((st.x - zero.x) * 2.3, -1, 1), y: cut((st.y - zero.y) * 2.3, -1, 1), z: st.z, a: Math.asin(cut(Math.abs(st.y), 0, 1)) * 57.3, d: turn };
    }
    function hitOut(p, x, ago) { if (v.wait) return; swingAt = Date.now(); send({ swing: r2(p), x: r2(x), ago: ago || 0 }); buzz(30); vis.classList.remove('swung'); void vis.offsetWidth; vis.classList.add('swung'); }
    // Desenfundar tampoco espera al siguiente envío.
    function drawn() { if (finger || !st.ready) return; if (!low && st.y < -0.5) { low = true; send('down'); buzz(20); } else if (low && st.y > -0.2) { low = false; send('up'); buzz(60); } vis.classList.toggle('low', low); }
    if (kind === 'draw') addEventListener('deviceorientation', drawn);
    // El golpe se nota en el momento: se mira cada muestra, no cada envío.
    function sample(e) { if (!HITS || finger || v.wait) return; var a = e.acceleration, now = Date.now(); if (!a || a.x == null) return; var m = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z); if (now - swingAt < 650) return; if (m > 13 && !rise) { rise = now; peak = m; side = st.x; } if (rise) { peak = Math.max(peak, m); if (m < peak * 0.75 || now - rise > 140) { var ago = now - rise; rise = 0; hitOut(cut((peak - 10) / 28, 0.05, 1), cut(side * 1.1, -1, 1), ago); } } }
    if (HITS) addEventListener('devicemotion', sample);
    if (kind === 'marbles') for (var i = 0; i < v.n; i++) balls.push({ p: i * 0.03, s: 0, g: 0.75 + i * 0.13, end: 0 });
    var FAST = kind === 'tilt' || kind === 'wheel' || kind === 'pan' || kind === 'putt' || kind === 'gesture' || kind === 'dial' || kind === 'angle' || kind === 'draw' || kind === 'marbles', last = performance.now(), iv = setInterval(function () { // inclinar pide ir fino; el temblor necesita juntar unas cuantas muestras
      var now = performance.now(), dt = Math.min(0.2, (now - last) / 1000), o = value(), m = M.take(), e = m.e, still = m.still; last = now; if (!finger && !st.ready) return;
      if (finger) {
        e = cut(run / dt / 45, 0, 26); run = 0;
        if (kind === 'still') { var b = area.getBoundingClientRect(), a = now / 1400, tx = b.width / 2 + Math.cos(a) * b.width * 0.28, ty = b.height / 2 + Math.sin(a * 1.7) * b.height * 0.3; dotf.style.left = tx + 'px'; dotf.style.top = ty + 'px'; still = f.on ? Math.max(0, Math.hypot(aim.x - tx, aim.y - ty) - 14) / 26 : 3; }
      }
      if (kind === 'tilt') { if (!v.wait) send({ x: r2(o.x), y: r2(o.y) }); if (v.flat) knob.style.transform = 'translateX(' + o.x * 110 + 'px)'; else if (v.wait) knob.style.transform = 'translate(' + o.x * 90 + 'px,' + o.y * 90 + 'px)'; }
      else if (kind === 'shake' || kind === 'dance') { if (!v.wait) send(kind === 'dance' ? { x: r2(finger ? f.x : st.x), y: r2(finger ? f.y : st.y), e: r2(e) } : { e: r2(e) }); art.style.transform = 'rotate(' + Math.sin(now / 40) * Math.min(24, e * 1.6) + 'deg) scale(' + (1 + Math.min(0.25, e / 60)) + ')'; }
      else if (kind === 'still') { if (!v.wait) send({ e: r2(still) }); if (cx) { hist.push(still); if (hist.length > 64) hist.shift(); draw(); } else art.style.transform = 'rotate(' + Math.sin(now / 30) * Math.min(18, still * 3 + heat / 9) + 'deg)'; }
      else if (kind === 'gesture') { if (!finger && !v.wait) send({ x: r2(st.x), y: r2(st.y), z: r2(st.z), e: r2(e) }); art.style.transform = 'rotate(' + (finger ? 0 : st.x * 80) + 'deg)'; }
      else if (kind === 'draw') drawn();
      else if (kind === 'dial') { if (!v.wait) send({ d: Math.round(o.d) }); wheel.style.transform = 'rotate(' + o.d + 'deg)'; if (near && now > nextTick) { nextTick = now + [0, 520, 280, 130, 55][near]; M.tick(500 + near * 220); buzz(near === 4 ? 30 : 8); } }
      else if (kind === 'wheel') { if (!v.wait) send({ d: Math.round(cut(o.d, -60, 60)) }); wheel.style.transform = 'rotate(' + cut(o.d, -100, 100) + 'deg)'; if (finger && !f.on) f.d *= 0.8; }
      else if (kind === 'pan') { if (!v.wait) send({ x: r2(o.x), y: r2(o.y) }); if (!flying) knob.style.transform = 'translate(' + o.x * 60 + 'px,' + o.y * 60 + 'px)'; vis.classList.toggle('steep', Math.sqrt(o.x * o.x + o.y * o.y) > 0.5); }
      else if (kind === 'putt') { if (!v.wait) send({ x: r2(o.x) }); needle.style.transform = 'rotate(' + o.x * 80 + 'deg)'; }
      else if (kind === 'angle') needle.style.transform = 'rotate(' + -o.a + 'deg)';
      else if (kind === 'marbles') balls.forEach(function (q) { q.s += o.x * q.g * 5 * dt - q.s * 0.6 * dt; q.p += q.s * dt; if (Math.abs(q.p) > 1) { var hard = Math.abs(q.s); q.p = q.p > 0 ? 1 : -1; if (hard > 0.35 && q.end !== q.p) { M.tick(700 + Math.random() * 500); buzz(14); } q.end = q.p; q.s = 0; } else if (Math.abs(q.p) < 0.6) q.end = 0; });
    }, FAST ? 33 : 62);
    function draw() { cx.clearRect(0, 0, 640, 320); cx.strokeStyle = 'rgba(255,255,255,.13)'; cx.lineWidth = 2; for (var i = 1; i < 8; i++) { cx.beginPath(); cx.moveTo(i * 80, 0); cx.lineTo(i * 80, 320); cx.moveTo(0, i * 40); cx.lineTo(640, i * 40); cx.stroke(); } cx.strokeStyle = '#5CFFB1'; cx.lineWidth = 6; cx.lineJoin = 'round'; cx.beginPath(); hist.forEach(function (e, i) { cx.lineTo(i * 10, 160 + (i % 2 ? 1 : -1) * Math.min(150, e * 48)); }); cx.stroke(); }
    function flash(ok, t) { if (t) note.textContent = t; vis.classList.remove('yes', 'nope'); void vis.offsetWidth; vis.classList.add(ok ? 'yes' : 'nope'); buzz(ok ? 25 : [90, 50, 90]); }
    return {
      again: function (n) { if (v.wait && !n.wait) { zero = null; t0 = 0; turn = 0; lastDial = Math.atan2(st.x, st.y) * 57.3; f.d = 0; } v = n; hint.textContent = n.hint; rest(); },
      stop: function () { dead = true; clearInterval(iv); removeEventListener('devicemotion', sample); removeEventListener('deviceorientation', drawn); },
      rt: function (m) {
        if (m.k === 'at' && knob && !v.flat) knob.style.transform = 'translate(' + m.x * 118 + 'px,' + m.y * 118 + 'px)';
        if (m.k === 'who') { hint.textContent = (m.s === 'pass' ? 'Dásela a ' : 'La sujeta ') + m.name; buzz(m.s === 'pass' ? [40, 60, 40] : 20); }
        if (m.k === 'h') { heat = m.h; vis.style.setProperty('--h', m.h / 100); if (heat > 60) { buzz(40); M.tick(300 + heat * 6); } }
        if (m.k === 'say' || m.k === 'do') { hint.textContent = m.m; if (!m.calm) buzz(m.me || m.on === 0 ? 60 : 15); }
        if (m.k === 'fly') { flying = 1; knob.style.transition = 'none'; knob.animate && knob.animate([{ transform: 'scale(1) rotateX(0deg)' }, { transform: 'scale(1.5) rotateX(180deg)' }, { transform: 'scale(1) rotateX(360deg)' }], { duration: m.ms }); setTimeout(function () { flying = 0; }, m.ms); }
        if (kind === 'pan' && m.lost) { flying = 1; vis.classList.add('empty'); } if (m.k === 'fresh') { flying = 0; vis.classList.remove('empty'); hint.textContent = 'Otra. ¡Lánzala!'; buzz(25); }
        if (m.k === 'no') flash(false, m.m); if (m.k === 'good') flash(true, m.m);
        if (m.k === 'near') { near = m.q; nextTick = 0; vis.className = 'mdial n' + m.q; } if (m.k === 'lock') { near = 0; buzz([60, 40, 120]); M.tick(1500); Array.prototype.forEach.call(vis.querySelectorAll('.mlocks u'), function (u, i) { u.className = i < m.n ? 'on' : ''; }); hint.textContent = 'Ahora, al otro lado'; }
        if (m.k === 'nibble') { buzz(12); M.tick(420); } if (m.k === 'bite') { hint.textContent = '¡Tira!'; buzz([200, 40, 200]); M.tick(1100); setTimeout(function () { M.tick(1100); }, 110); flash(true); }
      }
    };
  };
})();

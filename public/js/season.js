/* El ambiente de la época: lo que cae del cielo, las luces del vestíbulo, el tono del fondo y el gorro del presentador.
   Solo se ve entre juego y juego: mientras se juega, nada distrae. Vale para la tele y para el móvil. */
(function () {
  'use strict';
  // `fall`: dibujos que caen ('confetti' y 'bubble' se pintan a mano). `up`: suben. `fly`: cruzan volando.
  var LOOK = {
    navidad: { bg: '#D5E6E4', fall: ['flake', 'flake', 'snow'], tint: '#fff', bulbs: ['#E2483F', '#FFC91F', '#1F9D57'] },
    nochevieja: { bg: '#E3DDF2', fall: ['confetti'], bulbs: ['#FFC91F', '#fff', '#C98BFF'] },
    reyes: { bg: '#DFDDF4', fall: ['star', 'confetti'], tint: '#FFC91F', bulbs: ['#FFC91F', '#7A4FD6', '#2FBF71'] },
    invierno: { bg: '#D3E3F0', fall: ['flake', 'snow', 'snow'], tint: '#fff', bulbs: ['#fff', '#8CC0FF', '#4C9BFF'] },
    amor: { bg: '#FADFE7', fall: ['loveheart'], up: true, bulbs: ['#FF4F79', '#fff', '#FF9BB4'] },
    carnaval: { bg: '#EFE0F4', fall: ['confetti', 'confetti', 'petalw'], bulbs: ['#A583FF', '#FFC91F', '#2FBF71', '#FF5D5D'] },
    pascua: { bg: '#E2F1DA', fall: ['petal', 'daisy'], bulbs: ['#FF83C0', '#FFC91F', '#8CC0FF'] },
    primavera: { bg: '#F3E8F0', fall: ['petal', 'petal', 'daisy'], bulbs: ['#FF9BC0', '#8FD14F', '#FFC91F'] },
    verano: { bg: '#D9F0F3', fall: ['bubble'], up: true, bulbs: ['#FF9330', '#FFC91F', '#2FC4C9'] },
    cole: { bg: '#F3EBD6', fall: ['leaf', 'cheat'], tint: '#E98A35', bulbs: ['#4C9BFF', '#FFC91F', '#FF5D5D'] },
    otono: { bg: '#F4E5D2', fall: ['leaf', 'leaf', 'chestnut'], tint: '#D9622B', bulbs: ['#E98A35', '#C94F2A', '#FFC91F'] },
    halloween: { bg: '#E3DAEE', fall: ['bat', 'bat', 'ghost'], fly: true, bulbs: ['#FF7A2E', '#6A4B9A', '#8FD14F'] },
  };
  var PAPER = ['#FF5D5D', '#FFC91F', '#4C9BFF', '#2FBF71', '#FF83C0', '#A583FF'], INK = '#15151F';
  var star = function (x, y, c) { return '<path d="M' + x + ' ' + (y - 7) + 'l2 5 5 .4-4 3.500 1.300 5-4.300-3-4.300 3 1.300-5-4-3.500 5-.4z" fill="' + c + '"/>'; };
  // Los gorros, en las medidas del presentador: la cabeza es un círculo de radio 44 en (60, 48).
  var HAT = {
    navidad: '<path d="M22 20C30-14 66-30 98-6c8 6 10 14 10 22l-12-2C92 8 88 6 84 6c6 6 10 10 12 16z" fill="#E23B3B"/><circle cx="106" cy="18" r="9" fill="#fff"/><rect x="14" y="10" width="88" height="17" rx="8.500" fill="#fff"/>',
    nochevieja: '<path d="M34 14L62-38 86 14z" fill="#7A4FD6"/><path d="M42 0l34-12M37 9l45-4" stroke="#FFC91F" stroke-width="5"/>' + star(62, -40, '#FFC91F') + '<ellipse cx="60" cy="14" rx="28" ry="6" fill="#FFC91F"/>',
    reyes: '<path d="M26 18L20-18l20 14L60-26l20 22 20-14-6 36z" fill="#FFC91F" stroke="#FFC91F" stroke-width="5" stroke-linejoin="round"/><circle cx="60" cy="4" r="5" fill="#E2483F"/><circle cx="40" cy="8" r="4" fill="#4C9BFF"/><circle cx="80" cy="8" r="4" fill="#2FBF71"/>',
    invierno: '<path d="M18 22C20-14 100-14 102 22z" fill="#4C9BFF"/><path d="M36 18C38 2 44-6 50-8M60 18V-9M84 18C82 2 76-6 70-8" stroke="#2B6CC4" stroke-width="4" fill="none"/><circle cx="60" cy="-12" r="9" fill="#fff"/><rect x="13" y="13" width="94" height="15" rx="7.500" fill="#fff"/>',
    amor: '<path d="M40 10L30-14M80 10L90-14" stroke="' + INK + '" stroke-width="4"/><path d="M28-10c-14-8-12-22-4-22 4 0 5 3 6 5 1-3 4-6 8-5 8 2 5 16-10 22zM92-10c14-8 12-22 4-22-4 0-5 3-6 5-1-3-4-6-8-5-8 2-5 16 10 22z" fill="#FF4F79"/>',
    carnaval: '<path d="M16 24C0 6-4-14 8-28c6 18 18 22 30 20C44-26 52-34 60-38c8 4 16 12 22 30 12 2 24-2 30-20 12 14 8 34-8 52z" fill="#A583FF"/><path d="M38-8C44-26 52-34 60-38c8 4 16 12 22 30l-8 28H46z" fill="#2FBF71"/><circle cx="8" cy="-28" r="6" fill="#FFC91F"/><circle cx="60" cy="-38" r="6" fill="#FFC91F"/><circle cx="112" cy="-28" r="6" fill="#FFC91F"/><rect x="14" y="14" width="92" height="13" rx="6.500" fill="#FFC91F"/>',
    pascua: '<path d="M44 12C22 0 22-34 32-42c12 4 22 30 20 52zM76 12C98 0 98-34 88-42 76-38 66-12 68 10z" fill="#fff"/><path d="M44 4C32-6 32-24 35-30c7 6 11 20 11 34zM76 4C88-6 88-24 85-30 78-24 74-10 74 4z" fill="#FF9BC0"/>',
    primavera: [[22, 20], [40, 8], [60, 4], [80, 8], [98, 20]].map(function (p, i) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="11" fill="' + ['#FF83C0', '#fff', '#FFC91F', '#fff', '#FF83C0'][i] + '"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.500" fill="' + ['#fff', '#FFC91F', '#FF7A2E', '#FFC91F', '#fff'][i] + '"/>'; }).join(''),
    verano: '<ellipse cx="60" cy="16" rx="62" ry="11" fill="#E5B45C"/><path d="M28 14C28-22 92-22 92 14z" fill="#F2CC7E"/><path d="M28 12q32 9 64 0V4Q60 13 28 4z" fill="#FF5D5D"/>',
    cole: '<path d="M30 8v14q30 12 60 0V8z" fill="#2B2D3F"/><path d="M60-14L112 4 60 22 8 4z" fill="' + INK + '"/><path d="M60 4l40 6v20" stroke="#FFC91F" stroke-width="3.500" fill="none"/><circle cx="100" cy="31" r="4.500" fill="#FFC91F"/>',
    otono: '<path d="M14 22C14-20 106-20 106 22z" fill="#D9482F"/><circle cx="38" cy="4" r="7" fill="#FFF2DC"/><circle cx="64" cy="-3" r="8" fill="#FFF2DC"/><circle cx="88" cy="10" r="6" fill="#FFF2DC"/><rect x="12" y="15" width="96" height="11" rx="5.500" fill="#FFF2DC"/>',
    halloween: '<path d="M30 14C44 4 50-22 72-42c2 10-2 16 2 22C80-8 84 4 92 14z" fill="#3B2355"/><path d="M36 11q26 10 52 0l-4-10Q62 9 41 1z" fill="#FF7A2E"/><ellipse cx="60" cy="16" rx="58" ry="9.500" fill="#3B2355"/>',
  };
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, cv = null, raf = 0, bits = [], now = null, on = false, tv = false, stamps = {}, last = 0, hole = null, looked = 0, gone = 0;
  /** Cada dibujo se pinta una vez y luego solo se copia: así no pesa en teles lentas. */
  function stamp(kind, tint, size) {
    var k = kind + tint + size; if (stamps[k]) return stamps[k]; var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = size + 4;
    if (kind === 'snow') { x.beginPath(); x.arc(size / 2, size / 2, size * 0.2, 0, 7); x.fillStyle = '#fff'; x.fill(); } else if (kind === 'bubble') { x.beginPath(); x.arc(size / 2, size / 2, size * 0.4, 0, 7); x.fillStyle = 'rgba(255,255,255,.55)'; x.fill(); x.beginPath(); x.arc(size * 0.36, size * 0.36, size * 0.09, 0, 7); x.fillStyle = '#fff'; x.fill(); }
    else if (kind === 'confetti') { x.fillStyle = tint; x.fillRect(size * 0.3, size * 0.18, size * 0.3, size * 0.56); } else ART.paint(x, kind === 'petalw' ? 'petal' : kind, size / 2 + 2, size / 2 + 2, size, 0, { a: tint, p: '#fff', g: '#D3D6E0' });
    return stamps[k] = c;
  }
  function born(b, first) {
    var L = LOOK[now.id], W = cv.width, H = cv.height, kind = L.fall[Math.floor(Math.random() * L.fall.length)], z = Math.round(W * (tv ? 0.022 : 0.05) * (0.6 + Math.floor(Math.random() * 4) * 0.22) * (kind === 'confetti' ? 0.8 : 1)), up = L.up ? -1 : 1;
    b.i = stamp(kind, kind === 'confetti' ? PAPER[Math.floor(Math.random() * 6)] : L.tint || '#FF9BC0', z); b.z = z; b.a = Math.random() * 6; b.a0 = Math.random() * 6; b.r = kind === 'bat' || kind === 'ghost' || kind === 'bubble' || kind === 'loveheart' ? 0 : (Math.random() - 0.5) * 1.6; b.w = Math.random() * 6;
    if (L.fly) { b.vx = (Math.random() < 0.5 ? -1 : 1) * W * (0.05 + Math.random() * 0.06); b.vy = 0; b.x = first ? Math.random() * W : b.vx > 0 ? -z : W + z; b.y = Math.random() * H * 0.8; } else { b.vx = 0; b.vy = up * H * (0.05 + Math.random() * 0.06) * (kind === 'confetti' ? 1.7 : 1); b.x = Math.random() * W; b.y = first ? Math.random() * H : up > 0 ? -z : H + z; }
    return b;
  }
  function loop(t) {
    raf = requestAnimationFrame(loop); var dt = Math.min(0.1, (t - last) / 1000); if (dt < (tv && GEAR.n ? 0.06 : 0.03)) return; last = t; var x = cv.getContext('2d'); x.clearRect(0, 0, cv.width, cv.height); // unos 30 por segundo bastan
    bits.forEach(function (b) { b.w += dt; b.a += b.r * dt; b.x += (b.vx + (Math.sin(b.w * 1.3) + Math.sin(b.w * 0.53 + b.a0)) * b.z * 0.4) * dt; b.y += (b.vy + (b.vx ? Math.sin(b.w * 3) * b.z : 0)) * dt; if (b.y > cv.height + b.z * 1.5 || b.y < -b.z * 1.5 || b.x > cv.width + b.z * 1.5 || b.x < -b.z * 1.5) born(b); x.save(); x.translate(b.x, b.y); x.rotate(b.r ? b.a : Math.sin(b.w * 2) * 0.12); if (b.vx) x.scale(1, 0.8 + Math.abs(Math.sin(b.w * 9)) * 0.3); x.drawImage(b.i, -b.z / 2, -b.z / 2); x.restore(); });
    // El QR se deja limpio: si algo le pasa por encima, los móviles no lo leen.
    if (t - looked > 500) { looked = t; var q = tv && document.querySelector('.qr'), b = q && q.getBoundingClientRect(); hole = b && b.width ? b : null; }
    if (hole) { var k = cv.width / innerWidth; x.clearRect(hole.left * k, hole.top * k, hole.width * k, hole.height * k); }
  }
  function size() { if (!cv) return; var k = tv ? [0.6, 0.35, 0.3][GEAR.n] : 1; cv.width = Math.round(innerWidth * k); cv.height = Math.round(innerHeight * k); }
  function run(yes) {
    if (yes === on) return; on = yes; clearTimeout(gone); if (!yes) { if (cv) cv.style.opacity = 0; gone = setTimeout(function () { cancelAnimationFrame(raf); raf = 0; if (cv) cv.style.display = 'none'; }, 900); return; }
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'fall'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv); addEventListener('resize', size); } cv.style.display = ''; if (raf) { cv.style.opacity = ''; return; } size(); cv.style.opacity = 0; void cv.offsetWidth; cv.style.opacity = ''; bits = Array.apply(null, Array(tv ? [26, 14, 0][GEAR.n] : 9)).map(function () { return born({}, true); }); last = performance.now(); raf = requestAnimationFrame(loop);
  }
  /** Pone el ambiente de `s` (o lo quita). `show`: si ahora toca que caigan cosas. */
  function dress(s, show, big) {
    tv = !!big; var id = s && LOOK[s.id] ? s.id : null, root = document.documentElement;
    if ((now && now.id) !== id) { run(false); now = id ? s : null; if (tv) { ['--bg', '--p'].forEach(function (k) { if (id) root.style.setProperty(k, LOOK[id].bg); else root.style.removeProperty(k); }); hat(id); } }
    run(!!(now && show && !calm && !(tv && GEAR.n > 1)));
  }
  function hat(id) { var g = document.querySelector('.mc .hat') || (window.HOST && HOST.el.querySelector('.hat')); if (g) g.innerHTML = id ? HAT[id] : ''; }
  /** La guirnalda del vestíbulo: un cable con luces de los colores de la época. */
  function garland(id) {
    var L = LOOK[id]; if (!L) return null; var s = '', n = 24, i, x, y; for (i = 0; i < 6; i++) s += (i ? '' : 'M0 4') + 'q' + 80 + ' 26 160 0'; s = '<path d="' + s + '" fill="none" stroke="' + INK + '" stroke-width="2.500" opacity=".55"/>';
    for (i = 0; i < n; i++) { x = (i + 0.5) * 40; var f = (x % 160) / 160; y = 4 + 52 * f * (1 - f); s += '<g class="bulb" style="animation-delay:-' + (Math.random() * 6).toFixed(2) + 's;animation-duration:' + (2.2 + Math.random() * 2.6).toFixed(2) + 's"><rect x="' + (x - 3) + '" y="' + (y - 1) + '" width="6" height="5" rx="1.500" fill="' + INK + '"/><ellipse cx="' + x + '" cy="' + (y + 11) + '" rx="6" ry="8" fill="' + L.bulbs[i % L.bulbs.length] + '"/></g>'; }
    var e = document.createElement('div'); e.className = 'garland'; e.setAttribute('aria-hidden', 'true'); e.innerHTML = '<svg viewBox="0 0 960 36" preserveAspectRatio="xMidYMin slice">' + s + '</svg>'; return e;
  }
  window.SEASON = { dress: dress, garland: garland, LOOK: LOOK, HAT: HAT };
})();

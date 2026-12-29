/* El presentador: un micrófono con pajarita que mira, gesticula, mueve la boca con lo que dice y cambia de humor. */
(function () {
  'use strict';
  var RED = '#FF5D5D', DEEP = '#D23F3F', INK = ART.INK;
  var box = document.createElement('span'); box.className = 'mc m-smile'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<svg viewBox="0 0 120 122"><defs><clipPath id="ojoi"><ellipse cx="45" cy="42" rx="11" ry="13.5"/></clipPath><clipPath id="ojod"><ellipse cx="75" cy="42" rx="11" ry="13.5"/></clipPath></defs>'
    + '<g class="all"><path d="M42 120V98a18 14 0 0 1 36 0v22z" fill="' + INK + '"/>'
    + '<g class="head"><circle cx="60" cy="48" r="44" fill="' + DEEP + '"/><circle cx="61" cy="46.500" r="40.500" fill="' + RED + '"/><path d="M26 25q35 14 70 0M22 68q38 15 77 0" fill="none" stroke="' + DEEP + '" stroke-width="3" stroke-linecap="round" opacity=".7"/>'
    + '<g class="cheeks" fill="#FF9BB4"><ellipse cx="30" cy="59" rx="7" ry="4.500"/><ellipse cx="90" cy="59" rx="7" ry="4.500"/></g>'
    + '<ellipse cx="45" cy="42" rx="11" ry="13.500" fill="#fff"/><ellipse cx="75" cy="42" rx="11" ry="13.500" fill="#fff"/>'
    + '<g clip-path="url(#ojoi)"><g class="pu"><circle cx="45" cy="43" r="6.200" fill="' + INK + '"/><circle cx="47.500" cy="40.500" r="2" fill="#fff"/></g><rect class="lid" x="32" y="0" width="26" height="28" fill="' + DEEP + '"/></g>'
    + '<g clip-path="url(#ojod)"><g class="pu"><circle cx="75" cy="43" r="6.200" fill="' + INK + '"/><circle cx="77.500" cy="40.500" r="2" fill="#fff"/></g><rect class="lid" x="62" y="0" width="26" height="28" fill="' + DEEP + '"/></g>'
    + '<path class="bw l" d="M35 25q9-5 18-1" /><path class="bw r" d="M67 24q9-4 18 1"/><path class="mouth" d=""/><path class="tongue" d="" fill="#FF8FA8"/><g class="hat"></g></g>'
    + '<path d="M60 101L42 92v18zM60 101l18-9v18z" fill="#FFC91F" stroke="#FFC91F" stroke-width="4" stroke-linejoin="round"/><circle cx="60" cy="101" r="4.500" fill="#FF9330"/>'
    + '<g class="hand l"><path d="M42 108Q24 112 17 99" class="arm"/><circle cx="16" cy="95" r="8.500" class="glove"/><path d="M16 88V79" class="finger"/></g><g class="hand r"><path d="M78 108q18 4 25-9" class="arm"/><circle cx="104" cy="95" r="8.500" class="glove"/><path d="M104 88V79" class="finger"/></g></g></svg>';
  var q = function (s) { return box.querySelector(s); }, mouth = q('.mouth'), tongue = q('.tongue'), pupils = box.querySelectorAll('.pu'), mood = 'smile', timer = null, eyes = null;
  // Curva de la boca en reposo: más alta, más sonrisa.
  var CURVE = { smile: 6, joy: 9, laugh: 11, shock: 0, sad: -7, sly: 5, think: -2, bored: -1, clap: 9, point: 6, angry: -6 };
  /** Boca: `w` ancho y `o` apertura. Cerrada es una línea; abierta, un hueco con lengua. */
  function lips(w, o) {
    var c = CURVE[mood] || 0, y = 65 - c * 0.35, skew = mood === 'sly' ? 4 : 0, a = 'M' + (60 - w) + ' ' + (y + skew) + 'Q60 ' + (y + c * (o ? 0.7 : 1.6)) + ' ' + (60 + w) + ' ' + (y - skew);
    mouth.setAttribute('d', o ? a + 'Q60 ' + (y + c * 0.7 + o * 2) + ' ' + (60 - w) + ' ' + (y + skew) + 'z' : a); mouth.style.fill = o ? '#5A1020' : 'none';
    tongue.setAttribute('d', o > 8 ? 'M' + (60 - w * 0.45) + ' ' + (y + o * 0.72) + 'q' + w * 0.45 + ' ' + -o * 0.35 + ' ' + w * 0.9 + ' 0q' + -w * 0.45 + ' ' + o * 0.42 + ' ' + -w * 0.9 + ' 0z' : '');
  }
  var SHAPE = { a: [12, 15], 'á': [13, 17], e: [13, 10], 'é': [14, 12], i: [14, 6], 'í': [14, 7], o: [8, 14], 'ó': [8, 16], u: [6, 9], 'ú': [6, 10], m: [11, 0], p: [10, 0], b: [10, 0], ' ': [11, 3], '.': [12, 0], ',': [12, 0], '!': [13, 0], '?': [9, 0] };
  function rest() { if (mood === 'shock') lips(7, 12); else if (mood === 'laugh') lips(15, 13); else lips(mood === 'think' || mood === 'bored' ? 7 : 12, 0); }
  function gaze(x, y) { Array.prototype.forEach.call(pupils, function (p) { p.style.transform = 'translate(' + x * 5 + 'px,' + y * 6 + 'px)'; }); }
  function glance(at) {
    clearTimeout(eyes); if (!at) { gaze(0, 0); return; }
    var b = box.getBoundingClientRect(), dx = at.left + at.width / 2 - b.left - b.width / 2, dy = at.top + at.height / 2 - b.top - b.height / 2, d = Math.sqrt(dx * dx + dy * dy) || 1; gaze(dx / d, dy / d); eyes = setTimeout(roam, 1500);
  }
  function roam() { var r = Math.random(); gaze(r < 0.4 ? 0 : Math.random() * 1.6 - 0.8, r < 0.4 ? 0 : Math.random() * 1.1 - 0.4); eyes = setTimeout(roam, 500 + Math.random() * 1300); }
  function feel(m) { m = m in CURVE ? m : 'smile'; box.classList.remove('m-' + mood); mood = m; box.classList.add('m-' + m); rest(); }
  /** Lee el texto con los labios, letra a letra, al ritmo de la voz. */
  function talk(text) {
    var t = text.toLowerCase(), i = 0; clearInterval(timer); box.classList.add('talk');
    timer = setInterval(function () { var s; do s = SHAPE[t[i++ % t.length]]; while (!s && i % t.length); if (s) lips(s[0], s[1]); }, 85);
  }
  function hush() { clearInterval(timer); clearTimeout(eyes); box.classList.remove('talk'); gaze(0, 0); rest(); }
  rest(); window.HOST = { el: box, feel: feel, talk: talk, hush: hush, glance: glance, roam: roam };
})();

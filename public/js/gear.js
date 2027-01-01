/* La marcha de la tele. Mide cuántas imágenes por segundo salen de verdad y, si no llega, quita adornos antes de que
   se atasque: 0 todo, 1 lo justo, 2 lo imprescindible. El juego y los mandos mandan siempre sobre los adornos. */
(function () {
  'use strict';
  var DAY = 864e5, ua = navigator.userAgent, saved = null, root = document.documentElement, told = [];
  try { saved = JSON.parse(localStorage.getItem('sofarra-marcha')); } catch (e) { /* sin memoria, se vuelve a medir */ }
  // Las teles y los aparatitos HDMI van justos: empiezan ya recortadas.
  var weak = /Web0S|webOS|NetCast|Silk|Tizen|SMART-TV|SmartTV|AFT|CrKey|TVPartyTele|BRAVIA|Android TV|GoogleTV/i.test(ua) || navigator.deviceMemory && navigator.deviceMemory <= 2 || navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2;
  var own = saved && Date.now() - saved.at < DAY && saved.n >= 0 && saved.n <= 2 ? saved.n : weak ? 1 : 0, forced = false, n = -1, last = 0, sum = 0, count = 0, bad = 0, skip = 0;
  function set(v) { if (v === n) return; n = v; root.classList.toggle('g1', v > 0); root.classList.toggle('g2', v > 1); told.forEach(function (f) { f(v); }); }
  function apply() { set(forced ? 2 : own); }
  function tick(t) {
    requestAnimationFrame(tick); var gap = t - last; last = t;
    if (document.hidden || gap > 1500 || gap <= 0) { sum = count = 0; skip = 2; return; } sum += gap; count++;
    if (sum < 2000) return; var mean = sum / count; sum = count = 0; if (skip) { skip--; return; } // al volver o al cargar, un respiro
    bad = mean > 30 ? bad + (mean > 55 ? 2 : 1) : 0;
    if (bad > 1 && own < 2 && !forced) { own++; bad = 0; skip = 1; apply(); try { localStorage.setItem('sofarra-marcha', JSON.stringify({ n: own, at: Date.now() })); } catch (e) { /* da igual */ } }
  }
  window.GEAR = { get n() { return n; }, on: function (f) { told.push(f); f(n); }, force: function (v) { if (v === forced) return; forced = v; apply(); }, /** Escala a la que se pintan los lienzos. */ get res() { return [1, 0.75, 0.55][n]; } };
  skip = 2; apply(); requestAnimationFrame(tick);
})();

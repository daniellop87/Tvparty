(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, $ = function (q) { return document.querySelector(q); }, all = function (q, f) { Array.prototype.forEach.call(document.querySelectorAll(q), f); };
  all('.ic[data-icon]', function (e) { e.appendChild(ART.icon(e.getAttribute('data-icon'))); });
  function post(where, m) { return fetch('/api/tienda/' + where, { method: 'POST', headers: { 'x-tvparty': '1' }, body: JSON.stringify(m) }).then(function (r) { return r.json().then(function (x) { if (!r.ok) throw new Error(x.error); return x; }); }, function () { throw new Error('No hay conexión. Prueba otra vez.'); }); }

  // En un móvil no se abre el tablero: se cuenta cómo ponerlo en la tele.
  if (/Mobi/.test(navigator.userAgent) && !/TV|Tizen|Web0S/i.test(navigator.userAgent)) all('a[href="/tv"]', function (a) { a.href = '/descargar#web'; });

  // ---------- portada ----------
  var join = $('#join'); if (join) join.addEventListener('submit', function (e) { e.preventDefault(); var c = $('#code').value.trim().toUpperCase(); if (/^[A-Z]{4}$/.test(c)) location.href = '/j/' + c; else $('#code').focus(); });
  var CAST = [[18, 0, 0, '#FFC91F'], [24, 0, 0, '#4C9BFF'], [2, 0, 0, '#2FBF71'], [33, 0, 0, '#FF83C0'], [40, 0, 0, '#A583FF']], MOODS = ['happy', 'laugh', 'wow', 'cool', 'love', 'wink', 'evil', 'party', 'proud', 'cheeky'], calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var crowd = $('#crowd'); if (crowd) CAST.forEach(function (c, i) { crowd.appendChild(h('span', { style: { '--i': i } }, ART.who({ avatar: c[0], wear: c[1], skin: c[2], color: c[3] }, MOODS[i]))); });
  var faces = $('#faces'); if (faces) { [[26, '#FF9330', 'angry'], [5, '#22C3C3', 'sob'], [47, '#FF83C0', 'love'], [30, '#A5D328', 'scared'], [15, '#4C9BFF', 'evil'], [38, '#FFC91F', 'lol']].forEach(function (f) { faces.appendChild(ART.who({ avatar: f[0], color: f[1] }, f[2])); }); }
  // Cambian de cara de vez en cuando, y solo mientras se ven.
  if (crowd && !calm) setInterval(function () { if (document.hidden || crowd.getBoundingClientRect().bottom < 0) return; var i = Math.floor(Math.random() * CAST.length), c = CAST[i]; fill(crowd.children[i], ART.who({ avatar: c[0], color: c[3] }, MOODS[Math.floor(Math.random() * MOODS.length)])); }, 1600);

  // ---------- catálogo ----------
  all('#chips button', function (b) { b.addEventListener('click', function () { var t = b.getAttribute('data-tag'); all('#chips button', function (x) { x.setAttribute('aria-pressed', x === b); }); all('section.tag', function (s) { s.hidden = !!t && s.getAttribute('data-tag') !== t; }); }); });

  // ---------- comprar ----------
  var HASH = location.hash, tick = /[#&]t=([0-9a-f]{24})/.exec(HASH); try { if (tick) { sessionStorage.setItem('ticket', tick[1]); history.replaceState(null, '', location.pathname); } } catch (e) { /* sin almacenamiento */ }
  var kept = null; try { kept = sessionStorage.getItem('ticket'); } catch (e) { /* sin almacenamiento */ } if (kept) { var play = $('.bar .btn'); play.href = '/jugar'; play.textContent = 'Volver a la partida'; } // viene del mando
  var pay = $('#pay'), plan = null, from = null;
  function terms() {
    fill($('#agreet'), 'Acepto las ', h('a', { href: '/legal/condiciones', target: '_blank' }, 'condiciones'), plan === 'fiesta' ? ' y quiero poder estrenarlo desde hoy. Sé que tengo 14 días para desistir, que si ya lo he estrenado pagaré la parte usada y que, gastadas las 48 horas, ya no podré.' : ' y quiero poder usarlo desde hoy. Sé que tengo 14 días para desistir y recuperar lo pagado.');
    $('#agree').checked = false; $('#paybad').textContent = '';
  }
  function open() { if (pay.showModal) pay.showModal(); else pay.setAttribute('open', ''); }
  all('[data-buy]', function (b) { b.addEventListener('click', function () {
    plan = b.getAttribute('data-buy'); from = null; var card = b.parentNode; $('#payname').textContent = plan === 'local' || plan === 'local12' ? 'Sofarra Local, ' + card.querySelector('h3').textContent.toLowerCase() : card.querySelector('h3').textContent; $('#paysum').textContent = card.querySelector('.price').textContent + '. IVA incluido y sin renovación.';
    terms(); open();
  }); });
  if (pay) $('#paygo').addEventListener('click', function () {
    var b = this, bad = $('#paybad'), t = null; if (!$('#agree').checked) { bad.textContent = 'Marca la casilla para seguir.'; return; } try { t = sessionStorage.getItem('ticket'); } catch (e) { /* sin almacenamiento */ }
    b.disabled = true; bad.textContent = ''; post('pagar', { plan: plan, agree: true, ticket: t, from: from }).then(function (m) { location.href = m.url; }).catch(function (e) { b.disabled = false; bad.textContent = e.message; });
  });
  window.addEventListener('pageshow', function () { if (pay) $('#paygo').disabled = false; });

  // Del Pase Fiesta al año, descontando lo pagado.
  var up = $('#up'); if (up) {
    up.addEventListener('submit', function (e) {
      e.preventDefault(); var b = up.querySelector('button'), bad = up.querySelector('.bad'); b.disabled = true; bad.textContent = '';
      post('mejora', { code: $('#upcode').value }).then(function (c) {
        up.hidden = true; $('#updone').hidden = false; fill($('#updone'), h('p.price', null, h('s', null, c.full), ' ', h('b', null, c.price)), h('p', null, 'Sofarra Casa durante un año. Ya hemos quitado los ' + c.off + ' de tu fiesta. Puedes decidirlo hasta el ' + new Date(c.last).toLocaleDateString('es', { day: 'numeric', month: 'long' }) + '.'), h('button.btn', { onclick: function () {
          plan = 'casa'; from = c.code; $('#payname').textContent = 'Sofarra Casa'; $('#paysum').textContent = c.price + ', un pago, un año. IVA incluido y sin renovación. Descontado tu Pase Fiesta.'; terms(); open();
        } }, 'Comprar por ' + c.price));
      }).catch(function (x) { b.disabled = false; bad.textContent = x.message; });
    });
    var mine = /[#&]m=(PASE-[\w-]{14})/.exec(HASH); if (mine) { $('#upcode').value = mine[1]; $('#mejora').scrollIntoView(); up.querySelector('button').click(); }
  }

  // ---------- gracias ----------
  var thanks = $('#thanks'), tries = 0; if (thanks) look();
  function look() {
    var s = /[?&]s=(cs_\w+)/.exec(location.search); if (!s) return fill(thanks, h('h1', null, 'Aquí no hay ninguna compra'), h('p.lead', null, h('a', { href: '/planes' }, 'Ver los planes')));
    fetch('/api/tienda/pase?s=' + s[1]).then(function (r) { return r.json().then(function (m) { if (!r.ok) throw new Error(m.error); return m; }); }).then(function (m) {
      if (m.wait) { if (++tries < 40) return setTimeout(look, 3000); return fill(thanks, h('h1', null, 'El pago tarda más de lo normal'), h('p.lead', null, 'No vuelvas a pagar. Recarga esta página en unos minutos: en cuanto Stripe lo confirme, tu pase saldrá aquí.')); }
      if (m.bad) return fill(thanks, h('h1', null, m.bad)); TP.store.set('pass', m.code);
      fill(thanks, h('div.jump', null, ART.who({ avatar: 18, color: '#FFC91F' }, 'party')), h('h1', null, 'Ya es tuyo'), h('p.lead', null, m.name + ', ' + m.time + '. El tiempo empieza cuando lo estrenes.'), h('p.code', null, m.code), h('p', null, h('strong', null, 'Guárdalo.'), ' También va en el justificante de Stripe.'),
        h('div.go', null, h('button.btn', { onclick: function () { var t = 'Pase de Sofarra (' + m.name + '): ' + m.code + '. Se juega en ' + location.host; if (navigator.share) navigator.share({ text: t }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(m.code).then(function () { TP.toast('Copiado'); }); } }, navigator.share ? 'Enviarlo o regalarlo' : 'Copiar el pase'), h('button.btn.line', { onclick: function () { print(); } }, 'Imprimir')),
        h('h2', null, 'Para usarlo'), m.room ? [h('p', null, 'Vuelve a la partida en tu móvil: el pase ya está puesto. Solo tienes que tocar «Estrenarlo ahora».'), h('p.go', null, h('a.btn', { href: '/jugar' }, 'Volver a la partida'))] : h('ol', null, h('li', null, 'Abre Sofarra en la tele.'), h('li', null, 'Entra con este mismo móvil, o con otro.'), h('li', null, 'Toca «Tengo un pase» y estrénalo. Se abren todos los juegos para todo el salón.')), h('div#toast', { role: 'status' }));
    }).catch(function (e) { if (++tries < 5) return setTimeout(look, 3000); fill(thanks, h('h1', null, 'No hemos podido comprobarlo'), h('p.lead', null, e.message + ' No vuelvas a pagar: recarga esta página en un rato.')); });
  }

  // ---------- desistir ----------
  var undo = $('#undo'); if (undo) undo.addEventListener('submit', function (e) {
    e.preventDefault(); var b = undo.querySelector('button'), bad = undo.querySelector('.bad'), m = { code: $('#ucode').value, email: $('#umail').value }; b.disabled = true; bad.textContent = '';
    post('desistir', m).then(function (q) {
      undo.hidden = true; var go = h('button.btn', { onclick: function () {
        go.disabled = true; post('desistir', Object.assign({ go: true }, m)).then(function (d) {
          var text = 'ACUSE DE RECIBO\nSofarra: desistimiento del contrato\n\nPlan: ' + d.name + '\nPase: ' + d.code + '\nCorreo: ' + m.email + '\nRecibido: ' + d.at + '\nImporte que se devuelve: ' + d.back + '\n', a = h('a.btn.line', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' })), download: 'desistimiento-' + d.code + '.txt' }, 'Descargar el acuse');
          fill($('#undone'), h('h2', null, 'Hecho. Hemos recibido tu desistimiento'), h('p', null, d.name + ', pase ' + d.code + '. Recibido el ' + d.at + '.'), h('p', null, d.sent ? 'Te devolvemos ' + d.back + ' por el mismo medio de pago. El banco puede tardar unos días en mostrarlo.' : 'Te devolveremos ' + d.back + ' por el mismo medio de pago en un máximo de catorce días.'), a);
        }).catch(function (x) { go.disabled = false; TP.toast(x.message); });
      } }, 'Confirmar desistimiento');
      fill($('#undone'), h('h2', null, 'Revisa y confirma'), h('p', null, q.name + ', pase ' + q.code + '. Se te devuelven ' + q.back + ' y el pase deja de valer al momento.'), h('div.go', null, go, h('button.btn.line', { onclick: function () { undo.hidden = false; b.disabled = false; fill($('#undone')); } }, 'Volver')), h('div#toast', { role: 'status' })); go.focus();
    }).catch(function (x) { b.disabled = false; bad.textContent = x.message; });
  });
})();

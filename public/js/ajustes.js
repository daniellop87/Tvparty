(function () {
  'use strict';
  var h = TP.h, fill = TP.fill, page = document.getElementById('page'), nav = document.getElementById('nav'), S = null, voices = null, poll = null, turn = 0, player = new Audio();

  function api(method, path, body, raw) {
    var o = { method: method, headers: { 'x-tvparty': '1' }, credentials: 'same-origin' }; if (body !== undefined) o.body = raw ? body : JSON.stringify(body);
    return fetch('/api/ajustes' + path, o).then(function (r) { return r.json().then(function (m) { if (r.ok) return m; if (r.status === 401) { S = null; enter(m.first); } var e = new Error(m.error); e.status = r.status; throw e; }, function () { throw new Error(r.status === 413 ? 'El proxy no deja pasar archivos tan grandes.' : 'El servidor no contesta bien (' + r.status + ').'); }); }, function () { throw new Error('Sin conexión con el servidor.'); });
  }
  /** Hace algo con un botón apagado mientras tanto, y cuenta cómo ha ido. */
  function run(btn, job, ok) {
    if (btn) btn.disabled = true;
    return job().then(function (m) { if (m && m.voice) { S = m; draw(); } if (ok) TP.toast(ok); return m; }).catch(function (e) { if (e.status !== 401) TP.toast(e.message); }).then(function (m) { if (btn) btn.disabled = false; return m; });
  }
  function save(btn, patch, ok) { return run(btn, function () { return api('POST', '', patch); }, ok || 'Guardado'); }
  function form(go) { return { onsubmit: function (e) { e.preventDefault(); go(e.target.querySelector('button.main')); } }; }
  function field(o) { return h('input', Object.assign({ autocomplete: 'off', autocapitalize: 'none', spellcheck: false }, o)); }

  // ---------- entrar ----------
  function enter(first) {
    clearTimeout(poll); fill(nav, h('a', { href: '/jugar' }, 'Volver al juego'));
    var code = field({ id: 'code', placeholder: 'ABCDE23456', autocapitalize: 'characters' }), pass = field({ id: 'pass', type: 'password', autocomplete: first ? 'new-password' : 'current-password' });
    fill(page, h('section.enter', null, h('h2', null, first ? 'Prepara los ajustes' : 'Ajustes'), h('p', null, first ? 'Es la primera vez. Escribe el código que hay en el registro del servidor y elige una contraseña.' : 'Escribe la contraseña de los ajustes.'),
      h('form', form(function (b) { run(b, function () { return api('POST', '/entrar', { code: code.value, pass: pass.value }); }); }),
        first ? [h('label', { htmlFor: 'code' }, 'Código del servidor'), code] : null, h('label', { htmlFor: 'pass' }, first ? 'Contraseña nueva' : 'Contraseña'), pass, first ? h('p.help', null, 'Ocho caracteres como mínimo.') : null,
        h('p', { style: { marginTop: '20px' } }, h('button.main', { type: 'submit' }, 'Entrar')))));
    (first ? code : pass).focus();
  }

  // ---------- voz ----------
  var VOICES = [['hombre', 'Hombre', 'Gratis. Acento de España, la más expresiva.'], ['mujer', 'Mujer', 'Gratis. Acento de España.'], ['elevenlabs', 'ElevenLabs', 'La más natural. Necesita tu clave y gasta de tu cuenta.'], ['no', 'Sin voz grabada', 'Habla la tele si tiene voz en español. Si no, solo texto.']];
  function hear(which) {
    return h('button.hear', { type: 'button', 'aria-label': 'Escuchar ' + which, onclick: function (e) {
      e.preventDefault(); e.stopPropagation(); player.src = ''; run(e.currentTarget, function () { return api('POST', '/probar', { voice: which, n: turn++ }).then(function (m) { player.src = m.url; return player.play().then(function () { return null; }); }); });
    } }, 'Escuchar');
  }
  function state() {
    var s = S.status, t = { off: ['off', 'No hay ninguna voz puesta.'], key: ['bad', 'Falta la clave de ElevenLabs. Escríbela aquí debajo.'], ready: ['', 'Lista para hablar.'], start: ['wait', 'Preparando la voz…'], download: ['wait', 'Descargando la voz, solo esta vez: ' + (s.percent || 0) + ' %'], error: ['bad', s.error || 'No funciona.'] }[s.state];
    return h('p.state' + (t[0] ? '.' + t[0] : ''), { id: 'state', role: 'status' }, h('i'), h('span', null, t[1] + (S.voice === 'elevenlabs' && s.spent ? ' Hoy: ' + s.spent.toLocaleString('es') + ' de ' + S.limit.toLocaleString('es') + ' caracteres.' : '')));
  }
  function voice() {
    var free = S.voice === 'hombre' || S.voice === 'mujer';
    return h('section', null, h('h2', null, 'Voz del presentador'), h('p', null, 'El cambio vale desde la próxima frase, aunque estéis jugando.'),
      VOICES.map(function (v) {
        var on = S.voice === v[0], can = S.status.state === 'ready' && (v[0] === 'elevenlabs' ? on : v[0] !== 'no' && free);
        return h('label.pick' + (on ? '.on' : ''), null, h('input', { type: 'radio', name: 'voz', checked: on, onchange: function () { save(null, { voice: v[0] }, 'Voz cambiada'); } }), h('span', null, h('b', null, v[1]), v[2]), can ? hear(v[0]) : null);
      }), state(), S.voice === 'elevenlabs' ? eleven() : null);
  }
  function eleven() {
    var key = field({ id: 'key', type: 'password', placeholder: S.hasKey ? 'Guardada. Escribe otra para cambiarla' : 'sk_…' }), limit = field({ id: 'limit', type: 'number', min: 100, max: 1000000, value: S.limit }), sel = h('select', { id: 'who', onchange: function () { save(sel, { elevenVoice: sel.value }, 'Voz cambiada'); } }, h('option', { value: '' }, 'La primera en español'));
    if (S.hasKey && !voices) { voices = []; api('GET', '/voces').then(function (m) { voices = m.voices; draw(); }).catch(function (e) { if (e.status !== 401) TP.toast(e.message); }); }
    var l = (voices || []).slice(); if (S.elevenVoice && !l.some(function (v) { return v.id === S.elevenVoice; })) l.push({ id: S.elevenVoice, name: S.elevenVoice, lang: '' });
    l.sort(function (a, b) { return (b.lang === 'es') - (a.lang === 'es') || a.name.localeCompare(b.name); }).forEach(function (v) { sel.appendChild(h('option', { value: v.id }, v.name + (v.lang ? ' (' + v.lang + ')' : ''))); }); sel.value = S.elevenVoice;
    return h('div', null, h('h3', null, 'Cuenta de ElevenLabs'),
      h('form', form(function (b) { if (key.value.trim()) { voices = null; save(b, { key: key.value }, 'Clave comprobada y guardada'); } }), h('label', { htmlFor: 'key' }, 'Clave'), h('div.row', null, key, h('button.main', { type: 'submit' }, 'Guardar')), h('p.help', null, 'Se queda en tu servidor y no se vuelve a mostrar. Los nombres que os pongáis se envían a ElevenLabs.'), S.hasKey && !S.keyFromEnv ? h('button.plain', { type: 'button', onclick: function (e) { voices = null; save(e.currentTarget, { key: '' }, 'Clave borrada'); } }, 'Borrar la clave') : null),
      S.hasKey ? [h('label', { htmlFor: 'who' }, 'Voz'), sel,
        h('form', form(function (b) { save(b, { limit: limit.value }); }), h('label', { htmlFor: 'limit' }, 'Tope diario de caracteres nuevos'), h('div.row', null, limit, h('button.main', { type: 'submit' }, 'Guardar'))),
        h('label.check', null, h('input', { type: 'checkbox', checked: S.whole, onchange: function (e) { save(e.target, { whole: e.target.checked }); } }), h('span', null, 'Grabar cada frase entera. Suena más natural, pero gasta más: con cada nombre se graba todo otra vez.'))] : null);
  }

  // ---------- partidas ----------
  function rooms() {
    var pin = field({ id: 'pin', inputMode: 'numeric', maxLength: 8, value: S.pin, placeholder: 'Sin PIN' }), url = field({ id: 'url', type: 'url', value: S.url, placeholder: 'La misma que abre la tele' });
    return h('section', null, h('h2', null, 'Partidas'), h('p', null, 'Quién puede abrir una sala y adónde lleva el QR.'),
      h('form', form(function (b) { save(b, { pin: pin.value.trim() }, pin.value.trim() ? 'PIN puesto' : 'PIN quitado'); }), h('label', { htmlFor: 'pin' }, 'PIN para abrir salas'), h('div.row', null, pin, h('button.main', { type: 'submit' }, 'Guardar')), h('p.help', null, 'De 4 a 8 cifras. Se escribe una vez en cada tele. Los móviles no lo necesitan: entran con el QR.')),
      h('form', form(function (b) { save(b, { url: url.value }); }), h('label', { htmlFor: 'url' }, 'Dirección del QR'), h('div.row', null, url, h('button.main', { type: 'submit' }, 'Guardar')), h('p.help', null, 'Déjala vacía salvo que el QR no lleve al sitio correcto.')));
  }

  // ---------- canciones ----------
  function send(files, bar, btn) {
    var list = Array.prototype.slice.call(files), total = list.reduce(function (n, f) { return n + f.size; }, 0), done = 0, bad = [], last = null, SIZE = 512 * 1024;
    if (!list.length) return; btn.disabled = true; bar.style.width = '0'; bar.parentNode.hidden = false;
    function piece(f, at, id) {
      var end = Math.min(f.size, at + SIZE), fin = end === f.size;
      return api('PUT', '/cancion?nombre=' + encodeURIComponent(f.name) + '&id=' + id + '&desde=' + at + (fin ? '&fin=1' : ''), f.slice(at, end), true).then(function (m) { done += end - at; bar.style.width = done / total * 100 + '%'; if (fin) last = m; else return piece(f, end, id); });
    }
    list.reduce(function (p, f) { return p.then(function () { return piece(f, 0, Math.random().toString(36).slice(2, 12) + Date.now().toString(36)).catch(function (e) { bad.push(f.name + ': ' + e.message); }); }); }, Promise.resolve()).then(function () { btn.disabled = false; if (last) { S = last; } if (S) draw(); TP.toast(bad.length ? bad[0] : list.length === 1 ? 'Canción subida' : list.length + ' canciones subidas'); });
  }
  var peek = false, stock = null;
  function music() {
    var bar = h('i'), pick = h('input', { type: 'file', accept: '.mp3,.m4a,.ogg,.wav', multiple: true, hidden: true, onchange: function () { send(pick.files, bar, add); } }), add = h('button.main', { type: 'button', onclick: function () { pick.click(); } }, 'Subir canciones');
    var link = field({ id: 'yt', placeholder: 'Enlace de YouTube o SoundCloud' }), year = field({ id: 'yy', inputMode: 'numeric', maxLength: 4, placeholder: 'Año', style: { maxWidth: '110px' } }), n = S.songs.length, many = h('textarea', { id: 'many', rows: 4, spellcheck: false, placeholder: 'https://youtu.be/… | Título | 1985' });
    var file = h('input', { type: 'file', accept: '.txt,text/plain', hidden: true, onchange: function () { var f = file.files[0]; if (!f) return; if (f.size > 4e5) return TP.toast('Ese archivo es demasiado grande para ser una lista.'); var rd = new FileReader(); rd.onload = function () { many.value = rd.result; TP.toast('Lista cargada: pulsa «Añadir la lista»'); }; rd.readAsText(f); } });
    function drop(what, path) { return h('button', { type: 'button', 'aria-label': 'Quitar ' + what, onclick: function (e) { var b = e.currentTarget; if (b.textContent !== '¿Seguro?') { b.textContent = '¿Seguro?'; setTimeout(function () { b.textContent = 'Quitar'; }, 3000); return; } run(b, function () { return api('DELETE', path); }, 'Quitada'); } }, 'Quitar'); }
    return h('section', null, h('h2', null, 'Canciones'), h('p', null, 'El nombre del archivo es la respuesta, por ejemplo «Queen - Bohemian Rhapsody.mp3». Con cuatro o más, los juegos de adivinar usan las vuestras.'), pick, add, h('div.up', { hidden: true }, bar),
      n ? h('ul.list', null, S.songs.map(function (s) { return h('li', null, h('span', { title: s }, s), drop(s, '/cancion?nombre=' + encodeURIComponent(s))); })) : h('p.help', null, 'Todavía no hay ninguna: suenan melodías populares.'),
      h('p.help', null, 'Mientras suenan en una partida, quien esté en ella podría descargarlas. Sube solo música que puedas usar.'),
      h('h3', null, 'YouTube y SoundCloud'), h('p', null, 'Los juegos de Música sacan de aquí los videoclips, al azar y sin repetir. Si YouTube no contesta, suenan melodías populares.'),
      h('p.state' + (S.stock.on ? '' : '.off'), { role: 'status' }, h('i'), h('span', null, S.stock.on ? 'La lista de Sofarra está puesta: ' + (S.stock.total - S.stock.gone).toLocaleString('es') + ' canciones, de los sesenta a hoy.' : 'La lista de Sofarra está quitada: solo suena lo que añadas tú.')),
      h('div.row.stack', { style: { marginTop: '14px' } }, h('button' + (S.stock.on ? '' : '.main'), { type: 'button', onclick: function (e) { run(e.currentTarget, function () { return api('POST', '/lista', { on: !S.stock.on }); }, S.stock.on ? 'Lista quitada' : 'Lista puesta'); } }, S.stock.on ? 'Quitar esta lista' : 'Poner la lista de Sofarra'),
        S.stock.on ? h('button', { type: 'button', onclick: function (e) { peek = !peek; if (!peek) return draw(); var b = e.currentTarget; b.disabled = true; api('GET', '/lista').then(function (m) { stock = m.list; draw(); }).catch(function (x) { peek = false; b.disabled = false; TP.toast(x.message); }); } }, peek ? 'Ocultar las canciones' : 'Ver las canciones') : null,
        S.stock.gone ? h('button', { type: 'button', onclick: function (e) { run(e.currentTarget, function () { return api('POST', '/lista', { back: true }); }, 'Recuperadas'); } }, S.stock.gone === 1 ? 'Recuperar la que quitaste' : 'Recuperar las ' + S.stock.gone + ' que quitaste') : null),
      S.stock.on && peek && stock ? TP.sift(stock, function (c) { return h('li', null, h('span', { title: c.title }, c.title + (c.year ? ' (' + c.year + ')' : '')), h('button', { type: 'button', 'aria-label': 'Quitar ' + c.title, onclick: function (e) { stock = stock.filter(function (x) { return x !== c; }); run(e.currentTarget, function () { return api('DELETE', '/video?id=' + encodeURIComponent(c.id)); }, 'Quitada'); } }, 'Quitar')); }, 'list') : null,
      h('h3', null, 'Las que añades tú'),
      h('form', form(function (b) { run(b, function () { return api('POST', '/video', { url: link.value, year: year.value }); }, 'Añadido'); }), h('div.row.stack', null, link, year, h('button.main', { type: 'submit' }, 'Añadir'))),
      h('form', form(function (b) { run(b, function () { return api('POST', '/videos', { text: many.value }); }, 'Lista añadida'); }), h('label', { htmlFor: 'many' }, 'O pega una lista entera, o elige su archivo'), many, file, h('div.row', null, h('button', { type: 'button', onclick: function () { file.click(); } }, 'Elegir archivo'), h('button.main', { type: 'submit' }, 'Añadir la lista')), h('p.help', null, 'Una canción por línea: enlace | título | año.')),
      S.clips.length ? TP.sift(S.clips, function (c) { return h('li', null, h('span', { title: c.title }, c.title + (c.year ? ' (' + c.year + ')' : '')), drop(c.title, '/video?id=' + encodeURIComponent(c.id))); }, 'list') : null);
  }

  // ---------- negocio ----------
  var money = function (c) { return (c / 100).toLocaleString('es', { minimumFractionDigits: c % 100 ? 2 : 0 }) + ' €'; }, writing = null;
  function business() {
    var pu = field({ id: 'pu', value: S.shop.pina.url || '', placeholder: 'https://…', maxLength: 200 }), pn = field({ id: 'pn', value: S.shop.pina.note || '', placeholder: 'Con el código SOFARRA, un 10 % menos', maxLength: 140 }), B = S.shop, o = B.owner, own = {}, price = {}, key = field({ id: 'sk', type: 'password', placeholder: B.hasKey ? 'Guardada. Escribe otra para cambiarla' : 'sk_live_… o rk_live_…' }), note = field({ id: 'gn', placeholder: 'Para quién es', maxLength: 80 }), kind = h('select', { id: 'gk', 'aria-label': 'Tipo de pase' }, B.plans.map(function (p) { return h('option', { value: p.id }, p.name); }));
    var full = B.sum.checkout ? Math.round((B.sum.sale || 0) / B.sum.checkout * 100) + ' %' : '–', stat = function (n, t) { return h('div', null, h('b', null, n), h('span', null, t)); };
    return h('section', null, h('h2', null, 'Negocio'), h('p', null, B.on ? 'La venta está abierta.' : 'Con la venta cerrada, todos los juegos son gratis.'),
      h('p.state' + (B.on ? B.test ? '.wait' : '' : '.off'), { role: 'status' }, h('i'), h('span', null, B.on ? B.test ? 'Abierta en pruebas: Stripe no cobra de verdad.' : 'Abierta. El juego gratis de hoy es ' + B.daily + '.' : B.missing.length ? 'Falta ' + B.missing.join(', ') + '.' : 'Todo listo para abrir.')),
      B.on && B.pin ? h('p.state.bad', null, h('i'), h('span', null, 'Hay un PIN para abrir salas: quien compre no podrá jugar. Quítalo en «Partidas».')) : null, B.on && !B.hook ? h('p.state.wait', null, h('i'), h('span', null, 'Stripe no avisa al momento. Se comprueba cada cinco minutos y al volver de pagar.')) : null,
      h('p', { style: { marginTop: '16px' } }, h('button' + (B.want ? '' : '.main'), { type: 'button', disabled: !B.want && B.missing.length > 0, onclick: function (e) { run(e.currentTarget, function () { return api('POST', '/tienda', { on: !B.want }); }, B.want ? 'Venta cerrada' : 'Venta abierta'); } }, B.want ? 'Cerrar la venta' : 'Abrir la venta')),
      h('div.stats', null, stat(B.sum.visit || 0, 'páginas vistas'), stat(B.sum.room || 0, 'teles abiertas'), stat(B.sum.game || 0, 'partidas'), stat(B.month.n, 'ventas'), stat(money(B.month.cents), 'cobrado, sin comisiones'), stat(full, 'acaba de pagar'), stat(B.sum.up || 0, 'pasan de Fiesta a Casa')), h('p.help', null, 'Últimos 30 días. Sin cookies y sin saber de quién.'),
      h('h3', null, 'Quién vende'), h('p', null, 'Sale en el aviso legal y en las condiciones. La ley obliga a ponerlo.'),
      h('form', form(function (b) { var v = {}; Object.keys(own).forEach(function (k) { v[k] = own[k].value; }); run(b, function () { return api('POST', '/tienda', { owner: v }); }, 'Guardado'); }), [['name', 'Nombre o razón social'], ['nif', 'NIF'], ['address', 'Dirección completa'], ['email', 'Correo de contacto']].map(function (x) { own[x[0]] = field({ id: 'o' + x[0], value: o[x[0]] || '', maxLength: 200 }); return [h('label', { htmlFor: 'o' + x[0] }, x[1]), own[x[0]]]; }), h('p', { style: { marginTop: '14px' } }, h('button.main', { type: 'submit' }, 'Guardar'))),
      h('h3', null, 'Stripe'), h('form', form(function (b) { if (key.value.trim()) run(b, function () { return api('POST', '/tienda', { key: key.value }); }, 'Clave comprobada y guardada'); }), h('label', { htmlFor: 'sk' }, 'Clave secreta'), h('div.row', null, key, h('button.main', { type: 'submit' }, 'Guardar')), h('p.help', null, 'Está en Stripe, en Desarrolladores → Claves de API. Empieza con la de pruebas (sk_test_). Antes, escribe más abajo, en «Partidas», la dirección pública: el aviso de pagos se configura solo.')),
      h('h3', null, 'Precios'), h('form', form(function (b) { var v = {}; Object.keys(price).forEach(function (k) { v[k] = price[k].value; }); run(b, function () { return api('POST', '/tienda', { prices: v }); }, 'Precios cambiados'); }), B.plans.map(function (p) { price[p.id] = field({ id: 'p' + p.id, inputMode: 'decimal', value: String(p.cents / 100).replace('.', ','), style: { maxWidth: '130px' } }); return h('div.row.cash', null, h('label', { htmlFor: 'p' + p.id }, p.name), price[p.id], '€'); }), h('p.help', null, 'Con IVA incluido.'), h('button.main', { type: 'submit' }, 'Guardar')),
      h('h3', null, 'Haz Piña'), h('p', null, B.pina.url ? 'Se anuncia en la web, en Locales y a quien se queda fuera de una sala llena.' : 'Escribe su dirección y Sofarra la recomendará a quien traiga un grupo grande.'), B.pina.url ? h('div.stats', null, stat(B.sum.pina || 0, 'se han ido a Haz Piña'), stat(B.sum.depina || 0, 'han venido de allí')) : null,
      h('form', form(function (b) { run(b, function () { return api('POST', '/tienda', { pina: { url: pu.value, note: pn.value } }); }, pu.value.trim() ? 'Guardado: ya se anuncia' : 'Guardado: no se anuncia'); }), h('label', { htmlFor: 'pu' }, 'Dirección de la web'), pu, h('label', { htmlFor: 'pn' }, 'Oferta para quien va desde aquí (opcional)'), pn, h('p.help', null, 'La oferta solo es un texto: el descuento créalo antes en Haz Piña. Sin dirección, no sale en ningún sitio.'), h('button.main', { type: 'submit' }, 'Guardar')),
      h('h3', null, 'Regalar un pase'), h('form', form(function (b) { run(b, function () { return api('POST', '/regalo', { kind: kind.value, note: note.value }); }, 'Pase creado: está el primero de la lista'); }), h('div.row.stack', null, note, kind, h('button.main', { type: 'submit' }, 'Crear'))),
      h('h3', null, 'Pases'), B.sales.length ? TP.sift(B.sales.map(function (x) { return Object.assign({ title: [x.code, x.email, x.note, x.name].join(' ') }, x); }), function (x) { return h('li', null, h('span.sale', null, h('b', null, x.code), x.name + ', ' + (x.gift ? 'regalo' + (x.note ? ' para ' + x.note : '') : money(x.cents) + ', ' + x.email) + ', ' + new Date(x.paid).toLocaleDateString('es')), x.owed ? h('button', { type: 'button', onclick: function (e) { run(e.currentTarget, function () { return api('POST', '/devolver', { code: x.code }); }, 'Dinero devuelto'); } }, 'Reintentar la devolución') : h('small', null, x.state)); }, 'list') : h('p.help', null, 'Todavía no hay ninguno.'));
  }
  function press() {
    var w = writing || {}, t = field({ id: 'bt', value: w.title || '', maxLength: 120, autocapitalize: 'sentences' }), s = field({ id: 'bs', value: w.sum || '', maxLength: 200, autocapitalize: 'sentences' }), x = h('textarea', { id: 'bx', rows: 12 }); x.value = w.text || '';
    return h('section', null, h('h2', null, 'Blog'), h('p', null, 'Lo que escribas sale en ', h('a', { href: '/blog', target: '_blank' }, 'el blog'), ' al momento.'),
      h('form', form(function (b) { run(b, function () { return api('POST', '/articulo', { slug: w.slug, title: t.value, sum: s.value, text: x.value }).then(function (m) { writing = null; return m; }); }, 'Publicado'); }), h('label', { htmlFor: 'bt' }, 'Título'), t, h('label', { htmlFor: 'bs' }, 'Resumen'), s, h('label', { htmlFor: 'bx' }, 'Texto'), x, h('p.help', null, 'Deja una línea en blanco entre párrafos. «## » para un título, «- » para una lista, **negrita** y [enlace](/juegos/sumo).'), h('div.row', null, h('button.main', { type: 'submit' }, w.slug ? 'Guardar los cambios' : 'Publicar'), w.slug ? h('button', { type: 'button', onclick: function () { writing = null; draw(); } }, 'Cancelar') : null)),
      h('ul.list', null, S.posts.map(function (p) { return h('li', null, h('span', { title: p.title }, p.title), h('button', { type: 'button', onclick: function () { writing = p; draw(); document.getElementById('bt').focus(); } }, 'Editar'), h('button', { type: 'button', 'aria-label': 'Quitar ' + p.title, onclick: function (e) { var b = e.currentTarget; if (b.textContent !== '¿Seguro?') { b.textContent = '¿Seguro?'; setTimeout(function () { b.textContent = 'Quitar'; }, 3000); return; } run(b, function () { return api('DELETE', '/articulo?slug=' + p.slug); }, 'Quitado'); } }, 'Quitar')); })));
  }

  // ---------- versión ----------
  function version() {
    var n = S.news, t = { off: ['off', 'Aquí no se actualiza sola.'], ok: ['', 'Al día.'], wait: ['wait', 'Hay una versión nueva. Se pondrá cuando nadie esté jugando.'], get: ['wait', 'Poniendo la versión nueva. En un par de minutos, recarga esta página.'], error: ['bad', n.error] }[n.state];
    return h('section', null, h('h2', null, 'Actualizaciones'), h('p', null, 'La aplicación mira GitHub cada cinco minutos y se pone al día sola, sin cortar ninguna partida.'),
      h('p.state' + (t[0] ? '.' + t[0] : ''), { role: 'status' }, h('i'), h('span', null, t[1] + (n.sha ? ' Tienes puesta la ' + n.sha + '.' : ''))),
      n.state === 'off' ? null : h('button.main', { type: 'button', style: { marginTop: '14px' }, onclick: function (e) { run(e.currentTarget, function () { return api('POST', '/actualizar', {}); }); } }, 'Buscar ahora'));
  }

  // ---------- contraseña ----------
  function secret() {
    var old = field({ id: 'old', type: 'password', autocomplete: 'current-password' }), pass = field({ id: 'new', type: 'password', autocomplete: 'new-password' });
    return h('section', null, h('h2', null, 'Contraseña'), h('p', null, 'Al cambiarla se cierra la sesión en los demás aparatos.'),
      h('form', form(function (b) { run(b, function () { return api('POST', '/clave', { old: old.value, pass: pass.value }).then(function () { old.value = pass.value = ''; }); }, 'Contraseña cambiada'); }), h('label', { htmlFor: 'old' }, 'La de ahora'), old, h('label', { htmlFor: 'new' }, 'La nueva'), pass, h('p.help', null, 'Ocho caracteres como mínimo.'), h('p', { style: { marginTop: '18px' } }, h('button.main', { type: 'submit' }, 'Cambiar contraseña'))));
  }

  function draw() {
    if (!S) return; clearTimeout(poll); var y = window.scrollY;
    fill(nav, h('a', { href: '/jugar' }, 'Volver al juego'), h('a', { href: '#', onclick: function (e) { e.preventDefault(); api('POST', '/salir', {}).then(function () { S = null; enter(false); }); } }, 'Salir'));
    fill(page, h('h1', null, 'Ajustes'), S.shop ? business() : null, voice(), rooms(), music(), S.posts ? press() : null, version(), secret()); window.scrollTo(0, y); watch();
  }
  /** Mientras la voz se prepara, solo se repinta su línea: nadie pierde lo que está escribiendo. */
  function watch() {
    if (S.status.state !== 'start' && S.status.state !== 'download') return;
    poll = setTimeout(function () { api('GET', '').then(function (m) { S.status = m.status; var e = document.getElementById('state'); if (m.status.state === 'ready' || m.status.state === 'error') { var a = document.activeElement; if (a && a.tagName === 'INPUT' && a.type !== 'radio') { e.parentNode.replaceChild(state(), e); return; } return draw(); } e.parentNode.replaceChild(state(), e); watch(); }).catch(function () { if (S) watch(); }); }, 1500);
  }
  api('GET', '').then(function (m) { S = m; draw(); }).catch(function (e) { if (e.status !== 401) fill(page, h('section.enter', null, h('h2', null, 'Ajustes'), h('p', null, e.message))); });
})();

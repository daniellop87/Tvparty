(function () {
  'use strict';
  // La dirección, tal como hay que teclearla en la tele o en la app.
  var host = (location.protocol === 'https:' ? '' : location.port ? '' : 'http://') + location.host;
  Array.prototype.forEach.call(document.querySelectorAll('.host'), function (e) { e.textContent = host; });
  // En una tele con Android se llega con las flechas: que la primera pulsación ya sirva.
  if (!('ontouchstart' in window)) document.querySelector('.go .main').focus({ preventScroll: true });
})();

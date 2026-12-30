'use strict';

/* Açılış hatası: oyun başlayamazsa ekranı kaplayan yazı. İlk hata gösterilir, sonrakiler yalnız konsola düşer.
   Açılış bitince (kayit.js'in son satırı) kapanır; oyun sırasındaki hatalar yalnız konsoldadır. */
var acildi = false;
function showFatalError(err) {
  acildi = true;
  var banner = document.getElementById('error-banner');
  var msg = document.getElementById('error-msg');
  if (msg) msg.textContent = 'Hata: ' + (err && err.message ? err.message : String(err));
  if (banner) banner.style.display = 'flex';
}
window.addEventListener('error', function (e) { if (!acildi && (e.error || e.message)) showFatalError(e.error || e.message); });
if (typeof THREE === 'undefined') {
  throw new Error('Three.js kütüphanesi yüklenemedi. İnternet bağlantınızı kontrol edin.');
}

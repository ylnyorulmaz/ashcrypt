'use strict';

/* =========================================================
   GÜNLÜK VE HATALAR
   =========================================================
   LOG.debug / info / warn / error(alan, mesaj, ek). ek: hata nesnesi ya da kısa bir değer.
   Günlük yalnız cihazda durur: bellekte son 200 satır, tarayıcıda son 40 satır (önceki açılışı da görmek için).
   Kendiliğinden hiçbir yere gitmez. Oyuncu, geri bildirim ekranında son hataları görür ve isterse gönderir.
   Uyarı ve hatalar konsola da düşer; adrese ?log eklenirse hepsi düşer. Aynı satır tekrarlanırsa yalnız sayısı artar. */
var LOG = (function () {
  var KEEP = 200, STORE = 40, KEY = 'ashcrypt_gunluk', NAME = { debug: 'ayrıntı', info: 'bilgi', warn: 'UYARI', error: 'HATA' };
  var list = [], old = [], timer = 0, loud = /[?&]log\b/.test(location.search);
  try { old = (JSON.parse(localStorage.getItem(KEY)) || []).filter(function (e) { return e && NAME[e.l] && typeof e.m === 'string' && Date.now() - e.t < 864e5; }); } catch (err) { old = []; }

  // Adresin yalnız dosya adı kalır: dosyadan açılan oyunda tam yol, bilgisayardaki kullanıcı adını taşır
  function clean(s) { return String(s).replace(/(?:https?|file|blob):\/\/[^\s)]*\/([^\/\s):?]*)(?:\?[^\s:)]*)?/g, '$1').slice(0, 260); }
  function detail(x) {
    if (x === undefined || x === null) return '';
    if (typeof x !== 'object') return clean(x);
    var at = String(x.stack || '').split('\n').filter(function (l) { return /:\d+:\d+/.test(l); }).slice(0, 3).map(function (l) { return clean(l.trim().replace(/^at /, '')); });
    return clean((x.name || 'Hata') + ': ' + (x.message || '')) + (at.length ? ' < ' + at.join(' < ') : '');
  }
  function flush() {
    clearTimeout(timer); timer = 0;
    try { localStorage.setItem(KEY, JSON.stringify(old.concat(list).slice(-STORE))); } catch (err) { /* depo kapalı ya da dolu: günlük bellekte sürer */ }
  }
  function add(l, k, m, x) {
    var d = detail(x), e;
    if (x && typeof x === 'object') try { x.logged = true; } catch (err) { /* değiştirilemeyen nesne */ }
    for (var i = list.length - 1; i >= 0 && i > list.length - 9; i--) if (list[i].k === k && list[i].m === m && list[i].d === d) { e = list[i]; break; }
    if (e) { e.n++; e.t = Date.now(); if (e.n > 9 && !/^10+$/.test(e.n)) return; } // her karede yinelenen hata konsolu ve depoyu doldurmasın
    else { list.push(e = { t: Date.now(), l: l, k: k, m: m, d: d, n: 1 }); if (list.length > KEEP) list.shift(); }
    if (loud || l === 'warn' || l === 'error') console[l]('[' + k + '] ' + m + (e.n > 1 ? ' (x' + e.n + ')' : ''), x === undefined ? '' : x);
    if (l === 'error' && e.n === 1) flush(); else if (!timer) timer = setTimeout(flush, 2000);
  }
  function line(e) { return new Date(e.t).toLocaleTimeString('tr-TR') + ' ' + NAME[e.l] + ' ' + e.k + ': ' + e.m + (e.d ? ' (' + e.d + ')' : '') + (e.n > 1 ? ' x' + e.n : ''); }
  // Son uyarı ya da hata ve ona gelene kadar olanlar, en çok max harf; hiç hata yoksa boş
  function tail(max) {
    var all = old.concat(list), i = all.length - 1; while (i >= 0 && all[i].l !== 'warn' && all[i].l !== 'error') i--;
    if (i < 0) return '';
    var L = all.slice(Math.max(0, i - 6), i + 1).map(line); while (L.length > 1 && L.join('\n').length > max) L.shift();
    return L.join('\n').slice(0, max);
  }
  var api = { list: list, tail: tail, flush: flush, text: function () { return old.concat(list).map(line).join('\n'); } };
  Object.keys(NAME).forEach(function (l) { api[l] = function (k, m, x) { try { add(l, k, m, x); } catch (err) { /* günlük oyunu bozmasın */ } }; });
  window.addEventListener('pagehide', flush);
  return api;
})();

// Karedeki bir parçayı çalıştırır. Hata günlüğe düşer, öbür parçalar sürer. Parçanın üst üste kaç kare bozulduğunu döndürür
var faults = {};
function guard(part, fn, a, b) {
  try { fn(a, b); faults[part] = 0; } catch (err) { faults[part] = (faults[part] || 0) + 1; LOG.error(part, 'Karede hata', err); }
  return faults[part];
}

/* Açılış hatası: oyun başlayamazsa ekranı kaplayan yazı. İlk hata gösterilir, sonrakiler yalnız günlüğe düşer.
   Açılış bitince (kayit.js'in son satırı) kapanır; sonrasını guard ve broke (akis.js) karşılar. */
var acildi = false;
function showFatalError(err) {
  acildi = true;
  var banner = document.getElementById('error-banner');
  var msg = document.getElementById('error-msg'), t = err && err.message ? err.message : String(err);
  if (/webgl/i.test(t)) t = 'Tarayıcın ya da cihazın 3D çizimi açamadı. Başka bir tarayıcı dene.';
  if (msg) msg.textContent = t;
  if (banner) banner.style.display = 'flex';
}
window.addEventListener('error', function (e) {
  var el = e.target;
  if (el && el.tagName === 'SCRIPT' && el.defer && !e.message) { // oyunun kendi dosyası gelmedi
    LOG.error('açılış', 'Dosya yüklenemedi', el.src);
    if (!acildi) showFatalError('Oyunun bir parçası yüklenemedi. Bağlantını kontrol edip sayfayı yenile.');
    return;
  }
  if (!e.error && !e.message) return;
  if (/^[a-z-]*extension:/.test(e.filename || '')) return; // tarayıcı eklentisinin hatası
  if (!(e.error && e.error.logged)) LOG.error(acildi ? 'oyun' : 'açılış', 'Yakalanmayan hata', e.error || e.message);
  if (!acildi) showFatalError(e.error || e.message);
}, true);
window.addEventListener('unhandledrejection', function (e) { LOG.error('oyun', 'Yakalanmayan söz', e.reason); });
LOG.info('açılış', 'Sayfa açıldı', window.innerWidth + 'x' + window.innerHeight);
if (typeof THREE === 'undefined') {
  throw new Error('Three.js kütüphanesi yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.');
}

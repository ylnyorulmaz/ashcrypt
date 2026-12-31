'use strict';

// Depo kapalıysa (engelli çerez, gizli sekme) ya da doluysa oyun yine açılır; setItem yazabildiyse true döner
var depo = (function () {
  var real = null, mem = {}, told = false;
  try { real = window.localStorage; real.getItem('ashcrypt_best'); } catch (err) { real = null; LOG.warn('depo', 'localStorage kapalı', err); }
  return {
    getItem: function (k) { if (k in mem) return mem[k]; try { return real ? real.getItem(k) : null; } catch (err) { return null; } },
    setItem: function (k, v) { try { real.setItem(k, v); delete mem[k]; return true; } catch (err) { mem[k] = String(v); if (real && !told) { told = true; LOG.warn('depo', 'Yazılamadı: ' + k, err); } return false; } }
  };
})();

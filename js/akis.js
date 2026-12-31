'use strict';

/* =========================================================
   13. GAME FLOW (START, MUTATORS, PAUSE, END)
   ========================================================= */
// Yeni açılan ekran, açan dokunuşun kendi tıklamasını yutar: kart ya da buton yanlışlıkla seçilmez
function showScreen(id) { var el = document.getElementById(id); el.classList.remove('hidden'); el.openedAt = performance.now(); }
document.querySelectorAll('.overlay-screen').forEach(function (el) {
  el.addEventListener('click', function (e) { if (performance.now() - (el.openedAt || -1e9) < 400) { e.stopPropagation(); e.preventDefault(); } }, true);
});

function setPause(paused) {
  if (paused && state.phase === 'playing') {
    state.phase = 'paused';
    endJoystick();
    camDragStop();
    camYaw = 0;
    camLookHeld = false;
    document.getElementById('pause-hero').textContent = heroText(state.hero);
    document.getElementById('pause-skill').textContent = skillText(state.hero) || 'Neyi çok kullanırsan onda ustalaşırsın.';
    showScreen('pause-screen');
    AudioSys.play('select');
  } else if (!paused && state.phase === 'paused') {
    state.phase = 'playing';
    document.getElementById('pause-screen').classList.add('hidden');
    lastTime = performance.now();
  }
}

// save: kayıttan devam ediliyorsa kaydın kendisi (kayit.js)
// hero: aynı karakterle yeni koşu
function startRun(mode, save, hero) {
  AudioSys.start();
  LOG.info('koşu', (save ? 'Kayıttan: ' : 'Başladı: ') + (mode || 'quick') + (save ? ', kat ' + save.run.floor : ''));
  faults = {};
  state.mode = mode || 'quick';
  state.maxFloors = mode === 'endless' ? 999 : 4;
  state.floor = 1;
  state.mutator = null;
  state.score = 0;
  state.sessionTime = 0;
  state.sessionLimit = BALANCE.bell[state.mode] ? BALANCE.bell[state.mode].limit : 0;
  state.timeAsked = false;
  state.slain = 0;
  state.bossesSlain = 0;
  state.gold = 0;
  state.combo = 0;
  state.comboTimer = 0;
  state.killedBy = '';
  state.outcome = 'Sürüyor';
  focusEnemy = null;
  state.phase = 'playing';
  AudioSys.play('descend');

  endTitle();
  resetPlayCam();
  resetPlayer();
  player.rotY = 0.35; // yüzü kameraya
  if (save) {
    placeSave(save);
    if (save.run.sessionLimit == null) { state.sessionLimit = 0; state.timeAsked = true; } // eski koşu sayaçsız sürer
  } else { state.hero = hero || newHero(); makeFloor(); }
  pickHero(state.hero.id); // menü en son oynananı göstersin
  resetHeroLook();

  document.getElementById('start-screen').classList.add('hidden');
  document.getElementById('mutator-screen').classList.add('hidden');
  document.getElementById('pause-screen').classList.add('hidden');
  document.getElementById('end-screen').classList.add('hidden');
  document.getElementById('save-screen').classList.add('hidden');
  document.getElementById('fault-screen').classList.add('hidden');
  document.getElementById('bell-screen').classList.add('hidden');
  document.getElementById('hud').style.display = 'block';
  paintHeld();
}

// Üretim nadir bir yerleşimde hata verirse başka bir yerleşimle yeniden dener
function makeFloor() {
  for (var i = 1; ; i++) {
    try { buildFloor(); LOG.info('kat', 'Kat ' + state.floor + ' kuruldu', state.rooms.length + ' oda, ' + state.enemies.length + ' düşman' + (state.mutator ? ', ' + state.mutator : '')); return; }
    catch (err) { LOG.error('kat', 'Kat ' + state.floor + ' kurulamadı, deneme ' + i, err); if (i === 3) { broke('kat'); throw err; } }
  }
}

/* ---------- Koşu sürdürülemezse ----------
   Oyun durur, kaydı bozmaz, oyuncuya sakin bir ekran ve çıkış yolu verir. */
function showFault(title, sub, canResume) {
  endJoystick();
  document.querySelectorAll('.overlay-screen').forEach(function (el) { el.classList.add('hidden'); });
  document.getElementById('fault-title').textContent = title; document.getElementById('fault-sub').textContent = sub;
  document.getElementById('fault-resume').style.display = canResume ? '' : 'none';
  showScreen('fault-screen');
}
function broke(part) {
  if (state.phase === 'broken') return;
  state.phase = 'broken'; state.outcome = 'Hata: ' + part; // bu evrede ne oyun ilerler ne kayıt yazılır
  LOG.error('oyun', 'Koşu durduruldu: ' + part); LOG.flush();
  var ok = !!(state.hero && usable(autoSlot(state.hero.id)));
  showFault('Fener söndü', ok ? 'Oyun bir hatada takıldı. Koşun birkaç saniye önceki yerinden kayıtlı.' : 'Oyun bir hatada takıldı. Bunu bize yazarsan düzeltiriz.', ok);
}
document.getElementById('fault-resume').addEventListener('click', function () { resumeRun(autoSlot(state.hero.id)); });
document.getElementById('fault-reload').addEventListener('click', function () { location.reload(); });
document.getElementById('fault-menu').addEventListener('click', goMenu);

function openMutatorScreen(ids) {
  state.phase = 'mutator';
  AudioSys.play('omen');
  var wrap = document.getElementById('mutator-choices');
  wrap.innerHTML = '';
  var copy = BALANCE.mutators.slice().sort(function () { return Math.random() - 0.5; });
  // Kayıttan açılınca aynı iki lanet gelir, kapatıp açmak seçenekleri değiştirmez
  if (ids) copy.sort(function (a, b) { function at(m) { var i = ids.indexOf(m.id); return i < 0 ? 9 : i; } return at(a) - at(b); });
  state.curses = [copy[0].id, copy[1].id];
  for (var i = 0; i < 2; i++) {
    (function (m) {
      var card = document.createElement('div');
      card.className = 'choice-card';
      card.innerHTML = '<div class="c-icon">' + icon(m.icon) + '</div><div class="c-name">' + m.name + '</div><div class="c-desc">' + curseDesc(m.id, state.floor + 1) + '</div>';
      card.onclick = function () {
        state.mutator = m.id;
        state.floor++;
        state.phase = 'playing';
        AudioSys.play('descend');
        document.getElementById('mutator-screen').classList.add('hidden');
        LOG.info('koşu', 'Lanet: ' + m.id);
        makeFloor();
        recalcPlayerStats(false);
        lastTime = performance.now();
      };
      wrap.appendChild(card);
    })(copy[i]);
  }
  endJoystick();
  showScreen('mutator-screen');
}

function runTally() {
  var sec = Math.floor(state.sessionTime || 0), mm = Math.floor(sec / 60), ss = sec % 60;
  return '<div><b>' + mm + ':' + (ss < 10 ? '0' : '') + ss + '</b>Süre</div>' +
    '<div><b>' + (state.slain || 0) + '</b>Kesilen</div>' +
    '<div><b>' + (state.bossesSlain || 0) + '</b>Bekçi</div>' +
    '<div><b>' + state.floor + '</b>Kat</div>' +
    '<div><b>' + state.score + '</b>Skor</div>';
}
function bellOpen() { return !document.getElementById('bell-screen').classList.contains('hidden'); }
function openBell() {
  if (state.timeAsked || state.phase !== 'playing') return;
  state.timeAsked = true;
  state.phase = 'paused';
  endJoystick();
  camDragStop();
  document.getElementById('bell-title').textContent = state.sessionLimit <= 180 ? 'Üç dakika doldu' : 'Yedi dakika doldu';
  document.getElementById('bell-sub').textContent = 'Devam edersen aynı yerden sürer.';
  document.getElementById('bell-stats').innerHTML = runTally();
  showScreen('bell-screen');
  AudioSys.play('select');
}
function closeBell() {
  document.getElementById('bell-screen').classList.add('hidden');
  if (state.phase === 'paused') { state.phase = 'playing'; lastTime = performance.now(); }
}
document.getElementById('bell-go').addEventListener('click', closeBell);
document.getElementById('bell-menu').addEventListener('click', function () {
  document.getElementById('bell-screen').classList.add('hidden');
  if (typeof saveOnLeave === 'function') saveOnLeave();
  goMenu();
});

function endGame(victory) {
  state.phase = 'gameover';
  resetPlayCam();
  state.outcome = victory ? 'Sağ çıktı' : 'Düştü' + (state.killedBy ? ', öldüren: ' + state.killedBy : '');
  LOG.info('koşu', state.outcome, 'kat ' + state.floor + ', skor ' + state.score);
  if (!victory) { heroFall(); AudioSys.play('heroDeath'); }
  setTimeout(function () { if (state.phase === 'gameover') AudioSys.play(victory ? 'win' : 'lose'); }, victory ? 900 : 1300);
  endJoystick();
  state.moveTarget = null;
  if (state.moveMarker) state.moveMarker.visible = false;
  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    depo.setItem('ashcrypt_best', String(state.bestScore));
  }
  document.getElementById('best-score-ui').textContent = 'En Yüksek Skor: ' + state.bestScore;
  document.getElementById('end-title').textContent = victory ? 'Sağ çıktın' : 'Düştün';
  document.getElementById('end-title').className = 'game-title' + (victory ? '' : ' lost');
  document.getElementById('end-sub').textContent = victory
    ? 'Gardiyan yerde yatıyor. Taşıdıkları hâlâ kıpırdıyor.'
    : 'Boş mezarlardan biri artık senin.';
  document.getElementById('end-stats').innerHTML = runTally() +
    '<div class="g"><b>' + state.gold + '</b>Toplanan Altın</div>';
  document.getElementById('end-by').innerHTML = !victory && state.killedBy ? 'Seni öldüren: <b>' + state.killedBy + '</b>' : '';
  document.getElementById('end-hero').textContent = heroText(state.hero);
  document.getElementById('end-skill').textContent = skillText(state.hero);
  showScreen('end-screen');
}

// UI Event Wiring
var gfxBtns = document.querySelectorAll('.gfx-btn:not(.fb-btn)');
function paintGfx() { for (var i = 0; i < gfxBtns.length; i++) gfxBtns[i].textContent = 'Görüntü: ' + GFX_LABEL[GFX.mode]; }
for (var gb = 0; gb < gfxBtns.length; gb++) gfxBtns[gb].addEventListener('click', function () {
  var order = ['auto', 'high', 'medium', 'low'], next = order[(order.indexOf(GFX.mode) + 1) % 4];
  depo.setItem('ashcrypt_gfx', next); applyGfx(next); paintGfx(); AudioSys.play('select');
});
paintGfx();
var LUM = [1, 0.84, 0.70], LUM_LABEL = ['Normal', 'Açık', 'Çok açık'], lumI = +(depo.getItem('ashcrypt_isik') || 0) % 3, lumBtns = [];
function paintLum() { POST.comp.uniforms.gam.value = LUM[lumI]; U.uLift.value = lumI * 0.35; lumBtns.forEach(function (b) { b.textContent = 'Parlaklık: ' + LUM_LABEL[lumI]; }); }
for (gb = 0; gb < gfxBtns.length; gb++) { var lb = document.createElement('button'); lb.type = 'button'; lb.className = 'gfx-btn'; gfxBtns[gb].after(lb); lumBtns.push(lb); lb.addEventListener('click', function () { lumI = (lumI + 1) % 3; depo.setItem('ashcrypt_isik', lumI); paintLum(); AudioSys.play('select'); }); }
paintLum();
var modeCards = document.querySelectorAll('#mode-menu .choice-card');
for (var mc = 0; mc < modeCards.length; mc++) {
  modeCards[mc].addEventListener('click', function () { startRun(this.dataset.mode, null, currentHero()); });
}
var wTabs = document.querySelectorAll('.w-tab');
// Oyun içi butonlar parmak değer değmez çalışır. 'click' burada işe yaramaz: başka parmak ekrandayken (çubuk) tarayıcı onu hiç üretmez.
function press(el, fn) {
  el.addEventListener('pointerdown', function (e) { if (e.button > 0) return; fn.call(el); });
  el.addEventListener('touchend', function (e) { if (e.cancelable) e.preventDefault(); }); // kart kapanınca dokunuşun taklit tıklaması alttaki zemine düşüp oraya yürütmesin
  el.addEventListener('mousedown', function (e) { e.preventDefault(); }); // odak butonda kalırsa Boşluk ona da basar
  el.addEventListener('click', function (e) { if (e.detail === 0) fn.call(el); }); // klavye ve ekran okuyucu
}
for (var wt = 0; wt < wTabs.length; wt++) press(wTabs[wt], function () { switchWeapon(parseInt(this.dataset.slot, 10)); });
press(document.getElementById('slot-special'), performSpecial);
press(document.getElementById('slot-dash'), function () { performDash(); });
press(document.getElementById('slot-potion'), usePotion);
press(document.getElementById('ic-btn-e'), interactPrimary);
press(document.getElementById('ic-btn-f'), interactSalvage);
press(document.getElementById('pause-btn'), function () { setPause(true); });
document.getElementById('resume-btn').addEventListener('click', function () { setPause(false); });
function goMenu() {
  state.phase = 'menu';
  resetPlayCam();
  if (state.outcome === 'Sürüyor') state.outcome = 'Yarıda bırakıldı';
  buildTitleScene();
  endJoystick();
  document.getElementById('pause-screen').classList.add('hidden');
  document.getElementById('hud').style.display = 'none';
  document.getElementById('end-screen').classList.add('hidden');
  document.getElementById('fault-screen').classList.add('hidden');
  document.getElementById('bell-screen').classList.add('hidden');
  showScreen('start-screen');
}
document.getElementById('quit-btn').addEventListener('click', goMenu);
document.getElementById('end-menu-btn').addEventListener('click', goMenu);
document.getElementById('restart-btn').addEventListener('click', function () { startRun(state.mode, null, state.hero); });
document.getElementById('audio-btn').addEventListener('click', function () {
  var muted = AudioSys.toggleMute();
  this.innerHTML = icon(muted ? 'mute' : 'sound');
});

/* ---------- Geri bildirim ----------
   Sunucu yok. Metni oyuncu görür, e-postasında açar ya da kopyalar; göndermek onun elindedir. */
var FEEDBACK_MAIL = 'yorulmazyln@gmail.com';
var fbScreen = document.getElementById('feedback-screen'), fbText = document.getElementById('fb-text'), fbMail = document.getElementById('fb-mail');
function fbOpen() { return !fbScreen.classList.contains('hidden'); }
function feedbackInfo() {
  var L = [], card = document.querySelector('[data-mode="' + state.mode + '"] .c-name');
  if (state.outcome) {
    L.push('Mod: ' + card.textContent + ', kat ' + state.floor + (state.mode === 'endless' ? '' : ' / ' + state.maxFloors));
    L.push('Karakter: ' + heroClass(state.hero).name);
    L.push('Silah: ' + player.weapons[player.activeSlot].name);
    BALANCE.mutators.forEach(function (m) { if (m.id === state.mutator) L.push('Lanet: ' + m.name); });
    L.push('Koşu: ' + state.outcome);
  }
  L.push('Ekran: ' + window.innerWidth + 'x' + window.innerHeight + ' (x' + Math.round(window.devicePixelRatio * 100) / 100 + '), görüntü ' + GFX_LABEL[GFX.mode] + ', parlaklık ' + LUM_LABEL[lumI]);
  L.push('Tarayıcı: ' + navigator.userAgent);
  var log = LOG.tail(600); if (log) L.push('Son hatalar:\n' + log); // oyuncu göndermeden önce hepsini ekranda görür
  return L.join('\n');
}
function feedbackBody() { return fbText.value.trim() + '\n\n' + document.getElementById('fb-info').textContent; }
function paintFeedback() { fbMail.href = 'mailto:' + FEEDBACK_MAIL + '?subject=' + encodeURIComponent('ASHCRYPT geri bildirim') + '&body=' + encodeURIComponent(feedbackBody().replace(/\n/g, '\r\n')); }
function openFeedback() {
  document.getElementById('fb-info').textContent = feedbackInfo();
  document.getElementById('fb-note').innerHTML = 'Oyun kendiliğinden bir şey göndermez. E-postan <b>' + FEEDBACK_MAIL + '</b> adresine hazır açılır, göndermek sana kalır. Açılmazsa metni kopyala, oyunu sana yollayan kişiye mesaj at.';
  document.getElementById('fb-copy').textContent = 'Metni kopyala';
  paintFeedback();
  showScreen('feedback-screen');
  fbScreen.scrollTop = 0;
  if (!document.body.classList.contains('touch')) fbText.focus();
  AudioSys.play('select');
}
function closeFeedback() { fbText.blur(); fbScreen.classList.add('hidden'); }
function copyFeedback() {
  var btn = this, t = feedbackBody();
  function done(ok) { btn.textContent = ok ? 'Kopyalandı' : 'Kopyalanamadı'; }
  function old() { // güvenli bağlantı yoksa (dosyadan açılınca) pano arayüzü çalışmaz
    var a = document.createElement('textarea'), ok = false; a.value = t; a.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text'; fbScreen.appendChild(a); a.select();
    try { ok = document.execCommand('copy'); } catch (err) { LOG.warn('geri bildirim', 'Kopyalanamadı', err); }
    a.remove(); done(ok);
  }
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(function () { done(true); }, old); else old();
}
document.querySelectorAll('.fb-btn').forEach(function (b) { b.addEventListener('click', openFeedback); });
fbText.addEventListener('input', function () { paintFeedback(); document.getElementById('fb-copy').textContent = 'Metni kopyala'; });
document.getElementById('fb-copy').addEventListener('click', copyFeedback);
document.getElementById('fb-close').addEventListener('click', closeFeedback);

'use strict';

/* =========================================================
   15. KAYIT: otomatik kayıt, üç kayıt yeri, kaldığın yerden devam
   =========================================================
   Kayıt düz veridir: { slot, v, savedAt, hero, run, player, floor }. Ağ, ışık ve efekt girmez, açılırken yeniden kurulur.
   Asıl depo Dexie (IndexedDB). localStorage yanında durur: sekme kapanırken bitmesi kesin olan tek yazma odur ve
   Dexie yüklenmezse yerine geçer. Bir yerin iki deposundan hangisi yeniyse o geçerlidir. */
var SAVE_V = 1; // kaydın biçimi eski kaydı açamayacak kadar değişirse artır, goodSave'de eskisini dönüştür
var SAVE_EVERY = 5; // saniye. Tarayıcı habersiz ölürse en çok bu kadarı kaybolur
var DEXIE_URL = 'https://cdn.jsdelivr.net/npm/dexie@4.4.7/dist/dexie.min.js';
var SLOTS = ['auto', 'k1', 'k2', 'k3'], SLOT_NAME = { auto: 'Otomatik', k1: 'Kayıt 1', k2: 'Kayıt 2', k3: 'Kayıt 3' };
var MODE_NAME = { quick: 'Hızlı Koşu', standard: 'Standart Koşu', endless: 'Sonsuz İniş' };
// Kayda girmeyenler. Gerisi (ileride eklenecek düz alanlar da) kendiliğinden girer ve geri gelir
var RUN_SKIP = ['phase', 'hero', 'hitStop', 'shakeMag', 'bestScore', 'grid', 'gridSize', 'explored', 'rooms', 'chunks', 'pillars', 'barrels', 'tools', 'shrines', 'traps', 'stairs', 'enemies', 'boss', 'projectiles', 'loots', 'hazards', 'curseBlasts', 'risers', 'ambush', 'plan', 'nearbyInteract', 'moveTarget'];
var PLAYER_SKIP = ['maxHp', 'dashTimer', 'whirlwindTimer', 'whirlwindTick', 'swingAnim', 'invuln'];
var ENEMY_SKIP = ['mesh', 'act', 'dead', 'bad', 'mired', 'hop', 'way', 'pathT', 'fuseMark', 'raised'];

// Karakterle birlikte yaşayan, koşudan ayrı bilgi. Seviye ya da ustalık gelirse yeri burası
function newHero() { return { id: Date.now().toString(36), born: Date.now(), sec: 0 }; }

/* ---------- Oyundan kayda ---------- */
function plain(v, skip, depth) { // yalnız sayı, yazı, dizi ve düz nesne; üç boyutlu nesneler düşer
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return v;
  if (typeof v === 'number') return isFinite(v) ? v : undefined;
  if (typeof v !== 'object' || depth <= 0) return undefined;
  if (Array.isArray(v)) return v.map(function (q) { q = plain(q, skip, depth - 1); return q === undefined ? null : q; });
  if (Object.getPrototypeOf(v) !== Object.prototype) return undefined;
  var o = {};
  Object.keys(v).forEach(function (k) { if (skip.indexOf(k) >= 0) return; var q = plain(v[k], skip, depth - 1); if (q !== undefined) o[k] = q; });
  return o;
}
function pack(a) { var s = ''; for (var i = 0; i < a.length; i++) s += a[i]; return s; } // karo başına bir rakam
function unpack(s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = +s[i]; return a; }

function snapshot(slot) {
  var none = [], run = plain(state, RUN_SKIP, 4), A = state.ambush;
  function at(list) { return list.map(function (e) { return state.enemies.indexOf(e); }).filter(function (i) { return i >= 0; }); } // düşmana bağ, sırasıyla yazılır
  run.choosing = state.phase === 'mutator';
  return {
    slot: slot, v: SAVE_V, savedAt: Math.max(Date.now(), (saves[slot] ? saves[slot].savedAt : 0) + 1), // saat geri alınsa da yeni kayıt yenidir
    hero: plain(state.hero, none, 6), run: run, player: plain(player, PLAYER_SKIP, 6),
    floor: {
      size: state.gridSize, grid: pack(state.grid), explored: pack(state.explored), rooms: plain(state.rooms, none, 3),
      pillars: plain(state.pillars, none, 3), barrels: plain(state.barrels, none, 3), tools: plain(state.tools, none, 2), shrines: plain(state.shrines, none, 3), traps: plain(state.traps, none, 2),
      stairs: plain(state.stairs, none, 2), loots: plain(state.loots, none, 6), boss: state.enemies.indexOf(state.boss), blasts: plain(state.curseBlasts, none, 3),
      ambush: A && { room: state.rooms.indexOf(A.room), list: A.list && at(A.list) }, risers: plain(state.risers, ['list'], 2),
      enemies: state.enemies.map(function (e) {
        var q = plain(e, ENEMY_SKIP, 4);
        if (e.raised) q.raised = at(e.raised);
        if (e.act && e.act.land) { q.x = e.act.land.x; q.z = e.act.land.z; } // havadaki gardiyan ineceği yere
        return q;
      })
    }
  };
}

/* ---------- Kayıttan oyuna (startRun içinden çağrılır) ---------- */
function fill(o, src, skip) { Object.keys(src).forEach(function (k) { if (skip.indexOf(k) < 0) o[k] = src[k]; }); }
function goodItem(it) { return it && BALANCE.rarities[it.rarity] && Array.isArray(it.affixes) && (it.slot === 'ring' || it.slot === 'weapon' && BALANCE.weapons[it.weaponSlot]); }

function placeSave(s) {
  var f = s.floor;
  function put(mesh, q) { mesh.position.set(q.x, 0, q.z); worldGroup.add(mesh); q.mesh = mesh; return q; }
  s = JSON.parse(JSON.stringify(s)); f = s.floor; // oyun kaydın kendisini değiştirmesin
  fill(state, s.run, RUN_SKIP); fill(player, s.player, PLAYER_SKIP);
  state.hero = s.hero; state.hitStop = state.shakeMag = 0;
  player.weapons = BALANCE.weapons.map(function (w, i) { var it = (s.player.weapons || [])[i]; return goodItem(it) && it.weaponSlot === i ? it : createInitialWeapon(i); });
  player.ring = goodItem(s.player.ring) ? s.player.ring : null;
  if (!player.weapons[player.activeSlot]) player.activeSlot = 0;
  if (player.held && !(player.held.id === 'barrel' || player.held.id === 'candle' && player.held.hits > 0)) player.held = null;

  buildFloor({ size: f.size, grid: unpack(f.grid), rooms: f.rooms });
  state.explored = unpack(f.explored);
  (f.pillars || []).forEach(function (q, i) { state.pillars.push(put(buildPillar(i % 4 === 3), q)); });
  (f.barrels || []).forEach(function (q) { var m = buildBarrelMesh(q.x, q.z, q.kind); q.kind = m.userData.kind; state.barrels.push(put(m, q)); });
  (f.tools || []).forEach(function (q) { if (q.id === 'candle') state.tools.push(put(buildCandleMesh(), q)); });
  (f.shrines || []).forEach(function (q) {
    if (!SHRINE_COL[q.type]) return;
    state.shrines.push(put(buildShrineMesh(q.type), q));
    if (q.used) q.mesh.getObjectByName('shrineGem').visible = false;
  });
  (f.traps || []).forEach(function (q) { if (BALANCE.traps[q.kind] && q.r > 0) putTrap(q); });
  (f.loots || []).forEach(function (q) { if (goodItem(q.item)) state.loots.push(put(buildLootMesh(q.item, BALANCE.rarities[q.item.rarity].hex), q)); });
  if (!isBlocked(s.player.x, s.player.z, 0.4)) { player.x = s.player.x; player.z = s.player.z; } // yoksa ilk odada kalır

  showBanner('Fenerin hâlâ yanıyor. Kat ' + state.floor + '.');
  var made = []; // kayıttaki sırasıyla
  (f.enemies || []).forEach(function (q, i) {
    if (!q.isBoss && !BALANCE.enemies[q.type]) return; // bu sürümün tanımadığı düşman
    if (q.isBoss) spawnBoss(q.x, q.z); else spawnEnemy(q.type, q.x, q.z, { hp: 1, dmg: 1, size: q.size || 1, windMult: q.windMult || 1, glow: q.elite }); // can ve hasar aşağıda kayıttan gelir
    var e = state.enemies[state.enemies.length - 1];
    fill(e, q, ENEMY_SKIP); made[i] = e;
    if (i === f.boss) state.boss = e;
    e.cd = Math.max(e.cd || 0, 0.9); // yarım kalan saldırı baştan başlar
    if (e.isBoss && e.phase === 2) enrageBoss(e);
    if (e.fuseTimer > 0) lightFuse(e, Math.max(0.9, e.fuseTimer)); else if (e.hp <= 0) killEnemy(e);
  });
  function back(list) { return list.map(function (i) { return made[i]; }).filter(Boolean); }
  (f.enemies || []).forEach(function (q, i) { if (made[i] && q.raised) made[i].raised = back(q.raised); });
  if (f.ambush && state.rooms[f.ambush.room]) {
    state.ambush = { room: state.rooms[f.ambush.room], list: f.ambush.list && back(f.ambush.list) };
    (f.risers || []).forEach(function (q) { riseLater(q.type, q.x, q.z, Math.max(0.9, q.t), state.ambush.list); }); // kıpırdayan yer halkasıyla baştan dolar
  }
  (f.blasts || []).forEach(function (q) { lightCurse(q.x, q.z); }); // tutuşmuş kül halkasıyla birlikte baştan dolar
  if (f.stairs) spawnStairs(f.stairs.x, f.stairs.z);
  else if (!state.boss) { var last = f.rooms[f.rooms.length - 1]; if (state.plan.keeper === 'crypt_warden') spawnBoss(last.cx * TILE_SIZE, last.cz * TILE_SIZE); else spawnKeeper(state.plan.keeper, last.cx * TILE_SIZE, last.cz * TILE_SIZE); } // kat çıkışsız kalmasın
  player.invuln = 1.5; // ekrana alışana kadar

  document.getElementById('boss-bar-wrap').style.display = 'none';
  if (state.boss) document.getElementById('boss-title').textContent = state.boss.name;
  recalcPlayerStats(false);
  updateGoal();
}

/* ---------- Depo ---------- */
var saves = {}, saveDb = null, saveQueue = {}, saveBusy = false, saveFailed = false, savesOpen = false, savesWaiting = [];

function goodSave(s) {
  try {
    var f = s.floor, n = f.size * f.size;
    return s.v <= SAVE_V && !!s.hero && !!MODE_NAME[s.run.mode] && s.run.floor > 0 && s.player.hp > 0 && isFinite(s.player.x) && isFinite(s.player.z) &&
      n > 0 && f.grid.length === n && f.explored.length === n && f.rooms.length > 0;
  } catch (err) { return false; }
}
// Depodan okunanı belleğe alır: okunabilen okunamayanı, yeni olan eskiyi geçer
function takeSave(s) {
  if (!s || SLOTS.indexOf(s.slot) < 0 || !isFinite(s.savedAt)) return;
  var old = saves[s.slot];
  if (!s.empty && !goodSave(s)) { s = { slot: s.slot, savedAt: s.savedAt, bad: true }; LOG.warn('kayıt', 'Okunamayan kayıt: ' + s.slot); }
  if (!old || (old.bad && !s.bad) || (!!old.bad === !!s.bad && s.savedAt > old.savedAt)) saves[s.slot] = s;
}
function usable(slot) { var s = saves[slot]; return s && !s.empty && !s.bad ? s : null; }

// sync: hemen localStorage'a da yaz. done(oldu mu)
function writeSave(s, sync, done) {
  if (!s.empty && !goodSave(s)) { LOG.error('kayıt', 'Bozuk koşu kaydedilmedi, eski kayıt duruyor: ' + s.slot); if (done) done(false); return; }
  saves[s.slot] = s;
  var kept = (sync || !saveDb || saveBusy) && depo.setItem('ashcrypt_kayit_' + s.slot, JSON.stringify(s));
  if (kept && done) done(true);
  saveQueue[s.slot] = { s: s, kept: kept, done: kept ? null : done };
  flushSaves();
}
function saveDone(q, ok) {
  if (!ok && !saveFailed) { LOG.error('kayıt', 'Hiçbir depoya yazılamadı'); if (state.phase === 'playing') showBanner('Koşun kaydedilemiyor. Sekmeyi kapatma.'); }
  saveFailed = !ok; if (q.done) q.done(ok);
}
function flushSaves() {
  if (saveBusy) return;
  var slot = Object.keys(saveQueue)[0]; if (!slot) return;
  var q = saveQueue[slot];
  if (!saveDb) { if (savesOpen || q.kept) { delete saveQueue[slot]; saveDone(q, q.kept); flushSaves(); } return; }
  delete saveQueue[slot]; saveBusy = true;
  saveDb.saves.put(q.s).then(function () { return true; }, function (err) {
    LOG.warn('kayıt', 'Dexie\'ye yazılamadı, localStorage deneniyor', err);
    return q.kept || depo.setItem('ashcrypt_kayit_' + slot, JSON.stringify(q.s));
  }).then(function (ok) { saveBusy = false; saveDone(q, ok); flushSaves(); });
}

// Dexie sayfa açıldıktan sonra yüklenir: gelmezse ya da takılırsa oyun beklemez
function openSaves() {
  SLOTS.forEach(function (slot) { try { takeSave(JSON.parse(depo.getItem('ashcrypt_kayit_' + slot))); } catch (err) { LOG.warn('kayıt', 'localStorage kaydı okunamadı: ' + slot, err); } });
  function ready() { if (!savesOpen) { savesOpen = true; savesWaiting.splice(0).forEach(function (fn) { fn(); }); } flushSaves(); paintMenu(); }
  function failed(err) { LOG.warn('kayıt', 'Dexie açılamadı, kayıtlar localStorage\'da', err && err.type === 'error' ? 'dosya gelmedi' : err); ready(); }
  var js = document.createElement('script');
  js.src = DEXIE_URL; js.onerror = failed;
  js.onload = function () {
    try {
      var db = new window.Dexie('ashcrypt');
      db.version(1).stores({ saves: '&slot' });
      db.saves.toArray().then(function (rows) { rows.forEach(takeSave); saveDb = db; LOG.info('kayıt', 'Dexie açık', SLOTS.filter(usable).join(', ') || 'kayıt yok'); ready(); }).catch(failed);
    } catch (err) { failed(err); }
  };
  document.head.appendChild(js);
  setTimeout(function () { if (!savesOpen) { LOG.warn('kayıt', 'Dexie 6 saniyede açılmadı'); ready(); } }, 6000);
}

/* ---------- Otomatik kayıt ---------- */
var saveT = SAVE_EVERY, saveKey = '', saveStamp = '';
function runLive() { return state.phase === 'playing' || state.phase === 'paused' || state.phase === 'mutator'; }
function autoSave(sync) {
  saveT = SAVE_EVERY;
  var stamp = state.hero.id + state.phase + state.time; // değişmediyse yazma: unutulmuş bir sekme yenisini ezmesin
  if (stamp === saveStamp) return;
  if (sync) saveStamp = stamp;
  writeSave(snapshot('auto'), sync);
}
// Her karede: evre ya da kat değişince, merdiven açılınca ve SAVE_EVERY saniyede bir
function saveTick(dt) {
  var live = runLive(), was = saveKey, key = state.phase + (live ? state.floor + (state.stairs ? 'm' : '') + state.hero.id : '');
  if (state.phase === 'playing') { state.hero.sec += dt; saveT -= dt; }
  if (key === was && !(state.phase === 'playing' && saveT <= 0)) return;
  saveKey = key;
  if (live) { choosingNew = false; autoSave(key !== was); }
  else {
    if (state.phase === 'gameover') writeSave({ slot: 'auto', v: SAVE_V, savedAt: Math.max(Date.now(), (saves.auto ? saves.auto.savedAt : 0) + 1), empty: true, hero: plain(state.hero, [], 6) }, true); // koşu bitti, dönülecek yer yok; karakter ustalığıyla kalır
    paintMenu();
  }
}
function saveOnLeave() { if (runLive()) autoSave(true); }
document.addEventListener('visibilitychange', function () { if (document.hidden) saveOnLeave(); });
window.addEventListener('pagehide', saveOnLeave);

function resumeRun(slot) {
  var s = usable(slot); if (!s) return;
  try {
    startRun(s.run.mode, s);
    updatePlaying(0.001); // kamera, görünürlük ve harita yerine otursun
    if (s.run.choosing && state.stairs) openMutatorScreen(s.run.curses);
    lastTime = performance.now();
  } catch (err) {
    LOG.error('kayıt', 'Kayıt açılamadı: ' + slot, err);
    saves[slot] = { slot: slot, savedAt: s.savedAt, bad: true };
    goMenu(); showSaves('start-screen', 'Bu kayıt okunamadı.');
  }
}

/* ---------- Menü ve kayıt ekranı ---------- */
var choosingNew = false, savesFrom = 'start-screen';
function saveEl(id) { return document.getElementById(id); }
function ago(t) {
  var m = Math.floor((Date.now() - t) / 60000);
  return m < 1 ? 'az önce' : m < 60 ? m + ' dk önce' : m < 1440 ? Math.floor(m / 60) + ' saat önce' : new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}
function floorText(s) { return MODE_NAME[s.run.mode] + ' · Kat ' + s.run.floor + (s.run.mode === 'endless' ? '' : ' / ' + s.run.maxFloors); }

// Koşusu biten karakter: ustalığı varsa yeni koşuya onunla çıkılır. Süren koşu varken yeni oyun yeni karakterdir
function lastHero() { var s = saves.auto; return s && s.empty && skillText(s.hero) ? s.hero : null; }
function forgetHero() { writeSave({ slot: 'auto', v: SAVE_V, savedAt: Math.max(Date.now(), saves.auto.savedAt + 1), empty: true }, true); paintMenu(); }

// Hiç kayıt yoksa menü eskisi gibi doğrudan modları gösterir
function paintMenu() {
  var auto = usable('auto'), n = SLOTS.slice(1).filter(usable).length, any = auto || n || SLOTS.some(function (k) { return saves[k] && saves[k].bad; }), modes = !any || choosingNew, hero = lastHero();
  saveEl('run-menu').style.display = modes ? 'none' : '';
  saveEl('mode-menu').style.display = modes ? '' : 'none';
  saveEl('new-note').style.display = any || hero ? 'flex' : 'none';
  saveEl('menu-back').style.display = any ? '' : 'none'; saveEl('menu-fresh').style.display = hero ? '' : 'none';
  saveEl('menu-new').querySelector('.c-desc').textContent = hero ? 'Aynı karakter, yeni koşu' : 'Yeni karakter, en baştan';
  saveEl('new-note').firstChild.textContent = auto ? 'Yeni karakterle başlarsan süren koşun silinir.' : hero ? 'Karakterin: ' + skillText(hero) : 'Yeni karakter, en baştan.';
  saveEl('menu-continue').style.display = auto ? '' : 'none';
  if (auto) saveEl('menu-continue').querySelector('.c-desc').textContent = floorText(auto) + ' · ' + ago(auto.savedAt);
  saveEl('menu-saves').querySelector('.c-desc').textContent = n ? '3 yerin ' + n + ' tanesi dolu' : 'Henüz elle kayıt yok';
  saveEl('end-saves-btn').style.display = n ? '' : 'none';
}
function chooseNew(on) { choosingNew = on; paintMenu(); showScreen('start-screen'); } // showScreen ikinci dokunuşu yutar

function showSaves(from, note) {
  savesFrom = from; saveEl(from).classList.add('hidden');
  paintSaves(note); showScreen('save-screen');
}
function hideSaves() { saveEl('save-screen').classList.add('hidden'); paintMenu(); showScreen(savesFrom); }

function saveBtn(row, label, ask, fn) {
  var b = document.createElement('button'); b.type = 'button'; b.className = 'text-btn'; b.textContent = label;
  askBtn(b, label, ask, fn); row.appendChild(b);
}
function askBtn(b, label, ask, fn) { // ask: ilk dokunuş sorar, ikincisi yapar
  b.addEventListener('click', function () {
    if (ask && !b.classList.contains('hot')) { b.classList.add('hot'); b.textContent = 'Emin misin?'; setTimeout(function () { b.classList.remove('hot'); b.textContent = label; }, 4000); return; }
    b.classList.remove('hot'); b.textContent = label; AudioSys.play('select'); fn();
  });
}
function paintSaves(note) {
  var list = saveEl('save-list'), live = runLive();
  saveEl('save-note').textContent = note || (saveFailed ? 'Tarayıcı kayda izin vermiyor. Sekmeyi kapatırsan koşu kaybolur.' : 'Koşun kendiliğinden kaydedilir. Kayıtlar yalnız bu tarayıcıda durur.');
  list.innerHTML = '';
  SLOTS.forEach(function (slot) {
    var s = usable(slot), bad = saves[slot] && saves[slot].bad, row = document.createElement('div'), text = document.createElement('div'), btns = document.createElement('div');
    row.className = 'save-row' + (s || bad ? ' full' : ''); btns.className = 's-btns';
    text.innerHTML = '<b>' + SLOT_NAME[slot] + '</b><span></span>';
    text.lastChild.textContent = s ? floorText(s) + ' · Can ' + Math.ceil(s.player.hp) + ' · ' + s.run.gold + ' altın · ' + ago(s.savedAt) : bad ? 'Bu kayıt okunamıyor' : 'Boş';
    if (live && slot !== 'auto') saveBtn(btns, s || bad ? 'Üstüne yaz' : 'Kaydet', s || bad, function () {
      writeSave(snapshot(slot), true, function (ok) { if (!saveEl('save-screen').classList.contains('hidden')) paintSaves(ok ? SLOT_NAME[slot] + ' yazıldı.' : saveFailed ? '' : 'Bu kayıt yazılamadı.'); });
    });
    if (s && !(live && slot === 'auto')) saveBtn(btns, 'Yükle', live || (slot !== 'auto' && usable('auto')), function () { resumeRun(slot); });
    if ((s || bad) && slot !== 'auto') saveBtn(btns, 'Sil', true, function () {
      writeSave({ slot: slot, v: SAVE_V, savedAt: Math.max(Date.now(), saves[slot].savedAt + 1), empty: true }, true); paintSaves();
    });
    row.appendChild(text); row.appendChild(btns); list.appendChild(row);
  });
}

saveEl('menu-continue').addEventListener('click', function () {
  if (savesOpen) { resumeRun('auto'); return; }
  this.querySelector('.c-desc').textContent = 'Kayıt açılıyor';
  if (!savesWaiting.length) savesWaiting.push(function () { if (state.phase === 'menu') resumeRun('auto'); });
});
saveEl('menu-new').addEventListener('click', function () { chooseNew(true); });
saveEl('menu-back').addEventListener('click', function () { chooseNew(false); });
askBtn(saveEl('menu-fresh'), 'Yeni karakter', true, forgetHero);
saveEl('menu-saves').addEventListener('click', function () { showSaves('start-screen'); });
saveEl('saves-btn').addEventListener('click', function () { showSaves('pause-screen'); });
saveEl('end-saves-btn').addEventListener('click', function () { showSaves('end-screen'); });
saveEl('save-back').addEventListener('click', hideSaves);
window.addEventListener('keydown', function (e) { // Esc önce kayıt ekranını kapatır
  if (e.code !== 'Escape') return;
  if (!saveEl('save-screen').classList.contains('hidden')) { e.stopPropagation(); hideSaves(); }
  else if (state.phase === 'menu' && choosingNew && !document.querySelector('.overlay-screen:not(.hidden):not(#start-screen)')) chooseNew(false);
}, true);
openSaves();
paintMenu();

// Boot Menu
buildTitleScene();
document.getElementById('best-score-ui').textContent = 'En Yüksek Skor: ' + state.bestScore;
requestAnimationFrame(animate);
acildi = true;

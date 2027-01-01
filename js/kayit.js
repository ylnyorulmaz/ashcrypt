'use strict';

/* =========================================================
   15. KAYIT: karakterler, otomatik kayıt, elle kayıtlar, kaldığın yerden devam
   =========================================================
   Kayıt düz veridir: { slot, v, savedAt, hero, run, player, floor }. Ağ, ışık ve efekt girmez, açılırken yeniden kurulur.
   Yerler karaktere bağlıdır: "h:<kimlik>" karakterin kendisi, "a:<kimlik>" süren koşusu, "m:<kimlik>:<sıra>" elle kayıtları.
   Asıl depo Dexie (IndexedDB). localStorage yanında durur: sekme kapanırken bitmesi kesin olan tek yazma odur ve
   Dexie yüklenmezse yerine geçer. Bir yerin iki deposundan hangisi yeniyse o geçerlidir. */
var SAVE_V = 1; // kaydın biçimi eski kaydı açamayacak kadar değişirse artır, goodSave'de eskisini dönüştür
var SAVE_EVERY = 5; // saniye. Tarayıcı habersiz ölürse en çok bu kadarı kaybolur
var DEXIE_URL = 'https://cdn.jsdelivr.net/npm/dexie@4.4.7/dist/dexie.min.js';
var SLOT_RE = /^([ha]):(\w+)$|^(m):(\w+):(\w+)$/, OLD_SLOTS = ['auto', 'k1', 'k2', 'k3']; // OLD_SLOTS: tek karakterli sürümün yerleri
var MODE_NAME = { quick: '3 dakika', standard: '7 dakika', endless: 'Sonsuz İniş' };
// Kayda girmeyenler. Gerisi (ileride eklenecek düz alanlar da) kendiliğinden girer ve geri gelir
var RUN_SKIP = ['phase', 'hero', 'hitStop', 'shakeMag', 'bestScore', 'grid', 'gridSize', 'explored', 'rooms', 'chunks', 'pillars', 'barrels', 'tools', 'shrines', 'traps', 'stairs', 'enemies', 'boss', 'projectiles', 'loots', 'caches', 'hazards', 'curseBlasts', 'risers', 'ambush', 'plan', 'nearbyInteract', 'moveTarget'];
var PLAYER_SKIP = ['maxHp', 'dashTimer', 'whirlwindTimer', 'whirlwindTick', 'swingAnim', 'invuln', 'nock'];
var ENEMY_SKIP = ['mesh', 'act', 'dead', 'bad', 'mired', 'hop', 'way', 'pathT', 'fuseMark', 'raised'];

// Karakterle birlikte yaşayan, koşudan ayrı bilgi. Seviye ya da ustalık gelirse yeri burası
function newHero(cls, name) { return { id: Date.now().toString(36), born: Date.now(), sec: 0, cls: BALANCE.heroes[cls] ? cls : 'knight', name: cleanName(name) }; }
var NAME_MAX = 16;
function cleanName(t) { return String(t || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX); }
function heroClass(h) { return BALANCE.heroes[h && h.cls] || BALANCE.heroes.knight; } // eski kayıttaki karakter şövalyedir
function heroName(h) { return h && h.name || 'Adsız'; }
function heroText(h) { return heroName(h) + ' · ' + heroClass(h).name; }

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
    slot: slot, v: SAVE_V, savedAt: stampFor(state.hero.id),
    hero: plain(state.hero, none, 6), run: run, player: plain(player, PLAYER_SKIP, 6),
    floor: {
      size: state.gridSize, grid: pack(state.grid), explored: pack(state.explored), rooms: plain(state.rooms, none, 3),
      pillars: plain(state.pillars, none, 3), barrels: plain(state.barrels, none, 3), tools: plain(state.tools, none, 2), shrines: plain(state.shrines, none, 3), traps: plain(state.traps, none, 2),
      stairs: plain(state.stairs, none, 2), loots: plain(state.loots, none, 6), caches: plain(state.caches, ['mesh'], 3), boss: state.enemies.indexOf(state.boss), blasts: plain(state.curseBlasts, none, 3),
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
  state.hero = plain(findHero(s.hero.id) || s.hero, [], 6); state.hitStop = state.shakeMag = 0;
  player.weapons = BALANCE.weapons.map(function (w, i) { var it = (s.player.weapons || [])[i]; return goodItem(it) && it.weaponSlot === i ? it : createInitialWeapon(i); });
  player.ring = goodItem(s.player.ring) ? s.player.ring : null;
  if (!player.weapons[player.activeSlot]) player.activeSlot = 0;
  if (player.held && !(player.held.id === 'barrel' || player.held.id === 'candle' && player.held.hits > 0)) player.held = null;

  buildFloor({ size: f.size, grid: unpack(f.grid), rooms: f.rooms });
  state.explored = unpack(f.explored);
  (f.pillars || []).forEach(function (q, i) { state.pillars.push(put(buildPillar(i % 4 === 3), q)); });
  (f.barrels || []).forEach(function (q) { var m = buildBarrelMesh(q.x, q.z, q.kind); q.kind = m.userData.kind; state.barrels.push(put(m, q)); });
  (f.tools || []).forEach(function (q) { if (q.id === 'candle') state.tools.push(put(buildCandleMesh(), q)); });
  state.caches.forEach(function (q) { if (q.mesh) worldGroup.remove(q.mesh); }); state.caches = [];
  (f.caches || []).forEach(function (q) { if (!q.taken) state.caches.push(put(buildCacheMesh(q.kind), q)); });
  (f.shrines || []).forEach(function (q) {
    if (!SHRINE_COL[q.type]) return;
    state.shrines.push(put(buildShrineMesh(q.type), q));
    if (q.used) { q.mesh.getObjectByName('shrineGem').visible = false; var glow = q.mesh.getObjectByName('shrineGlow'); if (glow) glow.visible = false; }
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
  if (!s || typeof s.slot !== 'string' || !isFinite(s.savedAt)) return;
  if (OLD_SLOTS.indexOf(s.slot) >= 0) { takeOld(s); return; }
  if (!SLOT_RE.test(s.slot)) return;
  var old = saves[s.slot];
  if (!s.empty && !goodSave(s)) { s = { slot: s.slot, savedAt: s.savedAt, n: s.n, bad: true }; LOG.warn('kayıt', 'Okunamayan kayıt: ' + s.slot); }
  if (!old || (old.bad && !s.bad) || (!!old.bad === !!s.bad && s.savedAt > old.savedAt)) saves[s.slot] = s;
}
// Tek karakterli sürümün kaydı, sahibi olan karakterin altına taşınır. Eski satıra dokunulmaz, her açılışta yeniden çevrilir
var oldSeen = {};
function takeOld(s) {
  var was = oldSeen[s.slot], i = OLD_SLOTS.indexOf(s.slot);
  if (was && was.savedAt >= s.savedAt) return;
  if (was && saves[was.to] && saves[was.to].old) delete saves[was.to]; // iki depoda ayrı karakter kalmışsa yenisi geçerli
  if (!s.hero || !/^\w+$/.test(s.hero.id)) return;
  var q = {}; Object.keys(s).forEach(function (k) { q[k] = s[k]; });
  q.slot = i ? 'm:' + s.hero.id + ':' + s.slot : autoSlot(s.hero.id); q.old = true; if (i) q.n = i;
  oldSeen[s.slot] = { savedAt: s.savedAt, to: q.slot }; takeSave(q);
}
function usable(slot) { var s = saves[slot]; return s && !s.empty && !s.bad ? s : null; }

/* ---------- Karakterler ---------- */
function autoSlot(id) { return 'a:' + id; }
function slotHero(slot) { return slot.split(':')[1]; }
function rowsOf(id) { return Object.keys(saves).filter(function (k) { return slotHero(k) === id; }).map(function (k) { return saves[k]; }); }
// Saat geri alınsa da o karakterin yeni satırı öncekilerden yenidir
function stampFor(id) { return rowsOf(id).reduce(function (m, s) { return Math.max(m, s.savedAt + 1); }, Date.now()); }
// Karakterin son hali, satırlarının en yenisindekidir: ustalık ve isim eski bir kaydı yükleyince geri gitmez
function findHero(id) {
  var best = null, h = saves['h:' + id]; if (h && h.gone) return null;
  rowsOf(id).forEach(function (s) { if (s.hero && (!best || s.savedAt > best.savedAt)) best = s; });
  return best && best.hero;
}
function manualSaves(id) { return rowsOf(id).filter(function (s) { return s.slot[0] === 'm' && !s.empty; }).sort(function (a, b) { return b.savedAt - a.savedAt; }); }
function heroList() { // en son oynanan başta
  var seen = {}, L = [];
  Object.keys(saves).forEach(function (k) {
    var id = slotHero(k); if (seen[id]) return; seen[id] = true;
    var hero = findHero(id); if (hero) L.push({ hero: hero, at: rowsOf(id).reduce(function (m, s) { return Math.max(m, s.savedAt); }, 0) });
  });
  return L.sort(function (a, b) { return b.at - a.at; }).map(function (q) { return q.hero; });
}
function currentHero() { var L = heroList(), id = depo.getItem('ashcrypt_karakter'); return L.filter(function (h) { return h.id === id; })[0] || L[0] || null; }
function pickHero(id) { depo.setItem('ashcrypt_karakter', id); }
function writeHero(hero) { writeSave({ slot: 'h:' + hero.id, v: SAVE_V, savedAt: stampFor(hero.id), empty: true, hero: plain(hero, [], 6) }, true); }
function renameHero(id, name) {
  var h = plain(findHero(id), [], 6); h.name = cleanName(name); writeHero(h);
  if (state.hero && state.hero.id === id) state.hero.name = h.name;
}
// Satırlar silinmez, boşaltılır: öbür depodaki eski kopya geri gelmesin
function dropHero(id) {
  var t = stampFor(id);
  writeSave({ slot: 'h:' + id, v: SAVE_V, savedAt: t, empty: true, gone: true }, true);
  rowsOf(id).forEach(function (s) { if (s.slot[0] !== 'h') writeSave({ slot: s.slot, v: SAVE_V, savedAt: t, empty: true }, true); });
}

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
  depo.keys().forEach(function (k) { if (k.indexOf('ashcrypt_kayit_') === 0) try { takeSave(JSON.parse(depo.getItem(k))); } catch (err) { LOG.warn('kayıt', 'localStorage kaydı okunamadı: ' + k.slice(15), err); } });
  function ready() { if (!savesOpen) { savesOpen = true; savesWaiting.splice(0).forEach(function (fn) { fn(); }); } flushSaves(); paintMenu(); }
  function failed(err) { LOG.warn('kayıt', 'Dexie açılamadı, kayıtlar localStorage\'da', err && err.type === 'error' ? 'dosya gelmedi' : err); ready(); }
  var js = document.createElement('script');
  js.src = DEXIE_URL; js.onerror = failed;
  js.onload = function () {
    try {
      var db = new window.Dexie('ashcrypt');
      db.version(1).stores({ saves: '&slot' });
      db.saves.toArray().then(function (rows) { rows.forEach(takeSave); saveDb = db; LOG.info('kayıt', 'Dexie açık', heroList().length + ' karakter, ' + Object.keys(saves).filter(usable).length + ' kayıt'); ready(); }).catch(failed);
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
  writeSave(snapshot(autoSlot(state.hero.id)), sync);
}
// Her karede: evre ya da kat değişince, merdiven açılınca ve SAVE_EVERY saniyede bir
function saveTick(dt) {
  var live = runLive(), was = saveKey, key = state.phase + (live ? state.floor + (state.stairs ? 'm' : '') + state.hero.id : '');
  if (state.phase === 'playing') { state.hero.sec += dt; saveT -= dt; }
  if (key === was && !(state.phase === 'playing' && saveT <= 0)) return;
  saveKey = key;
  if (live) { menuView = 'main'; autoSave(key !== was); }
  else {
    if (state.phase === 'gameover') writeSave({ slot: autoSlot(state.hero.id), v: SAVE_V, savedAt: stampFor(state.hero.id), empty: true, hero: plain(state.hero, [], 6) }, true); // koşu bitti, dönülecek yer yok; karakter ustalığıyla kalır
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
    saves[slot] = { slot: slot, savedAt: s.savedAt, n: s.n, bad: true };
    goMenu(); showSaves('start-screen', 'Bu kayıt okunamadı.');
  }
}

/* ---------- Menü ve kayıt ekranı ---------- */
// Menünün yüzleri: main (seçili karakter), modes (koşu seçimi), heroes (karakter listesi), new (yeni karakter)
var menuView = 'main', savesFrom = 'start-screen', newCls = 'knight', renaming = '';
function saveEl(id) { return document.getElementById(id); }
function ago(t) {
  var m = Math.floor((Date.now() - t) / 60000);
  return m < 1 ? 'az önce' : m < 60 ? m + ' dk önce' : m < 1440 ? Math.floor(m / 60) + ' saat önce' : new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}
function floorText(s) { return MODE_NAME[s.run.mode] + ' · Kat ' + s.run.floor + (s.run.mode === 'endless' ? '' : ' / ' + s.run.maxFloors); }
function saveName(s) { return s.slot[0] === 'a' ? 'Süren koşu' : 'Kayıt ' + (s.n || 1); }

function paintMenu() {
  var hero = currentHero(), auto = hero && usable(autoSlot(hero.id)), n = hero ? manualSaves(hero.id).length : 0, all = heroList().length;
  var view = !hero && menuView !== 'new' ? 'first' : menuView;
  saveEl('start-screen').dataset.view = view;
  if (hero) {
    saveEl('who').textContent = heroText(hero); saveEl('mode-who').textContent = heroName(hero) + (auto ? ' yeniden başlarsa süren koşusu silinir.' : ' iniyor.');
    saveEl('menu-continue').style.display = auto ? '' : 'none';
    if (auto) saveEl('menu-continue').querySelector('.c-desc').textContent = floorText(auto) + ' · ' + ago(auto.savedAt);
    saveEl('menu-new').querySelector('.c-desc').textContent = skillText(hero) || (auto ? 'En baştan, aynı karakterle' : 'Mahzenin ağzından başla');
    saveEl('menu-saves').style.display = n ? '' : 'none'; saveEl('menu-saves').querySelector('.c-desc').textContent = n + ' elle kayıt';
    saveEl('menu-heroes').querySelector('.c-desc').textContent = all > 1 ? all + ' karakter, değiştir ya da yenisini aç' : 'Yenisini aç ya da adını değiştir';
  }
  if (view === 'heroes') paintHeroes();
  if (view === 'new') paintNew();
  saveEl('end-saves-btn').style.display = hero && n ? '' : 'none';
  if (state.phase === 'menu' && player.mesh && player.mesh.userData.look !== heroLookId()) buildTitleScene();
}
function setMenu(view) { menuView = view; renaming = ''; paintMenu(); saveEl('start-screen').scrollTop = 0; showScreen('start-screen'); } // showScreen ikinci dokunuşu yutar

/* Karakter listesi: dokununca o karakter seçilir */
function paintHeroes() {
  var list = saveEl('hero-list'), cur = currentHero(); list.innerHTML = '';
  heroList().forEach(function (h) {
    var auto = usable(autoSlot(h.id)), n = manualSaves(h.id).length, row = document.createElement('div'), pick, btns = document.createElement('div');
    row.className = 'hero-row' + (cur && cur.id === h.id ? ' on' : ''); btns.className = 's-btns';
    if (renaming === h.id) {
      pick = document.createElement('input'); pick.className = 'name-input'; pick.maxLength = NAME_MAX; pick.value = h.name || ''; pick.placeholder = 'Adsız'; pick.setAttribute('aria-label', 'Karakterin adı');
      var done = function () { if (renaming !== h.id) return; renaming = ''; renameHero(h.id, pick.value); paintMenu(); };
      pick.addEventListener('keydown', function (e) { if (e.key === 'Enter') done(); else if (e.key === 'Escape') { e.stopPropagation(); renaming = ''; paintMenu(); } });
      saveBtn(btns, 'Tamam', false, done);
    } else {
      pick = document.createElement('button'); pick.type = 'button'; pick.className = 'h-pick'; pick.innerHTML = '<b></b><span></span>';
      pick.firstChild.textContent = heroName(h); pick.lastChild.textContent = heroClass(h).name + ' · ' + (auto ? floorText(auto) + ' · ' + ago(auto.savedAt) : h.sec ? 'Süren koşusu yok' : 'Henüz inmedi') + (n ? ' · ' + n + ' kayıt' : '');
      pick.addEventListener('click', function () { pickHero(h.id); AudioSys.play('select'); setMenu('main'); });
      saveBtn(btns, 'Adını değiştir', false, function () { renaming = h.id; paintMenu(); var f = list.querySelector('.name-input'); f.focus(); f.select(); });
      saveBtn(btns, 'Sil', true, function () { dropHero(h.id); if (!heroList().length) menuView = 'main'; paintMenu(); });
    }
    row.appendChild(pick); row.appendChild(btns); list.appendChild(row);
  });
}
function paintNew() {
  var box = saveEl('class-list'), ids = Object.keys(BALANCE.heroes); box.innerHTML = '';
  if (ids.length > 1) ids.forEach(function (id) {
    var c = BALANCE.heroes[id], b = document.createElement('button'); b.type = 'button'; b.className = 'class-card' + (id === newCls ? ' on' : ''); b.innerHTML = '<b></b><span></span>'; b.setAttribute('aria-pressed', id === newCls);
    b.firstChild.textContent = c.name; b.lastChild.textContent = c.desc;
    b.addEventListener('click', function () { newCls = id; AudioSys.play('select'); paintMenu(); }); box.appendChild(b);
  });
}
function createHero() {
  var h = newHero(newCls, saveEl('new-name').value); saveEl('new-name').value = '';
  writeHero(h); pickHero(h.id); AudioSys.play('select'); setMenu('modes');
}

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
// Seçili karakterin süren koşusu ve elle kayıtları. Kayıt sayısında sınır yok
function paintSaves(note) {
  var list = saveEl('save-list'), live = runLive(), hero = live || state.phase === 'gameover' ? state.hero : currentHero(), id = hero.id, auto = usable(autoSlot(id)), rows = manualSaves(id);
  function write(slot, n) {
    var s = snapshot(slot); s.n = n;
    writeSave(s, true, function (ok) { if (!saveEl('save-screen').classList.contains('hidden')) paintSaves(ok ? 'Kayıt ' + n + ' yazıldı.' : saveFailed ? '' : 'Bu kayıt yazılamadı.'); });
  }
  saveEl('save-title').textContent = heroName(hero);
  saveEl('save-note').textContent = note || (saveFailed ? 'Tarayıcı kayda izin vermiyor. Sekmeyi kapatırsan koşu kaybolur.' : 'Koşun kendiliğinden kaydedilir. Kayıtlar yalnız bu tarayıcıda durur.');
  list.innerHTML = '';
  if (live) { var top = document.createElement('div'); top.className = 'save-row'; top.innerHTML = '<div><b>Yeni kayıt</b><span>Şu anki yerini ayrı bir kayıt olarak sakla</span></div>'; var tb = document.createElement('div'); tb.className = 's-btns'; saveBtn(tb, 'Kaydet', false, function () { write('m:' + id + ':' + Date.now().toString(36), rows.reduce(function (m, s) { return Math.max(m, s.n || 0); }, 0) + 1); }); top.appendChild(tb); list.appendChild(top); }
  (auto ? [auto] : []).concat(rows).forEach(function (s) {
    var row = document.createElement('div'), text = document.createElement('div'), btns = document.createElement('div'), manual = s.slot[0] === 'm';
    row.className = 'save-row full'; btns.className = 's-btns';
    text.innerHTML = '<b></b><span></span>'; text.firstChild.textContent = saveName(s);
    text.lastChild.textContent = s.bad ? 'Bu kayıt okunamıyor' : floorText(s) + ' · Can ' + Math.ceil(s.player.hp) + ' · ' + s.run.gold + ' altın · ' + ago(s.savedAt);
    if (live && manual) saveBtn(btns, 'Üstüne yaz', true, function () { write(s.slot, s.n || 1); });
    if (!s.bad && !(live && !manual)) saveBtn(btns, 'Yükle', live || (manual && auto), function () { resumeRun(s.slot); });
    if (manual) saveBtn(btns, 'Sil', true, function () { writeSave({ slot: s.slot, v: SAVE_V, savedAt: stampFor(id), empty: true }, true); paintSaves(); });
    row.appendChild(text); row.appendChild(btns); list.appendChild(row);
  });
  if (!list.children.length) list.innerHTML = '<div class="save-row"><span>Bu karakterin kaydı yok.</span></div>';
}

saveEl('menu-continue').addEventListener('click', function () {
  function go() { var h = currentHero(); if (h && state.phase === 'menu') resumeRun(autoSlot(h.id)); }
  if (savesOpen) { go(); return; }
  this.querySelector('.c-desc').textContent = 'Kayıt açılıyor';
  if (!savesWaiting.length) savesWaiting.push(go);
});
saveEl('menu-first').addEventListener('click', function () { setMenu('new'); });
saveEl('menu-new').addEventListener('click', function () { setMenu('modes'); });
saveEl('menu-heroes').addEventListener('click', function () { setMenu('heroes'); });
saveEl('heroes-new').addEventListener('click', function () { setMenu('new'); });
document.querySelectorAll('.menu-back').forEach(function (b) { b.addEventListener('click', menuBack); });
function menuBack() { setMenu(menuView === 'new' && heroList().length ? 'heroes' : 'main'); }
saveEl('new-go').addEventListener('click', createHero);
saveEl('new-name').addEventListener('keydown', function (e) { if (e.key === 'Enter') createHero(); });
saveEl('menu-saves').addEventListener('click', function () { showSaves('start-screen'); });
saveEl('saves-btn').addEventListener('click', function () { showSaves('pause-screen'); });
saveEl('end-saves-btn').addEventListener('click', function () { showSaves('end-screen'); });
saveEl('save-back').addEventListener('click', hideSaves);
window.addEventListener('keydown', function (e) { // Esc önce kayıt ekranını kapatır
  if (e.code !== 'Escape') return;
  if (!saveEl('save-screen').classList.contains('hidden')) { e.stopPropagation(); hideSaves(); }
  else if (state.phase === 'menu' && menuView !== 'main' && !renaming && !document.querySelector('.overlay-screen:not(.hidden):not(#start-screen)')) menuBack();
}, true);
openSaves();
paintMenu();

// Boot Menu
buildTitleScene();
document.getElementById('best-score-ui').textContent = 'En Yüksek Skor: ' + state.bestScore;
requestAnimationFrame(animate);
acildi = true;

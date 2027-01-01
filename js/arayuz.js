'use strict';

/* =========================================================
   10. INTERACTION (LOOT / SHRINE / STAIRS) & HUD
   ========================================================= */
function interactPrimary() {
  var target = state.nearbyInteract;
  if (!target) return;
  if (target.kind === 'stairs') {
    openMutatorScreen();
  } else if (target.kind === 'shrine') {
    var sh = target.ref;
    if (sh.used) return;
    sh.used = true;
    var gem = sh.mesh.getObjectByName('shrineGem');
    if (gem) gem.visible = false;
    var shrineGlow = sh.mesh.getObjectByName('shrineGlow'); if (shrineGlow) shrineGlow.visible = false;
    AudioSys.play('shrine');
    FX.area('wave', sh.x, 0.09, sh.z, 4.5, 0.9, SHRINE_COL[sh.type][0]);
    FX.burst(sh.x, 2.0, sh.z, SHRINE_COL[sh.type][0], 22, { kind: 0, sp: 2.4, up: 3, g: 1, s: 0.13, life: 1.1, drag: 1 });
    if (sh.type === 'blood') {
      player.hp = player.maxHp; player.potions++;
      showBanner('Kan Sunağı: Tam Can ve +1 İksir');
    } else if (sh.type === 'ember') {
      player.shrineDmgBuff = 25;
      showBanner('Köz Sunağı: 25 sn +%30 Hasar');
    } else {
      player.shrineVisBuff = 35;
      state.explored.fill(1);
      showBanner('Göz Sunağı: Bütün kat göründü');
    }
    recalcPlayerStats(false);
  } else if (target.kind === 'loot') {
    var l = target.ref;
    if (l.item.slot === 'weapon') {
      player.weapons[l.item.weaponSlot] = l.item;
      switchWeapon(l.item.weaponSlot);
    } else {
      player.ring = l.item;
      recalcPlayerStats(false);
    }
    worldGroup.remove(l.mesh);
    state.loots.splice(state.loots.indexOf(l), 1);
    AudioSys.play('equip');
    showBanner('Kuşanıldı: ' + l.item.name);
  } else if (target.kind === 'tool') {
    takeTool(target.ref);
  } else if (target.kind === 'cache') {
    var box = target.ref;
    if (box.taken) return;
    box.taken = true;
    if (box.mesh) box.mesh.visible = false;
    if (box.kind === 'potion') { player.potions++; spawnFloatingText(box.x, 1.4, box.z, '+1 İksir', 'heal'); AudioSys.play('loot'); }
    else { state.gold += box.gold; spawnFloatingText(box.x, 1.4, box.z, '+' + box.gold + ' Altın', 'gold'); AudioSys.play('gold'); }
    updateHUD();
  }
}

function interactSalvage() {
  var target = state.nearbyInteract;
  if (!target || target.kind !== 'loot') return;
  var l = target.ref;
  var g = BALANCE.rarities[l.item.rarity].salvage;
  state.gold += g;
  worldGroup.remove(l.mesh);
  state.loots.splice(state.loots.indexOf(l), 1);
  spawnFloatingText(l.x, 1.3, l.z, '+' + g + ' Altın', 'gold');
  AudioSys.play('salvage');
  updateHUD();
}

function updateInteractCard() {
  var best = null, bestD = 2.6;
  if (state.stairs) {
    var ds = Math.hypot(state.stairs.x - player.x, state.stairs.z - player.z);
    if (ds < bestD) { bestD = ds; best = { kind: 'stairs', ref: state.stairs }; }
  }
  for (var i = 0; i < state.shrines.length; i++) {
    var sh = state.shrines[i];
    if (!sh.used) {
      var dsh = Math.hypot(sh.x - player.x, sh.z - player.z);
      if (dsh < bestD) { bestD = dsh; best = { kind: 'shrine', ref: sh }; }
    }
  }
  for (var ci = 0; ci < state.caches.length; ci++) {
    var ca = state.caches[ci];
    if (!ca.taken) { var dc = Math.hypot(ca.x - player.x, ca.z - player.z); if (dc < bestD) { bestD = dc; best = { kind: 'cache', ref: ca }; } }
  }
  for (var j = 0; j < state.loots.length; j++) {
    var l = state.loots[j];
    var dl = Math.hypot(l.x - player.x, l.z - player.z);
    if (dl < bestD) { bestD = dl; best = { kind: 'loot', ref: l }; }
  }

  if (!player.held) { // şamdan ve fıçı, yakında başka bir şey yoksa
    if (!best) bestD = 1.8;
    for (var k = 0; k < state.tools.length; k++) { var dt = Math.hypot(state.tools[k].x - player.x, state.tools[k].z - player.z); if (dt < bestD) { bestD = dt; best = { kind: 'tool', ref: state.tools[k] }; } }
    if (!best) for (k = 0; k < state.barrels.length; k++) { var db = Math.hypot(state.barrels[k].x - player.x, state.barrels[k].z - player.z); if (isWood(state.barrels[k]) && db < bestD) { bestD = db; best = { kind: 'tool', ref: state.barrels[k] }; } }
  }

  state.nearbyInteract = best;
  var card = document.getElementById('interact-card');
  if (!best) { card.style.display = 'none'; return; }
  card.style.display = 'block';

  var btnE = document.getElementById('ic-btn-e');
  var btnF = document.getElementById('ic-btn-f');
  var uniq = document.getElementById('ic-unique');
  uniq.style.display = 'none';

  if (best.kind === 'stairs') {
    document.getElementById('ic-name').textContent = 'Alt Kata İnen Merdiven';
    document.getElementById('ic-rarity').textContent = '';
    document.getElementById('ic-stats').textContent = 'Kat ' + (state.floor + 1) + ' seni bekliyor.';
    btnE.textContent = 'ALT KATA İN';
    btnF.style.display = 'none';
  } else if (best.kind === 'shrine') {
    document.getElementById('ic-name').textContent = best.ref.name;
    document.getElementById('ic-rarity').textContent = 'Sunak';
    document.getElementById('ic-stats').textContent = best.ref.desc;
    btnE.textContent = 'SUNAĞI KULLAN';
    btnF.style.display = 'none';
  } else if (best.kind === 'cache') {
    document.getElementById('ic-name').textContent = best.ref.kind === 'potion' ? 'İksir' : 'Altın';
    document.getElementById('ic-rarity').textContent = '';
    document.getElementById('ic-stats').textContent = best.ref.kind === 'potion' ? 'Nişte duruyor.' : best.ref.gold + ' altın.';
    btnE.textContent = 'AL';
    btnF.style.display = 'none';
  } else if (best.kind === 'tool') {
    var candle = best.ref.id === 'candle';
    document.getElementById('ic-name').textContent = candle ? 'Şamdan' : 'Fıçı';
    document.getElementById('ic-name').style.color = document.getElementById('ic-rarity').textContent = '';
    document.getElementById('ic-stats').textContent = candle ? 'Vurduğunu yakar, çevreni aydınlatır. ' + best.ref.hits + ' vuruş dayanır.' : control === 'mouse' ? 'Kaldır, sonra düşmana tıkla: fırlatırsın. Çarptığı sersemler.' : 'Kaldır, düşmana yaklaş: kendiliğinden fırlatırsın. Çarptığı sersemler.';
    btnE.textContent = candle ? 'AL' : 'KALDIR';
    btnF.style.display = 'none';
  } else {
    var it = best.ref.item;
    var rc = BALANCE.rarities[it.rarity];
    document.getElementById('ic-name').textContent = it.name;
    document.getElementById('ic-name').style.color = rc.color;
    document.getElementById('ic-rarity').textContent = rc.label;
    document.getElementById('ic-rarity').style.color = rc.color;

    var lines = [];
    if (it.slot === 'weapon') {
      var cur = player.weapons[it.weaponSlot];
      var newAvg = (it.minDmg + it.maxDmg) / 2;
      var curAvg = (cur.minDmg + cur.maxDmg) / 2;
      var diff = Math.round(newAvg - curAvg);
      var diffHtml = diff >= 0 ? '<span class="diff-pos">(+' + diff + ')</span>' : '<span class="diff-neg">(' + diff + ')</span>';
      lines.push('Hasar: <b>' + it.minDmg + '–' + it.maxDmg + '</b> ' + diffHtml);
      if (it.kind === 'shovel') lines.push('Kefenliye +%' + Math.round((BALANCE.shovel.blunt - 1) * 100) + ', vurduğunu savurur');
    } else if (it.implicit) {
      lines.push(formatStat(it.implicit.stat, it.implicit.val));
    }
    for (var a = 0; a < it.affixes.length; a++) {
      lines.push('• ' + it.affixes[a].name + ': ' + formatStat(it.affixes[a].stat, it.affixes[a].val));
    }
    document.getElementById('ic-stats').innerHTML = lines.join('<br/>');
    if (it.unique) {
      uniq.textContent = it.unique.label;
      uniq.style.display = 'block';
    }
    btnE.textContent = 'KUŞAN';
    btnF.style.display = 'block';
    btnF.textContent = 'ALTIN YAP (+' + rc.salvage + 'g)';
  }
}

function formatStat(stat, val) {
  if (stat === 'damageFlat') return '+' + val + ' Hasar';
  if (stat === 'maxHp') return '+' + val + ' Maks Can';
  if (stat === 'critChance') return '+%' + Math.round(val * 100) + ' Kritik';
  if (stat === 'attackSpeedPct') return '+%' + Math.round(val * 100) + ' Saldırı Hızı';
  if (stat === 'moveSpeedPct') return '+%' + Math.round(val * 100) + ' Hareket Hızı';
  if (stat === 'torchRadiusPct') return '+%' + Math.round(val * 100) + ' Fener Menzili';
  return '+' + val;
}

function updateHUD() {
  document.getElementById('ui-floor').textContent = String(state.floor);
  document.getElementById('ui-floor-max').textContent = state.mode === 'endless' ? '/ ∞' : '/ ' + state.maxFloors;
  document.getElementById('ui-enemies').textContent = String(state.enemies.length);
  document.getElementById('ui-gold').textContent = String(state.gold);
  document.getElementById('ui-score').textContent = String(state.score);
  paintBellHud();
  document.getElementById('ui-hp').textContent = String(Math.ceil(player.hp));
  document.getElementById('ui-hp-max').textContent = '/ ' + player.maxHp;
  document.getElementById('hp-orb-fill').style.height = Math.max(0, (player.hp / player.maxHp) * 100) + '%';
  document.getElementById('ui-potions').textContent = String(player.potions);

  var mb = document.getElementById('mutator-badge');
  if (state.mutator) {
    var mObj = BALANCE.mutators.find(function (m) { return m.id === state.mutator; });
    if (mObj) { mb.innerHTML = icon(mObj.icon) + mObj.name; mb.style.display = 'flex'; }
  } else {
    mb.style.display = 'none';
  }
}

function icon(id) { return '<svg class="ico" aria-hidden="true"><use href="#i-' + id + '"/></svg>'; }

var bannerTimer = null;
function showBanner(text) {
  var el = document.getElementById('banner-toast');
  el.textContent = text;
  el.style.opacity = '1'; el.classList.add('on');
  if (bannerTimer) clearTimeout(bannerTimer);
  bannerTimer = setTimeout(function () { el.style.opacity = '0'; el.classList.remove('on'); }, 2400);
}

/* Hedef satırı hep durur; altındaki ipucu yalnız ilk oyunda, ilk düşman ölene kadar çıkar */
var learn = { step: depo.getItem('ashcrypt_ogrendi') ? 2 : 0, x: 0, z: 0, walked: 0 };
// Her türün saldırısı, ilk karşılaşmada bir cümleyle anlatılır; 6 saniye göründükten sonra bir daha çıkmaz
var KIND_TIP = {
  rag_runner: 'Savrulan kısa halkadan sonra atılır. Halkadan çık.',
  skeleton_warrior: 'Kefenli bıçağını kaldırınca kızaran halkadan çık.',
  bone_archer: 'Kör Okçu nişan alınca kızaran çizgiden yana çekil.',
  bloat_zombie: 'Şişkin patlar. Halkası yanınca uzaklaş, öldürsen bile.',
  crawler: 'Sürünen dümdüz atılır. Yana çekil, yere düşünce vur.',
  lid_bearer: 'Kapak önden vuruşu keser. Kaldırmasını bekle ya da arkasına geç.',
  mourner: 'Ağıtçı ölüleri kaldırır. Önce ona koş, vurunca susar.',
  vine: 'Yerde ölü sarmaşık var. Dolanırsa vur ya da Kaçın.',
  mud: 'Kara çamur ağır ağır içine çeker. Çevresinden dolaş.',
  elite: 'Közle parlayan seçkindir. Art arda iki kez saldırır, iyi eşya bırakır.'
}, seenKind = {};
try { seenKind = JSON.parse(depo.getItem('ashcrypt_turler')) || {}; } catch (er) { LOG.warn('arayüz', 'Görülen düşmanlar okunamadı', er); }
function kindTip() {
  function tell(t) {
    seenKind[t] = (seenKind[t] || 0) + 0.12; // updateGoal saniyede yaklaşık 8 kez çalışır
    if (seenKind[t] > 6) { seenKind[t] = true; depo.setItem('ashcrypt_turler', JSON.stringify(seenKind)); }
    return KIND_TIP[t];
  }
  for (var i = 0; i < state.enemies.length; i++) {
    var e = state.enemies[i], t = e.elite && seenKind[e.type] === true ? 'elite' : e.type; if (!e.mesh.visible || e.dead || !KIND_TIP[t] || seenKind[t] === true) continue;
    return tell(t);
  }
  for (i = 0; i < state.traps.length; i++) { t = state.traps[i]; if (seenKind[t.kind] !== true && hasLineOfSight(player.x, player.z, t.x, t.z, 9)) return tell(t.kind); }
  return '';
}
function updateGoal() {
  var touch = document.body.classList.contains('touch'), tip = '';
  if (learn.step < 2 && state.score > 0) { learn.step = 2; depo.setItem('ashcrypt_ogrendi', '1'); }
  if (learn.step === 0) {
    var d = Math.hypot(player.x - learn.x, player.z - learn.z); learn.x = player.x; learn.z = player.z; if (d < 3) learn.walked += d; // kat başındaki ışınlanma sayılmaz
    if (learn.walked > 4) learn.step = 1; else tip = touch ? 'Sol tarafa dokun ve sürükle, yürürsün.' : 'WASD ile ya da yere tıklayarak yürü.';
  }
  if (learn.step === 2) tip = kindTip();
  if (learn.step === 1 && state.enemies.some(function (e) { return e.mesh.visible && !e.dead; })) tip = touch ? 'Düşmana yaklaş, kendiliğinden vurursun. Sıkışınca Kaçın.' : 'Düşmana tıkla. WASD ile yürüyorsan yaklaş, kendiliğinden vurursun.';
  if (!tip && state.boss && !state.stairs && learn.step < 2) tip = 'Küçük haritanın kenarındaki işaret bekçinin yönüdür.';
  if (!tip && !state.nearbyInteract) {
    for (var li = 0; li < state.loots.length; li++) if (Math.hypot(state.loots[li].x - player.x, state.loots[li].z - player.z) < 4.2) { tip = touch ? 'Yerde eşya var. Yaklaş, karttaki düğmeyle al.' : 'Yerde eşya var. Yaklaş, E ile al.'; break; }
  }
  document.getElementById('goal-main').innerHTML = state.stairs ? 'Hedef: <b>merdivenden alt kata in</b>' : state.plan && state.plan.keeper !== 'crypt_warden' ? 'Hedef: <b>merdiveni tutan bekçiyi bul ve yen</b>' : 'Hedef: <b>Mahzen Gardiyanı\'nı bul ve yen</b>';
  document.getElementById('goal-tip').textContent = tip;
  document.getElementById('goal').classList.toggle('off', document.getElementById('boss-bar-wrap').style.display === 'block');
  paintBellHud();
}
function paintBellHud() {
  var bellRow = document.getElementById('bell-row');
  if (!bellRow) return;
  if (state.sessionLimit) {
    var left = Math.max(0, Math.ceil(state.sessionLimit - (state.sessionTime || 0)));
    bellRow.style.display = '';
    document.getElementById('ui-bell').textContent = Math.floor(left / 60) + ':' + (left % 60 < 10 ? '0' : '') + (left % 60);
  } else bellRow.style.display = 'none';
}

/* =========================================================
   11. MINIMAP (FOG OF WAR)
   ========================================================= */
var mmCanvas = document.getElementById('minimap-canvas');
var mmCtx = mmCanvas.getContext('2d');

function updateMinimap() {
  if (!state.grid) return;
  var size = state.gridSize;
  var px = Math.floor(player.x / TILE_SIZE + 0.5);
  var pz = Math.floor(player.z / TILE_SIZE + 0.5);
  var rad = 6;
  for (var dz = -rad; dz <= rad; dz++) {
    for (var dx = -rad; dx <= rad; dx++) {
      var gx = px + dx, gz = pz + dz;
      if (gx >= 0 && gx < size && gz >= 0 && gz < size && dx * dx + dz * dz <= rad * rad) {
        if (hasLineOfSight(player.x, player.z, gx * TILE_SIZE, gz * TILE_SIZE, 14)) {
          state.explored[gz * size + gx] = 1;
        }
      }
    }
  }

  // Harita oyun kamerasıyla aynı yöne bakar: mürekkep madalyon, kemik çerçeve, şövalye ortada
  var W = mmCanvas.width, H = mmCanvas.height, F = TILE.FLOOR, g = state.grid, ex = state.explored, x, z, k = W / 23, KX = k * 0.7071, KY = k * 0.7071 * 0.76;
  function plate(inset) { var i = inset, c = W * 0.27; mmCtx.beginPath(); [[c, i], [W - c, i], [W - i, c], [W - i, H - c], [W - c, H - i], [c, H - i], [i, H - c], [i, c]].forEach(function (p, n) { mmCtx[n ? 'lineTo' : 'moveTo'](p[0], p[1]); }); mmCtx.closePath(); }
  mmCtx.setTransform(1, 0, 0, 1, 0, 0);
  mmCtx.clearRect(0, 0, W, H);
  plate(7); mmCtx.fillStyle = 'rgba(6,5,5,0.55)'; mmCtx.fill(); mmCtx.save(); mmCtx.clip();
  var pa = player.x / TILE_SIZE + 0.5 - (player.z / TILE_SIZE + 0.5), pb = player.x / TILE_SIZE + player.z / TILE_SIZE + 1;
  mmCtx.setTransform(KX, KY, -KX, KY, W / 2 - pa * KX, H / 2 - pb * KY);
  mmCtx.beginPath();
  for (z = 0; z < size; z++) for (x = 0; x < size; x++) if (g[z * size + x] === F && ex[z * size + x]) mmCtx.rect(x - 0.02, z - 0.02, 1.04, 1.04);
  mmCtx.fillStyle = '#2b2622'; mmCtx.fill();
  mmCtx.beginPath();
  for (z = 0; z < size; z++) for (x = 0; x < size; x++) {
    if (g[z * size + x] !== F || !ex[z * size + x]) continue;
    if (g[z * size + x - 1] !== F) { mmCtx.moveTo(x, z); mmCtx.lineTo(x, z + 1); }
    if (g[z * size + x + 1] !== F) { mmCtx.moveTo(x + 1, z); mmCtx.lineTo(x + 1, z + 1); }
    if (g[(z - 1) * size + x] !== F) { mmCtx.moveTo(x, z); mmCtx.lineTo(x + 1, z); }
    if (g[(z + 1) * size + x] !== F) { mmCtx.moveTo(x, z + 1); mmCtx.lineTo(x + 1, z + 1); }
  }
  mmCtx.strokeStyle = '#857b6b'; mmCtx.lineWidth = 0.18; mmCtx.lineCap = 'square'; mmCtx.stroke();
  function dot(wx, wz, r, c) { var mx = wx / TILE_SIZE + 0.5, mz = wz / TILE_SIZE + 0.5; mmCtx.fillStyle = c; mmCtx.fillRect(mx - r, mz - r, r * 2, r * 2); }
  for (var s = 0; s < state.shrines.length; s++) { var sh = state.shrines[s]; if (!sh.used && ex[Math.floor(sh.z / TILE_SIZE + 0.5) * size + Math.floor(sh.x / TILE_SIZE + 0.5)]) dot(sh.x, sh.z, 0.7, '#a58a55'); }
  for (var i = 0; i < state.enemies.length; i++) {
    var e = state.enemies[i];
    if (e.mesh.visible && Math.hypot(e.x - player.x, e.z - player.z) < U.uTorch.value.w * 0.85) dot(e.x, e.z, e.isBoss ? 1.2 : e.keeper ? 0.95 : 0.62, '#a8321f');
  }
  dot(player.x, player.z, 1.15, '#060505'); dot(player.x, player.z, 0.8, '#dd9a52');
  mmCtx.restore(); mmCtx.setTransform(1, 0, 0, 1, 0, 0);
  var mark = state.stairs || (state.boss && state.boss.hp > 0 ? state.boss : null);
  if (mark) { // merdiven yokken bekçinin yönü; merdiven açılınca merdiven
    var sa = (mark.x - player.x) / TILE_SIZE, sb = (mark.z - player.z) / TILE_SIZE, mx = (sa - sb) * KX, my = (sa + sb) * KY, lim = Math.min(1, W * 0.40 / (Math.hypot(mx, my) || 1));
    var ink = state.stairs ? '#c9bda6' : '#8a8070';
    [[13, '#060505'], [9, ink], [4, '#060505']].forEach(function (q) { mmCtx.fillStyle = q[1]; mmCtx.beginPath(); mmCtx.arc(W / 2 + mx * lim, H / 2 + my * lim, q[0], 0, 6.3); mmCtx.fill(); });
  }
  plate(5); mmCtx.lineWidth = 2; mmCtx.strokeStyle = 'rgba(133,123,107,0.55)'; mmCtx.stroke();
}

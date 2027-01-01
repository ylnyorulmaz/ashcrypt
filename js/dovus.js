'use strict';

/* =========================================================
   9. COMBAT, VFX, FLOATING NUMBERS & TELEGRAPHS
   ========================================================= */
var fxLayer = document.getElementById('fx-layer');
var projVec = new THREE.Vector3();

function spawnFloatingText(wx, wy, wz, text, cls) {
  projVec.set(wx, wy, wz).project(camera);
  var sx = (projVec.x * 0.5 + 0.5) * window.innerWidth;
  var sy = (-projVec.y * 0.5 + 0.5) * window.innerHeight;
  var el = document.createElement('div');
  el.className = 'dmg-num ' + (cls || '');
  el.textContent = text;
  el.style.left = sx + 'px';
  el.style.top = sy + 'px';
  fxLayer.appendChild(el);
  var life = 0;
  function step() {
    life += 0.035;
    el.style.top = (sy - life * 48) + 'px';
    el.style.opacity = String(Math.max(0, 1 - life));
    if (life < 1) requestAnimationFrame(step);
    else el.remove();
  }
  requestAnimationFrame(step);
}

function spawnBurst(x, y, z, colorHex, count) {
  FX.burst(x, y, z, colorHex, count, { kind: 1, sp: 3.4, s: 0.19, life: 0.55 });
}

// Yerden kızaran halka: iç dolgu kenara değdiğinde darbe iner
function addTelegraph(x, z, radius, duration, colorHex) {
  return FX.area('danger', x, 0.055, z, radius, duration, colorHex || 0xff3322);
}

function addShake(mag, dx, dz) {
  state.shakeMag = Math.max(state.shakeMag, mag);
  if (dx !== undefined) state.shakeDir.set(dx, dz).normalize();
}

// by: kim vurdu (bitiş ekranı bunu söyler)
// seep: tuzağın yavaş zararı. Dokunulmazlık vermez, yoksa çamurda durmak düşmandan korurdu
function damagePlayer(amount, by, seep) {
  if (player.invuln > 0 || state.phase !== 'playing') return;
  var mutTaken = state.mutator === 'treasure_curse' ? curseMods(state.floor).taken : 1.0;
  if (player.recover > 0) mutTaken *= 1.25;
  var finalAmt = Math.max(1, Math.round(amount * mutTaken));
  player.hp = Math.max(0, player.hp - finalAmt);
  if (!seep) player.invuln = 0.28;
  spawnFloatingText(player.x, 2.0, player.z, '-' + finalAmt, 'player-hit');
  addShake(seep ? 0.10 : 0.32, 1, 0);
  if (!seep) AudioSys.play('hurt');
  heroHurt();
  updateHUD();
  if (player.hp <= 0) { state.killedBy = by || ''; endGame(false); }
}

function damageEnemy(e, rawDmg, isCrit, knockX, knockZ, stunSec) {
  if (e.hp <= 0) return;
  var pass = guardOf(e, knockX, knockZ), dmg = Math.max(1, Math.round(rawDmg * pass));
  if (pass < 1) { guardFx(e); if (e.stun <= 0) knockX = knockZ = 0; }
  if (e.act && e.act.raise) { cancelAttack(e); e.cd = 0.9; } // ağıt kesildi, ölü kalkmaz
  e.hp -= dmg;
  hitReact(e, isCrit, knockX, knockZ);
  if (stunSec && !e.isBoss) e.stun = Math.max(e.stun, stunSec);
  if (knockX || knockZ) moveWithSlide(e, (knockX || 0) * (e.isBoss ? 0.15 : 0.45), (knockZ || 0) * (e.isBoss ? 0.15 : 0.45), 0.45);

  spawnFloatingText(e.x, e.isBoss ? 3.2 : 1.9, e.z, pass < 1 ? 'Kapak ' + dmg : String(dmg), isCrit ? 'crit' : '');
  AudioSys.play(pass < 1 ? 'lidBlock' : e.type === 'bloat_zombie' ? 'hitFlesh' : e.isBoss ? 'hitStone' : 'hit', { x: e.x, z: e.z }); if (isCrit) { AudioSys.play('crit', { x: e.x, z: e.z }); AudioSys.play('critHit', { x: e.x, z: e.z }); }
  if (isCrit) {
    state.hitStop = 0.035;
    addShake(0.24, knockX || 1, knockZ || 0);
  }

  var st = getPlayerStats();
  if (st.uniques.lifesteal) {
    var heal = Math.max(1, Math.round(dmg * 0.10));
    player.hp = Math.min(player.maxHp, player.hp + heal);
  }
  if (isCrit && st.uniques.chain_spark) {
    for (var i = 0; i < state.enemies.length; i++) {
      var other = state.enemies[i];
      if (other !== e && other.hp > 0) {
        var d2 = (other.x - e.x) * (other.x - e.x) + (other.z - e.z) * (other.z - e.z);
        if (d2 < 20) {
          rawDamage(other, Math.round(dmg * 0.45));
          FX.streaks(other.x, 1.2, other.z, PAL.emberLt, 6, 7); FX.flash(other.x, 1.2, other.z, 5, PAL.emberLt, 1, 0.18);
          break;
        }
      }
    }
  }

  if (e.isBoss && e.phase === 1 && e.hp <= e.maxHp * 0.5 && e.hp > 0) {
    e.phase = 2;
    showBanner('Gardiyan öfkelendi. Taşıdıkları uyandı.');
    addShake(0.45, 0, 1);
    AudioSys.play('enrage');
    enrageBoss(e);
    [2, -2].forEach(function (dx) { spawnEnemy('skeleton_warrior', isBlocked(e.x + dx, e.z, 0.45) ? e.x : e.x + dx, e.z); });
  }

  if (e.hp <= 0) killEnemy(e);
}

// Ölümler kuyruğa girer ve düşman dizisini dolaşan döngüler bitince işlenir;
// bir ölümün patlaması başkalarını öldürse de dizi dolaşılırken kısalmaz.
var deadQueue = [];
function killEnemy(e) {
  if (e.dead) return;
  if (e.type === 'bloat_zombie' && !e.burst) { // ölen zombi hemen patlamaz: şişer, halkası yanar, kaçacak an kalır
    e.burst = true; e.hp = Math.min(0, e.hp);
    if (!(e.fuseTimer > 0)) lightFuse(e, BALANCE.enemies.bloat_zombie.deathFuseSec);
    return;
  }
  e.dead = true;
  e.hp = Math.min(0, e.hp);
  deadQueue.push(e);
}
// Vuruş tepkisi olmayan hasar (yanık, iz, kıvılcım, kemik): can biterse ölüm garanti
function rawDamage(e, amount) {
  if (e.hp <= 0) return;
  e.hp -= amount;
  if (e.hp <= 0) killEnemy(e);
}
function processDeaths() {
  while (deadQueue.length) {
    var e = deadQueue.shift();
    try { finishDeath(e); } catch (err) { // yarım kalan ölüm bedeni sahnede bırakmasın; merdiveni checkExit açar
      LOG.error('dövüş', 'Ölüm yarım kaldı: ' + e.type, err); dropEnemy(e);
    }
  }
}
// Bozulan düşmanı koşudan çıkarır, koşu sürer
function dropEnemy(e) {
  var i = state.enemies.indexOf(e); e.dead = true;
  if (i >= 0) state.enemies.splice(i, 1);
  if (e.mesh) worldGroup.remove(e.mesh);
  if (e.act && e.act.marks) e.act.marks.forEach(function (m) { m.fx.l = 0; });
  if (e === state.boss) { state.boss = null; document.getElementById('boss-bar-wrap').style.display = 'none'; }
}
// Merdiveni tutan düşünce: son katta koşu kazanılır, üst katlarda merdiven açılır
function leaveFloor(x, z) {
  if (state.mode !== 'endless' && state.floor >= state.maxFloors) { endGame(true); return; }
  var sp = [[0, -1.5], [-1.5, 0], [1.5, 0], [0, 1.5]].filter(function (o) { return !isBlocked(x + o[0], z + o[1], 0.6); })[0] || [0, 0]; // dar koridorda duvara açılmasın
  spawnStairs(x + sp[0], z + sp[1]);
}
// Hangi hata olursa olsun kat çıkışsız kalmasın
function checkExit() {
  if (state.boss || state.stairs || state.phase !== 'playing') return;
  var r = state.rooms[state.rooms.length - 1];
  LOG.warn('kat', 'Merdiveni tutan yok, çıkış açılıyor');
  leaveFloor(r.cx * TILE_SIZE, r.cz * TILE_SIZE);
}

function finishDeath(e) {
  if (e.act && e.act.land) { e.x = e.act.land.x; e.z = e.act.land.z; } // havada ölen gardiyan sütuna düşmesin
  cancelAttack(e);
  FX.crumble(e); // beden küle döner
  AudioSys.play(e.isBoss ? 'bossDeath' : e.type === 'bloat_zombie' ? 'deathFlesh' : 'deathBone', { x: e.x, z: e.z });
  var idx = state.enemies.indexOf(e);
  if (idx !== -1) state.enemies.splice(idx, 1);

  if (e.summoned) { updateHUD(); return; } // Ağıtçının kaldırdığı ölü puan ve ganimet vermez, yoksa ona vurmamak kazançlı olurdu
  state.combo++;
  state.comboTimer = 4.0;
  var comboMult = 1 + Math.min(1.5, state.combo * 0.1);
  var cm = curseMods(state.floor);
  var mutGold = state.mutator === 'explosive_bones' ? cm.boneDmg : (state.mutator === 'treasure_curse' ? cm.loot : 1.0);
  var gBase = e.isBoss ? 80 : e.keeper ? 40 : e.elite ? 20 : (6 + Math.floor(Math.random() * 7));
  var gGain = Math.round(gBase * (1 + (state.floor - 1) * 0.3) * comboMult * mutGold);
  state.gold += gGain;
  state.score += e.isBoss ? 500 : e.keeper ? 200 : e.elite ? 75 : (25 + state.combo * 5);
  state.slain = (state.slain || 0) + 1;
  if (e.keeper || e.isBoss) state.bossesSlain = (state.bossesSlain || 0) + 1;
  var pace = BALANCE.bell[state.mode];
  if (pace && state.sessionLimit && !state.timeAsked && (state.sessionTime || 0) < state.sessionLimit) state.score += (e.keeper || e.isBoss) ? pace.keeper : pace.kill;
  spawnFloatingText(e.x, 1.4, e.z, '+' + gGain + ' Altın', 'gold');
  AudioSys.play('gold', { x: e.x, z: e.z, rate: 1 + Math.min(12, state.combo) * 0.045 }); // seri uzadıkça tizleşir

  // Bloat zombie or Mutator explosion
  if (e.buried) buryFx(e);
  else if (e.type === 'bloat_zombie') triggerExplosion(e.x, e.z, e.blast || BALANCE.enemies.bloat_zombie.explosionRadius, floorBlast(24), true, 0, 'Şişkinin patlaması');
  else if (state.mutator === 'explosive_bones') lightCurse(e.x, e.z);
  // Corpse shatter unique
  if (getPlayerStats().uniques.corpse_shatter) {
    for (var k = 0; k < state.enemies.length; k++) {
      var o = state.enemies[k];
      if (o.hp > 0 && (o.x - e.x) * (o.x - e.x) + (o.z - e.z) * (o.z - e.z) < 6.2) {
        rawDamage(o, 16);
        spawnFloatingText(o.x, 1.6, o.z, '16', '');
      }
    }
  }

  if (e === state.boss) {
    state.boss = null;
    document.getElementById('boss-bar-wrap').style.display = 'none';
    spawnLoot(e.x, e.z, true);
    LOG.info('kat', 'Merdiveni tutan düştü: ' + e.type);
    leaveFloor(e.x, e.z);
  } else if (e.elite || Math.random() < (state.mutator === 'treasure_curse' ? Math.min(0.55, 0.24 * curseMods(state.floor).loot) : 0.24)) {
    spawnLoot(e.x, e.z, e.elite && Math.random() < 0.35);
  }
  updateHUD();
}

function floorBlast(base) { return Math.round(base * state.plan.dmg); } // patlamalar da kat planının hasarıyla büyür
// Lanet: düşen beden hemen patlamaz. Külü tutuşur, halkası dolar, sonra patlar. Süre oyun saatinde akar.
function lightCurse(x, z) {
  var c = BALANCE.curseBlast;
  addTelegraph(x, z, c.radius, c.fuseSec, 0xff2211);
  AudioSys.play('fuse', { x: x, z: z, rate: 0.95 / c.fuseSec });
  state.curseBlasts.push({ x: x, z: z, t: c.fuseSec, dmg: floorBlast(c.damage), ember: 0 });
}
function stepCurse(dt) {
  var c = BALANCE.curseBlast;
  for (var i = state.curseBlasts.length - 1; i >= 0; i--) {
    var b = state.curseBlasts[i]; b.t -= dt; b.ember -= dt;
    if (b.t <= 0) { state.curseBlasts.splice(i, 1); triggerExplosion(b.x, b.z, c.blastRadius, b.dmg, true, c.radius, 'Patlayan Ölüler laneti'); }
    else if (b.ember <= 0) { b.ember = 0.09; FX.burst(b.x, 0.3, b.z, PAL.emberLt, 3, { kind: 0, sp: 0.5, up: 2.4, g: -1, s: 0.13, life: 0.5, drag: 1, r: 0.35 }); } // külden yükselen köz
  }
}
function triggerExplosion(x, z, radius, dmg, friendlyFire, playerRadius, by) {
  AudioSys.play('boom', { x: x, z: z });
  addShake(0.38, 1, 0);
  explosionFx(x, z, radius);
  smashBarrelsNear(x, z, radius);
  if (Math.hypot(player.x - x, player.z - z) < (playerRadius || radius)) {
    damagePlayer(dmg, by);
  }
  if (friendlyFire) {
    for (var i = state.enemies.length - 1; i >= 0; i--) {
      var e = state.enemies[i];
      if (e.hp > 0 && Math.hypot(e.x - x, e.z - z) < radius) {
        damageEnemy(e, Math.round(dmg * 0.5), false, 0, 0, 0);
      }
    }
  }
}

function updateRangeRing() {
  if (!state.rangeRingMesh) return;
  var st = getPlayerStats();
  state.rangeRingMesh.scale.set(st.range, 1, st.range);
}

function smashBarrelsNear(x, z, radius) {
  for (var i = state.barrels.length - 1; i >= 0; i--) {
    var b = state.barrels[i];
    if (Math.hypot(b.x - x, b.z - z) < radius) {
      worldGroup.remove(b.mesh);
      state.barrels.splice(i, 1);
      b.hp = 0; // tıklanmış hedefse bırakılsın
      breakBarrelFx(b.x, b.z, isWood(b));
    }
  }
}
// Kırılan küp ya da fıçı: kıymık, altın, bazen iksir
function breakBarrelFx(x, z, wood) {
  FX.burst(x, 0.5, z, wood ? PAL.wood : PAL.clay, 11, { sp: 3, s: 0.24, life: 0.8 });
  FX.burst(x, 0.5, z, PAL.ash, 4, { kind: 2, sp: 1, up: 1, g: 0, s: 0.5, gr: 0.9, life: 0.6, drag: 2, vr: 1, al: 0.7 });
  FX.mark(x, z, 1.2, 2);
  AudioSys.play('smash', { x: x, z: z });
  var g = 4 + Math.floor(Math.random() * 6);
  state.gold += g;
  spawnFloatingText(x, 1.1, z, '+' + g + ' Altın', 'gold');
  if (Math.random() < 0.2) {
    player.potions++;
    spawnFloatingText(x, 1.6, z, '+1 İksir', 'heal');
  }
  updateHUD();
}

function looseShot(nock) {
  var fx = Math.sin(player.rotY), fz = Math.cos(player.rotY), kind = nock.kind, shots = nock.fan ? [-0.20, 0, 0.20] : [0];
  AudioSys.play(kind === 'crossbow' ? 'crossbow' : 'bow', { x: player.x, z: player.z });
  for (var i = 0; i < shots.length; i++) {
    var a = player.rotY + shots[i], sx = Math.sin(a), sz = Math.cos(a), mesh = buildProjectile(kind === 'crossbow' ? 'quarrel' : 'shaft', sx, sz);
    mesh.position.set(player.x + sx * 0.7, 1.15, player.z + sz * 0.7); worldGroup.add(mesh);
    state.projectiles.push({
      fromPlayer: true, mesh: mesh, skill: kind, pierce: nock.pierce || 0, struck: [],
      x: mesh.position.x, z: mesh.position.z,
      vx: sx * (kind === 'crossbow' ? 16.5 : 15.2), vz: sz * (kind === 'crossbow' ? 16.5 : 15.2),
      dmg: nock.dmg * (nock.fan ? 0.72 : 1), isCrit: nock.crit, life: kind === 'crossbow' ? 0.85 : 0.95,
      knock: kind === 'crossbow' ? 0.12 : 0.05
    });
  }
}
function stepNock(dt) {
  if (!player.nock) return;
  if (state.phase !== 'playing' || player.held) { player.nock = null; return; }
  player.nock.t -= dt;
  if (player.nock.t > 0) return;
  var nock = player.nock; player.nock = null; looseShot(nock);
}
function performBasicAttack() {
  if (player.atkCd > 0 || player.recover > 0 || player.nock || state.phase !== 'playing') return;
  var st = getPlayerStats(), kind = gearKind(), heavy = kind === 'axe' || kind === 'shovel' || kind === 'mace' || kind === 'halberd';
  if (kind === 'barrel') { throwBarrel(); return; }
  player.atkCd = 1 / st.atkSpd;
  player.swingAnim = 0.2;
  startAttack(player.mesh, heavy ? 0.42 : 0.3);
  var baseDmg = st.minDmg + Math.random() * (st.maxDmg - st.minDmg);
  var roll = Math.random(), isCrit = false;
  if (roll < BALANCE.playerBase.missChance) {
    player.recover = BALANCE.playerBase.missRecover;
    player.atkCd = Math.max(player.atkCd, player.recover);
    AudioSys.play('miss', { x: player.x, z: player.z });
    spawnFloatingText(player.x, 2.0, player.z, 'Iska', '');
    return;
  }
  isCrit = roll < BALANCE.playerBase.missChance + st.crit;
  if (isCrit) { baseDmg *= BALANCE.playerBase.critMultiplier; addShake(0.22, Math.sin(player.rotY), Math.cos(player.rotY)); }

  var fx = Math.sin(player.rotY), fz = Math.cos(player.rotY);

  if (kind === 'bow' || kind === 'crossbow') {
    player.nock = { t: kind === 'crossbow' ? 0.16 : 0.26, dmg: baseDmg, crit: isCrit, kind: kind, fan: 0, pierce: 0 };
    startAttack(player.mesh, kind === 'crossbow' ? 0.40 : 0.50);
    return;
  }
  if (kind === 'staff') {
    // Ember Staff Bolt
    AudioSys.play('fire');
    var bolt = buildProjectile('bolt', fx, fz);
    FX.burst(player.x + fx * 0.9, 1.3, player.z + fz * 0.9, PAL.ember, 5, { kind: 0, sp: 1.6, up: 1, g: 0, s: 0.14, life: 0.3 });
    bolt.position.set(player.x + fx * 0.8, 1.1, player.z + fz * 0.8);
    worldGroup.add(bolt);
    state.projectiles.push({
      fromPlayer: true, mesh: bolt,
      x: bolt.position.x, z: bolt.position.z,
      vx: fx * 14.5, vz: fz * 14.5,
      dmg: baseDmg, isCrit: isCrit, life: 1.0
    });
  } else {
    AudioSys.play(heavy ? 'swingAxe' : 'swing');
    slashFx(st.range, heavy || kind === 'candle' ? 1 : 0);
    var range = st.range, hits = 0, knock = kind === 'shovel' ? BALANCE.shovel.knock : 1;
    smashBarrelsNear(player.x + fx * 1.1, player.z + fz * 1.1, 1.5); cutVines(player.x + fx * 1.1, player.z + fz * 1.1, 1.4, kind === 'shovel' || kind === 'candle');
    for (var i = state.enemies.length - 1; i >= 0; i--) {
      var e = state.enemies[i];
      var dx = e.x - player.x, dz = e.z - player.z;
      var dist = Math.hypot(dx, dz);
      if (dist <= range + (e.isBoss ? 0.9 : 0.4)) {
        var dot = (dx * fx + dz * fz) / (dist || 1);
        if (e.hp > 0 && (dot > (kind === 'shovel' ? -0.3 : heavy ? -0.15 : 0.15) || dist < 1.2)) {
          if (kind === 'candle') { e.burnTimer = BALANCE.candle.burnSec; e.burnDps = baseDmg / BALANCE.candle.dps * BALANCE.candle.burn; } // tutuşur
          damageEnemy(e, baseDmg * (kind === 'shovel' ? bluntOf(e) : 1), isCrit, dx / (dist || 1) * knock, dz / (dist || 1) * knock, 0); hits++;
        }
      }
    }
    if (hits && kind === 'shovel') AudioSys.play('clang', { x: player.x + fx, z: player.z + fz });
    train(kind, kind === 'candle' ? hits * 2 : hits);
    if (hits && kind === 'candle') wearCandle();
  }
}

function performSpecial() {
  if (player.held) { if (state.phase === 'playing') dropHeld(); return; }
  if (player.specialCd > 0 || player.nock || state.phase !== 'playing') return;
  var st = getPlayerStats();
  var w = player.weapons[player.activeSlot];
  player.specialCd = w.cd;
  player.specialMaxCd = w.cd;
  var dmg = (st.minDmg + st.maxDmg) * 0.5;
  var fx = Math.sin(player.rotY), fz = Math.cos(player.rotY);

  if (weaponKind(player.activeSlot) === 'bow' || weaponKind(player.activeSlot) === 'crossbow') {
    var rk = weaponKind(player.activeSlot);
    player.nock = { t: rk === 'crossbow' ? 0.18 : 0.30, dmg: dmg * (rk === 'crossbow' ? 1.35 : 1), crit: false, kind: rk, fan: rk === 'bow' ? 1 : 0, pierce: rk === 'crossbow' ? 4 : 0 };
    startAttack(player.mesh, rk === 'crossbow' ? 0.44 : 0.56);
    return;
  }
  if (weaponKind(player.activeSlot) === 'mace') {
    AudioSys.play('bash');
    heroFx.bash = 0.32;
    FX.area('wave', player.x, 0.09, player.z, 3.2, 0.5, PAL.emberLt); addShake(0.28, fx, fz);
    for (var mi = state.enemies.length - 1; mi >= 0; mi--) {
      var me = state.enemies[mi], mdx = me.x - player.x, mdz = me.z - player.z, md = Math.hypot(mdx, mdz);
      if (md < 3.1) { damageEnemy(me, dmg * 1.2, false, (mdx / (md || 1)) * 1.4, (mdz / (md || 1)) * 1.4, 1.5); train('mace', 1); }
    }
  } else if (player.activeSlot === 0) {
    // Kalkan Darbesi
    AudioSys.play('bash');
    heroFx.bash = 0.32;
    FX.area('wave', player.x + fx * 0.6, 0.09, player.z + fz * 0.6, 3.6, 0.5, PAL.emberLt);
    FX.streaks(player.x + fx * 0.9, 1.0, player.z + fz * 0.9, PAL.emberLt, 12, 15, 0.2);
    FX.burst(player.x, 0.2, player.z, PAL.ash, 10, { kind: 2, sp: 5.5, up: 0.5, g: 0, s: 0.5, gr: 1.1, life: 0.5, drag: 5, vr: 1, r: 0.6, al: 0.75 });
    FX.flash(player.x + fx, 1.0, player.z + fz, 7, PAL.emberLt, 1.3, 0.25); addShake(0.26, fx, fz);
    smashBarrelsNear(player.x + fx * 1.4, player.z + fz * 1.4, 2.4); cutVines(player.x + fx * 1.4, player.z + fz * 1.4, 2.2, true);
    for (var i = state.enemies.length - 1; i >= 0; i--) {
      var e = state.enemies[i];
      var dx = e.x - player.x, dz = e.z - player.z;
      var d = Math.hypot(dx, dz);
      if (d < 3.4) { damageEnemy(e, dmg * 1.4, false, (dx / (d || 1)) * 2.5, (dz / (d || 1)) * 2.5, 1.3); train('sword', 1); }
    }
  } else if (weaponKind(player.activeSlot) === 'shovel') {
    shovelBury(dmg, fx, fz);
  } else if (weaponKind(player.activeSlot) === 'halberd') {
    AudioSys.play('swingAxe');
    slashFx(st.range, 1);
    for (var hi = state.enemies.length - 1; hi >= 0; hi--) {
      var he = state.enemies[hi], hdx = he.x - player.x, hdz = he.z - player.z, hd = Math.hypot(hdx, hdz) || 1;
      var hdot = (hdx * fx + hdz * fz) / hd;
      if (he.hp > 0 && hd < st.range + 0.6 && hdot > 0.1) {
        moveWithSlide(he, -hdx / hd * 1.6, -hdz / hd * 1.6, 0.4);
        damageEnemy(he, dmg * 1.35, false, 0, 0, 0.4); train('halberd', 1);
      }
    }
  } else if (player.activeSlot === 1) {
    // Kasırga
    player.whirlwindTimer = 1.5;
    player.whirlwindTick = 0;
    AudioSys.play('swingAxe');
  } else {
    // Alev Halkası
    AudioSys.play('flameRing');
    FX.area('wave', player.x, 0.09, player.z, 4.1, 0.6, PAL.ember);
    for (var fr = 0; fr < 18; fr++) { var fa = fr / 18 * 6.283; FX.spawn({ x: player.x + Math.cos(fa) * 0.8, y: 0.35, z: player.z + Math.sin(fa) * 0.8, vx: Math.cos(fa) * 9, vy: 1.4, vz: Math.sin(fa) * 9, g: -1, s: 0.3, gr: -0.3, rot: fa, vr: 3, k: 0, l: 0.5, L: 0.5, c: fr % 2 ? [1, 0.45, 0.1] : [1, 0.68, 0.25], drag: 3, st: 1, al: 1 }); }
    FX.flash(player.x, 1.0, player.z, 9, PAL.ember, 1.6, 0.4); FX.mark(player.x, player.z, 3.4, 2);
    smashBarrelsNear(player.x, player.z, 3.8); cutVines(player.x, player.z, 3.6, true);
    for (var j = state.enemies.length - 1; j >= 0; j--) {
      var e2 = state.enemies[j];
      var dx2 = e2.x - player.x, dz2 = e2.z - player.z;
      var d2 = Math.hypot(dx2, dz2);
      if (d2 < 3.9) {
        e2.burnTimer = 3.0; e2.burnDps = 9;
        damageEnemy(e2, dmg * 1.5, false, (dx2 / (d2 || 1)) * 2.2, (dz2 / (d2 || 1)) * 2.2, 0); train('staff', 1);
      }
    }
  }
}

// Çubuk, tuş ya da tıklayarak yürünen yön; yoksa yakındaki düşmandan en çok uzaklaştıran açık yön
function dashDirection() {
  if (moveDir.x || moveDir.z) return moveDir;
  var tr = trapAt(player.x, player.z), td = tr && Math.hypot(player.x - tr.x, player.z - tr.z); // tuzaktaysan en yakın kıyıya
  if (tr && td > 0.2 && !isBlocked(player.x + (player.x - tr.x) / td * 2.4, player.z + (player.z - tr.z) / td * 2.4, 0.4)) return { x: (player.x - tr.x) / td, z: (player.z - tr.z) / td };
  var near = state.enemies.filter(function (e) { return e.mesh.visible && !e.dead && Math.hypot(e.x - player.x, e.z - player.z) < 7; });
  var best = { x: Math.sin(player.rotY), z: Math.cos(player.rotY) }, bestS = -1;
  if (near.length) for (var k = 0; k < 16; k++) {
    var x = Math.sin(k * Math.PI / 8), z = Math.cos(k * Math.PI / 8), q = 0, s = 9;
    while (q < 3.2 && !isBlocked(player.x + x * (q + 0.4), player.z + z * (q + 0.4), 0.4)) q += 0.4;
    for (var i = 0; i < near.length; i++) s = Math.min(s, Math.hypot(player.x + x * q - near[i].x, player.z + z * q - near[i].z));
    if (s > bestS + 0.01) { bestS = s; best = { x: x, z: z }; }
  }
  return best;
}

function performDash(dir) {
  if (player.dashCd > 0 || state.phase !== 'playing') return;
  readMoveDir();
  if (!dir || dir.x === undefined) { dir = dashDirection(); if (state.moveTarget && state.moveTarget.enemy) state.moveTarget = null; } // kaçan geri dönüp vurmasın
  var dl = Math.hypot(dir.x, dir.z) || 1; player.rotY = Math.atan2(dir.x, dir.z);
  player.dashCd = BALANCE.playerBase.dashCooldown;
  player.dashTimer = 0.18;
  player.invuln = 0.28;
  player.dashDirX = dir.x / dl;
  player.dashDirZ = dir.z / dl;
  AudioSys.play('dash');
  dashFx();

  if (getPlayerStats().uniques.flame_trail) {
    FX.mark(player.x, player.z, 2.4, 2);
    state.hazards.push({ x: player.x, z: player.z, r: 1.2, dps: 14, life: 2.5 });
  }
}

function usePotion() {
  if (state.phase !== 'playing' || player.potions <= 0 || player.hp >= player.maxHp) return;
  player.potions--;
  var heal = Math.round(player.maxHp * BALANCE.playerBase.potionHealPct);
  player.hp = Math.min(player.maxHp, player.hp + heal);
  spawnFloatingText(player.x, 2.0, player.z, '+' + heal + ' HP', 'heal');
  AudioSys.play('potion');
  FX.burst(player.x, 0.6, player.z, 0x6dffb0, 14, { kind: 0, sp: 0.9, up: 2.4, g: -1, s: 0.11, life: 0.8, r: 0.5 });
  FX.flash(player.x, 1.2, player.z, 5, 0x5dffa0, 0.9, 0.5);
  updateHUD();
}

function switchWeapon(slot) {
  if (slot < 0 || slot > 3) return;
  player.nock = null;
  if (player.held) dropHeld(); // eldeki yere konur
  if (slot !== player.activeSlot && state.phase === 'playing') AudioSys.play('select');
  player.activeSlot = slot;
  paintHeld();
}
// Silah sekmeleri ve özel yetenek butonu eldekini söyler
function paintGear() {
  var slot = player.activeSlot, kind = weaponKind(slot), c = kind === 'shovel' ? BALANCE.shovel : kind === 'mace' ? BALANCE.mace : kind === 'halberd' ? BALANCE.halberd : kind === 'crossbow' ? BALANCE.crossbow : BALANCE.weapons[slot];
  document.getElementById('special-icon').innerHTML = icon(player.held ? 'drop' : c.icon);
  document.getElementById('special-label').textContent = player.held ? 'BIRAK' : c.spLabel;
  var tabs = document.querySelectorAll('.w-tab');
  for (var i = 0; i < tabs.length; i++) {
    tabs[i].classList.toggle('active', !player.held && parseInt(tabs[i].dataset.slot, 10) === slot);
  }
  var k0 = weaponKind(0), k1 = weaponKind(1);
  tabs[0].querySelector('span').textContent = k0 === 'mace' ? 'Gürz' : 'Kılıç'; tabs[0].setAttribute('aria-label', k0 === 'mace' ? 'Gürz' : 'Kılıç');
  tabs[1].querySelector('use').setAttribute('href', k1 === 'shovel' ? '#i-shovel' : '#i-axe');
  tabs[1].querySelector('span').textContent = k1 === 'shovel' ? 'Kürek' : k1 === 'halberd' ? 'Teber' : 'Balta'; tabs[1].setAttribute('aria-label', tabs[1].querySelector('span').textContent);
  var k3 = weaponKind(3);
  if (tabs[3]) { tabs[3].querySelector('use').setAttribute('href', k3 === 'crossbow' ? '#i-crossbow' : '#i-bow'); tabs[3].querySelector('span').textContent = k3 === 'crossbow' ? 'Arbalet' : 'Yay'; tabs[3].setAttribute('aria-label', tabs[3].querySelector('span').textContent); }
}

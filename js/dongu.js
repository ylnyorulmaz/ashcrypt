'use strict';

/* =========================================================
   14. MAIN UPDATE & ANIMATION LOOP
   ========================================================= */
var lastTime = performance.now();
var minimapAccum = 0, lastRaw = lastTime;

// Bir düşmanın bir karesi
function stepEnemy(e, dt, st, mutSpd) {
  if (!isFinite(e.x + e.z + e.hp)) throw new Error('Düşmanın yeri ya da canı sayı değil');
  var vis = hasLineOfSight(player.x, player.z, e.x, e.z, st.torchRadius);
  e.mesh.visible = vis;
  if (vis) {
    var nd = Math.hypot(e.x - player.x, e.z - player.z), at = e.act;
    e.mesh.position.set(e.x, (e.hop || 0) - (e.rise || 0) * 1.9, e.z); e.near = lerp(e.near || 0, nd < e.aggroRange ? 1 : 0, Math.min(1, dt * 3));
    animRig(e.mesh, e.x, e.z, dt, state.time, { fuse: e.fuseTimer > 0 ? 1 - e.fuseTimer / e.fuseDur : 0, near: e.near, wail: at && at.raise && !at.done, open: at || e.stun > 0 });
    if (e.elite) eliteGlow(e, dt);
    if (e.type === 'bone_archer') e.mesh.userData.rig.mat.uniforms.uEm.value = at && !at.done ? Math.min(1, at.t / at.wind * 1.6) : 0; // kirişteki ok ucu karanlıkta görünür
  }

  if (e.burnTimer > 0) {
    e.burnTimer -= dt;
    rawDamage(e, e.burnDps * dt);
    if (e.dead) return;
  }
  // Şişkinin fitili sersemlese de görüşten çıksa da işler; halka hep bedenin altında
  if (e.fuseTimer > 0) {
    e.fuseTimer -= dt; moveMark(e.fuseMark, e.x, e.z);
    if (e.fuseTimer <= 0) { e.burst = true; killEnemy(e); return; }
  }
  if (e.rise > 0) e.rise = Math.max(0, e.rise - dt / 0.7);
  if (e.stun > 0) { e.stun -= dt; cancelAttack(e); return; }

  var edx = player.x - e.x, edz = player.z - e.z;
  var dist = Math.hypot(edx, edz) || 0.01; edx /= dist; edz /= dist;

  if (e === state.boss && vis) {
    document.getElementById('boss-bar-wrap').style.display = 'block';
    document.getElementById('boss-hp-num').textContent = Math.max(0, Math.ceil(e.hp)) + ' / ' + e.maxHp;
    document.getElementById('boss-hp-fill').style.width = Math.max(0, (e.hp / e.maxHp) * 100) + '%';
    if (e.phase === 2) {
      var emRing = e.mesh.getObjectByName('bossEmbers');
      if (emRing) { emRing.visible = true; emRing.rotation.y += dt * 3.2; }
    }
  }

  // Köşeyi dönünce hemen unutmaz: son görüşten sonra HUNT_SEC boyunca peşinden gelir
  if (vis && dist <= e.aggroRange) e.hunt = HUNT_SEC; else e.hunt -= dt;
  if (e.act) stepAttack(e, dt);
  else if (e.hunt > 0) {
    e.rotY = Math.atan2(edx, edz);
    if (e.cd > 0) e.cd -= dt * (e.isBoss && e.phase === 2 ? 1.5 : 1.0);
    var spd = e.moveSpeed * mutSpd * (e.mired || 1);
    if (e.type === 'bloat_zombie') zombieAI(e, dist, spd, dt);
    else if (e.type === 'bone_archer') archerAI(e, dist, edx, edz, vis, spd, dt);
    else if (e.type === 'crawler') crawlerAI(e, dist, edx, edz, vis, spd, dt);
    else if (e.type === 'lid_bearer') lidAI(e, dist, edx, edz, vis, spd, dt);
    else if (e.type === 'mourner') mournerAI(e, dist, edx, edz, vis, spd, dt);
    else if (e.isBoss) bossAI(e, dist, edx, edz, vis, spd, dt);
    else if (e.type === 'rag_runner') ragAI(e, dist, edx, edz, vis, spd, dt);
    else skeletonAI(e, dist, edx, edz, vis, spd, dt);
  }
  if (e.isBoss && !e.hop && dist < 1.4 && player.dashTimer <= 0) moveWithSlide(player, edx * (1.4 - dist) * Math.min(1, dt * 10), edz * (1.4 - dist) * Math.min(1, dt * 10), 0.42); // gardiyanın içinden yürünmez
  e.mesh.rotation.y = e.rotY;
  e.mesh.position.set(e.x, e.hop || 0, e.z);
}

// Mermi bir şeye değdiyse ya da ömrü bittiyse true
function stepProjectile(pr, dt) {
  pr.life -= dt;
  pr.x += pr.vx * dt;
  pr.z += pr.vz * dt;
  pr.mesh.position.set(pr.x, 1.1, pr.z);
  trailProjectile(pr, dt);
  var hit = pr.life <= 0 || isBlocked(pr.x, pr.z, 0.2);

  if (!hit && pr.fromPlayer) {
    if (!pr.barrel) { smashBarrelsNear(pr.x, pr.z, 0.9); if (!pr.cut) { var vn = trapAt(pr.x, pr.z); if (vn && vn.kind === 'vine') { pr.cut = 1; cutVine(vn, 1); } } } // köz sarmaşığı yakar, sönmez
    for (var pe = state.enemies.length - 1; pe >= 0; pe--) {
      var te = state.enemies[pe];
      if (te.dead) continue;
      if (Math.hypot(te.x - pr.x, te.z - pr.z) < (te.isBoss ? 1.1 : 0.65)) {
        if (pr.struck && pr.struck.indexOf(te) !== -1) continue;
        if (!pr.barrel) { damageEnemy(te, pr.dmg, pr.isCrit, pr.vx * (pr.knock || 0.05), pr.vz * (pr.knock || 0.05), 0); train(pr.skill || 'staff', 1); }
        if (pr.pierce > 0) { pr.pierce--; (pr.struck || (pr.struck = [])).push(te); }
        else { hit = true; break; }
      }
    }
  } else if (!hit && !pr.fromPlayer) {
    if (Math.hypot(player.x - pr.x, player.z - pr.z) < 0.65) {
      damagePlayer(pr.dmg, pr.by);
      hit = true;
    }
  }
  if (hit) { if (pr.barrel) barrelHit(pr); else { projectileHitFx(pr); var pk = pr.mesh.userData.kind; AudioSys.play(pk === 'arrow' || pk === 'shaft' || pk === 'quarrel' ? 'arrowHit' : 'boltHit', { x: pr.x, z: pr.z }); } }
  return hit;
}
function stepProjectiles(dt) {
  for (var pi = state.projectiles.length - 1; pi >= 0; pi--) {
    var pr = state.projectiles[pi], hit = true; // hata veren mermi de söner
    try { hit = stepProjectile(pr, dt); } catch (err) { LOG.error('mermi', 'Karede hata', err); }
    if (hit) { worldGroup.remove(pr.mesh); state.projectiles.splice(pi, 1); }
  }
}

// Alev izi
function stepHazards(dt) {
  for (var hi = state.hazards.length - 1; hi >= 0; hi--) {
    var hz = state.hazards[hi];
    hz.life -= dt;
    for (var he = state.enemies.length - 1; he >= 0; he--) {
      var hen = state.enemies[he];
      if (Math.hypot(hen.x - hz.x, hen.z - hz.z) < hz.r) {
        rawDamage(hen, hz.dps * dt);
      }
    }
    if (hz.life <= 0) state.hazards.splice(hi, 1);
  }
}

// Yerdeki eşyalar ve sunaklar: görünürlük, salınma
function stepThings(dt, st) {
  for (var li = 0; li < state.loots.length; li++) {
    var lt = state.loots[li];
    lt.mesh.visible = hasLineOfSight(player.x, player.z, lt.x, lt.z, st.torchRadius);
    var li3 = lt.mesh.getObjectByName('item'); li3.rotation.y += dt * 1.6; li3.position.y = 0.85 + Math.sin(state.time * 2.4 + li) * 0.08;
  }
  for (var shi = 0; shi < state.shrines.length; shi++) {
    var sg = state.shrines[shi].mesh.getObjectByName('shrineGem');
    if (sg && state.shrines[shi].type === 'eye') sg.rotation.set(0.55 + Math.sin(state.time * 0.9) * 0.12, Math.atan2(player.x - state.shrines[shi].x, player.z - state.shrines[shi].z) - 0.62, 0, 'YXZ'); // göz seni izler
  }
}

function updatePlaying(dt) {
  if (state.hitStop > 0) {
    state.hitStop -= dt;
    return;
  }
  if (!isFinite(player.x + player.z + player.hp)) throw new Error('Oyuncunun yeri ya da canı sayı değil');
  state.time += dt;
  if (state.sessionLimit) {
    state.sessionTime = (state.sessionTime || 0) + dt;
    if (!state.timeAsked && state.sessionTime >= state.sessionLimit) { openBell(); return; }
  }

  if (player.atkCd > 0) player.atkCd -= dt;
  if (player.recover > 0) player.recover -= dt;
  if (player.specialCd > 0) player.specialCd -= dt;
  if (player.dashCd > 0) player.dashCd -= dt;
  if (player.invuln > 0) player.invuln -= dt;
  if (player.shrineDmgBuff > 0) player.shrineDmgBuff -= dt;
  if (player.shrineVisBuff > 0) player.shrineVisBuff -= dt;

  var cdSpEl = document.getElementById('cd-special');
  var cdDashEl = document.getElementById('cd-dash');
  if (cdSpEl) cdSpEl.style.height = Math.max(0, (player.specialCd / (player.specialMaxCd || 1)) * 100) + '%';
  if (cdDashEl) cdDashEl.style.height = Math.max(0, (player.dashCd / BALANCE.playerBase.dashCooldown) * 100) + '%';

  var comboBox = document.getElementById('combo-box');
  if (state.combo > 0 && state.comboTimer > 0) {
    state.comboTimer -= dt;
    comboBox.style.display = state.combo > 1 ? 'block' : 'none'; // ilk ölüm seriyi başlatır, kutu ikincide görünür
    document.getElementById('combo-text').textContent = state.combo + 'x SERİ!';
    document.getElementById('combo-sub').textContent = '+%' + Math.min(150, state.combo * 10) + ' Altın';
    document.getElementById('combo-fill').style.width = Math.max(0, (state.comboTimer / 4.0) * 100) + '%';
  } else {
    state.combo = 0;
    comboBox.style.display = 'none';
  }

  var st = getPlayerStats();

  // Player Movement:
  // - Touch joystick (mobile only)
  // - WASD / Arrow keys (cancels click-to-move)
  // - Desktop Diablo Click-to-Move / Click-to-Attack (single = walk, double = sprint)
  var mx = 0, mz = 0, hasManualKeys = keysHeld();
  if ((joy.active && (joy.dx !== 0 || joy.dy !== 0)) || hasManualKeys) {
    control = joy.active ? 'touch' : 'keys';
    state.moveTarget = null;
    if (state.moveMarker) state.moveMarker.visible = false;
    readMoveDir(); mx = moveDir.x; mz = moveDir.z;
  }

  if (mx !== 0 || mz !== 0) {
    player.rotY = Math.atan2(mx, mz);
  }

  // Desktop Click-to-Move / Click-to-Engage handling
  var clickSprintMult = 1.0;
  var clickAttackTarget = null;
  if (state.moveTarget && !hasManualKeys && !joy.active) {
    var mt = state.moveTarget;
    var tx = mt.enemy ? mt.enemy.x : (mt.barrel ? mt.barrel.x : mt.x);
    var tz = mt.enemy ? mt.enemy.z : (mt.barrel ? mt.barrel.z : mt.z);
    if ((mt.enemy || mt.barrel) && (mt.enemy || mt.barrel).hp <= 0) {
      state.moveTarget = null;
      if (state.moveMarker) state.moveMarker.visible = false;
    } else {
      var tdx = tx - player.x, tdz = tz - player.z;
      var tdist = Math.hypot(tdx, tdz);
      var engageRange = mt.barrel && isWood(mt.barrel) && !player.held ? 1.6 : (mt.enemy || mt.barrel) ? (st.range + (mt.enemy && mt.enemy.isBoss ? 0.75 : 0.25)) : 0.35;
      if (tdist > engageRange) {
        var wp = pathStep(mt, tx, tz, dt);
        var wdx = wp.x - player.x, wdz = wp.z - player.z, wd = Math.hypot(wdx, wdz) || 1;
        mx = wdx / wd;
        mz = wdz / wd;
        player.rotY = Math.atan2(mx, mz);
        if (mt.sprint) clickSprintMult = 1.48;
      } else {
        if (mt.enemy || mt.barrel) {
          player.rotY = Math.atan2(tdx, tdz);
          clickAttackTarget = mt.enemy || mt.barrel;
        } else {
          state.moveTarget = null;
          if (state.moveMarker) state.moveMarker.visible = false;
        }
      }
    }
  }

  // Dokunmada ve WASD'de menzildeki düşmana kendiliğinden, farede yalnız tıklanana vurur
  var bestTarget = null;
  var bestTargetDist = st.range + 0.5;
  for (var ae = 0; ae < state.enemies.length; ae++) {
    var en = state.enemies[ae];
    if (!en.mesh.visible || en.hp <= 0) continue;
    var ed = Math.hypot(en.x - player.x, en.z - player.z);
    var effRange = st.range + (en.isBoss ? 0.85 : 0.35);
    if (en === focusEnemy && ed <= effRange) ed = -1; // WASD ile yürürken tıklanan düşman önce
    if (ed <= effRange && ed < bestTargetDist) {
      bestTargetDist = ed;
      bestTarget = en;
    }
  }
  var targetBarrel = null;
  if (!bestTarget && gearKind() !== 'staff' && gearKind() !== 'bow' && gearKind() !== 'crossbow' && gearKind() !== 'barrel') {
    for (var bi = 0; bi < state.barrels.length; bi++) {
      var br = state.barrels[bi];
      if (!isWood(br) && Math.hypot(br.x - player.x, br.z - player.z) < st.range) { // fıçı kendiliğinden kırılmaz, kaldırılsın diye durur
        targetBarrel = br; break;
      }
    }
  }

  // Ayağına dolanan sarmaşık: vuracak başka bir şey yoksa ona vurur
  if (!bestTarget && !targetBarrel && grip.on && grip.on.kind === 'vine' && gearKind() !== 'barrel') targetBarrel = grip.on;

  var lockedTarget = (control !== 'mouse')
    ? (bestTarget || targetBarrel)
    : (clickAttackTarget && clickAttackTarget.hp > 0 ? clickAttackTarget : null);

  if (state.targetRingMesh) {
    if (lockedTarget) {
      state.targetRingMesh.visible = true;
      state.targetRingMesh.position.set(lockedTarget.x, 0.06, lockedTarget.z);
      var tScale = lockedTarget.isBoss ? 1.55 : 1.0;
      state.targetRingMesh.scale.set(tScale, 1, tScale);
      state.targetRingMesh.rotation.y += dt * 2.5;
    } else {
      state.targetRingMesh.visible = false;
    }
  }

  if (lockedTarget && player.dashTimer <= 0) {
    player.rotY = Math.atan2(lockedTarget.x - player.x, lockedTarget.z - player.z);
    if (!player.held && isWood(lockedTarget)) { state.moveTarget = null; takeTool(lockedTarget); } // tıklanan fıçı kırılmaz, kaldırılır
    else performBasicAttack();
  }

  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    moveWithSlide(player, player.dashDirX * 18 * dt, player.dashDirZ * 18 * dt, 0.4);
    smashBarrelsNear(player.x, player.z, 1.2);
  } else if (mx !== 0 || mz !== 0) {
    var walk = st.moveSpeed * clickSprintMult * mireOf(player.x, player.z) * dt;
    moveWithSlide(player, mx * walk, mz * walk, 0.42);
  }

  // Whirlwind active
  if (player.whirlwindTimer > 0) {
    player.whirlwindTimer -= dt;
    player.whirlwindTick -= dt;
    player.mesh.rotation.y += dt * 16;
    whirlFx(dt);
    if (player.whirlwindTick <= 0) {
      player.whirlwindTick = 0.25;
      AudioSys.play('spin');
      smashBarrelsNear(player.x, player.z, 2.8); cutVines(player.x, player.z, 2.6);
      var wDmg = (st.minDmg + st.maxDmg) * 0.35;
      for (var wi = state.enemies.length - 1; wi >= 0; wi--) {
        var we = state.enemies[wi];
        if (Math.hypot(we.x - player.x, we.z - player.z) < 2.9) {
          damageEnemy(we, wDmg, false, 0, 0, 0); train('axe', 0.5);
        }
      }
    }
  } else {
    player.mesh.rotation.y = player.rotY;
  }

  // Hero animations
  player.mesh.position.set(player.x, 0, player.z);
  if (state.rangeRingMesh) state.rangeRingMesh.position.set(player.x, 0.05, player.z);
  if (player.swingAnim > 0) player.swingAnim -= dt;
  if (heroFx.bash > 0) heroFx.bash -= dt;
  animRig(player.mesh, player.x, player.z, dt, state.time, { spin: player.whirlwindTimer > 0, bash: heroFx.bash, dash: player.dashTimer > 0 });

  processDeaths();

  // Update Enemies & Boss AI
  var mutSpd = state.mutator === 'blood_haste' ? curseMods(state.floor).haste : 1.0;
  for (var ei = state.enemies.length - 1; ei >= 0; ei--) {
    var e = state.enemies[ei]; if (e.dead) continue;
    try { stepEnemy(e, dt, st, mutSpd); if (e.bad) e.bad = 0; } catch (err) { // bir düşmanın hatası öbürlerini ve oyuncuyu dondurmasın
      LOG.error('düşman', 'Karede hata: ' + e.type, err);
      e.bad = (e.bad || 0) + 1; if (e.bad > 5) { LOG.warn('düşman', 'Koşudan çıkarıldı: ' + e.type); dropEnemy(e); }
    }
  }
  guard('pusu', stepRisers, dt);
  guard('düşman', separateEnemies, dt);
  processDeaths();

  guard('atış', stepNock, dt);
  guard('mermi', stepProjectiles, dt);
  guard('iz', stepHazards, dt);
  guard('tuzak', stepTraps, dt);
  guard('lanet', stepCurse, dt);
  processDeaths();
  guard('eşya', stepThings, dt, st);
  guard('kart', updateInteractCard);

  // Camera Follow + Directional Shake
  var sx = 0, sz = 0;
  if (state.shakeMag > 0.01) {
    sx = (Math.random() - 0.5) * state.shakeMag;
    sz = (Math.random() - 0.5) * state.shakeMag;
    state.shakeMag *= Math.pow(0.05, dt);
  }
  stepCamLook(dt);
  placePlayCamera(sx, sz);
  guard('görsel', ART.frame, dt, st.torchRadius);

  minimapAccum += dt;
  if (minimapAccum > 0.12) { minimapAccum = 0; guard('harita', updateMinimap); guard('hedef', updateGoal); guard('kat', checkExit); }
}

// Müziğe durumu bildirir: yakındaki uyanık düşman, gardiyan, en yakın ateş, can
var fireNear = 0, fireT = 0, dark = { t: 2, keys: 1, walk: 0, hush: 0, was: 0 };
function audioFrame(dt) {
  var play = state.phase === 'playing', n = 0, boss = 0;
  if (play) for (var i = 0; i < state.enemies.length; i++) { var e = state.enemies[i]; if (!e.mesh.visible || e.dead) continue; var d = Math.hypot(e.x - player.x, e.z - player.z); if (e.isBoss && d < 15) boss = e.phase || 1; else if (d < e.aggroRange) n++; }
  if ((fireT -= dt) <= 0) { fireT = 0.3; var m = 99; for (var j = 0; j < flames.list.length; j++) { var f = flames.list[j]; if (f.s > 0.5) m = Math.min(m, Math.hypot(f.x - player.x, f.z - player.z)); } fireNear = Math.max(0, 1 - m / 8); }
  if (play) {
    var R = U.uTorch.value.w * 0.62, near = null, nd = 14;
    for (i = 0; i < state.enemies.length; i++) { e = state.enemies[i]; if (e.dead) continue; d = Math.hypot(e.x - player.x, e.z - player.z); if (e === state.boss) { if (d < 20 && !ART.awake && (dark.keys -= dt) <= 0) { dark.keys = 2.4 + artRnd() * 2.6; AudioSys.play(artRnd() < 0.6 ? 'keys' : 'chainDrag', { x: e.x, z: e.z, gain: 1.5, wet: 1.6 }); } } else if (d > R && d < nd) { nd = d; near = e; } }
    if (near && (dark.t -= dt) <= 0) { dark.t = 0.9 + (nd / 14) * 1.6 + artRnd() * 1.2; AudioSys.play(artRnd() < 0.36 ? 'breath' : 'scuff', { x: near.x, z: near.z, gain: 1.7, wet: 1.5 }); }
    var sp0 = player.mesh.userData.rig.spd; if (sp0 > 3) dark.walk += dt; else if (sp0 < 0.6) { if (dark.walk > 1.2 && artRnd() < 0.45) setTimeout(function () { AudioSys.play('step', { x: player.x - Math.sin(player.rotY) * 5, z: player.z - Math.cos(player.rotY) * 5, gain: 1.25, rate: 0.84, wet: 2.4 }); }, 330); dark.walk = 0; }
    if (ART.awake > 0 && !dark.was) { AudioSys.play('snuff', {}); dark.hush = 2.3; } dark.was = ART.awake > 0; dark.hush -= dt; if (dark.hush > 0) boss = 0;
  }
  AudioSys.tick(dt, { fear: U.uFear.value, hush: play ? dark.hush : 0, danger: play ? Math.min(1, n * 0.3) : 0, boss: play ? boss : 0, fire: fireNear, low: play && player.hp < player.maxHp * 0.3, floor: state.floor || 1, quiet: state.phase === 'menu', duck: state.phase === 'paused' || state.phase === 'gameover' || state.phase === 'mutator' });
}

function animate(now) {
  requestAnimationFrame(animate);
  if (!now) now = performance.now();
  var dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (now - lastRaw > 1500 && state.phase === 'playing') LOG.warn('kare', 'Oyun bir saniyeden uzun takıldı');
  if (state.phase === 'playing') {
    if (guard('oyun', updatePlaying, dt) >= FAULT_FRAMES) broke('oyun');
    watchFrameTime(now - lastRaw);
  } else if (state.phase === 'menu') {
    guard('menü', titleFrame, dt, now);
  } else if (state.phase === 'gameover') {
    guard('bitiş', endFrame, dt);
  }
  lastRaw = now;
  if (!faults.oyun) guard('kayıt', saveTick, dt); // bozuk karenin durumu sağlam kaydın üstüne yazılmasın
  if (!audioOff && guard('ses', audioFrame, dt) >= FAULT_FRAMES) { audioOff = true; LOG.warn('ses', 'Müzik kapatıldı'); }
  if (guard('çizim', drawFrame, dt) === FAULT_FRAMES) broke('çizim');
}
var FAULT_FRAMES = 30, audioOff = false; // üst üste bu kadar kare bozulursa koşu durur
function drawFrame(dt) {
  POST.comp.uniforms.hurt.value = hurtLevel(dt);
  renderer.info.reset();
  POST.render();
}
document.addEventListener('visibilitychange', function () { lastRaw = performance.now(); }); // arka planda geçen süre takılma sayılmaz

window.addEventListener('resize', updateCameraProjection);

// Tarayıcı kuralı: ses ilk dokunuşta açılır
window.addEventListener('pointerdown', function () { AudioSys.start(); });
window.addEventListener('keydown', function () { AudioSys.start(); });
document.addEventListener('pointerover', function (e) { var c = e.pointerType === 'mouse' && e.target.closest && e.target.closest('.choice-card, .primary-btn'); if (c && !c.contains(e.relatedTarget)) AudioSys.play('ka', { gain: 0.5 }); });

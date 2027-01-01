'use strict';

/* =========================================================
   8. ENEMIES, BOSS & LOOT GENERATION
   ========================================================= */
// big: iri düşman ayarı ({ hp, dmg, size, windMult, glow }); merdiven bekçisi ve seçkin bununla kurulur
function spawnEnemy(type, x, z, big) {
  var cfg = BALANCE.enemies[type], B = big || { hp: 1, dmg: 1, size: 1, windMult: 1 };
  var hp = Math.round(cfg.hp * state.plan.hp * B.hp * (state.mutator === 'long_flame' ? curseMods(state.floor).flameHp : 1));
  var mesh = buildEnemyMesh(type, B.size, B.glow);
  mesh.position.set(x, 0, z);
  worldGroup.add(mesh);

  var e = {
    type: type, isBoss: false, name: cfg.name,
    x: x, z: z, rotY: 0,
    hp: hp, maxHp: hp,
    damage: Math.round(cfg.damage * state.plan.dmg * B.dmg),
    size: B.size, windMult: B.windMult,
    moveSpeed: cfg.moveSpeed, radius: (type === 'bloat_zombie' || type === 'lid_bearer' ? 0.55 : 0.45) * B.size,
    aggroRange: cfg.aggroRange,
    attackRange: cfg.attackRange || cfg.triggerRange,
    cd: 0.4 + Math.random() * 0.6,
    stun: 0, burnTimer: 0, burnDps: 0,
    fuseTimer: -1, act: null, hunt: 0,
    mesh: mesh
  };
  state.enemies.push(e);
  return e;
}

// Seçkin: iri, dayanıklı ve türünün saldırısını iki kat yapan düşman. Her zaman eşya düşürür.
function spawnMaybeElite(type, x, z) {
  if (Math.random() >= (state.plan.elite || 0)) return spawnEnemy(type, x, z);
  var e = spawnEnemy(type, x, z, BALANCE.elite);
  e.elite = true; e.name = 'Seçkin ' + e.name;
  if (type === 'bloat_zombie') e.blast = BALANCE.enemies.bloat_zombie.explosionRadius * 1.3;
  return e;
}

// Topraktan çıkış: önce yerde halka yanar, süre dolunca ölü oradan doğrulur. Halkada duran hafif hasar alır.
function riseLater(type, x, z, sec, list) {
  addTelegraph(x, z, 1.1, sec);
  state.risers.push({ type: type, x: x, z: z, t: sec, list: list });
}
function riseNow(type, x, z, maybeElite) {
  var e = maybeElite ? spawnMaybeElite(type, x, z) : spawnEnemy(type, x, z);
  e.rise = 1; e.stun = 0.7; e.hunt = HUNT_SEC; e.rotY = Math.atan2(player.x - x, player.z - z);
  AudioSys.play('rise', { x: x, z: z });
  FX.burst(x, 0.1, z, PAL.ash, 14, { kind: 2, sp: 2.6, up: 1.6, g: 0, s: 0.5, gr: 0.8, life: 0.8, drag: 2.5, vr: 1, r: 0.8, al: 0.8 });
  FX.burst(x, 0.2, z, PAL.stoneLt, 8, { sp: 2.4, s: 0.2, life: 0.7 });
  if (Math.hypot(player.x - x, player.z - z) < 1.1) damagePlayer(Math.round(BALANCE.ambush.damage * state.plan.dmg), 'Topraktan çıkan bir el');
  updateHUD();
  return e;
}
function stepRisers(dt) {
  for (var i = state.risers.length - 1; i >= 0; i--) {
    var q = state.risers[i]; q.t -= dt; if (q.t > 0) continue;
    state.risers.splice(i, 1); q.list.push(riseNow(q.type, q.x, q.z, true));
  }
  // Pusu: oda boş görünür, içine girince toprak kıpırdar. Hepsi düşünce ortada eşya kalır.
  var A = state.ambush; if (!A) return;
  var rm = A.room, x0 = (rm.x + 0.6) * TILE_SIZE, z0 = (rm.z + 0.6) * TILE_SIZE, x1 = (rm.x + rm.w - 1.6) * TILE_SIZE, z1 = (rm.z + rm.h - 1.6) * TILE_SIZE;
  if (!A.list) {
    if (player.x < x0 || player.x > x1 || player.z < z0 || player.z > z1) return;
    var n = state.plan.count[1] + BALANCE.ambush.extra, a0 = Math.random() * 6.283; A.list = [];
    for (var k = 0; k < n; k++) {
      for (var t = 0; t < 8; t++) { // oyuncunun çevresine dağılır, dibine değil
        var a = a0 + (k + (t % 2 ? -1 : 1) * t * 0.13) / n * 6.283, d = 3.0 + Math.random() * 2.2 - t * 0.12, x = player.x + Math.cos(a) * d, z = player.z + Math.sin(a) * d;
        if (!isBlocked(x, z, 0.5) && walkClear(player.x, player.z, x, z, 0.1)) { riseLater(pickType(state.plan.mix), x, z, BALANCE.ambush.warnSec + k * BALANCE.ambush.stepSec, A.list); break; }
      }
    }
    showBanner('Yer kıpırdıyor.'); AudioSys.play('stir', { x: player.x, z: player.z }); addShake(0.18, 1, 0);
  } else if (!state.risers.length && A.list.every(function (e) { return e.dead; })) {
    state.ambush = null; spawnLoot(rm.cx * TILE_SIZE, rm.cz * TILE_SIZE, Math.random() < 0.5);
  }
}

// Gardiyanın olmadığı katlarda merdiveni tutan iri düşman
function spawnKeeper(type, x, z) {
  var e = spawnEnemy(type, x, z, BALANCE.keeper);
  e.keeper = true; e.name = BALANCE.enemies[type].name + ' Bekçi';
  state.boss = e;
}

function spawnBoss(x, z) {
  var cfg = BALANCE.boss;
  var mesh = buildEnemyMesh('crypt_warden');
  mesh.position.set(x, 0, z);
  worldGroup.add(mesh);

  var boss = {
    type: 'crypt_warden', isBoss: true, name: cfg.name,
    x: x, z: z, rotY: 0,
    hp: Math.round(cfg.hp * state.plan.hp * (state.mutator === 'long_flame' ? curseMods(state.floor).flameHp : 1)), maxHp: Math.round(cfg.hp * state.plan.hp * (state.mutator === 'long_flame' ? curseMods(state.floor).flameHp : 1)),
    damage: Math.round(24 * state.plan.dmg),
    moveSpeed: cfg.moveSpeed,
    aggroRange: cfg.aggroRange,
    phase: 1, cd: 0.8, stun: 0, burnTimer: 0, burnDps: 0,
    radius: 1.1, act: null, hunt: 0,
    mesh: mesh
  };
  state.enemies.push(boss);
  state.boss = boss;
}

var HUNT_SEC = 4;

/* ---------- Saldırı: kalkış → vuruş → dinlenme ----------
   Düşmanlar ve gardiyan aynı yapıyı kullanır. Süreler oyun saatinde akar, duraklatınca durur.
   Saldıran yürümez. Yerdeki işaret bedenle birlikte gider ve vuruş yalnız işaretin içine değer.
   o: { wind, rest, gap, dx, dz, strike(e, a), during(e, a, dt), after(e, a, dt) } */
function beginAttack(e, o) {
  var r = e.mesh.userData.rig; r.side = -r.side;
  o.t = 0; o.marks = o.marks || []; e.act = o;
}
function ringMark(e, a, off, radius) { // bedenin önünde, vuruşun değeceği halka
  a.marks = [{ fx: addTelegraph(e.x + a.dx * off, e.z + a.dz * off, radius, a.wind), off: off }]; a.radius = radius;
}
function aimMark(e, dx, dz, dur, max, width) { // merminin ya da atılmanın gideceği çizgi
  var len = 1.5; while (len < (max || 10) && !isBlocked(e.x + dx * len, e.z + dz * len, 0.2)) len += 0.5;
  var m = { fx: FX.area('aim', e.x, 0.06, e.z, width || 0.42, dur, 0xff3322) }; m.fx.m.scale.z = len / 2; pointAim(e, m, dx, dz); return m;
}
function moveMark(fx, x, z) { if (fx.l > 0) { fx.m.position.x = x; fx.m.position.z = z; } } // süresi dolan işaretin ağı başka işarete verilmiş olabilir
function pointAim(e, m, dx, dz) { var h = m.fx.m.scale.z; if (m.fx.l > 0) m.fx.m.rotation.y = Math.atan2(dx, dz); moveMark(m.fx, e.x + dx * h, e.z + dz * h); }
function strikeHits(e, a) { var off = a.marks[0].off; return Math.hypot(player.x - e.x - a.dx * off, player.z - e.z - a.dz * off) < a.radius && walkClear(e.x, e.z, player.x, player.z, 0.05); }
function cancelAttack(e) {
  if (!e.act) return;
  e.act.marks.forEach(function (m) { m.fx.l = 0; });
  e.act = null; e.hop = 0; e.mesh.userData.rig.atk = 0; if (!e.isBoss) e.mesh.userData.rig.mat.uniforms.uHeat.value = 0;
}
function stepAttack(e, dt) {
  var a = e.act, r = e.mesh.userData.rig, k; a.t += dt;
  if (a.t < a.wind) {
    if (a.during) a.during(e, a, dt);
    a.marks.forEach(function (m) { if (m.off !== undefined) moveMark(m.fx, e.x + a.dx * m.off, e.z + a.dz * m.off); });
  } else if (!a.done) { a.done = true; a.strike(e, a); }
  if (a.done && a.after) a.after(e, a, dt);
  // Beden saldırıyı anlatır: kalkışın çoğunda silah geride bekler, gözler kızarır, vuruş anında iner
  k = a.t < a.wind ? 0.28 * Math.min(1, a.t / a.wind / 0.55) + 0.17 * Math.max(0, a.t / a.wind - 0.85) / 0.15 : 0.45 + 0.55 * Math.min(1, (a.t - a.wind) / a.rest);
  r.atkDur = 1; r.atk = Math.max(0.001, 1 - k) + dt;
  if (!e.isBoss) r.mat.uniforms.uHeat.value = a.done ? Math.max(0, 1 - (a.t - a.wind) * 5) : Math.min(1, a.t / a.wind * 2.5);
  if (a.t >= a.wind + a.rest) { cancelAttack(e); e.cd = a.gap; }
}

function lightFuse(e, sec) {
  e.fuseTimer = e.fuseDur = sec;
  e.fuseMark = addTelegraph(e.x, e.z, e.blast || BALANCE.enemies.bloat_zombie.explosionRadius, sec, 0xff2211);
  AudioSys.play('fuse', { x: e.x, z: e.z, rate: 0.95 / sec });
}

/* ---------- Yürüyüş: duvar ve sütun dolaşan takip ---------- */
function stepAround(e, dx, dz, r) {
  var x = e.x, z = e.z, l = Math.hypot(dx, dz), side = e.side || 1;
  moveWithSlide(e, dx, dz, r);
  if (l < 1e-5 || Math.hypot(e.x - x, e.z - z) > l * 0.35) return;
  var turns = [0.8 * side, 1.45 * side, -0.8 * side, -1.45 * side]; // dayandı: yana dön, tarafını koru ki titremesin
  for (var i = 0; i < 4; i++) {
    var c = Math.cos(turns[i]), s = Math.sin(turns[i]); e.x = x; e.z = z;
    moveWithSlide(e, dx * c - dz * s, dx * s + dz * c, r);
    if (Math.hypot(e.x - x, e.z - z) > l * 0.5) { e.side = turns[i] > 0 ? 1 : -1; return; }
  }
}
function chase(e, spd, r, dt) {
  e.pathT = (e.pathT || 0) - dt;
  if (e.pathT <= 0 || e.way && Math.hypot(e.way.x - e.x, e.way.z - e.z) < 0.3) {
    e.pathT = 0.25;
    e.way = walkClear(e.x, e.z, player.x, player.z, 0.42) ? null : farthestClear(e, findPath(e.x, e.z, player.x, player.z));
  }
  var w = e.way || player, dx = w.x - e.x, dz = w.z - e.z, d = Math.hypot(dx, dz) || 1;
  e.rotY = Math.atan2(dx, dz);
  stepAround(e, dx / d * spd * dt, dz / d * spd * dt, r);
}
function separateEnemies(dt) { // uyanık düşmanlar üst üste binmesin; saldıran yerinde kalır
  var L = state.enemies, k = Math.min(1, dt * 9);
  for (var i = 0; i < L.length; i++) for (var j = i + 1; j < L.length; j++) {
    var a = L[i], b = L[j]; if (a.dead || b.dead || !(a.hunt > 0 && b.hunt > 0) || a.hop || b.hop) continue;
    var dx = b.x - a.x, dz = b.z - a.z, min = a.radius + b.radius, d = Math.hypot(dx, dz); if (d >= min) continue;
    if (d < 0.01) { dx = 0.01; dz = 0; d = 0.01; }
    var wa = a.act || a.isBoss || a.burst ? 0 : 1, wb = b.act || b.isBoss || b.burst ? 0 : 1, q = (min - d) / d * k / (wa + wb || 1);
    if (wa) moveWithSlide(a, -dx * q, -dz * q, 0.42);
    if (wb) moveWithSlide(b, dx * q, dz * q, 0.42);
  }
}

/* ---------- Düşman davranışları (dist, dx, dz: oyuncuya uzaklık ve yön) ---------- */
// Seçkinlerde her saldırının hemen arkasından ikincisi gelir. e.second: sıradaki ikinci mi
function twice(e) { return e.second = !!e.elite && !e.second; }
function ragAI(e, dist, dx, dz, vis, spd, dt) {
  var c = BALANCE.enemies.rag_runner;
  if (dist > e.attackRange || !vis) return chase(e, spd, 0.38, dt);
  if (e.cd > 0) return;
  var a = { wind: c.telegraphSec * e.windMult, rest: c.recoverSec, gap: c.attackCooldown, dx: dx, dz: dz, strike: function (e, a) {
    AudioSys.play('boneSwing', { x: e.x, z: e.z });
    if (strikeHits(e, a)) damagePlayer(e.damage, 'Savrulanın atılışı');
  } };
  ringMark(e, a, 0.7 * e.size, 1.05 * e.size); beginAttack(e, a);
  AudioSys.play('tellRag', { x: e.x, z: e.z });
}
function skeletonAI(e, dist, dx, dz, vis, spd, dt) {
  var c = BALANCE.enemies.skeleton_warrior;
  if (dist > e.attackRange || !vis) return chase(e, spd, 0.42, dt);
  if (e.cd > 0) return;
  var a = { wind: c.telegraphSec * e.windMult, rest: twice(e) ? 0.22 : c.recoverSec, gap: e.second ? 0 : c.attackCooldown, dx: dx, dz: dz, strike: function (e, a) {
    AudioSys.play('boneSwing', { x: e.x, z: e.z });
    if (strikeHits(e, a)) damagePlayer(e.damage, e.keeper ? 'Kefenli Bekçinin bıçağı' : 'Kefenlinin bıçağı');
  } };
  ringMark(e, a, 0.95 * e.size, 1.25 * e.size); beginAttack(e, a);
  AudioSys.play('tellBone', { x: e.x, z: e.z });
}

var FAN = [0, 0.30, -0.30]; // seçkin okçunun yelpazesi
function turned(a, f) { var c = Math.cos(f), s = Math.sin(f); return [a.dx * c + a.dz * s, a.dz * c - a.dx * s]; }
var AIM_LOCK = 0.22; // okçu son anda nişanı sabitler; yana adım atan kurtulur
function archerAI(e, dist, dx, dz, vis, spd, dt) {
  var c = BALANCE.enemies.bone_archer;
  if (e.seek > 0) e.seek -= dt;
  if (dist > e.attackRange || !vis || e.seek > 0) chase(e, spd, 0.4, dt);
  else if (dist < c.retreatDist) { stepAround(e, -dx * spd * dt, -dz * spd * dt, 0.4); e.rotY = Math.atan2(dx, dz); }
  if (e.cd > 0 || dist > e.attackRange || !vis) return;
  if (!walkClear(e.x, e.z, player.x, player.z, 0.2)) { e.cd = 0.15; e.seek = 0.4; return; } // önünde sütun var: yer değiştir
  var a = { wind: c.telegraphSec * e.windMult, rest: c.recoverSec, gap: c.attackCooldown, dx: dx, dz: dz, during: function (e, a) {
    if (a.t < a.wind - AIM_LOCK) { var x = player.x - e.x, z = player.z - e.z, d = Math.hypot(x, z) || 1; a.dx = x / d; a.dz = z / d; e.rotY = Math.atan2(x, z); }
    a.marks.forEach(function (m, i) { var q = turned(a, FAN[i]); pointAim(e, m, q[0], q[1]); });
  }, strike: function (e, a) {
    AudioSys.play('bow', { x: e.x, z: e.z });
    a.marks.forEach(function (m, i) { var q = turned(a, FAN[i]); shootAt(e, 'arrow', q[0], q[1], c.projSpeed, e.damage, 1.5, e.keeper ? 'Kör Okçu Bekçinin oku' : 'Kör Okçunun oku'); });
  } };
  a.marks = (e.elite ? FAN : [0]).map(function (f) { var q = turned(a, f); return aimMark(e, q[0], q[1], a.wind); }); beginAttack(e, a);
  AudioSys.play('tellBow', { x: e.x, z: e.z });
}
function shootAt(e, kind, dx, dz, spd, dmg, life, by) {
  var m = buildProjectile(kind, dx, dz); m.position.set(e.x, 1.1, e.z); worldGroup.add(m);
  state.projectiles.push({ fromPlayer: false, mesh: m, x: e.x, z: e.z, vx: dx * spd, vz: dz * spd, dmg: dmg, life: life, by: by });
}

function zombieAI(e, dist, spd, dt) {
  if (e.burst) return;
  if (dist > 0.9) chase(e, spd * (e.fuseTimer > 0 ? 1.25 : 1), 0.45, dt);
  if (!(e.fuseTimer > 0) && dist < e.attackRange) lightFuse(e, BALANCE.enemies.bloat_zombie.fuseSec);
}

// Sürünen: alçaktan gelir, durur, dümdüz atılır. Iskalarsa yerde kalır.
function crawlerAI(e, dist, dx, dz, vis, spd, dt) {
  var c = BALANCE.enemies.crawler;
  if (dist > e.attackRange || !vis || !walkClear(e.x, e.z, player.x, player.z, 0.3)) return chase(e, spd, 0.38, dt);
  if (e.cd > 0) { if (dist < 2.6) stepAround(e, -dx * spd * 0.6 * dt, -dz * spd * 0.6 * dt, 0.38); return; }
  var len = c.leap, more = twice(e), hit = false;
  var a = { wind: c.telegraphSec * e.windMult, rest: c.leapSec + (more ? 0.12 : c.recoverSec), gap: more ? 0 : c.attackCooldown, dx: dx, dz: dz, during: function (e, a) {
    if (a.t < a.wind - AIM_LOCK) { var x = player.x - e.x, z = player.z - e.z, d = Math.hypot(x, z) || 1; a.dx = x / d; a.dz = z / d; e.rotY = Math.atan2(x, z); }
    pointAim(e, a.marks[0], a.dx, a.dz);
  }, strike: function (e) { AudioSys.play('crawlLeap', { x: e.x, z: e.z }); }, after: function (e, a, dt) {
    var u = (a.t - a.wind) / c.leapSec; if (u > 1) { e.hop = 0; return; }
    moveWithSlide(e, a.dx * len / c.leapSec * dt, a.dz * len / c.leapSec * dt, 0.38); e.hop = 2.0 * u * (1 - u);
    if (!hit && Math.hypot(player.x - e.x, player.z - e.z) < 0.8) { hit = true; damagePlayer(e.damage, 'Sürünenin tırnakları'); }
  } };
  a.marks = [aimMark(e, dx, dz, a.wind, len, 0.55)]; beginAttack(e, a);
  AudioSys.play('tellCrawl', { x: e.x, z: e.z });
}

// Kapak Taşıyan: yavaş döner. Kapak önde durdukça önden vurulmaz (guardOf), vurmak için kaldırınca açılır.
function lidAI(e, dist, dx, dz, vis, spd, dt) {
  var c = BALANCE.enemies.lid_bearer, want = Math.atan2(dx, dz);
  if (dist > e.attackRange * 0.85 || !vis) { chase(e, spd, 0.5, dt); want = e.rotY; }
  if (e.face === undefined) e.face = want;
  var q = Math.atan2(Math.sin(want - e.face), Math.cos(want - e.face)), m = c.turn * dt; e.face += Math.max(-m, Math.min(m, q)); e.rotY = e.face;
  if (e.cd > 0 || dist > e.attackRange || !vis || Math.abs(q) > 0.7) return;
  var more = twice(e), a = { wind: c.telegraphSec * e.windMult * (e.elite && !more ? 0.7 : 1), rest: more ? 0.35 : c.recoverSec, gap: more ? 0 : c.attackCooldown, dx: Math.sin(e.face), dz: Math.cos(e.face), strike: function (e, a) {
    AudioSys.play('lidSlam', { x: e.x, z: e.z }); addShake(0.22, a.dx, a.dz);
    FX.burst(e.x + a.dx * 1.4, 0.15, e.z + a.dz * 1.4, PAL.ash, 10, { kind: 2, sp: 3.0, up: 0.6, g: 0, s: 0.5, gr: 0.9, life: 0.6, drag: 3.5, vr: 1, r: 1.0, al: 0.7 });
    if (strikeHits(e, a)) damagePlayer(e.damage, e.keeper ? 'Kapak Taşıyan Bekçinin kapağı' : 'Kapak Taşıyanın kapağı');
  } };
  ringMark(e, a, 1.4 * e.size, 1.75 * e.size); beginAttack(e, a);
  AudioSys.play('tellLid', { x: e.x, z: e.z });
}
// Önden gelen vuruşun ne kadarı geçer. kx, kz: vuruşun yönü; yönsüz hasar (kasırga, patlama, yanık) kapağı aşar
function guardOf(e, kx, kz) {
  if (e.type !== 'lid_bearer' || e.act || e.stun > 0 || e.rise > 0 || !(kx || kz)) return 1;
  var l = Math.hypot(kx, kz); return -(kx * Math.sin(e.rotY) + kz * Math.cos(e.rotY)) / l > 0.35 ? BALANCE.enemies.lid_bearer.guard : 1;
}

// Ağıtçı: önce uzaktan ağlar, yanında duran ölü azaldıkça yenisini kaldırır
function mournerAI(e, dist, dx, dz, vis, spd, dt) {
  var c = BALANCE.enemies.mourner; e.raiseCd = (e.raiseCd === undefined ? 1.5 : e.raiseCd) - dt;
  if (dist > e.attackRange || !vis) chase(e, spd, 0.4, dt);
  else if (dist < c.retreatDist) { stepAround(e, -dx * spd * dt, -dz * spd * dt, 0.4); e.rotY = Math.atan2(dx, dz); }
  if (e.cd > 0 || dist > e.attackRange || !vis) return;
  e.raised = (e.raised || []).filter(function (o) { return !o.dead; });
  var by = e.keeper ? 'Ağıtçı Bekçinin çağırdığı eller' : 'Ağıtçının çağırdığı eller', a, i, spots = [];
  if (e.raiseCd <= 0 && e.raised.length < c.raiseMax * (e.elite ? 2 : 1)) {
    for (i = 0; i < 12 && spots.length < (e.elite ? 2 : 1); i++) { var q = Math.random() * 6.283, x = e.x + dx * 1.6 + Math.cos(q) * 1.6, z = e.z + dz * 1.6 + Math.sin(q) * 1.6; if (!isBlocked(x, z, 0.5)) spots.push([x, z]); }
    if (spots.length) {
      e.raiseCd = c.raiseGap;
      a = { raise: true, wind: c.raiseSec, rest: c.recoverSec, gap: 0.8, dx: dx, dz: dz, marks: spots.map(function (s) { return { fx: addTelegraph(s[0], s[1], 1.1, c.raiseSec) }; }), strike: function (e) {
        spots.forEach(function (s) { var o = riseNow('skeleton_warrior', s[0], s[1]); o.summoned = true; e.raised.push(o); });
      } };
      beginAttack(e, a); AudioSys.play('wail', { x: e.x, z: e.z }); return;
    }
  }
  spots = [[player.x, player.z]]; // eller: oyuncunun durduğu yerden çıkar, yürüyen kurtulur
  if (e.elite) for (i = 0; i < 2; i++) { var s = i ? 1 : -1; spots.push([player.x - dz * 2.7 * s, player.z + dx * 2.7 * s]); }
  a = { wind: c.telegraphSec * e.windMult, rest: c.recoverSec, gap: c.attackCooldown, dx: dx, dz: dz, marks: spots.map(function (s) { return { fx: addTelegraph(s[0], s[1], c.handRadius, c.telegraphSec * e.windMult) }; }), strike: function (e) {
    spots.forEach(function (s) {
      AudioSys.play('hands', { x: s[0], z: s[1] }); handsFx(s[0], s[1], c.handRadius);
      if (Math.hypot(player.x - s[0], player.z - s[1]) < c.handRadius) damagePlayer(e.damage, by);
    });
  } };
  beginAttack(e, a); AudioSys.play('sob', { x: e.x, z: e.z });
}

function bossAI(e, dist, dx, dz, vis, spd, dt) {
  if (dist > 2.6 || !vis) chase(e, spd * (e.phase === 2 ? 1.2 : 1), 0.7, dt);
  if (e.cd > 0 || !vis) return;
  var q = Math.random(), near = dist < 4, kind = near ? (q < 0.55 ? 'slam' : q < 0.8 ? 'orbs' : 'leap') : q < 0.5 ? 'orbs' : 'leap';
  if (kind === e.lastKind && kind !== 'slam') kind = near ? 'slam' : kind === 'orbs' ? 'leap' : 'orbs';
  e.lastKind = kind;
  var c = BALANCE.boss.attacks[kind], a = { wind: c.telegraphSec, rest: c.recoverSec, gap: c.gap, dx: dx, dz: dz };
  if (kind === 'slam') {
    a.strike = function (e, a) {
      AudioSys.play('slam', { x: e.x, z: e.z }); addShake(0.3, a.dx, a.dz);
      FX.area('wave', e.x + a.dx * 1.7, 0.09, e.z + a.dz * 1.7, 3.0, 0.4, PAL.vermil);
      if (strikeHits(e, a)) damagePlayer(e.damage, 'Mahzen Gardiyanının darbesi');
    };
    ringMark(e, a, 1.7, 2.9); AudioSys.play('windup', { x: e.x, z: e.z });
  } else if (kind === 'orbs') {
    var cnt = e.phase === 2 ? 10 : 8, a0 = Math.atan2(dx, dz), dirs = []; // ilk küre oyuncuya: yerinde duran vurulur
    for (var i = 0; i < cnt; i++) dirs.push([Math.sin(a0 + i / cnt * Math.PI * 2), Math.cos(a0 + i / cnt * Math.PI * 2)]);
    a.marks = dirs.map(function (d) { return aimMark(e, d[0], d[1], a.wind); });
    a.strike = function (e) {
      FX.flash(e.x, 2, e.z, 10, PAL.vermil, 1.2, 0.35);
      dirs.forEach(function (d) { shootAt(e, 'orb', d[0], d[1], 8.5, Math.round(e.damage * 0.6), 2.0, 'Mahzen Gardiyanının közü'); });
    };
    AudioSys.play('orbs', { x: e.x, z: e.z });
  } else {
    var from = { x: e.x, z: e.z }, tx = player.x, tz = player.z;
    a.land = landingSpot(tx, tz, dx, dz) || from;
    a.marks = [{ fx: addTelegraph(tx, tz, 3.0, a.wind, 0xff2200) }];
    a.during = function (e, a) { // önce çömelir, sonra yay çizerek iner
      var u = Math.max(0, a.t / a.wind - 0.4) / 0.6; e.x = from.x + (a.land.x - from.x) * u; e.z = from.z + (a.land.z - from.z) * u; e.hop = 12 * u * (1 - u);
    };
    a.strike = function (e, a) {
      e.x = a.land.x; e.z = a.land.z; e.hop = 0; a.land = null;
      triggerExplosion(tx, tz, 3.0, Math.round(e.damage * 1.2), false, 3.0, 'Mahzen Gardiyanının sıçrayışı');
    };
    AudioSys.play('windup', { x: e.x, z: e.z, rate: 0.84 });
  }
  beginAttack(e, a);
}
// Gardiyan oyuncunun üstüne değil yanına iner; şövalyeyle kamera arasına girmemeyi seçer
function landingSpot(tx, tz, dx, dz) {
  var best = null, bestS = -9;
  for (var i = 0; i < 12; i++) {
    var x = Math.sin(i * Math.PI / 6), z = Math.cos(i * Math.PI / 6), s = -(x * dx + z * dz) - Math.max(0, (x + z) * 0.7071) * 1.5;
    if (s > bestS && !isBlocked(tx + x * 2.1, tz + z * 2.1, 0.75)) { bestS = s; best = { x: tx + x * 2.1, z: tz + z * 2.1 }; }
  }
  return best;
}

function rollRarity(guaranteedRare) {
  if (guaranteedRare) return 'rare';
  var rareW = BALANCE.rarities.rare.weight * (state.mutator === 'blind_dark' ? curseMods(state.floor).blindRare : 1.0);
  var total = BALANCE.rarities.common.weight + BALANCE.rarities.magic.weight + rareW;
  var r = Math.random() * total;
  if (r < rareW) return 'rare';
  if (r < rareW + BALANCE.rarities.magic.weight) return 'magic';
  return 'common';
}

function spawnLoot(x, z, guaranteedRare) {
  var rarity = rollRarity(guaranteedRare);
  var rCfg = BALANCE.rarities[rarity];
  var floorMult = 1 + (state.floor - 1) * BALANCE.floorScaling.lootStatPerFloor;
  var isWeapon = Math.random() < 0.62;
  var item;

  if (isWeapon) {
    var tpls = BALANCE.weapons.concat(BALANCE.shovel, BALANCE.mace, BALANCE.halberd, BALANCE.crossbow);
    item = weaponItem(tpls[Math.floor(Math.random() * tpls.length)], rarity, floorMult);
  } else {
    var rTpl = BALANCE.rings[Math.floor(Math.random() * BALANCE.rings.length)];
    var impVal = rTpl.range[0] + Math.random() * (rTpl.range[1] - rTpl.range[0]);
    if (rTpl.stat === 'maxHp') impVal = Math.round(impVal * rCfg.mult * floorMult);
    else impVal = +(impVal * rCfg.mult).toFixed(2);
    item = {
      slot: 'ring', name: rTpl.name, rarity: rarity,
      implicit: { stat: rTpl.stat, val: impVal },
      affixes: [], unique: null
    };
  }

  var pool = BALANCE.affixes.filter(function (a) { return a.slots.indexOf(item.slot) !== -1; });
  for (var i = 0; i < rCfg.affixes && pool.length > 0; i++) {
    var idx = Math.floor(Math.random() * pool.length);
    var af = pool.splice(idx, 1)[0];
    var val = af.range[0] + Math.random() * (af.range[1] - af.range[0]);
    if (af.stat === 'damageFlat' || af.stat === 'maxHp') val = Math.round(val * floorMult);
    else val = +val.toFixed(2);
    item.affixes.push({ name: af.name, stat: af.stat, val: val });
  }
  if (rarity === 'rare') {
    var uPool = BALANCE.uniques.filter(function (u) { return u.slots.indexOf(item.slot) !== -1; });
    if (uPool.length) item.unique = uPool[Math.floor(Math.random() * uPool.length)];
  }

  placeLoot(x, z, item);
  AudioSys.play(item.rarity === 'rare' ? 'lootRare' : item.rarity === 'magic' ? 'lootMagic' : 'loot', { x: x, z: z });
}
function weaponItem(tpl, rarity, floorMult) {
  var k = BALANCE.rarities[rarity].mult * floorMult, item = {
    slot: 'weapon', weaponSlot: tpl.slot, name: tpl.name, rarity: rarity,
    minDmg: Math.round(tpl.baseDmg[0] * k), maxDmg: Math.round(tpl.baseDmg[1] * k),
    atkSpd: tpl.atkSpd, range: tpl.range, cd: tpl.cd,
    affixes: [], unique: null
  };
  if (tpl.kind) item.kind = tpl.kind;
  return item;
}
function placeLoot(x, z, item) {
  var g = buildLootMesh(item, BALANCE.rarities[item.rarity].hex);
  g.position.set(x, 0, z);
  worldGroup.add(g);

  state.loots.push({ x: x, z: z, item: item, mesh: g });
}

function spawnStairs(x, z) {
  var g = buildStairsMesh();
  U.uHole.value.set(x, z, 1.25, 0.9);
  FX.burst(x, 0.3, z, PAL.ash, 12, { kind: 2, sp: 3.4, up: 1.2, g: 0, s: 0.5, gr: 0.8, life: 0.8, drag: 2.5, vr: 1, r: 1, al: 0.7 });
  FX.flash(x, 1, z, 11, PAL.soul, 1.4, 0.7);
  g.position.set(x, 0, z);
  worldGroup.add(g);
  state.stairs = { x: x, z: z, mesh: g };
  AudioSys.play('stairs', { x: x, z: z });
  showBanner(document.body.classList.contains('touch') ? 'Merdiven açıldı. Yanına git ve alt kata in.' : 'Merdiven açıldı. Yanına git, inmek için E\'ye bas.');
  updateGoal();
}

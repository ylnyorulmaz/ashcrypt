'use strict';

/* =========================================================
   9b. ELDE TAŞINANLAR (ŞAMDAN, FIÇI), KÜREK VE USTALIK
   =========================================================
   player.held geçici bir şeydir: { id: 'candle' | 'barrel', hits }. Doluyken silahın yerine o kullanılır, silahın yuvasında bekler.
   Kürek ise baltanın yuvasına giren gerçek bir silahtır (item.kind === 'shovel'). */
function weaponKind(slot) { var w = player.weapons[slot]; return w && w.kind || ['sword', 'axe', 'staff', 'bow'][slot]; }
function gearKind() { return player.held ? player.held.id : weaponKind(player.activeSlot); }
function isWood(b) { return b.kind === 'barrel'; } // yalnız tahta fıçı kaldırılır, küpler kırılır

/* ---------- Ustalık: neyi kullanırsan onda gelişirsin. Karakterle kaydolur (state.hero.skill) ---------- */
var RANK = ['', 'Eli yatkın', 'Kalfa', 'Usta', 'Azılı', 'Efsane'];
var SKILL = {
  sword: ['Kılıç', 'Kılıç artık sözünü dinliyor.'],
  axe: ['Balta', 'Balta eline alıştı.'],
  shovel: ['Kürek', 'Mezarcı olsan aç kalmazdın.'],
  staff: ['Asa', 'Köz artık parmağını yakmıyor.'],
  mace: ['Gürz', 'Gürz indiği yeri unutmuyor.'],
  halberd: ['Teber', 'Teber hem kesiyor hem çekiyor.'],
  bow: ['Yay', 'Kiriş artık parmağını kesmiyor.'],
  crossbow: ['Arbalet', 'Kurmak yavaş, cıvata durmuyor.'],
  candle: ['Şamdan', 'Şamdanla dövüşüyorsun. Kimseye anlatma.'],
  barrel: ['Fıçı', 'Fıçı uçmaz derler. Uçuyor.']
};
function skillLevel(hero, kind) {
  var xp = hero && hero.skill && hero.skill[kind] || 0, N = BALANCE.mastery.need, l = 0;
  while (l < N.length && xp >= N[l]) l++;
  return l;
}
function train(kind, n) {
  if (!n || !state.hero || !SKILL[kind]) return;
  var s = state.hero.skill || (state.hero.skill = {}), was = skillLevel(state.hero, kind);
  s[kind] = Math.round(((s[kind] || 0) + n) * 10) / 10;
  var l = skillLevel(state.hero, kind); if (l === was) return;
  showBanner(SKILL[kind][0] + ': ' + RANK[l] + '. ' + (l === 1 ? SKILL[kind][1] : 'Hasar +%' + Math.round(l * BALANCE.mastery.dmg * 100) + '.'));
  AudioSys.play('lootMagic');
  FX.area('wave', player.x, 0.09, player.z, 2.6, 0.7, PAL.emberLt);
}
// "Kürek: Kalfa (+%6) · Fıçı: Eli yatkın (+%3)", hiç yoksa boş
function skillText(hero) {
  return Object.keys(SKILL).filter(function (k) { return skillLevel(hero, k); }).sort(function (a, b) { return hero.skill[b] - hero.skill[a]; })
    .map(function (k) { var l = skillLevel(hero, k); return SKILL[k][0] + ': ' + RANK[l] + ' (+%' + Math.round(l * BALANCE.mastery.dmg * 100) + ')'; }).join(' · ');
}

/* ---------- Eline alma, bırakma, kırılma ---------- */
// Eldekinin gücü o anki silahın saniyelik hasarından gelir, böylece her katta işe yarar
function heldStats(o) {
  var c = BALANCE[player.held.id], hit = (o.minDmg + o.maxDmg) / 2 * o.atkSpd * c.dps;
  o.minDmg = hit * 0.9; o.maxDmg = hit * 1.1; o.atkSpd = c.atkSpd; o.range = c.range; o.moveSpeed *= c.slow || 1; o.torchRadius *= c.light || 1;
  return o;
}
function paintHeld() { updateHeroWeaponMesh(); paintGear(); recalcPlayerStats(false); updateRangeRing(); }
function takeTool(t) {
  if (player.held || player.whirlwindTimer > 0) return;
  worldGroup.remove(t.mesh);
  if (t.id === 'candle') { state.tools.splice(state.tools.indexOf(t), 1); player.held = { id: 'candle', hits: t.hits }; }
  else { state.barrels.splice(state.barrels.indexOf(t), 1); t.hp = 0; player.held = { id: 'barrel' }; }
  AudioSys.play(t.id === 'candle' ? 'equip' : 'heave', { x: t.x, z: t.z });
  paintHeld();
}
function placeCandle(x, z, hits) {
  var m = buildCandleMesh(); m.position.set(x, 0, z); worldGroup.add(m);
  state.tools.push({ id: 'candle', x: x, z: z, hits: hits, mesh: m });
}
function placeBarrel(x, z, kind) {
  var m = buildBarrelMesh(x, z, kind); m.position.set(x, 0, z); worldGroup.add(m);
  state.barrels.push({ x: x, z: z, hp: 1, kind: m.userData.kind, mesh: m });
}
function dropHeld() {
  var h = player.held; if (!h) return;
  var x = player.x + Math.sin(player.rotY) * 0.9, z = player.z + Math.cos(player.rotY) * 0.9;
  if (isBlocked(x, z, 0.4)) { x = player.x; z = player.z; }
  if (h.id === 'candle') placeCandle(x, z, h.hits); else placeBarrel(x, z, 'barrel');
  player.held = null;
  AudioSys.play('select');
  paintHeld();
}
// Şamdan vurdukça eğilir, sonunda kırılır
function wearCandle() {
  var h = player.held; h.hits--;
  if (h.hits > 0) { if (h.hits <= 3) spawnFloatingText(player.x, 2.3, player.z, h.hits + ' vuruş kaldı', 'gold'); return; }
  player.held = null;
  AudioSys.play('smash', { x: player.x, z: player.z, rate: 1.5 });
  FX.burst(player.x + Math.sin(player.rotY), 1.1, player.z + Math.cos(player.rotY), PAL.iron, 9, { sp: 3.4, s: 0.16, life: 0.7 });
  spawnFloatingText(player.x, 2.3, player.z, 'Şamdan kırıldı', '');
  paintHeld();
}

/* ---------- Fıçı fırlatma ---------- */
function throwBarrel() {
  var c = BALANCE.barrel, st = getPlayerStats(), fx = Math.sin(player.rotY), fz = Math.cos(player.rotY);
  var m = new THREE.Mesh(buildBarrelMesh(0, 0, 'barrel').geometry, ART.solidMat); m.userData.kind = 'barrel'; m.rotation.y = player.rotY; m.scale.setScalar(0.85);
  worldGroup.add(m);
  state.projectiles.push({ fromPlayer: true, barrel: true, mesh: m, x: player.x + fx * 0.6, z: player.z + fz * 0.6, vx: fx * c.speed, vz: fz * c.speed, dmg: (st.minDmg + st.maxDmg) / 2, life: c.range / c.speed, life0: c.range / c.speed });
  player.held = null; player.atkCd = 0.45;
  startAttack(player.mesh, 0.36);
  AudioSys.play('swingAxe');
  paintHeld();
}
function flyBarrel(p) { // omuz hizasından yere doğru takla atar
  var k = 1 - Math.max(0, p.life) / p.life0;
  p.mesh.position.y = 1.55 + Math.sin(k * Math.PI) * 0.5 - k * k * 1.35; p.mesh.rotation.x = k * 7;
}
function barrelHit(p) {
  var c = BALANCE.barrel, n = 0;
  breakBarrelFx(p.x, p.z, true);
  FX.area('wave', p.x, 0.09, p.z, c.radius * 1.15, 0.4, PAL.wood); addShake(0.28, p.vx, p.vz);
  for (var i = state.enemies.length - 1; i >= 0; i--) {
    var e = state.enemies[i];
    if (e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) < c.radius + (e.isBoss ? 0.6 : 0)) { damageEnemy(e, p.dmg, false, 0, 0, c.stun); n++; } // yönsüz: Kapak Taşıyanın kapağını da aşar
  }
  cutVines(p.x, p.z, c.radius, true);
  train('barrel', n * 6);
}

/* ---------- Küreğin özel vuruşu: Göm ---------- */
function shovelBury(dmg, fx, fz) {
  var c = BALANCE.shovel, x = player.x + fx * 1.5, z = player.z + fz * 1.5, n = 0;
  startAttack(player.mesh, 0.42); AudioSys.play('dig', { x: x, z: z });
  FX.area('wave', x, 0.09, z, c.buryRadius * 1.1, 0.5, PAL.wood); FX.mark(x, z, c.buryRadius, 1); addShake(0.32, fx, fz);
  FX.burst(x, 0.2, z, PAL.stoneDk, 14, { sp: 3.6, up: 3.2, s: 0.22, life: 0.8, r: 0.8 });
  FX.burst(x, 0.2, z, PAL.ash, 12, { kind: 2, sp: 3, up: 1, g: 0, s: 0.55, gr: 1, life: 0.6, drag: 4, vr: 1, r: 0.8, al: 0.8 });
  smashBarrelsNear(x, z, 1.6); cutVines(x, z, c.buryRadius, true);
  for (var i = state.enemies.length - 1; i >= 0; i--) {
    var e = state.enemies[i], dx = e.x - x, dz = e.z - z, d = Math.hypot(dx, dz) || 1;
    if (e.hp <= 0 || d > c.buryRadius + (e.isBoss ? 0.8 : 0)) continue;
    damageEnemy(e, dmg * 1.5 * bluntOf(e), false, 0, 0, 1.1); n++;
    if (e.hp > 0 && !e.isBoss && !e.keeper && e.hp <= e.maxHp * c.bury) { e.buried = e.burst = true; e.hp = 0; killEnemy(e); } // gömülen Şişkin patlamaz
  }
  train('shovel', n);
}
function bluntOf(e) { return e.type === 'skeleton_warrior' ? BALANCE.shovel.blunt : 1; }
function buryFx(e) { // yerinde küçük bir toprak yığını kalır
  FX.mark(e.x, e.z, 1.3, 1); FX.burst(e.x, 0.15, e.z, PAL.stoneDk, 10, { sp: 1.6, up: 2.6, s: 0.24, life: 0.9, r: 0.5 });
  spawnFloatingText(e.x, 2.1, e.z, 'Gömüldü', 'gold');
}

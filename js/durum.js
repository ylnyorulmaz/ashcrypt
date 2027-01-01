'use strict';

/* =========================================================
   4. GAME STATE & WORLD CONTAINERS
   ========================================================= */
var worldGroup = new THREE.Group();
scene.add(worldGroup);

var state = {
  phase: 'menu', // menu, playing, paused, mutator, gameover
  mode: 'quick',
  floor: 1,
  maxFloors: 2,
  mutator: null,
  curses: null, // lanet ekranındaki iki seçenek
  hero: null,   // karakterin koşudan ayrı bilgisi (newHero)
  score: 0,
  gold: 0,
  time: 0,
  sessionTime: 0, // seçilen sürede geçen oyun saniyesi; duraklayınca durur
  sessionLimit: 0, // 0: sayaç yok
  timeAsked: false, // süre sorusu bir koşuda bir kez
  slain: 0,
  bossesSlain: 0,
  hitStop: 0,
  shakeMag: 0,
  shakeDir: new THREE.Vector2(1, 0),
  combo: 0,
  comboTimer: 0,
  bestScore: parseInt(depo.getItem('ashcrypt_best') || '0', 10) || 0,
  grid: null,
  explored: null,
  gridSize: 40,
  rooms: [],
  pillars: [],
  barrels: [],
  tools: [], // yerde duran şamdanlar
  traps: [], // tuzak odalar (tuzak.js)
  shrines: [],
  hearths: [], // yer mumlarının yaktığı küçük alan
  caches: [], // nişlerdeki iksir ve altın
  stairs: null,
  enemies: [],
  boss: null,
  projectiles: [],
  loots: [],
  hazards: [],
  curseBlasts: [],
  outcome: '', // son koşunun sonucu; boşsa henüz koşu yok
  risers: [], // topraktan çıkmak üzere olanlar
  ambush: null,
  nearbyInteract: null,
  rangeRingMesh: null,
  targetRingMesh: null,
  // Desktop Diablo-style click-to-move / click-to-attack target
  moveTarget: null, // { x, z, sprint, enemy, barrel }
  moveMarker: null
};

var player = {
  x: 0, z: 0, rotY: 0,
  hp: 100, maxHp: 100,
  potions: 3,
  activeSlot: 0,
  weapons: [],
  ring: null,
  held: null, // elde taşınan (alet.js)
  shrineDmgBuff: 0,
  shrineVisBuff: 0,
  atkCd: 0, comboStep: 0,
  specialCd: 0, specialMaxCd: 4.5,
  whirlwindTimer: 0, whirlwindTick: 0,
  dashCd: 0, dashTimer: 0, dashDirX: 0, dashDirZ: 1,
  invuln: 0,
  swingAnim: 0,
  mesh: null, weaponGroup: null, torchFlame: null
};

function createInitialWeapon(slotIdx) {
  var tpl = BALANCE.weapons[slotIdx];
  var it = {
    slot: 'weapon',
    weaponSlot: slotIdx,
    name: tpl.name,
    rarity: 'common',
    minDmg: tpl.baseDmg[0],
    maxDmg: tpl.baseDmg[1],
    atkSpd: tpl.atkSpd,
    range: tpl.range,
    cd: tpl.cd,
    affixes: [],
    unique: null
  };
  if (tpl.kind) it.kind = tpl.kind;
  return it;
}

function resetPlayer() {
  player.weapons = [createInitialWeapon(0), createInitialWeapon(1), createInitialWeapon(2), createInitialWeapon(3)];
  player.nock = null;
  player.ring = null;
  player.held = null;
  player.activeSlot = 0;
  player.potions = 3;
  player.shrineDmgBuff = 0;
  player.shrineVisBuff = 0;
  player.atkCd = 0;
  player.specialCd = 0;
  player.dashCd = 0;
  player.dashTimer = 0;
  player.whirlwindTimer = 0;
  player.invuln = 0;
  recalcPlayerStats(true);
}

function getPlayerStats() {
  var w = player.weapons[player.activeSlot];
  var r = player.ring;
  var dmgFlat = 0, atkSpdPct = 0, crit = BALANCE.playerBase.critChance;
  var maxHp = BALANCE.playerBase.maxHp, movePct = 0, torchPct = 0;
  var uniques = {};

  function addAffixes(item) {
    if (!item) return;
    if (item.implicit) {
      if (item.implicit.stat === 'maxHp') maxHp += item.implicit.val;
      if (item.implicit.stat === 'critChance') crit += item.implicit.val;
      if (item.implicit.stat === 'moveSpeedPct') movePct += item.implicit.val;
    }
    if (item.affixes) {
      for (var i = 0; i < item.affixes.length; i++) {
        var a = item.affixes[i];
        if (a.stat === 'damageFlat') dmgFlat += a.val;
        if (a.stat === 'attackSpeedPct') atkSpdPct += a.val;
        if (a.stat === 'critChance') crit += a.val;
        if (a.stat === 'maxHp') maxHp += a.val;
        if (a.stat === 'moveSpeedPct') movePct += a.val;
        if (a.stat === 'torchRadiusPct') torchPct += a.val;
      }
    }
    if (item.unique) uniques[item.unique.id] = true;
  }
  addAffixes(w);
  addAffixes(r);

  var cm = curseMods(state.floor);
  var mutDmg = state.mutator === 'explosive_bones' ? cm.boneDmg : 1.0;
  var mutSpd = state.mutator === 'blood_haste' ? cm.haste : 1.0;
  var mutTorch = state.mutator === 'blind_dark' ? cm.blindTorch : state.mutator === 'long_flame' ? cm.flameTorch : 1.0;
  if (state.mutator === 'explosive_bones') maxHp = Math.round(maxHp * cm.boneHp);
  var shrineDmg = player.shrineDmgBuff > 0 ? 1.30 : 1.0;
  var shrineVis = player.shrineVisBuff > 0 ? 1.25 : 1.0;

  var skill = 1 + skillLevel(state.hero, gearKind()) * BALANCE.mastery.dmg;

  var out = {
    minDmg: Math.round((w.minDmg + dmgFlat) * mutDmg * shrineDmg * skill),
    maxDmg: Math.round((w.maxDmg + dmgFlat) * mutDmg * shrineDmg * skill),
    atkSpd: w.atkSpd * (1 + atkSpdPct) * mutSpd,
    range: w.range,
    crit: Math.min(0.75, crit),
    maxHp: Math.round(maxHp),
    moveSpeed: BALANCE.playerBase.moveSpeed * (1 + movePct) * mutSpd,
    torchRadius: 14.5 * (1 + torchPct) * mutTorch * shrineVis,
    uniques: uniques
  };
  return player.held ? heldStats(out) : out;
}

function recalcPlayerStats(fullHeal) {
  var st = getPlayerStats();
  player.maxHp = st.maxHp;
  if (fullHeal) player.hp = player.maxHp;
  else player.hp = Math.min(player.hp, player.maxHp);
  updateHUD();
}

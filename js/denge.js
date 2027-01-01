'use strict';

/* =========================================================
   1. BALANCE & GAME DATA
   ========================================================= */
var TILE = { VOID: 0, FLOOR: 1, WALL: 2 };
var TILE_SIZE = 2.0;

var BALANCE = {
  // Süre sayacı. limit saniye. tempo: süre dolmadan ölen düşman ve bekçi için ek puan. 3 dakika daha yüksek.
  bell: {
    quick: { limit: 180, kill: 15, keeper: 120 },
    standard: { limit: 420, kill: 8, keeper: 60 }
  },
  playerBase: {
    maxHp: 100,
    moveSpeed: 6.6,
    critChance: 0.05,
    missChance: 0.05,
    missRecover: 0.72,
    critMultiplier: 1.75,
    dashCooldown: 1.5,
    potionHealPct: 0.45
  },
  // Oynanan karakterler. ad: sınıfın adı, desc: seçim ekranındaki cümle
  heroes: {
    knight: { name: 'Şövalye', desc: 'Kardeşini arıyor. Kalkanı var, her silahı taşır.', enter: 'Kardeşini arıyorsun.' },
    tailor: { name: 'Terzi', desc: 'Kefenleri kendi dikmiş. Düşmanların üstünde kendi dikişini görüyor.', enter: 'Kefenleri sen diktin. Dikişini tanıyorsun.' },
    coffin: { name: 'Tabutçu', desc: 'Sırtındaki tabut boş. İçindekini geri getirecek.', enter: 'Sırtındaki tabut boş.' }
  },
  /* Kat planı: her satır bir kat.
     count: oda başına en az ve en çok düşman. İlk oda hep en azdan başlar.
     mix: tür ve ağırlığı. Yeni yaratığı bir kata sokmak için adını buraya yaz.
     intro: bu katta ilk kez çıkan türler; sırayla ilk odalarda tek başına tanıtılır.
     keeper: merdiveni tutan. 'crypt_warden' gardiyandır, başka bir tür yazılırsa o türün iri bekçisi olur.
     guards: bekçinin yanındaki düşman sayısı. hp, dmg: can ve hasar çarpanı.
     elite: bir düşmanın seçkin çıkma olasılığı. ambush: boş görünen pusu odası sayısı. traps: tuzak oda sayısı. */
  depth: {
    quick: [
      { count: [3, 5], mix: { skeleton_warrior: 3, bone_archer: 1 }, keeper: 'skeleton_warrior', guards: 2, hp: 0.90, dmg: 0.85, halls: 5, embers: 2 },
      { count: [4, 6], mix: { skeleton_warrior: 3, bone_archer: 2, bloat_zombie: 2, crawler: 2 }, intro: ['bloat_zombie', 'crawler'], keeper: 'crypt_warden', guards: 1, hp: 1.35, dmg: 1.20, elite: 0.08, ambush: 1, traps: 2, halls: 6, embers: 2 }
    ],
    standard: [
      { count: [3, 5], mix: { rag_runner: 3, skeleton_warrior: 2 }, intro: ['rag_runner'], keeper: 'skeleton_warrior', guards: 1, hp: 0.80, dmg: 0.75, halls: 5, embers: 2 },
      { count: [4, 6], mix: { rag_runner: 2, skeleton_warrior: 3, bone_archer: 2, crawler: 2 }, intro: ['bone_archer', 'crawler'], keeper: 'bone_archer', guards: 2, hp: 1.10, dmg: 1.00, traps: 1, halls: 6, embers: 2 },
      { count: [5, 7], mix: { rag_runner: 1, skeleton_warrior: 3, bone_archer: 2, crawler: 2, bloat_zombie: 2, lid_bearer: 1 }, intro: ['bloat_zombie', 'lid_bearer'], keeper: 'lid_bearer', guards: 2, hp: 1.40, dmg: 1.12, elite: 0.05, ambush: 1, traps: 2, halls: 5, embers: 2 },
      { count: [5, 8], mix: { rag_runner: 1, skeleton_warrior: 3, bone_archer: 3, crawler: 2, bloat_zombie: 2, lid_bearer: 2, mourner: 1 }, intro: ['mourner'], keeper: 'crypt_warden', guards: 1, hp: 1.80, dmg: 1.45, elite: 0.14, ambush: 1, traps: 2, halls: 6, embers: 2 }
    ],
    // Sonsuz, Standart'ın dört katıyla başlar. Sonrası: her katta can, hasar ve seçkin oranı (en çok maxElite) artar, iki katta bir oda bir kişi kalabalıklaşır (en çok maxCount), dört katta bir gardiyan çıkar.
    endless: { hp: 0.28, dmg: 0.18, maxCount: 9, elite: 0.03, maxElite: 0.35, wardenEvery: 4, keepers: ['skeleton_warrior', 'bone_archer', 'lid_bearer'] }
  },
  keeper: { hp: 3, dmg: 1.2, size: 1.28, windMult: 1.35 }, // merdiven bekçisi: iri, dayanıklı, ama daha yavaş kaldırır
  elite: { hp: 2.1, dmg: 1.15, size: 1.16, windMult: 1, glow: true }, // seçkin: ayrıca türünün saldırısını iki kat yapar (AI fonksiyonlarındaki e.elite)
  ambush: { extra: 0, warnSec: 1.15, stepSec: 0.22, damage: 8 }, // pusu: odadaki en çok düşman + extra kişi, işaretten warnSec sonra topraktan çıkar
  // Tuzak odalar. slow: içindeyken hız çarpanı. delay: zarar başlamadan geçen saniye. dps: oyuncuya, katın hasarıyla çarpılır. enemyDps: düşmana, katın canıyla çarpılır
  traps: {
    vine: { by: 'Ölü sarmaşık', slow: 0.5, delay: 1.0, dps: 6, enemyDps: 7, hits: 2 }, // hits: kaç vuruşta kopar
    mud: { by: 'Kara çamur', slow: 0.45, delay: 1.5, dps: 7, enemyDps: 7, pull: 1.3 },   // pull: ortadaki gidere çekiş
    ember: { by: 'Köz yatağı', slow: 0.82, delay: 0.35, dps: 5, enemyDps: 8 },
    candle: { by: 'Yer mumu', slow: 1, delay: 0.25, dps: 3, enemyDps: 4 }
  },
  floorScaling: {
    lootStatPerFloor: 0.18,
    goldPerFloor: 0.30
  },
  enemies: {
    rag_runner: {
      name: 'Savrulan', hp: 22, damage: 8, moveSpeed: 5.4,
      aggroRange: 11, attackRange: 1.85, telegraphSec: 0.38, recoverSec: 0.28, attackCooldown: 0.55,
      goldDrop: [3, 6], lootChance: 0.12
    },
    skeleton_warrior: {
      name: 'Kefenli', hp: 55, damage: 15, moveSpeed: 4.1,
      aggroRange: 10.5, attackRange: 1.65, telegraphSec: 0.45, recoverSec: 0.35, attackCooldown: 0.40,
      goldDrop: [4, 9], lootChance: 0.18
    },
    bone_archer: {
      name: 'Kör Okçu', hp: 38, damage: 12, moveSpeed: 3.5,
      aggroRange: 13.0, attackRange: 8.5, retreatDist: 3.5, telegraphSec: 0.65, recoverSec: 0.30,
      attackCooldown: 0.90, projSpeed: 11, goldDrop: [6, 12], lootChance: 0.22
    },
    bloat_zombie: {
      name: 'Şişkin', hp: 72, damage: 28, moveSpeed: 2.9,
      aggroRange: 9.5, triggerRange: 2.2, fuseSec: 0.95, deathFuseSec: 0.55, explosionRadius: 3.2,
      friendlyFireRatio: 0.5, goldDrop: [7, 14], lootChance: 0.25
    },
    // Sürünen: dümdüz atılır, sonra yerde açık kalır. leap: atılma boyu, leapSec: süresi
    crawler: {
      name: 'Sürünen', hp: 34, damage: 13, moveSpeed: 4.9,
      aggroRange: 11, attackRange: 4.4, telegraphSec: 0.60, recoverSec: 1.00, attackCooldown: 0.50, leap: 5.0, leapSec: 0.26
    },
    // Kapak Taşıyan: önden gelen vuruşun yalnız guard kadarı geçer. Kapağı kaldırınca ve indirince açılır. turn: saniyede dönüş (radyan)
    lid_bearer: {
      name: 'Kapak Taşıyan', hp: 80, damage: 20, moveSpeed: 2.9,
      aggroRange: 10.5, attackRange: 2.4, telegraphSec: 0.85, recoverSec: 1.30, attackCooldown: 0.80, guard: 0.25, turn: 2.4
    },
    // Ağıtçı: uzak durur, ayağının altından el çıkarır, ölü kaldırır. Vurulunca ağıtı kesilir.
    mourner: {
      name: 'Ağıtçı', hp: 46, damage: 14, moveSpeed: 3.2,
      aggroRange: 12.5, attackRange: 9.5, retreatDist: 5.0, telegraphSec: 1.05, recoverSec: 0.40, attackCooldown: 1.40,
      handRadius: 1.6, raiseSec: 1.80, raiseGap: 9, raiseMax: 2
    }
  },
  boss: {
    name: 'Mahzen Gardiyanı', hp: 520, moveSpeed: 3.4, aggroRange: 15.0,
    // telegraphSec: vuruştan önceki uyarı, recoverSec: vuruştan sonra açık kaldığı an, gap: sonraki saldırıya kadar yürüyüş
    attacks: {
      slam: { telegraphSec: 0.62, recoverSec: 0.45, gap: 0.45 },
      orbs: { telegraphSec: 0.80, recoverSec: 0.35, gap: 0.55 },
      leap: { telegraphSec: 1.00, recoverSec: 0.60, gap: 0.50 }
    },
    goldDrop: [65, 95]
  },
  // "Patlayan Ölüler" laneti. radius: oyuncuya değdiği yer (yerdeki halka), blastRadius: düşman ve küplere
  curseBlast: { fuseSec: 0.70, radius: 1.5, blastRadius: 3.2, damage: 24 },
  rarities: {
    common: { label: 'Beyaz', color: '#dcdcdc', hex: 0xd8d8d8, weight: 58, affixes: 0, mult: 1.0, salvage: 12 },
    magic:  { label: 'Mavi',  color: '#52a8ff', hex: 0x52a8ff, weight: 30, affixes: 1, mult: 1.15, salvage: 28 },
    rare:   { label: 'Sarı',  color: '#ffd24d', hex: 0xffd24d, weight: 12, affixes: 2, mult: 1.32, salvage: 60 }
  },
  weapons: [
    { id: 'sword_shield', slot: 0, name: 'Kılıç & Kalkan', icon: 'bash', spLabel: 'KALKAN', baseDmg: [14, 18], atkSpd: 1.65, range: 2.35, cd: 4.5 },
    { id: 'executioner_axe', slot: 1, name: 'Cellat Baltası', icon: 'whirl', spLabel: 'KASIRGA', baseDmg: [24, 32], atkSpd: 0.95, range: 2.75, cd: 5.5 },
    { id: 'ember_staff', slot: 2, name: 'Köz Asası', icon: 'flame', spLabel: 'ALEV', baseDmg: [16, 21], atkSpd: 1.30, range: 9.2, cd: 5.0 },
    { id: 'grave_bow', slot: 3, kind: 'bow', name: 'Mezar Yayı', icon: 'bow', spLabel: 'ÜÇ OK', baseDmg: [12, 16], atkSpd: 1.42, range: 10.6, cd: 5.2 }
  ],
  // Arbalet yayın yuvasına girer. Daha yavaş kurulur, cıvatası daha sert ve biraz daha kısa gider.
  crossbow: { kind: 'crossbow', slot: 3, name: 'Kaburga Arbaleti', icon: 'crossbow', spLabel: 'DEL', baseDmg: [22, 28], atkSpd: 0.78, range: 9.4, cd: 5.6 },
  // Kürek baltanın yuvasına girer. blunt: Kefenliye hasar çarpanı, knock: savurma, bury: Göm'ün toprağa soktuğu can oranı
  shovel: { kind: 'shovel', slot: 1, name: 'Mezarcı Küreği', icon: 'shovel', spLabel: 'GÖM', baseDmg: [25, 33], atkSpd: 0.95, range: 2.6, cd: 5.0, blunt: 1.35, knock: 2.0, bury: 0.30, buryRadius: 2.5 },
  mace: { kind: 'mace', slot: 0, name: 'Gürz', icon: 'bash', spLabel: 'İN', baseDmg: [18, 24], atkSpd: 1.15, range: 2.2, cd: 5.0 },
  halberd: { kind: 'halberd', slot: 1, name: 'Teber', icon: 'axe', spLabel: 'ÇEK', baseDmg: [20, 28], atkSpd: 1.05, range: 3.15, cd: 5.2 },
  // Elde taşınanlar. dps: vuruş başına hasar, o anki silahın saniyelik hasarının katı
  candle: { hits: 8, atkSpd: 1.7, range: 2.35, dps: 0.90, burnSec: 3, burn: 0.35, light: 1.2 },
  barrel: { atkSpd: 2, range: 7, speed: 13, dps: 2.4, radius: 2.0, stun: 1.5, slow: 0.9 },
  // Ustalık: her kademe için gereken puan (vurulan düşman başına 1, şamdan 2, fıçı 6) ve kademe başına hasar
  mastery: { need: [30, 90, 200, 380, 640], dmg: 0.03 },
  rings: [
    { id: 'iron_band', name: 'Demir Yüzük', stat: 'maxHp', range: [12, 22] },
    { id: 'bone_signet', name: 'Kemik Mühür', stat: 'critChance', range: [0.04, 0.08] },
    { id: 'ash_loop', name: 'Kül Halkası', stat: 'moveSpeedPct', range: [0.05, 0.10] }
  ],
  affixes: [
    { name: 'Keskin', stat: 'damageFlat', range: [3, 7], slots: ['weapon', 'ring'] },
    { name: 'Çevik', stat: 'attackSpeedPct', range: [0.08, 0.18], slots: ['weapon', 'ring'] },
    { name: 'Ölümcül', stat: 'critChance', range: [0.05, 0.12], slots: ['weapon', 'ring'] },
    { name: 'Dayanıklı', stat: 'maxHp', range: [15, 35], slots: ['ring'] },
    { name: 'Rüzgar', stat: 'moveSpeedPct', range: [0.06, 0.14], slots: ['ring'] },
    { name: 'Parlak', stat: 'torchRadiusPct', range: [0.12, 0.24], slots: ['ring'] }
  ],
  uniques: [
    { id: 'lifesteal', label: 'Vuruşta Can Çalma (%10)', slots: ['weapon', 'ring'] },
    { id: 'flame_trail', label: 'Dash Ardında Alev İzi', slots: ['ring'] },
    { id: 'chain_spark', label: 'Kritik Vuruşta Zincir Kıvılcım', slots: ['weapon'] },
    { id: 'corpse_shatter', label: 'Ölen Düşman Kemik Saçar', slots: ['weapon'] }
  ],
  mutators: [
    { id: 'blind_dark', icon: 'dark', name: 'Kör Karanlık', desc: 'Fener kısalır, sarı eşya şansı artar.' },
    { id: 'explosive_bones', icon: 'boom', name: 'Patlayan Ölüler', desc: 'Ölen düşman patlar. Canın, altının ve hasarın artar.' },
    { id: 'blood_haste', icon: 'haste', name: 'Kanlı Acele', desc: 'Sen ve düşmanlar hızlanırsınız.' },
    { id: 'treasure_curse', icon: 'crown', name: 'Hazine Laneti', desc: 'Daha sert vurulursun. Altın ve eşya şansı artar.' },
    { id: 'long_flame', icon: 'flame', name: 'Uzun Alev', desc: 'Fener uzar, düşmanların canı artar.' }
  ]
};
// Lanet sayıları kata göre. floor 2 taban, sonraki katlarda bedel ve karşılık büyür.
function curseMods(floor) {
  var s = Math.max(0, Math.min(2, (floor || 2) - 2));
  return {
    blindTorch: [0.70, 0.64, 0.58][s], blindRare: [2.0, 2.25, 2.5][s],
    boneDmg: [1.35, 1.42, 1.50][s], boneHp: [1.10, 1.14, 1.18][s],
    haste: [1.25, 1.30, 1.35][s],
    taken: [1.25, 1.32, 1.40][s], loot: [1.60, 1.75, 1.90][s],
    flameTorch: [1.20, 1.26, 1.32][s], flameHp: [1.10, 1.16, 1.22][s]
  };
}
function curseDesc(id, floor) {
  var c = curseMods(floor), p = function (x) { return Math.round((x - 1) * 100); };
  if (id === 'blind_dark') return 'Fener menzili %' + Math.round((1 - c.blindTorch) * 100) + ' azalır. Sarı eşya şansı %' + Math.round((c.blindRare - 1) * 100) + ' artar.';
  if (id === 'explosive_bones') return 'Ölen düşman patlar. Canın %' + p(c.boneHp) + ', altının ve hasarın %' + p(c.boneDmg) + ' artar.';
  if (id === 'blood_haste') return 'Sen ve düşmanlar %' + p(c.haste) + ' hızlanırsınız.';
  if (id === 'treasure_curse') return 'Düşmanlar %' + p(c.taken) + ' daha sert vurur. Altın ve eşya şansı %' + p(c.loot) + ' artar.';
  if (id === 'long_flame') return 'Fener menzili %' + p(c.flameTorch) + ' artar. Düşmanların canı %' + p(c.flameHp) + ' artar.';
  return '';
}

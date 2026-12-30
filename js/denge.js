'use strict';

/* =========================================================
   1. BALANCE & GAME DATA
   ========================================================= */
var TILE = { VOID: 0, FLOOR: 1, WALL: 2 };
var TILE_SIZE = 2.0;

var BALANCE = {
  playerBase: {
    maxHp: 100,
    moveSpeed: 6.6,
    critChance: 0.08,
    critMultiplier: 1.75,
    dashCooldown: 1.5,
    potionHealPct: 0.45
  },
  /* Kat planı: her satır bir kat.
     count: oda başına en az ve en çok düşman. İlk oda hep en azdan başlar.
     mix: tür ve ağırlığı. Yeni yaratığı bir kata sokmak için adını buraya yaz.
     intro: bu katta ilk kez çıkan tür; ilk odada tek başına tanıtılır.
     keeper: merdiveni tutan. 'crypt_warden' gardiyandır, başka bir tür yazılırsa o türün iri bekçisi olur.
     guards: bekçinin yanındaki düşman sayısı. hp, dmg: can ve hasar çarpanı. */
  depth: {
    quick: [
      { count: [1, 3], mix: { skeleton_warrior: 3, bone_archer: 1 }, keeper: 'skeleton_warrior', guards: 1, hp: 0.90, dmg: 0.85 },
      { count: [2, 4], mix: { skeleton_warrior: 3, bone_archer: 2, bloat_zombie: 2 }, intro: 'bloat_zombie', keeper: 'crypt_warden', guards: 0, hp: 1.35, dmg: 1.20 }
    ],
    standard: [
      { count: [1, 2], mix: { skeleton_warrior: 1 }, keeper: 'skeleton_warrior', guards: 0, hp: 0.80, dmg: 0.75 },
      { count: [2, 3], mix: { skeleton_warrior: 3, bone_archer: 2 }, intro: 'bone_archer', keeper: 'bone_archer', guards: 1, hp: 1.10, dmg: 1.00 },
      { count: [3, 4], mix: { skeleton_warrior: 3, bone_archer: 2, bloat_zombie: 2 }, intro: 'bloat_zombie', keeper: 'skeleton_warrior', guards: 2, hp: 1.45, dmg: 1.20 },
      { count: [3, 5], mix: { skeleton_warrior: 3, bone_archer: 3, bloat_zombie: 2 }, keeper: 'crypt_warden', guards: 0, hp: 1.80, dmg: 1.40 }
    ],
    // Sonsuz, Standart'ın dört katıyla başlar. Sonrası: her katta can ve hasar artar, iki katta bir oda bir kişi kalabalıklaşır (en çok maxCount), dört katta bir gardiyan çıkar.
    endless: { hp: 0.28, dmg: 0.18, maxCount: 7, wardenEvery: 4 }
  },
  keeper: { hp: 3, dmg: 1.2, size: 1.28, windMult: 1.35 }, // merdiven bekçisi: iri, dayanıklı, ama daha yavaş kaldırır
  floorScaling: {
    lootStatPerFloor: 0.18,
    goldPerFloor: 0.30
  },
  enemies: {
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
    { id: 'ember_staff', slot: 2, name: 'Köz Asası', icon: 'flame', spLabel: 'ALEV', baseDmg: [16, 21], atkSpd: 1.30, range: 9.2, cd: 5.0 }
  ],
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
    { id: 'blind_dark', icon: 'dark', name: 'Kör Karanlık', desc: 'Fener menzili %30 azalır, Sarı eşya şansı %100 artar.' },
    { id: 'explosive_bones', icon: 'boom', name: 'Patlayan Ölüler', desc: 'Ölen her düşman az sonra patlar, halkasından çık. Altın ve Hasar +%35.' },
    { id: 'blood_haste', icon: 'haste', name: 'Kanlı Acele', desc: 'Sen ve tüm düşmanlar %25 daha hızlı hareket eder.' },
    { id: 'treasure_curse', icon: 'crown', name: 'Hazine Laneti', desc: 'Düşmanlar +%25 daha sert vurur, Altın ve Eşya şansı +%60.' }
  ]
};

'use strict';

/* =========================================================
   C. KARAKTERLER: eklemli, kodla yontulmuş figürler
   ========================================================= */
// Bir figürün bütün parçaları tek geometride durur; her parça kendi matrisini uB dizisinden okur (figür başına tek çizim).
// Figürler ayrıca bir maskeye çizilir: kontur ve engel arkasındaki siluet oradan çıkar.
var RIG_MAX = 13, ZERO4 = new THREE.Matrix4().makeScale(0, 0, 0);
var MASK = new THREE.ShaderMaterial({ defines: { RIG: 1 }, uniforms: { uT: U.uT, uPh: { value: 0 }, uDrag: { value: 0 }, uId: { value: 0 }, uB: { value: [] } }, vertexShader: UBER_V, fragmentShader: 'uniform float uId; void main(){ gl_FragColor=vec4(step(1.5,uId),step(uId,1.5),gl_FragCoord.z,1.); }' });
for (var mi = 0; mi < RIG_MAX; mi++) MASK.uniforms.uB.value.push(ZERO4);
var maskOwn = MASK.uniforms.uB.value;
function maskable(o, mat, hero, bones) {
  o.layers.enable(1); if (hero) o.renderOrder = 5;
  o.onBeforeRender = function (rn, sc, cm, ge, m) {
    var i, u = mat.uniforms;
    if (bones && m !== MASK) { for (i = 0; i < bones.length; i++) u.uB.value[i] = bones[i].visible ? bones[i].matrixWorld : ZERO4; return; }
    if (m !== MASK) return;
    if (bones) MASK.uniforms.uB.value = u.uB.value; else { maskOwn[0] = o.matrixWorld; MASK.uniforms.uB.value = maskOwn; }
    MASK.uniforms.uPh.value = u.uPh.value; MASK.uniforms.uDrag.value = u.uDrag.value; MASK.uniforms.uId.value = hero ? 2 : 1; MASK.depthTest = !hero; MASK.uniformsNeedUpdate = true;
  };
}
function rigGeo(key, defs) {
  if (GEO['rig.' + key]) return GEO['rig.' + key];
  var L = defs.filter(function (d) { return d[3]; }), names = ['position', 'normal', 'aC', 'aM'], out = new THREE.BufferGeometry(), part = [], acc = names.map(function () { return []; });
  L.forEach(function (d, i) { var S = new Sculpt(mulberry((key + d[0]).length * 97 + key.charCodeAt(0))); d[3](S, S.rnd); var g = S.done(); names.forEach(function (n, k) { acc[k].push(g.attributes[n].array); }); for (var q = 0; q < g.attributes.position.count; q++) part.push(i); });
  names.forEach(function (n, k) { var len = 0, o = 0; acc[k].forEach(function (a) { len += a.length; }); var f = new Float32Array(len); acc[k].forEach(function (a) { f.set(a, o); o += a.length; }); out.setAttribute(n, new THREE.BufferAttribute(f, 3)); });
  out.setAttribute('aP', new THREE.BufferAttribute(new Uint8Array(part), 1)); out.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.6, 0), key === 'crypt_warden' ? 5.5 : 3);
  return GEO['rig.' + key] = out;
}
// defs: [ad, ebeveyn, [x,y,z], geometri kurucu]. Geometri tür başına bir kez üretilir.
function makeRig(key, defs, mat, scale, asHero) {
  var root = new THREE.Group(), body = new THREE.Group(), parts = { root: root, body: body }, bones = []; root.add(body); body.scale.setScalar(scale || 1);
  defs.forEach(function (d) {
    var o = new THREE.Group();
    o.position.set(d[2][0], d[2][1], d[2][2]); o.name = d[0]; (d[1] ? parts[d[1]] : body).add(o); parts[d[0]] = o; if (d[3]) bones.push(o);
  });
  var skin = new THREE.Mesh(rigGeo(key, defs), mat); maskable(skin, mat, asHero || key === 'hero', bones); root.add(skin); // son çocuk: matrisler ondan önce güncel
  root.userData.rig = { sc: scale || 1, foot: 0, type: asHero || key === 'hero' ? 'hero' : key, p: parts, mat: mat, ph: artRnd() * 6, spd: 0, atk: 0, atkDur: 0.3, side: 1, lx: null, lz: null, hit: 0 };
  return root;
}


/* ---------- Kül Şövalyesi: isli miğfer, kül rengi pelerin; feneri sırtındaki kancadan önüne sarkar ---------- */
function armorArm(S) { S.add(tube([[0, 0.03, 0], [0, -0.16, 0], [0, -0.32, 0.01]], [0.085, 0.075, 0.06], 7), PAL.clothDk, null, SM); S.add(tube([[0, -0.27, 0], [0, -0.42, 0.01], [0, -0.54, 0.01]], [0.075, 0.07, 0.05], 7), PAL.iron, null, { k: 1, smooth: true, vary: 0 }); S.add(lump(0.065, 0.9, 1.1, 0.9, 0.05), PAL.ironDk, mat4(0, -0.60, 0.01), { k: 1, smooth: true, vary: 0 }); }
function heroLeg(S) { S.add(tube([[0, 0.02, 0], [0.005, -0.24, 0.02], [0, -0.46, 0.0]], [0.115, 0.09, 0.07], 7), PAL.clothDk, null, SM); S.add(tube([[0, -0.40, 0.01], [0, -0.60, -0.01], [0, -0.82, 0]], [0.082, 0.075, 0.055], 7), PAL.ironDk, null, { k: 1, smooth: true, vary: 0 }); S.add(tube([[0, -0.84, -0.06], [0, -0.85, 0.08], [0, -0.88, 0.22]], [[0.06, 0.05], [0.065, 0.05], [0.04, 0.025]], 6), PAL.ironDk, null, { k: 1, smooth: true, vary: 0 }); }
var MS = { k: 1, smooth: true, vary: 0 };
var HERO_DEFS = [
  ['legL', 0, [-0.13, 0.90, 0], heroLeg], ['legR', 0, [0.13, 0.90, 0], heroLeg],
  ['torso', 0, [0, 0.90, 0], function (S) {
    S.add(tube([[0, -0.08, 0], [0, 0.16, 0.0], [0, 0.40, 0.01], [0, 0.56, -0.01], [0, 0.66, 0]], [[0.19, 0.14], [0.17, 0.13], [0.24, 0.17], [0.20, 0.14], [0.08, 0.08]], 10), PAL.ironDk, null, MS);
    S.add(drape({ r0: 0.18, r1: 0.31, h: 0.60, seed: 3, torn: 0.35, fold: 0.13, nf: 6 }), 0x4a433b, mat4(0, 0.02, 0), sm({ g: 0x1c1815, w: function (x, y) { return y < -0.25 ? 0.3 : 0; } }));
    S.add(new THREE.TorusGeometry(0.185, 0.03, 5, 12), PAL.woodDk, mat4(0, 0.03, 0, Math.PI / 2, 0, 0, 1, 0.76, 1), K2);
    [-1, 1].forEach(function (s) { S.add(lump(0.15, 1.0, 0.72, 1.05, 0.03), PAL.iron, mat4(s * 0.27, 0.54, 0, 0, 0, -s * 0.5), MS); S.add(lump(0.12, 1.0, 0.6, 1.0, 0.03), PAL.ironDk, mat4(s * 0.33, 0.45, 0, 0, 0, -s * 0.7), MS); });
    // fener kancası: sırttan başın üstüne, oradan öne
    S.add(tube([[0.05, 0.05, -0.24], [0.08, 0.80, -0.32], [0.14, 1.38, -0.20], [0.20, 1.58, 0.14], [0.24, 1.52, 0.50], [0.25, 1.40, 0.64]], [0.022, 0.024, 0.022, 0.02, 0.016, 0.012], 6, { k: 4 }), 0x4a3a2c, null, SM);
  }],
  ['cape', 'torso', [0, 0.62, -0.02], function (S) { S.add(drape({ r0: 0.20, r1: 0.46, h: 1.36, arc: 1.75, seg: 16, rows: 9, seed: 9, torn: 0.34, fold: 0.12, nf: 7, p: 0.62, flat: 0.86 }), 0x8d857a, null, sm({ g: 0x322d29, w: function (x, y) { return Math.pow(Math.max(0, -y) / 1.3, 1.4) * 0.9; } })); }],
  ['head', 'torso', [0, 0.68, 0.03], function (S) {
    S.add(cyl(0.125, 0.145, 0.30, 12), PAL.iron, mat4(0, 0.13, 0.02), { k: 1, vary: 0.03 }); S.add(cyl(0.10, 0.128, 0.045, 12), PAL.ironDk, mat4(0, 0.30, 0.02), { k: 1 });
    S.add(chip(0.20, 0.022, 0.04, 0.004, S.rnd, 0), 0x050303, mat4(0, 0.165, 0.135), K2); S.add(chip(0.022, 0.24, 0.03, 0.004, S.rnd, 0), PAL.ironDk, mat4(0, 0.0, 0.15), MET);
    S.add(drape({ r0: 0.05, r1: 0.215, h: 0.42, arc: 2.35, seg: 14, rows: 7, seed: 4, torn: 0.08, fold: 0.05, p: 0.42, flat: 1.05 }), 0x90887d, mat4(0, 0.39, 0.0, 0.10), sm({ g: 0x5a534b })); // kukuleta
  }],
  ['armL', 'torso', [-0.29, 0.50, 0], armorArm], ['armR', 'torso', [0.29, 0.50, 0], armorArm],
  ['weapon', 'armR', [0, -0.58, 0], null], ['off', 'armL', [-0.05, -0.40, 0.06], null],
  ['lamp', 'torso', [0.25, 1.40, 0.64], heroLamp]
];
function heroLamp(S) { // demir kafesli fener
  S.add(cyl(0.008, 0.008, 0.10, 4), PAL.iron, mat4(0, -0.05, 0), MET); S.add(cyl(0.025, 0.085, 0.06, 8), PAL.ironDk, mat4(0, -0.12, 0), MET); S.add(cyl(0.085, 0.07, 0.035, 8), PAL.ironDk, mat4(0, -0.345, 0), MET);
  for (var i = 0; i < 6; i++) { var a = i / 6 * 6.283; S.add(cyl(0.006, 0.006, 0.20, 4), PAL.ironDk, mat4(Math.cos(a) * 0.075, -0.24, Math.sin(a) * 0.075), MET); }
  S.add(cyl(0.050, 0.055, 0.15, 7), 0xffd9a0, mat4(0, -0.25, 0), { e: 1, k: 2.45 });
}
function clothArm(S) { S.add(tube([[0, 0.03, 0], [0, -0.18, 0.01], [0, -0.36, 0.01], [0, -0.54, 0.02]], [0.07, 0.058, 0.05, 0.038], 7), PAL.clothDk, null, SM); S.add(lump(0.048, 0.9, 1.15, 0.75, 0.04), PAL.skin, mat4(0, -0.60, 0.02), SM); }
function clothLeg(S) { S.add(tube([[0, 0.02, 0], [0.004, -0.28, 0.02], [0, -0.56, 0.0], [0, -0.82, 0]], [0.09, 0.072, 0.058, 0.046], 7), 0x3a342c, null, SM); S.add(tube([[0, -0.84, -0.05], [0, -0.85, 0.07], [0, -0.87, 0.18]], [[0.05, 0.04], [0.055, 0.04], [0.034, 0.02]], 6), PAL.woodDk, null, SM); }
function lampHook(S) { S.add(tube([[0.05, 0.05, -0.24], [0.08, 0.80, -0.32], [0.14, 1.38, -0.20], [0.20, 1.58, 0.14], [0.24, 1.52, 0.50], [0.25, 1.40, 0.64]], [0.022, 0.024, 0.022, 0.02, 0.016, 0.012], 6, { k: 4 }), 0x4a3a2c, null, SM); }
// Terzi: zırh yok, uzun bez önlük; belinde kısa makas. Fener aynı kancada.
var TAILOR_DEFS = [
  ['legL', 0, [-0.12, 0.90, 0], clothLeg], ['legR', 0, [0.12, 0.90, 0], clothLeg],
  ['torso', 0, [0, 0.90, 0], function (S) {
    S.add(tube([[0, -0.06, 0], [0, 0.18, 0.01], [0, 0.42, 0.02], [0, 0.58, 0.0], [0, 0.66, 0]], [[0.16, 0.12], [0.15, 0.11], [0.20, 0.14], [0.16, 0.11], [0.07, 0.07]], 9), 0x4a433b, null, SM);
    S.add(drape({ r0: 0.16, r1: 0.28, h: 0.78, seed: 14, torn: 0.22, fold: 0.12, nf: 5 }), 0x6a5e50, mat4(0, 0.08, 0.02), sm({ g: 0x2a241e, w: function (x, y) { return y < -0.35 ? 0.35 : 0; } }));
    S.add(new THREE.TorusGeometry(0.17, 0.018, 5, 12), PAL.woodDk, mat4(0, 0.06, 0, Math.PI / 2, 0, 0, 1, 0.78, 1), K2);
    S.add(tube([[0.16, 0.10, 0.12], [0.20, -0.02, 0.14], [0.18, -0.16, 0.12]], [0.012, 0.010, 0.004], 4), PAL.steel, null, MS); // makas
    S.add(tube([[0.20, 0.10, 0.12], [0.16, -0.02, 0.15], [0.19, -0.16, 0.13]], [0.012, 0.010, 0.004], 4), PAL.steel, null, MS);
    lampHook(S);
  }],
  ['cape', 'torso', [0, 0.60, -0.02], function (S) { S.add(drape({ r0: 0.16, r1: 0.34, h: 0.92, arc: 1.55, seg: 14, rows: 8, seed: 18, torn: 0.28, fold: 0.11, nf: 6, p: 0.7, flat: 0.9 }), 0x5c5348, null, sm({ g: 0x241f1b, w: function (x, y) { return Math.pow(Math.max(0, -y) / 0.9, 1.3) * 0.7; } })); }],
  ['head', 'torso', [0, 0.68, 0.03], function (S) {
    S.add(lump(0.13, 0.86, 1.08, 0.96, 0.03), PAL.skin, mat4(0, 0.14, 0.02), sm({ g: PAL.skinDk }));
    S.add(drape({ r0: 0.05, r1: 0.20, h: 0.40, arc: 2.4, seg: 12, rows: 6, seed: 19, torn: 0.12, fold: 0.05, p: 0.45, flat: 1.02 }), 0x6e655a, mat4(0, 0.36, 0.0, 0.08), sm({ g: 0x3a342e }));
    [-1, 1].forEach(function (q) { S.add(lump(0.018, 1.1, 0.7, 0.4, 0, null, 5), 0x1a1410, mat4(q * 0.045, 0.16, 0.12), K2); });
  }],
  ['armL', 'torso', [-0.26, 0.50, 0], clothArm], ['armR', 'torso', [0.26, 0.50, 0], clothArm],
  ['weapon', 'armR', [0, -0.58, 0], null], ['off', 'armL', [-0.04, -0.42, 0.05], null],
  ['lamp', 'torso', [0.25, 1.40, 0.64], heroLamp]
];
// Tabutçu: sırtında kapağı aralık, içi boş tabut. Yürürken cape kemiğiyle sallanır.
var COFFIN_DEFS = [
  ['legL', 0, [-0.13, 0.90, 0], clothLeg], ['legR', 0, [0.13, 0.90, 0], clothLeg],
  ['torso', 0, [0, 0.90, 0], function (S) {
    S.add(tube([[0, -0.08, 0], [0, 0.16, 0.0], [0, 0.40, 0.01], [0, 0.56, -0.01], [0, 0.66, 0]], [[0.18, 0.13], [0.16, 0.12], [0.22, 0.15], [0.18, 0.12], [0.08, 0.08]], 9), 0x3e3830, null, SM);
    S.add(drape({ r0: 0.17, r1: 0.30, h: 0.62, seed: 24, torn: 0.3, fold: 0.12, nf: 5 }), 0x4a4036, mat4(0, 0.02, 0), sm({ g: 0x1c1815, w: function (x, y) { return y < -0.25 ? 0.3 : 0; } }));
    S.add(tube([[-0.16, 0.42, -0.08], [-0.10, 0.08, -0.16], [-0.06, -0.18, -0.10]], [0.018, 0.016, 0.014], 5), PAL.woodDk, null, SM);
    S.add(tube([[0.16, 0.42, -0.08], [0.10, 0.08, -0.16], [0.06, -0.18, -0.10]], [0.018, 0.016, 0.014], 5), PAL.woodDk, null, SM);
    lampHook(S);
  }],
  ['cape', 'torso', [0, 0.62, -0.22], function (S) { // chip tabandan yukarı uzar; üst kenar başın altında, yanlar omuzdan taşar
    S.add(chip(0.40, 0.78, 0.12, 0.010, S.rnd, 0.004), 0x3a281c, mat4(0, -0.70, -0.07), K2);
    S.add(chip(0.32, 0.70, 0.03, 0.006, S.rnd, 0.003), 0x120c08, mat4(0, -0.66, -0.01), K2); // boş iç
    S.add(chip(0.36, 0.74, 0.028, 0.006, S.rnd, 0.003), PAL.wood, mat4(0.10, -0.68, 0.05, 0.15, 0.55, 0), K2); // yana aralık kapak
    S.add(chip(0.42, 0.035, 0.14, 0.005, S.rnd, 0), PAL.iron, mat4(0, -0.48, -0.06), MET);
    S.add(chip(0.42, 0.035, 0.14, 0.005, S.rnd, 0), PAL.iron, mat4(0, -0.10, -0.06), MET);
  }],
  ['head', 'torso', [0, 0.68, 0.03], function (S) {
    S.add(lump(0.128, 0.88, 1.06, 0.96, 0.03), PAL.skinDk, mat4(0, 0.14, 0.02), sm({ g: 0x2a2420 }));
    S.add(drape({ r0: 0.06, r1: 0.21, h: 0.38, arc: 2.3, seg: 12, rows: 6, seed: 27, torn: 0.16, fold: 0.05, p: 0.42, flat: 1.0 }), 0x4a433c, mat4(0, 0.34, 0.0, 0.1), sm({ g: 0x2a2622 }));
  }],
  ['armL', 'torso', [-0.28, 0.50, 0], clothArm], ['armR', 'torso', [0.28, 0.50, 0], clothArm],
  ['weapon', 'armR', [0, -0.58, 0], null], ['off', 'armL', [-0.05, -0.40, 0.06], null],
  ['lamp', 'torso', [0.25, 1.40, 0.64], heroLamp]
];
function heroLookId() {
  var h = state.hero || (typeof currentHero === 'function' ? currentHero() : null);
  return h && BALANCE.heroes[h.cls] ? h.cls : 'knight';
}
function buildHeroMesh() {
  var id = heroLookId(), defs = id === 'tailor' ? TAILOR_DEFS : id === 'coffin' ? COFFIN_DEFS : HERO_DEFS;
  var m = inkMaterial({ body: true, rig: true, rim: 0.40, fill: 0.34, glow: 0xb8a48c, flash: 0xd2381c });
  var g = makeRig(id === 'knight' ? 'hero' : 'hero.' + id, defs, m, 1.10, true);
  g.userData.look = id; player.weaponGroup = g.userData.rig.p.weapon; player.torchFlame = null; return g;
}
function ensureHeroMesh() {
  var id = heroLookId();
  if (player.mesh && player.mesh.userData.look === id) return player.mesh;
  if (player.mesh) {
    if (player.mesh.parent) player.mesh.parent.remove(player.mesh);
    if (player.mesh.userData.rig && player.mesh.userData.rig.mat) player.mesh.userData.rig.mat.dispose();
  }
  player.mesh = buildHeroMesh();
  return player.mesh;
}
// Silahlar: +y yönünde uzanır
function weaponGeo(slot, rarity, kind) {
  var tint = rarity === 'magic' ? 0x8e9cae : rarity === 'rare' ? 0xb59a66 : 0xa09d96, edge = rarity === 'magic' ? 0x6f9ac4 : rarity === 'rare' ? 0xe0a850 : 0xc4c0b6, em = rarity === 'common' ? 0 : 0.5;
  return geo('w' + (kind || slot) + rarity, function (S, r) {
    if (kind === 'mace') { // kısa sap, ağır ve küt demir baş
      S.add(cyl(0.036, 0.042, 0.48, 7), PAL.woodDk, mat4(0, -0.04, 0), K2);
      S.add(cyl(0.044, 0.044, 0.04, 7), 0x3a2a20, mat4(0, 0.08, 0), K2); S.add(cyl(0.044, 0.044, 0.04, 7), 0x3a2a20, mat4(0, 0.18, 0), K2);
      S.add(cyl(0.030, 0.034, 0.68, 7), PAL.woodDk, mat4(0, 0.50, 0), SM);
      S.add(cyl(0.070, 0.056, 0.11, 8), PAL.iron, mat4(0, 0.88, 0), MET);
      S.add(cyl(0.20, 0.23, 0.36, 8), PAL.steel, mat4(0, 1.08, 0), MET);
      for (var mi = 0; mi < 4; mi++) {
        var ma = mi / 4 * 6.2832 + 0.4, cx = Math.cos(ma), cz = Math.sin(ma);
        S.add(chip(0.14, 0.34, 0.20, 0.024, r, 0.004), tint, mat4(cx * 0.22, 0.91, cz * 0.22, 0, Math.PI / 2 - ma, 0), MET);
      }
      S.add(cyl(0.15, 0.08, 0.10, 8), edge, mat4(0, 1.28, 0), MET);
      S.add(lump(0.055, 1, 0.7, 1, 0), PAL.ironDk, mat4(0, -0.32, 0), MS);
    } else if (kind === 'halberd') { // uzun sap, balta ağzı, saplama ucu, kanca
      S.add(tube([[0, -0.55, 0], [0.01, 0.6, 0], [0, 1.85, 0]], [0.028, 0.026, 0.024], 6), PAL.woodDk, null, SM);
      var hb = new THREE.Shape(); hb.moveTo(0.0, 1.42); hb.lineTo(0.28, 1.36); hb.quadraticCurveTo(0.40, 1.18, 0.30, 1.02); hb.lineTo(0.0, 1.12); hb.closePath();
      S.add(extr(hb, 0.03, 0.01), tint, mat4(0, 0, -0.015), MET); S.add(extr(polyShape([[-0.03, 1.78], [0.03, 1.78], [0.02, 2.05], [0, 2.22], [-0.02, 2.05]]), 0.02, 0.006), edge, mat4(0, 0, -0.01), MET);
      S.add(tube([[0, 1.55, 0], [-0.16, 1.62, 0], [-0.22, 1.48, 0]], [0.016, 0.014, 0.006], 5), PAL.iron, null, MS);
    } else if (kind === 'bow') { // mezar yayı: kalın kol, kemik uç, okunur kiriş
      S.add(cyl(0.042, 0.048, 0.34, 7), PAL.woodDk, mat4(0, 0, 0), K2);
      S.add(cyl(0.050, 0.050, 0.05, 7), 0x3a2a20, mat4(0, 0.10, 0), K2); S.add(cyl(0.050, 0.050, 0.05, 7), 0x3a2a20, mat4(0, -0.10, 0), K2);
      S.add(tube([[0, 0.16, 0.02], [0.06, 0.46, 0.10], [-0.08, 0.78, 0.20], [0.10, 1.04, 0.06], [0.03, 1.22, -0.12]], [0.040, 0.034, 0.026, 0.020, 0.014], 6), PAL.wood, null, SM);
      S.add(tube([[0, -0.16, 0.02], [-0.06, -0.46, 0.10], [0.08, -0.78, 0.20], [-0.09, -1.04, 0.06], [-0.02, -1.22, -0.12]], [0.040, 0.034, 0.026, 0.020, 0.014], 6), PAL.wood, null, SM);
      S.add(lump(0.028, 0.8, 1.6, 0.8, 0), PAL.bone, mat4(0.03, 1.24, -0.12), K2); S.add(lump(0.028, 0.8, 1.6, 0.8, 0), PAL.bone, mat4(-0.02, -1.24, -0.12), K2);
      S.add(tube([[0.03, 1.20, -0.12], [0.02, 0.48, -0.26], [0, 0, -0.32], [0.02, -0.48, -0.26], [-0.02, -1.20, -0.12]], [0.010, 0.009, 0.009, 0.009, 0.010], 4), 0xd2c6ae, null, K2);
      if (em) S.add(cyl(0.052, 0.052, 0.035, 7), edge, mat4(0, 0.02, 0), { k: 1, e: em });
    } else if (kind === 'crossbow') { // kaburga arbaleti: geniş gövde, enine yay, rayda cıvata
      S.add(tube([[0, -0.42, 0], [0.01, 0.08, 0.02], [0, 0.70, 0]], [0.055, 0.062, 0.042], 6), PAL.woodDk, null, SM);
      S.add(chip(0.12, 0.62, 0.07, 0.01, r, 0.004), PAL.wood, mat4(0, 0.06, 0.04), K2);
      S.add(chip(0.14, 0.24, 0.09, 0.012, r, 0.004), 0x3a2a20, mat4(0, -0.28, 0.02), K2);
      S.add(tube([[-0.78, 0.68, 0.03], [-0.40, 0.76, 0.14], [0, 0.78, 0.06], [0.40, 0.76, 0.14], [0.78, 0.68, 0.03]], [0.022, 0.034, 0.040, 0.034, 0.022], 6), PAL.wood, null, SM);
      S.add(cyl(0.028, 0.018, 0.07, 5), tint, mat4(-0.78, 0.68, 0.03, 0, 0, 1.57), MET); S.add(cyl(0.028, 0.018, 0.07, 5), tint, mat4(0.78, 0.68, 0.03, 0, 0, 1.57), MET);
      S.add(tube([[-0.76, 0.68, 0.03], [0, 0.68, -0.16], [0.76, 0.68, 0.03]], [0.010, 0.010, 0.010], 4), 0xd2c6ae, null, K2);
      S.add(tube([[-0.12, 0.78, 0.04], [-0.14, 0.98, 0.04], [0.14, 0.98, 0.04], [0.12, 0.78, 0.04]], [0.018, 0.018, 0.018, 0.018], 5), PAL.iron, null, MET);
      S.add(cyl(0.020, 0.020, 0.46, 5), PAL.bone, mat4(0, 0.50, 0.07, 1.5708), K2); S.add(new THREE.ConeGeometry(0.042, 0.12, 4), edge, mat4(0, 0.78, 0.07, 1.5708), MET);
      S.add(chip(0.028, 0.09, 0.036, 0.004, r, 0), PAL.ironDk, mat4(0, -0.08, -0.06), MET);
      if (em) S.add(chip(0.07, 0.18, 0.024, 0.004, r, 0), edge, mat4(0, 0.20, 0.08), { k: 1, e: em });
    } else if (slot === 0) { // uzun, kertikli kılıç
      S.add(extr(polyShape([[-0.055, 0.08], [0.055, 0.08], [0.052, 0.5], [0.038, 0.53], [0.05, 0.56], [0.044, 1.02], [0.030, 1.05], [0.04, 1.09], [0.030, 1.28], [0, 1.44], [-0.034, 1.26], [-0.05, 0.6]]), 0.018, 0.008), tint, mat4(0, 0, -0.009), MET);
      S.add(chip(0.014, 1.02, 0.034, 0.002, r, 0), edge, mat4(0, 0.12, 0), { k: 1, e: em });
      S.add(tube([[-0.19, 0.075, 0], [0, 0.05, 0], [0.19, 0.075, 0]], [0.018, 0.026, 0.018], 5), PAL.ironDk, null, MS); S.add(cyl(0.024, 0.027, 0.24, 6), PAL.woodDk, mat4(0, -0.07, 0), K2); S.add(lump(0.042, 1, 1, 0.7, 0), PAL.ironDk, mat4(0, -0.21, 0), MS);
    } else if (kind === 'shovel') { // mezarcı küreği: ağzı toprakla körelmiş
      S.add(tube([[0, -0.40, 0], [0.012, 0.4, 0], [0, 1.06, 0]], [0.030, 0.028, 0.032], 6), PAL.woodDk, null, SM); S.add(tube([[-0.11, -0.44, 0], [0, -0.40, 0], [0.11, -0.44, 0]], [0.022, 0.026, 0.022], 5), PAL.woodDk, null, SM);
      S.add(tube([[0, 0.92, 0], [0, 1.12, 0.01]], [0.042, 0.050], 6), PAL.ironDk, null, MS);
      S.add(extr(polyShape([[-0.20, 1.10], [0.20, 1.10], [0.225, 1.34], [0.17, 1.58], [0.05, 1.74], [-0.03, 1.72], [-0.16, 1.60], [-0.225, 1.36]]), 0.022, 0.010), tint, mat4(0, 0, -0.011), MET);
      S.add(chip(0.035, 0.44, 0.05, 0.01, r, 0), PAL.ironDk, mat4(0, 1.10, 0.006), MET); S.add(extr(polyShape([[-0.17, 1.52], [0.18, 1.50], [0.05, 1.745], [-0.03, 1.725]]), 0.034, 0.006), em ? edge : 0x2e241c, mat4(0, 0, -0.017), em ? { k: 1, e: em } : K2);
    } else if (slot === 1) { // cellat baltası
      S.add(tube([[0, -0.46, 0], [0.01, 0.5, 0], [0, 1.52, 0]], [0.034, 0.030, 0.034], 6), PAL.woodDk, null, SM);
      var sh = new THREE.Shape(); sh.moveTo(0.0, 1.10); sh.lineTo(0.22, 1.06); sh.quadraticCurveTo(0.30, 0.86, 0.26, 0.62); sh.quadraticCurveTo(0.56, 0.82, 0.58, 1.14); sh.quadraticCurveTo(0.58, 1.40, 0.44, 1.62); sh.quadraticCurveTo(0.36, 1.46, 0.22, 1.40); sh.lineTo(0.0, 1.38); sh.closePath();
      S.add(extr(sh, 0.035, 0.012), tint, mat4(0, 0, -0.018), MET); if (em) S.add(extr(polyShape([[0.50, 0.84], [0.60, 1.14], [0.47, 1.58], [0.53, 1.14]]), 0.05, 0), edge, mat4(0, 0, -0.025), { k: 1, e: em }); S.add(chip(0.12, 0.34, 0.10, 0.02, r, 0), PAL.ironDk, mat4(0, 1.07, 0), MET);
    } else { // kömürleşmiş dal, ucunda sıkışmış köz
      S.add(tube([[0, -0.52, 0], [0.03, 0.1, 0.01], [-0.03, 0.7, 0], [0.02, 1.25, 0.02]], [0.028, 0.034, 0.030, 0.045], 6, { j: 0.12 }), 0x2c221c, null, SM);
      [0, 1, 2, 3].forEach(function (i) { var a = i * 1.571 + 0.4, c = Math.cos(a), s = Math.sin(a); S.add(tube([[0.02, 1.22, 0.02], [c * 0.13, 1.40, s * 0.13], [c * 0.10, 1.60, s * 0.10], [c * 0.02, 1.70 + i * 0.03, s * 0.02]], [0.026, 0.022, 0.015, 0.004], 5), 0x2c221c, null, SM); });
      S.add(lump(0.085, 1, 1.25, 1, 0.12), rarity === 'common' ? PAL.ember : edge, mat4(0.01, 1.45, 0.01), { e: 1, k: 2, smooth: true });
    }
  });
}
function quiverGeo(kind) {
  return geo('quiver_' + kind, function (S, r) {
    S.add(cyl(0.055, 0.070, 0.42, 7), 0x3a2c22, mat4(0, 0, 0), K2);
    S.add(cyl(0.074, 0.074, 0.03, 7), PAL.ironDk, mat4(0, 0.20, 0), MET);
    S.add(tube([[0.04, 0.16, 0], [0.10, 0.02, -0.02], [0.02, -0.16, 0.02]], [0.012, 0.010, 0.008], 4), PAL.woodDk, null, SM);
    var n = kind === 'crossbow' ? 3 : 4;
    for (var i = 0; i < n; i++) {
      var x = (i - (n - 1) / 2) * 0.028, tall = kind === 'crossbow' ? 0.28 : 0.46;
      S.add(cyl(0.008, 0.008, tall, 4), PAL.bone, mat4(x, 0.22 + tall * 0.35, 0.01), K2);
      if (kind === 'crossbow') S.add(new THREE.ConeGeometry(0.016, 0.05, 4), PAL.iron, mat4(x, 0.22 + tall * 0.78, 0.01), MET);
      else { S.add(chip(0.05, 0.012, 0.05, 0.002, r, 0), PAL.boneDk, mat4(x, 0.22 + tall * 0.72, 0.01), K2); S.add(chip(0.012, 0.05, 0.05, 0.002, r, 0), 0x4a4036, mat4(x, 0.22 + tall * 0.72, 0.01), K2); }
    }
  });
}
function shieldGeo() {
  return geo('shield', function (S, r) { // yarılmış tahta kalkan
    var o = [[-0.27, 0.34], [0.27, 0.34], [0.28, 0.02], [0.17, -0.28], [0, -0.46], [-0.17, -0.28], [-0.28, 0.02]];
    S.add(extr(polyShape(o), 0.03, 0.01), PAL.woodDk, mat4(0, 0, -0.01), K2); for (var i = 0; i < 4; i++) S.add(chip(0.125, 0.60 - Math.abs(i - 1.5) * 0.17, 0.03, 0.01, r, 0.004), i % 2 ? 0x5a3f2c : 0x4a3424, mat4(-0.20 + i * 0.133, -0.27 + Math.abs(i - 1.5) * 0.11, 0.035), { k: 2, vary: 0.05 });
    for (i = 0; i < 7; i++) { var a = o[i], b = o[(i + 1) % 7]; S.add(tube([[a[0], a[1], 0.03], [b[0], b[1], 0.03]], [0.02, 0.02], 5), PAL.iron, null, MS); } S.add(chip(0.50, 0.05, 0.03, 0.005, r, 0), PAL.iron, mat4(0, 0.10, 0.05), MET); S.add(lump(0.075, 1, 1, 0.7, 0), PAL.iron, mat4(0, 0.12, 0.07), MS);
  });
}
// Üç kollu demir şamdan: hem yerde durur hem elde taşınır
var CANDLE_TIPS = [[-0.30, 1.50], [0, 1.46], [0.30, 1.50]];
function candleGeo() {
  return geo('candle', function (S, r) {
    for (var i = 0; i < 3; i++) { var a = i * 2.094 + 0.5; S.add(tube([[0, 0.16, 0], [Math.sin(a) * 0.12, 0.10, Math.cos(a) * 0.12], [Math.sin(a) * 0.24, 0.02, Math.cos(a) * 0.24]], [0.026, 0.022, 0.028], 5), PAL.ironDk, null, MS); }
    S.add(tube([[0, 0.12, 0], [0.012, 0.6, 0], [0, 1.24, 0]], [0.030, 0.022, 0.028], 6), PAL.iron, null, MS); S.add(lump(0.055, 1, 0.8, 1, 0), PAL.ironDk, mat4(0, 0.66, 0), MS);
    S.add(tube([[-0.30, 1.32, 0], [-0.24, 1.16, 0], [0, 1.10, 0], [0.24, 1.16, 0], [0.30, 1.32, 0]], [0.020, 0.024, 0.030, 0.024, 0.020], 6), PAL.iron, null, MS);
    CANDLE_TIPS.forEach(function (c, i) { S.add(cyl(0.070, 0.035, 0.045, 8), PAL.ironDk, mat4(c[0], c[1] - 0.17, 0), MET); S.add(cyl(0.030, 0.038, 0.13, 7), 0x9c8f74, mat4(c[0], c[1] - 0.085, 0), K2); S.add(tube([[c[0] + 0.035, c[1] - 0.05, 0.01], [c[0] + 0.045, c[1] - 0.17, 0.015], [c[0] + 0.042, c[1] - 0.24 - i * 0.02, 0.01]], [0.010, 0.013, 0.005], 5), 0x9c8f74, null, SM); });
  });
}
function buildCandleMesh() {
  var m = new THREE.Mesh(candleGeo(), ART.solidMat); m.userData.light = { x: 0, y: 1.5, z: 0, r: 5.0, c: new THREE.Color(1.0, 0.55, 0.22) }; return m;
}
var carried = null; // baş üstünde taşınan fıçının ağı
var gearMat = null; // silah ve kalkan ayrı ağ: gövdeyle aynı değerleri paylaşır
function updateHeroWeaponMesh() {
  if (!player.mesh) return; var p = player.mesh.userData.rig.p, m, s = player.activeSlot;
  if (!gearMat) { gearMat = inkMaterial({ body: true }); } gearMat.uniforms = player.mesh.userData.rig.mat.uniforms; m = gearMat;
  while (p.weapon.children.length) p.weapon.remove(p.weapon.children[0]); while (p.off.children.length) p.off.remove(p.off.children[0]);
  if (!p.back) { p.back = new THREE.Group(); p.torso.add(p.back); }
  while (p.back.children.length) p.back.remove(p.back.children[0]);
  if (carried) { carried.parent.remove(carried); carried = null; }
  var ranged = player.weapons[3], rk = ranged ? (ranged.kind || 'bow') : null, holdingRanged = !player.held && s === 3 && rk;
  if (rk) {
    var coffin = heroLookId() === 'coffin';
    if (!holdingRanged) {
      var sl = new THREE.Mesh(weaponGeo(3, ranged.rarity, rk), m); sl.scale.setScalar(rk === 'crossbow' ? 1.02 : 0.98);
      sl.position.set(coffin ? 0.22 : 0.02, coffin ? 0.16 : 0.22, coffin ? -0.52 : -0.36);
      sl.rotation.set(rk === 'crossbow' ? 0.35 : 0.12, coffin ? 0.7 : 0.25, rk === 'crossbow' ? 1.15 : 0.72);
      maskable(sl, m, true); p.back.add(sl);
    }
    var qv = new THREE.Mesh(quiverGeo(rk), m); qv.scale.setScalar(1.28); qv.position.set(coffin ? -0.34 : -0.30, 0.34, coffin ? -0.44 : -0.32); qv.rotation.set(0.35, 0.1, 0.55); maskable(qv, m, true); p.back.add(qv);
  }
  if (player.held) {
    if (player.held.id === 'barrel') { carried = new THREE.Mesh(buildBarrelMesh(0, 0, 'barrel').geometry, m); carried.scale.setScalar(0.85); carried.position.set(0, 1.18, 0.10); carried.rotation.z = 0.10; p.torso.add(carried); }
    else { var cn = new THREE.Mesh(candleGeo(), m); cn.position.y = -0.50; cn.rotation.y = -Math.PI / 2; maskable(cn, m, true); p.weapon.add(cn); }
    return;
  }
  if (holdingRanged) {
    var rw = new THREE.Mesh(weaponGeo(3, ranged.rarity, rk), m);
    if (rk === 'crossbow') { rw.scale.setScalar(1.12); rw.rotation.set(1.42, 0.08, 0); rw.position.set(0.02, 0.02, 0.10); maskable(rw, m, true); p.weapon.add(rw); }
    else { rw.scale.setScalar(1.02); rw.rotation.set(-0.05, 1.25, -0.2); rw.position.set(-0.10, 0.04, 0.18); maskable(rw, m, true); p.off.add(rw); }
    return;
  }
  var w = new THREE.Mesh(weaponGeo(s, player.weapons[s].rarity, player.weapons[s].kind), m); w.rotation.y = s === 0 ? -Math.PI / 2 : s === 1 ? -0.75 : -0.2; maskable(w, m, true); p.weapon.add(w);
  if (s === 0 && weaponKind(0) !== 'mace') { var sh = new THREE.Mesh(shieldGeo(), m); sh.rotation.y = -0.35; maskable(sh, m, true); p.off.add(sh); }
}

/* ---------- Düşmanlar: mezarından kalkan kefenliler ---------- */
var EYE = 0xd9dcc4;
function thinArm(S, L, c, curl) { S.add(tube([[0, 0.03, 0], [0, -L * 0.24, 0.0], [0, -L * 0.47, -0.02], [0, -L * 0.70, 0.0], [0, -L * 0.92, 0.03]], [0.052, 0.040, 0.043, 0.032, 0.024], 7), c || PAL.skin, null, sm({ g: PAL.skinDk })); hand(S, 0, -L * 0.95, 0.03, 1.15, c || PAL.skin, curl === undefined ? 0.8 : curl); }
function thinLeg(S) { S.add(tube([[0, 0.03, 0], [0.01, -0.22, 0.03], [0, -0.45, 0.05], [0, -0.68, 0.0], [0, -0.88, -0.02]], [0.085, 0.058, 0.056, 0.042, 0.032], 7), PAL.skin, null, sm({ g: PAL.skinDk })); S.add(tube([[0, -0.88, -0.05], [0, -0.90, 0.07], [0, -0.915, 0.20]], [[0.035, 0.03], [0.045, 0.028], [0.035, 0.012]], 6), PAL.skinDk, null, SM); }
// Kuru, çenesi düşmüş yüz
function deadFace(S, s, eyes) {
  S.add(lump(0.15 * s, 0.82, 1.08, 1.0, 0.035), PAL.skin, mat4(0, 0.17 * s, 0), sm({ g: PAL.skinDk }));
  [-1, 1].forEach(function (q) { S.add(lump(0.040 * s, 1.0, 1.15, 0.6, 0, null, 6), 0x080606, mat4(q * 0.055 * s, 0.185 * s, 0.118 * s), K2); S.add(tube([[q * 0.095 * s, 0.13 * s, 0.09 * s], [q * 0.06 * s, 0.10 * s, 0.135 * s]], [0.022 * s, 0.012 * s], 5), PAL.skin, null, SM); if (eyes) S.add(new THREE.OctahedronGeometry(0.0215 * s, 0), EYE, mat4(q * 0.055 * s, 0.185 * s, 0.140 * s), { e: 1, k: 2 }); });
  S.add(lump(0.055 * s, 0.85, 1.75, 0.6, 0, null, 7), 0x060404, mat4(0, 0.015 * s, 0.105 * s), K2); // açık ağız
  S.add(tube([[-0.075 * s, 0.09 * s, 0.03 * s], [-0.062 * s, -0.05 * s, 0.08 * s], [0, -0.095 * s, 0.125 * s], [0.062 * s, -0.05 * s, 0.08 * s], [0.075 * s, 0.09 * s, 0.03 * s]], [0.018 * s, 0.022 * s, 0.026 * s, 0.022 * s, 0.018 * s], 5), PAL.skin, null, sm({ g: PAL.skinDk }));
}
var ENEMY_DEFS = {
  // Kefenli: iki büklüm, kolları dizinde
  skeleton_warrior: [
    ['legL', 0, [-0.12, 0.92, 0], thinLeg], ['legR', 0, [0.12, 0.92, 0], thinLeg],
    ['torso', 0, [0, 0.92, 0], function (S) {
      S.add(tube([[0, -0.06, 0], [0, 0.14, 0.02], [0, 0.34, 0.04], [0, 0.54, 0.13], [0, 0.66, 0.24]], [[0.14, 0.10], [0.095, 0.075], [0.165, 0.12], [0.18, 0.11], [0.05, 0.05]], 10, { j: 0.03 }), PAL.skin, null, sm({ g: PAL.skinDk }));
      for (var i = 0; i < 5; i++) S.add(new THREE.TorusGeometry(0.155 - Math.abs(i - 2.4) * 0.012, 0.013, 4, 12), 0x9a8c78, mat4(0, 0.27 + i * 0.062, 0.05 + i * 0.022, Math.PI / 2 + 0.42, 0, 0, 1, 0.74, 1), K2);
      for (i = 0; i < 6; i++) S.add(lump(0.026, 1, 0.8, 1.2, 0, null, 5), 0x9a8c78, mat4(0, 0.10 + i * 0.085, -0.075 + i * 0.012 + (i > 3 ? (i - 3) * 0.05 : 0)), SM);
      S.add(drape({ r0: 0.14, r1: 0.25, h: 0.80, seed: 21, torn: 0.62, fold: 0.16, nf: 5 }), PAL.linen, mat4(0, 0.03, 0), sm({ g: PAL.linenDk, w: function (x, y) { return y < -0.2 ? 0.55 : 0; } }));
      S.add(drape({ r0: 0.17, r1: 0.23, h: 0.46, arc: 1.5, seg: 10, seed: 33, torn: 0.55, fold: 0.14 }), PAL.linen, mat4(0.04, 0.66, 0.12, 0.25, 0.7), sm({ g: PAL.linenDk, w: function (x, y) { return Math.max(0, 0.6 - y) * 0.4; } }));
    }],
    ['head', 'torso', [0, 0.68, 0.27], function (S) { S.base = mat4(0, 0, 0, 0.1, 0.12, 0.30); deadFace(S, 1.06, true); S.add(new THREE.TorusGeometry(0.128, 0.022, 4, 10), PAL.linen, mat4(0, 0.27, 0, Math.PI / 2 - 0.35, 0.2, 0, 1, 1.15, 1.3), K2); S.add(new THREE.TorusGeometry(0.135, 0.018, 4, 10), PAL.linenDk, mat4(0, 0.21, -0.01, Math.PI / 2 + 0.5, 0, 0, 1, 1.12, 1.2), K2); S.base = null; strip(S, -0.11, 0.24, -0.08, 0.04, 0.52, 7); }],
    ['armL', 'torso', [-0.20, 0.55, 0.13], function (S) { thinArm(S, 1.02); strip(S, 0.0, -0.34, -0.04, 0.045, 0.46, 3); }],
    ['armR', 'torso', [0.20, 0.55, 0.13], function (S) { thinArm(S, 0.98); strip(S, 0.0, -0.42, -0.04, 0.04, 0.34, 9); }],
    ['weapon', 'armR', [0, -0.96, 0.03], function (S) { S.base = mat4(0, 0, 0, 0, -Math.PI / 2, 0); S.add(extr(polyShape([[-0.03, 0.06], [0.03, 0.06], [0.045, 0.30], [0.085, 0.36], [0.075, 0.62], [0.10, 0.74], [0.02, 0.88], [-0.045, 0.70], [-0.035, 0.40]]), 0.02, 0), 0x6e5a4a, mat4(0, 0, -0.01), MET); S.add(cyl(0.02, 0.024, 0.2, 5), PAL.woodDk, mat4(0, 0, 0), K2); S.base = null; }]
  ],
  // Savrulan: Kefenliden küçük; sırtındaki çözülmüş sargı koşarken savrulur
  rag_runner: [
    ['legL', 0, [-0.10, 0.78, 0], thinLeg], ['legR', 0, [0.10, 0.78, 0], thinLeg],
    ['torso', 0, [0, 0.78, 0], function (S) {
      S.add(tube([[0, -0.04, 0], [0, 0.16, 0.02], [0, 0.36, 0.03], [0, 0.50, 0.02]], [[0.12, 0.09], [0.10, 0.08], [0.14, 0.10], [0.05, 0.05]], 8), PAL.skin, null, sm({ g: PAL.skinDk }));
      S.add(drape({ r0: 0.12, r1: 0.22, h: 0.62, seed: 44, torn: 0.7, fold: 0.16, nf: 5 }), PAL.linen, mat4(0, 0.02, 0), sm({ g: PAL.linenDk, w: 0.45 }));
    }],
    ['cape', 'torso', [0, 0.48, -0.04], function (S) { S.add(drape({ r0: 0.08, r1: 0.20, h: 1.15, arc: 1.2, seg: 10, rows: 7, seed: 48, torn: 0.55, fold: 0.14, nf: 4 }), 0x8a7d68, null, sm({ g: PAL.linenDk, w: function (x, y) { return Math.max(0, -y) * 0.5; } })); }],
    ['head', 'torso', [0, 0.52, 0.06], function (S) { deadFace(S, 0.92, true); }],
    ['armL', 'torso', [-0.16, 0.42, 0.04], function (S) { thinArm(S, 0.82); }],
    ['armR', 'torso', [0.16, 0.42, 0.04], function (S) { thinArm(S, 0.80); }],
    ['weapon', 'armR', [0, -0.78, 0.02], function (S) { S.add(tube([[0, 0.02, 0], [0.01, -0.22, 0.02], [0, -0.40, 0]], [0.018, 0.014, 0.006], 4), PAL.boneDk, null, SM); }]
  ],
  // Kör Okçu: başında çuval, sesle nişan alır; okunun ucu karanlıkta kızarır
  bone_archer: [
    ['legL', 0, [-0.10, 0.92, 0], thinLeg], ['legR', 0, [0.10, 0.92, 0], thinLeg],
    ['torso', 0, [0, 0.92, 0], function (S) {
      S.add(tube([[0, -0.05, 0], [0, 0.2, 0], [0, 0.46, 0.01], [0, 0.66, 0.0], [0, 0.76, 0.02]], [[0.13, 0.10], [0.10, 0.08], [0.17, 0.11], [0.15, 0.09], [0.045, 0.045]], 9), PAL.skinDk, null, SM);
      S.add(drape({ r0: 0.15, r1: 0.31, h: 1.50, rows: 10, seg: 16, seed: 41, torn: 0.24, fold: 0.15, nf: 6, p: 0.9 }), 0x4d463d, mat4(0, 0.70, 0), sm({ g: 0x15120f, w: function (x, y) { return y < 0 ? 0.5 : y < 0.3 ? 0.2 : 0; } }));
      S.add(tube([[0.16, 0.2, -0.16], [-0.06, 0.78, -0.18]], [0.065, 0.075], 7), PAL.woodDk, null, SM); for (var i = 0; i < 5; i++) S.add(cyl(0.008, 0.008, 0.34, 4), PAL.boneDk, mat4(-0.10 + (i % 3) * 0.035, 0.90 + (i % 2) * 0.04, -0.20 + (i > 2 ? 0.04 : 0), 0, 0, 0.36), K2);
    }],
    ['cape', 'torso', [0, 0.70, -0.02], function (S) { S.add(drape({ r0: 0.18, r1: 0.27, h: 0.62, arc: 2.1, seed: 52, torn: 0.5, fold: 0.13 }), 0x5b5247, null, sm({ g: 0x211c18, w: function (x, y) { return Math.max(0, -y); } })); }],
    ['head', 'torso', [0, 0.76, 0.03], function (S) { S.base = mat4(0, 0, 0, 0.12, 0, -0.26); S.add(tube([[0, -0.05, 0], [0, 0.03, 0.0], [0, 0.16, 0.015], [0, 0.29, 0.0], [0.03, 0.36, -0.03]], [0.115, 0.072, [0.145, 0.150], [0.115, 0.12], 0.035], 11, { j: 0.06, k: 4 }), 0x8a7a60, null, sm({ g: 0x4c4132 })); S.add(new THREE.TorusGeometry(0.078, 0.016, 4, 9), PAL.woodDk, mat4(0, 0.025, 0, Math.PI / 2), K2);
      S.add(tube([[-0.05, 0.10, 0.145], [0, 0.085, 0.162], [0.055, 0.105, 0.145]], [0.007, 0.010, 0.007], 4), 0x0a0605, null, K2); for (var i = 0; i < 5; i++) S.add(chip(0.006, 0.045, 0.01, 0.001, S.rnd, 0), 0x0a0605, mat4(-0.046 + i * 0.024, 0.07, 0.157), K2); // dikilmiş ağız
      [-1, 1].forEach(function (q) { S.add(lump(0.030, 1.2, 0.8, 0.3, 0.1, null, 6), 0x1a0b08, mat4(q * 0.055, 0.20, 0.150), K2); S.add(tube([[q * 0.055, 0.19, 0.155], [q * 0.058, 0.12, 0.158]], [0.008, 0.003], 4), 0x1a0b08, null, K2); }); S.base = null; }],
    ['armL', 'torso', [-0.19, 0.62, 0.02], function (S) { thinArm(S, 0.86, PAL.skin); }], ['armR', 'torso', [0.19, 0.62, 0.02], function (S) { thinArm(S, 0.86, PAL.skin); }],
    ['bow', 'armL', [0, -0.86, 0.04], function (S) {
      S.add(tube([[0, -0.72, -0.16], [0, -0.42, 0.03], [0, -0.1, 0.07], [0, 0.1, 0.07], [0, 0.42, 0.03], [0, 0.72, -0.16]], [0.012, 0.022, 0.026, 0.026, 0.022, 0.012], 5), 0x3e3026, null, SM); S.add(cyl(0.005, 0.005, 1.44, 3), PAL.boneDk, mat4(0, 0, -0.16), K2);
      S.add(cyl(0.008, 0.008, 0.70, 4), PAL.boneDk, mat4(0, 0, 0.12, Math.PI / 2), K2); S.add(new THREE.OctahedronGeometry(0.035, 0), 0xff7a28, mat4(0, 0, 0.50, 0, 0, 0, 0.7, 0.7, 1.5), { e: 1, k: 2.45 }); }]
  ],
  // Şişkin: suda kalmış gibi; içindeki gaz tutuşunca derisinden ışık sızar
  bloat_zombie: [
    ['legL', 0, [-0.22, 0.52, 0], function (S) { S.add(tube([[0, 0.05, 0], [0, -0.2, 0.03], [0, -0.42, 0]], [0.16, 0.12, 0.085], 8), 0x6f6a58, null, sm({ g: 0x34302a })); S.add(tube([[0, -0.46, -0.05], [0, -0.47, 0.08], [0, -0.49, 0.22]], [[0.08, 0.05], [0.09, 0.05], [0.06, 0.02]], 7), 0x4a463b, null, SM); }], ['legR', 0, [0.22, 0.52, 0], function (S) { S.add(tube([[0, 0.05, 0], [0, -0.2, 0.03], [0, -0.42, 0]], [0.16, 0.12, 0.085], 8), 0x6f6a58, null, sm({ g: 0x34302a })); S.add(tube([[0, -0.46, -0.05], [0, -0.47, 0.08], [0, -0.49, 0.22]], [[0.08, 0.05], [0.09, 0.05], [0.06, 0.02]], 7), 0x4a463b, null, SM); }],
    ['torso', 0, [0, 0.52, 0], function (S) {
      S.add(lump(0.52, 1.02, 0.94, 1.0, 0.035, null, 16), 0x868069, mat4(0, 0.34, 0.06), sm({ g: 0x3d3a30 })); S.add(lump(0.36, 1.22, 0.8, 0.9, 0.04, null, 12), 0x79735e, mat4(0, 0.78, -0.04), sm({ g: 0x5a5546 }));
      for (var i = 0; i < 9; i++) { var a = -1.1 + i * 0.28, y = 0.14 + (i * 37 % 10) * 0.045, R = 0.525; S.add(tube([[Math.sin(a) * R * 0.99, y, 0.06 + Math.cos(a) * R * 0.98], [Math.sin(a + 0.09) * R * 1.02, y + 0.13, 0.06 + Math.cos(a + 0.09) * R], [Math.sin(a - 0.02) * R * 0.93, y + 0.29, 0.06 + Math.cos(a - 0.02) * R * 0.92]], [0.004, 0.011, 0.004], 4), 0x35332f, null, K2); }
      [0.12, 0.50].forEach(function (y, q) { S.add(new THREE.TorusGeometry(q ? 0.505 : 0.47, 0.022, 5, 20), PAL.woodDk, mat4(0, y + 0.02, 0.06, Math.PI / 2 + (q ? 0.16 : -0.12), 0, 0, 1.02, 1, 1.2), K2); });
      S.add(drape({ r0: 0.42, r1: 0.44, h: 0.38, seed: 61, torn: 0.7, fold: 0.07 }), PAL.linen, mat4(0, 0.10, 0.04), sm({ g: PAL.linenDk, w: 0.2 }));
    }],
    ['zombieSacs', 'torso', [0, 0.34, 0.06], function (S) { [[-0.24, 0.10, 0.42, 0.13], [0.20, -0.10, 0.45, 0.15], [0.34, 0.20, 0.27, 0.10], [-0.36, -0.12, 0.28, 0.11], [0.02, 0.28, 0.40, 0.09]].forEach(function (c) { S.add(lump(c[3], 1, 1, 0.55, 0.05, null, 8), 0xa39a7c, mat4(c[0], c[1], c[2], 0, Math.atan2(c[0], c[2])), sm({ g: 0x7a4a3c })); }); }],
    ['head', 'torso', [0.03, 0.96, 0.16], function (S) { // yüzü yok: derisi kapanmış, yalnız ağız
      S.base = mat4(0, 0, 0, -0.30, 0, 0.16); S.add(lump(0.155, 0.95, 1.12, 1.0, 0.05), 0x868069, mat4(0, 0.13, 0), sm({ g: 0x4d493c })); [-1, 1].forEach(function (q) { S.add(lump(0.036, 1.3, 0.6, 0.35, 0.1, null, 6), 0x3b372d, mat4(q * 0.06, 0.18, 0.137), K2); });
      S.add(tube([[-0.012, 0.115, 0.148], [0.0, 0.03, 0.158], [0.008, -0.055, 0.118]], [0.008, 0.030, 0.007], 6), 0x070404, null, K2); S.add(new THREE.TorusGeometry(0.15, 0.02, 4, 12), PAL.woodDk, mat4(0, 0.0, -0.01, Math.PI / 2), K2); S.base = null; }],
    ['armL', 'torso', [-0.40, 0.84, 0.0], function (S) { S.add(tube([[0, 0.05, 0], [0, -0.3, 0], [0, -0.62, 0.02], [0, -0.80, 0.04]], [0.12, 0.085, 0.07, 0.045], 7), 0x79735e, null, sm({ g: 0x3d3a30 })); hand(S, 0, -0.84, 0.04, 1.5, 0x6f6a58, 0.7); }], ['armR', 'torso', [0.40, 0.84, 0.0], function (S) { S.add(tube([[0, 0.05, 0], [0, -0.3, 0], [0, -0.62, 0.02], [0, -0.80, 0.04]], [0.12, 0.085, 0.07, 0.045], 7), 0x79735e, null, sm({ g: 0x3d3a30 })); hand(S, 0, -0.84, 0.04, 1.5, 0x6f6a58, 0.7); }]
  ],
  /* Mahzen Gardiyanı: ölüleri nişlerinden toplayan. Sırtında sarılı bedenler, elinde uzun kanca. Fener ona ancak göğsüne kadar yeter. */
  crypt_warden: [
    ['legL', 0, [-0.34, 1.72, -0.12], function (S) { S.add(tube([[0, 0.10, 0], [-0.03, -0.42, 0.16], [-0.02, -0.86, 0.22], [0, -1.28, 0.06], [0, -1.60, 0]], [0.24, 0.17, 0.155, 0.115, 0.085], 9, { j: 0.03 }), PAL.skin, null, sm({ g: PAL.skinDk })); S.add(tube([[0, -1.62, -0.14], [0, -1.62, 0.12], [0, -1.68, 0.46]], [[0.10, 0.08], [0.14, 0.085], [0.12, 0.03]], 8), PAL.skinDk, null, SM); for (var i = 0; i < 4; i++) S.add(new THREE.TorusGeometry(0.115 + i * 0.008, 0.02, 4, 10), PAL.linenDk, mat4(0, -1.42 + i * 0.09, 0.03, Math.PI / 2 + 0.2 * (i % 2 ? 1 : -1)), K2); }],
    ['legR', 0, [0.34, 1.72, -0.12], function (S) { S.add(tube([[0, 0.10, 0], [0.03, -0.42, 0.16], [0.02, -0.86, 0.22], [0, -1.28, 0.06], [0, -1.60, 0]], [0.24, 0.17, 0.155, 0.115, 0.085], 9, { j: 0.03 }), PAL.skin, null, sm({ g: PAL.skinDk })); S.add(tube([[0, -1.62, -0.14], [0, -1.62, 0.12], [0, -1.68, 0.46]], [[0.10, 0.08], [0.14, 0.085], [0.12, 0.03]], 8), PAL.skinDk, null, SM); }],
    ['torso', 0, [0, 1.72, -0.12], function (S, r) {
      var i, a; S.add(tube([[0, -0.12, 0], [0, 0.34, -0.04], [0, 0.86, 0.02], [0, 1.30, 0.28], [0, 1.50, 0.62]], [[0.36, 0.27], [0.25, 0.20], [0.47, 0.36], [0.50, 0.32], [0.17, 0.16]], 13, { j: 0.025, k: 4 }), PAL.skin, null, sm({ g: PAL.skinDk }));
      for (i = 0; i < 6; i++) S.add(new THREE.TorusGeometry(0.42 + [0, 0.035, 0.05, 0.05, 0.03, 0][i], 0.034, 5, 16), 0x94866f, mat4(0, 0.56 + i * 0.13, 0.02 + i * 0.045, Math.PI / 2 + 0.38, 0, 0, 1, 0.78, 1), K2);
      S.add(drape({ r0: 0.36, r1: 0.58, h: 1.42, rows: 9, seg: 18, seed: 71, torn: 0.5, fold: 0.15, nf: 6 }), 0x5d5346, mat4(0, 0.10, 0), sm({ g: 0x14110e, w: function (x, y) { return y < -0.4 ? 0.7 : 0; } }));
      // topladığı ölüler
      [[-0.34, 1.02, -0.52, 1.35, 0.25], [0.02, 1.14, -0.66, 1.62, -0.05], [0.36, 1.00, -0.52, 1.30, -0.30], [-0.18, 1.42, -0.42, 1.40, 0.55], [0.22, 1.46, -0.44, 1.35, -0.62], [0.0, 0.62, -0.58, 1.50, 1.45]].forEach(function (b, k) { wrapped(S, mat4(b[0], b[1], b[2], -0.28, 0.1 * (k % 2 ? 1 : -1), b[4] + Math.PI / 2), b[3], 1.12, 80 + k * 13); });
      [0.72, 1.10, 1.46].forEach(function (y, q) { S.add(new THREE.TorusGeometry(0.66, 0.026, 5, 26), PAL.iron, mat4(0, y, -0.18, Math.PI / 2 + 0.3, 0, 0, 1, 1.02, 1), { k: 1 }); });
      S.add(tube([[0.42, 1.0, -0.86], [0.56, 0.62, -0.92], [0.60, 0.22, -0.86]], [0.05, 0.038, 0.028], 6), PAL.skin, null, SM); hand(S, 0.60, 0.16, -0.86, 1.2, PAL.skin, 0.4); // demetten sarkan kol
      S.add(new THREE.TorusGeometry(0.13, 0.014, 4, 12), PAL.iron, mat4(0.36, -0.02, 0.24, 0.2, 0.4), MET); for (i = 0; i < 6; i++) { a = -0.9 + i * 0.36; S.add(chip(0.022, 0.26, 0.018, 0.003, r, 0), i % 2 ? PAL.gold : PAL.iron, mat4(0.36 + Math.sin(a) * 0.12, -0.38 + Math.abs(a) * 0.05, 0.25, 0, 0, a * 0.5), MET); }
      for (i = 0; i < 9; i++) S.add(tube([[-0.3 + (i % 3) * 0.3, 0.9 + Math.floor(i / 3) * 0.24, -0.80], [-0.24 + (i % 3) * 0.3, 0.98 + Math.floor(i / 3) * 0.24, -0.86]], [0.03, 0.008], 4), PAL.ember, null, { e: 1, k: 2.45 }); // yalnız öfkelenince tutuşur
    }],
    ['head', 'torso', [0, 1.52, 0.80], function (S) { // demir kafes maske
      S.base = mat4(0, 0, 0, -0.12, 0, 0); S.add(lump(0.25, 0.86, 1.12, 0.95, 0.05), 0x2a2420, mat4(0, 0.10, 0), SM);
      for (var i = 0; i < 9; i++) { var a = -1.75 + i * 0.4375, x = Math.sin(a) * 0.29, z = Math.cos(a) * 0.29; S.add(tube([[x * 0.35, 0.48, z * 0.35], [x * 0.95, 0.36, z * 0.95], [x, 0.10, z], [x * 0.92, -0.18, z * 0.92], [x * 0.5, -0.30, z * 0.6]], [0.014, 0.017, 0.017, 0.017, 0.012], 5), PAL.iron, null, MS); }
      [0.30, -0.06].forEach(function (y) { S.add(new THREE.TorusGeometry(0.295, 0.02, 5, 18), PAL.ironDk, mat4(0, y, 0, Math.PI / 2), MET); });
      [-1, 1].forEach(function (q) { S.add(new THREE.OctahedronGeometry(0.036, 0), EYE, mat4(q * 0.088, 0.13, 0.262), { e: 1, k: 2 }); }); S.add(lump(0.075, 0.9, 1.7, 0.4, 0, null, 7), 0x050303, mat4(0, -0.06, 0.215), K2); S.base = null; }],
    ['armL', 'torso', [-0.54, 1.22, 0.28], function (S) { S.add(tube([[0, 0.06, 0], [-0.05, -0.50, -0.02], [-0.02, -1.0, -0.04], [0, -1.52, 0.02], [0, -1.98, 0.06]], [0.17, 0.115, 0.12, 0.085, 0.062], 9, { j: 0.03 }), PAL.skin, null, sm({ g: PAL.skinDk })); hand(S, 0, -2.05, 0.07, 3.0, PAL.skin, 0.9); strip(S, 0, -0.9, -0.1, 0.09, 0.95, 5); chainDown(S, 0.04, -1.70, 0.10, 8, 1.4); }],
    ['armR', 'torso', [0.54, 1.22, 0.28], function (S) { S.add(tube([[0, 0.06, 0], [0.05, -0.50, -0.02], [0.02, -1.0, -0.04], [0, -1.52, 0.02], [0, -1.98, 0.06]], [0.17, 0.115, 0.12, 0.085, 0.062], 9, { j: 0.03 }), PAL.skin, null, sm({ g: PAL.skinDk })); hand(S, 0, -2.05, 0.07, 2.8, PAL.skin, 0.2); }],
    ['weapon', 'armR', [0, -2.08, 0.10], function (S, r) { // ceset kancası
      S.base = mat4(0, 0, 0, 0, -Math.PI / 2, 0); S.add(tube([[0, -1.0, 0], [0.01, 0.4, 0], [0, 1.9, 0]], [0.045, 0.040, 0.05], 7), PAL.woodDk, null, SM); [1.1, 1.5, 1.86].forEach(function (y) { S.add(cyl(0.065, 0.065, 0.08, 8), PAL.iron, mat4(0, y, 0), MET); });
      S.add(tube([[0, 1.8, 0], [0.02, 2.24, 0], [0.34, 2.52, 0], [0.74, 2.36, 0], [0.82, 1.98, 0], [0.62, 1.74, 0]], [0.06, 0.058, 0.055, 0.048, 0.036, 0.004], 7, { k: 4 }), PAL.steel, null, MS); S.add(new THREE.ConeGeometry(0.05, 0.42, 6), PAL.steel, mat4(-0.02, 2.44, 0, 0, 0, 0.14), MET); S.base = null; }],
    ['bossEmbers', 0, [0, 1.8, 0], function (S) { for (var i = 0; i < 14; i++) { var a = i / 14 * 6.283, R = 1.25 + (i % 3) * 0.22; S.add(new THREE.OctahedronGeometry(0.035 + (i % 4) * 0.012, 0), PAL.ember, mat4(Math.sin(a) * R, (i * 5 % 7) * 0.24 - 0.4, Math.cos(a) * R), { e: 1, k: 2 }); } }]
  ]
};
// Sürünen: belinden aşağısı yok; kalan bezini arkasından sürükler
ENEMY_DEFS.crawler = [
  ['legL', 0, [0, 0.3, 0], null], ['legR', 0, [0, 0.3, 0], null],
  ['torso', 0, [0, 0.30, -0.42], function (S) {
    S.add(tube([[0, -0.12, 0], [0, 0.10, 0.02], [0, 0.32, 0.03], [0, 0.54, 0.04], [0, 0.68, 0.06]], [[0.09, 0.07], [0.11, 0.085], [0.165, 0.12], [0.19, 0.11], [0.05, 0.05]], 10, { j: 0.04 }), PAL.skin, null, sm({ g: PAL.skinDk }));
    for (var i = 0; i < 5; i++) S.add(new THREE.TorusGeometry(0.158 - Math.abs(i - 2.4) * 0.012, 0.014, 4, 12), 0x9a8c78, mat4(0, 0.25 + i * 0.066, 0.03, Math.PI / 2, 0, 0, 1, 0.74, 1), K2);
    for (i = 0; i < 9; i++) S.add(lump(0.030, 1, 0.8, 1.3, 0, null, 5), 0xa89a84, mat4(0, -0.42 + i * 0.118, -0.085 - Math.sin(i / 8 * 3.14) * 0.02), SM); // açıkta kalan omurga
    S.add(tube([[0, -0.10, -0.03], [0.02, -0.26, -0.05], [-0.02, -0.46, -0.06]], [0.06, 0.035, 0.012], 6), PAL.skinDk, null, SM);
    S.add(drape({ r0: 0.13, r1: 0.24, h: 1.05, seed: 91, torn: 0.6, fold: 0.18, nf: 5, flat: 0.5 }), PAL.linen, mat4(0, 0.16, -0.02), sm({ g: PAL.linenDk, w: function (x, y) { return y < -0.2 ? 0.7 : 0; } }));
    strip(S, 0.10, -0.10, -0.06, 0.05, 0.9, 13); strip(S, -0.11, -0.05, -0.04, 0.045, 0.75, 17);
  }],
  ['head', 'torso', [0, 0.72, 0.08], function (S) { S.base = mat4(0, 0, 0, 0.05, 0, 0.22); deadFace(S, 1.05, true); S.base = null; for (var i = 0; i < 7; i++) S.add(tube([[-0.09 + i * 0.03, 0.27, -0.05], [-0.12 + i * 0.04, 0.16, -0.16], [-0.13 + i * 0.043, -0.10 - (i % 3) * 0.06, -0.19]], [0.014, 0.012, 0.004], 4), 0x1c1613, null, K2); }],
  ['armL', 'torso', [-0.21, 0.58, 0.02], function (S) { thinArm(S, 0.84, null, 1.3); strip(S, 0, -0.30, -0.03, 0.035, 0.34, 5); }],
  ['armR', 'torso', [0.21, 0.58, 0.02], function (S) { thinArm(S, 0.84, null, 1.3); }]
];
// Kapak Taşıyan: kendi mezarının kapağını sırtlanmış bir Kefenli
ENEMY_DEFS.lid_bearer = ENEMY_DEFS.skeleton_warrior.filter(function (d) { return d[0] !== 'weapon'; }).concat([
  ['lid', 0, [0, 1.0, 0.78], function (S, rn) {
    var o = [[-0.25, -0.88], [0.25, -0.88], [0.50, 0.42], [0.34, 0.90], [-0.34, 0.90], [-0.50, 0.42]], i;
    S.add(extr(polyShape(o), 0.07, 0.015), PAL.wood, mat4(0, 0, -0.035), K2);
    for (i = 0; i < 5; i++) S.add(chip(0.150 - Math.abs(i - 2) * 0.012, 1.62 - Math.abs(i - 2) * 0.30, 0.03, 0.008, rn, 0.006), i % 2 ? 0x5f4433 : 0x483125, mat4(-0.34 + i * 0.17, -0.80 + Math.abs(i - 2) * 0.13, 0.055), { k: 2, vary: 0.06 });
    [0.52, -0.42].forEach(function (y, q) { S.add(chip(q ? 0.66 : 0.98, 0.075, 0.035, 0.006, rn, 0), PAL.iron, mat4(0, y, 0.085), MET); for (i = 0; i < 4; i++) S.add(lump(0.022, 1, 1, 0.7, 0, null, 6), PAL.steel, mat4((i - 1.5) * (q ? 0.18 : 0.27), y + 0.038, 0.118), MS); });
    for (i = 0; i < 5; i++) S.add(chip(0.012, 0.22 + rn() * 0.16, 0.01, 0.001, rn, 0), 0x120c08, mat4(-0.10 + i * 0.05, -0.02 + rn() * 0.08, 0.078, 0, 0, (rn() - 0.5) * 0.25), K2); // içeriden değil dışarıdan tırnak izleri
  }]
]);
// Ağıtçı: baştan ayağa örtülü, elleri yüzünde
ENEMY_DEFS.mourner = [
  ['legL', 0, [0, 0.9, 0], null], ['legR', 0, [0, 0.9, 0], null],
  ['torso', 0, [0, 0.92, 0], function (S) {
    S.add(tube([[0, -0.10, 0], [0, 0.2, 0], [0, 0.46, 0.02], [0, 0.66, 0.05], [0, 0.78, 0.08]], [[0.13, 0.10], [0.10, 0.08], [0.16, 0.10], [0.13, 0.08], [0.045, 0.045]], 9), PAL.skinDk, null, SM);
    S.add(drape({ r0: 0.15, r1: 0.40, h: 1.66, rows: 11, seg: 18, seed: 101, torn: 0.18, fold: 0.13, nf: 7, p: 0.85 }), 0x3a3531, mat4(0, 0.72, 0), sm({ g: 0x100e0c, w: function (x, y) { return y < 0 ? 0.55 : 0.1; } }));
    S.add(drape({ r0: 0.19, r1: 0.34, h: 0.74, seg: 14, seed: 107, torn: 0.35, fold: 0.12 }), 0x5b5348, mat4(0, 0.74, 0.01), sm({ g: 0x211d19, w: 0.15 }));
  }],
  ['cape', 'torso', [0, 1.10, -0.03], function (S) { S.add(drape({ r0: 0.10, r1: 0.30, h: 1.30, arc: 2.0, seg: 14, rows: 8, seed: 113, torn: 0.3, fold: 0.10, p: 0.6 }), 0xa79a83, null, sm({ g: 0x4a4136, w: function (x, y) { return Math.max(0, -y) * 0.6; } })); }],
  ['head', 'torso', [0, 0.80, 0.09], function (S) {
    S.base = mat4(0, 0, 0, 0.32, 0, 0); deadFace(S, 0.98, true);
    S.add(drape({ r0: 0.045, r1: 0.20, h: 0.44, arc: 2.45, seg: 14, rows: 7, seed: 117, torn: 0.1, fold: 0.05, p: 0.42, flat: 1.05 }), 0xa79a83, mat4(0, 0.36, 0.0, 0.06), sm({ g: 0x4a4136 }));
    [-1, 1].forEach(function (q) { S.add(tube([[q * 0.055, 0.17, 0.135], [q * 0.062, 0.06, 0.128], [q * 0.05, -0.05, 0.12]], [0.010, 0.008, 0.003], 4), 0x120a08, null, K2); }); S.base = null; // gözyaşı izi
  }],
  ['armL', 'torso', [-0.18, 0.64, 0.05], function (S) { thinArm(S, 0.86, null, 0.6); strip(S, 0, -0.30, -0.02, 0.05, 0.5, 21, 0x5b5348); }],
  ['armR', 'torso', [0.18, 0.64, 0.05], function (S) { thinArm(S, 0.86, null, 0.6); strip(S, 0, -0.34, -0.02, 0.05, 0.44, 23, 0x5b5348); }]
];
// boy, kenar rengi, kenar gücü, iç ışıma tabanı
var ENEMY_LOOK = { rag_runner: [0.92, 0x8b8f92, 0.10, 1], skeleton_warrior: [1.10, 0x8b8f92, 0.10, 1], bone_archer: [1.12, 0x8b8f92, 0.10, 0.0], bloat_zombie: [1.06, 0x8b8f92, 0.09, 0.0], crypt_warden: [1.0, 0x8b8f92, 0.10, 0.0], crawler: [1.12, 0x8b8f92, 0.10, 1], lid_bearer: [1.20, 0x8b8f92, 0.10, 1], mourner: [1.14, 0x8b8f92, 0.10, 1] };
function buildEnemyMesh(type, size, elite) { // elite: kenarı közle yanar
  var L = ENEMY_LOOK[type], m = inkMaterial({ body: true, rig: true, rim: elite ? 0.95 : L[2], glow: elite ? 0xc0601f : L[1], ph: artRnd() * 6, em: L[3], fill: 0.18 }), g = makeRig(type, ENEMY_DEFS[type], m, L[0] * (size || 1));
  g.userData.ownMat = m; if (elite) g.userData.light = { x: 0, y: 0.6, z: 0, r: 4.2, c: new THREE.Color(1.5, 0.52, 0.12) };
  if (type === 'crypt_warden') { g.userData.rig.p.bossEmbers.visible = false; g.userData.light = { x: 0, y: 2.6, z: 0, r: 8, c: new THREE.Color(0, 0, 0) }; }
  return g;
}

/* ---------- Hareket ---------- */
function footfall(type, x, z, spd) {
  if (state.phase === 'menu') return; var boss = type === 'crypt_warden', d = Math.hypot(x - player.x, z - player.z);
  if (boss) AudioSys.play('stepBoss', { x: x, z: z }); else if (type === 'hero') AudioSys.play('step', { rate: 1.0 });
  if (boss) { FX.burst(x, 0.15, z, PAL.ash, 6, { kind: 2, sp: 2.6, up: 0.5, g: 0, s: 0.45, gr: 0.9, life: 0.5, drag: 4, vr: 1, r: 0.7, al: 0.7 }); if (d < 12) addShake(0.10 * (1 - d / 14)); }
  else if (spd > 3) FX.burst(x, 0.08, z, PAL.ash, 1, { kind: 2, sp: 0.5, up: 0.5, g: 0, s: 0.24, gr: 0.7, life: 0.4, drag: 3, vr: 1, al: 0.5 });
}
function lerp(a, b, t) { return a + (b - a) * t; }
function ease(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
function startAttack(mesh, dur) { var r = mesh.userData.rig; if (!r) return; r.atk = r.atkDur = dur || 0.3; r.side = -r.side; }
function animRig(mesh, x, z, dt, t, extra) {
  var r = mesh.userData.rig, p = r.p, e = extra || {}; if (r.lx === null) { r.lx = x; r.lz = z; }
  var v = Math.hypot(x - r.lx, z - r.lz) / Math.max(dt, 0.001); r.lx = x; r.lz = z; if (v > 30) v = 0; r.spd = lerp(r.spd, v, Math.min(1, dt * 12));
  var run = Math.min(1, r.spd / 4), hero = r.type === 'hero', boss = r.type === 'crypt_warden', bloat = r.type === 'bloat_zombie'; r.ph += dt * (boss ? 2.2 : bloat ? 3.2 : 3.2) * (0.6 + r.spd * (boss ? 0.55 : 0.62)) * (run > 0.05 ? 1 : 0.3);
  var s = Math.sin(r.ph * (run > 0.05 ? 1.4 : 1)), idle = Math.sin(t * 1.9 + r.ph * 0.02), amp = (boss ? 0.42 : bloat ? 0.45 : 0.78) * run;
  p.legL.rotation.x = s * amp; p.legR.rotation.x = -s * amp;
  var step = Math.abs(Math.cos(r.ph * 1.4)), lunge = 0, crouch = 0;
  p.body.rotation.z = (bloat || boss ? 0.085 : 0.045) * s * run;
  if (run > 0.3) { var sg = s > 0 ? 1 : -1; if (r.foot && sg !== r.foot) footfall(r.type, x, z, r.spd); r.foot = sg; } else r.foot = 0;
  var T = p.torso, lean = hero ? 0.16 * run : boss ? 0.05 : 0.12 * run + 0.06, k = 0, yaw = s * 0.1 * run, a;
  T.rotation.x = lean; p.head.rotation.x = -lean * 0.7 + idle * 0.03; p.head.rotation.y = 0;
  var aL = -s * 0.5 * run, aR = s * 0.35 * run;
  if (r.atk > 0) { r.atk -= dt; k = 1 - Math.max(0, r.atk) / r.atkDur; a = k < 0.28 ? -ease(k / 0.28) : lerp(-1, 1, ease((k - 0.28) / 0.34)); if (k > 0.78) a *= 1 - (k - 0.78) / 0.22; lunge = a * (boss ? 0.55 : bloat ? 0 : r.type === 'bone_archer' || hero && (player.activeSlot === 2 || player.activeSlot === 3) && !player.held ? -0.16 : 0.34); crouch = Math.max(0, a) * 0.10 + (a < 0 ? -a * 0.05 : 0); if (run < 0.4 && !bloat) { p.legL.rotation.x = -a * 0.55 * r.side; p.legR.rotation.x = a * 0.55 * r.side; } }
  p.body.position.y = step * (boss ? 0.09 : 0.115) * run + idle * 0.018 - crouch; p.body.position.z = lunge;
  if (hero) {
    var slot = player.held ? 0 : player.activeSlot, W = p.weapon, mace = !player.held && weaponKind(0) === 'mace' && slot === 0; p.armR.rotation.set(-0.55 + aR, 0, -0.14); W.rotation.set(mace ? 0.42 : slot === 0 ? 0.95 : slot === 1 ? 0.62 : 0.5, 0, mace ? -0.18 : slot === 0 ? -0.5 : -0.16); p.armL.rotation.set(-0.7 + aL * 0.4, 0, 0.18);
    if (slot === 1) { p.armR.rotation.set(-0.85 + aR * 0.5, 0, -0.1); p.armL.rotation.set(-0.9 + aL * 0.4, -0.5, 0.1); }
    if (slot === 3 && !player.held) {
      if (weaponKind(3) === 'crossbow') { p.armR.rotation.set(-1.15 + aR * 0.2, 0, -0.08); p.armL.rotation.set(-1.05 + aL * 0.2, -0.35, 0.15); T.rotation.x = lean * 0.6; }
      else { p.armL.rotation.set(-1.55 + aL * 0.1, 0.12, 0.28); p.armR.rotation.set(-1.05 + aR * 0.1, -0.55, -0.2); yaw = -0.16; }
    }
    if (player.held && player.held.id === 'barrel') { p.armR.rotation.set(-2.85 + aR * 0.15, 0, 0.30); p.armL.rotation.set(-2.85 + aL * 0.15, 0, -0.30); T.rotation.x = lean * 0.5; }
    else if (e.spin) { p.armR.rotation.set(-1.45, 0, -0.5); W.rotation.set(1.45, 0, 0); p.armL.rotation.set(-1.2, 0, 0.8); T.rotation.x = 0.1; }
    else if (r.atk > 0) {
      if (slot === 3 && weaponKind(3) === 'crossbow') { var ck = k < 0.38 ? ease(k / 0.38) : k < 0.55 ? 1 : 1 - ease((k - 0.55) / 0.45); var kick = k > 0.38 && k < 0.62 ? ease((k - 0.38) / 0.12) * (k < 0.5 ? 1 : 1 - (k - 0.5) / 0.12) : 0; p.armR.rotation.set(lerp(-1.15, -1.55, ck) + kick * 0.35, 0, -0.06); p.armL.rotation.set(lerp(-1.05, -1.42, ck), -0.4, 0.12); T.rotation.x = lerp(0.04, 0.16, ck) - kick * 0.12; yaw = -0.2 * ck; }
      else if (slot === 3) { var drw = k < 0.52 ? ease(k / 0.52) : 1 - ease((k - 0.52) / 0.2); p.armL.rotation.set(-1.72 - 0.06 * drw, 0.08, 0.2); p.armR.rotation.set(lerp(-1.05, -1.85, drw), lerp(-0.55, -1.35, drw), lerp(-0.2, -0.7, drw)); T.rotation.x = lean - 0.18 * drw; p.head.rotation.x = 0.16 * drw; yaw = -0.16 - 0.38 * drw; }
      else if (slot === 2) { var th2 = k < 0.22 ? ease(k / 0.22) : 1 - ease((k - 0.22) / 0.78); p.armR.rotation.set(lerp(-0.6, -2.05, th2), 0, -0.1); W.rotation.x = lerp(0.5, 1.75, th2); T.rotation.x = lerp(0.05, 0.34, th2); p.armL.rotation.set(lerp(-0.7, -1.5, th2), -0.35 * th2, 0.3); yaw = -0.5 * th2; }
      else if (slot === 1) { p.armR.rotation.set(lerp(-2.7, -0.7, (a + 1) / 2), 0, 0.1); p.armL.rotation.set(lerp(-2.5, -0.8, (a + 1) / 2), -0.4, 0); W.rotation.x = lerp(0.2, 1.7, (a + 1) / 2); T.rotation.x = lerp(-0.25, 0.42, (a + 1) / 2); yaw = -a * 0.4 * r.side; }
      else { yaw = -a * 1.15 * r.side; p.armR.rotation.set(-1.42, 0, -0.35 - a * 0.3 * r.side); W.rotation.set(1.5, 0, a * 0.5 * r.side); T.rotation.x = 0.2; }
    }
    if (e.bash > 0) { p.armL.rotation.set(-1.55, 0.35, 0); yaw = 0.5; T.rotation.x = 0.3; }
    p.lamp.rotation.set(-T.rotation.x - 0.10 * run + Math.sin(t * 2.3) * 0.07 + s * 0.16 * run, 0, Math.sin(t * 1.7) * 0.06 + s * 0.10 * run); if (p.cape) p.cape.rotation.x = 0.06 * run + Math.sin(t * 2.0 + r.ph) * 0.025 + s * 0.05 * run; if (e.dash) { T.rotation.x = 0.6; p.legL.rotation.x = -0.9; p.legR.rotation.x = 0.8; }
    r.mat.uniforms.uDrag.value = lerp(r.mat.uniforms.uDrag.value, Math.min(1.5, r.spd / 6), Math.min(1, dt * 8)); r.mat.uniforms.uPh.value = 0;
  } else if (boss) {
    p.armL.rotation.set(-0.30 - s * 0.26 * run, 0, 0.10); p.armR.rotation.set(-0.62 + s * 0.12 * run, 0, -0.10); p.weapon.rotation.set(0.72, 0, -0.06); p.head.rotation.y = Math.sin(t * 0.7) * 0.08; p.head.position.y = 1.52 + Math.sin(t * 0.9) * 0.03; p.head.rotation.z = Math.sin(t * 0.43) * 0.10;
    if (r.atk > 0) { p.armR.rotation.x = lerp(-3.0, -0.85, (a + 1) / 2); p.weapon.rotation.x = lerp(-0.2, 1.9, (a + 1) / 2); T.rotation.x = lerp(-0.18, 0.3, (a + 1) / 2); yaw = -a * 0.35; p.armL.rotation.x = -1.2; }
  } else if (bloat) {
    p.armL.rotation.set(-0.9 + s * 0.3, 0, 0.35); p.armR.rotation.set(-0.7 - s * 0.3, 0, -0.35); T.rotation.y = 0; T.scale.setScalar(1 + (e.fuse || 0) * (0.12 + 0.06 * Math.sin(t * 34))); p.zombieSacs.scale.setScalar(1 + (e.fuse || 0) * 0.55 + Math.sin(t * 3 + r.ph) * 0.03); r.mat.uniforms.uHeat.value = e.fuse || 0;
  } else if (r.type === 'bone_archer') {
    p.armL.rotation.set(-1.35 + (1 - (e.near || 0)) * 0.95, 0.25, 0); p.bow.rotation.set(1.35, 0, 0.06); p.head.rotation.z = Math.sin(t * 0.6 + mesh.id) * 0.16; p.armR.rotation.set(-0.9 + aR, 0, -0.1); p.torso.rotation.y = -0.35; yaw = -0.35; if (r.atk > 0) { var dr = k < 0.45 ? ease(k / 0.28) : 1 - ease((k - 0.45) / 0.14); p.armR.rotation.set(lerp(-0.9, -1.55, dr), -1.0 * dr, -0.5 * dr); p.armL.rotation.x = -1.35 - 0.2 * dr; T.rotation.x = lean - 0.32 * dr; p.head.rotation.x = 0.2 * dr; yaw = -0.35 - 0.45 * dr; }
  } else if (r.type === 'crawler') { // yere yatık; kollar sırayla uzanıp çeker, atılırken ikisi birden öne
    var cr = Math.sin(r.ph * 1.4), pull = run > 0.05 ? 0.55 : 0.10; if (!(r.atk > 0)) a = 0;
    T.rotation.x = 1.30 - idle * 0.03; p.head.rotation.x = -1.05 + idle * 0.05; p.head.rotation.z = Math.sin(t * 0.9 + mesh.id) * 0.18; p.body.position.z = 0; p.body.rotation.z = cr * 0.10 * run; p.body.position.y = Math.abs(cr) * 0.05 * run;
    p.armL.rotation.set(-2.40 + cr * pull, 0, 0.22); p.armR.rotation.set(-2.40 - cr * pull, 0, -0.22); yaw = cr * 0.16 * run;
    if (r.atk > 0) { if (a < 0) { T.rotation.x = 1.30 + a * 0.42; p.body.position.z = a * 0.30; p.head.rotation.x = -1.05 - a * 0.35; p.armL.rotation.x = p.armR.rotation.x = -2.40 - a * 0.55; } else { T.rotation.x = 1.30 + 0.16 * a; p.armL.rotation.x = p.armR.rotation.x = -2.40 - 0.75 * a; p.head.rotation.x = -1.05 + 0.5 * a; } }
  } else if (r.type === 'lid_bearer') { // kapak önde; kaldırınca beden açılır, indirince yere yapışır
    var L = p.lid, up = 0, dn = 0; if (r.atk > 0) { up = Math.max(0, -a); dn = Math.max(0, a); if (k > 0.45) dn = k > 0.86 ? 1 - ease((k - 0.86) / 0.14) : Math.max(dn, 0.98); if (k > 0.45) up = 0; }
    L.position.set(0, 1.02 + s * 0.04 * run + 1.15 * up - 0.80 * dn, 0.78 - 0.20 * up + 0.75 * dn); L.rotation.set(-0.10 - 0.75 * up + 1.55 * dn, 0, s * 0.05 * run + Math.sin(t * 1.1 + mesh.id) * 0.02);
    T.rotation.x = 0.10 + lean - 0.30 * up + 0.52 * dn; p.head.rotation.x = -T.rotation.x * 0.6 + 0.25 * dn; p.armL.rotation.set(-1.15 - 1.75 * up + 0.30 * dn, 0, 0.34); p.armR.rotation.set(-1.15 - 1.75 * up + 0.30 * dn, 0, -0.34); p.body.position.z = dn * 0.12; yaw = 0;
  } else if (r.type === 'rag_runner') {
    var sw = Math.sin(t * 7 + r.ph) * (0.25 + run * 0.55);
    p.cape.rotation.x = 0.35 + sw * 0.25; p.cape.rotation.z = sw * 0.35;
    p.armL.rotation.set(-0.4 - run * 0.8, 0, 0.2); p.armR.rotation.set(-0.2 - run * 0.6, 0, -0.15); p.weapon.rotation.set(0.4, 0, 0);
    if (r.atk > 0) { T.rotation.x = 0.45; p.armR.rotation.x = -1.6; p.body.position.z = 0.18; }
  } else if (r.type === 'mourner') { // elleri yüzünde sallanır; ağlarken başı geri düşer, kolları açılır
    var w2 = Math.sin(t * 1.3 + mesh.id), wl = 0; if (r.atk > 0) wl = k < 0.45 ? ease(k / 0.22) : 1 - ease((k - 0.45) / 0.5); if (e.wail) wl = Math.max(wl, 0.9 + Math.sin(t * 17) * 0.1);
    p.body.position.y = 0.05 + w2 * 0.03; p.body.position.z = 0; p.body.rotation.z = w2 * 0.045; T.rotation.x = lerp(0.20 + 0.06 * run, -0.22, wl); p.head.rotation.x = lerp(0.22, -0.62, wl) + w2 * 0.04; p.head.rotation.z = Math.sin(t * 0.5 + mesh.id) * 0.10;
    p.armL.rotation.set(lerp(-2.25, e.wail ? -2.5 : -1.5, wl) + w2 * 0.04, 0, lerp(-0.42, 0.95, wl)); p.armR.rotation.set(lerp(-2.25, e.wail ? -2.5 : -1.5, wl) - w2 * 0.04, 0, lerp(0.42, -0.95, wl)); yaw = 0;
  } else {
    var rch = e.near || 0, tw = Math.sin(t * 13 + r.ph) * Math.max(0, Math.sin(t * 0.7 + mesh.id) - 0.93) * 9; // uzanan kollar, ara sıra seğiren baş
    p.armL.rotation.set(-0.12 - 1.15 * rch + aL * 0.5, 0.12, 0.10); p.armR.rotation.set(-0.10 - 0.55 * rch + aR * 0.6, 0, -0.10); p.weapon.rotation.set(1.25, 0, 0); p.head.rotation.z = tw * 0.5 + Math.sin(t * 0.8 + mesh.id) * 0.12; p.head.rotation.y = tw * 0.4;
    if (r.atk > 0) { p.armR.rotation.x = lerp(-2.8, -0.7, (a + 1) / 2); p.weapon.rotation.x = lerp(0.1, 1.7, (a + 1) / 2); yaw = -a * 0.7; T.rotation.x = lerp(-0.15, 0.4, (a + 1) / 2); }
  }
  if (r.enr) { r.enr = Math.min(1, r.enr + dt * 1.5); r.mat.uniforms.uHeat.value = r.enr; p.bossEmbers.rotation.y += dt * 1.5; p.bossEmbers.position.y = 1.8 + Math.sin(t * 2) * 0.12; }
  T.rotation.y = yaw; if (!hero) r.mat.uniforms.uDrag.value = Math.min(1, r.spd / 5);
  // vuruş yanıtı: esneme + sarsılma
  if (r.hit > 0) { r.hit = Math.max(0, r.hit - dt * 4.2); var q = Math.sin(Math.pow(r.hit, 0.8) * 2.2) * (boss ? 0.28 : hero ? 0.6 : 1); p.body.rotation.x = -0.42 * q; p.body.position.z -= 0.30 * q; p.head.rotation.x -= 0.45 * q; p.armL.rotation.z += 0.7 * q; p.armR.rotation.z -= 0.7 * q; if (!hero && !boss) p.body.scale.y = r.sc * (1 - 0.10 * q); } else { p.body.rotation.x = 0; p.body.scale.y = r.sc; }
  r.mat.uniforms.uFlash.value = Math.max(0, r.mat.uniforms.uFlash.value - dt * 9);
}

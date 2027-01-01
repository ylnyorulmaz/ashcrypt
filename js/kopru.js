'use strict';

/* =========================================================
   E. OYUN ↔ GÖRSEL KÖPRÜSÜ
   ========================================================= */
var RING_GEO = (function () {
  function flat(g) { g.rotateX(-Math.PI / 2); return g; }
  function broken(R, w, gap) { var P = [], n = 56; for (var i = 0; i < n; i++) { if (gap && i % 14 < gap) continue; var a = i / n * 6.283, b = (i + 1) / n * 6.283, r = R - w; [[a, r], [b, R], [a, R], [a, r], [b, r], [b, R]].forEach(function (q) { P.push(Math.cos(q[0]) * q[1], Math.sin(q[0]) * q[1], 0); }); } var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return g; } // yarım kalmış çizik halka
  var dash = new THREE.BufferGeometry(), P = []; for (var i = 0; i < 48; i++) { var a = i / 48 * 6.283, b = a + (i % 6 ? 0.045 : 0.075), r0 = i % 6 ? 0.985 : 0.965; [[a, r0], [b, r0], [b, 1], [a, r0], [b, 1], [a, 1]].forEach(function (q) { P.push(Math.cos(q[0]) * q[1], 0, Math.sin(q[0]) * q[1]); }); } dash.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  return { range: dash, target: flat(broken(0.80, 0.055, 4)), marker: flat(broken(0.38, 0.06, 5)) };
})();
var ringMats = {};
function uiRingMat(hex, op) {
  return ringMats[hex] || (ringMats[hex] = overlayBlend(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(hex) }, o: { value: op } }, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 c; uniform float o; void main(){ gl_FragColor=vec4(c*o,o); }' })));
}

var hurt = 0;
function heroHurt() { hurt = 1; var r = player.mesh.userData.rig; r.mat.uniforms.uFlash.value = 0.9; r.hit = 0.8; FX.burst(player.x, 1.2, player.z, PAL.madder, 6, { sp: 3, s: 0.16, life: 0.5 }); }
function hurtLevel(dt) {
  hurt = Math.max(0, hurt - dt * 2.6); if (state.phase === 'menu') return 0;
  var low = player.hp / (player.maxHp || 1); return Math.min(1, hurt * 0.75 + (low < 0.35 && state.phase === 'playing' ? (0.35 - low) * 1.6 * (0.75 + 0.25 * Math.sin(U.uT.value * 5)) : 0));
}
// Kapağa çarpan vuruş: tahta kıymığı ve kıvılcım, beden sarsılmaz
function guardFx(e) {
  var x = e.x + Math.sin(e.rotY) * 0.6, z = e.z + Math.cos(e.rotY) * 0.6;
  FX.burst(x, 1.1, z, PAL.wood, 6, { sp: 3, s: 0.15, life: 0.5 }); FX.streaks(x, 1.2, z, PAL.steel, 5, 7, 0.10);
}
// Yerden uzanan eller
function handsFx(x, z, R) {
  FX.area('wave', x, 0.08, z, R * 1.15, 0.35, PAL.ash);
  for (var i = 0; i < 6; i++) { var a = i / 6 * 6.283 + artRnd(), q = R * (0.25 + artRnd() * 0.55); FX.burst(x + Math.cos(a) * q, 0.1, z + Math.sin(a) * q, i % 2 ? PAL.bone : PAL.skin, 2, { sp: 0.6, up: 4.2, s: 0.22, life: 0.6 }); }
  FX.burst(x, 0.1, z, PAL.ash, 8, { kind: 2, sp: 2.0, up: 1.4, g: 0, s: 0.45, gr: 0.8, life: 0.7, drag: 3, vr: 1, r: R * 0.6, al: 0.7 });
}
// Seçkinin bedeninden köz dökülür
function eliteGlow(e, dt) {
  e.glowT = (e.glowT || 0) - dt; if (e.glowT > 0) return; e.glowT = 0.10 + artRnd() * 0.10;
  FX.burst(e.x, e.type === 'crawler' ? 0.35 : 1.0, e.z, PAL.ember, 1, { kind: 0, sp: 0.5, up: 0.9, g: -0.6, s: 0.10, life: 0.9, drag: 1, r: 0.35 });
}
function hitReact(e, crit, kx, kz) {
  var r = e.mesh.userData.rig; r.hit = 1; r.mat.uniforms.uFlash.value = crit ? 1 : 0.8;
  var c = e.type === 'bloat_zombie' ? 0x8a3a24 : e.isBoss ? PAL.stoneLt : PAL.bone, y = e.isBoss ? 2.0 : e.type === 'crawler' ? 0.45 : 1.15;
  FX.burst(e.x, y, e.z, c, crit ? 9 : 5, { sp: 3, s: e.isBoss ? 0.24 : 0.17, life: 0.6, dx: (kx || 0) * 2.4, dz: (kz || 0) * 2.4 });
  FX.streaks(e.x, y, e.z, crit ? PAL.emberLt : 0xc8b08a, crit ? 7 : 3, crit ? 9 : 6, crit ? 0.13 : 0.08);
  if (crit) FX.flash(e.x, y, e.z, 5, PAL.emberLt, 1.1, 0.16);
  if (e.type !== 'bloat_zombie' && !e.isBoss && artRnd() < 0.3) FX.mark(e.x, e.z, 0.7, 1);
}
function enrageBoss(e) {
  var r = e.mesh.userData.rig; r.p.bossEmbers.visible = true; r.enr = 0.001; r.mat.uniforms.uGlow.value.setHex(0xff6a3a); e.mesh.userData.light.c.setRGB(0.95, 0.26, 0.08);
  FX.area('wave', e.x, 0.09, e.z, 7, 0.9, PAL.vermil); FX.flash(e.x, 2, e.z, 14, PAL.vermil, 1.8, 0.7); FX.burst(e.x, 2, e.z, PAL.stone, 22, { sp: 5, s: 0.3, life: 1 });
}
function explosionFx(x, z, R) {
  FX.area('wave', x, 0.1, z, R * 1.12, 0.45, PAL.ember); FX.flash(x, 1, z, R * 3, PAL.ember, 2, 0.4); FX.mark(x, z, R * 1.05, 2);
  FX.burst(x, 0.7, z, PAL.emberLt, 14, { kind: 0, sp: 6, up: 3, g: 6, s: 0.26, life: 0.55, drag: 2 }); FX.burst(x, 0.6, z, 0x4a3a40, 12, { kind: 2, sp: 3, up: 2.4, g: -0.5, s: 0.8, gr: 1.6, life: 0.9, drag: 3, vr: 1.2, r: 0.5, al: 0.9 }); FX.burst(x, 0.6, z, PAL.stoneDk, 10, { sp: 5, s: 0.22, life: 0.8 }); FX.streaks(x, 0.8, z, PAL.emberLt, 12, 16, 0.24);
}
function slashFx(range, slot) {
  var r = player.mesh.userData.rig, o = FX.area('slash', player.x, slot ? 1.05 : 1.15, player.z, range + 0.45, slot ? 0.34 : 0.26, slot ? PAL.ember : 0xcbb594, player.rotY, true);
  o.m.scale.x *= r.side; o.m.rotation.z = (slot ? 0.10 : 0.14) * r.side;
}
var whirlT = 0;
function whirlFx(dt) { whirlT -= dt; if (whirlT <= 0) { whirlT = 0.13; var o = FX.area('slash', player.x, 0.8 + artRnd() * 0.6, player.z, 3.15, 0.3, artRnd() < 0.5 ? PAL.ember : 0xf2c27a, player.mesh.rotation.y, true); o.m.rotation.x = (artRnd() - 0.5) * 0.16; var a = artRnd() * 6.28; FX.burst(player.x + Math.cos(a) * 2, 0.2, player.z + Math.sin(a) * 2, PAL.ash, 2, { kind: 2, sp: 2, up: 1, g: 0, s: 0.4, gr: 1.2, life: 0.4, drag: 3, vr: 2, al: 0.6 }); } }
function dashFx() { FX.burst(player.x, 0.35, player.z, PAL.ash, 9, { kind: 2, sp: 1.6, up: 0.9, g: 0, s: 0.55, gr: 1, life: 0.5, drag: 3, vr: 1.5, al: 0.85, dx: -player.dashDirX * 1.5, dz: -player.dashDirZ * 1.5 }); FX.burst(player.x, 0.9, player.z, PAL.ember, 9, { kind: 0, sp: 1, up: 0.8, g: 0, s: 0.12, life: 0.5, dx: player.dashDirX * 5, dz: player.dashDirZ * 5, drag: 3 }); }
function projectileHitFx(p) { var k = p.mesh.userData.kind, c = k === 'orb' ? PAL.vermil : k === 'shaft' || k === 'quarrel' ? PAL.bone : PAL.ember; FX.burst(p.x, 1.1, p.z, c, 7, { kind: 0, sp: 3, up: 1.5, g: 3, s: 0.14, life: 0.4 }); FX.streaks(p.x, 1.1, p.z, c, 5, 8); FX.flash(p.x, 1.1, p.z, 4, c, 0.9, 0.2); }

/* ---------- Kapak sahnesi: şövalye, Gardiyan'ın karşısında ---------- */
function buildTitleScene() {
  var size = 24, g = new Uint8Array(size * size), x, z, rooms = [{ x: 3, z: 17, w: 2, h: 2, cx: 4, cz: 18 }, { x: 6, z: 5, w: 10, h: 10, cx: 11, cz: 10 }];
  if (!player.weapons.length) player.weapons = [createInitialWeapon(0), createInitialWeapon(1), createInitialWeapon(2), createInitialWeapon(3)];
  player.held = null; player.activeSlot = 0; state.floor = 1; state.gridSize = size; state.grid = g; state.explored = new Uint8Array(size * size).fill(1); state.rooms = rooms;
  clearWorld();
  for (z = 5; z < 15; z++) for (x = 6; x < 16; x++) g[z * size + x] = 1; for (z = 15; z < 21; z++) { g[z * size + 9] = g[z * size + 10] = 1; } for (z = 8; z < 10; z++) for (x = 16; x < 20; x++) g[z * size + x] = 1;
  for (z = 1; z < size - 1; z++) for (x = 1; x < size - 1; x++) if (!g[z * size + x]) { var t = false; for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) if (g[(z + a) * size + x + b] === 1) t = true; if (t) g[z * size + x] = 2; }
  buildFloorArt({ size: size, grid: g, rooms: rooms });
  player.x = 22.8; player.z = 22.4; player.rotY = 0.95; player.hp = player.maxHp = 100; ensureHeroMesh(); resetHeroLook(); player.mesh.position.set(player.x, 0, player.z); player.mesh.rotation.y = player.rotY; worldGroup.add(player.mesh); updateHeroWeaponMesh();
  [[15, 13], [27.5, 13], [15, 25.5]].forEach(function (c, i) { var p = buildPillar(i === 2); p.position.set(c[0], 0, c[1]); worldGroup.add(p); state.pillars.push({ x: c[0], z: c[1], mesh: p }); });
  [[13, 20], [13.4, 21.6], [25, 11.6], [20, 27.6]].forEach(function (c) { var m = buildBarrelMesh(c[0], c[1]); m.position.set(c[0], 0, c[1]); worldGroup.add(m); state.barrels.push({ x: c[0], z: c[1], hp: 1, mesh: m }); });
  var bm = buildEnemyMesh('crypt_warden'); bm.position.set(19.3, 0, 18.9); bm.rotation.y = 0.80; worldGroup.add(bm); state.enemies.push({ type: 'crypt_warden', isBoss: true, x: 19.3, z: 18.9, hp: 1, burnTimer: 0, mesh: bm });
  state.chunks.forEach(function (c) { c.m.visible = true; }); FX.attach(); for (z = 0; z < reveal.f.length; z++) if (g[z]) { reveal.f[z] = 1; reveal.d[z * 4] = 255; } reveal.tex.needsUpdate = true;
}
function titleFrame(dt, now) {
  var a = window.innerWidth / window.innerHeight, wide = a > 1.05, zm = wide ? 1.42 : 1.42; if (camera.zoom !== zm) { camera.zoom = zm; camera.updateProjectionMatrix(); }
  var fh = camera.top * 2 / zm, sx = wide ? -fh * a * 0.17 : 0, sy = wide ? 0.35 : -fh * 0.13, t = now * 0.0002; sx += Math.sin(t) * 0.25; sy += Math.cos(t * 1.3) * 0.15; // ekran-uzayı kaydırma
  var cx = 20.6 + sx * 0.7071 - sy * 1.1, cz = 19.9 - sx * 0.7071 - sy * 1.1; camera.position.set(cx + CAM_OFFSET.x, CAM_OFFSET.y, cz + CAM_OFFSET.z); camera.lookAt(cx, 0.5, cz);
  animRig(player.mesh, player.x, player.z, dt, now * 0.001, {}); var e = state.enemies[0]; if (e) animRig(e.mesh, e.x, e.z, dt, now * 0.001, {});
  player.mesh.userData.rig.mat.uniforms.uDrag.value = 0.35 + Math.sin(now * 0.001) * 0.1;
  ART.frame(dt, 15);
}
function endTitle() { camera.zoom = 1; camera.updateProjectionMatrix(); }

var fall = { t: -1 };
function resetHeroLook() { fall.t = -1; ART.heroLit = true; if (!player.mesh) return; var u = player.mesh.userData.rig.mat.uniforms; u.uDis.value = 0; u.uFlash.value = 0; player.mesh.visible = true; player.mesh.rotation.set(0, player.rotY, 0); player.mesh.userData.rig.lx = null; }
function heroFall() { fall.t = 0; FX.burst(player.x, 1.2, player.z, PAL.ember, 30, { kind: 0, sp: 2.2, up: 3, g: -0.5, s: 0.13, life: 1.6, drag: 1 }); FX.burst(player.x, 0.8, player.z, PAL.ash, 12, { kind: 2, sp: 1.6, up: 1.2, g: 0, s: 0.7, gr: 1, life: 1.2, drag: 2, vr: 1 }); FX.mark(player.x, player.z, 2.2, 1); }
function endFrame(dt) {
  if (fall.t >= 0) { fall.t += dt; var k = Math.min(1, fall.t / 1.7), u = player.mesh.userData.rig.mat.uniforms; u.uDis.value = Math.max(0.01, k); player.mesh.rotation.x = k * 0.5; if (k > 0.6) ART.heroLit = false; if (k >= 1) player.mesh.visible = false; }
  else animRig(player.mesh, player.x, player.z, dt, U.uT.value, {});
  for (var i = 0; i < state.enemies.length; i++) { var e = state.enemies[i]; if (e.mesh.visible) animRig(e.mesh, e.x, e.z, dt, U.uT.value, {}); }
  ART.frame(dt, Math.max(7, 14 - (fall.t > 0 ? fall.t * 3.5 : 0)));
}

applyGfx(GFX.mode);

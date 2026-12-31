'use strict';

/* =========================================================
   9c. TUZAK ODALAR: mezar odasında ölü sarmaşık, yıkama odasında kara çamur
   =========================================================
   Bir tuzak yerde bir dairedir: { kind, x, z, r, hp, hits }. Dört kural:
   önce görünür, yavaşlatır ama kilitlemez, basmadan da geçilir (openGround), düşmanlar da takılır. Sayılar BALANCE.traps'te. */

/* ---------- Görünüş ---------- */
// uGrip: oyuncuyu tutan tuzak (x, z, yarıçap, 0..1). Yalnız o, zararı başlamadan önce kızarır
var TRAP_GRIP = { value: new THREE.Vector4(0, 0, 0, 0) };
function trapMaterial(mud) {
  var un = {}, k; for (k in U) un[k] = U[k]; un.uGrip = TRAP_GRIP;
  return overlayBlend(new THREE.ShaderMaterial({ uniforms: un, defines: mud ? { GROUND: 1, MUD: 1 } : { GROUND: 1 },
    vertexShader: 'varying vec3 vP; varying vec2 v; varying float s; void main(){ v=position.xz*1.12; vec4 q=modelMatrix*vec4(position.x*1.12,0.,position.z*1.12,1.); s=fract(modelMatrix[3].x*.137+modelMatrix[3].z*.071); vP=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: 'varying vec3 vP; varying vec2 v; varying float s; uniform vec4 uGrip;\n' + LIGHT_GLSL + '\nvoid main(){ float r=length(v); vec4 e=texture2D(uGrain,vP.xz*.085+s); float ed=r+(e.r-.5)*.55+(e.g-.5)*.25; if(ed>1.) discard; float rv=reveal(vP.xz); if(rv<.01) discard;' +
      ' float hot=length(vP.xz-uGrip.xy)<uGrip.z*1.3?uGrip.w:0.; float a,vein; vec3 c;\n' +
      '#ifdef MUD\n' + // ağır ağır gidere dönen, feneri yakalayan kara su
      ' float an=uT*.16/(r+.35)+r*1.6; mat2 m=mat2(cos(an),sin(an),-sin(an),cos(an)); vec2 q=m*v; vec4 g=texture2D(uGrain,q*.34+s+vec2(uT*.006,0.)), g2=texture2D(uGrain,q*.95-s-vec2(0.,uT*.011));' +
      ' float h=g.r*.6+g2.r*.4; vec2 d=vec2(g.g-.5+(g2.g-.5)*.8,g2.r-.5+(g.b-.5)*.3); vec3 N=normalize(vec3(d.x*1.5,1.,d.y*1.5)); vec3 L=lights(vP,N,.1); vec3 V=vec3(.548,.633,.548);' +
      ' float sp=pow(max(dot(N,normalize(gL+V)),0.),34.); c=vec3(.058,.047,.036)*(.4+1.2*h)*L*1.6+gT*min(sp,.8)*.42;' +
      // kıyıda ıslak bir hat, içeri doğru süzülen halkalar: dikkat eden basmadan görür
      ' float wv=fract(r*2.6+uT*.16+(g.g-.5)*.9); c+=(gT*.9+L*.35)*(.10*smoothstep(.70,.93,ed)*(.5+g2.r)+.075*smoothstep(.80,.97,wv)*(1.-smoothstep(.97,1.,wv))*smoothstep(.12,.4,r));' +
      ' float bl=fract(uT*.23+s*7.), br=length(v-vec2(cos(s*40.+floor(uT*.23+s*7.)*2.4),sin(s*40.+floor(uT*.23+s*7.)*2.4))*.45); float ring=(1.-smoothstep(.0,.022,abs(br-bl*.13)))*(1.-bl); c+=gT*ring*.5;' +
      ' vein=1.-smoothstep(.0,.13,g2.b); a=smoothstep(1.,.86,ed)*.97;\n' +
      '#else\n' + // sarmaşığın emdiği toprak
      ' vec4 g=texture2D(uGrain,vP.xz*.31+s); vec3 L=lights(vP,vec3(0.,1.,0.),.05)*1.4; c=vec3(.085,.066,.050)*(.35+1.1*g.r)*L; vein=1.-smoothstep(.0,.10,g.b); c*=1.-.6*vein; a=smoothstep(1.,.45,ed)*.92;\n' +
      '#endif\n' +
      ' c+=vec3(.62,.10,.035)*hot*(vein*.9+.10)*(.75+.25*sin(uT*7.+r*6.)); gl_FragColor=vec4(c*a*rv,a*rv); }' }));
}
var TRAP_GEO = new THREE.PlaneGeometry(2, 2); TRAP_GEO.rotateX(-Math.PI / 2);
function emberMaterial() {
  var un = {}, k; for (k in U) un[k] = U[k]; un.uGrip = TRAP_GRIP;
  return overlayBlend(new THREE.ShaderMaterial({ uniforms: un,
    vertexShader: 'varying vec3 vP; varying vec2 v; void main(){ v=position.xz*1.12; vec4 q=modelMatrix*vec4(position.x*1.12,0.,position.z*1.12,1.); vP=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: 'varying vec3 vP; varying vec2 v; uniform vec4 uGrip;\n' + LIGHT_GLSL + '\nvoid main(){ float r=length(v); if(r>1.) discard; float rv=reveal(vP.xz); if(rv<.01) discard; vec4 g=texture2D(uGrain,vP.xz*.22); float hot=length(vP.xz-uGrip.xy)<uGrip.z*1.25?uGrip.w:0.; vec3 c=vec3(.10,.07,.05)+vec3(.55,.16,.04)*(.25+g.r*.5)*smoothstep(1.,.2,r); c+=vec3(.7,.18,.04)*hot*.55; float a=smoothstep(1.,.72,r)*.9; gl_FragColor=vec4(c*a*rv,a*rv); }' }));
}
var TRAP_MAT = { mud: trapMaterial(true), vine: trapMaterial(false), ember: emberMaterial() }, VINE = [0x352d24, 0x28221b, 0x40372b];
// Kuru, dikenli kollar. Uçları köşe ağırlığıyla kıpırdar (UBER_V), her karede hesap istemez
function vineGeo(i) {
  return geo('vine' + i, function (S, r) {
    r = mulberry(61 + i * 17);
    for (var n = 0; n < 14; n++) {
      var a = n / 14 * 6.283 + r() * 0.5, turn = (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.9), P = [], R = [], L = 0.66 + r() * 0.36, k;
      for (k = 0; k < 6; k++) { var u = k / 5, b = a + turn * u, q = 0.08 + L * u, y = 0.05 + Math.sin(u * 3.1 + 0.2) * (0.14 + r() * 0.24) + (k === 5 ? 0.12 + r() * 0.26 : 0); P.push([Math.cos(b) * q, y, Math.sin(b) * q]); R.push(0.050 * (1 - u * 0.74) + 0.007); }
      S.add(tube(P, R, 5, { rnd: r, j: 0.18 }), VINE[n % 3], null, { k: 2, w: function (x, y) { return Math.max(0, y - 0.06) * 2.2; } });
      for (k = 1; k < 5; k++) S.add(new THREE.ConeGeometry(0.020, 0.13, 3), PAL.boneDk, mat4(P[k][0], P[k][1] + 0.05, P[k][2], (r() - 0.5) * 1.6, r() * 6, (r() - 0.5) * 1.6), { k: 2, w: P[k][1] * 1.6 });
    }
  });
}
// Bacağa dolanan kollar: boyu tutuşla uzar
var vineWrap = null;
function wrapMesh() {
  if (!vineWrap) vineWrap = new THREE.Mesh(geo('vineWrap', function (S, r) {
    for (var n = 0; n < 3; n++) { var P = [], R = [], a = n * 2.1; for (var k = 0; k < 9; k++) { var u = k / 8, q = 0.62 - u * 0.30; P.push([Math.cos(a + u * 5.2) * q, 0.04 + u * 0.95, Math.sin(a + u * 5.2) * q]); R.push(0.050 * (1 - u * 0.75)); } S.add(tube(P, R, 5, { rnd: r, j: 0.15 }), VINE[n], null, { k: 2 }); }
  }), ART.groundMat);
  vineWrap.visible = false; return vineWrap;
}
function putTrap(t) {
  var m = new THREE.Mesh(TRAP_GEO, TRAP_MAT[t.kind] || TRAP_MAT.vine); m.position.set(t.x, t.kind === 'mud' ? 0.040 : 0.033, t.z); m.scale.set(t.r, 1, t.r); m.renderOrder = 1.5; worldGroup.add(m); t.mesh = m;
  if (t.kind === 'vine') { t.arms = new THREE.Mesh(vineGeo(Math.round(t.x * 7 + t.z) % 2 ? 1 : 0), ART.groundMat); t.arms.position.set(t.x, 0, t.z); t.arms.rotation.y = t.x * 1.7 + t.z; t.arms.scale.set(t.r, t.hits < BALANCE.traps.vine.hits ? 0.75 : 1.25, t.r); worldGroup.add(t.arms); }
  if (!state.traps.length) worldGroup.add(wrapMesh());
  state.traps.push(t);
}

/* ---------- Yerleşim ---------- */
function trapAt(x, z, pad) { for (var i = 0; i < state.traps.length; i++) { var t = state.traps[i]; if (Math.hypot(t.x - x, t.z - z) < t.r + (pad || 0)) return t; } return null; }
function trapTile(gx, gz, but) { for (var i = 0; i < state.traps.length; i++) { var t = state.traps[i]; if (t !== but && Math.hypot(t.x - gx * TILE_SIZE, t.z - gz * TILE_SIZE) < t.r + 0.45) return true; } return false; }
// Basmadan gezilebilen yer tek parça mı: hiçbir oda tuzağın arkasında kalmasın
function openGround() {
  var n = state.gridSize, g = state.grid, seen = new Uint8Array(n * n), r = state.rooms[0], q = [r.cz * n + r.cx], all = 0, got = 0, i, k; seen[q[0]] = 1;
  for (i = 0; i < n * n; i++) if (g[i] === TILE.FLOOR && !trapTile(i % n, (i / n) | 0)) all++;
  while (q.length) { var c = q.pop(), nb = [c + 1, c - 1, c + n, c - n]; got++; for (k = 0; k < 4; k++) if (!seen[nb[k]] && g[nb[k]] === TILE.FLOOR && !trapTile(nb[k] % n, (nb[k] / n) | 0)) { seen[nb[k]] = 1; q.push(nb[k]); } }
  return got === all;
}
function tryTrap(t) {
  t.hp = 1; state.traps.push(t); var ok = openGround(); state.traps.pop();
  if (ok) putTrap(t); return ok;
}
// Kat planındaki sayı kadar oda. Pusu odası boş görünmeli, sunağın önü açık kalmalı; tanıtım odaları en son seçilir
function placeTraps(rooms, plan, ambushAt) {
  if (!plan.traps) return;
  var mid = Math.floor(rooms.length / 2), pool = [], i, k;
  for (i = 2; i < rooms.length - 1; i++) if (i !== ambushAt && (rooms[i].theme === 'tomb' || rooms[i].theme === 'wash' && i !== mid)) pool.push({ r: rooms[i], o: Math.random() + (plan.intro && plan.intro[i - 1] ? 2 : 0), mid: i === mid });
  pool.sort(function (a, b) { return a.o - b.o; });
  for (i = k = 0; i < pool.length && k < plan.traps; i++) {
    var r = pool[i].r, cx = (r.x + (r.w - 1) / 2) * TILE_SIZE, cz = (r.z + (r.h - 1) / 2) * TILE_SIZE, n = 0;
    if (r.theme === 'wash') { if (tryTrap({ kind: 'mud', x: cx, z: cz, r: Math.min(3.4, Math.min(r.w, r.h) - 1.9) })) n = 1; }
    else for (var t = 0, want = 2 + (r.w * r.h > 45 ? 1 : 0); t < 14 && n < want; t++) {
      var q = 1.25 + Math.random() * 0.45, x = (r.x + 0.4 + Math.random() * (r.w - 1.8)) * TILE_SIZE, z = (r.z + 0.4 + Math.random() * (r.h - 1.8)) * TILE_SIZE;
      if (trapAt(x, z, q + 0.6) || pool[i].mid && Math.hypot(x - r.cx * TILE_SIZE, z - r.cz * TILE_SIZE) < q + 2.4) continue;
      if (tryTrap({ kind: 'vine', x: x, z: z, r: q, hits: BALANCE.traps.vine.hits })) n++;
    }
    if (n) k++;
  }
}
function placeEmbers(rooms, plan, ambushAt) {
  var want = plan.embers || 0, n = 0, pass, i, t;
  for (pass = 0; pass < 2 && n < want; pass++) for (i = 2; i < rooms.length - 1 && n < want; i++) {
    if (i === ambushAt) continue;
    var r = rooms[i];
    if (pass === 0 && r.theme !== 'ash' && r.theme !== 'ossuary' && r.theme !== 'tomb') continue;
    if (r.theme === 'wash' || r.theme === 'home' || r.theme === 'throne') continue;
    for (t = 0; t < 8 && n < want; t++) {
      var x = (r.cx + (t % 3 - 1) * 1.1) * TILE_SIZE, z = (r.cz + (t < 4 ? -1 : 1) * 0.8) * TILE_SIZE;
      if (!trapAt(x, z, 2.2) && tryTrap({ kind: 'ember', x: x, z: z, r: 1.85 })) { n++; break; }
    }
  }
}

/* ---------- Her karede ---------- */
var grip = { t: 0, tick: 0, on: null }; // oyuncunun içinde geçirdiği süre
function stepTraps(dt) {
  if (!state.traps.length) { grip.t = 0; grip.on = null; TRAP_GRIP.value.w = 0; return; }
  var t = player.dashTimer > 0 ? null : trapAt(player.x, player.z), c = t && BALANCE.traps[t.kind], i;
  if (t) {
    if (grip.on !== t) { if (!grip.on) { grip.t = 0; AudioSys.play(t.kind === 'mud' ? 'mudStep' : 'vineGrab', { x: t.x, z: t.z }); } grip.on = t; grip.tick = 0; }
    grip.t += dt;
    if (grip.t > c.delay) {
      if (t.kind === 'mud') { var d = Math.hypot(t.x - player.x, t.z - player.z); if (d > 0.3) moveWithSlide(player, (t.x - player.x) / d * c.pull * dt, (t.z - player.z) / d * c.pull * dt, 0.42); }
      grip.tick -= dt;
      if (grip.tick <= 0) {
        grip.tick = 0.5; damagePlayer(c.dps * 0.5 * state.plan.dmg, c.by, true);
        if (t.kind === 'mud') { AudioSys.play('mudStep', { x: t.x, z: t.z, gain: 0.7, rate: 0.8 }); FX.burst(player.x, 0.12, player.z, 0x1a1510, 4, { sp: 1.2, up: 1.6, s: 0.16, life: 0.5, r: 0.4 }); }
        else { AudioSys.play('vineGrab', { x: t.x, z: t.z, gain: 0.6, rate: 1.2 }); FX.burst(player.x, 0.5, player.z, VINE[0], 4, { sp: 1.4, up: 1.6, s: 0.12, life: 0.5, r: 0.3 }); }
      }
    }
  } else { grip.on = null; grip.t = Math.max(0, Math.min(grip.t, 1.5) - dt * 5); }
  var k = t ? Math.min(1, grip.t / c.delay) : Math.max(0, TRAP_GRIP.value.w - dt * 4); if (t) TRAP_GRIP.value.set(t.x, t.z, t.r, k); else TRAP_GRIP.value.w = k;
  showWrap(t, k); if (t && t.kind === 'mud') player.mesh.position.y = -0.26 * k;
  // Düşman da takılır. Zararı yalnız gözünün önünde ve peşindeyken alır: sen gelmeden kendi kendine erimesin
  for (i = state.enemies.length - 1; i >= 0; i--) {
    var e = state.enemies[i], et = e.dead || e.isBoss || e.rise > 0 ? null : trapAt(e.x, e.z);
    e.mired = et ? BALANCE.traps[et.kind].slow : 0;
    if (et && e.hunt > 0 && e.mesh.visible) rawDamage(e, BALANCE.traps[et.kind].enemyDps * state.plan.hp * dt);
  }
  stepHearths(dt);
}
var hearthGrip = { t: 0, tick: 0 };
function hearthAt(x, z) {
  for (var i = 0; i < state.hearths.length; i++) { var h = state.hearths[i]; if (Math.hypot(h.x - x, h.z - z) < h.r) return h; }
  return null;
}
function stepHearths(dt) {
  var c = BALANCE.traps.candle, h = player.dashTimer > 0 ? null : hearthAt(player.x, player.z), i;
  if (h) {
    hearthGrip.t += dt;
    if (hearthGrip.t > c.delay) {
      hearthGrip.tick -= dt;
      if (hearthGrip.tick <= 0) { hearthGrip.tick = 0.5; damagePlayer(c.dps * 0.5 * state.plan.dmg, c.by, true); AudioSys.play('fire', { x: h.x, z: h.z, gain: 0.45 }); }
    }
  } else hearthGrip.t = 0;
  for (i = state.enemies.length - 1; i >= 0; i--) {
    var e = state.enemies[i];
    if (e.dead || e.isBoss || e.rise > 0 || !(e.hunt > 0) || !e.mesh.visible) continue;
    if (hearthAt(e.x, e.z)) rawDamage(e, c.enemyDps * state.plan.hp * dt);
  }
}
function showWrap(t, k) {
  if (!vineWrap) return;
  vineWrap.visible = !!t && t.kind === 'vine' && k > 0.08;
  if (vineWrap.visible) { vineWrap.position.set(player.x, 0, player.z); vineWrap.scale.set(1.15 - 0.15 * k, k, 1.15 - 0.15 * k); vineWrap.rotation.y = state.time * 0.4; }
}
function mireOf(x, z) { var t = trapAt(x, z); return t ? BALANCE.traps[t.kind].slow : 1; }

/* ---------- Sarmaşığı kesmek ---------- */
// (x, z) çevresinde R'ye değen sarmaşıklar. Kürek ve ateş tek vuruşta söker
function cutVines(x, z, R, all) {
  for (var i = state.traps.length - 1; i >= 0; i--) { var t = state.traps[i]; if (t.kind === 'vine' && Math.hypot(t.x - x, t.z - z) < R + t.r * 0.6) cutVine(t, all ? t.hits : 1); }
}
function cutVine(t, n) {
  t.hits -= n; AudioSys.play('vineCut', { x: t.x, z: t.z });
  FX.burst(t.x, 0.3, t.z, VINE[0], t.hits > 0 ? 7 : 18, { sp: 3.2, up: 2.8, s: 0.18, life: 0.7, r: t.r * 0.6 });
  if (t.hits > 0) { t.arms.scale.y = 0.75; return; }
  t.hp = 0; state.traps.splice(state.traps.indexOf(t), 1); worldGroup.remove(t.mesh); worldGroup.remove(t.arms);
  FX.burst(t.x, 0.2, t.z, PAL.ash, 8, { kind: 2, sp: 1.6, up: 1, g: 0, s: 0.5, gr: 0.8, life: 0.7, drag: 3, vr: 1, r: t.r * 0.5, al: 0.7 }); FX.mark(t.x, t.z, t.r * 1.3, 1);
}

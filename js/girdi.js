'use strict';

/* =========================================================
   12. INPUT HANDLING (DESKTOP DIABLO CLICK + MOBILE JOYSTICK)
   ========================================================= */
var keys = {};
var joyBase = document.getElementById('joystick-base');
var joyKnob = document.getElementById('joystick-knob');
var joy = { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0, maxR: 46 };
// Son kullanılan girdi: 'touch' ve 'keys' menzildeki düşmana kendiliğinden vurur, 'mouse' tıklanana
var control = window.matchMedia && matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse', focusEnemy = null;
var moveDir = { x: 0, z: 0 };
// Kamera (+16, +19, +16) yönünde: ekran sağı (+1, -1), ekran aşağısı (+1, +1). Yön yoksa (0, 0).
function readMoveDir() {
  var x = 0, z = 0, mt = state.moveTarget;
  if (joy.active && (joy.dx || joy.dy)) { x = (joy.dx + joy.dy) * 0.7071; z = (-joy.dx + joy.dy) * 0.7071; }
  else if (keysHeld()) {
    if (keys.KeyW || keys.ArrowUp) { x -= 1; z -= 1; }
    if (keys.KeyS || keys.ArrowDown) { x += 1; z += 1; }
    if (keys.KeyA || keys.ArrowLeft) { x -= 1; z += 1; }
    if (keys.KeyD || keys.ArrowRight) { x += 1; z -= 1; }
    var l = Math.hypot(x, z); if (l) { x /= l; z /= l; }
  } else if (mt && !mt.enemy && !mt.barrel) { var wp = mt.step || mt; x = wp.x - player.x; z = wp.z - player.z; if (Math.hypot(x, z) < 0.35) x = z = 0; }
  moveDir.x = x; moveDir.z = z;
}
function keysHeld() { return !!(keys.KeyW || keys.ArrowUp || keys.KeyS || keys.ArrowDown || keys.KeyA || keys.ArrowLeft || keys.KeyD || keys.ArrowRight); }

// Kontrol yazıları ve düzen, elde olan cihaza göre
function paintControls(touch) {
  document.body.classList.toggle('touch', touch);
  var html = touch
    ? '<b>Sol tarafa dokun ve sürükle, yürürsün</b><br/><span class="more">Yakındaki düşmana kendiliğinden vurursun.<br/>Küçük haritaya dokun, bütün kat açılır.<br/></span>Sağdaki butonlar: silah, İksir, Kaçın, özel yetenek'
    : '<b>WASD</b> ile ya da <b>yere tıklayarak</b> yürü<br/><b>Düşmana tıkla</b>, vur. WASD ile yaklaşınca kendiliğinden vurursun<br/><b>Boşluk</b> kaçın · <b>Sağ tık</b> özel yetenek · <b>Q</b> iksir · <b>1 2 3</b> silah · <b>E</b> al · <b>M</b> harita';
  document.querySelectorAll('.controls-hint').forEach(function (h) { h.innerHTML = html; });
}
paintControls(control === 'touch');
window.addEventListener('pointerdown', function (e) { var t = e.pointerType !== 'mouse'; if (t !== document.body.classList.contains('touch')) paintControls(t); }, true);
var raycaster = new THREE.Raycaster();
var groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
var pointerNDC = new THREE.Vector2();
var rayHit = new THREE.Vector3();

function startJoystick(clientX, clientY, pointerId) {
  AudioSys.start();
  joy.active = true;
  joy.id = pointerId;
  joy.ox = clientX;
  joy.oy = clientY;
  joy.dx = 0;
  joy.dy = 0;
  joyBase.style.left = clientX + 'px';
  joyBase.style.top = clientY + 'px';
  joyKnob.style.transform = 'translate(-50%, -50%)';
  joyBase.style.display = 'block';
}

function moveJoystick(clientX, clientY) {
  if (!joy.active) return;
  var rx = clientX - joy.ox;
  var ry = clientY - joy.oy;
  var dist = Math.hypot(rx, ry);
  var clamped = Math.min(dist, joy.maxR);
  var ang = Math.atan2(ry, rx);
  var kx = Math.cos(ang) * clamped;
  var ky = Math.sin(ang) * clamped;
  joyKnob.style.transform = 'translate(calc(-50% + ' + kx + 'px), calc(-50% + ' + ky + 'px))';
  if (dist > 6) {
    joy.dx = kx / joy.maxR;
    joy.dy = ky / joy.maxR;
  } else {
    joy.dx = 0;
    joy.dy = 0;
  }
}

function endJoystick() {
  joy.active = false;
  joy.id = null;
  joy.dx = 0;
  joy.dy = 0;
  joyBase.style.display = 'none';
}

// Touch-only mobile joystick
canvas.addEventListener('touchstart', function (e) {
  if (state.phase !== 'playing' || !e.changedTouches.length) return;
  e.preventDefault(); control = 'touch';
  var t = e.changedTouches[0];
  if (!joy.active) startJoystick(t.clientX, t.clientY, t.identifier);
}, { passive: false });

window.addEventListener('touchmove', function (e) {
  if (!joy.active) return;
  for (var i = 0; i < e.changedTouches.length; i++) {
    if (e.changedTouches[i].identifier === joy.id) {
      moveJoystick(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
      break;
    }
  }
}, { passive: true });

window.addEventListener('touchend', function (e) {
  if (!joy.active) return;
  for (var i = 0; i < e.changedTouches.length; i++) {
    if (e.changedTouches[i].identifier === joy.id) { endJoystick(); break; }
  }
});
window.addEventListener('touchcancel', endJoystick);

// Desktop Diablo 1/2 Left-Click (Single = Walk/Engage, Double = Sprint/Engage)
function pickWorldTarget(clientX, clientY) {
  pointerNDC.x = (clientX / window.innerWidth) * 2 - 1;
  pointerNDC.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointerNDC, camera);

  // 1. Check enemies first
  var bestEnemy = null, bestEnemyDist = 1.65;
  for (var i = 0; i < state.enemies.length; i++) {
    var e = state.enemies[i];
    if (!e.mesh.visible || e.hp <= 0) continue;
    var p = new THREE.Vector3(e.x, 1.0, e.z);
    var d = raycaster.ray.distanceToPoint(p);
    var hitR = e.isBoss ? 2.2 : 1.35;
    if (d < hitR && d < bestEnemyDist) { bestEnemyDist = d; bestEnemy = e; }
  }
  if (bestEnemy) return { enemy: bestEnemy, barrel: null, x: bestEnemy.x, z: bestEnemy.z };

  // 2. Check breakable barrels
  for (var b = 0; b < state.barrels.length; b++) {
    var br = state.barrels[b];
    var bp = new THREE.Vector3(br.x, 0.5, br.z);
    if (raycaster.ray.distanceToPoint(bp) < 1.05) {
      return { enemy: null, barrel: br, x: br.x, z: br.z };
    }
  }

  // 3. Fallback to ground plane
  if (raycaster.ray.intersectPlane(groundPlane, rayHit)) {
    var vine = trapAt(rayHit.x, rayHit.z); // sarmaşığa tıklamak onu keser; çamura tıklamak bilerek basmaktır
    if (vine && vine.kind === 'vine') return { enemy: null, barrel: vine, x: vine.x, z: vine.z };
    return { enemy: null, barrel: null, x: rayHit.x, z: rayHit.z };
  }
  return null;
}

function issueDesktopClick(clientX, clientY, isDoubleClick) {
  if (joy.active) return;
  AudioSys.start();
  var picked = pickWorldTarget(clientX, clientY);
  if (!picked) return;
  if (keysHeld()) { if (picked.enemy) focusEnemy = picked.enemy; return; } // yürürken tıklamak yürümeyi kesmez, önce vurulacak düşmanı seçer
  control = 'mouse';

  state.moveTarget = {
    x: picked.x,
    z: picked.z,
    sprint: !!isDoubleClick,
    enemy: picked.enemy,
    barrel: picked.barrel
  };

  if (isDoubleClick && player.dashCd <= 0) {
    var dx = picked.x - player.x, dz = picked.z - player.z;
    if (Math.hypot(dx, dz) > 0.2) {
      performDash({ x: dx, z: dz });
    }
  }

  if (state.moveMarker && !picked.enemy && !picked.barrel) {
    state.moveMarker.position.set(picked.x, 0.06, picked.z);
    state.moveMarker.scale.setScalar(isDoubleClick ? 1.35 : 1.0);
    state.moveMarker.visible = true;
  }
}

canvas.addEventListener('mousedown', function (e) {
  if (state.phase !== 'playing') return;
  if (e.button === 2) { performSpecial(); return; }
  if (e.button === 0) issueDesktopClick(e.clientX, e.clientY, false);
});
canvas.addEventListener('dblclick', function (e) {
  if (state.phase !== 'playing' || e.button !== 0) return;
  issueDesktopClick(e.clientX, e.clientY, true);
});
canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

window.addEventListener('keydown', function (e) {
  if (fbOpen()) { if (e.code === 'Escape') closeFeedback(); return; } // yazarken oyun tuşları çalışmasın
  if (e.target.tagName === 'INPUT') return;
  if (!document.getElementById('fault-screen').classList.contains('hidden')) return;
  if (mapOpen()) { if (e.code === 'KeyM' || e.code === 'Escape') closeMap(); return; }
  keys[e.code] = true;
  if (e.code === 'Escape' && (state.phase === 'playing' || state.phase === 'paused')) {
    setPause(state.phase === 'playing');
    return;
  }
  if (e.code === 'KeyM') { openMap(); return; }
  if (e.code === 'KeyN') {
    var muted = AudioSys.toggleMute();
    document.getElementById('audio-btn').innerHTML = icon(muted ? 'mute' : 'sound');
    return;
  }
  if (state.phase !== 'playing') return;
  if (e.code === 'Digit1') switchWeapon(0);
  if (e.code === 'Digit2') switchWeapon(1);
  if (e.code === 'Digit3') switchWeapon(2);
  if (e.code === 'Space') { e.preventDefault(); performDash(); }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') performSpecial();
  if (e.code === 'KeyQ') usePotion();
  if (e.code === 'KeyE') interactPrimary();
  if (e.code === 'KeyF') interactSalvage();
});
window.addEventListener('keyup', function (e) { keys[e.code] = false; });
window.addEventListener('blur', function () { keys = {}; }); // pencere değişince tuş basılı kalmasın

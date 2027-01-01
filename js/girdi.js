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
// Ekran yönü kameranın bakışına bağlıdır. Yön yoksa (0, 0).
function readMoveDir() {
  var x = 0, z = 0, mt = state.moveTarget, ax = camScreenAxes();
  if (joy.active && (joy.dx || joy.dy)) { x = ax.rx * joy.dx + ax.dx * joy.dy; z = ax.rz * joy.dx + ax.dz * joy.dy; }
  else if (keysHeld()) {
    if (keys.KeyW || keys.ArrowUp) { x -= ax.dx; z -= ax.dz; }
    if (keys.KeyS || keys.ArrowDown) { x += ax.dx; z += ax.dz; }
    if (keys.KeyA || keys.ArrowLeft) { x -= ax.rx; z -= ax.rz; }
    if (keys.KeyD || keys.ArrowRight) { x += ax.rx; z += ax.rz; }
    var l = Math.hypot(x, z); if (l) { x /= l; z /= l; }
  } else if (mt && !mt.enemy && !mt.barrel) { var wp = mt.step || mt; x = wp.x - player.x; z = wp.z - player.z; if (Math.hypot(x, z) < 0.35) x = z = 0; }
  moveDir.x = x; moveDir.z = z;
}
function keysHeld() { return !!(keys.KeyW || keys.ArrowUp || keys.KeyS || keys.ArrowDown || keys.KeyA || keys.ArrowLeft || keys.KeyD || keys.ArrowRight); }

// Kontrol yazıları ve düzen, elde olan cihaza göre
function paintControls(touch) {
  document.body.classList.toggle('touch', touch);
  var html = touch
    ? '<b>Sol tarafa dokun ve sürükle, yürürsün</b><br/><span class="more">Yakındaki düşmana kendiliğinden vurursun.<br/>İki parmakla yaklaştır, yana kaydırınca bakış döner.<br/>Küçük haritaya dokun, bütün kat açılır.<br/></span>Sağdaki butonlar: silah, İksir, Kaçın, özel yetenek'
    : '<b>WASD</b> ile ya da <b>yere tıklayarak</b> yürü<br/><b>Düşmana tıkla</b>, vur. WASD ile yaklaşınca kendiliğinden vurursun<br/><b>Tekerlek</b> yaklaştırır · <b>Orta tuş</b> basılıyken bakış döner<br/><b>Boşluk</b> kaçın · <b>Sağ tık</b> özel yetenek · <b>Q</b> iksir · <b>1 2 3 4</b> silah · <b>E</b> al · <b>M</b> harita';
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

// İki parmak: kıstırma yakınlaştırır, yatay kayma bakışı çevirir. Tek parmak yürür.
var camTouch = { active: false, dist: 0, x: 0 };
function touchSpan(ts) { return Math.hypot(ts[0].clientX - ts[1].clientX, ts[0].clientY - ts[1].clientY); }
function touchMidX(ts) { return (ts[0].clientX + ts[1].clientX) / 2; }
function beginCamTouch(ts) {
  endJoystick();
  camTouch.active = true; camLookHeld = true;
  camTouch.dist = touchSpan(ts); camTouch.x = touchMidX(ts);
}
function moveCamTouch(ts) {
  var d = touchSpan(ts), x = touchMidX(ts);
  if (camTouch.dist > 12) setCamZoom(camZoom * (d / camTouch.dist));
  nudgeCamYaw((x - camTouch.x) * 0.0045);
  camTouch.dist = d; camTouch.x = x;
}
function endCamTouch() { if (!camTouch.active) return; camTouch.active = false; releaseCamLook(); }
function camDragStop() { camDrag.on = false; endCamTouch(); releaseCamLook(); }

canvas.addEventListener('touchstart', function (e) {
  if (state.phase !== 'playing' || !e.changedTouches.length) return;
  e.preventDefault(); control = 'touch';
  if (e.touches.length >= 2) { beginCamTouch(e.touches); return; }
  if (camTouch.active) return;
  var t = e.changedTouches[0];
  if (!joy.active) startJoystick(t.clientX, t.clientY, t.identifier);
}, { passive: false });

window.addEventListener('touchmove', function (e) {
  if (camTouch.active) {
    if (e.touches.length >= 2) { if (e.cancelable) e.preventDefault(); moveCamTouch(e.touches); }
    return;
  }
  if (!joy.active) return;
  for (var i = 0; i < e.changedTouches.length; i++) {
    if (e.changedTouches[i].identifier === joy.id) {
      moveJoystick(e.changedTouches[i].clientX, e.changedTouches[i].clientY);
      break;
    }
  }
}, { passive: false });

window.addEventListener('touchend', function (e) {
  if (camTouch.active) {
    if (e.touches.length >= 2) moveCamTouch(e.touches);
    else endCamTouch();
    return;
  }
  if (!joy.active) return;
  for (var i = 0; i < e.changedTouches.length; i++) {
    if (e.changedTouches[i].identifier === joy.id) { endJoystick(); break; }
  }
});
window.addEventListener('touchcancel', function () { endCamTouch(); endJoystick(); });

var camDrag = { on: false, x: 0 };
canvas.addEventListener('wheel', function (e) {
  if (state.phase !== 'playing') return;
  e.preventDefault();
  setCamZoom(camZoom * (e.deltaY > 0 ? 0.94 : 1.06));
}, { passive: false });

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
  if (e.button === 1) { e.preventDefault(); camDrag.on = true; camDrag.x = e.clientX; camLookHeld = true; return; }
  if (e.button === 2) { performSpecial(); return; }
  if (e.button === 0) issueDesktopClick(e.clientX, e.clientY, false);
});
window.addEventListener('mousemove', function (e) {
  if (!camDrag.on) return;
  nudgeCamYaw((e.clientX - camDrag.x) * 0.0045);
  camDrag.x = e.clientX;
});
window.addEventListener('mouseup', function (e) {
  if (e.button !== 1 || !camDrag.on) return;
  camDrag.on = false; releaseCamLook();
});
window.addEventListener('blur', function () { if (camDrag.on) { camDrag.on = false; releaseCamLook(); } });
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
  if (bellOpen()) return;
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
  if (e.code === 'Digit4') switchWeapon(3);
  if (e.code === 'Space') { e.preventDefault(); performDash(); }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') performSpecial();
  if (e.code === 'KeyQ') usePotion();
  if (e.code === 'KeyE') interactPrimary();
  if (e.code === 'KeyF') interactSalvage();
});
window.addEventListener('keyup', function (e) { keys[e.code] = false; });
window.addEventListener('blur', function () { keys = {}; }); // pencere değişince tuş basılı kalmasın

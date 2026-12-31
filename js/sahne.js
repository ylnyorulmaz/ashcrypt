'use strict';

/* =========================================================
   3. THREE.JS SCENE, RENDERER & PROCEDURAL TEXTURES
   ========================================================= */
var canvas = document.getElementById('game-canvas');
THREE.ColorManagement.enabled = false; // renkler gölgelendiricilerde elle ayarlı: dönüşüm yapılmaz
var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setClearColor(0x020202, 0);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.info.autoReset = false;

var scene = new THREE.Scene();
var camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 120);
var CAM_OFFSET = new THREE.Vector3(16, 19, 16);
var POST = null;
// Koşu kamerası: zoom kalır, yatay bakış bırakılınca 0'a döner. Kapak sahnesi bunları kullanmaz.
var CAM_ZOOM_MIN = 0.88, CAM_ZOOM_MAX = 1.22, CAM_YAW_MAX = 0.384; // yaklaşık ±22 derece
var camYaw = 0, camZoom = 1, camLookHeld = false;
function setCamZoom(z) {
  camZoom = Math.max(CAM_ZOOM_MIN, Math.min(CAM_ZOOM_MAX, z));
  if (state.phase === 'playing' && camera.zoom !== camZoom) { camera.zoom = camZoom; camera.updateProjectionMatrix(); }
}
function nudgeCamYaw(d) { camYaw = Math.max(-CAM_YAW_MAX, Math.min(CAM_YAW_MAX, camYaw + d)); }
function releaseCamLook() { camLookHeld = false; }
function resetPlayCam() {
  camYaw = 0; camZoom = 1; camLookHeld = false;
  if (camera.zoom !== 1) { camera.zoom = 1; camera.updateProjectionMatrix(); }
}
function stepCamLook(dt) {
  if (camLookHeld) return;
  if (Math.abs(camYaw) < 0.001) { camYaw = 0; return; }
  camYaw += (0 - camYaw) * Math.min(1, dt * 7);
}
// yaw 0 iken ekran sağı (+1, -1), ekran aşağısı (+1, +1). Bakış açısı ikisini birlikte çevirir.
function camScreenAxes() {
  var c = Math.cos(camYaw), s = Math.sin(camYaw), k = 0.7071;
  return { rx: (c + s) * k, rz: (-c + s) * k, dx: (c - s) * k, dz: (c + s) * k };
}
function placePlayCamera(sx, sz) {
  var c = Math.cos(camYaw), s = Math.sin(camYaw);
  var ox = CAM_OFFSET.x * c - CAM_OFFSET.z * s, oz = CAM_OFFSET.x * s + CAM_OFFSET.z * c;
  camera.position.set(player.x + ox + sx, CAM_OFFSET.y, player.z + oz + sz);
  camera.lookAt(player.x + sx, 0.5, player.z + sz);
  if (camera.zoom !== camZoom) { camera.zoom = camZoom; camera.updateProjectionMatrix(); }
}

/* Görüntü kalitesi. Çözünürlük, çizilen milyon piksel bütçesiyle ölçülür; "Otomatik" kare süresine bakıp basamak çıkar ya da iner. */
var GFX = { mode: depo.getItem('ashcrypt_gfx') || 'auto', level: 2, i: 4, cap: 7, n: 0, sum: 0, good: 0, scale: 1 };
var GFX_LABEL = { auto: 'Otomatik', high: 'Yüksek', medium: 'Orta', low: 'Düşük' }, GFX_MP = [0.35, 0.55, 0.8, 1.15, 1.6, 2.3, 3.3, 5.2];
function gfxScale() {
  var d = window.devicePixelRatio || 1, mp = GFX.mode === 'high' ? 5.2 : GFX.mode === 'medium' ? 1.9 : GFX.mode === 'low' ? 0.5 : GFX_MP[GFX.i];
  var s = Math.sqrt(mp * 1e6 / (window.innerWidth * window.innerHeight)); return GFX.scale = Math.max(0.6, Math.min(d < 1.5 ? d * 1.6 : Math.min(d, 3), s));
}
function applyGfx(mode) {
  GFX.mode = GFX_LABEL[mode] ? mode : 'auto'; GFX.n = GFX.sum = GFX.good = 0; GFX.cap = 7; GFX.i = ('ontouchstart' in window) ? 2 : 6;
  GFX.level = GFX.mode === 'high' ? 2 : GFX.mode === 'medium' ? 1 : GFX.mode === 'low' ? 0 : 2;
  LOG.info('görüntü', 'Ayar: ' + GFX.mode);
  updateCameraProjection();
}
function gfxStep(d) { GFX.i = Math.max(0, Math.min(GFX.cap, GFX.i + d)); GFX.level = GFX.i > 2 ? 2 : GFX.i > 0 ? 1 : 0; GFX.n = GFX.sum = GFX.good = 0; LOG.info('görüntü', 'Otomatik basamak ' + GFX.i); updateCameraProjection(); }
function watchFrameTime(ms) {
  if (GFX.mode !== 'auto' || ms > 400) return;
  GFX.sum += ms; if (++GFX.n < 45) return;
  var avg = GFX.sum / GFX.n; GFX.n = GFX.sum = 0;
  if (GFX.stuck) return;
  if (avg > 21.5 && GFX.i > 0) { // yavaş: in ve bu basamağı bir daha deneme
    if (GFX.was && avg > GFX.was * 0.93) { if (++GFX.vain > 2) { GFX.stuck = true; GFX.cap = 7; gfxStep(2); return; } } else GFX.vain = 0; // inmek işe yaramıyorsa sorun çözünürlük değil
    GFX.was = avg; GFX.cap = GFX.i - 1; gfxStep(avg > 40 ? -2 : -1);
  } else if (avg < 18.2 && GFX.i < GFX.cap) { var s0 = GFX.scale; if (++GFX.good >= 2) { var i0 = GFX.i; GFX.i++; if (gfxScale() > s0 + 0.01) { GFX.i = i0; gfxStep(1); } else { GFX.i = i0; GFX.scale = s0; GFX.cap = i0; } } }
  else GFX.good = 0;
}

function updateCameraProjection() {
  var w = window.innerWidth, h = window.innerHeight, a = w / h;
  // Portrait mobile screens need a wider vertical frustum so horizontal corridor stays readable
  var frustumSize = a < 1.0 ? Math.min(24, 13.5 / a) : 16;
  camera.left = -frustumSize * a / 2;
  camera.right = frustumSize * a / 2;
  camera.top = frustumSize / 2;
  camera.bottom = -frustumSize / 2;
  camera.updateProjectionMatrix();
  var s = gfxScale();
  renderer.setPixelRatio(s); renderer.setSize(w, h);
  if (POST) { POST.resize(w, h, s); POST.bloom = GFX.level > 0; var tp = GFX.level === 2 ? 7 : 5; if (POST.comp.defines.OUT !== tp) { POST.comp.defines.OUT = tp; POST.comp.needsUpdate = true; } U.uPx.value = frustumSize / (h * s); }
}

// Ekran kartı bağlantısı kopabilir (telefonda arka plana atılan sekme, sürücü çökmesi). Three.js geri gelince sahneyi kendisi yeniden yükler
canvas.addEventListener('webglcontextlost', function () {
  LOG.error('görüntü', 'Ekran kartı bağlantısı koptu');
  setPause(true); // evre değişince otomatik kayıt yazılır
  showFault('Fener söndü', 'Ekran kartı bağlantısı koptu. Birazdan kendiliğinden dönebilir. Dönmezse sayfayı yenile, koşun kayıtlı.', false);
});
canvas.addEventListener('webglcontextrestored', function () {
  LOG.info('görüntü', 'Ekran kartı bağlantısı geri geldi');
  document.getElementById('fault-screen').classList.add('hidden');
  var back = { menu: 'start-screen', paused: 'pause-screen', mutator: 'mutator-screen', gameover: 'end-screen' }[state.phase]; if (back) showScreen(back);
  updateCameraProjection();
});

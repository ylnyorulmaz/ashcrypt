'use strict';

/* =========================================================
   11b. BÜYÜK HARİTA: gezilen katın kömürle çizilmiş planı
   =========================================================
   Açıkken oyun durur (evre "paused"). Bir kez çizilir, her karede değil. Yalnız state.explored'daki yer görünür. */
var mapScreen = document.getElementById('map-screen'), mapCanvas = document.getElementById('map-canvas');
function mapOpen() { return !mapScreen.classList.contains('hidden'); }
function openMap() {
  if (state.phase !== 'playing') return;
  updateMinimap(); // az önce görülen yer de girsin
  state.phase = 'paused';
  endJoystick();
  document.getElementById('map-title').textContent = 'Kat ' + state.floor + (state.mode === 'endless' ? '' : ' / ' + state.maxFloors);
  showScreen('map-screen');
  guard('harita', drawPlan);
  AudioSys.play('select');
}
function closeMap() {
  mapScreen.classList.add('hidden');
  if (state.phase === 'paused') { state.phase = 'playing'; lastTime = performance.now(); }
}
function toggleMap() { if (mapOpen()) closeMap(); else openMap(); }

function drawPlan() {
  var d = Math.min(2, window.devicePixelRatio || 1), W = mapCanvas.clientWidth, H = mapCanvas.clientHeight, size = state.gridSize, g = state.grid, ex = state.explored, F = TILE.FLOOR;
  var rnd = mulberry(state.floor * 97 + size), x, z, i, trapSeen = 0;
  mapCanvas.width = W * d; mapCanvas.height = H * d;
  var c = mapCanvas.getContext('2d'), coal = document.createElement('canvas'); coal.width = W * d; coal.height = H * d;
  var k = coal.getContext('2d'); c.scale(d, d); k.scale(d, d); k.lineCap = 'round';
  function seen(x, z) { return x >= 0 && z >= 0 && x < size && z < size && g[z * size + x] === F && ex[z * size + x]; }
  function at(o) { return seen(Math.floor(o.x / TILE_SIZE + 0.5), Math.floor(o.z / TILE_SIZE + 0.5)); }

  // Oyun kamerasıyla aynı yöne bakar; gezilen yer kâğıda sığana kadar büyür
  var a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (z = 0; z < size; z++) for (x = 0; x < size; x++) if (seen(x, z)) { a0 = Math.min(a0, x - z - 1); a1 = Math.max(a1, x - z + 1); b0 = Math.min(b0, x + z); b1 = Math.max(b1, x + z + 2); }
  if (a1 < a0) { a0 = b0 = 0; a1 = b1 = 1; }
  var pad = Math.min(W, H) * 0.09, S = Math.min((W - pad * 2) / (a1 - a0), (H - pad * 2) / (b1 - b0) / 0.76, 20), ox = W / 2 - (a0 + a1) / 2 * S, oy = H / 2 - (b0 + b1) / 2 * S * 0.76;
  function P(x, z) { return [ox + (x - z) * S, oy + (x + z) * S * 0.76]; }

  // Kâğıt: ortası fenerle aydınlık, kenarı karanlık, kat yerleri aşınmış
  var gr = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) * 0.53);
  gr.addColorStop(0, '#6a5d49'); gr.addColorStop(0.5, '#463b2d'); gr.addColorStop(1, '#0f0b08'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
  for (i = 0; i < W * H / 90; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(20,14,9,.10)' : 'rgba(190,170,135,.07)'; c.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2.4, 1 + rnd()); }
  for (i = 0; i < 60; i++) { // rutubet lekeleri: üst üste binen soluk parçalar
    if (i % 12 === 0) { var lx = rnd() * W, lz = rnd() * H; }
    var sx = lx + (rnd() - 0.5) * 120, sy = lz + (rnd() - 0.5) * 80, sr = 18 + rnd() * 46, st = c.createRadialGradient(sx, sy, 0, sx, sy, sr);
    st.addColorStop(0, 'rgba(18,11,6,.13)'); st.addColorStop(0.7, 'rgba(18,11,6,.09)'); st.addColorStop(1, 'rgba(18,11,6,0)'); c.fillStyle = st; c.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
  }
  [[W / 3, 0, W / 3, H], [W * 2 / 3, 0, W * 2 / 3, H], [0, H / 2, W, H / 2]].forEach(function (f) { c.lineWidth = 1; c.strokeStyle = 'rgba(15,10,6,.34)'; c.beginPath(); c.moveTo(f[0], f[1]); c.lineTo(f[2], f[3]); c.stroke(); c.strokeStyle = 'rgba(200,180,145,.10)'; c.beginPath(); c.moveTo(f[0] + 1, f[1] + 1); c.lineTo(f[2] + 1, f[3] + 1); c.stroke(); });

  // El titrer: her çizgi kırık kırık ve iki kez geçilmiş
  function rough(p, q, w, al) {
    var L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 13));
    for (var t = 0; t < 2; t++) {
      k.beginPath(); k.lineWidth = w * (0.65 + rnd() * 0.6); k.strokeStyle = 'rgba(10,7,5,' + al * (t ? 0.55 : 1) + ')';
      for (var j = 0; j <= n; j++) k[j ? 'lineTo' : 'moveTo'](p[0] + (q[0] - p[0]) * j / n + (rnd() - 0.5) * 2, p[1] + (q[1] - p[1]) * j / n + (rnd() - 0.5) * 2);
      k.stroke();
    }
  }
  // Zemin: parmakla dağıtılmış kömür
  for (z = 0; z < size; z++) for (x = 0; x < size; x++) if (seen(x, z)) { var q = [P(x, z), P(x + 1, z), P(x + 1, z + 1), P(x, z + 1)]; k.fillStyle = 'rgba(12,8,5,' + (0.10 + rnd() * 0.09) + ')'; k.beginPath(); q.forEach(function (o, n) { k[n ? 'lineTo' : 'moveTo'](o[0], o[1]); }); k.fill(); }
  // Duvar: yan yana kenarlar tek çizgi olur, dışına tarama atılır
  function wall(run, out) {
    if (!run) return; var p = P(run[0], run[1]), q = P(run[2], run[3]), L = Math.hypot(q[0] - p[0], q[1] - p[1]), o = P(run[0] + out[0], run[1] + out[1]), nx = o[0] - p[0], ny = o[1] - p[1];
    rough(p, q, Math.max(1.6, S * 0.24), 0.92);
    for (var t = rnd() * 4; t < L; t += 3.5 + rnd() * 3) { var u = t / L, h = 0.35 + rnd() * 0.45, hx = p[0] + (q[0] - p[0]) * u, hy = p[1] + (q[1] - p[1]) * u; k.lineWidth = 0.8 + rnd() * 0.6; k.strokeStyle = 'rgba(10,7,5,' + (0.25 + rnd() * 0.3) + ')'; k.beginPath(); k.moveTo(hx, hy); k.lineTo(hx + nx * h + 2, hy + ny * h); k.stroke(); }
  }
  function solid(x, z) { return x < 0 || z < 0 || x >= size || z >= size || g[z * size + x] !== F; }
  [-1, 1].forEach(function (s) {
    var e = s > 0 ? 1 : 0, run;
    for (z = 0; z < size; z++) { for (run = null, x = 0; x <= size; x++) if (seen(x, z) && solid(x, z + s)) { if (run) run[2] = x + 1; else run = [x, z + e, x + 1, z + e]; } else { wall(run, [0, s]); run = null; } }
    for (x = 0; x < size; x++) { for (run = null, z = 0; z <= size; z++) if (seen(x, z) && solid(x + s, z)) { if (run) run[3] = z + 1; else run = [x + e, z, x + e, z + 1]; } else { wall(run, [s, 0]); run = null; } }
  });
  function spot(o) { return P(o.x / TILE_SIZE + 0.5, o.z / TILE_SIZE + 0.5); }
  state.pillars.forEach(function (o) { if (!at(o)) return; var p = spot(o); k.fillStyle = 'rgba(10,7,5,.8)'; k.beginPath(); k.ellipse(p[0], p[1], S * 0.36, S * 0.28, 0, 0, 6.3); k.fill(); });
  // Tuzaklar: çamur koyu leke, sarmaşık karalama
  state.traps.forEach(function (t) {
    if (!at(t)) return; var p = spot(t), q = t.r / TILE_SIZE * S * 1.35, n; trapSeen = 1;
    if (t.kind === 'mud') { k.fillStyle = 'rgba(8,5,3,.62)'; k.beginPath(); for (n = 0; n < 26; n++) { var a = n / 26 * 6.283, e = q * (0.86 + rnd() * 0.22); k[n ? 'lineTo' : 'moveTo'](p[0] + Math.cos(a) * e, p[1] + Math.sin(a) * e * 0.76); } k.fill(); }
    else if (t.kind === 'ember') { k.strokeStyle = 'rgba(10,7,5,.75)'; k.lineWidth = 1.2; k.beginPath(); k.ellipse(p[0], p[1], q, q * 0.76, 0, 0, 6.3); k.stroke(); }
    else { k.strokeStyle = 'rgba(10,7,5,.8)'; k.lineWidth = 1.3; for (n = 0; n < 7; n++) { a = n / 7 * 6.283; k.beginPath(); k.moveTo(p[0], p[1]); k.quadraticCurveTo(p[0] + Math.cos(a + 0.9) * q * 0.8, p[1] + Math.sin(a + 0.9) * q * 0.6, p[0] + Math.cos(a) * q * 1.1, p[1] + Math.sin(a) * q * 0.84); k.stroke(); } }
  });
  // Kömür kâğıdın pürüzüne tutunmaz: çizgilerde boşluk kalır
  k.globalCompositeOperation = 'destination-out';
  for (i = 0; i < W * H / 16; i++) { k.globalAlpha = 0.25 + rnd() * 0.5; k.fillRect(rnd() * W, rnd() * H, 1.1, 1.1); }
  c.drawImage(coal, 0, 0, W, H);

  // İşaretler: sunak kâse, merdiven basamak, sen közle basılmış iz
  var R = Math.max(7, Math.min(12, S * 0.8)), shr = 0, dark = '#0b0705';
  function halo(p, r) { var h = c.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); h.addColorStop(0, 'rgba(132,116,90,.95)'); h.addColorStop(0.6, 'rgba(106,93,72,.7)'); h.addColorStop(1, 'rgba(106,93,72,0)'); c.fillStyle = h; c.fillRect(p[0] - r, p[1] - r, r * 2, r * 2); }
  state.shrines.forEach(function (o) {
    if (!at(o)) return; shr = 1; var p = spot(o); halo(p, R * 2);
    c.strokeStyle = c.fillStyle = dark; c.lineWidth = 2; c.beginPath(); c.arc(p[0], p[1] - R * 0.1, R * 0.8, 0.1, 3.04); c.closePath(); if (o.used) c.stroke(); else c.fill();
    c.beginPath(); c.moveTo(p[0], p[1] + R * 0.7); c.lineTo(p[0], p[1] + R * 1.15); c.moveTo(p[0] - R * 0.55, p[1] + R * 1.15); c.lineTo(p[0] + R * 0.55, p[1] + R * 1.15); c.stroke();
    if (!o.used) { c.beginPath(); c.moveTo(p[0], p[1] - R * 1.25); c.quadraticCurveTo(p[0] + R * 0.6, p[1] - R * 0.5, p[0], p[1] - R * 0.25); c.quadraticCurveTo(p[0] - R * 0.6, p[1] - R * 0.5, p[0], p[1] - R * 1.25); c.fill(); }
  });
  var st0 = state.stairs && at(state.stairs) ? spot(state.stairs) : null;
  if (st0) { halo(st0, R * 2.2); c.fillStyle = dark; for (i = 0; i < 4; i++) c.fillRect(st0[0] - R * (1 - i * 0.2), st0[1] - R * 0.9 + i * R * 0.5, R * 2 * (1 - i * 0.2), R * 0.27); }
  var kp = !state.stairs && state.boss && state.boss.hp > 0 && at(state.boss) ? spot(state.boss) : null;
  if (kp) { halo(kp, R * 2.1); c.fillStyle = dark; c.beginPath(); c.moveTo(kp[0], kp[1] - R); c.lineTo(kp[0] + R * 0.72, kp[1] + R * 0.7); c.lineTo(kp[0] - R * 0.72, kp[1] + R * 0.7); c.closePath(); c.fill(); }
  var me = spot(player); halo(me, R * 1.9); c.fillStyle = '#b9571c'; c.strokeStyle = dark; c.lineWidth = 2; c.beginPath(); c.moveTo(me[0], me[1] - R); c.lineTo(me[0] + R * 0.8, me[1]); c.lineTo(me[0], me[1] + R); c.lineTo(me[0] - R * 0.8, me[1]); c.closePath(); c.fill(); c.stroke();
  // Kâğıdın kenarı yırtık
  c.globalCompositeOperation = 'destination-in'; c.fillStyle = '#000'; c.beginPath();
  [[0, 0, W, 0], [W, 0, W, H], [W, H, 0, H], [0, H, 0, 0]].forEach(function (e, n) { var L = Math.hypot(e[2] - e[0], e[3] - e[1]); for (var t = 0; t < L; t += 5 + rnd() * 12) { var u = t / L, q = 1 + rnd() * rnd() * 9; c[n || t ? 'lineTo' : 'moveTo'](e[0] + (e[2] - e[0]) * u + [0, -q, 0, q][n], e[1] + (e[3] - e[1]) * u + [q, 0, -q, 0][n]); } });
  c.closePath(); c.fill(); c.globalCompositeOperation = 'source-over';
  document.getElementById('map-key').innerHTML = '<span><i class="k-me"></i>Sen</span>' + (shr ? '<span>' + icon('bowl') + 'Sunak</span>' : '') + (kp ? '<span>' + icon('skull') + 'Bekçi</span>' : '') + (st0 ? '<span>' + icon('steps') + 'Merdiven</span>' : '') + (trapSeen ? '<span>' + icon('thorn') + 'Tuzak</span>' : '');
}

press(mmCanvas, openMap);
document.getElementById('map-close').addEventListener('click', closeMap);
mapCanvas.addEventListener('click', closeMap);
window.addEventListener('resize', function () { if (mapOpen()) guard('harita', drawPlan); });

'use strict';

/* =========================================================
   B. MAHZEN: taş, gömü nişleri, açılmış mezarlar, kül
   ========================================================= */
var WALL_TALL = 3.3, WALL_LOW = 0.5;

/* ---------- Zemin süsleri (canvas ile çizilir) ---------- */
function canvasTex(w, h, draw, k) {
  var c = document.createElement('canvas'), x = c.getContext('2d'); k = ('ontouchstart' in window) ? 1 : k || 1; c.width = w * k; c.height = h * k; x.scale(k, k); draw(x, w, h);
  var t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.premultiplyAlpha = true; return t;
}
function wear(x, w, h, rnd, amt) {
  x.globalCompositeOperation = 'destination-out';
  for (var i = 0; i < amt; i++) { x.globalAlpha = 0.25 + rnd() * 0.7; x.beginPath(); var cx = rnd() * w, cy = rnd() * h, r = 4 + rnd() * rnd() * 34, k; for (k = 0; k < 9; k++) { var a = k / 9 * 6.283, q = r * (0.5 + rnd() * 0.7); x[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fill(); }
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
}
var DECAL_TEX = {
  // Boş mezar mührü: taşa oyulmuş, aşınmış iç içe halkalar
  seal: canvasTex(1024, 1024, function (x, w) {
    var c = w / 2, r = mulberry(5), i, a; x.lineCap = 'butt';
    function ring(R, lw, al) { for (var k = 0; k < 64; k++) { if (r() < 0.10) continue; x.globalAlpha = al * (0.6 + r() * 0.4); x.lineWidth = lw * (0.7 + r() * 0.6); x.beginPath(); x.arc(c, c, R + (r() - 0.5) * 3, k / 64 * 6.283, (k + 1.04) / 64 * 6.283); x.stroke(); } }
    x.strokeStyle = '#080605'; ring(486, 13, 0.95); ring(452, 5, 0.9); ring(300, 9, 0.9); ring(284, 3, 0.8); ring(120, 11, 0.95);
    for (i = 0; i < 24; i++) { a = i / 24 * 6.283; x.globalAlpha = 0.85; x.lineWidth = 6; x.beginPath(); x.moveTo(c + Math.cos(a) * 304, c + Math.sin(a) * 304); x.lineTo(c + Math.cos(a) * 448, c + Math.sin(a) * 448); x.stroke();
      if (r() < 0.72) { x.save(); x.translate(c + Math.cos(a + 0.13) * 376, c + Math.sin(a + 0.13) * 376); x.rotate(a + 0.13); x.lineWidth = 4; x.beginPath(); x.ellipse(0, 0, 52, 15, 0, 0, 6.3); x.stroke(); x.beginPath(); x.arc(-40, 0, 9, 0, 6.3); x.fillStyle = '#080605'; x.fill(); x.restore(); } }
    for (i = 0; i < 5; i++) { a = r() * 6.28; x.lineWidth = 5; x.globalAlpha = 0.9; var px = c, py = c; x.beginPath(); x.moveTo(px, py); for (var k = 0; k < 22; k++) { px += Math.cos(a) * 24; py += Math.sin(a) * 24; a += (r() - 0.5) * 0.8; x.lineTo(px, py); } x.stroke(); }
    x.globalAlpha = 1; var gd = x.createRadialGradient(c, c, 10, c, c, 270); gd.addColorStop(0, 'rgba(14,5,3,.96)'); gd.addColorStop(0.45, 'rgba(18,7,4,.75)'); gd.addColorStop(1, 'rgba(18,7,4,0)'); x.fillStyle = gd; x.fillRect(0, 0, w, w); wear(x, w, w, r, 90);
  }),
  // Sürüklenmiş bir şeyin izi
  drag: canvasTex(256, 768, function (x, w, h) {
    var r = mulberry(11), i, k; for (i = 0; i < 46; i++) { var px = w / 2 + (r() - 0.5) * (r() - 0.5) * 250, y0 = r() * h * 0.35, l = h * (0.25 + r() * 0.65), al = 0.10 + r() * 0.34; x.strokeStyle = 'rgba(20,6,4,' + al + ')'; x.lineWidth = 2 + r() * 13; x.lineCap = 'round'; x.beginPath(); x.moveTo(px, y0); for (k = 1; k < 9; k++) x.lineTo(px + Math.sin(k * 0.8 + i * 0.05) * 14 + (r() - 0.5) * 5, y0 + l * k / 9); x.stroke(); }
    for (i = 0; i < 26; i++) { x.fillStyle = 'rgba(16,5,3,' + (0.3 + r() * 0.5) + ')'; x.beginPath(); x.ellipse(w / 2 + (r() - 0.5) * 170, h * 0.80 + (r() - 0.5) * 200, 3 + r() * 26, 3 + r() * 30, r() * 3, 0, 6.3); x.fill(); }
    [[-58, 150], [62, 210]].forEach(function (p) { for (i = 0; i < 4; i++) { x.strokeStyle = 'rgba(12,4,3,.8)'; x.lineWidth = 5; x.beginPath(); x.moveTo(w / 2 + p[0] + i * 13, p[1]); x.lineTo(w / 2 + p[0] + i * 12 + 6, p[1] + 100 + r() * 70); x.stroke(); } }); // tırnak
    x.globalCompositeOperation = 'destination-in'; var g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.18, '#000'); g.addColorStop(0.9, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over';
  }),
  // Açılmış mezar: iki uzak duvarı görünen kara çukur
  pit: canvasTex(256, 512, function (x, w, h) {
    var r = mulberry(3), i; x.fillStyle = '#000'; x.fillRect(10, 10, w - 20, h - 20);
    function side(ax, ay, bx, by, dx, dy, k) { for (i = 0; i < 26; i++) { var t = i / 26; x.strokeStyle = 'rgba(' + [96 * k, 88 * k, 78 * k].map(Math.round) + ',' + (0.95 * Math.pow(1 - t, 1.7)).toFixed(3) + ')'; x.lineWidth = 3; x.beginPath(); x.moveTo(ax + dx * t, ay + dy * t); x.lineTo(bx + dx * t, by + dy * t); x.stroke(); } }
    side(12, 14, w - 12, 14, 0, 110, 1); side(13, 12, 13, h - 12, 64, 0, 0.62);
    x.strokeStyle = 'rgba(0,0,0,.55)'; x.lineWidth = 3; for (i = 0; i < 5; i++) { x.beginPath(); x.moveTo(14, 60 + i * 92 + r() * 20); x.lineTo(58, 66 + i * 92 + r() * 20); x.stroke(); x.beginPath(); x.moveTo(34 + i * 46 + r() * 14, 14); x.lineTo(38 + i * 46 + r() * 10, 70); x.stroke(); }
    for (i = 0; i < 4; i++) { x.strokeStyle = 'rgba(150,138,120,.75)'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(150 + i * 11, 12); x.lineTo(148 + i * 11 + r() * 6, 60 + r() * 34); x.stroke(); } // içeriden tırnak
    x.strokeStyle = '#080706'; x.lineWidth = 12; x.strokeRect(8, 8, w - 16, h - 16);
  }),
  // Yıkama odası: ortada gider, taşa oyulmuş oluklar
  drain: canvasTex(512, 512, function (x, w) {
    var c = w / 2, r = mulberry(9), i, k, a; x.lineCap = 'round';
    for (i = 0; i < 6; i++) { a = i / 6 * 6.283 + 0.3; x.strokeStyle = 'rgba(6,5,5,.9)'; x.lineWidth = 9; x.beginPath(); x.moveTo(c + Math.cos(a) * 40, c + Math.sin(a) * 40); x.lineTo(c + Math.cos(a) * 236, c + Math.sin(a) * 236); x.stroke(); }
    for (i = 0; i < 40; i++) { a = r() * 6.283; k = 40 + r() * 170; x.fillStyle = 'rgba(' + (r() < 0.5 ? '30,8,6,' : '10,9,9,') + (0.10 + r() * 0.3) + ')'; x.beginPath(); x.ellipse(c + Math.cos(a) * k, c + Math.sin(a) * k, 8 + r() * 44, 6 + r() * 26, a, 0, 6.3); x.fill(); }
    x.fillStyle = '#000'; x.beginPath(); x.arc(c, c, 46, 0, 6.3); x.fill(); x.strokeStyle = '#4a4540'; x.lineWidth = 7; for (i = -2; i <= 2; i++) { k = Math.sqrt(46 * 46 - i * i * 324); x.beginPath(); x.moveTo(c + i * 18, c - k); x.lineTo(c + i * 18, c + k); x.stroke(); }
    x.strokeStyle = '#5a534b'; x.lineWidth = 8; x.beginPath(); x.arc(c, c, 48, 0, 6.3); x.stroke(); wear(x, w, w, r, 16);
  }),
  // Yakma odası: is lekesi
  scorch: canvasTex(512, 512, function (x, w) {
    var c = w / 2, r = mulberry(17), i, a, g = x.createRadialGradient(c, c, 20, c, c, 250); g.addColorStop(0, 'rgba(6,5,4,.95)'); g.addColorStop(0.5, 'rgba(8,6,5,.7)'); g.addColorStop(1, 'rgba(8,6,5,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w);
    for (i = 0; i < 70; i++) { a = r() * 6.283; x.strokeStyle = 'rgba(6,5,4,' + (0.15 + r() * 0.4) + ')'; x.lineWidth = 3 + r() * 14; x.beginPath(); x.moveTo(c + Math.cos(a) * 60, c + Math.sin(a) * 60); x.lineTo(c + Math.cos(a + (r() - 0.5) * 0.3) * (130 + r() * 118), c + Math.sin(a + (r() - 0.5) * 0.3) * (130 + r() * 118)); x.stroke(); }
  }),
  // Külde çıplak ayak izleri: ortada kesilir
  steps: canvasTex(192, 768, function (x, w, h) {
    var r = mulberry(23), i, k; for (i = 0; i < 7; i++) { var q = i % 2 ? 1 : -1, px = w / 2 + q * 34 + (r() - 0.5) * 12, py = h - 70 - i * 98; x.save(); x.translate(px, py); x.rotate(q * 0.14 + (r() - 0.5) * 0.2); x.scale(0.78, 0.86); x.globalAlpha = 0.35 + i * 0.07; x.fillStyle = '#4b4238';
      x.beginPath(); x.ellipse(0, 22, 13, 17, 0, 0, 6.3); x.fill(); x.beginPath(); x.ellipse(q * 4, -4, 8, 24, q * 0.1, 0, 6.3); x.fill(); x.beginPath(); x.ellipse(0, -22, 17, 14, 0, 0, 6.3); x.fill(); for (k = 0; k < 5; k++) { x.beginPath(); x.ellipse(q * (-15 + k * 7.5), -42 + k * 2.6, 5.4 - k * 0.6, 7 - k * 0.7, 0, 0, 6.3); x.fill(); } x.restore(); }
  })
};
var DECAL_V = 'varying vec3 vP; varying vec2 vU; attribute vec2 uv2x; void main(){ vP=position; vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }';
function decalMaterial(tex, glow) {
  var un = {}, k; for (k in U) un[k] = U[k]; un.map = { value: tex };
  return overlayBlend(new THREE.ShaderMaterial({ uniforms: un, vertexShader: DECAL_V.replace(' attribute vec2 uv2x;', ''), defines: { GROUND: 1 }, fragmentShader: 'varying vec3 vP; varying vec2 vU; uniform sampler2D map;\n' + LIGHT_GLSL +
    '\nvoid main(){ if(uHole.z>0.&&abs(vP.x-uHole.x)<uHole.z&&abs(vP.z-uHole.y)<uHole.w) discard; vec4 t=texture2D(map,vU); if(t.a<.02) discard; float rv=reveal(vP.xz); vec4 g=texture2D(uGrain,vP.xz*.47+.3);' +
    (glow ? ' float p=.62+.38*sin(uT*1.3+vP.x*.8+g.r*5.); vec3 c=mix(vec3(.30,.05,.02),t.rgb/max(t.a,.01),p)*t.a; gl_FragColor=vec4(c*rv,t.a*rv); }' :
      ' vec3 L=lights(vP,vec3(0.,1.,0.),.05)*1.5; vec3 c=t.rgb*L*(.6+.7*g.r); float a=t.a*(.72+.28*g.g)*rv; gl_FragColor=vec4(c*(a/max(t.a,.01)),a); }') }));
}
var DECAL_MAT = {}; Object.keys(DECAL_TEX).forEach(function (k) { DECAL_MAT[k] = decalMaterial(DECAL_TEX[k], false); });


/* ---------- Alevler: tek çizimde tüm mum, meşale ve mangallar ---------- */
var FLAME_MAX = 220;
var flames = (function () {
  var g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 0, 0, .5, 1, 0, -.5, 1, 0], 3));
  var a = new THREE.InstancedBufferAttribute(new Float32Array(FLAME_MAX * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(FLAME_MAX * 2), 2);
  a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('iA', a); g.setAttribute('iB', b); g.instanceCount = 0;
  var m = overlayBlend(new THREE.ShaderMaterial({ uniforms: { uT: U.uT, uRev: U.uRev, uWorld: U.uWorld, uGrain: U.uGrain }, vertexShader:
    'attribute vec4 iA; attribute vec2 iB; varying vec2 v; varying vec2 vI; varying float rv; uniform sampler2D uRev; uniform float uWorld,uT; void main(){ v=vec2(position.x*2.,position.y); vI=iB; rv=iB.y>1.5?1.:texture2D(uRev,(iA.xz/2.+.5)/uWorld).r; vec3 R=vec3(.7071,0.,-.7071); vec3 c=iA.xyz; float s=iA.w; vec3 p=c+R*position.x*s*.85+vec3(0.,1.,0.)*(position.y*1.45-.18)*s; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: 'varying vec2 v; varying vec2 vI; varying float rv; uniform float uT; uniform sampler2D uGrain; void main(){ float id=vI.x*17.3; float n=texture2D(uGrain,vec2(v.x*.13+id,v.y*.22-uT*.62-id)).r-.5; float n2=texture2D(uGrain,vec2(v.x*.3-id,v.y*.4-uT*1.1)).g-.5; float x=v.x+n*1.1*v.y+n2*.5*v.y; float w=.62*pow(max(1.-v.y,0.),.62)*smoothstep(-.02,.22,v.y); float d=abs(x)/max(w,.001); if(w<.02||d>1.) discard; vec3 a,b,c; if(vI.y<.5||vI.y>1.5&&vI.y<2.5){ a=vec3(.42,.09,.01);b=vec3(.98,.48,.12);c=vec3(1.,.88,.62);} else if(vI.y<1.5){ a=vec3(.07,.09,.07);b=vec3(.42,.47,.38);c=vec3(.86,.90,.78);} else { a=vec3(.35,.02,.01);b=vec3(.85,.12,.05);c=vec3(1.,.6,.35);} float h=v.y*.9; vec3 col=mix(mix(c,b,smoothstep(.10,.62,d+h*.35)),a,smoothstep(.55,1.,d+h*.25)); float al=1.-smoothstep(.62,1.,d); gl_FragColor=vec4(col*al*rv,al*rv*.6); }' }));
  var mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6;
  return { mesh: mesh, list: [], live: [], a: a, b: b, g: g, flush: function () {
    var n = 0, self = this; function put(f) { if (n >= FLAME_MAX) return; self.a.setXYZW(n, f.x, f.y, f.z, f.s); self.b.setXY(n, f.id || (f.id = artRnd()), f.c || 0); n++; }
    for (var i = 0; i < this.live.length; i++) if (this.live[i].on !== false) put(this.live[i]);
    var out = (ART.awake || 0) * 1.25; for (i = 0; i < this.list.length; i++) { var fq = this.list[i]; if (!fq.id) fq.id = artRnd(); if (fq.id > out - 0.0001 || out <= 0) put(fq); }
    this.g.instanceCount = n; this.a.needsUpdate = true; this.b.needsUpdate = true;
  } };
})();

var K2 = { k: 2 }, MET = { k: 1 };
/* ---------- Ortak taş işçiliği ---------- */
function slabFace(w, d, bev, rnd, j) { // yalnız üst yüz + pah (yan yüzler görünmez)
  var x = w / 2, z = d / 2, b = bev, J = function () { return (rnd() - 0.5) * 2 * j; };
  var v = [[-x, -b, -z], [x, -b, -z], [x, -b, z], [-x, -b, z], [-x + b, J(), -z + b], [x - b, J(), -z + b], [x - b, J(), z - b], [-x + b, J(), z - b]];
  var I = [4, 7, 6, 4, 6, 5, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0], P = [];
  for (var i = 0; i < I.length; i++) P.push(v[I[i]][0], v[I[i]][1], v[I[i]][2]);
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return g;
}
var FACE_OUT = Math.PI / 2; // slabFace'i duvara dikmek için
function masonry(S, y0, y1, rnd, o) {
  o = o || {}; var row = 0, y = y0, x0 = o.x0 === undefined ? -1 : o.x0, x1 = o.x1 === undefined ? 1 : o.x1, rh = o.rh || 0.46, col = o.col || PAL.stone;
  while (y < y1 - 0.05) {
    var h = Math.min(rh * (0.88 + rnd() * 0.24), y1 - y); if (y1 - y - h < 0.16) h = y1 - y;
    var x = x0, first = true;
    while (x < x1 - 0.02) {
      var w = (o.bw || 0.72) * (0.75 + rnd() * 0.55); if (first && row % 2) w *= 0.5; first = false; if (x1 - x - w < 0.26) w = x1 - x;
      var shade = 0.80 + rnd() * 0.34, c = new THREE.Color(rnd() < 0.10 ? PAL.stoneDk : col).multiplyScalar(shade).getHex();
      if (!(o.crumble && rnd() < o.crumble)) S.add(slabFace(w - 0.035, h - 0.035, 0.045, rnd, 0.016), c, mat4(x + w / 2, y + h / 2, (o.z || 0) + 0.05 + rnd() * 0.055, FACE_OUT, 0, 0), { k: o.k, vary: 0.03 });
      x += w;
    }
    y += h; row++;
  }
  S.quad([x0, y0, (o.z || 0)], [x1, y0, (o.z || 0)], [x1, y1, (o.z || 0)], [x0, y1, (o.z || 0)], [0, 0, 1], 0x3a323c, o.k || 0);
}
function skull(S, x, y, z, s, ry, tint) {
  var c = tint || PAL.bone, m = new THREE.Matrix4(), old = S.base, M = mat4(x, y, z, 0, ry || 0, 0, s); S.base = old ? m.multiplyMatrices(old, M) : M;
  S.add(lump(0.46, 0.80, 0.92, 1.05, 0.02, null, 9), c, mat4(0, 0.58, -0.06), sm({ g: PAL.boneDk })); S.add(chip(0.44, 0.42, 0.34, 0.12, S.rnd, 0), c, mat4(0, 0.0, 0.20), { k: 2, g: PAL.boneDk });
  [-1, 1].forEach(function (q) { S.add(new THREE.SphereGeometry(0.115, 6, 5), 0x0a0807, mat4(q * 0.17, 0.46, 0.335, 0, 0, 0, 1, 1.05, 0.5), K2); }); S.add(new THREE.ConeGeometry(0.06, 0.13, 3), 0x0a0807, mat4(0, 0.30, 0.385, 0, 0, 0, 1, 1, 0.5), K2);
  S.base = old;
}
function candle(S, x, z, h, fl, y0, wx, wz) {
  S.add(cyl(0.045, 0.06, h, 6), PAL.bone, mat4(x, (y0 || 0) + h / 2, z), { k: 2, g: PAL.boneDk, e: 0.12 });
  fl.push({ x: wx, y: (y0 || 0) + h + 0.02, z: wz, s: 0.2 + S.rnd() * 0.05, c: 0 });
}

/* ---------- Yumuşak biçimler: et, kefen, halat ---------- */
// Noktalar boyunca incelip kalınlaşan boru; R sayı ya da [yatay, dikey] yarıçap
function tube(P, R, n, o) {
  o = o || {}; n = Math.max(3, Math.round((n || 8) * 0.8)); var K = o.k ? Math.max(2, o.k - 1) : 2, i, j, pts = [], rad = [], rn = o.rnd || mulberry(P.length * 31 + n), c = new THREE.CatmullRomCurve3(P.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); }), false, 'centripetal');
  var M = (P.length - 1) * K; for (i = 0; i <= M; i++) { var u = i / K, a = Math.min(P.length - 2, Math.floor(u)), f = u - a; pts.push(c.getPoint(i / M)); var A = R[a], B = R[a + 1]; if (!A.length) A = [A, A]; if (!B.length) B = [B, B]; f = f * f * (3 - 2 * f); rad.push([A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f]); }
  var V = [], I = [], X = new THREE.Vector3(1, 0, 0), T = new THREE.Vector3(), U1 = new THREE.Vector3(), W1 = new THREE.Vector3();
  if (Math.abs(new THREE.Vector3().subVectors(pts[M], pts[0]).normalize().x) > 0.8) X.set(0, 0, 1);
  for (i = 0; i <= M; i++) { T.subVectors(pts[Math.min(M, i + 1)], pts[Math.max(0, i - 1)]).normalize(); W1.crossVectors(X, T).normalize(); U1.crossVectors(T, W1).normalize(); for (j = 0; j < n; j++) { var an = j / n * 6.2832, q = 1 + (o.j ? (rn() - 0.5) * 2 * o.j : 0), s = Math.cos(an) * rad[i][0] * q, t = Math.sin(an) * rad[i][1] * q; V.push(pts[i].x + U1.x * s + W1.x * t, pts[i].y + U1.y * s + W1.y * t, pts[i].z + U1.z * s + W1.z * t); } }
  for (i = 0; i < M; i++) for (j = 0; j < n; j++) { var a0 = i * n + j, b0 = i * n + (j + 1) % n, c0 = a0 + n, d0 = b0 + n; I.push(a0, b0, c0, b0, d0, c0); }
  var e0 = V.length / 3; V.push(pts[0].x, pts[0].y, pts[0].z, pts[M].x, pts[M].y, pts[M].z); for (j = 0; j < n; j++) { I.push(e0, (j + 1) % n, j, e0 + 1, M * n + j, M * n + (j + 1) % n); }
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// Yamuk küre: baş, karın, omuz
function lump(r, sx, sy, sz, j, rnd, seg) { var g = new THREE.SphereGeometry(r, Math.max(6, (seg || 10) - 2), Math.max(4, (seg || 10) - 5)), p = g.attributes.position; for (var i = 0; i < p.count; i++) { var x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (hash2(Math.round(x * 90) + 7, Math.round(y * 70) + Math.round(z * 110)) - 0.5) * 2 * (j || 0); p.setXYZ(i, x * sx * k, y * sy * k, z * sz * k); } g.computeVertexNormals(); return g; }
// Sarkan bez: üst yarıçap, alt yarıçap, boy; arc kadar sarar, eteği yırtıktır. İki yüzlü.
function drape(o) {
  var c = o.seg || 12, r = o.rows ? o.rows - 2 : 5, V = [], I = [], i, j, arc = o.arc || 3.1416, full = arc > 3.1, rn = mulberry(o.seed || 5), hem = [];
  for (i = 0; i <= c; i++) hem.push(Math.max(0.2, 1 - (o.torn || 0.2) * rn() * (rn() < 0.3 ? 1.9 : 1))); if (full) hem[c] = hem[0];
  for (var side = 0; side < 2; side++) for (j = 0; j <= r; j++) for (i = 0; i <= c; i++) { var t = j / r * hem[i], s = i / c * 2 - 1, a = s * arc, w = o.r0 + (o.r1 - o.r0) * Math.pow(t, o.p || 0.8), fo = 1 + Math.sin(a * (o.nf || 5) + (o.seed || 0)) * (o.fold === undefined ? 0.10 : o.fold) * t - side * 0.03; V.push(Math.sin(a) * w * fo, -o.h * t, -Math.cos(a) * w * fo * (o.flat || 0.8) + (o.lean || 0) * t); }
  var n = (r + 1) * (c + 1); for (j = 0; j < r; j++) for (i = 0; i < c; i++) { var A = j * (c + 1) + i, B = A + 1, C = A + c + 1, D = C + 1; I.push(A, C, B, B, C, D, A + n, B + n, C + n, B + n, D + n, C + n); }
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
var SM = { k: 2, smooth: true, vary: 0 };
function sm(e) { return Object.assign({}, SM, e); }
// Kefene sarılmış beden: x boyunca yatar, uzunluk L
function wrapped(S, m, L, s, seed) {
  var old = S.base; S.base = old ? new THREE.Matrix4().multiplyMatrices(old, m) : m; var r = mulberry(seed || 3), i, h = L / 2;
  S.add(tube([[-h, 0.10 * s, 0], [-h + 0.14 * s, 0.13 * s, 0.01], [-h + 0.30 * s, 0.10 * s, 0], [-h + 0.52 * s, 0.17 * s, 0], [0, 0.13 * s, 0.02], [h * 0.45, 0.11 * s, 0], [h - 0.12 * s, 0.09 * s, 0], [h, 0.15 * s, 0]], [0.05 * s, [0.13 * s, 0.13 * s], [0.085 * s, 0.09 * s], [0.20 * s, 0.17 * s], [0.18 * s, 0.13 * s], [0.13 * s, 0.10 * s], [0.08 * s, 0.08 * s], 0.05 * s], 9, { j: 0.07, rnd: r }), PAL.linen, null, sm({ g: PAL.linenDk }));
  [-h + 0.3 * s, -h * 0.35, h * 0.25, h * 0.72].forEach(function (x, q) { S.add(new THREE.TorusGeometry([0.095, 0.185, 0.155, 0.105][q] * s, 0.016 * s, 4, 9), PAL.woodDk, mat4(x, [0.10, 0.14, 0.12, 0.10][q] * s, 0, 0, Math.PI / 2 + (r() - 0.5) * 0.3, 0, 1, 0.86, 1), K2); });
  S.base = old;
}
function hand(S, x, y, z, s, c, curl) { S.add(lump(0.055 * s, 0.9, 1.25, 0.6, 0.05), c, mat4(x, y, z), SM); for (var i = 0; i < 4; i++) { var fx = x + (i - 1.5) * 0.028 * s, l = (0.15 - Math.abs(i - 1.3) * 0.018) * s; S.add(tube([[fx, y - 0.04 * s, z], [fx * 1.0 + (i - 1.5) * 0.012 * s, y - 0.04 * s - l * 0.55, z + 0.03 * s + curl * 0.03 * s], [fx + (i - 1.5) * 0.016 * s, y - 0.04 * s - l, z + curl * 0.07 * s]], [0.014 * s, 0.013 * s, 0.006 * s], 4, { k: 2 }), c, null, SM); } S.add(tube([[x + 0.045 * s, y + 0.01, z], [x + 0.085 * s, y - 0.05 * s, z + 0.03 * s], [x + 0.07 * s, y - 0.10 * s, z + 0.06 * s]], [0.016 * s, 0.014 * s, 0.006 * s], 4, { k: 2 }), c, null, SM); }

/* ---------- Duvar gözleri: bir karo genişliğinde yüzler ---------- */
// Yerel düzlem: x boyunca duvar, y yukarı, z odaya doğru. Süs yok: yığma taş, gömü nişleri, demir.
function slotWall(S, top, slots, rnd) { // slots: [x0, y0, w, h, kemer]
  var o = new THREE.Shape(); o.moveTo(-1, 0); o.lineTo(1, 0); o.lineTo(1, top); o.lineTo(-1, top); o.closePath();
  slots.forEach(function (q) { var p = new THREE.Path(), x0 = q[0] - q[2] / 2, x1 = q[0] + q[2] / 2, y0 = q[1], y1 = q[1] + q[3], i; p.moveTo(x0, y0); p.lineTo(x1, y0); p.lineTo(x1, y1 - q[4]); for (i = 1; i <= 6; i++) { var a = i / 7 * Math.PI; p.lineTo(q[0] + Math.cos(a) * q[2] / 2, y1 - q[4] + Math.sin(a) * q[4]); } p.lineTo(x0, y1 - q[4]); p.closePath(); o.holes.push(p); });
  S.add(new THREE.ExtrudeGeometry(o, { depth: 0.62, bevelEnabled: false }), PAL.stone, mat4(0, 0, -0.52), { vary: 0.03 });
  slots.forEach(function (q) { S.quad([q[0] - q[2] / 2 - 0.02, q[1] - 0.02, -0.5], [q[0] + q[2] / 2 + 0.02, q[1] - 0.02, -0.5], [q[0] + q[2] / 2 + 0.02, q[1] + q[3] + 0.02, -0.5], [q[0] - q[2] / 2 - 0.02, q[1] + q[3] + 0.02, -0.5], [0, 0, 1], 0x1c1917, 0); });
}
function strip(S, x, y, z, w, l, seed, col) { // çengelden sarkan bez şeridi
  var r = mulberry(seed), V = [], I = [], n = 6, i, side; for (side = 0; side < 2; side++) for (i = 0; i <= n; i++) { var t = i / n, ww = w * (1 - t * 0.35) * (i === n ? 0.35 : 1), ox = Math.sin(t * 3 + seed) * 0.05 * t; V.push(x - ww + ox, y - l * t, z + Math.sin(t * 5 + seed) * 0.05 * t, x + ww * (0.8 + r() * 0.3) + ox, y - l * t * (0.96 + r() * 0.04), z + 0.03 + Math.cos(t * 4 + seed) * 0.05 * t); }
  var N = (n + 1) * 2; for (i = 0; i < n; i++) { var a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a + N, a + 1 + N, a + 2 + N, a + 1 + N, a + 3 + N, a + 2 + N); }
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); S.add(g, col || PAL.linen, null, sm({ g: PAL.linenDk }));
}
function chainDown(S, x, y, z, n, s) { for (var i = 0; i < n; i++) S.add(new THREE.TorusGeometry(0.055 * s, 0.017 * s, 4, 6), PAL.iron, mat4(x, y - i * 0.10 * s, z, 0, i % 2 ? 1.57 : 0, 0, 1, 1.25, 1), { k: 1 }); }
function wallBay(S, kind, H, rnd, W, ctx) {
  var i, x, top = H - 0.16;
  S.add(chip(2.02, 0.26, 0.24, 0.06, rnd, 0.02), PAL.stoneDk, mat4(0, 0, 0.06), {});
  S.add(chip(2.02, 0.22, 0.34, 0.07, rnd, 0.03), PAL.stoneDk, mat4(0, H - 0.2, 0.05), {});
  if (kind === 'niche') { // gömü nişleri: bazıları boş
    slotWall(S, top, [[0, 0.42, 1.62, 0.70, 0.16], [0, 1.52, 1.62, 0.70, 0.16]], rnd);
    [0.42, 1.52].forEach(function (y, q) {
      S.add(chip(1.72, 0.09, 0.2, 0.03, rnd, 0.02), PAL.stoneLt, mat4(0, y - 0.09, 0.12), { g: PAL.stoneDk });
      if (rnd() < 0.56) wrapped(S, mat4((rnd() - 0.5) * 0.1, y, -0.16, 0, (rnd() < 0.5 ? 0 : Math.PI) + (rnd() - 0.5) * 0.12, 0), 1.42, 1, Math.floor(rnd() * 999));
      else { strip(S, -0.5 + rnd(), y + 0.03, 0.17, 0.12, 0.34 + rnd() * 0.3, 1 + rnd() * 9); S.add(new THREE.PlaneGeometry(1.1, 0.3, 4, 1), 0x2a2019, mat4(0, y + 0.012, -0.12, -Math.PI / 2), { k: 2 }); }
    });
  } else if (kind === 'skulls') {
    slotWall(S, top, [[0, 0.36, 1.5, 1.86, 0.4]], rnd);
    for (var sh = 0; sh < 7; sh++) { x = -0.66; while (x < 0.66) { if (sh % 3 === 1) { skull(S, x + 0.1, 0.38 + sh * 0.235, -0.22 + rnd() * 0.08, 0.24, (rnd() - 0.5) * 0.9, rnd() < 0.5 ? 0x8a7d66 : 0x736852); x += 0.235; } else { S.add(new THREE.SphereGeometry(0.062, 6, 4), rnd() < 0.5 ? PAL.boneDk : 0x7c705a, mat4(x + 0.05, 0.47 + sh * 0.235 + (rnd() - 0.5) * 0.05, -0.06 + rnd() * 0.07), K2); S.add(new THREE.SphereGeometry(0.055, 6, 4), PAL.boneDk, mat4(x + 0.05, 0.37 + sh * 0.235 + rnd() * 0.03, -0.08 + rnd() * 0.06), K2); x += 0.115; } } }
  } else if (kind === 'gate') {
    slotWall(S, top, [[0, 0.02, 1.24, 2.2, 0.5]], rnd);
    for (i = -3; i <= 3; i++) if (!(ctx.torn && i === 1)) S.add(tube([[i * 0.18, 0, 0], [i * 0.18 + (rnd() - 0.5) * 0.05, 1.1, 0.01], [i * 0.18, 2.24, 0]], [0.026, 0.022, 0.026], 5, { k: 2 }), PAL.iron, mat4(0, 0, -0.02), { k: 1, smooth: true, vary: 0 });
    [0.55, 1.55].forEach(function (y) { S.add(chip(1.26, 0.06, 0.05, 0.01, rnd, 0), PAL.ironDk, mat4(0, y, 0.0), { k: 1 }); });
    if (rnd() < 0.55) [-0.09, 0.27].forEach(function (hx, q) { if (q && rnd() < 0.4) return; var hy = 0.95 + rnd() * 0.35; S.add(tube([[hx + 0.05, hy - 0.1, -0.42], [hx + 0.02, hy, -0.1], [hx, hy + 0.05, 0.05]], [0.05, 0.036, 0.03], 6), PAL.skin, null, sm({ g: PAL.skinDk })); hand(S, hx, hy + 0.05, 0.09, 1.0, PAL.skin, -0.6); }); // demiri tutan eller
  } else masonry(S, 0.2, top, rnd, { crumble: 0.05, rh: 0.42, bw: 0.62 });
  if (kind === 'sconce') { // çoğu sönük: is lekesi kalmış
    S.add(tube([[0, 1.45, 0.12], [0, 1.5, 0.34], [0, 1.7, 0.42]], [0.03, 0.025, 0.03], 5), PAL.ironDk, null, { k: 1, smooth: true, vary: 0 }); S.add(new THREE.TorusGeometry(0.12, 0.022, 5, 10), PAL.iron, mat4(0, 1.72, 0.42, Math.PI / 2), { k: 1 });
    S.add(cyl(0.05, 0.06, 0.2, 7), 0x3a2f26, mat4(0, 1.74, 0.42), K2);
    if (ctx.lit) { var p = W(0, 0, 0.42); ctx.fl.push({ x: p.x, y: 1.84, z: p.z, s: 0.26, c: 0 }); ctx.lights.push(ctx.light(W(0, 0, 0.7), 4.2, 0.5, 0)); }
  }
  if (kind === 'cloth') { S.add(tube([[-0.8, 2.35, 0.2], [0, 2.28, 0.24], [0.8, 2.37, 0.2]], [0.018, 0.018, 0.018], 4), PAL.woodDk, null, K2); for (i = 0; i < 4; i++) strip(S, -0.62 + i * 0.4 + rnd() * 0.12, 2.32, 0.22, 0.10 + rnd() * 0.08, 0.7 + rnd() * 1.15, 1 + rnd() * 20, rnd() < 0.3 ? 0x6b5a4a : PAL.linen); }
  if (kind === 'chain') { // ayaklarından asılı kefen
    chainDown(S, 0.1, H - 0.5, 0.34, 7, 1.2); S.add(tube([[0.1, H - 0.4, 0.05], [0.1, H - 0.38, 0.34]], [0.03, 0.03], 5), PAL.iron, null, { k: 1 });
    if (rnd() < 0.7) wrapped(S, mat4(0.1, 1.28, 0.42, 0, 0.4, Math.PI / 2 + 0.05), 1.5, 1.05, Math.floor(rnd() * 999)); else { chainDown(S, 0.1, H - 1.3, 0.34, 6, 1.2); S.add(new THREE.TorusGeometry(0.10, 0.022, 5, 8, 4.2), PAL.iron, mat4(0.1, H - 2.12, 0.34, 0, 0, 2.6), { k: 1 }); }
  }
}
function pilaster(S, H, rnd) {
  var y = 0; while (y < H - 0.3) { var h = 0.46 + rnd() * 0.26; if (H - 0.2 - y - h < 0.25) h = H - 0.2 - y; S.add(chip(0.54 - rnd() * 0.05, h - 0.02, 0.44 - rnd() * 0.05, 0.05, rnd, 0.025), new THREE.Color(PAL.stone).multiplyScalar(0.7 + rnd() * 0.35).getHex(), mat4((rnd() - 0.5) * 0.03, y, 0.13), {}); y += h; }
}
function ashMound(S, x, z, w, d, h, ry, rnd, col) {
  var g = new THREE.SphereGeometry(1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), P = g.attributes.position; for (var i = 0; i < P.count; i++) { var k = 0.86 + hash2(Math.round(P.getX(i) * 50) + i, Math.round(P.getZ(i) * 50)) * 0.24; P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * k); }
  S.add(g, col || PAL.ash, mat4(x, -0.03, z, 0, ry, 0, w / 2, h, d / 2), { g: PAL.ashDk, vary: 0.03 });
}
function rubble(S, x, z, n, rnd, r) { for (var i = 0; i < n; i++) { var a = rnd() * 6.28, q = rnd() * (r || 0.5), s = 0.1 + rnd() * 0.2; S.add(chip(s * 1.4, s, s * 1.1, s * 0.22, rnd, s * 0.12), rnd() < 0.3 ? PAL.stoneDk : PAL.stone, mat4(x + Math.cos(a) * q, -0.02, z + Math.sin(a) * q, rnd() * 0.4, rnd() * 3, rnd() * 0.4), {}); } }
function bones(S, x, z, rnd) {
  skull(S, x, 0, z, 0.3, rnd() * 6.28);
  for (var i = 0; i < 4; i++) { var a = rnd() * 3.14, q = 0.25 + rnd() * 0.3, b = rnd() * 6.28; S.add(cyl(0.03, 0.03, 0.42, 5), PAL.bone, mat4(x + Math.cos(b) * q, 0.05, z + Math.sin(b) * q, Math.PI / 2, a, 0), { k: 2 }); }
}

/* ---------- Kat görselini kur ---------- */
var ROOM_TINT = { home: 0x6b645c, tomb: 0x62615e, wash: 0x565a58, ossuary: 0x6d6658, ash: 0x4a443f, throne: 0x5e5751 };
function buildFloorArt(d) {
  var size = d.size, g = d.grid, rnd = mulberry(Math.floor(hash2(d.rooms[0].x * 31 + d.rooms.length, d.rooms[0].z * 17 + state.floor) * 1e9)), x, z, i, k;
  var F = function (a, b) { return a >= 0 && b >= 0 && a < size && b < size && g[b * size + a] === TILE.FLOOR; };
  var W = function (a, b) { return a >= 0 && b >= 0 && a < size && b < size && g[b * size + a] === TILE.WALL; };
  var fl = flames.list = [], lights = [];
  U.uHole.value.set(0, 0, 0, 0);
  var LC = [[1.0, 0.50, 0.19], [0.13, 0.78, 0.72], [1.0, 0.2, 0.1], [0.40, 0.43, 0.80]];
  function light(p, r, it, c) { return { x: p.x, z: p.z, r: r, i: it, c: LC[c || 0] }; }

  // Oda karakterleri
  var themes = ['tomb', 'wash', 'ossuary', 'ash'], roomOf = new Int16Array(size * size).fill(-1), last = d.rooms.length - 1, off = Math.floor(rnd() * 4);
  d.rooms.forEach(function (r, ri) { r.theme = ri === 0 ? 'home' : ri === last ? 'throne' : themes[(ri + off) % 4]; for (z = r.z - 1; z <= r.z + r.h; z++) for (x = r.x - 1; x <= r.x + r.w; x++) roomOf[z * size + x] = ri; });

  // Yükseklik: arkasında zemin olan duvar alçak kalır, oda hep görünür
  var HT = new Array(size * size);
  for (z = 0; z < size; z++) for (x = 0; x < size; x++) {
    k = z * size + x; if (F(x, z)) HT[k] = 0; else if (!W(x, z)) HT[k] = -5;
    else if (F(x - 1, z) || F(x, z - 1) || F(x - 1, z - 1) || F(x - 2, z) || F(x, z - 2) || F(x - 2, z - 1) || F(x - 1, z - 2) || F(x - 2, z - 2)) HT[k] = WALL_LOW;
    else if (F(x + 1, z) || F(x, z + 1) || F(x + 1, z + 1)) HT[k] = WALL_TALL;
    else HT[k] = 1.45;
  }
  var CH = 8, chunks = {}; state.chunks = [];
  function chunk(cx, cz) { var key = Math.floor(cx / CH) + '_' + Math.floor(cz / CH); return chunks[key] || (chunks[key] = new Sculpt(rnd)); }

  /* Zemin döşemesi */
  var PAT = [[[0, 0, 4, 4]], [[0, 0, 2, 4], [2, 0, 2, 4]], [[0, 0, 2, 2], [2, 0, 2, 2], [0, 2, 2, 2], [2, 2, 2, 2]], [[0, 0, 3, 2], [3, 0, 1, 2], [0, 2, 1, 2], [1, 2, 3, 2]], [[0, 0, 4, 2], [0, 2, 2, 2], [2, 2, 2, 2]], [[0, 0, 1, 1], [1, 0, 3, 1], [0, 1, 2, 3], [2, 1, 2, 2], [2, 3, 2, 1]]];
  for (z = 0; z < size; z++) for (x = 0; x < size; x++) {
    if (!F(x, z)) continue; var S = chunk(x, z), px = x * 2, pz = z * 2, ri = roomOf[z * size + x], pat = PAT[1 + Math.floor(rnd() * 5)], rot = rnd() < 0.5;
    var rm = ri < 0 ? null : d.rooms[ri], thF = rm ? rm.theme : 'hall';
    S.quad([px - 1, -0.12, pz + 1], [px + 1, -0.12, pz + 1], [px + 1, -0.12, pz - 1], [px - 1, -0.12, pz - 1], [0, 1, 0], 0x1d1a18, 0, 0);
    if (thF === 'hall') { // sepet örgüsü tuğla
      for (i = 0; i < 4; i++) for (var bk = 0; bk < 2; bk++) { if (rnd() < 0.04) continue; var hz2 = (i + (i >> 1)) % 2, bx0 = px - 0.5 + (i % 2) + (hz2 ? 0 : (bk - 0.5) * 0.5), bz0 = pz - 0.5 + (i >> 1) + (hz2 ? (bk - 0.5) * 0.5 : 0);
        S.add(slabFace(hz2 ? 0.95 : 0.455, hz2 ? 0.455 : 0.95, 0.04, rnd, 0.012), new THREE.Color(0x665e57).multiplyScalar(0.62 + rnd() * 0.5).getHex(), mat4(bx0, -0.015 - rnd() * 0.03, bz0, (rnd() - 0.5) * 0.02, 0, (rnd() - 0.5) * 0.02), { vary: 0.012 }); }
      continue;
    }
    if (thF === 'tomb') pat = PAT[rnd() < 0.55 ? 0 : 1];
    for (i = 0; i < pat.length; i++) {
      var q = pat[i], a = rot ? q[1] : q[0], b = rot ? q[0] : q[1], w = (rot ? q[3] : q[2]) * 0.5, h = (rot ? q[2] : q[3]) * 0.5; if (rnd() < 0.035) continue;
      var tone = 0.62 + rnd() * 0.46, base = ri < 0 ? 0x665e57 : (rnd() < 0.10 ? PAL.stoneLt : ROOM_TINT[d.rooms[ri].theme]);
      S.add(slabFace(w - 0.05, h - 0.05, 0.05, rnd, 0.012), new THREE.Color(base).multiplyScalar(tone).getHex(), mat4(px - 1 + a * 0.5 + w / 2, -0.012 - rnd() * 0.05, pz - 1 + b * 0.5 + h / 2, (rnd() - 0.5) * 0.045, 0, (rnd() - 0.5) * 0.045), { vary: 0.012 });
    }
  }

  /* Duvarlar */
  var runIdx = {};
  for (z = 0; z < size; z++) for (x = 0; x < size; x++) {
    if (!W(x, z)) continue; k = z * size + x; var H = HT[k], C = chunk(x, z), wx = x * 2, wz = z * 2;
    if (H === WALL_LOW) {
      C.quad([wx - 1, 0.02, wz + 1], [wx + 1, 0.02, wz + 1], [wx + 1, 0.02, wz - 1], [wx - 1, 0.02, wz - 1], [0, 1, 0], PAL.stoneDk, 0);
      // kırık korkuluk taşları
      for (var a1 = 0; a1 < 2; a1++) for (var b1 = 0; b1 < 2; b1++) { var hh = WALL_LOW * (0.62 + rnd() * 0.62), out = (rnd() < 0.06); if (!out) C.add(chip(0.97, hh + 0.1, 0.97, 0.13, rnd, 0.045), new THREE.Color(PAL.stone).multiplyScalar(0.62 + rnd() * 0.3).getHex(), mat4(wx - 0.5 + a1, -0.1, wz - 0.5 + b1, 0, (rnd() - 0.5) * 0.08, 0), { g: PAL.stoneDk }); else rubble(C, wx - 0.5 + a1, wz - 0.5 + b1, 3, rnd, 0.3); }
      if (rnd() < 0.16) ashMound(C, wx, wz, 1.5, 1.4, WALL_LOW + 0.22, rnd() * 3, rnd);
      if (rnd() < 0.012) { var cc = rnd() * 0.6 - 0.3; candle(C, wx + cc, wz, 0.2, fl, WALL_LOW, wx + cc, wz); candle(C, wx + cc + 0.18, wz + 0.1, 0.12, fl, WALL_LOW, wx + cc + 0.18, wz + 0.1); }
    } else {
      C.quad([wx - 1, H, wz + 1], [wx + 1, H, wz + 1], [wx + 1, H, wz - 1], [wx - 1, H, wz - 1], [0, 1, 0], PAL.ink, KIND.ink);
      if (H < 2) { C.add(chip(1.0, 0.5, 1.0, 0.12, rnd, 0.05), PAL.stoneDk, mat4(wx - 0.45, H - 0.02, wz - 0.4), {}); rubble(C, wx + 0.4, wz + 0.4, 3, rnd, 0.3); }
    }
    [[1, 0, Math.PI / 2], [0, 1, 0]].forEach(function (f) {
      var nk = (z + f[1]) * size + x + f[0], Hn = HT[nk]; if (H <= Hn + 0.05) return;
      var ry = f[2], bx = wx + f[0], bz = wz + f[1], M = mat4(bx, 0, bz, 0, ry, 0); C.base = M;
      var toW = function (u, y, n) { return { x: bx + Math.cos(ry) * u + Math.sin(ry) * n, z: bz - Math.sin(ry) * u + Math.cos(ry) * n }; };
      var isF = Hn === 0;
      if (H === WALL_LOW) { if (!isF && Hn < 0) masonry(C, -4.6, 0.0, rnd, { rh: 0.78, bw: 0.95, k: KIND.abyss, z: -0.06, col: PAL.stoneDk }); C.base = null; return; }
      if (!isF) { masonry(C, Math.max(Hn, -4.6), H, rnd, { k: Hn < 0 ? KIND.abyss : 0, rh: 0.5, crumble: 0.03, col: PAL.stoneDk }); C.base = null; return; }
      // odaya bakan süslü yüz
      var along = f[0] ? z : x, line = f[0] ? 'x' + x : 'z' + z, rr = roomOf[k] >= 0 ? d.rooms[roomOf[k]] : null, th = rr ? rr.theme : 'hall', kind = 'plain', m = along % 4;
      if (H === WALL_TALL) {
        var kr = rnd(); if (m === 3) kind = th === 'ossuary' ? 'skulls' : th === 'hall' ? (kr < 0.55 ? 'gate' : 'niche') : th === 'throne' ? (along % 8 === 3 ? 'gate' : 'niche') : 'niche'; else if (m === 1) kind = th === 'hall' ? (kr < 0.2 ? 'sconce' : 'plain') : kr < 0.45 ? 'niche' : kr < 0.7 ? 'sconce' : 'plain'; else kind = th === 'wash' ? (kr < 0.34 ? 'chain' : kr < 0.72 ? 'cloth' : 'plain') : kr < 0.16 ? 'chain' : kr < 0.36 ? 'cloth' : 'plain';
        wallBay(C, kind, H, rnd, toW, { fl: fl, lights: lights, light: light, lit: rnd() < 0.12, torn: th === 'throne', th: th });
        if (m % 2 === 0) { C.base = mat4(bx - Math.cos(ry) * 1, 0, bz + Math.sin(ry) * 1, 0, ry, 0); pilaster(C, H, rnd); }
      } else masonry(C, 0, H, rnd, {});
      C.base = null;
      // duvar dibinde kül ve döküntü
      if (rnd() < 0.62) { var u = (rnd() - 0.5) * 1.2, p = toW(u, 0, 0.12 + rnd() * 0.1); ashMound(C, p.x, p.z, 1.2 + rnd() * 1.4, 0.75 + rnd() * 0.5, 0.14 + rnd() * 0.26, ry, rnd); }
      if (rnd() < 0.2) { p = toW((rnd() - 0.5) * 1.4, 0, 0.4); rubble(C, p.x, p.z, 3, rnd, 0.3); }
      if (rnd() < (th === 'ossuary' ? 0.4 : 0.12)) { p = toW((rnd() - 0.5), 0, 0.42); bones(C, p.x, p.z, rnd); }
      if (rnd() < (th === 'hall' ? 0.035 : th === 'throne' ? 0 : 0.05)) { var hx = 0, hz = 0; for (i = 0; i < 4; i++) { p = toW((rnd() - 0.5) * 0.9, 0, 0.28 + rnd() * 0.24); candle(C, p.x, p.z, 0.12 + rnd() * 0.3, fl, 0, p.x, p.z); hx += p.x; hz += p.z; } lights.push(light(toW(0, 0, 0.7), 3.4, 0.5, 0)); if (roomOf[k] > 0) state.hearths.push({ x: hx / 4, z: hz / 4, r: 1.35 }); }
      // tepe taşları
      if (H === WALL_TALL && rnd() < 0.4) { p = toW((rnd() - 0.5) * 1.2, 0, -0.25); C.add(chip(0.5 + rnd() * 0.5, 0.18 + rnd() * 0.2, 0.42, 0.07, rnd, 0.04), PAL.stoneDk, mat4(p.x, H - 0.02, p.z, 0, ry + (rnd() - 0.5) * 0.2, 0), {}); }
    });
  }

  /* Oda süsleri */
  var DQ = {};
  function decal(kind, cx, cz, w, h, ry, y, ur) {
    var ge = new THREE.PlaneGeometry(w, h); if (ur) { var uv = ge.attributes.uv; for (var q2 = 0; q2 < 4; q2++) uv.setX(q2, uv.getX(q2) * ur); }
    ge.applyMatrix4(mat4(cx, y || 0.03, cz, -Math.PI / 2, ry || 0, 0)); var dq = DQ[kind] || (DQ[kind] = { p: [], u: [] }), ix = ge.index.array, pa = ge.attributes.position, ua = ge.attributes.uv; for (var q4 = 0; q4 < ix.length; q4++) { dq.p.push(pa.getX(ix[q4]), pa.getY(ix[q4]), pa.getZ(ix[q4])); dq.u.push(ua.getX(ix[q4]), ua.getY(ix[q4])); } ge.dispose();
  }
  d.rooms.forEach(function (r, ri2) {
    var cx = (r.x + (r.w - 1) / 2) * 2, cz = (r.z + (r.h - 1) / 2) * 2, mn = Math.min(r.w, r.h) * 2, S2 = chunk(r.cx, r.cz), n, a;
    if (r.theme === 'throne') { decal('seal', cx, cz, mn * 0.84, mn * 0.84, 0, 0.03); // mühür ve çevresinde yanan mumlar: gardiyan uyanınca söner
      for (n = 0; n < 34; n++) { a = n / 34 * 6.283 + rnd() * 0.1; var cr = mn * (0.385 + rnd() * 0.035), qx = cx + Math.cos(a) * cr, qz = cz + Math.sin(a) * cr; candle(S2, qx, qz, 0.07 + rnd() * 0.26, fl, 0, qx, qz); }
      for (n = 0; n < 8; n++) { a = n / 8 * 6.283; lights.push(light({ x: cx + Math.cos(a) * mn * 0.40, z: cz + Math.sin(a) * mn * 0.40 }, 4.4, 0.34, 0)); } }
    else if (r.theme === 'home') { decal('drag', cx + 1.2, cz - 1.6, 2.6, 7.4, r.w > r.h ? -1.2 : -0.35, 0.034); }
    else if (r.theme === 'tomb') { // açılmış mezarlar: kapak yana sürülmüş, içi boş
      for (n = 0; n < 6; n++) { var gx = cx + (n % 3 - 1) * 2.5 + (rnd() - 0.5) * 0.4, gz = cz + (n < 3 ? -1.9 : 1.9) + (rnd() - 0.5) * 0.3, gr = (rnd() - 0.5) * 0.14, open = rnd() < 0.7, lx = open ? (rnd() < 0.5 ? -1 : 1) * (0.72 + rnd() * 0.3) : 0;
        if (open) decal('pit', gx, gz, 1.3, 2.4, gr, 0.03);
        if (open && rnd() < 0.3) rubble(S2, gx + lx, gz, 6, rnd, 0.8); else S2.add(chip(1.12, 0.12, 2.2, 0.05, rnd, 0.02), new THREE.Color(PAL.stoneLt).multiplyScalar(0.7 + rnd() * 0.25).getHex(), mat4(gx + lx, -0.01, gz + (open ? (rnd() - 0.5) * 0.7 : 0), 0, gr + (open ? (rnd() - 0.5) * 0.7 : 0), 0), {}); } }
    else if (r.theme === 'wash') decal('drain', cx, cz, 5.2, 5.2, rnd() * 6, 0.032); // ölü yıkama odası: gider ve oluklar
    else if (r.theme === 'ossuary') { for (n = 0; n < 9; n++) { a = rnd() * 6.283; bones(S2, cx + Math.cos(a) * r.w * (0.45 + rnd() * 0.4), cz + Math.sin(a) * r.h * (0.45 + rnd() * 0.4), rnd); } }
    else if (r.theme === 'ash') { // yakma odası: is, ılık kül, bir yere varmayan çıplak ayak izleri
      decal('scorch', cx, cz, 6.4, 6.4, rnd() * 6, 0.030); decal('steps', cx + (rnd() - 0.5) * 2, cz + (rnd() - 0.5) * 2, 1.7, 6.8, rnd() * 6, 0.034);
      for (n = 0; n < 7; n++) { a = rnd() * 6.283; var ar = rnd() * 1.7; ashMound(S2, cx + Math.cos(a) * ar, cz + Math.sin(a) * ar, 0.9 + rnd() * 1.6, 0.8 + rnd() * 1.1, 0.045 + rnd() * 0.05, rnd() * 3, rnd, 0x38332e); }
      for (n = 0; n < 12; n++) { a = rnd() * 6.283; ar = rnd() * 1.5; S2.add(new THREE.OctahedronGeometry(0.03 + rnd() * 0.03, 0), PAL.ember, mat4(cx + Math.cos(a) * ar, 0.06 + rnd() * 0.05, cz + Math.sin(a) * ar), { e: 0.8, k: 2 }); }
      lights.push(light({ x: cx, z: cz }, 3.6, 0.30, 0)); }
    if (r.theme !== 'home' && r.theme !== 'throne' && rnd() < 0.45) decal('drag', cx + (rnd() - 0.5) * 3, cz + (rnd() - 0.5) * 3, 2.2, 6, rnd() * 6, 0.036);
    for (n = 0; n < Math.round(r.w * r.h / 9); n++) { a = [(r.x + rnd() * (r.w - 1)) * 2, (r.z + rnd() * (r.h - 1)) * 2]; if (rnd() < 0.4) ashMound(S2, a[0], a[1], 0.8 + rnd(), 0.6 + rnd() * 0.6, 0.05 + rnd() * 0.05, rnd() * 3, rnd); else rubble(S2, a[0], a[1], 2, rnd, 0.3); }
  });

  for (k in chunks) { var me2 = new THREE.Mesh(chunks[k].done(), ART.groundMat); me2.userData.own = true; me2.visible = false; var ck = k.split('_'); state.chunks.push({ m: me2, x: ck[0] * CH, z: ck[1] * CH }); worldGroup.add(me2); }
  Object.keys(DQ).forEach(function (kd) { var ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(DQ[kd].p, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(DQ[kd].u, 2)); var me = new THREE.Mesh(ge, DECAL_MAT[kd]); me.renderOrder = 1; me.frustumCulled = false; me.userData.own = true; worldGroup.add(me); });
  bakeLights(lights); initReveal(); ART.awake = 0;
  worldGroup.add(flames.mesh);
  ART.floorInfo = { lights: lights.length, flames: fl.length };
}

/* ---------- Sütun, küp/fıçı, sunak, merdiven ---------- */
var GEO = {}; // kat değişse de paylaşılan, hiç yeniden üretilmeyen geometriler
function geo(key, build) { if (!GEO[key]) { var S = new Sculpt(mulberry(key.length * 97 + key.charCodeAt(0))); build(S, S.rnd); GEO[key] = S.done(); } return GEO[key]; }
function pillarGeo(broken) {
  return geo(broken ? 'pilB' : 'pilA', function (S, r) {
    var y = 0, h, n = broken ? 3 : 7; S.add(chip(1.12, 0.24, 1.12, 0.07, r, 0.03), PAL.stoneDk, mat4(0, -0.02, 0), {}); y = 0.2;
    for (var i = 0; i < n; i++) { h = 0.36 + r() * 0.12; var w = 0.80 - r() * 0.09; S.add(chip(w, h - 0.015, w, 0.07, r, 0.035), new THREE.Color(PAL.stone).multiplyScalar(0.72 + r() * 0.34).getHex(), mat4((r() - 0.5) * 0.03, y, (r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.06, 0), {}); y += h; }
    if (broken) { S.add(chip(0.5, 0.24, 0.4, 0.09, r, 0.08), PAL.stoneDk, mat4(-0.1, y, 0.05, 0.1, 0.4, 0.16), {}); rubble(S, 0.1, 0.1, 6, r, 0.8); }
    else { S.add(chip(1.0, 0.26, 1.0, 0.09, r, 0.04), PAL.stoneDk, mat4(0, y, 0), {}); [1.28, 1.42].forEach(function (q, k) { S.add(new THREE.TorusGeometry(0.56, 0.028, 5, 4), PAL.iron, mat4(0, q, 0, Math.PI / 2, 0, Math.PI / 4 + k * 0.04), { k: 1 }); }); chainDown(S, 0.42, 1.36, 0.16, 7, 1.1); }
  });
}
function buildPillar(broken) { return new THREE.Mesh(pillarGeo(broken), ART.solidMat); }
function buildBarrelMesh(x, z, kind) { // kind verilmezse yerine göre seçilir
  var h = hash2(Math.round((x || 0) * 10), Math.round((z || 0) * 10)), key = kind || (h < 0.45 ? 'jar' : h < 0.75 ? 'barrel' : 'jars');
  var mesh = new THREE.Mesh(geo(key, function (S, r) {
    function jar(px, pz, s, c) { S.base = mat4(px, 0, pz, 0, r() * 3, 0, s); S.add(lathe([[0.15, 0], [0.30, 0.22], [0.37, 0.52], [0.31, 0.80], [0.17, 0.93], [0.17, 0.99], [0.22, 1.03], [0.18, 1.03], [0.13, 0.96]], 13), c, null, { g: PAL.clayDk, k: 2, vary: 0.02 }); S.add(new THREE.CircleGeometry(0.16, 8), 0x050404, mat4(0, 0.985, 0, -Math.PI / 2), K2); S.add(new THREE.TorusGeometry(0.19, 0.018, 4, 10), PAL.linenDk, mat4(0, 0.90, 0, Math.PI / 2), K2); S.base = null; }
    if (key === 'jar') jar(0, 0, 1.02, PAL.clay);
    else if (key === 'jars') { jar(-0.2, -0.1, 0.8, PAL.clay); jar(0.28, 0.12, 0.6, 0x574638); S.add(lathe([[0.14, 0], [0.24, 0.12], [0.22, 0.2]], 8), PAL.clay, mat4(-0.05, 0.02, 0.42, 0.5), { k: 2, g: PAL.clayDk }); }
    else { S.add(lathe([[0.3, 0], [0.38, 0.22], [0.41, 0.45], [0.38, 0.68], [0.31, 0.9], [0.27, 0.9], [0.27, 0.84], [0, 0.84]], 10), PAL.wood, null, { k: 2, g: PAL.woodDk, vary: 0.16 }); [0.16, 0.74].forEach(function (y) { S.add(cyl(0.395, 0.395, 0.08, 10, true), PAL.iron, mat4(0, y, 0), { k: 1 }); }); S.add(cyl(0.425, 0.425, 0.06, 10, true), PAL.iron, mat4(0, 0.45, 0), { k: 1 }); }
  }), ART.solidMat);
  mesh.userData.kind = key; return mesh;
}
var SHRINE_COL = { blood: [0xc4281a, 2], ember: [0xe07a2a, 0], eye: [0xc3cda6, 1] };
var BOWL = [0, 2.12, 0.36]; // kâsenin yeri: içindeki, neyin sunağı olduğunu söyler
function buildShrineMesh(type) { // diz çökmüş kefenli, başı eğik, kâseyi yukarı kaldırmış
  var c = SHRINE_COL[type] || SHRINE_COL.ember, g = new THREE.Group(), body = new THREE.Group(); body.rotation.y = 0.62; g.add(body);
  body.add(new THREE.Mesh(geo('shrine', function (S, r) {
    S.add(lathe([[1.0, 0], [0.98, 0.10], [0.90, 0.14], [0, 0.14]], 9), PAL.stoneDk, null, {});
    for (var i = 0; i < 7; i++) { var a = i / 7 * 6.283 + 0.2; S.add(cyl(0.035, 0.045, 0.08 + r() * 0.16, 6), PAL.boneDk, mat4(Math.sin(a) * 0.86, 0.18, Math.cos(a) * 0.86), K2); } // sönmüş mumlar
    var RB = 0x4e463b, RD = 0x17130f; // kir tutmuş bez: fener vurunca da yüz gibi parlamaz
    S.add(tube([[0, 0.15, -0.16], [0, 0.62, -0.16], [0, 1.02, -0.06], [0, 1.24, 0.06], [0, 1.30, 0.16]], [[0.30, 0.26], [0.21, 0.18], [0.25, 0.17], [0.19, 0.13], [0.07, 0.07]], 10, { j: 0.03 }), RB, null, sm({ g: RD }));
    S.add(drape({ r0: 0.20, r1: 0.74, h: 1.10, rows: 10, seg: 20, seed: 91, torn: 0.22, fold: 0.20, nf: 8, p: 1.25 }), RB, mat4(0, 1.18, -0.08), sm({ g: RD }));
    [-1, 1].forEach(function (q) { S.add(tube([[q * 0.22, 1.14, 0.02], [q * 0.40, 1.30, 0.22], [q * 0.33, 1.62, 0.34], [q * 0.17, 1.92, 0.36]], [0.075, 0.048, 0.040, 0.028], 7), PAL.skin, null, sm({ g: PAL.skinDk })); S.base = mat4(q * 0.165, 1.93, 0.36, Math.PI, 0, q * 0.35); hand(S, 0, 0, 0, 1.05, PAL.skin, 0.8); S.base = null; }); // kâseyi başının üstünde tutar
    S.base = mat4(0, 1.26, 0.20, 1.25, 0, 0.10); S.add(lump(0.16, 0.88, 1.12, 0.95, 0.04), RB, mat4(0, 0.15, 0), sm({ g: RD })); [0.08, 0.18, 0.26].forEach(function (y, k) { S.add(new THREE.TorusGeometry(0.143 - k * 0.014, 0.014, 4, 11), PAL.woodDk, mat4(0, y, 0, Math.PI / 2 + (k - 1) * 0.3, 0, 0, 1, 1.08, 1), K2); }); S.base = null;
    S.add(lathe([[0.05, 0], [0.15, 0.03], [0.24, 0.13], [0.26, 0.17], [0.22, 0.15], [0.0, 0.10]], 12), PAL.ironDk, mat4(BOWL[0], BOWL[1] - 0.16, BOWL[2]), MET);
  }), ART.solidMat));
  var gem = new THREE.Mesh(geo('gem_' + type, function (S, r) {
    if (type === 'eye') { S.add(new THREE.SphereGeometry(0.135, 12, 9), 0xb9b79c, null, sm({ e: 0.55 })); S.add(lump(0.062, 1, 0.4, 1, 0, null, 8), 0x35402c, mat4(0, 0.118, 0.03), K2); S.add(lump(0.034, 1, 0.5, 1, 0, null, 7), 0x020202, mat4(0, 0.135, 0.032), K2); for (var i = 0; i < 5; i++) { var a = i * 1.3 + 1.4; S.add(tube([[Math.sin(a) * 0.125, -0.06, Math.cos(a) * 0.125], [Math.sin(a + 0.2) * 0.125, 0.03, Math.cos(a + 0.2) * 0.125], [Math.sin(a + 0.1) * 0.09, 0.098, Math.cos(a + 0.1) * 0.09]], [0.007, 0.005, 0.002], 4), 0x7a1c12, null, K2); } }
    else if (type === 'blood') { S.add(new THREE.CircleGeometry(0.215, 14), 0x7d120a, mat4(0, 0.0, 0, -Math.PI / 2), { e: 0.8, k: 2 }); [0.5, 2.4, 4.4].forEach(function (a) { S.add(tube([[Math.sin(a) * 0.24, 0.0, Math.cos(a) * 0.24], [Math.sin(a) * 0.23, -0.12, Math.cos(a) * 0.23], [Math.sin(a) * 0.12, -0.24, Math.cos(a) * 0.12]], [0.018, 0.012, 0.016], 5), 0x7d120a, null, { e: 0.5, k: 2 }); }); }
    else for (var j = 0; j < 9; j++) S.add(new THREE.OctahedronGeometry(0.05 + r() * 0.035, 0), j % 3 ? c[0] : 0x2a1a12, mat4((r() - 0.5) * 0.26, -0.01 + r() * 0.05, (r() - 0.5) * 0.26, r() * 3, r() * 3), { e: j % 3 ? 0.9 : 0, k: 2 });
  }), inkMaterial({ body: true, rim: 0.15, glow: c[0] }));
  gem.position.set(BOWL[0], BOWL[1], BOWL[2]); gem.name = 'shrineGem'; body.add(gem); g.userData.ownMat = gem.material;
  var ca = Math.cos(0.62), sa = Math.sin(0.62), bx = BOWL[2] * sa, bz = BOWL[2] * ca;
  g.userData.light = { x: bx * 1.3, y: 2.2, z: bz * 1.3, r: 5.2, c: new THREE.Color(c[0]).multiplyScalar(0.9) }; g.userData.flame = type === 'eye' ? null : { x: bx, y: BOWL[1], z: bz, s: type === 'blood' ? 0.30 : 0.44, c: c[1] };
  var sg = glowSprite(c[0], type === 'eye' ? 2.2 : 2.8, 0.62); sg.position.set(BOWL[0], BOWL[1], BOWL[2]); sg.name = 'shrineGlow'; g.add(sg);
  return g;
}
function buildStairsMesh() {
  var g = new THREE.Group();
  g.add(new THREE.Mesh(geo('stairs', function (S, r) {
    var i, hx = 1.25, hz = 0.9;
    for (i = 0; i < 9; i++) S.add(chip(0.36, 0.3, hz * 2, 0.04, r, 0.01), new THREE.Color(PAL.stoneLt).multiplyScalar(1 - i * 0.08).getHex(), mat4(-hx + 0.16 + i * 0.29, -0.42 - i * 0.2, 0), {});
    S.base = mat4(0, 0, -hz, 0, 0, 0); masonry(S, -2.4, 0, r, { x0: -hx, x1: hx, col: PAL.stoneDk }); S.base = mat4(-hx, 0, 0, 0, Math.PI / 2, 0); masonry(S, -2.4, 0, r, { x0: -hz, x1: hz, col: PAL.stoneDk }); S.base = null;
    [[0, -hz - 0.14, hx * 2 + 0.56, 0.28], [0, hz + 0.14, hx * 2 + 0.56, 0.28], [-hx - 0.14, 0, 0.28, hz * 2], [hx + 0.14, 0, 0.28, hz * 2]].forEach(function (c) { S.add(chip(c[2], 0.24, c[3], 0.06, r, 0.012), PAL.stoneLt, mat4(c[0], -0.04, c[1]), {}); });
    [[-hx - 0.14, -hz - 0.14], [-hx - 0.14, hz + 0.14], [hx + 0.14, -hz - 0.14], [hx + 0.14, hz + 0.14]].forEach(function (c, n) { S.add(cyl(0.2, 0.26, 0.5, 8), PAL.stoneDk, mat4(c[0], 0.24, c[1]), {}); S.add(lathe([[0.1, 0], [0.24, 0.1], [0.26, 0.2]], 8), PAL.gold, mat4(c[0], 0.48, c[1]), { k: 1 }); });
  }), ART.bothMat));
  g.userData.light = { x: 0.2, y: 0.5, z: 0, r: 6, c: new THREE.Color(0.40, 0.44, 0.36) };
  g.userData.flames = [[-1.39, -1.04], [-1.39, 1.04], [1.39, -1.04], [1.39, 1.04]].map(function (c) { return { x: c[0], y: 0.66, z: c[1], s: 0.42, c: 1 }; });
  return g;
}

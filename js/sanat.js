'use strict';

/* =========================================================
   A. SANAT YÖNÜ: "ZİFİR"
   ---------------------------------------------------------
   Tek ışık şövalyenin feneri. Işığın bittiği yerde dünya biter.
   - Işık: alçakta durur, yüzleri alttan aydınlatır; yüksek olanın
     başı karanlıkta kalır. Bir şey yaklaşınca fener titrer.
   - Biçim: ıslak taş, bez, kemik, demir. Kontur, desen, süs yok.
   - Renk: solgun ve kahverengi. Doygun kırmızı yalnız tehlike.
   - Önce ses, sonra gözler, sonra beden görünür.
   Bütün modeller, dokular ve efektler bu dosyada kodla üretilir.
   ========================================================= */
var ART = {};
var PAL = {
  ink: 0x070606,
  stone: 0x6f6860, stoneDk: 0x47423d, stoneLt: 0x8d857b, ash: 0x77716a, ashDk: 0x423e3a,
  bone: 0xb5a78c, boneDk: 0x5f5341,
  ember: 0xe0701f, emberLt: 0xffbe6a,
  soul: 0xb9bda6, soulDk: 0x2d332f,
  vermil: 0xd2381c, madder: 0x57201a,
  gold: 0x7d6439, iron: 0x4c4845, ironDk: 0x282523, steel: 0x918f8a,
  wood: 0x52392a, woodDk: 0x271a12, clay: 0x4f3d31, clayDk: 0x281d16,
  clothDk: 0x2a2622,
  linen: 0x9c8f79, linenDk: 0x3d352b, skin: 0x857868, skinDk: 0x40372f
};

function mulberry(s) {
  return function () {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    var t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash2(x, z) {
  var h = (x * 374761393 + z * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Sanat tarafı kendi rastgelesini kullanır; oyunun Math.random sırası değişmez.
var artRnd = mulberry(1986);

/* ---------- Geometri birleştirici: parça + renk + malzeme bilgisi ---------- */
var _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
function mat4(x, y, z, rx, ry, rz, sx, sy, sz) {
  if (sx === undefined) sx = 1;
  if (sy === undefined) { sy = sx; sz = sx; }
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x || 0, y || 0, z || 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')),
    new THREE.Vector3(sx, sy, sz));
}
var KIND = { stone: 0, metal: 1, soft: 2, ink: 3, glaze: 4, abyss: 5 };

function Sculpt(rnd) { this.p = []; this.n = []; this.c = []; this.m = []; this.base = null; this.rnd = rnd || artRnd; }
// o: { e: ışıma, k: tür, w: salınım, g: alt renk, vary: yüzey renk oynaması, smooth }
Sculpt.prototype.add = function (geo, color, m, o) {
  o = o || {};
  if (geo.index) { var ng = geo.toNonIndexed(); geo.dispose(); geo = ng; }
  if (this.base) m = m ? new THREE.Matrix4().multiplyMatrices(this.base, m) : this.base;
  if (m) geo.applyMatrix4(m);
  if (!o.smooth) geo.computeVertexNormals();
  var P = geo.attributes.position.array, N = geo.attributes.normal.array, cnt = P.length;
  var y0 = 1e9, y1 = -1e9, i;
  if (o.g !== undefined) for (i = 1; i < cnt; i += 3) { if (P[i] < y0) y0 = P[i]; if (P[i] > y1) y1 = P[i]; }
  _c.setHex(color); if (o.g !== undefined) _c2.setHex(o.g);
  var kind = o.k === undefined ? KIND.stone : o.k, vary = o.vary === undefined ? 0.07 : o.vary, vj = 1;
  for (i = 0; i < cnt; i += 3) {
    if (i % 9 === 0) vj = 1 + (this.rnd() - 0.5) * 2 * vary;
    this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]);
    var r = _c.r, g = _c.g, b = _c.b;
    if (o.g !== undefined) { var t = (P[i + 1] - y0) / ((y1 - y0) || 1); r = _c2.r + (r - _c2.r) * t; g = _c2.g + (g - _c2.g) * t; b = _c2.b + (b - _c2.b) * t; }
    this.c.push(r * vj, g * vj, b * vj);
    this.m.push(o.e || 0, kind, typeof o.w === 'function' ? o.w(P[i], P[i + 1], P[i + 2]) : (o.w || 0));
  }
  geo.dispose();
  return this;
};
Sculpt.prototype.quad = function (a, b, c, d, n, color, kind, e) {
  _c.setHex(color); var B = this.base, q = [a, b, c, d].map(function (w) { var t = new THREE.Vector3(w[0], w[1], w[2]); return B ? t.applyMatrix4(B) : t; }), v = [q[0], q[1], q[2], q[0], q[2], q[3]];
  n = new THREE.Vector3(n[0], n[1], n[2]); if (B) n.transformDirection(B);
  for (var i = 0; i < 6; i++) { this.p.push(v[i].x, v[i].y, v[i].z); this.n.push(n.x, n.y, n.z); this.c.push(_c.r, _c.g, _c.b); this.m.push(e || 0, kind || 0, 0); }
};
Sculpt.prototype.done = function () {
  var g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
  g.setAttribute('aC', new THREE.Float32BufferAttribute(this.c, 3));
  g.setAttribute('aM', new THREE.Float32BufferAttribute(this.m, 3));
  g.computeBoundingSphere();
  return g;
};
// Kırık kenarlı taş blok: üst kenarları pahlı kutu (6 yüz yerine heykelsi)
function chip(w, h, d, bev, rnd, j) {
  var b = Math.min(bev, w * 0.4, d * 0.4), J = function () { return j ? (rnd() - 0.5) * 2 * j : 0; };
  var x = w / 2, z = d / 2, y = h, yb = h - b * 0.8, P = [], I;
  var v = [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z],
    [-x, yb, -z], [x, yb, -z], [x, yb, z], [-x, yb, z],
    [-x + b + J(), y + J(), -z + b + J()], [x - b + J(), y + J(), -z + b + J()], [x - b + J(), y + J(), z - b + J()], [-x + b + J(), y + J(), z - b + J()]];
  I = [0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0,
    4, 8, 9, 4, 9, 5, 5, 9, 10, 5, 10, 6, 6, 10, 11, 6, 11, 7, 7, 11, 8, 7, 8, 4, 8, 11, 10, 8, 10, 9];
  for (var i = 0; i < I.length; i++) P.push(v[I[i]][0], v[I[i]][1], v[I[i]][2]);
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return g;
}
function lathe(pts, n, a0, a1) { var v = []; for (var i = 0; i < pts.length; i++) v.push(new THREE.Vector2(pts[i][0], pts[i][1])); return new THREE.LatheGeometry(v, n || 8, a0 || 0, a1 || Math.PI * 2); }
function cyl(r0, r1, h, n, open) { return new THREE.CylinderGeometry(r0, r1, h, n || 8, 1, !!open); }
function polyShape(a) { var s = new THREE.Shape(); s.moveTo(a[0][0], a[0][1]); for (var i = 1; i < a.length; i++) s.lineTo(a[i][0], a[i][1]); s.closePath(); return s; }
function extr(shape, d, bev) { return new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: !!bev, bevelThickness: bev || 0, bevelSize: bev || 0, bevelSegments: 1, curveSegments: 6 }); }
/* ---------- Ortak doku: gürültü, oyma izi, çatlak ---------- */
function dataTex(data, w, h, fmt, type, filter, wrap) {
  var t = new THREE.DataTexture(data, w, h, fmt, type);
  t.magFilter = t.minFilter = filter; t.wrapS = t.wrapT = wrap || THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.needsUpdate = true; return t;
}
var grainTex = (function () {
  var N = 256, r = mulberry(77), d = new Uint8Array(N * N * 4), lat = [];
  function layer(p) { var a = new Float32Array(p * p); for (var i = 0; i < a.length; i++) a[i] = r(); return function (u, v) { u *= p; v *= p; var x = Math.floor(u), y = Math.floor(v), fx = u - x, fy = v - y; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); var x1 = (x + 1) % p, y1 = (y + 1) % p; x %= p; y %= p; return (a[y * p + x] * (1 - fx) + a[y * p + x1] * fx) * (1 - fy) + (a[y1 * p + x] * (1 - fx) + a[y1 * p + x1] * fx) * fy; }; }
  var L = [layer(4), layer(9), layer(19), layer(41), layer(90)], M = [layer(6), layer(13), layer(27), layer(55)], K = [layer(5), layer(11), layer(23)];
  for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
    var u = x / N, v = y / N, i = (y * N + x) * 4;
    var a = L[0](u, v) * .34 + L[1](u, v) * .27 + L[2](u, v) * .19 + L[3](u, v) * .12 + L[4](u, v) * .08;
    var b = M[0](u, v) * .4 + M[1](u, v) * .3 + M[2](u, v) * .2 + M[3](u, v) * .1;
    var c = Math.abs(K[0](u, v) * .55 + K[1](u, v) * .3 + K[2](u, v) * .15 - .5) * 2;
    d[i] = Math.max(0, Math.min(255, (a - .5) * 2.1 * 255 * .5 + 128)); d[i + 1] = Math.max(0, Math.min(255, (b - .5) * 2.3 * 255 * .5 + 128));
    d[i + 2] = Math.min(255, c * 5 * 255); d[i + 3] = r() * 255;
  }
  var t = dataTex(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter, THREE.RepeatWrapping);
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
})();

/* ---------- Paylaşılan ışık durumu ---------- */
var POLAR = 1024, polarData = new Float32Array(POLAR * 4);
var polarTex = dataTex(polarData, POLAR, 1, THREE.RGBAFormat, THREE.FloatType, THREE.NearestFilter);
polarTex.wrapS = THREE.RepeatWrapping;
var blackTex = dataTex(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.NearestFilter);
var DYN = 6;
var U = {
  uT: { value: 0 }, uTorch: { value: new THREE.Vector4(0, 3, 0, 14) }, uTorchCol: { value: new THREE.Vector3(1.0, 0.74, 0.46) },
  uPolar: { value: polarTex }, uLM: { value: blackTex }, uRev: { value: blackTex }, uWorld: { value: 88 },
  uGrain: { value: grainTex }, uHero: { value: new THREE.Vector3() }, uFlick: { value: 1 },
  uFear: { value: 0 }, uLMk: { value: 1 }, uLift: { value: 0 },
  uDP: { value: [] }, uDC: { value: [] }, uPx: { value: 0.02 }, uHole: { value: new THREE.Vector4(0, 0, 0, 0) }, uGloom: { value: 1 }
};
for (var di = 0; di < DYN; di++) { U.uDP.value.push(new THREE.Vector4(0, 0, 0, 0.001)); U.uDC.value.push(new THREE.Vector3()); }

// Işık: tek kaynak fener. Alçakta durur (uTorch.z), yüzleri alttan aydınlatır; sınırı duman gibi oynar, ötesi siyahtır.
var LIGHT_GLSL = [
  'uniform float uT,uWorld,uFlick,uPx,uGloom,uFear,uLMk,uLift; uniform vec4 uTorch; uniform vec3 uTorchCol,uHero; uniform highp sampler2D uPolar; uniform sampler2D uLM,uRev,uGrain;',
  'uniform vec4 uHole; uniform vec4 uDP[' + DYN + ']; uniform vec3 uDC[' + DYN + '];',
  'const vec3 INK=vec3(.008,.007,.007); vec3 gT; vec3 gL;',
  'float torchShadow(vec2 q,float up){ vec2 r=q-uTorch.xy; float d=length(r); float a=atan(r.y,r.x)*.15915494+.5; float s=0.;',
  '  for(int i=0;i<3;i++){ vec4 h=texture2D(uPolar,vec2(a+(float(i)-1.)*.0022,.5)); float o=step(d,h.r+.1+up);',
  '#ifdef GROUND',
  '    o*=1.-step(h.g,d)*step(d,h.b)*.92*(1.-.5*(d-h.g)/max(h.b-h.g,.01));',
  '#endif',
  '    s+=o; } return s*.3333; }',
  'vec3 lights(vec3 P,vec3 N,float wrap){',
  '  vec2 q=P.xz+N.xz*.22; vec3 r=vec3(uTorch.x-P.x,uTorch.z-P.y,uTorch.y-P.z); float d=length(r); gL=r/max(d,.001); gT=vec3(0.);',
  '  float w=uTorch.w*(.86+.30*texture2D(uGrain,P.xz*.045+vec2(uT*.013,-uT*.009)).r); float k=clamp(1.-d/w,0.,1.); float at=smoothstep(0.,.62,k)/(1.+d*d*.085);',
  '  float nl=clamp(dot(N,gL)*(1.-wrap)+wrap,0.,1.); vec3 c=vec3(0.);',
  '  at*=1.-.80*smoothstep(1.7,4.0,P.y); if(at>.002){ at*=2.45*torchShadow(q,1.75*smoothstep(.12,.4,P.y))*uFlick; gT=mix(vec3(.50,.20,.075),uTorchCol,smoothstep(.02,.62,k))*at; c=gT*nl; }',
  '  vec2 uv=(q/2.+.5)/uWorld; if(uLMk>.004){ vec4 lm=texture2D(uLM,uv); float fl=.80+.20*sin(uT*9.+q.x*1.7+q.y*2.3)*sin(uT*5.3+q.x); c+=lm.rgb*1.5*uLMk*fl*(.55+.45*N.y+.25*wrap)*(1.-.24*clamp(P.y-.8,0.,4.)); }',
  '  for(int i=0;i<' + DYN + ';i++){ vec3 v=uDP[i].xyz-P; float l2=dot(v,v),w2=uDP[i].w; if(l2<w2*w2){ float ln=sqrt(l2),k2=1.-ln/w2; c+=uDC[i]*(k2*k2*(.25+.75*clamp(dot(N,v)/ln,0.,1.))); } }',
  '  return c; }',
  'float reveal(vec2 q){ return texture2D(uRev,(q/2.+.5)/uWorld).r; }',
].join('\n');

var UBER_V = [
  'attribute vec3 aC,aM; varying vec3 vP,vN,vC,vM,vO; uniform float uT,uPh,uDrag;',
  '#ifdef RIG',
  'attribute float aP; uniform mat4 uB[13];',
  '#define MODEL uB[int(aP+.5)]',
  '#else',
  '#define MODEL modelMatrix',
  '#endif',
  'void main(){ vec3 p=position; float w=aM.z;',
  ' if(w>0.){ p.x+=sin(uT*2.7+p.y*3.5+uPh)*.06*w; p.z-=uDrag*w*w*.55+(.5+.5*sin(uT*3.9+p.x*4.+p.y*2.+uPh))*.09*w; p.y+=uDrag*w*w*.16; }',
  ' vO=position; mat4 M=MODEL; vec4 q=M*vec4(p,1.); vP=q.xyz; vN=normalize(mat3(M)*normal+vec3(0.,1e-6,0.)); vC=aC; vM=aM; gl_Position=projectionMatrix*viewMatrix*q; }'
].join('\n');
var UBER_F = [
  'varying vec3 vP,vN,vC,vM,vO; uniform float uFlash,uDis,uHeat,uRim,uSee,uFade,uFill,uPh,uEm; uniform vec3 uFlashC,uGlow;',
  LIGHT_GLSL,
  'void main(){',
  ' vec3 N=normalize(vN); float kind=vM.y; vec3 V=vec3(.548,.633,.548);',
  '#ifdef GROUND',
  ' if(uHole.z>0.&&vP.y>-.35&&abs(vP.x-uHole.x)<uHole.z&&abs(vP.z-uHole.y)<uHole.w) discard;',
  '#endif',
  '#ifdef SOLID',
  // Kahramanı örten sütunları ekranda noktalı kesme
  ' if(uSee>.5){ vec3 rel=vP-uHero; float dz=dot(rel,V); vec3 pr=rel-V*dz; float rr=length(pr-vec3(0.,.55,0.)); if(dz>.55&&rr<1.75){ vec2 g=floor(gl_FragCoord.xy/2.); float dth=fract(dot(g,vec2(.5,.25))+.125); if(smoothstep(1.75,1.0,rr)>dth) discard; } }',
  '#endif',
  ' vec3 A=abs(N); vec2 tuv = A.y>.6 ? vP.xz : (A.x>A.z? vP.zy : vP.xy);',
  ' float rv=1.;',
  '#ifndef BODY',
  ' rv=reveal(vP.xz+N.xz*.6); if(rv<.004||(vM.y>4.5&&vP.y<-4.4)){ gl_FragColor=vec4(INK,0.); return; }',
  '#endif',
  // Işık değmeyen yer hiç hesaplanmaz: karanlık bedavadır
  '#ifndef BODY',
  ' if(uLift<.01&&length(vP.xz-uTorch.xy)>uTorch.w*1.34&&vM.x<.01){ vec3 q0=texture2D(uLM,((vP.xz+N.xz*.22)/2.+.5)/uWorld).rgb*uLMk; float far=1.; for(int i=0;i<' + DYN + ';i++) far*=step(uDP[i].w,length(uDP[i].xyz-vP)); if(far>.5&&max(q0.r,max(q0.g,q0.b))<.006){ gl_FragColor=vec4(INK,rv); return; } }',
  '#endif',
  '#ifdef BODY',
  ' tuv=vO.xy+vO.zx*.7;',
  '#endif',
  '#ifdef BODY',
  ' vec4 g=texture2D(uGrain,tuv*.55); vec4 g2=texture2D(uGrain,tuv*1.9+.3);', // figürde kir ve damar daha ince
  '#else',
  ' vec4 g=texture2D(uGrain,tuv*.13); vec4 g2=texture2D(uGrain,tuv*.47+.3);',
  '#endif',
  ' if(uDis>0.){ float k=g2.r*.65+g.g*.35+vO.y*.05; float th=uDis*1.35-.12; if(k<th) discard; if(k<th+.05){ gl_FragColor=vec4(mix(vec3(.75,.16,.02),vec3(1.,.62,.22),1.-smoothstep(th,th+.03,k)),1.); return; } }',
  ' if(kind>2.5&&kind<3.5){ gl_FragColor=vec4(INK,0.); return; }',
  ' vec3 alb=vC; float cr=1.-smoothstep(.0,.10,g.b), crk=cr*step(.50,g.g); float wet=0.;',
  ' bool rock=kind<.5||kind>4.5;',
  ' if(rock){ alb*=.50+.95*g2.r*(.55+.9*g.r); alb=mix(alb,alb*vec3(.86,.93,.88),g.g); alb*=1.-.72*crk; alb*=.62+.76*smoothstep(.28,.72,g.r); }',
  ' else if(kind<1.5) alb*=(.40+1.15*g2.r)*(.55+.9*g.g); else { alb*=(.34+1.25*g2.r)*(.50+.95*g.r); alb*=1.-.5*cr; }',
  // Yüzey kabartısı: alçak fener ışığında taş ve deri pürüzlü görünür
  '#ifndef BODY',
  ' vec2 o1=vec2(.012,0.); float h0=g2.r, hx=texture2D(uGrain,tuv*.47+.3+o1.xy).r-h0, hy=texture2D(uGrain,tuv*.47+.3+o1.yx).r-h0; vec3 T1=A.y>.6?vec3(1.,0.,0.):(A.x>A.z?vec3(0.,0.,1.):vec3(1.,0.,0.)), T2=A.y>.6?vec3(0.,0.,1.):vec3(0.,1.,0.);',
  ' if(rock&&A.y>.6) wet=smoothstep(.50,.66,g.g+(g2.g-.5)*.22); N=normalize(N-(T1*hx+T2*hy)*(rock?3.6:1.6)*(1.-.72*wet));',
  '#else',
  ' vec2 ob=vec2(.006,0.); float bx=texture2D(uGrain,tuv*1.9+.3+ob.xy).r-g2.r, by=texture2D(uGrain,tuv*1.9+.3+ob.yx).r-g2.r; N=normalize(N-(vec3(.707,0.,-.707)*bx+vec3(-.4475,.7743,-.4475)*by)*4.2);',
  '#endif',
  ' alb*=1.-.45*wet; vec3 L=lights(vP,N,',
  '#ifdef BODY',
  '  .16',
  '#else',
  '  .05',
  '#endif',
  ' );',
  ' float dh=length(vP.xz-uTorch.xy)/uTorch.w;',
  ' vec3 amb=vec3(.016,.015,.017)*uGloom*(.6+.4*N.y)*(1.-smoothstep(.5,1.5,dh))+vec3(.030,.030,.033)*uLift*(.7+.3*N.y);',
  ' vec3 col=alb*(L*1.55+amb*1.6);',
  // Islak taş, yağlı deri ve paslı demir feneri yakalar
  ' vec3 H=normalize(gL+V); float nh=max(dot(N,H),0.); float metal=step(.5,kind)*step(kind,1.5)+step(3.5,kind)*step(kind,4.5);',
  ' float sp=mix(mix(.10,.55,wet),.95,metal)*pow(nh,mix(mix(9.,64.,wet),24.,metal)); col+=gT*sp*mix(vec3(1.),alb*2.2,metal*.5);',
  '#ifndef BODY',
  ' if(vP.y<1.1){ vec4 mq=texture2D(uGrain,vP.xz*.045+vec2(uT*.0062,-uT*.0045)); float mt=mq.r*.6+mq.g*.4; float mk=smoothstep(.47,.70,mt)*smoothstep(1.2,-.1,vP.y); col=mix(col,gT*.17+L*.03,mk*.55); }',
  '#endif',
  ' if(kind>4.5) col*=smoothstep(-3.2,.1,vP.y);',
  '#ifdef BODY',
  ' float fr=1.-max(dot(N,V),0.); col+=(alb*.9+.03)*gT*pow(fr,1.7)*.9*(.5+.5*N.y); col+=alb*uFill*(.35+.65*max(dot(N,V),0.))*vec3(.62,.56,.52);',
  // Işığın kıyısında: önce yalnız omuz çizgisi seçilir
  ' col+=uGlow*pow(fr,2.4)*uRim*(.35+.65*N.y)*smoothstep(1.55,.55,dh);',
  ' col+=vec3(1.,.26,.05)*uHeat*pow(max(dot(N,V),0.),1.6)*(.30+.45*g2.g)*(.75+.25*sin(uT*17.));',
  '#endif',
  ' float em=vM.x; vec3 ec=vC*(1.02+.12*sin(uT*7.+vO.y*5.+vO.x*9.));',
  '#ifdef BODY',
  ' float bl=uPh>.001?step(.035,fract(uT*.19+uPh*.37)):1.; em*=kind>2.4&&kind<2.5?mix(uEm,1.,uHeat):bl; ec=mix(ec,mix(vec3(1.,.16,.05),vec3(1.,.50,.18),.35+.35*sin(uT*9.+vO.y*3.)),uHeat);',
  '#endif',
  ' col=mix(col,ec,em); col=mix(col,uFlashC*.8,uFlash);',
  ' col=mix(INK,col,rv); gl_FragColor=vec4(col,rv*uFade); }'
].join('\n');

function inkMaterial(o) {
  o = o || {}; var un = {}, k; for (k in U) un[k] = U[k];
  un.uFlash = { value: 0 }; un.uFlashC = { value: new THREE.Color(o.flash || 0xfff2d8) }; un.uDis = { value: 0 }; un.uHeat = { value: 0 }; un.uRim = { value: o.rim || 0 };
  un.uGlow = { value: new THREE.Color(o.glow || 0xffffff) }; un.uSee = { value: o.see ? 1 : 0 }; un.uPh = { value: o.ph || 0 }; un.uDrag = { value: 0 }; un.uFade = { value: 1 }; un.uFill = { value: o.fill || 0 }; un.uEm = { value: o.em === undefined ? 1 : o.em };
  var d = {}; if (o.rig) { d.RIG = 1; un.uB = { value: [] }; for (k = 0; k < 13; k++) un.uB.value.push(new THREE.Matrix4()); } if (o.body) d.BODY = 1; if (o.ground) d.GROUND = 1; if (o.see) d.SOLID = 1;
  return new THREE.ShaderMaterial({ vertexShader: UBER_V, fragmentShader: UBER_F, uniforms: un, defines: d, side: o.side || THREE.FrontSide });
}
ART.groundMat = inkMaterial({ ground: true });
ART.solidMat = inkMaterial({ ground: true, see: true });
ART.bothMat = inkMaterial({ ground: true, side: THREE.DoubleSide });

// Saydam katmanlar kontur maskesini (alfa) bozmasın
function overlayBlend(m) {
  m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation;
  m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m;
}

/* ---------- Görüş hattı gölgesi: kahramandan 1024 ışın ---------- */
function castPolar(ox, oz, maxD) {
  var size = state.gridSize, grid = state.grid, i, k; if (!grid) return;
  for (i = 0; i < POLAR; i++) {
    var a = ((i + 0.5) / POLAR - 0.5) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    var gx = ox / TILE_SIZE + 0.5, gz = oz / TILE_SIZE + 0.5, mx = Math.floor(gx), mz = Math.floor(gz);
    var ddx = Math.abs(1 / (dx || 1e-9)), ddz = Math.abs(1 / (dz || 1e-9)), sx = dx < 0 ? -1 : 1, sz = dz < 0 ? -1 : 1;
    var tx = (dx < 0 ? gx - mx : mx + 1 - gx) * ddx, tz = (dz < 0 ? gz - mz : mz + 1 - gz) * ddz, t = 0, lim = maxD / TILE_SIZE;
    while (t < lim) {
      if (tx < tz) { t = tx; tx += ddx; mx += sx; } else { t = tz; tz += ddz; mz += sz; }
      if (mx < 0 || mz < 0 || mx >= size || mz >= size || grid[mz * size + mx] !== TILE.FLOOR) break;
    }
    k = i * 4; polarData[k] = t * TILE_SIZE; polarData[k + 1] = 99; polarData[k + 2] = 0;
  }
  function occ(x, z, r, len) {
    var ex = x - ox, ez = z - oz, d = Math.hypot(ex, ez); if (d > maxD || d < r + 0.05) return;
    var half = Math.asin(Math.min(0.98, r / d)), c = Math.atan2(ez, ex), n0 = Math.floor(((c - half) / (Math.PI * 2) + 0.5) * POLAR), n1 = Math.ceil(((c + half) / (Math.PI * 2) + 0.5) * POLAR);
    var near = d, far = d + len * (0.6 + d * 0.28);
    for (var n = n0; n <= n1; n++) { var q = ((n % POLAR) + POLAR) % POLAR * 4; if (near < polarData[q + 1]) { polarData[q + 1] = near; polarData[q + 2] = Math.max(far, polarData[q + 2]); } }
  }
  for (i = 0; i < state.pillars.length; i++) occ(state.pillars[i].x, state.pillars[i].z, 0.42, 5);
  for (i = 0; i < state.barrels.length; i++) occ(state.barrels[i].x, state.barrels[i].z, 0.3, 1.1);
  for (i = 0; i < state.enemies.length; i++) { var e = state.enemies[i]; if (e.mesh.visible) occ(e.x, e.z, e.isBoss ? 0.85 : 0.3, e.isBoss ? 4.5 : 2.2); }
  polarTex.needsUpdate = true;
}

/* ---------- Duvarların durdurduğu sabit ışıklar: kat başına bir ışık haritası ---------- */
function bakeLights(list) {
  var size = state.gridSize, R = 4, N = size * R, buf = new Float32Array(N * N * 3), i;
  for (i = 0; i < list.length; i++) {
    var l = list[i], rad = l.r, u0 = Math.max(0, Math.floor(((l.x - rad) / TILE_SIZE + 0.5) * R)), u1 = Math.min(N - 1, Math.ceil(((l.x + rad) / TILE_SIZE + 0.5) * R));
    var v0 = Math.max(0, Math.floor(((l.z - rad) / TILE_SIZE + 0.5) * R)), v1 = Math.min(N - 1, Math.ceil(((l.z + rad) / TILE_SIZE + 0.5) * R));
    for (var v = v0; v <= v1; v++) for (var u = u0; u <= u1; u++) {
      var wx = ((u + 0.5) / R - 0.5) * TILE_SIZE, wz = ((v + 0.5) / R - 0.5) * TILE_SIZE, d = Math.hypot(wx - l.x, wz - l.z); if (d >= rad) continue;
      if (state.grid[Math.floor(v / R) * size + Math.floor(u / R)] !== TILE.FLOOR) continue;
      if (d > 0.4 && !hasLineOfSight(l.x, l.z, wx, wz, 99)) continue;
      var f = 1 - d / rad; f = f * f * l.i; var k = (v * N + u) * 3; buf[k] += l.c[0] * f; buf[k + 1] += l.c[1] * f; buf[k + 2] += l.c[2] * f;
    }
  }
  var out = new Uint8Array(N * N * 4), x, z, c;
  for (z = 0; z < N; z++) for (x = 0; x < N; x++) {   // 3x3 yumuşatma
    var s = [0, 0, 0], w = 0;
    for (var dz = -1; dz <= 1; dz++) for (var dx = -1; dx <= 1; dx++) { var xx = x + dx, zz = z + dz; if (xx < 0 || zz < 0 || xx >= N || zz >= N) continue; if (state.grid[Math.floor(zz / R) * size + Math.floor(xx / R)] !== TILE.FLOOR) continue; var q = (zz * N + xx) * 3; s[0] += buf[q]; s[1] += buf[q + 1]; s[2] += buf[q + 2]; w++; }
    var o = (z * N + x) * 4, mx = w ? Math.max(1, Math.max(s[0], s[1], s[2]) / w) * w : 1; for (c = 0; c < 3; c++) out[o + c] = Math.min(255, s[c] / mx * 255); // tonu koruyarak sınırla
    out[o + 3] = 255;
  }
  if (U.uLM.value !== blackTex) U.uLM.value.dispose();
  U.uLM.value = dataTex(out, N, N, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter);
  U.uWorld.value = size;
}

var reveal = { f: null, d: null, tex: null };
function initReveal() {
  var n = state.gridSize; reveal.f = new Float32Array(n * n); reveal.d = new Uint8Array(n * n * 4);
  if (reveal.tex) reveal.tex.dispose();
  reveal.tex = dataTex(reveal.d, n, n, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.LinearFilter); U.uRev.value = reveal.tex;
}
function updateReveal(dt) {
  var n = state.gridSize, ex = state.explored, g = state.grid, f = reveal.f, ch = false, r = 1 - Math.exp(-dt * 5); if (!f) return;
  for (var z = 1; z < n - 1; z++) for (var x = 1; x < n - 1; x++) {
    var i = z * n + x; if (g[i] === TILE.VOID && f[i] === 0 && !ex[i - 1] && !ex[i + 1] && !ex[i - n] && !ex[i + n]) continue;
    var t = ex[i]; if (!t && g[i] !== TILE.FLOOR) t = ex[i - 1] || ex[i + 1] || ex[i - n] || ex[i + n] || ex[i - n - 1] || ex[i - n + 1] || ex[i + n - 1] || ex[i + n + 1];
    if (t && f[i] < 1) { f[i] = Math.min(1, f[i] + (1.02 - f[i]) * r); reveal.d[i * 4] = f[i] * 255; ch = true; }
  }
  if (ch) {
    reveal.tex.needsUpdate = true; // keşfedilmemiş zindan parçaları hiç çizilmez
    for (var ci = 0; ci < state.chunks.length; ci++) { var c = state.chunks[ci]; if (c.m.visible) continue; for (var cz = Math.max(0, c.z - 1); cz < Math.min(n, c.z + 9) && !c.m.visible; cz++) for (var cx = Math.max(0, c.x - 1); cx < Math.min(n, c.x + 9); cx++) if (f[cz * n + cx] > 0) { c.m.visible = true; break; } }
  }
}

/* ---------- Son işlem: mürekkep konturu, köz parlaması, baskı rengi ---------- */
POST = (function () {
  var gl2 = renderer.capabilities.isWebGL2, cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene();
  var tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  var mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; sc.add(mesh);
  var rt, rm, b0, b1, scale = 1, VS = 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
  var bright = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, p: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader:
    'varying vec2 v; uniform sampler2D t; uniform vec2 p; vec3 s(vec2 o){ vec3 c=texture2D(t,v+o*p).rgb; float l=max(c.r,max(c.g,c.b)); return c*smoothstep(.55,1.0,l); } void main(){ gl_FragColor=vec4((s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.25,1.); }' });
  var blur = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, p: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader:
    'varying vec2 v; uniform sampler2D t; uniform vec2 p; void main(){ vec3 c=texture2D(t,v).rgb*.2; for(int i=1;i<5;i++){ float w=.14-.022*float(i); vec2 o=p*(float(i)*1.5-.5); c+=(texture2D(t,v+o).rgb+texture2D(t,v-o).rgb)*w; } gl_FragColor=vec4(c,1.); }' });
  var comp = new THREE.ShaderMaterial({ defines: { OUT: 7 }, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, d: { value: null }, b: { value: null }, mk: { value: null }, p: { value: new THREE.Vector2() }, res: { value: new THREE.Vector2() }, uT: U.uT, uFear: U.uFear, bl: { value: 1 }, hurt: { value: 0 }, lw: { value: 1 }, dim: { value: 0 }, gam: { value: 1 }, g: { value: grainTex } }, vertexShader: VS, fragmentShader: [
    'varying vec2 v; uniform sampler2D t,b,g,mk; uniform highp sampler2D d; uniform vec2 p,res; uniform float uT,bl,hurt,lw,dim,uFear,gam;',
    'float z(vec2 o){ return texture2D(d,v+o*p*lw).r*119.9; }',
    'void main(){ vec3 col=texture2D(t,v).rgb; float lum=dot(col,vec3(.35,.5,.15));',
    // Engel arkasında kalan şövalye: sönük köz lekesi
    ' vec4 m0=texture2D(mk,v); float xr=step(.5,m0.r)*step(z(vec2(0.))/119.9+.028,m0.b); col=mix(col,vec3(.42,.17,.05),xr*.55);',
    ' col+=texture2D(b,v).rgb*bl*(1.-col*.5);',
    ' vec2 q=v-.5; float vg=smoothstep(.86-.16*uFear,.20,length(q*vec2(1.,.94))); col*=mix(.18,1.,vg);',
    ' float y=dot(col,vec3(.3,.55,.15));',
    ' col=1.-exp(-col*1.65); y=dot(col,vec3(.3,.55,.15)); col=mix(vec3(y),col,.78); col=col*(.62+.70*y); ',
    ' col=pow(max(col,0.),vec3(gam));',
    ' col=mix(col,vec3(.34,.015,.008),hurt*(1.-smoothstep(.25,.75,1.-length(q)*1.15))*.8);',
    ' float gr=texture2D(g,v*res/(256.*max(1.,lw))+fract(uT*vec2(3.1,1.7))).a-.5; col+=gr*(.012+.055*sqrt(max(y,0.))*(1.-y));',
    ' col=mix(col,vec3(.008),dim); gl_FragColor=vec4(col,1.); }'].join('\n') });
  function draw(m, target) { mesh.material = m; renderer.setRenderTarget(target); renderer.render(sc, cam); }
  return {
    comp: comp, on: gl2, bloom: true,
    resize: function (w, h, s) {
      if (!gl2) return; scale = s;
      [rt, rm, b0, b1].forEach(function (x) { if (x) { if (x.depthTexture) x.depthTexture.dispose(); x.dispose(); } });
      var W = Math.max(2, Math.round(w * s)), H = Math.max(2, Math.round(h * s)), bw = Math.max(2, W >> 2), bh = Math.max(2, H >> 2);
      rt = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, stencilBuffer: false, generateMipmaps: false });
      rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
      rm = new THREE.WebGLRenderTarget(Math.ceil(W / 2), Math.ceil(H / 2), { stencilBuffer: false, generateMipmaps: false }); comp.uniforms.mk.value = rm.texture;
      b0 = new THREE.WebGLRenderTarget(bw, bh, { depthBuffer: false, stencilBuffer: false, generateMipmaps: false }); b1 = b0.clone();
      comp.uniforms.t.value = rt.texture; comp.uniforms.d.value = rt.depthTexture; comp.uniforms.b.value = b0.texture; comp.uniforms.p.value.set(1 / W, 1 / H); comp.uniforms.res.value.set(W, H);
      comp.uniforms.lw.value = Math.max(0.8, Math.min(2.5, H / h * 0.95));
    },
    render: function () {
      if (!gl2) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      MASK.depthTest = true; scene.matrixWorldAutoUpdate = false; scene.overrideMaterial = MASK; camera.layers.set(1); renderer.setRenderTarget(rm); renderer.render(scene, camera); camera.layers.set(0); scene.overrideMaterial = null; scene.matrixWorldAutoUpdate = true;
      ART.info = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
      if (this.bloom) {
        bright.uniforms.t.value = rt.texture; bright.uniforms.p.value.set(1 / rt.width, 1 / rt.height); draw(bright, b0);
        for (var i = 0; i < 2; i++) { blur.uniforms.t.value = b0.texture; blur.uniforms.p.value.set((1 + i) / b0.width, 0); draw(blur, b1); blur.uniforms.t.value = b1.texture; blur.uniforms.p.value.set(0, (1 + i) / b0.height); draw(blur, b0); }
      }
      comp.uniforms.bl.value = this.bloom ? 0.7 : 0; draw(comp, null);
    }
  };
})();

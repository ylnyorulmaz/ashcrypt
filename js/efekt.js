'use strict';

/* =========================================================
   D. EFEKTLER: havuzlu parçacık, darbe dalgası, tehlike işaretleri, gözler
   ========================================================= */
var FX = (function () {
  var MAXP = 420, MAXG = 150, SHADOWS = 34, quad = [-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, -.5, 0, .5, .5, 0, -.5, .5, 0];
  function instanced(n, attrs) { var g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(quad, 3)); var o = { g: g }; attrs.forEach(function (a) { o[a[0]] = new THREE.InstancedBufferAttribute(new Float32Array(n * a[1]), a[1]); o[a[0]].setUsage(THREE.DynamicDrawUsage); g.setAttribute(a[0], o[a[0]]); }); return o; }
  function mesh(g, m, order) { var me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = order; return me; }

  // Parçacık: 0 köz, 1 kıymık, 2 duman, 3 çizgi, 4 kül
  var pi = instanced(MAXP, [['iA', 4], ['iB', 4], ['iC', 3]]);
  var pm = mesh(pi.g, overlayBlend(new THREE.ShaderMaterial({ uniforms: { uGrain: U.uGrain, uT: U.uT }, vertexShader:
    'attribute vec4 iA,iB; attribute vec3 iC; varying vec2 v; varying vec3 c; varying vec3 b; void main(){ v=position.xy*2.; c=iC; b=vec3(iB.y,iB.z,iB.x); vec3 R=vec3(.7071,0.,-.7071),Up=vec3(-.4475,.7743,-.4475); float s=sin(iB.x),k=cos(iB.x); vec2 q=position.xy*vec2(iB.w,1.); q=vec2(q.x*k-q.y*s,q.x*s+q.y*k)*iA.w; gl_Position=projectionMatrix*viewMatrix*vec4(iA.xyz+R*q.x+Up*q.y,1.); }',
    fragmentShader: 'varying vec2 v; varying vec3 c; varying vec3 b; uniform sampler2D uGrain; uniform float uT; void main(){ float a=1.,add=0.; vec3 col=c; float r=length(v); if(b.x<.5){ if(r>1.) discard; a=smoothstep(1.,.75,r); col=mix(c,vec3(1.,.95,.8),smoothstep(.55,.2,r)); add=.5; } else if(b.x<1.5){ float d=max(abs(v.x)*1.3+v.y*.55,-v.y*.9+abs(v.x)*.2); if(d>.8) discard; col=c*(v.x>0.?.75:.42); } else if(b.x<2.5){ float n=texture2D(uGrain,v*.22+b.z).r; float e=r+(n-.5)*.9; if(r>1.) discard; col=c*(.35+.5*n); a=smoothstep(.95,.25,e)*.5; } else if(b.x<3.5){ float w=(1.-abs(v.x))*(1.); if(abs(v.y)>w*.8) discard; add=.35; col=mix(c,vec3(1.,.97,.86),step(abs(v.y),w*.35)); } else { float d=abs(v.x)*.8+abs(v.y); if(d>.8) discard; } a*=b.y; gl_FragColor=vec4(col*a,a*(1.-add)); }' })), 8);
  var P = [];
  function spawn(o) { if (P.length >= MAXP) P.shift(); P.push(o); return o; }
  function burst(x, y, z, hex, n, o) {
    o = o || {}; _c.setHex(hex); var k = o.kind === undefined ? 1 : o.kind;
    for (var i = 0; i < n; i++) { var a = artRnd() * 6.283, sp = (o.sp || 3) * (0.4 + artRnd()), life = (o.life || 0.5) * (0.7 + artRnd() * 0.6), v = 0.85 + artRnd() * 0.3;
      spawn({ x: x + Math.cos(a) * (o.r || 0.1), y: y + (artRnd() - 0.5) * 0.3, z: z + Math.sin(a) * (o.r || 0.1), vx: Math.cos(a) * sp + (o.dx || 0), vy: (o.up === undefined ? 3 : o.up) * (0.5 + artRnd() * 0.8), vz: Math.sin(a) * sp + (o.dz || 0), g: o.g === undefined ? 11 : o.g, s: (o.s || 0.2) * (0.6 + artRnd() * 0.8), gr: o.gr || 0, rot: artRnd() * 6.28, vr: (artRnd() - 0.5) * (o.vr === undefined ? 14 : o.vr), k: k, l: life, L: life, c: [_c.r * v, _c.g * v, _c.b * v], drag: o.drag || 0, st: o.st || 1, al: o.al || 1 }); }
  }
  function streaks(x, y, z, hex, n, sp, s) { _c.setHex(hex); for (var i = 0; i < n; i++) { var a = artRnd() * 6.283, q = sp * (0.6 + artRnd() * 0.7), vx = Math.cos(a) * q, vz = Math.sin(a) * q, L = 0.16 + artRnd() * 0.12, sx = (vx - vz) * 0.7071, sy = -(vx + vz) * 0.7071 * 0.633; spawn({ x: x, y: y, z: z, vx: vx, vy: 0, vz: vz, g: 0, s: (s || 0.16), gr: 0, rot: Math.atan2(sy, sx), vr: 0, k: 3, l: L, L: L, c: [_c.r, _c.g, _c.b], drag: 5, st: 6 + artRnd() * 4, al: 1 }); } }
  function updParticles(dt) {
    var i, n = 0; for (i = P.length - 1; i >= 0; i--) { var p = P[i]; p.l -= dt; if (p.l <= 0) { P.splice(i, 1); continue; } p.vy -= p.g * dt; if (p.drag) { var d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy *= d; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.06 && p.g > 0) { p.y = 0.06; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; p.vr *= 0.5; } p.rot += p.vr * dt; p.s += p.gr * dt; }
    for (i = 0; i < P.length; i++) { p = P[i]; var t = p.l / p.L; pi.iA.setXYZW(n, p.x, p.y, p.z, p.k === 2 ? p.s : p.s * Math.min(1, t * 2.4)); pi.iB.setXYZW(n, p.rot, p.k, p.al * (p.k === 2 ? Math.min(1, t * 1.8) : 1), p.st); pi.iC.setXYZ(n, p.c[0], p.c[1], p.c[2]); n++; }
    pi.g.instanceCount = n; pi.iA.needsUpdate = pi.iB.needsUpdate = pi.iC.needsUpdate = true;
  }

  // Zemin lekeleri: temas gölgesi + kalıcı kül/kan izi (halka tampon)
  var gi = instanced(MAXG, [['iA', 4], ['iB', 4]]), gn = 0, gmarks = [];
  var gm = mesh(gi.g, overlayBlend(new THREE.ShaderMaterial({ uniforms: { uGrain: U.uGrain, uRev: U.uRev, uWorld: U.uWorld }, vertexShader:
    'attribute vec4 iA,iB; varying vec2 v; varying vec4 b; varying float rv; uniform sampler2D uRev; uniform float uWorld; void main(){ v=position.xy*2.; b=iB; rv=texture2D(uRev,(iA.xz/2.+.5)/uWorld).r; float s=sin(iB.x),k=cos(iB.x); vec2 q=vec2(position.x*k-position.y*s,position.x*s+position.y*k)*iA.w; gl_Position=projectionMatrix*viewMatrix*vec4(iA.x+q.x,iA.y,iA.z+q.y,1.); }',
    fragmentShader: 'varying vec2 v; varying vec4 b; varying float rv; uniform sampler2D uGrain; void main(){ float r=length(v); if(b.y<.5){ float a=smoothstep(1.,.35,r)*b.z; gl_FragColor=vec4(vec3(.03,.024,.045)*a,a); return; } vec4 g=texture2D(uGrain,v*.16+b.x); float e=r+(g.r-.5)*1.5+(g.g-.5)*.5; if(e>.72) discard; float a=b.z*rv*(e>.6?.6:.9); vec3 c=b.y<1.5?vec3(.045,.040,.036):vec3(.022,.010,.008); gl_FragColor=vec4(c*a,a); }' })), 2);
  function mark(x, z, s, kind) { gmarks.push([x, z, s, kind, artRnd() * 6.28]); if (gmarks.length > MAXG - SHADOWS) gmarks.shift(); }
  function updMarks() {
    var n = 0, i; function sh(x, z, s, a) { if (n < SHADOWS) { gi.iA.setXYZW(n, x, 0.036, z, s); gi.iB.setXYZW(n, 0, 0, a, 0); n++; } }
    sh(player.x, player.z, 1.7, 0.75); for (i = 0; i < state.enemies.length; i++) { var e = state.enemies[i]; if (e.mesh.visible) sh(e.x, e.z, e.isBoss ? 4.0 : e.type === 'bloat_zombie' ? 2.0 : 1.5, 0.7); }
    for (i = 0; i < state.tools.length && n < SHADOWS; i++) sh(state.tools[i].x, state.tools[i].z, 0.9, 0.5);
    for (i = 0; i < state.barrels.length && n < SHADOWS; i++) { var b = state.barrels[i]; if (Math.abs(b.x - player.x) < 14 && Math.abs(b.z - player.z) < 14) sh(b.x, b.z, 1.4, 0.6); }
    for (i = 0; i < state.pillars.length && n < SHADOWS; i++) { b = state.pillars[i]; if (Math.abs(b.x - player.x) < 14 && Math.abs(b.z - player.z) < 14) sh(b.x, b.z, 2.3, 0.7); }
    for (i = 0; i < gmarks.length; i++) { var m = gmarks[i]; gi.iA.setXYZW(n, m[0], 0.034, m[1], m[2]); gi.iB.setXYZW(n, m[4], m[3], 1, 0); n++; }
    gi.g.instanceCount = n; gi.iA.needsUpdate = gi.iB.needsUpdate = true;
  }

  // Karanlıktaki gözler: ışığın bittiği yerden bakar. Yaklaşanı vurmadan önce ele veren ilk işaret budur.
  var EYES = { rag_runner: [0.048, 0.040], crawler: [0.055, 0.046], lid_bearer: [0.055, 0.044], mourner: [0.050, 0.036], skeleton_warrior: [0.055, 0.044], crypt_warden: [0.088, 0.062], bone_archer: [0, 0.052] }, ei = instanced(24, [['iA', 4], ['iB', 4]]), eyeV = new THREE.Vector3();
  var em = mesh(ei.g, overlayBlend(new THREE.ShaderMaterial({ vertexShader:
    'attribute vec4 iA,iB; varying vec2 v; varying vec4 b; void main(){ b=iB; v=position.xy*2.; vec3 R=vec3(.7071,0.,-.7071),Up=vec3(-.4475,.7743,-.4475); gl_Position=projectionMatrix*viewMatrix*vec4(iA.xyz+vec3(.219,.253,.219)+(R*position.x*2.+Up*position.y)*iA.w,1.); }', // kameraya biraz yakın: kendi başının arkasında kalmasın
    fragmentShader: 'varying vec2 v; varying vec4 b; void main(){ vec2 p=vec2(abs(v.x)*2.-b.x,v.y); float d=length(p*vec2(1.,1.25)); float a=(1.-smoothstep(b.y*.55,b.y,d))+.30*pow(max(0.,1.-d/.9),3.); a*=b.z; if(a<.01) discard; vec3 c=mix(vec3(.86,.88,.74),vec3(1.,.20,.07),b.w); gl_FragColor=vec4(c*a,a); }' })), 8);
  function updEyes() {
    var n = 0, R = U.uTorch.value.w;
    for (var i = 0; i < state.enemies.length && n < 24; i++) {
      var e = state.enemies[i], k = EYES[e.isBoss ? 'crypt_warden' : e.type]; if (!k || !e.mesh.visible || e.dead) continue;
      var d = Math.hypot(e.x - player.x, e.z - player.z), rg = e.mesh.userData.rig, al = Math.min(1, Math.max(0, d / R - 0.62) * 3.4); if (al <= 0) continue;
      if (e.type === 'bone_archer') { // gözü yok: seni duyunca okunun ucu için için yanar
        eyeV.set(0, 0, 0.5); rg.p.bow.updateWorldMatrix(true, false); rg.p.bow.localToWorld(eyeV); al *= (e.near || 0) * (0.72 + 0.28 * rg.mat.uniforms.uEm.value);
        if (al > 0.02) { ei.iA.setXYZW(n, eyeV.x, eyeV.y, eyeV.z, 0.40); ei.iB.setXYZW(n, 0, k[1] * 5, al, 0.8); n++; } continue;
      }
      var ph = (artRndPhase(e) + U.uT.value * 0.19) % 1; if (ph < 0.035) continue; // arada kırpar
      eyeV.set(0, 0.16, 0.16); rg.p.head.updateWorldMatrix(true, false); rg.p.head.localToWorld(eyeV);
      var sz = e.isBoss ? 0.62 : e.elite ? 0.54 : 0.40; ei.iA.setXYZW(n, eyeV.x, eyeV.y, eyeV.z, sz); ei.iB.setXYZW(n, k[0] * 2 / sz, k[1] * 2 / sz, al, rg.mat.uniforms.uHeat.value); n++;
    }
    ei.g.instanceCount = n; ei.iA.needsUpdate = ei.iB.needsUpdate = true;
  }
  function artRndPhase(e) { return (e.mesh.id * 0.37) % 1; }

  // Havada süzülen kül ve köz: tamamen gölgelendiricide
  var AMB = 110, ai = instanced(AMB, [['iA', 4]]); for (var i0 = 0; i0 < AMB; i0++) ai.iA.setXYZW(i0, artRnd() * 24, artRnd() * 6, artRnd() * 24, artRnd()); ai.g.instanceCount = AMB;
  var am = mesh(ai.g, overlayBlend(new THREE.ShaderMaterial({ uniforms: { uT: U.uT, uHero: U.uHero }, vertexShader:
    'attribute vec4 iA; uniform float uT; uniform vec3 uHero; varying vec2 v; varying float e; varying float lit; void main(){ v=position.xy*2.; float h=step(.93,iA.w); vec3 p=iA.xyz+vec3(sin(uT*.7+iA.w*40.)*.6+uT*.25,mix(-uT*.32,uT*.8,h)*(.6+iA.w*.6),cos(uT*.6+iA.w*31.)*.6-uT*.12); vec3 o=uHero-vec3(12.,0.,12.); p.xz=mod(p.xz-o.xz,24.)+o.xz; p.y=mod(p.y,6.); e=h*(.55+.45*sin(uT*8.+iA.w*50.)); float fade=smoothstep(0.,.8,p.y)*smoothstep(6.,4.4,p.y); e=h*(.55+.45*sin(uT*8.+iA.w*50.)); lit=1.-smoothstep(1.2,5.6,length(p-uHero-vec3(0.,1.,0.))); vec3 R=vec3(.7071,0.,-.7071),Up=vec3(-.4475,.7743,-.4475); float r=uT*(1.+iA.w*2.)+iA.w*20.; vec2 q=vec2(position.x*cos(r)-position.y*sin(r),position.x*sin(r)+position.y*cos(r)); gl_Position=projectionMatrix*viewMatrix*vec4(p+(R*q.x+Up*q.y)*mix(.035+.035*iA.w,.05,h)*fade,1.); }',
    fragmentShader: 'varying vec2 v; varying float e; varying float lit; void main(){ float d=length(v); if(d>.9) discard; vec3 c=e>.01?vec3(1.,.46,.12)*(.6+e):vec3(.62,.50,.38); float a=(e>.01?.9:.34)*lit*smoothstep(.9,.4,d); gl_FragColor=vec4(c*a,a*.6); }' })), 9);

  // Fırça izi gibi kılıç savrulması
  var ring = new THREE.PlaneGeometry(2, 2); ring.rotateX(-Math.PI / 2);
  function areaMat(frag) { return overlayBlend(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uP: { value: 0 }, uC: { value: new THREE.Color() }, uC2: { value: new THREE.Color(0xfff0d0) }, uK: { value: 0 }, uGrain: U.uGrain, uT: U.uT }, vertexShader: 'varying vec2 v; void main(){ v=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uP,uK,uT; uniform vec3 uC,uC2; uniform sampler2D uGrain;\n' + frag })); }
  var SLASH = 'void main(){ float r=length(v); float a=atan(v.x,v.y); float n=texture2D(uGrain,vec2(a*.35+uK,r*1.8)).r; float n2=texture2D(uGrain,vec2(a*.12+uK,r*4.5)).g; float s=(a+2.1)/4.2; float head=uP*1.55; float w=smoothstep(0.,.35,head-s)*(1.-smoothstep(.35,.95,head-s)); if(s<0.||s>1.||s>head) discard; float th=.40*sin(s*3.14159)*(.35+.65*w)+.015; float o=.97-(1.-s)*.05; float e=(r-(o-th))/th; if(e<0.||r>o||e<(n2-.35)*1.25*(1.-w*.55)+uP*.45) discard; float al=(1.-smoothstep(.62,1.,uP)); vec3 c=mix(uC*.30,uC*.95,smoothstep(.35,1.,e)); al*=.30+.55*smoothstep(.2,1.,e); gl_FragColor=vec4(c*al,al*.6); }';
  // Tehlike: yerden kızaran çatlak halka; içi dolunca darbe iner. Karanlıkta kendi ışığıyla okunur.
  var DANGER = 'void main(){ float r=length(v); if(r>1.) discard; vec4 n=texture2D(uGrain,v*.42+uK), n2=texture2D(uGrain,v*1.1-uK); float j=(n.r-.5)*.10; float edge=smoothstep(.885+j,.925+j,r)*(1.-smoothstep(.965,1.,r))*(.75+.5*n2.r); float fill=smoothstep(uP+.02,uP-.05,r+j); float vein=1.-smoothstep(.0,.16,n.b); float a=max(edge,fill*(.22+.62*vein)); a=max(a,.10)*smoothstep(0.,.08,uP); vec3 c=mix(uC*vec3(.55,.30,.25),vec3(1.,.42,.14),max(edge*.55,vein*fill*.8)); float fr=smoothstep(uP-.09,uP,r)*fill; c+=vec3(.5,.18,.05)*fr; gl_FragColor=vec4(c*a,a*.9); }';
  var WAVE = 'void main(){ float r=length(v); float f=1.-pow(1.-uP,2.6); vec4 n=texture2D(uGrain,v*.35+uK); float d=f*.98-r+(n.r-.5)*.09; if(d<0.||r>1.) discard; float th=.34*(1.-uP)+.02; float b=1.-d/th; if(b<n.g*.7) discard; float al=1.-smoothstep(.35,1.,uP); vec3 c=mix(uC*.5,uC2,smoothstep(.6,1.,b)); gl_FragColor=vec4(c*al*b*.8,al*.45*b); }';
  // Nişan çizgisi: okçunun ve gardiyan kürelerinin gideceği yol
  var AIM = 'void main(){ float y=v.y*.5+.5; vec4 n=texture2D(uGrain,vec2(v.x*.06,y*.55)+uK); float x=abs(v.x+(n.r-.5)*.55); float fill=smoothstep(y-.02,y+.04,uP*1.08); float core=1.-smoothstep(.05,.24,x); float halo=1.-smoothstep(.10,1.,abs(v.x)); float a=core*(.45+.5*fill)+halo*halo*(.20+.34*fill); a*=smoothstep(1.,.72,y)*smoothstep(0.,.05,y)*smoothstep(0.,.10,uP); vec3 c=mix(uC*vec3(.80,.32,.26),vec3(1.,.42,.14),core*fill); gl_FragColor=vec4(c*a,a*.85); }';
  var pools = { slash: [], danger: [], wave: [], aim: [] }, SRC = { slash: SLASH, danger: DANGER, wave: WAVE, aim: AIM }, live = [];
  function area(kind, x, y, z, R, dur, hex, ry, follow) {
    var m = pools[kind].pop(); if (!m) { m = new THREE.Mesh(ring, areaMat(SRC[kind])); m.renderOrder = kind === 'danger' || kind === 'aim' ? 3 : 7; m.frustumCulled = false; }
    m.position.set(x, y, z); m.rotation.set(0, ry || 0, 0); m.scale.set(R, 1, R); var u = m.material.uniforms; u.uC.value.setHex(hex); u.uC2.value.setHex(0xfff0d0); u.uP.value = 0; u.uK.value = artRnd() * 6; worldGroup.add(m); var o = { m: m, k: kind, l: dur, L: dur, f: follow }; live.push(o); return o;
  }
  function updAreas(dt) { for (var i = live.length - 1; i >= 0; i--) { var o = live[i]; o.l -= dt; o.m.material.uniforms.uP.value = Math.min(1, 1 - o.l / o.L); if (o.f) { o.m.position.x = player.x; o.m.position.z = player.z; } if (o.l <= 0) { worldGroup.remove(o.m); pools[o.k].push(o.m); live.splice(i, 1); } } }

  // Geçici ışıklar
  var flashes = []; function flash(x, y, z, r, hex, k, dur) { var c = new THREE.Color(hex); flashes.push({ x: x, y: y, z: z, r: r, c: c, k: k, l: dur, L: dur }); }
  var ghosts = []; // küle dönen bedenler
  function crumble(e) {
    var m = e.mesh, u = m.userData.ownMat.uniforms; var rg = m.userData.rig, away = Math.atan2(e.x - player.x, e.z - player.z) - m.rotation.y, L0 = e.isBoss ? 2.3 : 1.25, bits = [];
    Object.keys(rg.p).forEach(function (n) { if (n === 'root' || n === 'body') return; var o = rg.p[n], b = e.isBoss, k = b ? 0.35 : n === 'torso' ? 0.6 : 1, sp = (b ? 1.4 : 2.3) * k * (0.6 + artRnd() * 0.8), a = away + (artRnd() - 0.5) * (b ? 6 : 2.2); bits.push({ o: o, vx: Math.sin(a) * sp, vy: (b ? 1.2 : 2.6 + artRnd() * 2.2) * k, vz: Math.cos(a) * sp, rx: (artRnd() - 0.5) * 13 * k, rz: (artRnd() - 0.5) * 11 * k, y0: o.position.y, top: n === 'torso' || n === 'legL' || n === 'legR' }); });
    ghosts.push({ m: m, u: u, l: L0, L: L0, boss: e.isBoss, x: e.x, z: e.z, bits: bits }); m.visible = true; u.uFlash.value = 0.9;
    var s = e.isBoss ? 3.2 : 1.5; mark(e.x, e.z, s * 1.25, 1); mark(e.x + 0.3, e.z - 0.2, s * 0.7, 2);
    burst(e.x, 0.9, e.z, e.type === 'bloat_zombie' ? 0x7d5a45 : PAL.bone, e.isBoss ? 26 : 8, { sp: 3.2, s: e.isBoss ? 0.34 : 0.22, life: 0.8 }); burst(e.x, 0.8, e.z, PAL.ash, e.isBoss ? 14 : 5, { kind: 2, sp: 1.2, up: 1.4, g: 0, s: 0.6, gr: 0.9, life: 0.8, drag: 2, vr: 1.5, al: 0.8 }); burst(e.x, 1.0, e.z, PAL.ember, e.isBoss ? 26 : 3, { kind: 0, sp: 1.4, up: 2.6, g: -1.2, s: 0.09, life: 1.0, drag: 1 });
    flash(e.x, 1.2, e.z, e.isBoss ? 12 : 5, e.type === 'bloat_zombie' ? PAL.ember : 0x6a4a2a, 0.7, 0.3);
  }
  function updGhosts(dt) { for (var i = ghosts.length - 1; i >= 0; i--) { var g = ghosts[i]; g.l -= dt; var t = 1 - g.l / g.L; g.u.uDis.value = Math.max(0.01, t < 0.28 ? 0.01 : (t - 0.28) / 0.72); g.u.uFlash.value = Math.max(0, g.u.uFlash.value - dt * 6); for (var b = 0; b < g.bits.length; b++) { var w = g.bits[b], o = w.o; if (g.boss && t < 0.3) { o.position.x += (artRnd() - 0.5) * 0.03; continue; } w.vy -= 12 * dt; o.position.x += w.vx * dt; o.position.y += w.vy * dt; o.position.z += w.vz * dt; o.rotation.x += w.rx * dt; o.rotation.z += w.rz * dt; var fl = w.top ? (g.boss ? 0.25 : 0.14) : -0.62; if (o.position.y < fl && w.vy < 0) { o.position.y = fl; w.vy *= -0.32; w.vx *= 0.55; w.vz *= 0.55; w.rx *= 0.4; w.rz *= 0.4; } } if (g.boss && artRnd() < 0.5) burst(g.x + (artRnd() - .5) * 1.6, artRnd() * 3, g.z + (artRnd() - .5) * 1.6, PAL.ember, 1, { kind: 0, sp: 0.6, up: 2.5, g: -1, s: 0.1, life: 0.9 }); if (g.l <= 0) { worldGroup.remove(g.m); g.m.userData.ownMat.dispose(); ghosts.splice(i, 1); } } }

  function lightsUpdate(dt) {
    var L = [], i; for (i = flashes.length - 1; i >= 0; i--) { var f = flashes[i]; f.l -= dt; if (f.l <= 0) { flashes.splice(i, 1); continue; } L.push([-5, f.x, f.y, f.z, f.r, f.c, f.k * f.l / f.L]); }
    function add(o, x, z, k) { if (o) { var d = Math.hypot(x - player.x, z - player.z); if (d < 26) L.push([d, x + o.x, o.y, z + o.z, o.r, o.c, k]); } }
    for (i = 0; i < state.enemies.length; i++) { var e = state.enemies[i]; if (e.mesh.visible) add(e.mesh.userData.light, e.x, e.z, 1); }
    for (i = 0; i < state.shrines.length; i++) if (!state.shrines[i].used) add(state.shrines[i].mesh.userData.light, state.shrines[i].x, state.shrines[i].z, 0.85 + 0.15 * Math.sin(U.uT.value * 2));
    for (i = 0; i < state.tools.length; i++) add(state.tools[i].mesh.userData.light, state.tools[i].x, state.tools[i].z, 1.6);
    if (player.held && player.held.id === 'candle') L.push([0, player.x, 1.6, player.z, 7, CANDLE_LIGHT, 1.3]);
    if (state.stairs) add(state.stairs.mesh.userData.light, state.stairs.x, state.stairs.z, 1.1);
    for (i = 0; i < state.projectiles.length; i++) { var p = state.projectiles[i]; if (p.mesh.userData.light) L.push([2, p.x, 1.1, p.z, p.mesh.userData.light.r, p.mesh.userData.light.c, 0.8]); }
    for (i = 0; i < state.loots.length; i++) if (state.loots[i].mesh.visible) add(state.loots[i].mesh.userData.light, state.loots[i].x, state.loots[i].z, 0.7);
    L.sort(function (a, b) { return a[0] - b[0]; });
    for (i = 0; i < DYN; i++) { var q = L[i]; if (q) { U.uDP.value[i].set(q[1], q[2], q[3], q[4]); U.uDC.value[i].set(q[5].r * q[6], q[5].g * q[6], q[5].b * q[6]); } else { U.uDP.value[i].w = 0.001; U.uDC.value[i].set(0, 0, 0); } }
  }
  return {
    burst: burst, streaks: streaks, mark: mark, area: area, flash: flash, crumble: crumble, spawn: spawn,
    attach: function () { worldGroup.add(pm); worldGroup.add(gm); worldGroup.add(am); worldGroup.add(em); }, meshes: [pm, gm, am, em],
    clear: function () { P.length = 0; gmarks.length = 0; flashes.length = 0; live.forEach(function (o) { pools[o.k].push(o.m); }); live.length = 0; ghosts.forEach(function (g) { g.m.userData.ownMat.dispose(); }); ghosts.length = 0; },
    update: function (dt) { updParticles(dt); updMarks(); updEyes(); updAreas(dt); updGhosts(dt); lightsUpdate(dt); }
  };
})();

/* ---------- Mermiler ---------- */
var CANDLE_LIGHT = new THREE.Color(1.0, 0.55, 0.22), candleTip = new THREE.Vector3();
var glowMat = inkMaterial({ body: true, rim: 0 });
function buildProjectile(kind, vx, vz) {
  var m = new THREE.Mesh(geo('pr_' + kind, function (S) {
    if (kind === 'bolt') { S.add(new THREE.OctahedronGeometry(0.2, 0), PAL.emberLt, mat4(0, 0, 0, 0, 0, 0, 0.9, 0.9, 1.7), { e: 1, k: 2 }); S.add(new THREE.ConeGeometry(0.17, 0.7, 5), PAL.ember, mat4(0, 0, -0.45, -Math.PI / 2), { e: 1, k: 2 }); }
    else if (kind === 'arrow') { S.add(cyl(0.028, 0.028, 0.95, 5), PAL.bone, mat4(0, 0, -0.1, Math.PI / 2), { k: 2, e: 0.5 }); S.add(new THREE.ConeGeometry(0.1, 0.34, 4), 0xff7a28, mat4(0, 0, 0.48, Math.PI / 2, 0, 0, 0.7, 1, 0.7), { e: 1, k: 2 });[0, 1.57].forEach(function (r) { S.add(chip(0.26, 0.02, 0.26, 0.005, S.rnd, 0), PAL.boneDk, mat4(0, 0, -0.5, 0, 0, r), { k: 2 }); }); }
    else if (kind === 'shaft') { S.add(cyl(0.030, 0.030, 1.05, 5), PAL.bone, mat4(0, 0, -0.04, Math.PI / 2), { k: 2 }); S.add(new THREE.ConeGeometry(0.07, 0.22, 4), PAL.steel, mat4(0, 0, 0.55, Math.PI / 2), { k: 1 }); [0, 1.57].forEach(function (r) { S.add(chip(0.22, 0.018, 0.22, 0.004, S.rnd, 0), 0x4a4036, mat4(0, 0, -0.50, 0, 0, r), { k: 2 }); }); }
    else if (kind === 'quarrel') { S.add(cyl(0.034, 0.038, 0.62, 5), PAL.woodDk, mat4(0, 0, -0.02, Math.PI / 2), { k: 2 }); S.add(new THREE.ConeGeometry(0.08, 0.20, 4), PAL.steel, mat4(0, 0, 0.36, Math.PI / 2), { k: 1 }); S.add(chip(0.12, 0.018, 0.12, 0.004, S.rnd, 0), PAL.boneDk, mat4(0, 0, -0.30), { k: 2 }); }
    else { S.add(lump(0.21, 1, 1, 1, 0.14, null, 9), 0xa8200c, null, { e: 0.9, k: 2 }); S.add(lump(0.13, 1, 1, 1, 0.1, null, 7), 0xffc890, mat4(0, 0.05, 0.05), { e: 1, k: 2 }); }
  }), glowMat);
  m.rotation.y = Math.atan2(vx, vz); m.userData.kind = kind; if (kind === 'bolt') m.userData.light = { r: 5.5, c: new THREE.Color(1.0, 0.5, 0.16) }; if (kind === 'arrow') m.userData.light = { r: 3.4, c: new THREE.Color(0.85, 0.28, 0.06) };
  return m;
}
function trailProjectile(p, dt) {
  if (p.barrel) { flyBarrel(p); return; }
  var k = p.mesh.userData.kind; if (k === 'orb') { p.mesh.rotation.z += dt * 7; }
  if (k !== 'shaft' && k !== 'quarrel' && artRnd() < dt * (k === 'bolt' ? 60 : 32)) FX.burst(p.x, 1.1, p.z, k === 'orb' ? PAL.vermil : PAL.ember, 1, { kind: 0, sp: 0.4, up: 0.4, g: -0.6, s: k === 'bolt' ? 0.17 : 0.11, life: 0.35 });
}

/* ---------- Ganimet ---------- */
var beamGeo = new THREE.PlaneGeometry(1, 1), beamMats = {}, glyphMats = {}, glyphGeo = new THREE.PlaneGeometry(1.7, 1.7);
function beamMat(hex, k) {
  return beamMats[hex] || (beamMats[hex] = overlayBlend(new THREE.ShaderMaterial({ uniforms: { uT: U.uT, c: { value: new THREE.Color(hex) }, k: { value: k } }, vertexShader: 'varying vec2 v; void main(){ v=uv; vec3 o=(modelMatrix*vec4(0.,0.,0.,1.)).xyz; vec3 R=vec3(.7071,0.,-.7071); gl_Position=projectionMatrix*viewMatrix*vec4(o+R*position.x*.62+vec3(0.,1.,0.)*(position.y+.5)*3.4*' + k.toFixed(2) + ',1.); }', fragmentShader: 'varying vec2 v; uniform vec3 c; uniform float uT,k; void main(){ float x=abs(v.x-.5)*2.; float w=.34; float a=(1.-smoothstep(0.,w,x))*pow(1.-v.y,2.2)*k*.7; float b=(1.-smoothstep(.02,.07,x))*pow(1.-v.y,1.6)*.6; vec3 o=c*a*.55+mix(c,vec3(1.),.6)*b*.8*k; gl_FragColor=vec4(o,max(a*.35,b*.5)); }' })));
}
function glyphMat(hex) {
  return glyphMats[hex] || (glyphMats[hex] = overlayBlend(new THREE.ShaderMaterial({ uniforms: { uT: U.uT, c: { value: new THREE.Color(hex) } }, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform vec3 c; uniform float uT; void main(){ float r=length(v), a=atan(v.y,v.x); float br=.45+.55*smoothstep(-.35,.25,sin(a*5.+1.)+sin(a*11.)*.6); float o=(1.-smoothstep(.0,.035,abs(r-.62-.012*sin(a*7.))))*.62*br+smoothstep(.66,.0,r)*.20*(.8+.2*sin(uT*2.)); gl_FragColor=vec4(c*o,o*.6); }' })));
}
var glowTex = (function () {
  var c = document.createElement('canvas'), g, grd; c.width = c.height = 64; g = c.getContext('2d');
  grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.28, 'rgba(255,255,255,0.32)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  var t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
})();
var glowMats = {};
function glowSprite(hex, scale, opacity) {
  var key = hex + ':' + opacity, m = glowMats[key] || (glowMats[key] = new THREE.SpriteMaterial({ map: glowTex, color: hex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: opacity }));
  var s = new THREE.Sprite(m); s.scale.setScalar(scale); s.renderOrder = 6; return s;
}
var lanternGlow = null;
function buildLootMesh(item, hex) {
  var g = new THREE.Group(), inner = new THREE.Group(), rare = item.rarity === 'rare', m = rare || item.rarity === 'magic' ? 1 : 0.6;
  var it = new THREE.Mesh(item.slot === 'weapon' ? weaponGeo(item.weaponSlot, item.rarity, item.kind) : geo('ring_' + item.rarity, function (S) { S.add(new THREE.TorusGeometry(0.26, 0.055, 6, 14), PAL.gold, null, { k: 1 }); S.add(new THREE.OctahedronGeometry(0.15, 0), hex, mat4(0, 0.33, 0, 0, 0, 0, 1, 1.15, 1), { e: 0.7, k: 4 }); }), glowMat);
  if (item.slot === 'weapon') { var bowish = item.kind === 'bow' || item.kind === 'crossbow'; it.scale.setScalar(item.kind === 'mace' ? 1.18 : bowish ? 0.72 : 0.85); it.position.y = bowish ? -0.05 : -0.35; it.rotation.z = item.kind === 'mace' ? 0.08 : bowish ? 0.15 : 0.35; if (item.kind === 'mace') it.rotation.y = 0.7; if (bowish) it.rotation.y = 0.9; } inner.position.y = 0.85; inner.add(it); inner.name = 'item'; g.add(inner);
  var gl = new THREE.Mesh(glyphGeo, glyphMat(hex)); gl.rotation.x = -Math.PI / 2; gl.position.y = 0.045; gl.renderOrder = 3; g.add(gl);
  var b = new THREE.Mesh(beamGeo, beamMat(hex, m)); b.frustumCulled = false; b.renderOrder = 7; g.add(b);
  if (item.rarity !== 'common') { var glow = glowSprite(hex, rare ? 3.4 : 2.4, rare ? 0.72 : 0.5); glow.position.y = 0.95; g.add(glow); }
  g.userData.light = { x: 0, y: 0.7, z: 0, r: rare ? 4.5 : 3.2, c: new THREE.Color(hex).multiplyScalar(rare ? 0.9 : 0.55) }; return g;
}

/* ---------- Her karede ortak görsel güncelleme ---------- */
var heroBrazier = new THREE.Vector3(), flameHero = { x: 0, y: 0, z: 0, s: 0.92, c: 2 - 2, id: 0.3 }, flameHero2 = { x: 0, y: 0, z: 0, s: 0.5, c: 0, id: 0.7 };
var artT = 0, heroFx = { bash: 0, atkWas: 0 };
ART.frame = function (dt, torchRadius) {
  artT += dt; U.uT.value = artT; U.uHero.value.set(player.x, 0, player.z);
  if (player.mesh) {
    player.mesh.updateMatrixWorld(true); heroBrazier.set(0, -0.24, 0); player.mesh.userData.rig.p.lamp.localToWorld(heroBrazier);
    flameHero.x = heroBrazier.x; flameHero.y = heroBrazier.y - 0.02; flameHero.z = heroBrazier.z; flameHero.s = 0.24 * (1 - 0.35 * U.uFear.value * artRnd());
    if (!lanternGlow || !lanternGlow.parent) { lanternGlow = glowSprite(0xffb15a, 2.8, 0.7); worldGroup.add(lanternGlow); }
    lanternGlow.visible = player.mesh.visible && ART.heroLit !== false;
    lanternGlow.position.copy(heroBrazier);
  }
  // Alev huzursuzlanır: ışığın dışında biri yaklaştıkça fener titrer ve kısılır
  var REACH = (torchRadius || 14.5) * 0.61, threat = 0, wake = 0, q0;
  for (q0 = 0; q0 < state.enemies.length; q0++) { var en = state.enemies[q0], ed = Math.hypot(en.x - player.x, en.z - player.z); if (!en.mesh.visible || en.dead) continue; if (en === state.boss && ed < 13) wake = 1; if (ed > REACH * 0.55) threat = Math.max(threat, 1 - (ed - REACH * 0.55) / 9); }
  if (state.enemies.some(function (e) { return e.mesh.visible && !e.dead && Math.hypot(e.x - player.x, e.z - player.z) < 4.2; })) threat *= 0.25; // dövüşte ışık kısılmaz
  if (state.phase === 'menu') { threat = 0.25; wake = 0; } U.uFear.value += (Math.max(0, threat) - U.uFear.value) * Math.min(1, dt * 1.6);
  ART.awake = Math.min(1, Math.max(0, (ART.awake || 0) + (wake ? dt / 1.5 : 0))); U.uLMk.value = 1 - ART.awake;
  var F0 = U.uFear.value, gut = Math.max(0, Math.sin(artT * 7.3) * Math.sin(artT * 3.1 + 1) * Math.sin(artT * 1.13) - 0.25) * 1.3; // seyrek, ani dalgalanma
  U.uTorch.value.set(heroBrazier.x * 0.7 + player.x * 0.3, heroBrazier.z * 0.7 + player.z * 0.3, 1.45, REACH * (1 - 0.14 * F0 - 0.10 * gut * F0)); U.uFlick.value = (1 + Math.sin(artT * 11) * 0.03 + Math.sin(artT * 23.7) * 0.03) * (1 - (0.10 + 0.75 * gut) * F0);
  castPolar(U.uTorch.value.x, U.uTorch.value.y, Math.min(24, (torchRadius || 14.5) + 2)); updateReveal(dt);
  var lv = flames.live; lv.length = 0; if (player.mesh && player.mesh.visible && ART.heroLit !== false) { lv.push(flameHero); }
  var i, j; for (i = 0; i < state.shrines.length; i++) { var sh = state.shrines[i]; if (sh.used) continue; var f = sh.mesh.userData.flame; if (f) lv.push({ x: sh.x + f.x, y: f.y, z: sh.z + f.z, s: f.s, c: f.c, id: 0.21 }); }
  for (i = 0; i < state.tools.length; i++) for (j = 0; j < 3; j++) lv.push({ x: state.tools[i].x + CANDLE_TIPS[j][0], y: CANDLE_TIPS[j][1] - 0.02, z: state.tools[i].z, s: 0.22, c: 0, id: j * 0.31 + 0.12 });
  if (player.held && player.held.id === 'candle' && player.mesh) for (j = 0; j < 3; j++) { candleTip.set(0, CANDLE_TIPS[j][1] - 0.52, CANDLE_TIPS[j][0]); player.weaponGroup.localToWorld(candleTip); lv.push({ x: candleTip.x, y: candleTip.y, z: candleTip.z, s: 0.26, c: 0, id: j * 0.31 + 0.12 }); }
  if (state.stairs) for (j = 0; j < 4; j++) { f = state.stairs.mesh.userData.flames[j]; lv.push({ x: state.stairs.x + f.x, y: f.y, z: state.stairs.z + f.z, s: f.s, c: 1, id: j * 0.23 + 0.1 }); }
  for (i = 0; i < state.enemies.length; i++) { var e = state.enemies[i]; if (e.burnTimer > 0 && e.mesh.visible) lv.push({ x: e.x, y: 0.9, z: e.z, s: 1.1, c: 0, id: 0.4 + i * 0.07 }); }
  for (i = 0; i < state.hazards.length; i++) { var h = state.hazards[i]; for (j = 0; j < 5; j++) lv.push({ x: h.x + Math.cos(j * 1.257 + i) * 0.62, y: 0.02, z: h.z + Math.sin(j * 1.257 + i) * 0.62, s: 0.72 * Math.min(1, h.life * 2), c: 0, id: j * 0.17 + 0.05 }); }
  for (i = 0; i < state.traps.length; i++) { var em = state.traps[i]; if (em.kind === 'ember') for (j = 0; j < 4; j++) lv.push({ x: em.x + Math.cos(j * 1.57 + i) * em.r * 0.35, y: 0.03, z: em.z + Math.sin(j * 1.57 + i) * em.r * 0.35, s: 0.34, c: 0, id: j * 0.19 + 0.08 }); }
  flames.flush(); FX.update(dt);
};

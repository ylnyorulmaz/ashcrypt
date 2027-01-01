'use strict';

/* =========================================================
   2. SES: kodla sentezlenen efektler, ortam ve tehlikeye göre değişen müzik
   ========================================================= */
var AudioSys = (function () {
  /* ---- Sentez: bütün sesler burada, kodla üretilir. Dış kayıt yok. ---- */
  var SR = 32000, TAU = Math.PI * 2, rs = 7;
  var ms = Date.now() >>> 0; function mr() { ms = (ms * 1664525 + 1013904223) >>> 0; return ms / 4294967296; } // oyunun Math.random sırasını bozmaz
  function rnd() { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; }
  function rr(a, b) { return a + (b - a) * rnd(); }
  function buf(sec) { return new Float32Array(Math.ceil(sec * SR)); }
  function mix(out, src, at, g) { var o = Math.round((at || 0) * SR), n = Math.min(src.length, out.length - o); g = g === undefined ? 1 : g; for (var i = 0; i < n; i++) out[o + i] += src[i] * g; return out; }
  // Gürültü, durum değişkenli süzgeç: f(t) sabit ya da fonksiyon; m: 0 alçak, 1 bant, 2 yüksek
  function noise(sec) { var b = buf(sec); for (var i = 0; i < b.length; i++) b[i] = rnd() * 2 - 1; return b; }
  function filt(b, f, q, m) {
    var lo = 0, bd = 0, k = 1 / (q || 0.8), fn = typeof f === 'function', g = 0, a1 = 0, a2 = 0, a3 = 0;
    for (var i = 0; i < b.length; i++) {
      if (i % 32 === 0 && (fn || i === 0)) { g = Math.tan(Math.PI * Math.min(0.45, (fn ? f(i / SR) : f) / SR)); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
      var v3 = b[i] - lo, v1 = a1 * bd + a2 * v3, v2 = lo + a2 * bd + a3 * v3; bd = 2 * v1 - bd; lo = 2 * v2 - lo;
      b[i] = m === 1 ? v1 * k : m === 2 ? b[i] - k * v1 - v2 : v2;
    }
    return b;
  }
  function shape(b, e) { for (var i = 0; i < b.length; i++) b[i] *= e(i / SR); return b; }
  function perc(a, d) { return function (t) { return (t < a ? t / a : 1) * Math.exp(-Math.max(0, t - a) / d); }; }
  function bell(len, p) { return function (t) { var x = t / len; return x >= 1 ? 0 : Math.pow(Math.sin(Math.PI * Math.pow(x, p || 0.7)), 1.5); }; }
  // Sönümlü kipler: kemik, taş, maden, çini
  function modal(sec, F, det, bright) {
    var b = buf(sec); F.forEach(function (m) {
      var f = m[0] * (1 + rr(-1, 1) * (det || 0.02)); if (f > SR * 0.46) return; var w = TAU * f / SR, d = Math.exp(-1 / (m[2] * SR)), c = 2 * Math.cos(w) * d, d2 = d * d, y1 = 0, y2 = -Math.sin(w) * m[1] * (bright || 1);
      for (var i = 0; i < b.length; i++) { var y = c * y1 - d2 * y2; y2 = y1; y1 = y; b[i] += y; }
    });
    for (var i = 0; i < 24 && i < b.length; i++) b[i] *= i / 24; return b;
  }
  function thump(sec, f0, f1, d, k) { var b = buf(sec), p = 0; for (var i = 0; i < b.length; i++) { var t = i / SR; p += TAU * (f1 + (f0 - f1) * Math.exp(-t / (k || 0.03))) / SR; b[i] = Math.sin(p) * Math.exp(-t / d) * Math.min(1, t * 700); } return b; }
  function pluck(sec, f, damp, body) { // Karplus-Strong: gergin tel
    var b = buf(sec), N = SR / f, n = Math.floor(N), line = new Float32Array(n), i, lp = 0; for (i = 0; i < n; i++) { lp += ((rnd() * 2 - 1) - lp) * 0.55; line[i] = lp * (i < n * 0.86 ? 1 : -0.6); }
    var k = 0, fr = N - n, pv = 0, ap = (1 - fr) / (1 + fr), ax = 0, ay = 0;
    for (i = 0; i < b.length; i++) { var x = line[k], y = (x * (1 - damp) + pv * damp) * 0.9975; pv = x; var z = ap * y + ax - ap * ay; ax = y; ay = z; line[k] = z; k = (k + 1) % n; b[i] = x; }
    if (body) mix(b, filt(shape(noise(0.03), perc(0.001, 0.008)), 1400, 1, 1), 0, body); return b;
  }
  function sat(b, g) { for (var i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * g); return b; }
  function norm(b, pk) { var m = 1e-6, i; for (i = 0; i < b.length; i++) if (Math.abs(b[i]) > m) m = Math.abs(b[i]); var g = pk / m, e = Math.min(b.length, 320); for (i = 0; i < b.length; i++) b[i] *= g; for (i = 0; i < e; i++) b[b.length - 1 - i] *= i / e; return b; }
  function whoosh(sec, f0, f1, f2, q, p) { return shape(filt(noise(sec), function (t) { var x = t / sec; return x < 0.45 ? f0 + (f1 - f0) * (x / 0.45) : f1 + (f2 - f1) * ((x - 0.45) / 0.55); }, q || 1.6, 1), bell(sec, p)); }
  function grains(sec, n, make, dens) { var b = buf(sec); for (var i = 0; i < n; i++) mix(b, make(i), Math.pow(rnd(), dens || 1.6) * (sec - 0.15), rr(0.3, 1)); return b; }
  function boneClick(k) { return modal(0.09, [[rr(700, 1000) * k, 1, 0.012], [rr(1500, 2100) * k, 0.7, 0.009], [rr(2700, 3500) * k, 0.4, 0.006]]); }
  function shard() { var f = rr(1500, 4200); return modal(0.14, [[f, 1, 0.022], [f * 1.63, 0.6, 0.014], [f * 2.41, 0.35, 0.009]]); }
  function coin(f) { return modal(0.42, [[f, 1, 0.09], [f * 1.48, 0.7, 0.07], [f * 2.09, 0.5, 0.04], [f * 2.71, 0.25, 0.02]], 0.004); }
  function crackle(sec, n) { return grains(sec, n, function () { return filt(shape(noise(0.02), perc(0.0004, rr(0.0012, 0.004))), rr(900, 4200), 1.2, 1); }, 1); }
  function reed(sec, f, vib, breath, env, forms) { // ney ve kemençe: harmonik toplam + nefes
    var b = buf(sec), H = forms, ph = 0; for (var i = 0; i < b.length; i++) { var t = i / SR, v = 1 + vib * Math.sin(TAU * 5.1 * t) * Math.min(1, t * 1.6) - 0.025 * Math.exp(-t * 14); ph += TAU * f * v / SR; var y = 0; for (var h = 0; h < H.length; h++) y += H[h] * Math.sin(ph * (h + 1)); b[i] = y; }
    if (breath) { var n = filt(noise(sec), f * 2.02, 5, 1); mix(b, n, 0, breath); mix(b, filt(noise(sec), 3200, 0.8, 1), 0, breath * 0.12); } return shape(b, env);
  }
  function sus(sec, a, r) { return function (t) { return Math.min(1, t / a) * Math.min(1, Math.max(0, (sec - t) / r)); }; }
  function loopify(b, x) { var n = Math.round(x * SR), L = b.length - n, o = new Float32Array(L); for (var i = 0; i < L; i++) o[i] = b[i]; for (i = 0; i < n; i++) { var k = i / n; o[i] = b[i] * Math.sqrt(k) + b[L + i] * Math.sqrt(1 - k); } return o; }
  function growl(sec, f0, f1, forms) { var b = buf(sec), p = 0, q = 0; for (var i = 0; i < b.length; i++) { var x = i / b.length, f = (f0 + (f1 - f0) * x) * (1 + 0.05 * Math.sin(i / SR * 71) + 0.03 * Math.sin(i / SR * 173)); p = (p + f / SR) % 1; q = (q + f * 1.007 / SR) % 1; b[i] = (p * 2 - 1) + (q * 2 - 1) * 0.7 + (rnd() - 0.5) * 0.7; } var o = buf(sec); forms.forEach(function (F) { mix(o, filt(Float32Array.from(b), F[0], F[1], 1), 0, F[2]); }); return o; }

  var KEMIK = [[380, 0.9, 0.02], [820, 1, 0.030], [1370, 0.8, 0.022], [2140, 0.5, 0.014], [3050, 0.3, 0.009]], TAS = [[196, 1, 0.07], [310, 1, 0.055], [505, 0.8, 0.045], [890, 0.5, 0.03], [1730, 0.3, 0.015]], CAN = [[147, 1, 1.5], [294, 0.6, 1.1], [352, 0.55, 0.9], [441, 0.35, 0.7], [588, 0.4, 0.5], [882, 0.2, 0.28], [1190, 0.12, 0.18]], KALKAN = [[418, 1, 0.13], [663, 0.8, 0.11], [1012, 0.7, 0.085], [1567, 0.5, 0.06], [2336, 0.35, 0.04], [3410, 0.2, 0.025]];

  // ad: [çeşit sayısı, tepe seviyesi, yankı payı, en kısa aralık (sn), kurucu]
  var DEF = {
    swing: [4, 0.42, 0.10, 0.05, function (v) { var b = whoosh(0.24, 700, 2500 + v * 260, 900, 1.5, 0.62); return mix(b, modal(0.24, [[2350, 1, 0.05], [3720, 0.6, 0.035]]), 0.05, 0.035); }],
    swingAxe: [3, 0.55, 0.14, 0.05, function (v) { var b = whoosh(0.38, 210, 980 + v * 120, 260, 1.3, 0.75); mix(b, whoosh(0.38, 120, 380, 110, 1.1, 0.8), 0, 1.4); return b; }],
    spin: [2, 0.5, 0.12, 0.1, function () { var b = whoosh(0.34, 300, 1300, 340, 1.2, 0.9); return mix(b, whoosh(0.34, 130, 420, 130, 1, 0.9), 0, 1.2); }],
    hit: [5, 0.62, 0.10, 0.035, function (v) { var b = modal(0.22, KEMIK, 0.07); mix(b, thump(0.22, 210, 78, 0.05, 0.018), 0, 1.5); mix(b, filt(shape(noise(0.06), perc(0.0008, 0.012)), 3400, 0.7, 1), 0, 1.4); mix(b, boneClick(1), rr(0.03, 0.06), 0.35); return sat(b, 1.3); }],
    hitFlesh: [4, 0.60, 0.08, 0.035, function () { var b = thump(0.24, 170, 62, 0.06, 0.025); mix(b, shape(filt(noise(0.24), function (t) { return 1500 * Math.exp(-t * 14) + 260; }, 2.2, 0), perc(0.002, 0.045)), 0, 1.6); mix(b, thump(0.12, 300, 620, 0.03, 0.04), 0.05, 0.25); return sat(b, 1.4); }],
    hitStone: [4, 0.68, 0.18, 0.035, function () { var b = modal(0.34, TAS, 0.05); mix(b, thump(0.34, 150, 58, 0.09, 0.03), 0, 1.5); mix(b, filt(shape(noise(0.2), perc(0.001, 0.035)), 1900, 0.7, 1), 0, 1.2); mix(b, grains(0.3, 5, function () { return shape(filt(noise(0.03), rr(1500, 3600), 1, 1), perc(0.001, 0.006)); }, 1), 0.02, 0.6); return sat(b, 1.3); }],
    crit: [3, 0.82, 0.24, 0.05, function (v) { var b = thump(0.7, 190, 44, 0.16, 0.035); b = mix(buf(0.7), b, 0, 1.5); mix(b, modal(0.7, [[1180 + v * 60, 1, 0.16], [1905, 0.7, 0.12], [2790, 0.45, 0.08], [4100, 0.2, 0.04]]), 0.004, 0.42); mix(b, modal(0.2, KEMIK, 0.05), 0, 1); mix(b, filt(shape(noise(0.12), perc(0.0008, 0.02)), 2200, 0.7, 1), 0, 1.3); return sat(b, 1.5); }],
    critHit: [2, 0.95, 0.18, 0.04, function (v) { var b = thump(0.42, 92, 38, 0.08, 0.02); mix(b, thump(0.28, 54, 28, 0.05, 0.03), 0.01, 1.1); mix(b, modal(0.22, [[420 + v * 30, 1, 0.05], [860, 0.4, 0.03]]), 0.01, 0.35); return sat(b, 1.8); }],
    miss: [3, 0.42, 0.12, 0.06, function () { var b = whoosh(0.28, 180, 520, 240, 1.2, 1.1); shape(b, function () { return 0.35; }); return b; }],
    deathBone: [4, 0.60, 0.20, 0.04, function () { var b = grains(0.95, 15, function () { return boneClick(rr(0.7, 1.15)); }, 1.9); mix(b, thump(0.3, 150, 60, 0.07, 0.03), 0, 1.0); mix(b, shape(filt(noise(0.95), function (t) { return 2600 * Math.exp(-t * 3) + 300; }, 0.7, 0), function (t) { return Math.min(1, t * 9) * Math.exp(-t * 4.2); }), 0, 0.55); return b; }],
    deathFlesh: [2, 0.6, 0.16, 0.04, function () { var b = shape(filt(noise(0.7), function (t) { return 1900 * Math.exp(-t * 7) + 160; }, 1.6, 0), perc(0.003, 0.13)); mix(b, grains(0.7, 7, function () { return thump(0.09, rr(260, 520), rr(500, 900), 0.02, 0.03); }, 1.4), 0.03, 0.4); mix(b, thump(0.4, 140, 48, 0.1, 0.04), 0, 1.2); return b; }],
    bossDeath: [1, 0.95, 0.40, 1, function () { var b = buf(3.6); mix(b, shape(filt(noise(3.6), function (t) { return 420 * Math.exp(-t * 0.7) + 70; }, 0.9, 0), function (t) { return Math.min(1, t * 5) * Math.exp(-t * 0.95); }), 0, 2.6); mix(b, grains(2.8, 34, function () { var k = rr(0.6, 1.5); return modal(0.3, TAS.map(function (m) { return [m[0] * k, m[1], m[2]]; }), 0.1); }, 1.3), 0.1, 0.42); [0, 0.75, 1.35].forEach(function (t, i) { mix(b, thump(1, 120, 36, 0.26, 0.05), t, 1.5 - i * 0.3); }); mix(b, modal(2.6, CAN), 1.0, 0.36); return sat(b, 1.2); }],
    boom: [3, 0.92, 0.30, 0.06, function () { var b = buf(1.25); mix(b, thump(1.25, 150, 34, 0.24, 0.05), 0, 1.7); mix(b, shape(filt(noise(1.25), function (t) { return 4200 * Math.exp(-t * 9) + 130; }, 0.7, 0), perc(0.002, 0.24)), 0, 1.7); mix(b, crackle(1.1, 26), 0.1, 0.5); return sat(b, 1.6); }],
    bash: [2, 0.85, 0.26, 0.1, function () { var b = buf(0.8); mix(b, modal(0.8, KALKAN, 0.03), 0, 0.62); mix(b, thump(0.5, 200, 50, 0.13, 0.03), 0, 1.7); mix(b, whoosh(0.5, 900, 420, 160, 0.9, 0.35), 0, 1.1); return sat(b, 1.3); }],
    flameRing: [1, 0.88, 0.28, 0.1, function () { var b = buf(1.3); mix(b, shape(filt(noise(1.3), function (t) { return 260 + 2300 * Math.exp(-Math.pow((t - 0.16) / 0.20, 2)) + 500 * Math.exp(-t * 2); }, 0.8, 0), bell(1.3, 0.42)), 0, 1.6); mix(b, thump(0.9, 130, 40, 0.2, 0.06), 0, 1.3); mix(b, crackle(1.1, 60), 0.12, 0.7); return sat(b, 1.3); }],
    fire: [4, 0.50, 0.16, 0.05, function () { var b = shape(filt(noise(0.42), function (t) { return 2700 * Math.exp(-t * 11) + 360; }, 1.1, 1), perc(0.012, 0.09)); mix(b, thump(0.3, 260, 90, 0.07, 0.05), 0, 0.8); mix(b, crackle(0.4, 14), 0.02, 0.6); return b; }],
    boltHit: [3, 0.45, 0.16, 0.05, function () { var b = shape(filt(noise(0.35), function (t) { return 3400 * Math.exp(-t * 16) + 300; }, 0.8, 0), perc(0.001, 0.05)); return mix(b, crackle(0.32, 14), 0.01, 0.8); }],
    dash: [3, 0.40, 0.08, 0.1, function () { var b = whoosh(0.28, 420, 1500, 300, 0.9, 0.5); return mix(b, crackle(0.25, 9), 0.02, 0.35); }],
    clang: [4, 0.40, 0.20, 0.05, function (v) { var b = modal(0.6, [[590 + v * 22, 1, 0.13], [1420, 0.6, 0.09], [2610 + v * 40, 0.35, 0.05], [4100, 0.15, 0.03]], 0.05); mix(b, thump(0.2, 170, 70, 0.05, 0.02), 0, 0.9); return b; }], // kürek sırtı
    dig: [2, 0.80, 0.26, 0.1, function () { var b = buf(0.9); mix(b, thump(0.8, 140, 42, 0.18, 0.04), 0, 1.6); mix(b, modal(0.5, [[540, 1, 0.09], [1310, 0.5, 0.06]], 0.05), 0, 0.35); mix(b, shape(filt(noise(0.8), function (t) { return 2300 * Math.exp(-t * 5) + 240; }, 0.8, 0), perc(0.004, 0.18)), 0.03, 1.2); return b; }],
    heave: [2, 0.36, 0.12, 0.1, function () { var b = shape(filt(noise(0.45), 420, 1.2, 1), bell(0.45, 0.6)); mix(b, modal(0.3, [[160, 1, 0.05], [330, 0.6, 0.03]], 0.04), 0.02, 0.8); return b; }],
    step: [6, 0.17, 0.12, 0.09, function () { var b = thump(0.16, rr(105, 130), 60, 0.028, 0.012); mix(b, filt(shape(noise(0.12), perc(0.003, 0.016)), rr(1100, 1900), 0.8, 1), 0.004, 0.55); mix(b, modal(0.16, [[rr(2900, 3700), 1, 0.02], [rr(4300, 5200), 0.6, 0.014]]), rr(0.01, 0.04), 0.045); return b; }],
    stepBoss: [3, 0.72, 0.30, 0.15, function () { var b = buf(0.6); mix(b, thump(0.6, 95, 34, 0.14, 0.04), 0, 1.6); mix(b, modal(0.4, TAS, 0.08), 0, 0.28); mix(b, shape(filt(noise(0.5), 620, 0.8, 0), perc(0.01, 0.09)), 0.02, 0.8); return b; }],
    hurt: [3, 0.72, 0.12, 0.1, function () { var b = thump(0.4, 165, 52, 0.09, 0.03); mix(b, modal(0.35, KALKAN.map(function (m) { return [m[0] * 0.82, m[1], m[2] * 0.55]; }), 0.06), 0, 0.30); mix(b, growl(0.3, 128, 92, [[520, 4, 1], [980, 5, 0.5]]), 0.015, 0.34); return sat(shape(b, function (t) { return Math.min(1, (0.4 - t) * 12); }), 1.5); }],
    heroDeath: [1, 0.85, 0.45, 1, function () { var b = buf(2.4); mix(b, thump(1.4, 120, 34, 0.32, 0.06), 0, 1.6); mix(b, modal(0.9, KALKAN, 0.03), 0.28, 0.22); mix(b, modal(0.8, KALKAN, 0.08), 0.62, 0.12); mix(b, shape(filt(noise(2.4), function (t) { return 1500 * Math.exp(-t * 1.6) + 120; }, 0.8, 0), function (t) { return Math.min(1, t * 2) * Math.exp(-t * 1.5); }), 0, 0.7); return b; }],
    boneSwing: [3, 0.36, 0.12, 0.08, function () { var b = whoosh(0.28, 380, 1500, 480, 1.4, 0.6); mix(b, boneClick(0.8), 0.02, 0.4); mix(b, boneClick(1.1), 0.09, 0.25); return b; }],
    // saldırı öncesi: kalkan kemik kol, gerilen yay
    tellBone: [3, 0.34, 0.14, 0.08, function () { var b = whoosh(0.36, 260, 700, 1300, 1.6, 1.5); shape(b, function () { return 0.45; }); [0, 0.08, 0.15, 0.21].forEach(function (t, i) { mix(b, boneClick(0.7 + i * 0.16), t, 0.55 + i * 0.15); }); return b; }],
    tellRag: [3, 0.30, 0.16, 0.08, function (v) { var b = whoosh(0.28, 420, 980, 1600, 1.4, 1.2); shape(b, function () { return 0.4; }); mix(b, boneClick(1.1 + v * 0.2), 0.04, 0.45); return b; }],
    tellBow: [3, 0.30, 0.14, 0.08, function () { var b = shape(filt(noise(0.55), function (t) { return 500 + 1500 * t; }, 7, 1), function (t) { return t / 0.55 * Math.min(1, (0.55 - t) * 20); }); for (var i = 0; i < 9; i++) mix(b, modal(0.05, [[420 + i * 65, 1, 0.008], [1150 + i * 120, 0.5, 0.005]]), 0.02 + i * 0.052 + rr(0, 0.012), 0.35 + i * 0.05); return b; }],
    bow: [3, 0.42, 0.16, 0.06, function () { var b = pluck(0.36, rr(96, 112), 0.62, 0.7); shape(b, perc(0.001, 0.07)); return mix(b, whoosh(0.3, 2400, 3400, 1200, 1.8, 0.4), 0.02, 0.8); }],
    arrowHit: [3, 0.34, 0.14, 0.05, function () { var b = modal(0.16, [[540, 1, 0.022], [1130, 0.6, 0.015], [2300, 0.3, 0.008]], 0.08); return mix(b, filt(shape(noise(0.08), perc(0.001, 0.01)), 2400, 1, 1), 0, 0.7); }],
    bow: [3, 0.40, 0.12, 0.05, function (v) { var b = modal(0.22, [[186 + v * 8, 1, 0.05], [372, 0.45, 0.03], [740, 0.2, 0.016]], 0.04); mix(b, whoosh(0.16, 900, 2200, 700, 1.2, 0.5), 0, 0.35); mix(b, filt(shape(noise(0.05), perc(0.001, 0.012)), 2800, 0.8, 1), 0, 0.45); return b; }],
    crossbow: [3, 0.48, 0.12, 0.06, function () { var b = modal(0.18, [[140, 1, 0.04], [310, 0.7, 0.03], [980, 0.35, 0.014]], 0.03); mix(b, thump(0.16, 180, 70, 0.04, 0.02), 0, 0.8); mix(b, filt(shape(noise(0.07), perc(0.001, 0.016)), 1800, 0.9, 1), 0, 0.55); return sat(b, 1.2); }],
    orbs: [2, 0.62, 0.34, 0.2, function () { var b = buf(1.2); [146.8, 155.6, 220, 73.4].forEach(function (f, i) { mix(b, reed(1.2, f, 0.006, 0.4, bell(1.2, 0.36), [1, 0.5, 0.42, 0.2, 0.16, 0.1]), 0, i === 1 ? 0.4 : 0.55); }); mix(b, whoosh(0.8, 300, 1900, 500, 1.2, 0.5), 0, 0.7); return b; }],
    windup: [2, 0.62, 0.28, 0.2, function () { var b = growl(0.72, 52, 78, [[230, 3, 1], [620, 4, 0.6], [1250, 5, 0.25]]); shape(b, function (t) { return Math.pow(t / 0.72, 1.4) * Math.min(1, (0.72 - t) * 14); }); return mix(b, whoosh(0.72, 140, 500, 900, 1, 1.6), 0, 0.8); }],
    slam: [2, 0.95, 0.32, 0.1, function () { var b = buf(1.1); mix(b, thump(1.1, 130, 32, 0.27, 0.05), 0, 1.8); mix(b, modal(0.6, TAS, 0.06), 0, 0.6); mix(b, shape(filt(noise(1.1), function (t) { return 2100 * Math.exp(-t * 7) + 110; }, 0.7, 0), perc(0.002, 0.2)), 0, 1.3); mix(b, grains(0.9, 10, function () { return shape(filt(noise(0.05), rr(700, 2600), 1, 1), perc(0.001, 0.01)); }, 1.4), 0.08, 0.7); return sat(b, 1.4); }],
    tellCrawl: [3, 0.34, 0.16, 0.08, function (v) { var b = buf(0.6); for (var i = 0; i < 6; i++) mix(b, shape(filt(noise(0.09), 900 + i * 260 + v * 120, 2.2, 1), perc(0.004, 0.02)), i * 0.075, 0.5 + i * 0.12); mix(b, shape(filt(noise(0.6), function (t) { return 500 + 1400 * t; }, 3, 1), function (t) { return t / 0.6 * Math.min(1, (0.6 - t) * 16) * 0.8; }), 0, 1); return b; }], // tırnak taşa takılır, sonra nefes
    crawlLeap: [3, 0.40, 0.14, 0.08, function () { var b = whoosh(0.34, 320, 1300, 420, 1.3, 0.6); mix(b, shape(filt(noise(0.4), function (t) { return 1900 - 3200 * t; }, 1.1, 1), function (t) { return t < 0.2 ? 0 : Math.exp(-(t - 0.2) * 16); }), 0, 0.7); return b; }],
    tellLid: [2, 0.44, 0.18, 0.1, function () { var b = buf(0.95); mix(b, shape(filt(noise(0.95), function (t) { return 240 + 500 * t; }, 5, 1), function (t) { return Math.min(1, t * 8) * Math.min(1, (0.95 - t) * 8); }), 0, 0.9); for (var i = 0; i < 7; i++) mix(b, modal(0.12, [[180 + i * 22, 1, 0.03], [410 + i * 40, 0.6, 0.02], [930, 0.25, 0.01]], 0.05), 0.06 + i * 0.09, 0.4 + i * 0.08); return b; }], // tahta gıcırtısı
    lidSlam: [2, 0.74, 0.28, 0.1, function () { var b = buf(0.9); mix(b, thump(0.7, 150, 46, 0.14, 0.04), 0, 1.5); mix(b, modal(0.5, [[210, 1, 0.09], [470, 0.7, 0.05], [1010, 0.4, 0.03], [1720, 0.2, 0.02]], 0.06), 0, 0.9); mix(b, shape(filt(noise(0.5), function (t) { return 1900 * Math.exp(-t * 8) + 140; }, 0.7, 0), perc(0.002, 0.10)), 0, 1.0); return sat(b, 1.3); }],
    lidBlock: [3, 0.44, 0.12, 0.05, function (v) { var b = modal(0.3, [[260 + v * 18, 1, 0.05], [590, 0.7, 0.03], [1240, 0.35, 0.018], [2350, 0.15, 0.01]], 0.05); mix(b, thump(0.14, 190, 90, 0.04, 0.02), 0, 0.8); return b; }],
    sob: [3, 0.34, 0.40, 0.2, function (v) { var b = buf(1.0), f = 392 - v * 24; [0, 0.24, 0.44].forEach(function (t, i) { mix(b, reed(0.34, f * (1 - i * 0.07), 0.012, 0.7, bell(0.34, 0.5), [1, 0.35, 0.18, 0.08]), t, 0.9 - i * 0.18); }); return b; }], // kesik hıçkırık
    wail: [2, 0.52, 0.52, 0.3, function (v) { var b = buf(2.0), f = 440 - v * 30; mix(b, reed(1.8, f, 0.022, 0.6, bell(1.8, 0.5), [1, 0.5, 0.3, 0.14, 0.08]), 0, 0.8); mix(b, reed(1.7, f * 1.06, 0.03, 0.6, bell(1.7, 0.7), [1, 0.4, 0.2, 0.1]), 0.12, 0.5); mix(b, shape(filt(noise(1.9), function (t) { return 900 + 700 * Math.sin(t * 2.2); }, 3, 1), bell(1.9, 0.6)), 0, 0.35); return b; }],
    hands: [3, 0.50, 0.24, 0.05, function () { var b = grains(0.6, 9, function () { return boneClick(rr(0.7, 1.2)); }, 1.8); mix(b, thump(0.3, 120, 52, 0.08, 0.03), 0, 1.1); mix(b, shape(filt(noise(0.5), function (t) { return 1700 * Math.exp(-t * 6) + 220; }, 0.8, 0), perc(0.004, 0.10)), 0, 0.9); return b; }],
    rise: [3, 0.52, 0.24, 0.06, function () { var b = buf(0.9); mix(b, shape(filt(noise(0.9), function (t) { return 300 + 900 * t; }, 0.8, 0), function (t) { return Math.min(1, t * 6) * Math.exp(-t * 3.4); }), 0, 1.1); mix(b, thump(0.4, 95, 44, 0.12, 0.04), 0, 0.9); mix(b, grains(0.8, 8, function () { return boneClick(rr(0.6, 1.0)); }, 1.2), 0.08, 0.5); return b; }],
    vineGrab: [3, 0.40, 0.16, 0.12, function (v) { var b = buf(0.6); mix(b, shape(filt(noise(0.6), function (t) { return 420 + 900 * t + v * 90; }, 3.2, 1), function (t) { return Math.min(1, t * 9) * Math.exp(-t * 4.2); }), 0, 1.1); mix(b, grains(0.5, 7, function () { return modal(0.06, [[rr(300, 520), 1, 0.012], [rr(800, 1300), 0.6, 0.008]], 0.05); }, 1.2), 0.02, 0.8); return b; }], // kuru dal gerilir
    vineCut: [3, 0.46, 0.14, 0.06, function (v) { var b = buf(0.4); for (var i = 0; i < 4; i++) mix(b, modal(0.10, [[rr(420, 700), 1, 0.016], [rr(1100, 1700), 0.7, 0.010], [rr(2400, 3400), 0.3, 0.006]], 0.05), i * 0.035 + rr(0, 0.02), 0.9 - i * 0.16); mix(b, shape(filt(noise(0.3), 1500 + v * 200, 1, 1), perc(0.001, 0.05)), 0, 0.8); return b; }],
    mudStep: [3, 0.44, 0.18, 0.12, function (v) { var b = buf(0.6); mix(b, shape(filt(noise(0.6), function (t) { return 620 * Math.exp(-t * 5) + 130 + v * 25; }, 2.4, 0), function (t) { return Math.min(1, t * 14) * Math.exp(-t * 5); }), 0, 1.5); for (var i = 0; i < 3; i++) mix(b, thump(0.14, 150 + rr(0, 60), 300 + rr(0, 120), 0.04, 0.05), 0.10 + i * 0.09 + rr(0, 0.03), 0.6); return b; }], // yapışkan emiş, baloncuk
    stir: [1, 0.60, 0.40, 0.5, function () { var b = buf(1.6); mix(b, thump(1.4, 62, 38, 0.5, 0.2), 0, 1.0); mix(b, shape(filt(noise(1.6), function (t) { return 160 + 380 * t; }, 0.9, 0), function (t) { return Math.pow(t / 1.6, 1.3) * Math.min(1, (1.6 - t) * 6); }), 0, 1.4); mix(b, grains(1.5, 14, function () { return shape(filt(noise(0.05), rr(600, 2200), 1, 1), perc(0.001, 0.01)); }, 0.8), 0, 0.6); return b; }], // toprak kıpırdar
    fuse: [2, 0.42, 0.10, 0.2, function () { var b = shape(filt(noise(0.95), function (t) { return 900 + 4200 * t; }, 2.4, 1), function (t) { return 0.25 + 0.75 * t / 0.95; }); mix(b, grains(0.95, 12, function (i) { return thump(0.07, 240 + i * 26, 420 + i * 40, 0.02, 0.02); }, 0.8), 0, 0.5); return b; }],
    enrage: [1, 0.95, 0.42, 1, function () { var b = growl(2.0, 88, 46, [[310, 2.6, 1], [760, 3.4, 0.7], [1650, 4, 0.3], [2700, 4, 0.12]]); shape(b, function (t) { return Math.min(1, t * 9) * Math.exp(-Math.max(0, t - 0.7) * 1.9); }); mix(b, modal(2, CAN), 0, 0.45); mix(b, thump(1.2, 120, 34, 0.3, 0.05), 0, 1.3); return sat(b, 1.4); }],
    gold: [4, 0.20, 0.08, 0.05, function (v) { var b = buf(0.5); mix(b, coin(2850 + v * 190), 0, 1); mix(b, coin(3600 + v * 160), 0.055, 0.7); return b; }],
    salvage: [2, 0.42, 0.12, 0.1, function () { var b = buf(0.8); for (var i = 0; i < 7; i++) mix(b, coin(rr(2500, 4300)), i * 0.045 + rr(0, 0.02), rr(0.5, 1)); return mix(b, shape(filt(noise(0.2), 2600, 0.8, 1), perc(0.01, 0.05)), 0, 0.3); }],
    loot: [2, 0.32, 0.18, 0.1, function (v) { var b = buf(0.9); mix(b, coin(1950), 0, 0.5); mix(b, pluck(0.9, 293.7 * (v ? 1.122 : 1), 0.42, 0.2), 0.03, 1); return b; }],
    lootMagic: [1, 0.44, 0.30, 0.1, function () { var b = buf(1.5); [293.7, 440, 587.3].forEach(function (f, i) { mix(b, pluck(1.2, f, 0.36, 0.15), i * 0.085, 1); }); mix(b, modal(1.1, [[1760, 1, 0.3], [2637, 0.5, 0.2]]), 0.2, 0.09); return b; }],
    lootRare: [1, 0.60, 0.40, 0.1, function () { var b = buf(2.4); [220, 261.6, 329.6, 440].forEach(function (f, i) { mix(b, pluck(1.7, f, 0.32, 0.15), i * 0.095, 0.95); }); mix(b, modal(2, [[1174.7, 1, 0.6], [1760, 0.6, 0.45], [2349, 0.4, 0.3]]), 0.42, 0.14); mix(b, thump(0.8, 110, 49, 0.2, 0.04), 0.38, 0.6); return b; }],
    equip: [2, 0.46, 0.12, 0.1, function () { var b = buf(0.5); mix(b, shape(filt(noise(0.16), function (t) { return 1800 + 9000 * t; }, 1.4, 1), bell(0.16)), 0, 0.8); mix(b, modal(0.4, KALKAN.map(function (m) { return [m[0] * 2.1, m[1], m[2] * 0.7]; }), 0.03), 0.10, 0.4); return mix(b, thump(0.2, 170, 70, 0.04, 0.02), 0.10, 0.8); }],
    select: [3, 0.30, 0.06, 0.05, function (v) { var b = modal(0.14, [[620 + v * 40, 1, 0.022], [1480, 0.5, 0.012]]); return mix(b, shape(filt(noise(0.08), 3000, 1, 1), perc(0.002, 0.012)), 0, 0.4); }],
    smash: [4, 0.60, 0.16, 0.05, function () { var b = grains(0.62, 20, shard, 2.3); mix(b, thump(0.2, 230, 90, 0.04, 0.02), 0, 1.6); mix(b, filt(shape(noise(0.2), perc(0.001, 0.03)), 1700, 0.7, 1), 0, 1.8); return b; }],
    shrine: [1, 0.72, 0.50, 0.3, function () { var b = buf(3.4); mix(b, modal(3.4, CAN), 0, 0.8); mix(b, reed(2.6, 440, 0.007, 0.5, sus(2.6, 0.5, 1.4), [1, 0.35, 0.2, 0.07]), 0.25, 0.28); mix(b, reed(2.4, 587.3, 0.006, 0.4, sus(2.4, 0.7, 1.4), [1, 0.3, 0.12]), 0.6, 0.18); return b; }],
    potion: [2, 0.42, 0.10, 0.2, function () { var b = buf(0.95); [0, 0.15, 0.3].forEach(function (t, i) { mix(b, shape(thump(0.13, 210 + i * 30, 520 + i * 70, 0.06, 0.05), bell(0.13)), t, 1); }); mix(b, modal(0.5, [[1318, 1, 0.14], [2637, 0.4, 0.07]]), 0.45, 0.22); return mix(b, shape(filt(noise(0.05), 3800, 1.5, 1), perc(0.001, 0.008)), 0, 0.4); }],
    stairs: [1, 0.85, 0.42, 1, function () { var b = buf(2.4); mix(b, shape(filt(noise(1.7), function (t) { return 260 + 120 * Math.sin(t * 21) + 90 * Math.sin(t * 47); }, 1.4, 0), function (t) { return Math.min(1, t * 6) * Math.min(1, (1.7 - t) * 5) * (0.75 + 0.25 * Math.sin(t * 60)); }), 0, 2.6); mix(b, thump(0.8, 110, 34, 0.24, 0.05), 1.55, 1.7); mix(b, modal(0.5, TAS, 0.04), 1.55, 0.6); return b; }],
    descend: [1, 0.72, 0.50, 1, function () { var b = buf(3); mix(b, thump(1.6, 92, 37, 0.42, 0.06), 0, 1.6); mix(b, modal(2.6, CAN.map(function (m) { return [m[0] * 0.75, m[1], m[2]]; })), 0.02, 0.42); mix(b, shape(filt(noise(3), function (t) { return 340 + 240 * Math.sin(t * 1.9); }, 2.4, 1), bell(3, 0.6)), 0, 0.7); return b; }],
    omen: [1, 0.55, 0.45, 0.5, function () { var b = buf(2.6); mix(b, reed(2.6, 146.8, 0.008, 0.15, sus(2.6, 0.7, 1.2), [1, 0.7, 0.5, 0.42, 0.3, 0.22, 0.14]), 0, 0.5); mix(b, reed(2.2, 155.6, 0.008, 0.15, sus(2.2, 0.9, 1), [1, 0.7, 0.5, 0.4, 0.26, 0.2]), 0.4, 0.34); mix(b, thump(1, 100, 38, 0.26, 0.05), 0, 1.0); return b; }],
    win: [1, 0.70, 0.55, 1, function () { var b = buf(6); mix(b, thump(2, 70, 33, 0.5, 0.06), 0, 1.4); mix(b, modal(5, CAN.map(function (m) { return [m[0] * 0.56, m[1], m[2] * 1.8]; })), 0.05, 0.6); mix(b, reed(5, 82.5, 0.004, 0.5, sus(5, 2, 2.4), [1, 0.5, 0.3, 0.14, 0.08]), 0.8, 0.4); return b; }],
    lose: [1, 0.66, 0.60, 1, function () { var b = buf(6); mix(b, thump(3, 58, 27, 0.9, 0.3), 0, 1.3); [110, 116.5].forEach(function (f) { mix(b, reed(5.4, f, 0.010, 0.4, sus(5.4, 0.8, 3.4), [1, 0.6, 0.4, 0.26, 0.14]), 0.2, 0.36); }); [2.2, 2.75, 3.6].forEach(function (t) { mix(b, modal(0.3, [[92, 1, 0.05], [171, 0.8, 0.04], [340, 0.4, 0.02]], 0.03), t, 0.9); }); return b; }],
    heart: [1, 0.55, 0.05, 0.4, function () { var b = buf(0.55); mix(b, thump(0.25, 82, 44, 0.06, 0.03), 0, 1); mix(b, thump(0.25, 72, 40, 0.07, 0.03), 0.2, 0.75); return b; }],
    drip: [4, 0.26, 0.60, 0.2, function (v) { return mix(buf(0.4), shape(thump(0.12, 900 + v * 170, 1500 + v * 230, 0.03, 0.03), perc(0.002, 0.03)), 0, 1); }],
    moan: [2, 0.30, 0.80, 1, function (v) { return shape(growl(2.4, v ? 92 : 74, v ? 70 : 88, [[420, 6, 1], [900, 7, 0.4]]), bell(2.4, 0.8)); }],
    // karanlıktakiler
    drag: [3, 0.42, 0.55, 0.5, function (v) { var L = 1.5 + v * 0.35, b = filt(noise(L), function (t) { return 420 + 190 * Math.sin(t * 9 + v) + 120 * Math.sin(t * 31); }, 1.1, 1); shape(b, function (t) { return bell(L, 0.55)(t) * (0.45 + 0.55 * Math.abs(Math.sin(t * 5.5 + v * 2))); }); mix(b, grains(L, 26, function () { return shape(filt(noise(0.04), rr(300, 1500), 1.4, 1), perc(0.002, 0.012)); }, 1), 0, 0.6); return mix(b, thump(0.5, 80, 44, 0.12, 0.04), L * 0.7, 0.5); }],
    scuff: [4, 0.40, 0.34, 0.2, function (v) { var b = shape(filt(noise(0.5), function (t) { return 900 - 900 * t + v * 110; }, 0.9, 1), function (t) { return Math.min(1, t * 14) * Math.exp(-t * 7); }); mix(b, thump(0.2, 105, 58, 0.03, 0.02), 0.26, 0.55); return b; }], // yalınayak sürünen adım
    breath: [4, 0.36, 0.42, 0.6, function (v) { var L = 1.7, inn = shape(filt(noise(L), function (t) { return 700 + 900 * t; }, 2.2, 1), function (t) { return t < 0.75 ? Math.pow(t / 0.75, 1.6) * Math.min(1, (0.75 - t) * 12) : 0; }), out2 = shape(filt(noise(L), function (t) { return 1150 - 420 * t; }, 1.8, 1), function (t) { var x = (t - 0.85) / 0.85; return x < 0 || x > 1 ? 0 : Math.pow(Math.sin(Math.PI * Math.pow(x, 0.45)), 1.4); }); mix(inn, out2, 0, 0.9); return mix(inn, shape(growl(L, 58 + v * 5, 47, [[330, 5, 1], [860, 7, 0.4]]), function (t) { var x = (t - 0.85) / 0.85; return x < 0 || x > 1 ? 0 : Math.sin(Math.PI * x) * (0.6 + 0.4 * Math.sin(t * 75)); }), 0, 0.10); }],
    knock: [2, 0.50, 0.85, 2, function (v) { var b = buf(2.2); [0, 0.52, v ? 1.0 : 1.32].forEach(function (t, i) { mix(b, modal(0.3, [[92, 1, 0.05], [171, 0.8, 0.04], [340, 0.4, 0.02]], 0.03), t, 1 - i * 0.14); mix(b, thump(0.3, 120, 60, 0.05, 0.02), t, 0.8); }); return b; }],
    keys: [3, 0.30, 0.50, 0.4, function () { return grains(0.9, 11, function () { var f = rr(2100, 5200); return modal(0.3, [[f, 1, 0.05], [f * 1.52, 0.6, 0.035], [f * 2.3, 0.3, 0.02]], 0.02); }, 1.3); }],
    chainDrag: [2, 0.46, 0.50, 0.6, function () { var b = grains(1.9, 44, function () { var f = rr(700, 2300); return modal(0.16, [[f, 1, 0.022], [f * 1.7, 0.6, 0.014], [f * 2.6, 0.3, 0.008]], 0.03); }, 0.9); return mix(b, shape(filt(noise(1.9), 520, 1.2, 1), bell(1.9, 0.5)), 0, 0.35); }],
    snuff: [1, 0.55, 0.60, 1, function () { var b = shape(filt(noise(2.6), function (t) { return 300 + 2600 * Math.exp(-t * 2.4); }, 0.8, 0), function (t) { return Math.min(1, t * 3) * Math.exp(-t * 1.7); }); mix(b, thump(2.2, 64, 29, 0.7, 0.2), 0.15, 1.3); return b; }],
    dis: [2, 0.44, 0.45, 0, function (v) { var L = 4.2, b = buf(L); [110, 116.5, 164.8, 174.6 + v * 4].forEach(function (f, i) { mix(b, reed(L, f, 0.012 + i * 0.004, 0.22, sus(L, 1.6, 1.5), [1, 0.8, 0.62, 0.5, 0.42, 0.3, 0.24, 0.17, 0.12, 0.08]), 0, i % 2 ? 0.55 : 0.8); }); return filt(b, function (t) { return 500 + 900 * Math.sin(Math.PI * t / L); }, 0.8, 0); }],
    // müzik takımı
    dum: [3, 0.80, 0.22, 0, function () { var b = thump(0.55, 118, 66, 0.13, 0.02); mix(b, filt(shape(noise(0.08), perc(0.001, 0.012)), 420, 0.8, 0), 0, 0.9); return b; }],
    tek: [3, 0.42, 0.20, 0, function () { var b = modal(0.22, [[430, 1, 0.035], [690, 0.8, 0.028], [1180, 0.5, 0.018]], 0.02); return mix(b, filt(shape(noise(0.05), perc(0.0006, 0.008)), 2500, 0.8, 1), 0, 0.9); }],
    ka: [3, 0.24, 0.18, 0, function () { var b = modal(0.12, [[760, 1, 0.014], [1490, 0.7, 0.010]], 0.03); return mix(b, filt(shape(noise(0.04), perc(0.0005, 0.005)), 3400, 1, 1), 0, 1); }],
    kos: [2, 0.95, 0.40, 0, function () { var b = thump(1.3, 104, 43, 0.30, 0.03); mix(b, filt(shape(noise(0.12), perc(0.001, 0.02)), 300, 0.8, 0), 0, 1.4); mix(b, thump(0.9, 170, 87, 0.12, 0.02), 0, 0.35); return b; }],
    tan: [3, 0.60, 0.26, 0, function () { var b = pluck(2.2, 146.83, 0.30, 0.25); mix(b, pluck(2.2, 146.83 * 1.004, 0.36, 0), 0.004, 0.6); return filt(b, 5200, 0.7, 0); }],
    ney: [1, 0.50, 0.50, 0, function () { return reed(3.2, 440, 0.008, 0.62, sus(3.2, 0.10, 0.30), [1, 0.30, 0.24, 0.08, 0.05]); }],
    // döngüler
    drone: [1, 0.50, 0, 0, function () { var s = 12, x = 1.5, b = buf(s + x); [[55, 0.9], [55.25, 0.6], [82.5, 0.34], [110, 0.42], [116.6, 0.13], [165, 0.14], [174.7, 0.07], [220.4, 0.07]].forEach(function (q, k) { for (var i = 0; i < b.length; i++) { var t = i / SR; b[i] += Math.sin(TAU * q[0] * t) * q[1] * (0.55 + 0.45 * Math.sin(TAU * t / 12 * (1 + k % 3) + q[0])); } }); mix(b, filt(noise(s + x), function (t) { return 210 + 90 * Math.sin(TAU * t / 12); }, 2.2, 1), 0, 0.9); return loopify(b, x); }],
    wind: [1, 0.40, 0, 0, function () { var s = 9, x = 1.2, b = filt(noise(s + x), function (t) { return 330 + 170 * Math.sin(TAU * t / 9) + 90 * Math.sin(TAU * t / 3 + 1); }, 2.6, 1); mix(b, filt(noise(s + x), 130, 0.8, 0), 0, 0.9); return loopify(b, x); }],
    torch: [1, 0.36, 0, 0, function () { var b = filt(noise(4.5), 480, 0.7, 0); for (var i = 0; i < b.length; i++) b[i] *= 0.24 * (0.7 + 0.3 * Math.sin(i / SR * 23) * Math.sin(i / SR * 7.1)); mix(b, crackle(4.4, 46), 0, 1); return loopify(b, 0.5); }]
  };
  function render(name, v) { var s = 0; for (var i = 0; i < name.length; i++) s = (s * 31 + name.charCodeAt(i)) >>> 0; rs = (s + v * 7919 + 1) >>> 0; rnd(); rnd(); return norm(DEF[name][4](v), DEF[name][1]); }

  /* ---- Çalma: çeşitler, konum, yankı, sınırlayıcı ---- */
  var ctx = null, muted = false, raw = {}, bufs = {}, last = {}, lastV = {}, out, music, sfx, amb, wet, loops = {}, voices = 0;
  function data(name, v) { var k = name + v; return raw[k] || (raw[k] = render(name, v)); }
  // Sesler sayfa boştayken birer birer hazırlanır; hazır olmayan ilk çalışta üretilir
  var queue = []; Object.keys(DEF).forEach(function (n) { for (var v = 0; v < DEF[n][0]; v++) queue.push([n, v]); });
  function prepare() { var t0 = Date.now(); while (queue.length && Date.now() - t0 < 7) { var q = queue.shift(); if (!bufs[q[0] + q[1]]) data(q[0], q[1]); } if (queue.length) setTimeout(prepare, 24); }
  function buffer(name, v) {
    var k = name + v; if (bufs[k]) return bufs[k];
    var d = data(name, v), b = ctx.createBuffer(1, d.length, SR); b.getChannelData(0).set(d); delete raw[k]; return bufs[k] = b;
  }
  function gainNode(v, to) { var g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; }
  function asleep(e) { LOG.debug('ses', 'Ses uyanmadı ya da uyumadı', e); } // sonraki dokunuşta yeniden denenir
  var broken = false; // ses kurulamazsa oyun sessiz devam eder
  function ensure() { if (broken) return null; try { return open(); } catch (e) { broken = true; ctx = null; LOG.warn('ses', 'Ses açılamadı, oyun sessiz', e); return null; } }
  function open() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
      var lim = ctx.createDynamicsCompressor(); lim.threshold.value = -12; lim.knee.value = 10; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.16;
      out = gainNode(muted ? 0 : 0.72, ctx.destination); lim.connect(out);
      music = gainNode(0.46, lim); sfx = gainNode(0.85, lim); amb = gainNode(0.5, lim);
      // Mahzen yankısı: 1.9 saniyelik, giderek koyulaşan taş odası
      rs = 99; var R0 = ctx.sampleRate, n = Math.floor(R0 * 1.9), ir = ctx.createBuffer(2, n, R0); for (var c = 0; c < 2; c++) { var d = ir.getChannelData(c), lp = 0; for (var i = 0; i < n; i++) { var t = i / R0; lp += ((rnd() * 2 - 1) - lp) * (0.20 + 0.55 * Math.exp(-t * 3.2)); d[i] = t < 0.012 ? 0 : lp * Math.exp(-t * 3.1); } }
      var cv = ctx.createConvolver(); cv.buffer = ir; var hp = ctx.createBiquadFilter(); /* baslar yankılanıp çamurlaşmasın */ hp.type = 'highpass'; hp.frequency.value = 190; hp.connect(cv); wet = gainNode(1, hp); cv.connect(gainNode(1.6, lim));
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(asleep);
    return ctx;
  }
  function fire(name, bus, o) {
    o = o || {}; var D = DEF[name], v = Math.floor(mr() * D[0]); if (D[0] > 1 && v === lastV[name]) v = (v + 1) % D[0]; lastV[name] = v;
    var s = ctx.createBufferSource(), g = ctx.createGain(), at = o.at || ctx.currentTime, lvl = (o.gain === undefined ? 1 : o.gain); s.buffer = buffer(name, v); s.playbackRate.value = o.rate || 1; g.gain.value = lvl; s.connect(g);
    if (o.len) { g.gain.setValueAtTime(lvl, at + Math.max(0.02, o.len - 0.12)); g.gain.linearRampToValueAtTime(0.0001, at + o.len); }
    var end = g; if (o.pan && ctx.createStereoPanner) { end = ctx.createStereoPanner(); end.pan.value = o.pan; g.connect(end); } end.connect(bus);
    if (D[2]) { var w = gainNode(D[2] * (o.wet || 1), wet); end.connect(w); }
    s.start(at); if (o.len) s.stop(at + o.len + 0.05); voices++; s.onended = function () { voices--; s.disconnect(); g.disconnect(); if (end !== g) end.disconnect(); if (w) w.disconnect(); }; return s;
  }
  // o: { x, z } dünya konumu verilirse uzaklık ve yön duyulur; rate: perde; gain
  function play(name, o) {
    if (muted || !DEF[name] || !ensure() || voices > 40) return; o = o || {}; var t = ctx.currentTime, k = DEF[name]; if (last[name] && t - last[name] < k[3]) return; last[name] = t;
    var g = o.gain === undefined ? 1 : o.gain, pan = 0; if (o.x !== undefined) { var dx = o.x - player.x, dz = o.z - player.z, d = Math.hypot(dx, dz); if (d > 24) return; g *= 1 / (1 + Math.pow(d / 9, 2)); pan = Math.max(-0.75, Math.min(0.75, (dx - dz) * 0.7071 / 11)); }
    try { fire(name, sfx, { wet: o.wet, gain: g * (0.86 + mr() * 0.24), rate: (o.rate || 1) * (0.955 + mr() * 0.09), pan: pan }); } catch (e) { LOG.warn('ses', 'Çalınamadı: ' + name, e); }
  }

  /* ---- Müzik: ezgi yok. Uğultu, uzun sessizlik; tehlike yaklaşınca nabız ve uyumsuz teller ---- */
  var NEY = [[[4, 3], [5, 1], [4, 2], [3, 2], [2, 4]], [[4, 2], [3, 1], [2, 1], [1, 2], [0, 5]], [[7, 4], [6, 1], [5, 1], [4, 5]], [[0, 2], [1, 1], [2, 1], [3, 1], [4, 6]], [[5, 3], [4, 1], [3, 1], [2, 1], [1, 3], [0, 4]], [[4, 1], [6, 1], [7, 5], [5, 1], [4, 4]]];
  var TAN = [[0, null, null, 4, null, 3, 2, null], [0, null, 1, 2, null, null, 1, 0], [4, null, 3, null, 2, null, 1, null], [0, null, null, null, 2, 1, 0, null], [7, null, 5, 4, null, null, 2, null]];
  var OST = [[0, 0, 4, 0, 1, 0, 2, 1], [0, 0, 2, 1, 0, 0, 4, 3], [0, -1, 0, 1, 2, 1, 0, -1]], BOS = [[0, 0, 1, 0, 2, 0, 3, 2, 1], [4, 4, 5, 4, 3, 2, 3, 2, 1], [0, 0, 4, 0, 5, 0, 4, 2, 1]];
  var KOK = [0, -200, 100, -400, -100], M = { on: false, t: 0, step: 0, bar: 0, heat: 0, boss: 0, riff: null, neyAt: 0, mode: 0 };
  function pick(a) { return a[Math.floor(mr() * a.length)]; }
  // Melodi yok. Sakinken yalnız uğultu; düşman yaklaşınca aksak bir nabız ve gerilen teller; gardiyanda ağır darbeler.
  function beat(s, at, spb, root) {
    var h = M.heat, r = Math.pow(2, root / 1200);
    if (M.mode === 0) return;
    if (M.mode === 1) {
      if (s === 0 || s === 3) fire('dum', music, { at: at, gain: (s ? 0.42 : 0.66) * (0.5 + 0.5 * h), rate: 0.72 * r }); if (h > 0.5 && s === 5) fire('dum', music, { at: at, gain: 0.40 * h, rate: 0.66 * r }); if (h > 0.55 && (s === 6 || s === 7)) fire('ka', music, { at: at, gain: 0.26, rate: 0.6 });
      if (s === 0 && M.bar % 2 === 0) fire('dis', music, { at: at, gain: 0.30 + 0.45 * h, rate: r * (h > 0.6 ? 1.06 : 1) }); return;
    }
    if (s === 0 || s === 5) fire('kos', music, { at: at, gain: s ? 0.62 : 0.86, rate: 0.80 }); if (s === 7) fire('dum', music, { at: at, gain: 0.5, rate: 0.7 }); if (s === 2 && M.bar % 2) fire('chainDrag', music, { at: at, gain: 0.42, rate: 0.8 });
    if (s === 0) fire('dis', music, { at: at, gain: 0.62, rate: r * [0.5, 0.53, 0.5, 0.561][M.bar % 4] }); if (M.boss > 1 && s === 0 && M.bar % 2) fire('dis', music, { at: at, gain: 0.46, rate: r * 1.06 }); if (M.boss > 1 && (s === 3 || s === 8)) fire('dum', music, { at: at, gain: 0.5, rate: 0.62 });
  }
  function loop(name, bus, g) { var s = ctx.createBufferSource(), n = gainNode(g, bus); s.buffer = buffer(name, 0); s.loop = true; s.connect(n); s.start(); return n; }
  function start() { // ilk dokunuşta
    if (!ensure() || M.on) return; M.on = true; loops.drone = loop('drone', music, 0.0); loops.wind = loop('wind', amb, 0.0); loops.torch = loop('torch', amb, 0.0); M.t = ctx.currentTime + 0.4; M.drip = 2;
  }
  // i: { danger 0..1, boss 0|1|2, fire 0..1, low, floor, quiet }
  function tick(dt, i) {
    if (!ctx || !M.on || muted || ctx.state !== 'running') return; var now = ctx.currentTime;
    M.heat += (i.danger - M.heat) * Math.min(1, dt * (i.danger > M.heat ? 1.1 : 0.22)); M.boss = i.boss;
    if (loops.drone) { loops.drone.gain.setTargetAtTime(i.hush > 0 ? 0.04 : i.quiet ? 0.46 : 0.34 + 0.30 * (i.fear || 0), now, i.hush > 0 ? 0.15 : 1.4); loops.wind.gain.setTargetAtTime(0.16 * (1 - 0.7 * (i.fear || 0)), now, 1.2); loops.torch.gain.setTargetAtTime(0.13 + 0.30 * i.fire, now, 0.4); music.gain.setTargetAtTime(i.duck ? 0.15 : 0.46, now, i.duck ? 0.12 : 0.9); }
    if (M.t < now - 0.3) M.t = now + 0.05;
    var root = KOK[(i.floor - 1) % KOK.length];
    while (M.t < now + 0.22) {
      var N = M.mode === 2 ? 9 : 8; if (M.step === 0) M.mode = i.hush > 0 ? 0 : i.boss ? 2 : M.heat > 0.22 ? 1 : 0; N = M.mode === 2 ? 9 : 8;
      var spb = M.mode === 2 ? 0.30 - (M.boss > 1 ? 0.05 : 0) : M.mode === 1 ? 0.33 - 0.07 * M.heat : 0.42; try { beat(M.step, M.t, spb, root); } catch (e) { LOG.warn('ses', 'Müzik vuruşu atlandı', e); } M.t += spb; if (++M.step >= N) { M.step = 0; M.bar++; }
    }
    if (!i.quiet) {
      M.drip -= dt; if (M.drip <= 0) { M.drip = 4 + mr() * 9; if (M.heat < 0.4 && !(i.hush > 0)) { var q = mr(), nm = q < 0.42 ? 'drip' : q < 0.58 ? 'drag' : q < 0.72 ? 'knock' : q < 0.88 ? 'moan' : 'breath'; fire(nm, amb, { gain: nm === 'drip' ? 0.3 + mr() * 0.4 : 0.34 + mr() * 0.3, rate: (nm === 'moan' ? 0.7 : 0.88) + mr() * 0.2, pan: mr() < 0.5 ? -0.85 : 0.85, wet: 1.6 }); } }
      if (i.low) { M.hb = (M.hb || 0) - dt; if (M.hb <= 0) { M.hb = 0.92; play('heart'); } }
    }
  }
  function toggleMute() { muted = !muted; if (out) out.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.03); return muted; }
  document.addEventListener('visibilitychange', function () { if (!ctx) return; if (document.hidden) ctx.suspend().catch(asleep); else if (M.on) ctx.resume().catch(asleep); });
  setTimeout(prepare, 400);

  return { play: play, start: start, tick: tick, toggleMute: toggleMute, synth: { render: render, def: DEF, rate: SR }, music: M };
})();

'use strict';

/* =========================================================
   7. BUILD FLOOR & DYNAMIC WALL CUTAWAY
   ========================================================= */

// Bu katın planı; Sonsuz'da listenin bittiği yerden devam eder
function floorPlan() {
  var L = BALANCE.depth[state.maxFloors === 2 ? 'quick' : 'standard'], f = state.floor; // eski Hızlı kayıt 2 katını korur
  if (f <= L.length) return L[f - 1];
  var E = BALANCE.depth.endless, over = f - L.length, last = L[L.length - 1], warden = f % E.wardenEvery === 0;
  return {
    count: [Math.min(E.maxCount - 1, last.count[0] + Math.floor(over / 3)), Math.min(E.maxCount, last.count[1] + Math.floor(over / 2))],
    mix: last.mix, keeper: warden ? 'crypt_warden' : E.keepers[f % E.keepers.length], guards: warden ? 0 : 3,
    elite: Math.min(E.maxElite, last.elite + over * E.elite), ambush: 1, traps: over > 3 ? 3 : 2, halls: Math.min(8, 6 + Math.floor(over / 2)), embers: 2,
    hp: last.hp + over * E.hp, dmg: last.dmg + over * E.dmg
  };
}
function pickType(mix, heat) {
  var k = Object.keys(mix), total = 0, i, w = [];
  for (i = 0; i < k.length; i++) {
    var heavy = k[i] !== 'rag_runner' && k[i] !== 'skeleton_warrior';
    w[i] = mix[k[i]] * (heat == null ? 1 : heavy ? 0.4 + heat : 1.35 - heat * 0.7);
    total += w[i];
  }
  var r = Math.random() * total; for (i = 0; i < k.length - 1; i++) if ((r -= w[i]) < 0) break;
  return k[i];
}
function inAnyRoom(gx, gz) {
  for (var i = 0; i < state.rooms.length; i++) { var r = state.rooms[i]; if (gx >= r.x && gx < r.x + r.w && gz >= r.z && gz < r.z + r.h) return true; }
  return false;
}
function spawnHalls(plan) {
  var want = plan.halls || 0, placed = 0, size = state.gridSize, start = state.rooms[0];
  for (var t = 0; t < 90 && placed < want; t++) {
    var gx = 1 + Math.floor(Math.random() * (size - 2)), gz = 1 + Math.floor(Math.random() * (size - 2));
    if (state.grid[gz * size + gx] !== TILE.FLOOR || inAnyRoom(gx, gz)) continue;
    var x = gx * TILE_SIZE, z = gz * TILE_SIZE, far = Math.hypot(x - start.cx * TILE_SIZE, z - start.cz * TILE_SIZE);
    if (far < 12 || isBlocked(x, z, 0.5) || trapAt(x, z, 0.4)) continue;
    if (Math.random() > 0.28 + Math.min(0.55, far / 70)) continue;
    spawnMaybeElite(pickType(plan.mix, Math.min(1, far / 46)), x, z);
    placed++;
  }
}
function spawnInRoom(rm, type, heat) {
  for (var i = 0; i < 12; i++) {
    var x = (rm.x + 1 + Math.random() * (rm.w - 2)) * TILE_SIZE, z = (rm.z + 1 + Math.random() * (rm.h - 2)) * TILE_SIZE;
    if (!isBlocked(x, z, 0.5) && (i > 8 || !trapAt(x, z, 0.4))) {
      var e = spawnMaybeElite(type, x, z);
      if (e && heat) { e.maxHp = e.hp = Math.max(1, Math.round(e.maxHp * (0.92 + heat * 0.22))); }
      return e;
    }
  }
}

function buildCacheMesh(kind) {
  var m = new THREE.Mesh(geo('cache.' + kind, function (S) {
    if (kind === 'potion') { S.add(cyl(0.07, 0.09, 0.22, 7), 0x6a3030, mat4(0, 0.16, 0), K2); S.add(cyl(0.03, 0.03, 0.08, 6), PAL.woodDk, mat4(0, 0.30, 0), K2); }
    else { S.add(cyl(0.11, 0.11, 0.04, 8), PAL.gold, mat4(0, 0.08, 0), MET); S.add(cyl(0.08, 0.08, 0.03, 8), 0x7d6439, mat4(0.04, 0.12, 0.02), MET); }
  }), ART.solidMat);
  return m;
}
function placeCaches(rooms) {
  var n = 0, want = 2 + (state.floor > 2 ? 1 : 0);
  for (var i = 1; i < rooms.length - 1 && n < want; i++) {
    var rm = rooms[i], x = (rm.x + 1.1) * TILE_SIZE, z = (rm.z + 1.1) * TILE_SIZE;
    if (isBlocked(x, z, 0.4) || trapAt(x, z, 0.3)) continue;
    var kind = n % 2 ? 'gold' : 'potion', mesh = buildCacheMesh(kind);
    mesh.position.set(x, 0, z); worldGroup.add(mesh);
    state.caches.push({ x: x, z: z, kind: kind, gold: 8 + state.floor * 3, taken: false, mesh: mesh });
    n++;
  }
}
function spawnAlone(rm, type) { // tanıtım: seçkin olmaz, odanın ortasına yakın durur
  var x = rm.cx * TILE_SIZE, z = rm.cz * TILE_SIZE;
  if (state.shrines.some(function (s) { return s.x === x && s.z === z; })) z += TILE_SIZE;
  if (trapAt(x, z, 0.4)) for (var i = 0; i < 20; i++) { // tuzağın içinde başlamasın
    var a = (rm.x + 0.4 + Math.random() * (rm.w - 1.8)) * TILE_SIZE, b = (rm.z + 0.4 + Math.random() * (rm.h - 1.8)) * TILE_SIZE;
    if (!isBlocked(a, b, 0.5) && !trapAt(a, b, 0.4)) { x = a; z = b; break; }
  }
  spawnEnemy(type, x, z);
}

// saved: kayıttan açılan katın haritası; o zaman yalnız taş kurulur, içini placeSave doldurur (kayit.js)
function buildFloor(saved) {
  clearWorld();
  var size = saved ? saved.size : state.maxFloors === 2 ? 36 : 44;
  var roomCount = state.maxFloors === 2 ? 7 : 10;
  var d = saved || generateDungeon(size, roomCount);
  state.grid = d.grid;
  state.gridSize = size;
  state.explored = new Uint8Array(size * size);
  var plan = state.plan = floorPlan();
  // Odalar başlangıca yürüme uzaklığına göre dizilir: ilk oda en yakını, bekçinin odası en uzağı
  var s0 = d.rooms[0];
  d.rooms.forEach(function (r) { r.far = r === s0 ? -1 : findPath(s0.cx * TILE_SIZE, s0.cz * TILE_SIZE, r.cx * TILE_SIZE, r.cz * TILE_SIZE).length; });
  d.rooms.sort(function (a, b) { return a.far - b.far; });
  state.rooms = d.rooms;

  buildFloorArt(d);

  // Spawn Player in Room 0
  var spawnRoom = d.rooms[0];
  player.x = spawnRoom.cx * TILE_SIZE;
  player.z = spawnRoom.cz * TILE_SIZE;
  ensureHeroMesh();
  player.mesh.position.set(player.x, 0, player.z);
  worldGroup.add(player.mesh);
  updateHeroWeaponMesh();

  // Weapon range ring + target lock star + click-move marker
  state.rangeRingMesh = new THREE.Mesh(RING_GEO.range, uiRingMat(0xb08a5c, 0.13));
  state.targetRingMesh = new THREE.Mesh(RING_GEO.target, uiRingMat(0xb8321e, 0.75));
  state.moveMarker = new THREE.Mesh(RING_GEO.marker, uiRingMat(0xb08a5c, 0.6));
  [state.rangeRingMesh, state.targetRingMesh, state.moveMarker].forEach(function (r) { r.renderOrder = 3; r.position.y = 0.05; worldGroup.add(r); });
  state.targetRingMesh.visible = state.moveMarker.visible = false;
  state.rangeRingMesh.position.set(player.x, 0.05, player.z);
  updateRangeRing();
  FX.attach();
  if (saved) return;

  // Populate Rooms: Pillars, Barrels, Shrines, Enemies, Boss
  var shrineTypes = ['blood', 'ember', 'eye'];
  var shrineNames = { blood: 'Kan Sunağı', ember: 'Köz Sunağı', eye: 'Göz Sunağı' };
  var shrineDescs = {
    blood: 'Canını tamamen doldurur ve +1 İksir verir.',
    ember: '25 saniye boyunca +%30 Hasar verir.',
    eye: 'Tüm kat haritasını açar ve görüşünü %25 artırır.'
  };
  var shrinePlaced = false;
  // Pusu odası: tanıtım odalarından ve sunaktan uzak, bekçiden önce bir yer
  var ambushAt = -1, spots = [];
  for (var ai = (plan.intro ? plan.intro.length : 0) + 2; ai < d.rooms.length - 1; ai++) if (ai !== Math.floor(d.rooms.length / 2)) spots.push(ai);
  if (plan.ambush && spots.length) ambushAt = spots[Math.floor(Math.random() * spots.length)];

  placeTraps(d.rooms, plan, ambushAt);
  placeEmbers(d.rooms, plan, ambushAt);

  for (var ri = 1; ri < d.rooms.length; ri++) {
    var rm = d.rooms[ri];
    var isBossRoom = (ri === d.rooms.length - 1);

    // Pillars in larger rooms
    if (rm.w >= 7 && rm.h >= 7) {
      var pCoords = [
        [(rm.x + 1.5) * TILE_SIZE, (rm.z + 1.5) * TILE_SIZE],
        [(rm.x + rm.w - 2.5) * TILE_SIZE, (rm.z + 1.5) * TILE_SIZE],
        [(rm.x + 1.5) * TILE_SIZE, (rm.z + rm.h - 2.5) * TILE_SIZE],
        [(rm.x + rm.w - 2.5) * TILE_SIZE, (rm.z + rm.h - 2.5) * TILE_SIZE]
      ];
      for (var pc = 0; pc < pCoords.length; pc++) {
        var pm = buildPillar(pc === 3); // kameraya en yakın sütun kırık: görüşü kapatmaz
        pm.position.set(pCoords[pc][0], 0, pCoords[pc][1]);
        worldGroup.add(pm);
        state.pillars.push({ x: pCoords[pc][0], z: pCoords[pc][1], mesh: pm });
      }
    }

    // Breakable Barrels
    var bCount = 1 + Math.floor(Math.random() * 2);
    for (var bi = 0; bi < bCount; bi++) {
      var bx = (rm.x + 1 + Math.random() * (rm.w - 2)) * TILE_SIZE;
      var bz = (rm.z + 1 + Math.random() * (rm.h - 2)) * TILE_SIZE;
      if (!isBlocked(bx, bz, 0.5) && !trapAt(bx, bz, 0.3)) {
        placeBarrel(bx, bz);
      }
    }

    // Interactive Shrine in a mid room
    if (!shrinePlaced && !isBossRoom && ri === Math.floor(d.rooms.length / 2)) {
      shrinePlaced = true;
      var stype = shrineTypes[Math.floor(Math.random() * shrineTypes.length)];
      var sm = buildShrineMesh(stype);
      var sx = rm.cx * TILE_SIZE, sz = rm.cz * TILE_SIZE;
      sm.position.set(sx, 0, sz);
      worldGroup.add(sm);
      state.shrines.push({
        x: sx, z: sz, type: stype, used: false,
        name: shrineNames[stype], desc: shrineDescs[stype], mesh: sm
      });
    }

    // Düşmanlar: ilk oda sakin, sonrası planın izin verdiği kadar kalabalık; son oda merdiveni tutanın
    var n;
    if (isBossRoom) {
      if (plan.keeper === 'crypt_warden') spawnBoss(rm.cx * TILE_SIZE, rm.cz * TILE_SIZE);
      else spawnKeeper(plan.keeper, rm.cx * TILE_SIZE, rm.cz * TILE_SIZE);
      for (n = 0; n < plan.guards; n++) spawnInRoom(rm, pickType(plan.mix, 1), 1);
    } else if (plan.intro && plan.intro[ri - 1]) {
      spawnAlone(rm, plan.intro[ri - 1]);
    } else if (ri === ambushAt) {
      state.ambush = { room: rm, list: null };
    } else {
      var heat = d.rooms.length <= 3 ? 0 : (ri - 1) / (d.rooms.length - 2); // 0 yakın oda, 1 bekçiye en yakın savaş odası
      var eCount = Math.round(plan.count[0] + (plan.count[1] - plan.count[0]) * heat);
      if (ri > 1 && heat < 0.45 && Math.random() < 0.35) eCount = Math.max(2, eCount - 1); // bazı yakın odalar daha tenha kalır
      for (n = 0; n < eCount; n++) spawnInRoom(rm, pickType(plan.mix, heat), heat);
    }
  }

  // Kat başına bir iki şamdan, duvara yakın. Pusu odası boş görünmeli, oraya konmaz
  var lit = 1 + Math.floor(Math.random() * 2), start = d.rooms[0], cn, cx, cz;
  for (var ti = 0; ti < 12 && lit > 0; ti++) {
    cn = 1 + Math.floor(Math.random() * (d.rooms.length - 2)); if (cn === ambushAt) continue;
    rm = d.rooms[cn]; cx = (rm.x + (Math.random() < 0.5 ? 0.9 : rm.w - 1.9)) * TILE_SIZE; cz = (rm.z + 1 + Math.random() * (rm.h - 3)) * TILE_SIZE;
    if (!isBlocked(cx, cz, 0.6) && !trapAt(cx, cz, 0.3) && !state.tools.some(function (t) { return Math.hypot(t.x - cx, t.z - cz) < 8; })) { placeCandle(cx, cz, BALANCE.candle.hits); lit--; }
  }
  spawnHalls(plan);
  placeCaches(d.rooms);
  // Koşunun başında, ilk odada birinin bıraktığı kürek
  if (state.floor === 1) for (ti = 0; ti < 16; ti++) {
    cx = player.x + Math.cos(ti * 0.9 + 0.6) * (3.4 - ti * 0.05); cz = player.z + Math.sin(ti * 0.9 + 0.6) * (3.4 - ti * 0.05);
    if (!isBlocked(cx, cz, 0.6) && walkClear(player.x, player.z, cx, cz, 0.3)) { placeLoot(cx, cz, weaponItem(BALANCE.shovel, 'common', 1)); break; }
  }

  document.getElementById('boss-bar-wrap').style.display = 'none';
  document.getElementById('boss-title').textContent = state.boss.name;
  var tale = heroClass(state.hero).enter;
  showBanner(state.floor === 1 && tale ? tale : ['Mezarların yarısı boş.', 'Fenerini görüyorlar.', 'Biri onları topluyor.', 'Bir mezar da senin için açılmış.', 'Bu ayak sesleri senin değil.', 'Adını biliyorlar.'][(state.floor - 1) % 6]);
  updateGoal();
  updateHUD();
}

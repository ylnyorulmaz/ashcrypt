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
    elite: Math.min(E.maxElite, last.elite + over * E.elite), ambush: 1, traps: over > 3 ? 3 : 2,
    hp: last.hp + over * E.hp, dmg: last.dmg + over * E.dmg
  };
}
function pickType(mix) {
  var k = Object.keys(mix), total = 0, i; for (i = 0; i < k.length; i++) total += mix[k[i]];
  var r = Math.random() * total; for (i = 0; i < k.length - 1; i++) if ((r -= mix[k[i]]) < 0) break;
  return k[i];
}
function spawnInRoom(rm, type) {
  for (var i = 0; i < 12; i++) {
    var x = (rm.x + 1 + Math.random() * (rm.w - 2)) * TILE_SIZE, z = (rm.z + 1 + Math.random() * (rm.h - 2)) * TILE_SIZE;
    if (!isBlocked(x, z, 0.5) && (i > 8 || !trapAt(x, z, 0.4))) return spawnMaybeElite(type, x, z);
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
      for (n = 0; n < plan.guards; n++) spawnInRoom(rm, pickType(plan.mix));
    } else if (plan.intro && plan.intro[ri - 1]) {
      spawnAlone(rm, plan.intro[ri - 1]);
    } else if (ri === ambushAt) {
      state.ambush = { room: rm, list: null };
    } else {
      var eCount = ri === 1 ? plan.count[0] : plan.count[0] + Math.floor(Math.random() * (plan.count[1] - plan.count[0] + 1));
      for (n = 0; n < eCount; n++) spawnInRoom(rm, pickType(plan.mix));
    }
  }

  // Kat başına bir iki şamdan, duvara yakın. Pusu odası boş görünmeli, oraya konmaz
  var lit = 1 + Math.floor(Math.random() * 2), start = d.rooms[0], cn, cx, cz;
  for (var ti = 0; ti < 12 && lit > 0; ti++) {
    cn = 1 + Math.floor(Math.random() * (d.rooms.length - 2)); if (cn === ambushAt) continue;
    rm = d.rooms[cn]; cx = (rm.x + (Math.random() < 0.5 ? 0.9 : rm.w - 1.9)) * TILE_SIZE; cz = (rm.z + 1 + Math.random() * (rm.h - 3)) * TILE_SIZE;
    if (!isBlocked(cx, cz, 0.6) && !trapAt(cx, cz, 0.3) && !state.tools.some(function (t) { return Math.hypot(t.x - cx, t.z - cz) < 8; })) { placeCandle(cx, cz, BALANCE.candle.hits); lit--; }
  }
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

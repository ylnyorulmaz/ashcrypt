'use strict';

/* =========================================================
   6. PROCEDURAL DUNGEON GENERATOR & 2D DDA LINE OF SIGHT
   ========================================================= */
function generateDungeon(size, roomCount) {
  var grid = new Uint8Array(size * size);
  var rooms = [];

  function setT(x, z, v) {
    if (x > 0 && x < size - 1 && z > 0 && z < size - 1) grid[z * size + x] = v;
  }
  function getT(x, z) {
    if (x < 0 || x >= size || z < 0 || z >= size) return TILE.VOID;
    return grid[z * size + x];
  }

  for (var attempt = 0; attempt < roomCount * 10 && rooms.length < roomCount; attempt++) {
    var w = 5 + Math.floor(Math.random() * 5);
    var h = 5 + Math.floor(Math.random() * 5);
    var x = 2 + Math.floor(Math.random() * (size - w - 4));
    var z = 2 + Math.floor(Math.random() * (size - h - 4));
    var overlaps = false;
    for (var i = 0; i < rooms.length; i++) {
      var r = rooms[i];
      if (x < r.x + r.w + 2 && x + w + 2 > r.x && z < r.z + r.h + 2 && z + h + 2 > r.z) {
        overlaps = true; break;
      }
    }
    if (overlaps) continue;
    var room = { x: x, z: z, w: w, h: h, cx: Math.floor(x + w / 2), cz: Math.floor(z + h / 2) };
    rooms.push(room);
    for (var rz = z; rz < z + h; rz++) {
      for (var rx = x; rx < x + w; rx++) setT(rx, rz, TILE.FLOOR);
    }
  }

  for (var i2 = 1; i2 < rooms.length; i2++) {
    var a = rooms[i2 - 1], b = rooms[i2];
    var cx = a.cx, cz = a.cz;
    while (cx !== b.cx) {
      setT(cx, cz, TILE.FLOOR); setT(cx, cz + 1, TILE.FLOOR);
      cx += (b.cx > cx ? 1 : -1);
    }
    while (cz !== b.cz) {
      setT(cx, cz, TILE.FLOOR); setT(cx + 1, cz, TILE.FLOOR);
      cz += (b.cz > cz ? 1 : -1);
    }
  }

  for (var gz = 1; gz < size - 1; gz++) {
    for (var gx = 1; gx < size - 1; gx++) {
      if (getT(gx, gz) !== TILE.VOID) continue;
      var touches = false;
      for (var dz = -1; dz <= 1 && !touches; dz++) {
        for (var dx = -1; dx <= 1; dx++) {
          if (getT(gx + dx, gz + dz) === TILE.FLOOR) { touches = true; break; }
        }
      }
      if (touches) setT(gx, gz, TILE.WALL);
    }
  }

  return { grid: grid, size: size, rooms: rooms };
}

function hasLineOfSight(ax, az, bx, bz, maxDist) {
  var distSq = (bx - ax) * (bx - ax) + (bz - az) * (bz - az);
  if (distSq > maxDist * maxDist) return false;
  var size = state.gridSize;
  var grid = state.grid;
  var x0 = ax / TILE_SIZE + 0.5, z0 = az / TILE_SIZE + 0.5;
  var x1 = bx / TILE_SIZE + 0.5, z1 = bz / TILE_SIZE + 0.5;
  var mapX = Math.floor(x0), mapZ = Math.floor(z0);
  var endX = Math.floor(x1), endZ = Math.floor(z1);
  var dx = x1 - x0, dz = z1 - z0;
  var deltaX = dx === 0 ? 1e30 : Math.abs(1 / dx);
  var deltaZ = dz === 0 ? 1e30 : Math.abs(1 / dz);
  var stepX = dx < 0 ? -1 : 1;
  var stepZ = dz < 0 ? -1 : 1;
  var sideX = dx < 0 ? (x0 - mapX) * deltaX : (mapX + 1 - x0) * deltaX;
  var sideZ = dz < 0 ? (z0 - mapZ) * deltaZ : (mapZ + 1 - z0) * deltaZ;
  var steps = 0, maxSteps = Math.abs(endX - mapX) + Math.abs(endZ - mapZ) + 2;

  while ((mapX !== endX || mapZ !== endZ) && steps++ < maxSteps) {
    if (sideX < sideZ) { sideX += deltaX; mapX += stepX; }
    else { sideZ += deltaZ; mapZ += stepZ; }
    if (mapX < 0 || mapX >= size || mapZ < 0 || mapZ >= size) return false;
    if (grid[mapZ * size + mapX] === TILE.WALL) return false;
  }
  return true;
}

function isBlocked(wx, wz, radius) {
  var r = radius || 0.42;
  var checks = [[wx - r, wz - r], [wx + r, wz - r], [wx - r, wz + r], [wx + r, wz + r]];
  for (var i = 0; i < checks.length; i++) {
    var gx = Math.floor(checks[i][0] / TILE_SIZE + 0.5);
    var gz = Math.floor(checks[i][1] / TILE_SIZE + 0.5);
    if (gx < 0 || gx >= state.gridSize || gz < 0 || gz >= state.gridSize) return true;
    if (state.grid[gz * state.gridSize + gx] !== TILE.FLOOR) return true;
  }
  for (var p = 0; p < state.pillars.length; p++) {
    var pl = state.pillars[p];
    var dx = wx - pl.x, dz = wz - pl.z;
    if (dx * dx + dz * dz < (r + 0.55) * (r + 0.55)) return true;
  }
  return false;
}

/* Tıkla-yürü yol bulma: ızgarada BFS, sonra düz yürünebilen en uzak noktaya kısaltma */
function walkClear(ax, az, bx, bz, r) {
  var d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.3);
  for (var i = 1; i <= n; i++) if (isBlocked(ax + (bx - ax) * i / n, az + (bz - az) * i / n, r || 0.42)) return false;
  return true;
}
// but: verilirse tuzaklara girmez (içinden çıkabilir); but'un kendisi serbesttir. null hepsinden kaçınır
function findPath(ax, az, bx, bz, but) {
  var n = state.gridSize, g = state.grid, prev = new Int32Array(n * n).fill(-2);
  var sx = Math.floor(ax / TILE_SIZE + 0.5), sz = Math.floor(az / TILE_SIZE + 0.5), start = sz * n + sx, q = [start], best = start, bestD = 1e9;
  prev[start] = -1;
  var inside = but !== undefined && trapAt(ax, az); // tuzağın içindeyse çıkana kadar içinden yürür
  for (var h = 0; h < q.length; h++) {
    var c = q[h], cx = c % n, cz = (c / n) | 0, d = Math.hypot(cx * TILE_SIZE - bx, cz * TILE_SIZE - bz);
    if (d < bestD - 0.01) { bestD = d; best = c; } // hedef duvarsa ona en yakın ulaşılabilir karo
    if (d < TILE_SIZE * 0.5) break;
    var nb = [c + 1, c - 1, c + n, c - n];
    for (var k = 0; k < 4; k++) if (prev[nb[k]] === -2 && g[nb[k]] === TILE.FLOOR && (but === undefined || !trapTile(nb[k] % n, (nb[k] / n) | 0, but) || inside && trapTile(cx, cz, but))) { prev[nb[k]] = c; q.push(nb[k]); }
  }
  var path = [];
  for (var p = best; p !== -1; p = prev[p]) path.push({ x: (p % n) * TILE_SIZE, z: ((p / n) | 0) * TILE_SIZE });
  return path.reverse();
}
function pathStep(mt, tx, tz, dt) {
  mt.wait = (mt.wait || 0) - dt;
  if (mt.step && mt.wait > 0 && Math.hypot(mt.step.x - player.x, mt.step.z - player.z) > 0.25) return mt.step;
  mt.wait = 0.2;
  var but = state.traps.length ? trapAt(tx, tz) : undefined; // tuzağın içine tıklandıysa bilerek basılır, öbürlerinin çevresinden dolaşılır
  if (walkClear(player.x, player.z, tx, tz) && (but === undefined || dryLine(player.x, player.z, tx, tz, but))) return (mt.step = { x: tx, z: tz });
  var path = findPath(player.x, player.z, tx, tz), end = path[path.length - 1];
  if (but !== undefined) { var dry = findPath(player.x, player.z, tx, tz, but), de = dry[dry.length - 1]; if (de.x === end.x && de.z === end.z) path = dry; else but = undefined; }
  if (!mt.enemy && !mt.barrel) {
    // Zemine tıklandıysa ve nokta yürünemiyorsa hedefi en yakın karoya çek
    if (isBlocked(tx, tz, 0.42)) {
      mt.x = end.x + Math.max(-0.55, Math.min(0.55, tx - end.x));
      mt.z = end.z + Math.max(-0.55, Math.min(0.55, tz - end.z));
      if (isBlocked(mt.x, mt.z, 0.42)) { mt.x = end.x; mt.z = end.z; } // sütun dibi
      if (state.moveMarker) state.moveMarker.position.set(mt.x, 0.06, mt.z);
    }
    path.push({ x: mt.x, z: mt.z });
  }
  return (mt.step = farthestClear(player, path, undefined, but));
}
function dryLine(ax, az, bx, bz, but) { // düz çizgi bir tuzağa girmiyor mu
  var n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3), was = trapAt(ax, az);
  for (var i = 1; i <= n; i++) { var t = trapAt(ax + (bx - ax) * i / n, az + (bz - az) * i / n, 0.1); if (t && t !== but && t !== was) return false; if (!t) was = null; }
  return true;
}
function farthestClear(o, path, r, but) { // yolda düz yürünebilen en uzak nokta
  var pick = path[1] || path[0];
  for (var i = 1; i < path.length; i++) { if (walkClear(o.x, o.z, path[i].x, path[i].z, r) && (but === undefined || dryLine(o.x, o.z, path[i].x, path[i].z, but))) pick = path[i]; else if (i > 1) break; }
  return pick;
}

function moveWithSlide(entity, dx, dz, radius) {
  if (!isBlocked(entity.x + dx, entity.z, radius)) entity.x += dx;
  if (!isBlocked(entity.x, entity.z + dz, radius)) entity.z += dz;
}

// Kata özel geometri ve malzemeleri boşalt; paylaşılan modeller (GEO) kalır
function disposeOwn(obj) {
  if (obj.userData.own) obj.geometry.dispose();
  if (obj.userData.ownMat) obj.userData.ownMat.dispose();
}

function clearWorld() {
  while (worldGroup.children.length) {
    var obj = worldGroup.children[0];
    worldGroup.remove(obj);
    disposeOwn(obj);
  }
  FX.clear();
  state.pillars = [];
  state.barrels = [];
  state.tools = [];
  state.shrines = [];
  state.hearths = [];
  state.caches = [];
  state.traps = [];
  state.stairs = null;
  state.enemies = [];
  deadQueue.length = 0;
  state.boss = null;
  state.projectiles = [];
  state.loots = [];
  state.hazards = [];
  state.curseBlasts = [];
  state.risers = [];
  state.ambush = null;
  state.moveTarget = null;
  state.moveMarker = null;
}

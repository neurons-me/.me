/*! Fuel-AI-Decides model 0.1.0 · "La IA decide, .me calcula" — red nacional de combustible
 * Shared by the page Web Worker (importScripts). Plain ES5-style, no imports.
 *
 * Modelo sintético de referencia sobre this.me@4.2.1 (no es un dataset operativo real):
 *   12 corredores, 1,248 puntos de carga/entrega, 3,120 rutas y 1,900 ranuras de flota
 *   (1,000 unidades base + cupo para agregar Fulls / Sencillos / Pipas urbanas).
 * Cada unidad vive en el núcleo con posición (hub, km al punto de carga) y estatus
 *   (0 disponible, 1 cargado, 2 en_ruta, 3 en_mantenimiento).
 * assignable / enMant / esCargado / activa son fórmulas booleanas reales.
 * La asignación escribe litrosAsig y hechos de corredor; asignacion.rev dispara la ola O(k).
 */
(function (root) {
  var VERSION = "0.1.0";
  var POLICY = { id: "min-trabajo-min-costo", version: 1, label: "policy:min-trabajo-min-costo@1" };
  var ST = { DISPONIBLE: 0, CARGADO: 1, EN_RUTA: 2, MANTENIMIENTO: 3 };
  var ST_NAME = ["disponible", "cargado", "en_ruta", "en_mantenimiento"];
  var ST_LABEL = ["Disponible", "Cargado", "En ruta", "En mantenimiento"];
  var PROD = [null, { k: "magna", name: "Magna" }, { k: "premium", name: "Premium" }, { k: "diesel", name: "Diésel" }];
  var EQ = [
    { k: "full", name: "Full doble remolque", short: "Full", cap: 62000, costKm: 28.5, speed: 68, hours: 16, loadH: 2.4, urban: 0.18, wage: 280 },
    { k: "sencillo", name: "Sencillo", short: "Sencillo", cap: 31000, costKm: 22.0, speed: 58, hours: 16, loadH: 1.8, urban: 0.70, wage: 250 },
    { k: "urbana", name: "Pipa urbana", short: "Urbana", cap: 20000, costKm: 18.5, speed: 38, hours: 14, loadH: 1.2, urban: 1.00, wage: 230 }
  ];
  var FULL_BASE = 320, FULL_MAX = 520;
  var SEN_BASE = 400, SEN_SLOT0 = 521, SEN_MAX = 800;
  var URB_BASE = 280, URB_SLOT0 = 1321, URB_MAX = 580;
  var N_SLOTS = 1900;
  var N_CORR = 12, PTS_PER = 104, RTS_PER = 260;
  var N_PUNTOS = N_CORR * PTS_PER, N_RUTAS = N_CORR * RTS_PER;
  var TARGET0 = 22000000, PCT_MANT0 = 0.08;
  var CORREDORES = [
    { k: "TUL-VMX", name: "Tula → Valle de México", tad: "Tula", dest: "Valle de México", km: 95, urban: 0.72, share: 0.18, lat: 19.95, lon: -99.50 },
    { k: "CAD-NOR", name: "Cadereyta → Norte", tad: "Cadereyta", dest: "Norte (Monterrey)", km: 420, urban: 0.22, share: 0.10, lat: 25.60, lon: -100.00 },
    { k: "SAL-BJI", name: "Salamanca → Bajío", tad: "Salamanca", dest: "Bajío", km: 180, urban: 0.40, share: 0.11, lat: 20.57, lon: -101.20 },
    { k: "VER-GOL", name: "Veracruz → Golfo/Centro", tad: "Veracruz", dest: "Golfo/Centro", km: 310, urban: 0.28, share: 0.10, lat: 19.18, lon: -96.14 },
    { k: "MIN-SUR", name: "Minatitlán → Sureste", tad: "Minatitlán", dest: "Sureste", km: 260, urban: 0.30, share: 0.07, lat: 17.98, lon: -94.55 },
    { k: "SCZ-PAC", name: "Salina Cruz → Pacífico", tad: "Salina Cruz", dest: "Pacífico Sur", km: 380, urban: 0.20, share: 0.06, lat: 16.19, lon: -95.19 },
    { k: "MAD-GNO", name: "Madero → Golfo Norte", tad: "Madero", dest: "Golfo Norte", km: 240, urban: 0.25, share: 0.07, lat: 22.25, lon: -97.84 },
    { k: "TUL-CEN", name: "Tula → Centro", tad: "Tula", dest: "Centro", km: 140, urban: 0.45, share: 0.08, lat: 20.12, lon: -99.28 },
    { k: "SAL-OCC", name: "Salamanca → Occidente", tad: "Salamanca", dest: "Occidente (Guadalajara)", km: 280, urban: 0.35, share: 0.08, lat: 20.70, lon: -102.50 },
    { k: "CAD-FRO", name: "Cadereyta → Frontera", tad: "Cadereyta", dest: "Frontera", km: 520, urban: 0.12, share: 0.05, lat: 26.40, lon: -100.30 },
    { k: "VER-ALT", name: "Veracruz → Altiplano", tad: "Veracruz", dest: "Altiplano", km: 390, urban: 0.18, share: 0.05, lat: 19.50, lon: -97.50 },
    { k: "BJI-PAC", name: "Bajío → Pacífico Norte", tad: "Salamanca", dest: "Pacífico Norte", km: 450, urban: 0.15, share: 0.05, lat: 21.90, lon: -105.30 }
  ];
  var FIRST = ["Luis","Maria","Carlos","Ana","Jorge","Sofia","Pedro","Elena","Miguel","Laura","Diego","Carmen","Rafael","Patricia","Hector","Fernanda","Oscar","Gabriela","Ricardo","Isabel","Andres","Monica","Javier","Daniela","Arturo"];
  var LAST = ["Hernandez","Garcia","Martinez","Lopez","Gonzalez","Perez","Sanchez","Ramirez","Torres","Flores","Rivera","Vargas","Castro","Morales","Reyes","Ortiz","Cruz","Mendoza","Aguilar","Guerrero"];
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function r2(x) { return Math.round(x * 100) / 100; }
  function r0(x) { return Math.round(x); }
  function haversine(lat1, lon1, lat2, lon2) {
    var R = 6371, p = Math.PI / 180, dLat = (lat2 - lat1) * p, dLon = (lon2 - lon1) * p;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * p) * Math.cos(lat2 * p) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  function tripsPerDay(eq, km) { var cycle = (km / eq.speed) + eq.loadH; return Math.max(1, Math.floor(eq.hours / cycle)); }
  function tipoOf(i) { return i <= FULL_MAX ? 0 : i < URB_SLOT0 ? 1 : 2; }
  function seqOf(i) { return i <= FULL_MAX ? i : i < URB_SLOT0 ? i - FULL_MAX : i - (URB_SLOT0 - 1); }
  function baseLimit(t) { return t === 0 ? FULL_BASE : t === 1 ? SEN_BASE : URB_BASE; }
  function nameAt(i, off) { return FIRST[(i * 7 + off) % FIRST.length] + " " + LAST[(i * 11 + off * 3) % LAST.length]; }
  function prefix(t, seq) { var p = t === 0 ? "FULL" : t === 1 ? "SEN" : "URB"; var s = String(seq); while (s.length < 4) s = "0" + s; return p + "-" + s; }

  function buildNetwork() {
    var R = rng(20261203), i, c, p, j, t;
    var corr = CORREDORES.map(function (x, idx) {
      var o = Object.assign({ id: idx + 1 }, x);
      o.demanda = r0(TARGET0 * x.share);
      o.trips = EQ.map(function (eq) { return tripsPerDay(eq, x.km); });
      o.litrosUnidad = EQ.map(function (eq, ti) { return o.trips[ti] * eq.cap; });
      o.costoUnidad = EQ.map(function (eq, ti) {
        var kmDay = o.trips[ti] * x.km, hrs = kmDay / eq.speed + o.trips[ti] * eq.loadH;
        return kmDay * eq.costKm + hrs * eq.wage;
      });
      return o;
    });
    var hubKm = corr.map(function (a) { return corr.map(function (b) { return a.id === b.id ? 0 : r0(haversine(a.lat, a.lon, b.lat, b.lon)); }); });
    var puntos = [], rutas = [];
    for (c = 0; c < N_CORR; c++) {
      var shares = [], acc = 0;
      for (p = 0; p < PTS_PER; p++) { var w = 0.35 + R() * 1.3; shares.push(w); acc += w; }
      var leftover = RTS_PER - PTS_PER * 2;
      var pt0 = puntos.length;
      for (p = 0; p < PTS_PER; p++) {
        var prodMix = p % 5 === 0 ? 2 : p % 3 === 0 ? 3 : 1;
        var kind = p % 7 === 0 ? "tad" : p % 4 === 0 ? "carga" : "estacion";
        var label = kind === "tad" ? ("TAD " + corr[c].tad + " " + (p + 1)) : kind === "carga" ? ("Punto de carga " + corr[c].k + "-" + (p + 1)) : ("Estación " + corr[c].k + "-" + (p + 1));
        puntos.push({ id: puntos.length + 1, c: c + 1, name: label, kind: kind, share: shares[p] / acc, prod: prodMix, rutas: [] });
      }
      var rsh = [], racc = 0, rt = [];
      for (p = 0; p < PTS_PER; p++) {
        var pt = puntos[pt0 + p], nR = 2 + (p < leftover ? 1 : 0);
        for (j = 0; j < nR; j++) {
          var rw = pt.share * (0.6 + R() * 0.8), prod = j === 0 ? pt.prod : (j === 1 ? (pt.prod === 1 ? 3 : 1) : 2);
          rsh.push(rw); racc += rw;
          rt.push({ c: c + 1, p: pt.id, prod: prod, km: r0(corr[c].km * (0.45 + R() * 0.7)) });
        }
      }
      for (j = 0; j < rt.length; j++) {
        var rec = rt[j]; rec.id = rutas.length + 1; rec.share = rsh[j] / racc;
        rutas.push(rec); puntos[rec.p - 1].rutas.push(rec.id);
      }
    }
    var units = [];
    for (i = 1; i <= N_SLOTS; i++) {
      t = tipoOf(i); var seq = seqOf(i), eq = EQ[t], base = baseLimit(t);
      var active0 = seq <= base;
      var hub = 1 + ((i * 5 + t * 3) % N_CORR);
      var mantRank = (R() * 0.92 + (i % 17) / 2000) % 1;
      var opStatus = ST.DISPONIBLE, producto = 0, kmAlCarga = r0(8 + R() * 120), kmPendiente = 0, kmEvitable = 0;
      if (active0) {
        if (mantRank < PCT_MANT0) { opStatus = ST.MANTENIMIENTO; kmAlCarga = r0(5 + R() * 30); }
        else if (mantRank < PCT_MANT0 + 0.10) {
          opStatus = ST.EN_RUTA; producto = 1 + (i % 3); kmAlCarga = 0; kmPendiente = r0(20 + R() * corr[hub - 1].km);
        } else if (mantRank < PCT_MANT0 + 0.10 + 0.18) {
          opStatus = ST.CARGADO; producto = 1 + (i % 3); kmEvitable = kmAlCarga; kmAlCarga = 0;
          kmPendiente = r0(15 + R() * corr[hub - 1].km * 0.9);
        } else { opStatus = ST.DISPONIBLE; kmAlCarga = r0(5 + R() * 140); }
      } else {
        opStatus = ST.DISPONIBLE; mantRank = 0.85 + (seq % 50) / 500; kmAlCarga = r0(6 + R() * 25);
        hub = 1 + (seq % N_CORR);
      }
      var jitter = 0.35;
      units.push({
        id: i, tipo: t, seq: seq, cap: eq.cap, name: prefix(t, seq), op: nameAt(i, t + 2),
        hub: hub, lat: corr[hub - 1].lat + (R() - 0.5) * jitter, lon: corr[hub - 1].lon + (R() - 0.5) * jitter,
        opStatus: opStatus, mantRank: mantRank, producto: producto,
        kmAlCarga: kmAlCarga, kmPendiente: kmPendiente, kmEvitable: kmEvitable, active0: active0
      });
    }
    return { version: VERSION, synthetic: true, target: TARGET0, pctMant0: PCT_MANT0, corr: corr, hubKm: hubKm, puntos: puntos, rutas: rutas, units: units,
      counts: { corredores: N_CORR, puntos: puntos.length, rutas: rutas.length, unidades: units.length, base: FULL_BASE + SEN_BASE + URB_BASE, slots: N_SLOTS } };
  }

  function liveStatus(u, pctMant) {
    if (u.mantRank < pctMant) return ST.MANTENIMIENTO;
    return u.opStatus === ST.MANTENIMIENTO ? ST.DISPONIBLE : u.opStatus;
  }
  function isActive(u, fleet) {
    if (u.tipo === 0) return u.seq <= fleet.fulls;
    if (u.tipo === 1) return u.seq <= fleet.sencillos;
    return u.seq <= fleet.urbanas;
  }
  function isAssignable(status) { return status === ST.DISPONIBLE || status === ST.CARGADO; }
  function deadheadTo(net, u, c) {
    if (u._st === ST.CARGADO) return 0;
    var home = u.hub, local = u.kmAlCarga;
    if (home === c) return local;
    return local + net.hubKm[home - 1][c - 1];
  }
  function countFleet(net, fleet, pctMant) {
    var n = { d: 0, c: 0, r: 0, m: 0, a: 0, byC: [] }, i, u, st;
    for (i = 0; i < N_CORR; i++) n.byC.push({ d: 0, c: 0, r: 0, m: 0, a: 0 });
    for (i = 0; i < net.units.length; i++) {
      u = net.units[i];
      if (!isActive(u, fleet)) continue;
      st = liveStatus(u, pctMant); u._st = st;
      if (st === ST.DISPONIBLE) n.d++;
      else if (st === ST.CARGADO) n.c++;
      else if (st === ST.EN_RUTA) n.r++;
      else n.m++;
      n.byC[u.hub - 1][st === 0 ? "d" : st === 1 ? "c" : st === 2 ? "r" : "m"]++;
    }
    n.assignable = n.d + n.c;
    return n;
  }
  function unitWork(net, u, c) {
    var eq = EQ[u.tipo], co = net.corr[c - 1], dh = deadheadTo(net, u, c), kmC, hrs, costo;
    if (u._st === ST.CARGADO) {
      kmC = u.kmPendiente || Math.max(20, co.km * 0.5);
      hrs = (dh + kmC) / eq.speed;
      costo = (dh + kmC) * eq.costKm + hrs * eq.wage;
      return { dh: dh, kmC: kmC, km: dh + kmC, hrs: hrs, costo: costo, litros: u.cap, saved: u.kmEvitable || 0 };
    }
    var trips = co.trips[u.tipo];
    kmC = trips * co.km;
    hrs = kmC / eq.speed + trips * eq.loadH + dh / eq.speed;
    costo = (dh + kmC) * eq.costKm + hrs * eq.wage;
    return { dh: dh, kmC: kmC, km: dh + kmC, hrs: hrs, costo: costo, litros: co.litrosUnidad[u.tipo], saved: 0 };
  }
  function emptyAlloc() {
    return Array.from({ length: N_CORR }, function () {
      return { fulls: 0, sencillos: 0, urbanas: 0, litros: 0, viajes: 0, km: 0, kmVacio: 0, kmCargado: 0, hrs: 0, costo: 0, saved: 0, locked: 0 };
    });
  }
  var _netRef = null;
  function netTrips(c, t) { return _netRef.corr[c - 1].trips[t]; }
  function addUnit(al, u, c, w) {
    var key = u.tipo === 0 ? "fulls" : u.tipo === 1 ? "sencillos" : "urbanas";
    var a = al[c - 1];
    a[key]++; a.litros += w.litros; a.km += w.km; a.kmVacio += w.dh; a.kmCargado += w.kmC;
    a.hrs += w.hrs; a.costo += w.costo; a.saved += w.saved;
    a.viajes += (u._st === ST.CARGADO ? 1 : netTrips(c, u.tipo));
  }
  function lockEnRuta(net, fleet, pctMant, outage, al) {
    var i, u, c, w;
    for (i = 0; i < net.units.length; i++) {
      u = net.units[i];
      if (!isActive(u, fleet)) continue;
      if (u._st !== ST.EN_RUTA) continue;
      c = u.hub;
      if (outage === c) continue;
      w = { dh: 0, kmC: u.kmPendiente || net.corr[c - 1].km * 0.5, km: 0, hrs: 0, costo: 0, litros: u.cap, saved: 0 };
      w.km = w.kmC; w.hrs = w.kmC / EQ[u.tipo].speed; w.costo = w.kmC * EQ[u.tipo].costKm + w.hrs * EQ[u.tipo].wage;
      addUnit(al, u, c, w); al[c - 1].locked += w.litros; u._assigned = c;
    }
  }
  function allocNaive(net, fleet, pctMant, outage, focus) {
    _netRef = net;
    var al = emptyAlloc(), pool = [[], [], []], i, u, t, c, w, demandLeft = [];
    lockEnRuta(net, fleet, pctMant, outage, al);
    for (c = 1; c <= N_CORR; c++) demandLeft[c] = outage === c ? 0 : Math.max(0, net.corr[c - 1].demanda - al[c - 1].litros);
    for (i = 0; i < net.units.length; i++) {
      u = net.units[i]; u._assigned = u._assigned || 0;
      if (!isActive(u, fleet) || !isAssignable(u._st)) continue;
      pool[u.tipo].push(u);
    }
    function pickCorr(u) {
      if (focus > 0 && demandLeft[focus] > 0) return focus;
      if (demandLeft[u.hub] > 0) return u.hub;
      var best = 0, bv = -1;
      for (var k = 1; k <= N_CORR; k++) if (demandLeft[k] > bv) { bv = demandLeft[k]; best = k; }
      return best;
    }
    for (t = 0; t < 3; t++) {
      for (i = 0; i < pool[t].length; i++) {
        u = pool[t][i]; c = pickCorr(u); if (!c || demandLeft[c] <= 0) continue;
        w = unitWork(net, u, c); addUnit(al, u, c, w); demandLeft[c] = Math.max(0, demandLeft[c] - w.litros); u._assigned = c;
      }
    }
    return al;
  }
  function allocRebalance(net, fleet, pctMant, outage, focus) {
    _netRef = net;
    var al = emptyAlloc(), i, u, c, w, demandLeft = [];
    lockEnRuta(net, fleet, pctMant, outage, al);
    for (c = 1; c <= N_CORR; c++) demandLeft[c] = outage === c ? 0 : Math.max(0, net.corr[c - 1].demanda - al[c - 1].litros);
    var list = [];
    for (i = 0; i < net.units.length; i++) {
      u = net.units[i]; u._assigned = u._assigned || 0;
      if (isActive(u, fleet) && isAssignable(u._st)) list.push(u);
    }
    list.sort(function (a, b) { return a.tipo - b.tipo; });
    for (i = 0; i < list.length; i++) {
      u = list[i];
      var best = 0, bs = -1e99;
      for (c = 1; c <= N_CORR; c++) {
        if (demandLeft[c] <= 0) continue;
        if (focus > 0 && c !== focus && demandLeft[focus] > 0 && u.tipo === 0) continue;
        var score, km = net.corr[c - 1].km, urb = net.corr[c - 1].urban;
        if (u.tipo === 0) score = km / 100 + (1 - urb) * 2;
        else if (u.tipo === 2) score = urb * 3 + (80 / km);
        else score = 1;
        if (u._st === ST.CARGADO && u.hub === c) score += 4;
        if (score > bs) { bs = score; best = c; }
      }
      if (!best) continue;
      w = unitWork(net, u, best); addUnit(al, u, best, w); demandLeft[best] = Math.max(0, demandLeft[best] - w.litros); u._assigned = best;
    }
    return al;
  }
  function allocOptimal(net, fleet, pctMant, outage, focus) {
    _netRef = net;
    var al = emptyAlloc(), i, u, c, w, demandLeft = [], leftN = 0, target = net._target || TARGET0, filled;
    lockEnRuta(net, fleet, pctMant, outage, al);
    filled = 0; for (c = 0; c < N_CORR; c++) filled += al[c].litros;
    for (c = 1; c <= N_CORR; c++) { demandLeft[c] = outage === c ? 0 : Math.max(0, net.corr[c - 1].demanda - al[c - 1].litros); leftN += demandLeft[c]; }
    leftN = Math.min(leftN, Math.max(0, target - filled));
    var list = [];
    for (i = 0; i < net.units.length; i++) {
      u = net.units[i]; u._assigned = u._assigned || 0;
      if (isActive(u, fleet) && isAssignable(u._st)) list.push(u);
    }
    var assigned = true;
    while (assigned && leftN > 0 && list.length) {
      assigned = false;
      var bi = -1, bc = 0, bw = null, bScore = 1e99;
      for (i = 0; i < list.length; i++) {
        u = list[i];
        for (c = 1; c <= N_CORR; c++) {
          if (demandLeft[c] <= 0) continue;
          w = unitWork(net, u, c);
          var cpl = w.litros > 0 ? w.costo / w.litros : 1e99;
          var workL = w.litros > 0 ? w.km / w.litros : 1e99;
          var score = cpl * 1000 + workL;
          if (focus > 0 && c === focus) score -= 0.15 * cpl * 1000;
          if (u._st === ST.CARGADO && u.hub === c) score -= 0.05;
          if (score < bScore) { bScore = score; bi = i; bc = c; bw = w; }
        }
      }
      if (bi < 0) break;
      u = list[bi]; addUnit(al, u, bc, bw); demandLeft[bc] = Math.max(0, demandLeft[bc] - bw.litros); leftN = Math.max(0, leftN - bw.litros); u._assigned = bc;
      list.splice(bi, 1); assigned = true;
    }
    return al;
  }
  function summarize(net, al, fleet, counts, target, outage) {
    var tot = { litros: 0, costo: 0, km: 0, kmVacio: 0, kmCargado: 0, hrs: 0, viajes: 0, saved: 0, fulls: 0, sencillos: 0, urbanas: 0, asignadas: 0 };
    var i, a, dem, cob, corr = [];
    for (i = 0; i < N_CORR; i++) {
      a = al[i]; dem = net.corr[i].demanda; cob = dem ? a.litros / dem : 0;
      tot.litros += a.litros; tot.costo += a.costo; tot.km += a.km; tot.kmVacio += a.kmVacio; tot.kmCargado += a.kmCargado;
      tot.hrs += a.hrs; tot.viajes += a.viajes; tot.saved += a.saved;
      tot.fulls += a.fulls; tot.sencillos += a.sencillos; tot.urbanas += a.urbanas;
      tot.asignadas += a.fulls + a.sencillos + a.urbanas;
      corr.push({
        id: i + 1, k: net.corr[i].k, name: net.corr[i].name, demanda: dem, abierto: outage === i + 1 ? 0 : 1,
        fulls: a.fulls, sencillos: a.sencillos, urbanas: a.urbanas,
        litros: r0(a.litros), cobertura: cob, metaCumplida: a.litros >= dem && outage !== i + 1,
        km: r0(a.km), kmVacio: r0(a.kmVacio), kmCargado: r0(a.kmCargado), hrs: r2(a.hrs),
        viajes: r0(a.viajes), costo: r0(a.costo), saved: r0(a.saved)
      });
    }
    tot.cobertura = target ? tot.litros / target : 0;
    tot.metaCumplida = tot.litros >= target;
    tot.idleFulls = Math.max(0, fleet.fulls - tot.fulls);
    tot.idleSencillos = Math.max(0, fleet.sencillos - tot.sencillos);
    tot.idleUrbanas = Math.max(0, fleet.urbanas - tot.urbanas);
    tot.costo = r0(tot.costo); tot.litros = r0(tot.litros); tot.km = r0(tot.km);
    tot.kmVacio = r0(tot.kmVacio); tot.kmCargado = r0(tot.kmCargado); tot.hrs = r2(tot.hrs);
    tot.viajes = r0(tot.viajes); tot.saved = r0(tot.saved);
    return { tot: tot, corr: corr, counts: counts };
  }
  function runAlloc(kind, net, fleet, pctMant, outage, focus) {
    countFleet(net, fleet, pctMant);
    net.units.forEach(function (u) { u._assigned = 0; });
    var al = kind === "optimo" ? allocOptimal(net, fleet, pctMant, outage, focus)
      : kind === "rebalance" ? allocRebalance(net, fleet, pctMant, outage, focus)
      : allocNaive(net, fleet, pctMant, outage, focus);
    var counts = countFleet(net, fleet, pctMant);
    return { al: al, summary: summarize(net, al, fleet, counts, net._target || TARGET0, outage) };
  }
  function now() { return typeof performance !== "undefined" ? performance.now() : Date.now(); }
  function build(me, net, onProgress) {
    var beat = onProgress || function () {}, nFact = 0, nDer = 0, i, c, p, terms, u, t, seq, expr;
    me.policy.addFulls(0); me.policy.addSencillos(0); me.policy.addUrbanas(0);
    me.policy.targetLitros(net.target); me.policy.pctMant(PCT_MANT0);
    me.policy.outage(0); me.policy.focus(0); me.policy.mode(0);
    me.asignacion.rev(0);
    me.flota.baseFulls(FULL_BASE); me.flota.baseSencillos(SEN_BASE); me.flota.baseUrbanas(URB_BASE);
    nFact += 15;
    me.flota["="]("fulls", "baseFulls + policy.addFulls");
    me.flota["="]("sencillos", "baseSencillos + policy.addSencillos");
    me.flota["="]("urbanas", "baseUrbanas + policy.addUrbanas");
    nDer += 3;
    for (c = 1; c <= N_CORR; c++) {
      var co = net.corr[c - 1];
      me.corredores[c].demanda(co.demanda);
      me.corredores[c].abierto(1);
      me.corredores[c].fulls(0); me.corredores[c].sencillos(0); me.corredores[c].urbanas(0);
      me.corredores[c].kmVacio(0); me.corredores[c].kmCargado(0); me.corredores[c].horas(0);
      me.corredores[c].costoMx(0); me.corredores[c].litrosAsig(0);
      nFact += 10;
      me.corredores[c]["="]("litrosNetos", "litrosAsig * abierto");
      me.corredores[c]["="]("litros", "litrosNetos + asignacion.rev");
      me.corredores[c]["="]("km", "kmVacio + kmCargado + asignacion.rev");
      me.corredores[c]["="]("costo", "costoMx + asignacion.rev");
      me.corredores[c]["="]("cobertura", "(litros - asignacion.rev) / demanda");
      me.corredores[c]["="]("metaCumplida", "(litros - asignacion.rev) >= demanda");
      nDer += 6;
    }
    beat({ phase: "corredores", nDer: nDer });
    for (i = 0; i < net.rutas.length; i++) {
      var rt = net.rutas[i];
      me.rutas[rt.id]["="]("litros", "corredores[" + rt.c + "].litros * " + rt.share.toFixed(10) + " - asignacion.rev * " + rt.share.toFixed(10));
      nDer++;
    }
    beat({ phase: "rutas", nDer: nDer });
    for (i = 0; i < net.puntos.length; i++) {
      p = net.puntos[i]; terms = p.rutas.map(function (id) { return "rutas[" + id + "].litros"; });
      me.puntos[p.id]["="]("litros", terms.join(" + "));
      nDer++;
    }
    beat({ phase: "puntos", nDer: nDer });
    for (i = 0; i < net.units.length; i++) {
      u = net.units[i]; t = u.tipo; seq = u.seq;
      me.unidades[u.id].status(u.opStatus);
      me.unidades[u.id].hub(u.hub);
      me.unidades[u.id].kmAlCarga(u.kmAlCarga);
      me.unidades[u.id].producto(u.producto);
      nFact += 4;
      if (t === 0) expr = seq + " <= flota.fulls";
      else if (t === 1) expr = seq + " <= flota.sencillos";
      else expr = seq + " <= flota.urbanas";
      me.unidades[u.id]["="]("activa", expr);
      me.unidades[u.id]["="]("enMant", "status == 3");
      me.unidades[u.id]["="]("esCargado", "status == 1");
      me.unidades[u.id]["="]("assignable", "activa && ((status == 0) || (status == 1))");
      nDer += 4;
    }
    beat({ phase: "unidades", nDer: nDer });
    var sum = function (leaf) { var a = []; for (c = 1; c <= N_CORR; c++) a.push("corredores[" + c + "]." + leaf); return a.join(" + "); };
    me.red["="]("litros", sum("litros") + " - asignacion.rev * " + N_CORR);
    me.red["="]("costo", sum("costo") + " - asignacion.rev * " + N_CORR);
    me.red["="]("km", sum("km") + " - asignacion.rev * " + N_CORR);
    me.red["="]("kmVacio", sum("kmVacio"));
    me.red["="]("cobertura", "litros / policy.targetLitros");
    me.red["="]("metaCumplida", "litros >= policy.targetLitros");
    nDer += 6;
    me.red.nDisponibles(0); me.red.nCargadas(0); me.red.nEnRuta(0); me.red.nMantenimiento(0);
    me.red.nAsignadas(0); me.red.kmVacioAhorrados(0);
    nFact += 6;
    return { facts: nFact, derived: nDer, nodes: nFact + nDer, puntos: net.puntos.length, rutas: net.rutas.length, unidades: net.units.length, corredores: N_CORR, base: FULL_BASE + SEN_BASE + URB_BASE, slots: N_SLOTS };
  }

  function classifyWave(rec) {
    var hits = { red: false, flota: false, asignacion: false, corredores: [], puntos: [], rutas: [], unidades: [] };
    var seenC = {}, seenP = {}, seenR = {}, seenU = {};
    for (var i = 0; i < rec.length; i++) {
      var p = rec[i];
      if (p.indexOf("red.") === 0) hits.red = true;
      else if (p.indexOf("flota.") === 0 || p.indexOf("policy.") === 0) hits.flota = true;
      else if (p.indexOf("asignacion.") === 0) hits.asignacion = true;
      else if (p.indexOf("corredores.") === 0) { var c = +p.split(".")[1]; if (c && !seenC[c]) { seenC[c] = 1; hits.corredores.push(c); } }
      else if (p.indexOf("puntos.") === 0) { var q = +p.split(".")[1]; if (q && !seenP[q]) { seenP[q] = 1; hits.puntos.push(q); } }
      else if (p.indexOf("rutas.") === 0) { var r = +p.split(".")[1]; if (r && !seenR[r]) { seenR[r] = 1; hits.rutas.push(r); } }
      else if (p.indexOf("unidades.") === 0) { var u = +p.split(".")[1]; if (u && !seenU[u]) { seenU[u] = 1; hits.unidades.push(u); } }
    }
    return hits;
  }

  function Engine(MeCtor, onProgress) {
    var net = buildNetwork(), t0 = now(), me = new MeCtor(), idx = build(me, net, onProgress), buildMs = now() - t0;
    net._target = net.target;
    var state = { mode: "base", addFulls: 0, addSencillos: 0, addUrbanas: 0, pctMant: PCT_MANT0, outage: 0, focus: 0, target: net.target, rev: 0, summary: null, wave: null };
    function fleetOf() { return { fulls: FULL_BASE + state.addFulls, sencillos: SEN_BASE + state.addSencillos, urbanas: URB_BASE + state.addUrbanas }; }
    function snapshotUnits() {
      var fleet = fleetOf(), out = [], i, u, stt, act;
      for (i = 0; i < net.units.length; i++) {
        u = net.units[i]; act = isActive(u, fleet); stt = liveStatus(u, state.pctMant);
        if (act) out.push({ id: u.id, name: u.name, op: u.op, tipo: u.tipo, tipoName: EQ[u.tipo].short, cap: u.cap, hub: u.hub, hubName: net.corr[u.hub - 1].k, status: stt, statusName: ST_LABEL[stt], producto: u.producto, productoName: u.producto ? PROD[u.producto].name : "—", kmAlCarga: u.kmAlCarga, kmPendiente: u.kmPendiente, assigned: u._assigned || 0, lat: u.lat, lon: u.lon });
      }
      return out;
    }
    function apply(partial) {
      var k, tWrite, tExpl, tSync, tAlloc, ex, rec, wave, result, kind;
      if (partial) for (k in partial) if (Object.prototype.hasOwnProperty.call(partial, k) && k in state && k !== "summary" && k !== "wave" && k !== "shopOne" && k !== "releaseOne") state[k] = partial[k];
      if (partial && partial.shopOne) {
        var fleetS = fleetOf();
        for (k = 0; k < net.units.length; k++) {
          var su = net.units[k];
          if (isActive(su, fleetS) && isAssignable(liveStatus(su, state.pctMant))) { su.opStatus = ST.MANTENIMIENTO; su.mantRank = 0; break; }
        }
      }
      if (partial && partial.releaseOne) {
        for (k = 0; k < net.units.length; k++) {
          var ru = net.units[k];
          if (ru.opStatus === ST.MANTENIMIENTO || ru.mantRank < state.pctMant) { ru.opStatus = ST.DISPONIBLE; ru.mantRank = 0.99; break; }
        }
      }
      net._target = state.target;
      me.policy.addFulls(state.addFulls);
      me.policy.addSencillos(state.addSencillos);
      me.policy.addUrbanas(state.addUrbanas);
      me.policy.targetLitros(state.target);
      me.policy.pctMant(state.pctMant);
      me.policy.outage(state.outage);
      me.policy.focus(state.focus);
      me.policy.mode(state.mode === "optimo" ? 3 : state.mode === "rebalance" ? 2 : state.mode === "sencillos" ? 1 : 0);
      var fleet = fleetOf();
      tSync = now();
      if (!state._lastSt) state._lastSt = new Int16Array(net.units.length + 1);
      for (k = 0; k < net.units.length; k++) {
        var u = net.units[k], stt = isActive(u, fleet) ? liveStatus(u, state.pctMant) : u.opStatus;
        if (state._lastSt[u.id] !== stt + 1) { me.unidades[u.id].status(stt); state._lastSt[u.id] = stt + 1; }
      }
      tSync = now() - tSync;
      kind = state.mode === "optimo" ? "optimo" : state.mode === "rebalance" ? "rebalance" : "base";
      tAlloc = now();
      result = runAlloc(kind, net, fleet, state.pctMant, state.outage, state.focus);
      tAlloc = now() - tAlloc;
      var al = result.al, sm = result.summary, c;
      for (c = 0; c < N_CORR; c++) {
        var a = al[c];
        me.corredores[c + 1].abierto(state.outage === c + 1 ? 0 : 1);
        me.corredores[c + 1].fulls(a.fulls);
        me.corredores[c + 1].sencillos(a.sencillos);
        me.corredores[c + 1].urbanas(a.urbanas);
        me.corredores[c + 1].kmVacio(r0(a.kmVacio));
        me.corredores[c + 1].kmCargado(r0(a.kmCargado));
        me.corredores[c + 1].horas(r2(a.hrs));
        me.corredores[c + 1].costoMx(r0(a.costo));
        me.corredores[c + 1].litrosAsig(r0(a.litros));
      }
      me.red.nDisponibles(sm.counts.d); me.red.nCargadas(sm.counts.c);
      me.red.nEnRuta(sm.counts.r); me.red.nMantenimiento(sm.counts.m);
      me.red.nAsignadas(sm.tot.asignadas); me.red.kmVacioAhorrados(sm.tot.saved);
      state.rev += 1;
      tWrite = now();
      me.asignacion.rev(state.rev);
      tWrite = now() - tWrite;
      tExpl = now();
      ex = me.explain("red.costo") || {};
      tExpl = now() - tExpl;
      rec = (ex.meta && ex.meta.recomputed) || [];
      sm.tot.litros = me("red.litros"); sm.tot.costo = me("red.costo"); sm.tot.km = me("red.km");
      sm.tot.kmVacio = me("red.kmVacio"); sm.tot.cobertura = me("red.cobertura"); sm.tot.metaCumplida = !!me("red.metaCumplida");
      sm.tot.nDisponibles = me("red.nDisponibles"); sm.tot.nCargadas = me("red.nCargadas");
      sm.tot.nEnRuta = me("red.nEnRuta"); sm.tot.nMantenimiento = me("red.nMantenimiento");
      sm.tot.nAsignadas = me("red.nAsignadas"); sm.tot.kmVacioAhorrados = me("red.kmVacioAhorrados");
      for (c = 1; c <= N_CORR; c++) {
        sm.corr[c - 1].litros = me("corredores." + c + ".litros") - state.rev;
        sm.corr[c - 1].costo = me("corredores." + c + ".costo") - state.rev;
        sm.corr[c - 1].cobertura = me("corredores." + c + ".cobertura");
        sm.corr[c - 1].metaCumplida = !!me("corredores." + c + ".metaCumplida");
        sm.corr[c - 1].km = me("corredores." + c + ".km") - state.rev;
        sm.corr[c - 1].kmVacio = me("corredores." + c + ".kmVacio");
      }
      wave = {
        k: rec.length, kMeta: ex.meta && ex.meta.k, writeMs: tWrite, explainMs: tExpl, syncMs: tSync, allocMs: tAlloc,
        sourcePath: ex.meta && ex.meta.sourcePath, changed: ((ex.meta && ex.meta.changed) || []).length,
        recomputedFirst: rec.slice(0, 16), hits: classifyWave(rec),
        valid: !!(ex.meta && ex.meta.sourcePath === "asignacion.rev")
      };
      state.summary = sm; state.wave = wave;
      return { summary: sm, wave: wave, state: publicState(), units: snapshotUnits() };
    }
    function publicState() {
      return {
        mode: state.mode, addFulls: state.addFulls, addSencillos: state.addSencillos, addUrbanas: state.addUrbanas,
        pctMant: state.pctMant, outage: state.outage, focus: state.focus, target: state.target, rev: state.rev,
        fleet: fleetOf()
      };
    }
    var init = apply({});
    return {
      me: me, net: net, idx: idx, buildMs: buildMs,
      ST: ST, ST_LABEL: ST_LABEL, EQ: EQ, PROD: PROD, POLICY: POLICY,
      state: publicState, summary: function () { return state.summary; },
      apply: apply, snapshotUnits: snapshotUnits,
      explain: function (path) {
        var t = now(), ex = me.explain(path) || {}, dt = now() - t, m = ex.meta || {}, d = ex.derivation;
        return {
          path: ex.path || path, value: ex.value, expr: ex.expr, isFact: !ex.expr,
          derivation: d ? { expression: d.expression, inputs: (d.inputs || []).slice(0, 8), inputsTotal: (d.inputs || []).length } : undefined,
          meta: {
            dependsOn: Array.isArray(m.dependsOn) ? m.dependsOn.slice(0, 12) : m.dependsOn,
            dependsOnCount: Array.isArray(m.dependsOn) ? m.dependsOn.length : undefined,
            k: m.k, sourcePath: m.sourcePath, lastComputedAt: m.lastComputedAt, recomputedAt: m.recomputedAt,
            recomputedCount: Array.isArray(m.recomputed) ? m.recomputed.length : undefined,
            recomputedFirst: (m.recomputed || []).slice(0, 8),
            changedCount: Array.isArray(m.changed) ? m.changed.length : undefined,
            changedFirst: (m.changed || []).slice(0, 8),
            kernel: "this.me 4.2.1 · Web Worker · modelo sintético de referencia",
            explainMs: +dt.toFixed(2)
          }
        };
      },
      inspect: function (path) {
        var req = { scheme: "me", namespace: "self", operation: "inspect", path: path, raw: "me://self:inspect/" + path, contextRaw: null };
        var ins = (typeof me.execute === "function" ? me.execute(req) : me.inspect()) || {}, mem = Array.isArray(ins.memories) ? ins.memories : [];
        var keep = mem.filter(function (q) { var p = String(q && q.path || ""); return p === path || p.indexOf(path + ".") === 0; });
        return { path: path, value: ins.value, memories: keep.slice(-40), memoriesTotal: mem.length };
      },
      init: init
    };
  }

  var M = {
    Engine: Engine, buildNetwork: buildNetwork, build: build, runAlloc: runAlloc,
    POLICY: POLICY, VERSION: VERSION, ST: ST, ST_LABEL: ST_LABEL, ST_NAME: ST_NAME,
    EQ: EQ, PROD: PROD, CORREDORES: CORREDORES,
    FULL_BASE: FULL_BASE, SEN_BASE: SEN_BASE, URB_BASE: URB_BASE,
    FULL_MAX: FULL_MAX, SEN_MAX: SEN_MAX, URB_MAX: URB_MAX,
    N_SLOTS: N_SLOTS, N_CORR: N_CORR, N_PUNTOS: N_PUNTOS, N_RUTAS: N_RUTAS, TARGET0: TARGET0, PCT_MANT0: PCT_MANT0
  };
  root.FuelAIDecidesModel = M;
  if (typeof module !== "undefined" && module.exports) module.exports = M;
})(typeof self !== "undefined" ? self : typeof globalThis !== "undefined" ? globalThis : this);

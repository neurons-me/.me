/*! Fuel Distribution and Fleet Maintenance 0.1.2 · a national fuel network and its fleet held in a this.me 4.2.1 kernel · MIT · neurons.me
 * The kernel (this.me 4.2.1 from npm, sha256 checked in the browser by /.me/assets/me-kernel/me-kernel.js) holds the network:
 * terminals[t].tanks[p].level for three products (1 Magna, 2 Premium, 3 Diesel), the rules tanks[i].pct = level / cap * 100 and
 * tanks[i].low = pct < network.lowPct, the aggregates terminals[i].lowN, terminals[i].stock and network.lowTanks; tank trucks with
 * load, telemetry and two pointers, trucks[i].code -> codes.sNNN (a J1939 diagnostic code) and trucks[i].tech -> techs.j. The skill a
 * fault needs, its standard repair time, whether the truck must be towed and whether the part is on hand are rules read through the
 * code pointer, so a fault is one pointer write and the rescue is chosen from what the kernel derived. Illustrative scale, not live data.
 */
(function () {
  var G = window.GUI, React = window.React, ROOT = document.getElementById("root"), MK = window.MeKernel;
  if (!G || !React || !window.ReactDOM || typeof G.mount !== "function" || !ROOT || !MK) return;
  var h = React.createElement, useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  var MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", KV = MK.KERNEL.version, KL = MK.KERNEL.label;
  var params = new URLSearchParams(location.search);
  var SRC_URL = "https://github.com/neurons-me/.me/blob/main/Demos/SmartCities/FuelDistribution/fuel-distribution.js", SRC_NAME = "fuel-distribution.js";
  var DOCS = "https://neurons-me.github.io/.me/docs/", L_EXP = DOCS + "Explain.html", L_PTR = DOCS + "Pointer-Composition.html", L_OK = DOCS + "O-k.html", L_AGG = DOCS + "Aggregates.html", L_OPS = DOCS + "Operators.html";

  // ── the map: central and southern Mexico, equirectangular (x scaled by cos 23°), 54 px per degree ──
  var W = 1200, H = 720, KM = 2.05;
  function prj(lon, lat) { return [30 + (lon + 109) * 0.92 * 54, 20 + (27.6 - lat) * 54]; }
  var OUTLINE = [[-117.1,32.5],[-114.7,32.7],[-111,31.3],[-108.2,31.3],[-108.2,31.8],[-106.4,31.75],[-104.9,30.6],[-104.4,29.6],[-103.2,29],[-102.4,29.8],[-101.4,29.8],[-100.3,28.3],[-99.5,27.5],[-99.1,26.4],[-97.4,25.9],
    [-97.5,24.5],[-97.7,22.5],[-97.3,21],[-96.4,19.6],[-96.1,19.1],[-95.2,18.6],[-94.5,18.15],[-93,18.4],[-91.8,18.6],[-90.7,19.6],[-90.4,21],[-89.6,21.3],[-88,21.6],[-87,21.5],[-86.8,20.9],[-87.5,19.8],[-87.8,18.5],[-88.3,18.5],
    [-89.1,17.8],[-90.98,17.8],[-90.98,17.25],[-91.4,17.25],[-90.4,16.1],[-91.7,16.1],[-92.2,15.25],[-92.2,14.55],[-93.9,15.9],[-94.8,16.2],[-96.5,15.65],[-98.5,16.3],[-99.9,16.8],[-101.5,17.6],[-103.5,18.3],[-104.9,19.3],[-105.7,20.4],
    [-105.3,21.5],[-105.8,22.6],[-106.9,23.8],[-108,25],[-109.4,25.8],[-109.4,26.7],[-110.6,27.9],[-111.6,28.9],[-112.2,29.9],[-112.8,30.7],[-113.1,31.2],[-114,31.5],[-114.8,31.8],[-114.6,30.9],[-114,30],[-113.2,28.8],[-112.3,27.4],
    [-111.6,26.3],[-110.7,24.8],[-110.3,24.2],[-109.4,23.2],[-110,22.9],[-110.3,23.6],[-111.4,24.4],[-112.1,25],[-112.2,26],[-113.2,26.7],[-114.2,27.6],[-114.1,28.4],[-115,29.5],[-115.8,30.3],[-116.6,31.6]].map(function (p) { return prj(p[0], p[1]); });
  // kind: supply (refinery / port), terminal (storage terminal + response zone), base (workshop base + response zone), station (end customer)
  var NODES = [
    ["VER", "Puerto de Veracruz", "supply", -96.13, 19.18, "r", "Pto. Veracruz"], ["TUL", "Refinería de Tula", "supply", -99.34, 20.05, "l", "Tula"], ["SAL", "Refinería de Salamanca", "supply", -101.19, 20.57, "b", "Salamanca"],
    ["CAD", "Refinería de Cadereyta", "supply", -99.5, 25.58, "t", "Cadereyta"], ["DBO", "Refinería Dos Bocas", "supply", -93.2, 18.42, "t", "Dos Bocas"],
    ["VMX", "Valle de México", "terminal", -99.15, 19.55, [-12, 15, "right"]], ["PUE", "Puebla", "terminal", -98.2, 19.04, [-4, 20, "right"]], ["SLP", "San Luis Potosí", "terminal", -100.98, 22.15, "t"],
    ["AGS", "Aguascalientes", "terminal", -102.29, 21.88, "l"], ["CVA", "Ciudad Valles", "terminal", -99.02, 21.99, "b"], ["GDL", "Guadalajara", "terminal", -103.35, 20.67, "l"],
    ["MTY", "Monterrey", "terminal", -100.31, 25.67, "l"], ["VHS", "Villahermosa", "terminal", -92.93, 17.99, "b"], ["MID", "Mérida", "terminal", -89.62, 20.97, "t"],
    ["CUL", "Culiacán", "terminal", -107.39, 24.81, "l"], ["ZAC", "Zacatecas", "terminal", -102.57, 22.77, "l"], ["COR", "Córdoba", "base", -96.93, 18.88, "b"],
    ["QRO", "Querétaro", "station", -100.39, 20.59], ["LEO", "León", "station", -101.68, 21.12], ["SLT", "Saltillo", "station", -101.0, 25.42], ["TAM", "Tampico", "station", -97.86, 22.25],
    ["OAX", "Oaxaca", "station", -96.73, 17.07], ["CUN", "Cancún", "station", -86.85, 21.16], ["MZT", "Mazatlán", "station", -106.42, 23.25], ["MLM", "Morelia", "station", -101.19, 19.7],
    ["XAL", "Xalapa", "station", -96.92, 19.54], ["TRC", "Torreón", "station", -103.4, 25.54], ["CPE", "Campeche", "station", -90.53, 19.85], ["TEP", "Tepic", "station", -104.89, 21.5]
  ].map(function (a, i) { var p = prj(a[3], a[4]); return { i: i, k: a[0], name: a[1], short: a[6] || a[1], kind: a[2], x: p[0], y: p[1], lab: a[5] || "r", zone: a[2] === "terminal" || a[2] === "base" }; });
  var NK = {}; NODES.forEach(function (n) { NK[n.k] = n; });
  var EDGES = ["VER-XAL", "VER-COR", "COR-PUE", "XAL-PUE", "PUE-VMX", "VMX-TUL", "TUL-QRO", "QRO-SAL", "SAL-LEO", "LEO-AGS", "AGS-ZAC", "AGS-GDL", "SAL-MLM", "MLM-GDL", "GDL-TEP", "TEP-MZT", "MZT-CUL",
    "QRO-SLP", "SLP-ZAC", "SLP-SLT", "SLT-MTY", "MTY-CAD", "CAD-TAM", "TAM-CVA", "CVA-SLP", "CVA-TUL", "TAM-VER", "COR-OAX", "COR-VHS", "VHS-DBO", "VHS-CPE", "CPE-MID", "MID-CUN", "ZAC-TRC", "TRC-SLT", "VMX-MLM"]
    .map(function (e) { var s = e.split("-"); return [NK[s[0]], NK[s[1]]]; });
  var ADJ = NODES.map(function () { return []; });
  var dxy = function (a, b) { return Math.hypot(a.x - b.x, a.y - b.y); };
  EDGES.forEach(function (e) { var d = dxy(e[0], e[1]); ADJ[e[0].i].push([e[1].i, d]); ADJ[e[1].i].push([e[0].i, d]); });
  // all-pairs shortest paths on the corridor graph (29 nodes: Dijkstra from each)
  var SP = NODES.map(function (src) { var dist = NODES.map(function () { return Infinity; }), prev = NODES.map(function () { return -1; }), done = NODES.map(function () { return false; }); dist[src.i] = 0;
    for (;;) { var u = -1; for (var i = 0; i < NODES.length; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i; if (u < 0) break; done[u] = true;
      ADJ[u].forEach(function (e) { var nd = dist[u] + e[1]; if (nd < dist[e[0]]) { dist[e[0]] = nd; prev[e[0]] = u; } }); }
    return { dist: dist, prev: prev }; });
  function route(a, b) { var out = [b], p = SP[a].prev, c = b; while (c !== a && c >= 0) { c = p[c]; if (c >= 0) out.unshift(c); } return out.map(function (i) { return NODES[i]; }); }
  var SUP = NODES.filter(function (n) { return n.kind === "supply"; }), TER = NODES.filter(function (n) { return n.kind === "supply" || n.kind === "terminal"; }), REG = NODES.filter(function (n) { return n.kind === "terminal"; }),
    STA = NODES.filter(function (n) { return n.kind === "station"; }), ZONES = NODES.filter(function (n) { return n.zone; });
  TER.forEach(function (n, j) { n.t = j + 1; }); STA.forEach(function (n, j) { n.s = j + 1; }); ZONES.forEach(function (n, j) { n.z = j + 1; });
  var TP = function (n) { return "terminals." + n.t; };

  // ── products (Mexican retail colours) and the diagnostic codes ──
  var PROD = [null, { k: "magna", name: "Magna", c: "#22c55e", c2: "#16a34a" }, { k: "premium", name: "Premium", c: "#ef4444", c2: "#dc2626" }, { k: "diesel", name: "Diésel", c: "#1e293b", c2: "#f59e0b" }];
  var SKILL = [null, "Mecánico diésel", "Eléctrico", "Inyección", "Frenos"];
  var CODES = [
    { k: "s110", spn: "SPN 110", fmi: "FMI 0", what: "Sobrecalentamiento de refrigerante", skill: 1, std: 90, tow: 0, part: "Termostato + kit de refrigerante", stock: 4, stock0: 3, tel: { coolant: 112 } },
    { k: "s168", spn: "SPN 168", fmi: "FMI 1", what: "Caída de voltaje / alternador", skill: 2, std: 60, tow: 0, part: "Alternador 24 V", stock: 3, stock0: 2, tel: { volts: 11.2 } },
    { k: "s157", spn: "SPN 157", fmi: "FMI 18", what: "Presión de riel de combustible", skill: 3, std: 120, tow: 0, part: "Sensor de presión de riel", stock: 2, stock0: 0, tel: { rail: 185 } },
    { k: "s520192", spn: "SPN 520192", fmi: "FMI 2", what: "Falla de frenos / ABS", skill: 4, std: 150, tow: 1, part: "Sensor ABS de rueda + arnés", stock: 3, stock0: 1, tel: {} }];
  var CK = {}; CODES.forEach(function (c) { CK[c.k] = c; });
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  var FIRST = ["José", "María", "Juan", "Guadalupe", "Luis", "Ana", "Carlos", "Rosa", "Jorge", "Laura", "Miguel", "Elena", "Ricardo", "Patricia", "Fernando", "Sofía", "Alejandro", "Gabriela", "Raúl", "Adriana", "Héctor", "Diana", "Arturo", "Claudia", "Eduardo", "Verónica", "Sergio", "Mónica", "Roberto", "Norma"];
  var LAST = ["Hernández", "García", "Martínez", "López", "González", "Pérez", "Rodríguez", "Sánchez", "Ramírez", "Cruz", "Flores", "Gómez", "Morales", "Vázquez", "Reyes", "Jiménez", "Torres", "Díaz", "Gutiérrez", "Ruiz", "Mendoza", "Aguilar", "Ortiz", "Castillo", "Romero", "Chávez", "Rivera", "Juárez", "Domínguez", "Salazar"];
  var nameAt = function (i, off) { return FIRST[(i * 7 + off) % FIRST.length] + " " + LAST[(i * 11 + off * 3) % LAST.length]; };

  // technicians: every response zone has a diesel mechanic and an electrical tech; Córdoba (the base), Valle de México, Monterrey and Guadalajara add injection and brake specialists
  var TECHS = []; ZONES.forEach(function (z) { var sk = [1, 2]; if (["COR", "VMX", "MTY", "GDL"].indexOf(z.k) >= 0) sk = sk.concat([3, 4]);
    sk.forEach(function (s) { TECHS.push({ id: TECHS.length + 1, zone: z, skill: s, name: nameAt(TECHS.length, 5), busy: false, job: null }); }); });
  var TCAP = { supply: 1500, terminal: 600 }, TRUCK_CAP = 31;
  // trucks: dedicated tankers per product
  var NT = Math.max(8, Math.min(40, +params.get("n") || 20)), TRUCKS = [];
  (function () { var R = rng(7), homes = ["VER", "TUL", "SAL", "CAD", "DBO"]; for (var i = 1; i <= NT; i++) { var p = i % 4 === 0 ? 2 : i % 3 === 0 ? 3 : (i % 2 ? 1 : 3), home = NK[homes[(i - 1) % homes.length]];
    TRUCKS.push({ id: i, unit: "PT-" + String(100 + i * 7), prod: p, op: nameAt(i, 0), x: home.x, y: home.y, at: home, path: null, seg: 0, d: 0, sp: 34 + R() * 10, state: "idle", wait: .3 + R() * 2.5,
      origin: null, dest: null, leg: null, load: 0, coolant: 84 + Math.round(R() * 8), volts: Math.round(136 + R() * 4) / 10, rail: 1050 + Math.round(R() * 280), speed: 0, rpm: 0, fault: null, wo: null, ang: 0, pulse: 0 }); } })();

  // ── the kernel side ──
  var K = { me: null, writes: 0, subs: [], status: "loading", ver: 0, recomputes: 0, traces: [], seq: 0, lastK: 0, t0: performance.now(), stats: { trips: 0, delivered: 0, faults: 0, falseStops: 0, repaired: 0 } };
  function emit() { K.ver++; K.subs.forEach(function (f) { f(K.ver); }); }
  function nodeAt(path) { var p = K.me; path.split(".").forEach(function (s) { p = p[s]; }); return p; }
  function write(path, v) { nodeAt(path)(v); K.writes++; }
  function point(path, target) { nodeAt(path)["->"](target); K.writes++; }
  function read(path) { return K.me ? K.me(path) : undefined; }
  var r1 = function (x) { return Math.round(x * 10) / 10; };
  function probeFor(path) { var m = /^terminals\.(\d+)\.tanks\.\d+\.level$/.exec(path); if (m) return "terminals." + m[1] + ".lowN";
    m = /^trucks\.(\d+)\.(\w+)$/.exec(path); if (m) return "trucks." + m[1] + "." + ({ load: "loadPct", code: "skill", coolant: "overheat", volts: "lowVolt", rail: "lowRail", report: "falseReport", tech: "eta" }[m[2]] || "loadPct");
    m = /^techs\.(\d+)\.busy$/.exec(path); if (m) return "techs." + m[1] + ".available";
    m = /^stations\.\d+\.delivered$/.exec(path); if (m) return "network.delivered"; return null; }
  // a write, then me.explain(probe).meta: what the kernel says it recomputed for that write (only the dependents: O(k))
  function traced(path, v, label, opt) { opt = opt || {}; if (opt.ptr) point(path, v); else write(path, v); var pr = opt.probe || probeFor(path); if (!pr || !K.me) return null;
    var ex = K.me.explain(pr), m = ex && ex.meta; if (!m || m.sourcePath !== path || !m.recomputed) return null;
    K.recomputes += m.recomputed.length; K.lastK = m.recomputed.length;
    var tr = { id: ++K.seq, path: path, value: opt.ptr ? "-> " + v : v, ptr: !!opt.ptr, recomputed: m.recomputed.slice(), changed: (m.changed || []).slice(), label: label || null, kind: opt.kind || "sim", t: performance.now() };
    if (label) { K.traces.unshift(tr); if (K.traces.length > 14) K.traces.pop(); } fx.trace(tr, !label); return tr; }
  function seed(ME) {
    var me = new ME(); K.me = null;
    me.network.name("Red nacional de combustible"); me.network.lowPct(25); me.policy.maxCoolant(105); me.policy.minVolts(12.4); me.policy.minRail(300);
    TER.forEach(function (n) { var T = me.terminals[n.t]; T.name(n.name); T.kind(n.kind);
      T.tanks["[i]"]["="]("pct", "level / cap * 100"); T.tanks["[i]"]["="]("low", "pct < network.lowPct");
      var R = rng(n.t * 13); n.lv = [0]; [1, 2, 3].forEach(function (p) { var cap = TCAP[n.kind], lv = Math.round(cap * (n.kind === "supply" ? .62 + R() * .3 : .2 + R() * .55)); n.lv[p] = lv; T.tanks[p].product(PROD[p].name); T.tanks[p].cap(cap); T.tanks[p].level(lv); }); });
    me.terminals["[i]"]["="]("lowN", "terminals[i].tanks[].low");
    me.terminals["[i]"]["="]("stock", "terminals[i].tanks[].level");
    me.network["="]("lowTanks", "terminals[].lowN");
    STA.forEach(function (n) { n.del = 0; n.cnt = 0; me.stations[n.s].name(n.name); me.stations[n.s].delivered(0); });
    me.network["="]("delivered", "stations[].delivered");
    me.codes.none.skill(0); me.codes.none.std(0); me.codes.none.tow(0); me.codes.none.stock(0); me.codes.none.reserved(0);
    CODES.forEach(function (c) { var C = me.codes[c.k]; C.spn(c.spn); C.what(c.what); C.skill(c.skill); C.std(c.std); C.tow(c.tow); C.part(c.part); C.stock(c.stock0); C.reserved(0); });
    ZONES.forEach(function (z) { me.zones[z.z].name(z.name); });
    me.techs["[i]"]["="]("available", "!busy");
    TECHS.forEach(function (t) { var T = me.techs[t.id]; t.busy = false; t.job = null; T.name(t.name); T.skill(t.skill); T.busy(0); T.dist(0); T.speed(80); T.zone["->"]("zones." + t.zone.z); });
    me.trucks["[i]"]["="]("loadPct", "load / cap * 100");
    me.trucks["[i]"]["="]("skill", "code.skill");
    me.trucks["[i]"]["="]("stdMin", "code.std");
    me.trucks["[i]"]["="]("tow", "code.tow");
    me.trucks["[i]"]["="]("partOk", "code.stock > 0");
    me.trucks["[i]"]["="]("overheat", "coolant > policy.maxCoolant");
    me.trucks["[i]"]["="]("lowVolt", "volts < policy.minVolts");
    me.trucks["[i]"]["="]("lowRail", "rail < policy.minRail");
    me.trucks["[i]"]["="]("falseReport", "report > 0 && !overheat");
    me.trucks["[i]"]["="]("eta", "tech.dist / tech.speed * 60");
    TRUCKS.forEach(function (b) { var T = me.trucks[b.id]; T.unit(b.unit); T.operator(b.op); T.product(PROD[b.prod].name); T.cap(TRUCK_CAP); T.load(0); T.coolant(b.coolant); T.volts(b.volts); T.rail(b.rail); T.speed(0); T.rpm(0); T.report(0);
      T.code["->"]("codes.none"); T.tech["->"]("techs.1"); });
    K.me = me; K.writes = 0; K.recomputes = 0; K.traces = []; K.stats = { trips: 0, delivered: 0, faults: 0, falseStops: 0, repaired: 0 };
  }
  var ME_CLASS = null;
  window.FuelKernel = { explain: function (p) { return K.me ? K.me.explain(p) : null; }, read: read };

  // ── the operation: supply terminal -> storage terminal (transfer) -> service station (retail) -> back to supply ──
  var VANS = [], WO_SEQ = 1040, VAN_SEQ = 0;
  var TRP = function (b) { return "trucks." + b.id; };

  function setMotion(b) {
    var moving = b.state === "transit", idleRun = b.state === "loading" || b.state === "unloading";
    var stalled = b.state === "fault" || b.state === "rescue" || b.state === "repair" || b.state === "towed" || b.state === "workshop";
    b.speed = moving ? 68 + (b.id % 17) : 0;
    b.rpm = moving ? 1280 + (b.id % 9) * 35 : idleRun ? 680 + (b.id % 5) * 15 : 0;
    if (!K.me) return;
    write(TRP(b) + ".speed", b.speed); write(TRP(b) + ".rpm", b.rpm);
  }
  function plan(b, from, to) { b.path = route(from.i, to.i); b.seg = 0; b.d = 0; b.origin = from; b.dest = to; b.state = "transit"; b.at = null; setMotion(b); }
  function nextJob(b) { var here = b.at; if (!here) return;
    if (here.kind === "supply") { // pick the storage terminal whose tank of this product is lowest, weighed by distance (reads tanks[p].pct from the kernel)
      var best = null, bs = 1e9; REG.forEach(function (n) { var pct = read(TP(n) + ".tanks." + b.prod + ".pct"); if (pct == null) return; var s = pct + SP[here.i].dist[n.i] / 9 + (n.inbound && n.inbound[b.prod] ? 22 * n.inbound[b.prod] : 0); if (s < bs) { bs = s; best = n; } });
      if (!best) return; b.leg = "transfer"; startLoad(b, here, best); return; }
    if (here.kind === "terminal") { var pct2 = read(TP(here) + ".tanks." + b.prod + ".pct") || 0;
      if (pct2 > 12) { var near = STA.slice().sort(function (a, c) { return SP[here.i].dist[a.i] - SP[here.i].dist[c.i]; }).slice(0, 3).sort(function (a, c) { return a.cnt - c.cnt; }); b.leg = "retail"; startLoad(b, here, near[0]); return; } }
    // empty: back to the nearest supply terminal
    var sp = SUP.slice().sort(function (a, c) { return SP[here.i].dist[a.i] - SP[here.i].dist[c.i]; })[0]; b.leg = "return"; plan(b, here, sp);
  }
  function startLoad(b, at, to) { b.state = "loading"; setMotion(b); b.next = to; b.wait = 1.8; b.ticks = 0; b.origin = at; b.dest = to; if (to.inbound) {} to.inbound = to.inbound || [0, 0, 0, 0]; to.inbound[b.prod]++;
    var have = at.lv[b.prod]; b.want = Math.max(0, Math.min(TRUCK_CAP, Math.floor(have - 2))); }
  function tankWrite(n, p, v, label) { n.lv[p] = Math.max(0, Math.min(TCAP[n.kind], r1(v))); return traced(TP(n) + ".tanks." + p + ".level", n.lv[p], label, { kind: "tank" }); }
  function loadTick(b, final) { var n = b.origin, part = b.want / 3; b.ticks++; tankWrite(n, b.prod, n.lv[b.prod] - part, final ? b.unit + " carga " + PROD[b.prod].name + " en " + n.name : null);
    b.load = r1(b.load + part); traced(TRP(b) + ".load", b.load, null); }
  function unloadTick(b, final) { var n = b.dest, part = b.drop / 3; b.ticks++; b.load = r1(Math.max(0, b.load - part)); traced(TRP(b) + ".load", b.load, null);
    if (n.kind === "station") { n.del = r1(n.del + part); traced("stations." + n.s + ".delivered", n.del, final ? b.unit + " entrega " + PROD[b.prod].name + " en la estación " + n.name : null, { kind: "delivery" }); }
    else tankWrite(n, b.prod, n.lv[b.prod] + part, final ? b.unit + " descarga " + PROD[b.prod].name + " en " + n.name : null); }
  function arrive(b) { var n = b.path[b.path.length - 1]; b.x = n.x; b.y = n.y; b.at = n; b.path = null;
    if (b.state === "towed") { return; }
    if (b.leg === "return" || !b.load) { b.state = "idle"; b.wait = .4; setMotion(b); return; }
    if (n.inbound) n.inbound[b.prod] = Math.max(0, n.inbound[b.prod] - 1);
    b.state = "unloading"; b.wait = 1.8; b.ticks = 0; b.drop = b.load; setMotion(b); }
  function posOn(b) { var A = b.path[b.seg], B = b.path[b.seg + 1], L = dxy(A, B) || 1, f = Math.min(1, b.d / L); return { x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f, ang: Math.atan2(B.y - A.y, B.x - A.x) }; }
  function advance(o, dt, speed) { // move along o.path (nodes or points); returns true on arrival
    var A = o.path[o.seg], B = o.path[o.seg + 1]; if (!B) return true; var L = dxy(A, B) || .001; o.d += dt * speed;
    while (o.d >= L) { o.d -= L; o.seg++; if (o.seg >= o.path.length - 1) { o.x = o.path[o.path.length - 1].x; o.y = o.path[o.path.length - 1].y; return true; } A = o.path[o.seg]; B = o.path[o.seg + 1]; L = dxy(A, B) || .001; }
    var f = o.d / L; o.x = A.x + (B.x - A.x) * f; o.y = A.y + (B.y - A.y) * f; o.ang = Math.atan2(B.y - A.y, B.x - A.x); return false; }

  // ── faults: one pointer write (trucks[i].code -> codes.sNNN); the kernel derives skill, std time, tow and part; the nearest free tech with that skill is sent ──
  var codeTurn = 0;
  function vanRoute(z, b) { // from the zone along the corridors to the stalled truck: via the nearer end of its current segment
    var A = b.path[b.seg], B = b.path[b.seg + 1], pa = { x: b.x, y: b.y }, da = SP[z.i].dist[A.i] + dxy(A, pa), db = SP[z.i].dist[B.i] + dxy(B, pa);
    var via = da <= db ? A : B, pts = route(z.i, via.i).map(function (n) { return { x: n.x, y: n.y, k: n.k }; }); pts.push({ x: b.x, y: b.y }); return { pts: pts, km: Math.round(Math.min(da, db) * KM) }; }
  var WOS = [];
  function fault(b, ck) {
    if (!K.me || !b || b.state !== "transit" || !b.path) return null;
    var c = CK[ck] || CODES[codeTurn++ % CODES.length]; b.state = "fault"; setMotion(b); b.fault = c; b.pulse = performance.now(); b.faultAt = performance.now(); K.stats.faults++;
    // 1 · telemetry: the DTC's readings are kernel writes (coolant, volts); 2 · one pointer write, the kernel derives skill, std time, tow and part
    var telTr = []; Object.keys(c.tel).forEach(function (f) { b[f] = c.tel[f]; var t0 = traced(TRP(b) + "." + f, c.tel[f], null); if (t0) telTr.push(t0); });
    var tr = traced(TRP(b) + ".code", "codes." + c.k, b.unit + " · " + c.spn + " " + c.what, { ptr: true, kind: "fault" });
    var wo = { id: ++WO_SEQ, b: b, code: c, tech: null, status: "new", std: read(TRP(b) + ".stdMin"), tow: read(TRP(b) + ".tow") === 1, part: c.part, opened: performance.now(), log: [] };
    WOS.unshift(wo); b.wo = wo;
    COORD.v = { kind: "rescue", b: b, code: c, wo: wo, t: performance.now(), tel: telTr.map(function (x) { return { path: x.path, value: x.value, rec: x.recomputed }; }), k: tr ? tr.recomputed.length : 0, rec: tr ? tr.recomputed : [],
      skill: read(TRP(b) + ".skill"), stdMin: wo.std, towRule: read(TRP(b) + ".tow"), cands: [] };
    tryAssign(wo); select({ type: "truck", id: b.id }); emit(); return tr;
  }
  // 3 · parts and people: the WO goes out only if the kernel says partOk (code.stock > 0) and a free tech with the skill exists; the nearest one is sent
  function tryAssign(wo) {
    var b = wo.b, c = wo.code; if (wo.tech || wo.status === "closed") return false;
    wo.partOk = read(TRP(b) + ".partOk") === true; wo.stockAt = read("codes." + c.k + ".stock");
    var skill = read(TRP(b) + ".skill"), cand = TECHS.filter(function (t) { return t.skill === skill && read("techs." + t.id + ".available") === true; })
      .map(function (t) { return { t: t, r: vanRoute(t.zone, b) }; }).sort(function (x, y) { return x.r.km - y.r.km; });
    b.cands = cand.slice(0, 6).map(function (x) { return { z: x.t.zone, km: x.r.km }; }); if (COORD.v && COORD.v.wo === wo) { COORD.v.cands = b.cands; COORD.v.partOk = wo.partOk; COORD.v.nAvail = cand.length; }
    if (!wo.partOk) { wo.status = "blocked"; return false; }
    if (!cand.length) { wo.status = "waiting"; return false; }
    fx.scan(b);
    var pick = cand[0], t = pick.t; t.busy = true; t.job = b; wo.tech = t; wo.km = pick.r.km;
    // reserve the part: stock - 1, reserved + 1 (the WO holds it until the repair closes)
    write("codes." + c.k + ".stock", (read("codes." + c.k + ".stock") || 0) - 1); write("codes." + c.k + ".reserved", (read("codes." + c.k + ".reserved") || 0) + 1); wo.reserved = true;
    traced("techs." + t.id + ".busy", 1, null); write("techs." + t.id + ".dist", pick.r.km);
    traced(TRP(b) + ".tech", "techs." + t.id, "OT-" + wo.id + " · " + SKILL[t.skill] + " " + t.name + " (" + t.zone.name + ") · " + pick.r.km + " km", { ptr: true, kind: "dispatch" });
    wo.eta = Math.round(read(TRP(b) + ".eta")); wo.status = "rescue"; wo.assigned = performance.now();
    var v = { id: ++VAN_SEQ, tech: t, truck: b, wo: wo, zone: t.zone, path: pick.r.pts, seg: 0, d: 0, x: t.zone.x, y: t.zone.y, ang: 0, phase: "toTruck", t: 0, hold: 1.1 }; VANS.push(v); b.van = v;
    return true;
  }
  function stepVan(v, dt) {
    var b = v.truck;
    if (v.hold > 0) { v.hold -= dt; if (v.hold <= 0 && b.state === "fault") { b.state = "rescue"; setMotion(b); emit(); } return; }
    if (v.phase === "toTruck") { if (advance(v, dt, 55)) { if (v.wo.tow) { v.phase = "tow"; v.wo.status = "tow"; b.state = "towed"; setMotion(b); var z = v.zone, from = { x: b.x, y: b.y }; v.path = [from].concat(route(nearestNode(from).i, z.i).map(function (n) { return { x: n.x, y: n.y }; })); v.seg = 0; v.d = 0; }
      else { v.phase = "repair"; v.wo.status = "repair"; b.state = "repair"; setMotion(b); v.t = 0; v.dur = Math.max(3.5, v.wo.std * .05); } emit(); } return; }
    if (v.phase === "repair") { v.t += dt; if (v.t >= v.dur) { finishRepair(b, v.wo); v.phase = "back"; v.path = vanRoute(v.zone, b).pts.slice().reverse(); v.seg = 0; v.d = 0; resumeTruck(b); emit(); } return; }
    if (v.phase === "tow") { var arrived = advance(v, dt, 40); b.x = v.x - Math.cos(v.ang || 0) * 9; b.y = v.y - Math.sin(v.ang || 0) * 9; b.ang = v.ang || 0;
      if (arrived) { v.phase = "shop"; v.wo.status = "workshop"; b.state = "workshop"; setMotion(b); b.x = v.zone.x + 12; b.y = v.zone.y + 10; b.at = v.zone; v.t = 0; v.dur = Math.max(4, v.wo.std * .045); emit(); } return; }
    if (v.phase === "shop") { v.t += dt; if (v.t >= v.dur) { finishRepair(b, v.wo); v.phase = "done"; b.at = v.zone; b.x = v.zone.x; b.y = v.zone.y; var dest = b.dest && b.load ? b.dest : null; if (dest) { b.state = "transit"; b.path = route(v.zone.i, dest.i); b.seg = 0; b.d = 0; if (b.path.length < 2) arrive(b); } else { b.state = "idle"; b.wait = .5; } release(v); emit(); } return; }
    if (v.phase === "back") { if (advance(v, dt, 55)) { v.phase = "done"; release(v); emit(); } return; }
  }
  function nearestNode(p) { var bi = null, bd = 1e9; NODES.forEach(function (n) { var d = Math.hypot(n.x - p.x, n.y - p.y); if (d < bd) { bd = d; bi = n; } }); return bi; }
  // 5 · repair closes the WO: the reserved part is consumed, telemetry returns to normal, the code pointer goes back to codes.none
  function finishRepair(b, wo) { var c = b.fault; if (!c) return; write("codes." + c.k + ".reserved", Math.max(0, (read("codes." + c.k + ".reserved") || 0) - 1)); wo.reserved = false;
    Object.keys(c.tel).forEach(function (f) { var v = f === "coolant" ? 88 : f === "rail" ? 1100 + (b.id * 13) % 120 : 13.8; b[f] = v; traced(TRP(b) + "." + f, v, null); });
    traced(TRP(b) + ".code", "codes.none", b.unit + " de vuelta a servicio · OT-" + wo.id + " cerrada", { ptr: true, kind: "repair" }); wo.status = "closed"; wo.closed = performance.now(); b.lastWo = wo; b.fault = null; K.stats.repaired++; }
  function restock(ck, auto) { var c = CK[ck]; if (!c || !K.me) return null; var cur = read("codes." + c.k + ".stock") || 0, add = c.stock;
    var w = WOS.filter(function (x) { return x.status === "blocked" && x.code === c; })[0], pr = w ? TRP(w.b) + ".partOk" : null;
    var tr = traced("codes." + c.k + ".stock", cur + add, (auto ? "Reabastecimiento automático" : "Reabastecimiento de almacén") + " · " + c.part + " +" + add, { probe: pr, kind: "restock" });
    if (!tr) write("codes." + c.k + ".stock", cur + add);   // nothing pending reads it: a plain write
    WOS.forEach(function (x) { if (x.status === "blocked" || x.status === "waiting") tryAssign(x); }); emit(); return tr; }
  function resumeTruck(b) { b.state = "transit"; b.van = null; b.wo = null; setMotion(b); }
  function pendingTick() { WOS.forEach(function (w) { if (w.status === "blocked" || w.status === "waiting") { tryAssign(w); if (w.status === "blocked" && performance.now() - w.opened > 30000 && !w.autoRe) { w.autoRe = true; restock(w.code.k, true); } } });
    if (WOS.length > 30) WOS = WOS.filter(function (w, i) { return w.status !== "closed" || i < 30; }); }
  function release(v) { var t = v.tech; t.busy = false; t.job = null; traced("techs." + t.id + ".busy", 0, null); if (v.truck.van === v) { v.truck.van = null; if (v.truck.wo && v.truck.wo.closed) v.truck.wo = null; } v.gone = true; }

  // ── a driver report checked against live telemetry: the kernel answers falseReport, the truck keeps its route ──
  var BANNER = { v: null }, COORD = { v: null };
  function falseReport(b) {
    if (!K.me) return null; b = b && b.state === "transit" ? b : TRUCKS.filter(function (x) { return x.state === "transit" && !x.fault; })[0]; if (!b) return null;
    var tr = traced(TRP(b) + ".report", 1, b.unit + " · el operador reporta sobrecalentamiento", { kind: "report" }), fr = read(TRP(b) + ".falseReport");
    if (fr === true) K.stats.falseStops++;
    COORD.v = { kind: "report", b: b, t: performance.now(), k: tr ? tr.recomputed.length : 0, rec: tr ? tr.recomputed : [], coolant: read(TRP(b) + ".coolant"), limit: read("policy.maxCoolant"), overheat: read(TRP(b) + ".overheat"), falseReport: fr };
    BANNER.v = { b: b, t: performance.now(), coolant: read(TRP(b) + ".coolant"), limit: read("policy.maxCoolant"), overheat: read(TRP(b) + ".overheat"), falseReport: fr };
    b.reportAt = performance.now(); setTimeout(function () { if (K.me) write(TRP(b) + ".report", 0); }, 7000);
    select({ type: "truck", id: b.id, tab: TRP(b) + ".falseReport" }); emit(); return tr;
  }

  var running = { on: params.get("paused") !== "1", speed: 1, auto: params.get("faults") !== "0" }, T = { refill: 0, emit: 0, fault: 5, pend: 0 };
  function step(dt) {
    if (!K.me) return;
    TRUCKS.forEach(function (b) {
      if (b.state === "idle") { b.wait -= dt; if (b.wait <= 0) nextJob(b); return; }
      if (b.state === "loading") { b.wait -= dt; var due = Math.floor((1.8 - b.wait) / .6); while (b.ticks < Math.min(3, due)) loadTick(b, b.ticks === 2); if (b.wait <= 0) { plan(b, b.origin, b.next); K.stats.trips++; } return; }
      if (b.state === "unloading") { b.wait -= dt; var du = Math.floor((1.8 - b.wait) / .6); while (b.ticks < Math.min(3, du)) unloadTick(b, b.ticks === 2); if (b.wait <= 0) { K.stats.delivered = r1(K.stats.delivered + b.drop); if (b.dest.kind === "station") b.dest.cnt++; b.state = "idle"; b.wait = .3; b.drop = 0; setMotion(b); } return; }
      if (b.state === "transit" && b.path) { if (advance(b, dt, b.sp)) arrive(b); }
    });
    VANS.forEach(function (v) { if (!v.gone) stepVan(v, dt); }); VANS = VANS.filter(function (v) { return !v.gone; });
    T.pend += dt; if (T.pend > .6) { T.pend = 0; pendingTick(); }
    // supply: refinery output / tanker ship unload, every 2.5 s
    T.refill += dt; if (T.refill > 2.5) { T.refill = 0; SUP.forEach(function (n) { [1, 2, 3].forEach(function (p) { if (n.lv[p] < TCAP.supply * .92) tankWrite(n, p, n.lv[p] + 26, null); }); }); }
    if (running.auto) { T.fault -= dt; if (T.fault <= 0) { T.fault = 22 + Math.random() * 10; if (VANS.length < 3 && WOS.filter(function (w) { return w.status !== "closed"; }).length < 4) { var c = TRUCKS.filter(function (x) { return x.state === "transit" && x.path && x.path.length > 1 && x.seg < x.path.length - 1; }); if (c.length) fault(c[Math.floor(Math.random() * c.length)]); } } }
    T.emit += dt; if (T.emit > .35) { T.emit = 0; emit(); }
  }
  var actions = {
    fault: function (ck) { var cur = sel.v, b = cur && cur.type === "truck" ? TRUCKS[cur.id - 1] : null; if (!b || b.state !== "transit") b = TRUCKS.filter(function (x) { return x.state === "transit" && x.path; }).sort(function (a, z) { return dxy(a, NK.COR) - dxy(z, NK.COR); })[0]; return fault(b, ck); },
    restock: function (ck) { return restock(ck); },
    report: function () { var cur = sel.v; return falseReport(cur && cur.type === "truck" ? TRUCKS[cur.id - 1] : null); },
    reset: function () { if (!ME_CLASS) return; VANS = []; WOS = []; BANNER.v = null; COORD.v = null; FX.length = 0; TRUCKS.forEach(function (b, i) { var home = SUP[i % SUP.length]; Object.assign(b, { x: home.x, y: home.y, at: home, path: null, state: "idle", wait: .3 + (i % 6) * .4, load: 0, fault: null, wo: null, lastWo: null, van: null, coolant: 84 + (i * 3) % 9, volts: (136 + i % 4) / 10, rail: 1050 + (i * 17) % 280, speed: 0, rpm: 0 }); });
      TER.forEach(function (n) { n.inbound = [0, 0, 0, 0]; }); T.fault = 5; codeTurn = 0; seed(ME_CLASS); select(null); emit(); },
  };

  // ── effects ──
  var FX = [], fx = {
    at: function (x, y, kind, extra) { FX.push(Object.assign({ x: x, y: y, kind: kind, t: performance.now() }, extra || {})); if (FX.length > 300) FX.splice(0, FX.length - 300); },
    where: function (p) { var m = /^terminals\.(\d+)\./.exec(p); if (m) return TER[m[1] - 1] || null; m = /^stations\.(\d+)\./.exec(p); if (m) return STA[m[1] - 1] || null;
      m = /^trucks\.(\d+)\./.exec(p); if (m) return TRUCKS[m[1] - 1] || null; return null; },
    trace: function (tr, quiet) { var seen = {}; tr.recomputed.forEach(function (p) { var w = fx.where(p); if (!w) return; var key = Math.round(w.x) + "," + Math.round(w.y); if (seen[key]) return; seen[key] = 1; w.pulse = performance.now(); if (!quiet) fx.at(w.x, w.y, "ring"); }); },
    scan: function (b) { (b.cands || []).forEach(function (c, i) { fx.at(c.z.x, c.z.y, "scan", { x2: b.x, y2: b.y, km: c.km, best: i === 0, delay: i * 90 }); }); fx.at(b.x, b.y, "alert"); },
  };

  // ── page CSS (theme tokens only) ──
  var DIV = "var(--mui-palette-divider,rgba(128,128,128,.3))", TX2 = "var(--mui-palette-text-secondary,#8b949e)", PRI = "var(--mui-palette-primary-main,#58a6ff)", PAPER = "var(--mui-palette-background-paper,transparent)",
    OK = "var(--mui-palette-success-main,#2e9d6e)", BAD = "var(--mui-palette-error-main,#e5534b)", WARN = "var(--mui-palette-warning-main,#d29922)";
  var CSS = [
    ".fd-dash{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;align-items:start}@media (min-width:1100px){.fd-dash{grid-template-columns:minmax(0,1fr) 400px}.fd-side{position:sticky;top:60px;max-height:calc(100vh - 72px);max-height:calc(100dvh - 72px);overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable}}",
    ".fd-fig{position:relative;border:1px solid " + DIV + ";border-radius:14px;overflow:hidden;background:var(--mui-palette-background-default,transparent)}.fd-fig canvas{display:block;width:100%;height:auto;cursor:pointer;touch-action:manipulation}",
    ".fd-toast{position:absolute;left:12px;right:12px;bottom:12px;margin:0 auto;max-width:560px;border:1px solid " + DIV + ";border-left:3px solid " + OK + ";border-radius:10px;padding:8px 12px;font-size:12.5px;line-height:1.5;background:" + PAPER + ";box-shadow:0 6px 24px rgba(0,0,0,.25)}.fd-toast b{font-weight:700}",
    ".fd-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:8px 0 0}.fd-btn{font:inherit;font-size:12.5px;font-weight:600;padding:5px 10px;border-radius:8px;border:1px solid var(--mui-palette-divider,rgba(128,128,128,.4));background:transparent;color:inherit;cursor:pointer;display:inline-flex;align-items:center;gap:6px}.fd-btn:hover{border-color:" + PRI + "}.fd-btn.on{color:" + PRI + ";border-color:currentColor}.fd-btn:disabled{opacity:.5;cursor:default}.fd-btn.alert{border-color:color-mix(in srgb," + BAD + " 60%,transparent)}.fd-sep{flex:1}",
    ".fd-seg{display:inline-flex;border:1px solid " + DIV + ";border-radius:8px;overflow:hidden}.fd-seg .fd-btn{border:0;border-radius:0}.fd-seg .fd-btn+.fd-btn{border-left:1px solid " + DIV + "}",
    ".fd-legend{display:flex;flex-wrap:wrap;gap:4px 14px;margin:8px 2px 0;font-size:11.5px;color:" + TX2 + ";align-items:center}.fd-legend span{display:inline-flex;align-items:center;gap:5px}.fd-sw{display:inline-block;width:12px;height:8px;border-radius:2px}",
    ".fd-kpis{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;margin-top:10px}@media (max-width:760px){.fd-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}}.fd-kpi{display:flex;flex-direction:column;padding:6px 9px;border:1px solid " + DIV + ";border-radius:9px;min-width:0}.fd-kpi b{font-size:1.2rem;font-weight:800;font-variant-numeric:tabular-nums;line-height:1.25}.fd-kpi small{font-size:11px;color:" + TX2 + ";line-height:1.25}.fd-kpi.bad b{color:" + BAD + "}",
    ".fd-card{border:1px solid " + DIV + ";border-radius:12px;background:" + PAPER + ";font-size:13px;padding:10px 12px;min-width:0;margin-bottom:12px}.fd-h{margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:" + TX2 + ";display:flex;justify-content:space-between;gap:8px}",
    ".fd-row{display:flex;justify-content:space-between;gap:10px;line-height:1.65;min-width:0}.fd-row>span:first-child{color:" + TX2 + ";white-space:nowrap}.fd-row>span:last-child{text-align:right;min-width:0;overflow:hidden;text-overflow:ellipsis}.fd-num{font-family:" + MONO + ";font-variant-numeric:tabular-nums;font-size:12px}",
    ".fd-note{margin-top:6px;font-size:12px;line-height:1.5;color:" + TX2 + "}.fd-note a,.fd-card a,.fd-how a{color:" + PRI + ";text-decoration:none}.fd-note a:hover,.fd-card a:hover,.fd-how a:hover{text-decoration:underline}",
    ".fd-tabs{display:flex;gap:2px;border-bottom:1px solid " + DIV + ";margin:-2px -2px 10px}.fd-tab{font:inherit;font-size:12.5px;font-weight:600;padding:6px 10px;border:0;border-bottom:2px solid transparent;background:transparent;color:" + TX2 + ";cursor:pointer}.fd-tab.on{color:var(--mui-palette-text-primary,inherit);border-bottom-color:" + PRI + "}.fd-tab .n{font:10.5px " + MONO + ";margin-left:5px;padding:0 5px;border-radius:999px;border:1px solid " + DIV + "}",
    ".fd-chain{list-style:none;margin:0;padding:0;counter-reset:s}.fd-chain li{position:relative;display:grid;grid-template-columns:22px minmax(0,1fr);gap:8px;padding:0 0 9px}.fd-chain li:not(:last-child):before{content:'';position:absolute;left:10px;top:22px;bottom:0;width:1px;background:" + DIV + "}",
    ".fd-chain .dot{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font:700 10.5px " + MONO + ";border:1px solid " + DIV + ";color:" + TX2 + "}.fd-chain li.done .dot{border-color:" + PRI + ";color:" + PRI + "}.fd-chain li.now .dot{background:" + PRI + ";border-color:" + PRI + ";color:var(--mui-palette-background-paper,#fff);animation:fdp 1.2s ease-in-out infinite}.fd-chain li.stop .dot{border-color:" + BAD + ";color:" + BAD + "}",
    "@keyframes fdp{50%{box-shadow:0 0 0 5px color-mix(in srgb," + PRI + " 25%,transparent)}}.fd-chain b{font-size:12.5px}.fd-chain li.wait b{color:" + TX2 + "}.fd-chain .d{font-size:12px;line-height:1.45;color:" + TX2 + ";overflow-wrap:anywhere}.fd-chain .d code{font:11.5px " + MONO + "}",
    ".fd-tbl{width:100%;border-collapse:collapse;font-size:12px;table-layout:fixed}.fd-tbl td,.fd-tbl th{overflow-wrap:anywhere}.fd-tbl th:nth-child(1){width:27%}.fd-tbl th:nth-child(4){width:30%}.fd-tbl th{font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:" + TX2 + ";text-align:left;padding:4px 4px;border-bottom:1px solid " + DIV + "}.fd-tbl td{padding:5px 4px;border-bottom:1px solid " + DIV + ";vertical-align:top}.fd-tbl tr.click{cursor:pointer}.fd-tbl tr.click:hover td{background:var(--mui-palette-action-hover,rgba(128,128,128,.08))}",
    ".fd-pill{display:inline-block;font:600 10.5px/1.6 " + MONO + ";padding:0 6px;border-radius:999px;border:1px solid currentColor;white-space:nowrap}.fd-pill.ok{color:" + OK + "}.fd-pill.bad{color:" + BAD + "}.fd-pill.warn{color:" + WARN + "}.fd-pill.pri{color:" + PRI + "}.fd-pill.mut{color:" + TX2 + "}",
    ".fd-sub{margin:10px 0 4px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:" + TX2 + "}.fd-empty{font-size:12px;color:" + TX2 + ";padding:4px 0}",
    ".fd-tank{display:grid;grid-template-columns:62px minmax(0,1fr) 92px;gap:8px;align-items:center;font-size:12px;margin:4px 0}.fd-tank .bar{height:9px;border-radius:5px;border:1px solid " + DIV + ";overflow:hidden}.fd-tank .bar i{display:block;height:100%}",
    ".fd-feed{display:flex;flex-direction:column;gap:6px}.fd-ev{border:1px solid " + DIV + ";border-radius:9px;padding:6px 8px}.fd-ev .t{font-size:12px;font-weight:600}.fd-ev .p{font:11px " + MONO + ";color:" + TX2 + ";overflow-wrap:anywhere}.fd-chips{display:flex;flex-wrap:wrap;gap:3px;margin-top:4px}.fd-chip{font:10.5px " + MONO + ";padding:0 5px;border-radius:5px;border:1px solid " + DIV + ";color:" + TX2 + "}.fd-chip.ch{color:" + PRI + ";border-color:color-mix(in srgb," + PRI + " 50%,transparent)}",
    ".fd-json{margin:6px 0 0;padding:8px;max-height:220px;overflow:auto;border-radius:8px;border:1px solid " + DIV + ";font:11px/1.5 " + MONO + ";white-space:pre-wrap;overflow-wrap:anywhere}.fd-xt{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}.fd-xb{font:11px " + MONO + ";padding:2px 7px;border-radius:999px;border:1px solid " + DIV + ";background:transparent;color:" + TX2 + ";cursor:pointer}.fd-xb.on{color:var(--mui-palette-text-primary,inherit);border-color:" + PRI + "}",
        ".fd-hint{position:absolute;top:12px;left:12px;z-index:4;font-size:11.5px;line-height:1.4;color:" + TX2 + ";background:" + PAPER + ";border:1px solid " + DIV + ";border-radius:8px;padding:5px 9px;pointer-events:none;max-width:min(290px,calc(100% - 24px));box-shadow:0 4px 16px rgba(0,0,0,.18)}",
    ".fd-tmodal{position:absolute;top:12px;left:12px;z-index:6;width:min(336px,calc(100% - 24px));max-height:calc(100% - 24px);overflow:auto;border:1px solid " + DIV + ";border-radius:12px;background:color-mix(in srgb," + PAPER + " 94%, transparent);box-shadow:0 10px 32px rgba(0,0,0,.3);padding:10px 12px 11px;font-size:12.5px}@media (max-width:700px){.fd-tmodal{top:auto;bottom:12px;width:auto;right:12px}}",
    ".fd-tmodal-h{display:flex;align-items:center;gap:8px;margin-bottom:2px}.fd-tmodal-h .id{font-size:15px;font-weight:800;letter-spacing:-.02em;min-width:0}.fd-tmodal-x{margin-left:auto;flex:none;border:0;background:transparent;color:inherit;cursor:pointer;width:28px;height:28px;border-radius:8px;font-size:20px;line-height:1;display:grid;place-items:center}.fd-tmodal-x:hover{background:var(--mui-palette-action-hover,rgba(128,128,128,.12))}",
    ".fd-tsec{margin-top:8px;padding-top:8px;border-top:1px solid " + DIV + "}.fd-tsec .lab{font-size:10.5px;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:" + TX2 + ";margin:0 0 4px}",
    ".fd-tbar{height:7px;border-radius:5px;border:1px solid " + DIV + ";overflow:hidden;margin:5px 0 3px}.fd-tbar i{display:block;height:100%}",
    ".fd-top{margin:1px 0 0;font-size:12.5px;line-height:1.45}",
    ".fd-how{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:22px}@media (max-width:900px){.fd-how{grid-template-columns:1fr}}.fd-how section{border:1px solid " + DIV + ";border-radius:12px;padding:10px 12px;background:" + PAPER + "}.fd-how h3{margin:0 0 4px;font-size:14px;font-weight:800}.fd-how p{margin:0 0 8px;font-size:13px;line-height:1.55;color:" + TX2 + "}.fd-how pre{margin:0;padding:8px;border-radius:8px;border:1px solid " + DIV + ";font:11.5px/1.55 " + MONO + ";white-space:pre-wrap;overflow-wrap:anywhere}",
    ".fd-k summary{cursor:pointer;list-style:none;font:11.5px/1.5 " + MONO + ";color:" + TX2 + "}.fd-k summary::-webkit-details-marker{display:none}.fd-k .ok{color:" + OK + "}.fd-k .bad{color:" + BAD + "}.fd-k div{font:11px/1.6 " + MONO + ";color:" + TX2 + ";overflow-wrap:anywhere}.fd-me{font-family:" + MONO + ";font-size:12px}",
    ".sc-rel{margin:32px 0 8px}.sc-rel h2{margin:0 0 10px;font-size:1.35rem;font-weight:800}.sc-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}@media (max-width:900px){.sc-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}@media (max-width:480px){.sc-cards{grid-template-columns:1fr}}",
    ".sc-card2{display:flex;flex-direction:column;border:1px solid " + DIV + ";border-radius:14px;overflow:hidden;background:" + PAPER + ";color:inherit;text-decoration:none;transition:transform .15s,border-color .15s}.sc-card2:hover{transform:translateY(-2px);border-color:" + PRI + "}.sc-card2 .img{display:block;aspect-ratio:1200/630;background:var(--mui-palette-action-hover,rgba(128,128,128,.12));overflow:hidden}.sc-card2 img{width:100%;height:100%;object-fit:cover;display:block}.sc-card2 .tx{display:flex;flex-direction:column;gap:3px;padding:10px 12px 12px}.sc-card2 b{font-size:14px;font-weight:800}.sc-card2 small{font-size:12px;line-height:1.4;color:" + TX2 + "}",
  ].join("\n");
  (function () { var s = document.createElement("style"); s.id = "fd-css"; s.textContent = CSS; document.head.appendChild(s); })();
  var SYN = window.MeSyntax;
  if (SYN && SYN.watchTheme) SYN.watchTheme();
  var me = function (t) { return h("code", { className: "me-code fd-me" }, SYN ? SYN.render(h, t) : t); };
  var synJ = function (t) { return SYN ? SYN.render(h, t) : t; };
  var link = function (href, text) { return h("a", { href: href, target: href.indexOf("http") === 0 ? "_blank" : undefined, rel: "noopener" }, text); };
  function useKernel() { var s = useState(K.ver), set = s[1]; useEffect(function () { var f = function (v) { set(v); }; K.subs.push(f); return function () { K.subs = K.subs.filter(function (g) { return g !== f; }); }; }, []); return K; }
  var sel = { v: null, subs: [] }; function select(x) { sel.v = x; if (x && x.type) tabSel.set(x.type === "wo" ? "wo" : "inspect"); sel.subs.forEach(function (f) { f(x); }); }
  function useSel() { var s = useState(sel.v), set = s[1]; useEffect(function () { sel.subs.push(set); return function () { sel.subs = sel.subs.filter(function (g) { return g !== set; }); }; }, []); return s[0]; }
  var tabSel = { v: "inspect", subs: [], set: function (t) { tabSel.v = t; tabSel.subs.forEach(function (f) { f(t); }); } };
  var STATE_LABEL = { idle: "Disponible", loading: "Cargando", transit: "En ruta", unloading: "Descargando", fault: "Falla", rescue: "Rescate en camino", repair: "En reparación", towed: "Remolque a taller", workshop: "En taller" };
  var WO_LABEL = { rescue: "Rescate en camino", repair: "En reparación", tow: "En remolque", workshop: "En taller", blocked: "Sin refacción", waiting: "En espera de técnico", closed: "Cerrada", "new": "Abriendo" };
  var WO_CLS = { rescue: "pri", repair: "warn", tow: "warn", workshop: "warn", blocked: "bad", waiting: "bad", closed: "ok", "new": "mut" };
  var L = function (m3) { return Math.round((+m3 || 0) * 1000).toLocaleString("es-MX") + " L"; };
  var fmtN = function (n) { return (+n || 0).toLocaleString("es-MX"); };
  var PDOT = function (p, sz) { var P = PROD[p], s = sz || 10; return h("i", { style: { display: "inline-block", width: s, height: s, borderRadius: "50%", background: P.c, boxShadow: p === 3 ? "inset 0 0 0 2px " + P.c2 : "none", border: p === 3 ? "1px solid " + P.c2 : "0", verticalAlign: "-1px", flex: "none" } }); };

  // ── the figure: Mexico, corridors, terminals with three tanks, trucks, rescue units ──

  function TruckModal() {
    var k = useKernel(), cur = useSel(), close = function () { select(null); };
    useEffect(function () {
      var on = function (e) { if (e.key === "Escape") close(); };
      window.addEventListener("keydown", on);
      return function () { window.removeEventListener("keydown", on); };
    }, []);
    if (!(cur && cur.type === "truck")) {
      return h("div", { className: "fd-hint", "data-fd": "truck-hint" }, "Haz clic en una pipa para ver al operador, la carga y la telemetría en vivo.");
    }
    var b = TRUCKS[cur.id - 1], path = TRP(b), P = PROD[b.prod], wo = b.wo || b.lastWo;
    var load = read(path + ".load") || 0, pct = Math.round(read(path + ".loadPct") || 0);
    var cool = read(path + ".coolant"), voltsRaw = read(path + ".volts"), volts = voltsRaw == null ? "–" : (Math.round(voltsRaw * 10) / 10).toFixed(1), rail = read(path + ".rail"), spd = read(path + ".speed") || 0, rpm = read(path + ".rpm") || 0;
    var over = read(path + ".overheat") === true, lowV = read(path + ".lowVolt") === true, lowR = read(path + ".lowRail") === true, fr = read(path + ".falseReport") === true, rep = read(path + ".report") > 0;
    var stLab = b.state === "fault" ? "Falla activa" : (STATE_LABEL[b.state] || b.state);
    var stCls = b.fault ? "bad" : b.state === "transit" ? "pri" : (b.state === "repair" || b.state === "workshop" || b.state === "towed" || b.state === "rescue") ? "warn" : "mut";
    var eng = rpm === 0 ? "Apagado" : spd > 0 ? "En marcha" : "En ralentí";
    var showRep = rep || (BANNER.v && BANNER.v.b === b && performance.now() - BANNER.v.t < 7000);
    var psi = rail != null ? Math.round(rail * 14.5038) : null;
    var row = function (lab, val, tone) { return h("div", { className: "fd-row" }, h("span", null, lab), h("span", { className: "fd-num", style: tone ? { color: tone } : undefined }, val)); };
    return h("div", { className: "fd-tmodal", "data-fd": "truck-modal", role: "dialog", "aria-modal": "false", "aria-label": "Unidad " + b.unit,
      onClick: function (e) { e.stopPropagation(); } },
      h("div", { className: "fd-tmodal-h" }, PDOT(b.prod, 11), h("span", { className: "id" }, b.unit),
        h("span", { className: "fd-pill " + stCls }, stLab),
        h("button", { type: "button", className: "fd-tmodal-x", "data-fd": "modal-close", "aria-label": "Cerrar", title: "Cerrar (Esc)", onClick: close }, "×")),
      h("div", { className: "fd-top" }, h("b", null, "OP: "), b.op),
      h("div", { className: "fd-tsec" },
        h("div", { className: "lab" }, "Carga"),
        h("div", { style: { display: "flex", alignItems: "center", gap: 6, fontWeight: 700 } }, PDOT(b.prod, 10), P.name),
        h("div", { className: "fd-tbar" }, h("i", { style: { width: Math.max(0, Math.min(100, pct)) + "%", background: P.c, boxShadow: b.prod === 3 ? "inset 0 2px 0 " + P.c2 : "none" } })),
        h("div", { className: "fd-num" }, L(load) + " / " + L(TRUCK_CAP) + " · " + pct + " %"),
        h("div", { style: { marginTop: 4, fontSize: 12.5 } }, (b.origin ? b.origin.name : "—") + " → " + (b.dest ? b.dest.name : "—"))),
      h("div", { className: "fd-tsec" },
        h("div", { className: "lab" }, "Códigos y telemetría"),
        row("Refrigerante", (cool != null ? cool : "–") + " °C", over ? BAD : undefined),
        row("Voltaje de batería", volts + " V", lowV ? BAD : undefined),
        row("Presión de riel", rail != null ? fmtN(Math.round(rail)) + " bar · " + fmtN(psi) + " PSI" : "–", lowR ? BAD : undefined),
        row("Velocidad", spd + " km/h"),
        row("Estado del motor", eng + (rpm ? " · " + fmtN(rpm) + " rpm" : "")),
        row("Código DTC", b.fault ? b.fault.spn + " " + b.fault.fmi + " · " + b.fault.what : "Sin códigos activos · OK", b.fault ? BAD : OK),
        showRep ? row("Reporte", fr ? "Posible reporte falso" : "Verificado por telemetría", fr ? WARN : OK) : row("Reporte", "Sin reporte del operador"),
        wo ? row("Orden de trabajo", "OT-" + wo.id + " · " + (WO_LABEL[wo.status] || wo.status)) : null,
        h("div", { className: "fd-note", style: { marginTop: 6, marginBottom: 3 } }, "En vivo desde ", me(".me")),
        h("div", { className: "fd-chips" }, [path + ".overheat", path + ".falseReport", path + ".lowVolt", path + ".lowRail"].map(function (q) {
          var val = q.indexOf("overheat") >= 0 ? over : q.indexOf("falseReport") >= 0 ? fr : q.indexOf("lowVolt") >= 0 ? lowV : lowR;
          var on = val === true;
          return h("span", { key: q, className: "fd-chip" + (on ? " ch" : "") }, synJ(q + " = " + String(val)));
        }))));
  }

  function MapFig() {
    var cv = useRef(null), k = useKernel();
    useEffect(function () {
      var c = cv.current, ctx = c.getContext("2d"), raf = 0, last = performance.now(), pal = null, palT = 0;
      var dpr = Math.min(2, window.devicePixelRatio || 1); c.width = W * dpr; c.height = H * dpr; ctx.scale(dpr, dpr);
      var css = function (n, d) { var v = getComputedStyle(document.documentElement).getPropertyValue(n).trim() || getComputedStyle(document.body).getPropertyValue(n).trim(); return v || d; };
      function rgba(col, al) { var m = String(col).match(/^#([0-9a-f]{6})$/i); if (m) { var n = parseInt(m[1], 16); return "rgba(" + (n >> 16) + "," + (n >> 8 & 255) + "," + (n & 255) + "," + al + ")"; }
        m = String(col).match(/rgba?\(([^)]+)\)/); if (m) return "rgba(" + m[1].split(",").slice(0, 3).join(",") + "," + al + ")"; return col; }
      function palette() { var bg = css("--mui-palette-background-default", ""), dark = true, m = bg.match(/\d+/g);
        if (/^#/.test(bg)) { var n = parseInt(bg.slice(1, 7), 16); dark = ((n >> 16) + (n >> 8 & 255) + (n & 255)) / 3 < 128; } else if (m && m.length >= 3) dark = (+m[0] + +m[1] + +m[2]) / 3 < 128;
        return { dark: dark, bg: bg || (dark ? "#0d1117" : "#ffffff"), paper: css("--mui-palette-background-paper", dark ? "#161b22" : "#f6f8fa"), ink: css("--mui-palette-text-primary", dark ? "#e6edf3" : "#1f2328"), muted: css("--mui-palette-text-secondary", dark ? "#8b949e" : "#57606a"),
          acc: css("--mui-palette-primary-main", "#58a6ff"), bad: dark ? "#f85149" : "#cf222e", warn: dark ? "#e3b341" : "#9a6700", ok: dark ? "#3fb950" : "#1a7f37", rescue: dark ? "#4fd1c5" : "#0f8b80",
          land: dark ? "#141b24" : "#eef1f5", coast: dark ? "rgba(140,160,180,.28)" : "rgba(80,100,120,.35)", road: dark ? "rgba(150,170,190,.22)" : "rgba(90,105,125,.28)", diesel: dark ? "#334155" : "#1e293b" }; }
      function rr(x, y, w, h2, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h2, r); ctx.arcTo(x + w, y + h2, x, y + h2, r); ctx.arcTo(x, y + h2, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
      var FS = 1;
      function txt(sz, t, x, y, col, al, wt) { ctx.font = (wt || 500) + " " + (sz * FS).toFixed(1) + "px " + MONO; ctx.fillStyle = col; ctx.textAlign = al || "center"; ctx.textBaseline = "middle"; ctx.fillText(t, x, y); }
      function pc(p, P) { return p === 3 ? P.diesel : PROD[p].c; }
      function bars(n, x, y, P, big) { var bh = big ? 20 : 15, bw = big ? 5 : 4, g = 2, now = performance.now();
        for (var p = 1; p <= 3; p++) { var lv = n.lv ? n.lv[p] : 0, cap = TCAP[n.kind], f = Math.max(0, Math.min(1, lv / cap)), bx = x + (p - 1) * (bw + g), low = f * 100 < 25;
          ctx.fillStyle = rgba(P.muted, .18); ctx.fillRect(bx, y, bw, bh); ctx.fillStyle = pc(p, P); ctx.fillRect(bx, y + bh * (1 - f), bw, bh * f);
          if (p === 3) { ctx.fillStyle = PROD[3].c2; ctx.fillRect(bx, y + bh * (1 - f), bw, 1.5); }
          ctx.strokeStyle = low && (now / 400 | 0) % 2 ? P.bad : rgba(P.muted, .45); ctx.lineWidth = low ? 1.4 : .8; ctx.strokeRect(bx, y, bw, bh); } }
      function labelPos(n) { var o = 14; if (Array.isArray(n.lab)) return [n.x + n.lab[0] * FS, n.y + n.lab[1] * FS, n.lab[2]]; o = 14 * Math.min(FS, 1.3); return n.lab === "l" ? [n.x - o, n.y, "right"] : n.lab === "t" ? [n.x, n.y - o - 2, "center"] : n.lab === "b" ? [n.x, n.y + o + 4, "center"] : [n.x + o, n.y, "left"]; }
      function draw() {
        var now = performance.now(); if (!pal || now - palT > 500) { pal = palette(); palT = now; } var P = pal, on = sel.v;
        FS = Math.max(1, Math.min(2.2, 1080 / (c.clientWidth || W)));
        ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, H);
        // land
        ctx.beginPath(); OUTLINE.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }); ctx.closePath(); ctx.fillStyle = P.land; ctx.fill(); ctx.strokeStyle = P.coast; ctx.lineWidth = 1.2; ctx.stroke();
        // corridors
        ctx.lineCap = "round"; ctx.strokeStyle = P.road; ctx.lineWidth = 2.2; EDGES.forEach(function (e) { ctx.beginPath(); ctx.moveTo(e[0].x, e[0].y); ctx.lineTo(e[1].x, e[1].y); ctx.stroke(); });
        // selected truck: its route in its product colour
        var sb = on && on.type === "truck" ? TRUCKS[on.id - 1] : null;
        if (sb && sb.path && !sb.fault) { ctx.strokeStyle = rgba(sb.prod === 3 ? PROD[3].c2 : PROD[sb.prod].c, .45); ctx.lineWidth = 2; ctx.setLineDash([2, 5]); ctx.beginPath(); ctx.moveTo(sb.x, sb.y); for (var q = sb.seg + 1; q < sb.path.length; q++) ctx.lineTo(sb.path[q].x, sb.path[q].y); ctx.stroke(); ctx.setLineDash([]); }
        // stations
        STA.forEach(function (n) { var s = 4 * Math.min(FS, 1.4), pz = n.pulse ? (now - n.pulse) / 900 : 9, isSel = on && on.type === "node" && on.k === n.k; ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(Math.PI / 4);
          ctx.fillStyle = pz < 1 ? P.acc : P.paper; ctx.strokeStyle = isSel ? P.ink : P.muted; ctx.lineWidth = isSel ? 2 : 1; ctx.fillRect(-s, -s, 2 * s, 2 * s); ctx.strokeRect(-s, -s, 2 * s, 2 * s); ctx.restore();
          if (isSel) txt(9, n.name, n.x, n.y + 11 * FS, rgba(P.muted, isSel ? 1 : .8), "center", 500); });
        // response zones: a teal ring; Córdoba, the base, a filled square
        ZONES.forEach(function (z) { ctx.strokeStyle = rgba(P.rescue, .55); ctx.lineWidth = 1.2; if (z.kind === "base") { var s = 9; ctx.fillStyle = rgba(P.rescue, .9); rr(z.x - s, z.y - s, 2 * s, 2 * s, 3); ctx.fill(); ctx.strokeStyle = P.bg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(z.x - 4, z.y); ctx.lineTo(z.x + 4, z.y); ctx.moveTo(z.x, z.y - 4); ctx.lineTo(z.x, z.y + 4); ctx.stroke(); }
          else { ctx.beginPath(); ctx.arc(z.x, z.y, 10, 0, 7); ctx.stroke(); } });
        // terminals: supply = square, storage = circle; three tank bars each
        TER.forEach(function (n) { var sup = n.kind === "supply", isSel = on && on.type === "node" && on.k === n.k, pz = n.pulse ? (now - n.pulse) / 700 : 9;
          if (pz < 1) { ctx.strokeStyle = rgba(P.acc, .6 * (1 - pz)); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(n.x, n.y, 8 + pz * 14, 0, 7); ctx.stroke(); }
          ctx.fillStyle = P.paper; ctx.strokeStyle = isSel ? P.acc : P.ink; ctx.lineWidth = isSel ? 2.5 : 1.5;
          if (sup) { rr(n.x - 7, n.y - 7, 14, 14, 2); ctx.fill(); ctx.stroke(); ctx.fillStyle = P.ink; ctx.fillRect(n.x - 2.5, n.y - 2.5, 5, 5); } else { ctx.beginPath(); ctx.arc(n.x, n.y, 5.5, 0, 7); ctx.fill(); ctx.stroke(); }
          var lp = labelPos(n), bxw = sup ? 19 : 16, bx = n.lab === "l" || Array.isArray(n.lab) || n.lab === "t" || n.lab === "b" ? n.x + 12 : n.x - 12 - bxw, by = n.y - (sup ? 10 : 7.5);
          bars(n, bx, by, P, sup);
          txt(10.5, n.short, lp[0], lp[1], isSel ? P.ink : P.muted, lp[2], sup ? 700 : 600); });
        txt(10.5, "Córdoba · Base", NK.COR.x, NK.COR.y + 18 * Math.min(FS, 1.2), P.rescue, "center", 700);
        // scan lines: candidate zones with the needed skill → the stalled truck (nearest drawn bold)
        FX.forEach(function (f) { var age = (now - f.t - (f.delay || 0)) / 1000; if (age < 0) return;
          if (f.kind === "scan" && age < 2.4) { var al = f.best ? 1 : Math.max(0, .55 - age * .25); ctx.strokeStyle = rgba(f.best ? P.rescue : P.muted, al); ctx.lineWidth = f.best ? 2.4 : 1; ctx.setLineDash(f.best ? [] : [3, 4]);
            var t = Math.min(1, age * 2.5); ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x + (f.x2 - f.x) * t, f.y + (f.y2 - f.y) * t); ctx.stroke(); ctx.setLineDash([]);
          }
          if (f.kind === "ring" && age < .8) { ctx.strokeStyle = rgba(P.acc, .5 * (1 - age / .8)); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(f.x, f.y, 6 + age * 26, 0, 7); ctx.stroke(); }
          if (f.kind === "alert" && age < 1.6) { ctx.strokeStyle = rgba(P.bad, 1 - age / 1.6); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(f.x, f.y, 8 + age * 60, 0, 7); ctx.stroke(); } });
        FX = FX.filter(function (f) { return now - f.t - (f.delay || 0) < 3000; });
        // tethers: rescue unit → stalled truck
        VANS.forEach(function (v) { var b = v.truck; if (v.phase === "toTruck") { ctx.strokeStyle = rgba(P.rescue, .85); ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]); ctx.lineDashOffset = -now / 60; ctx.beginPath(); ctx.moveTo(v.x, v.y);
          for (var q = v.seg + 1; q < v.path.length; q++) ctx.lineTo(v.path[q].x, v.path[q].y); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0; }
          if (v.phase === "tow") { ctx.strokeStyle = P.rescue; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(v.x, v.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } });
        // trucks
        TRUCKS.forEach(function (b) { if (b.state === "workshop") { b.ang = 0; }
          var isSel = sb === b, s = Math.min(FS, 1.5), col = pc(b.prod, P), st = b.state;
          if (st === "fault" || st === "rescue") { var ph = (now % 1000) / 1000; ctx.strokeStyle = rgba(P.bad, 1 - ph); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(b.x, b.y, 9 + ph * 16, 0, 7); ctx.stroke();
            ctx.fillStyle = rgba(P.bad, .18); ctx.beginPath(); ctx.arc(b.x, b.y, 11, 0, 7); ctx.fill(); }
          ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.ang || 0); ctx.scale(s, s);
          rr(-7, -3.5, 11, 7, 2.5); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = b.prod === 3 ? 1.6 : 1; ctx.strokeStyle = b.prod === 3 ? PROD[3].c2 : rgba(P.bg, .9); ctx.stroke();
          ctx.fillStyle = P.ink; rr(4.5, -3, 3.5, 6, 1); ctx.fill();   // cab
          ctx.restore();
          if (st === "loading" || st === "unloading") { var fr = 1 - b.wait / 1.8; ctx.strokeStyle = st === "loading" ? P.acc : P.ok; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, 10, -Math.PI / 2, -Math.PI / 2 + fr * Math.PI * 2); ctx.stroke(); }
          if (st === "repair" && b.van) { var rf = Math.min(1, b.van.t / b.van.dur); ctx.strokeStyle = P.warn; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(b.x, b.y, 12, -Math.PI / 2, -Math.PI / 2 + rf * Math.PI * 2); ctx.stroke(); }
          if (st === "workshop") { ctx.strokeStyle = P.warn; ctx.lineWidth = 2; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.arc(b.x, b.y, 11, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
          var callout = b.fault && (st === "fault" || st === "rescue" || st === "repair" || st === "towed");
          if (isSel) { ctx.strokeStyle = P.ink; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.arc(b.x, b.y, 14, 0, 7); ctx.stroke(); if (!callout) txt(10, b.unit, b.x, b.y - 22, P.ink, "center", 700); }
          // fault callout: code → skill
          if (callout) { var wo = b.wo, lab = b.unit + " · " + b.fault.spn, lab2 = wo && wo.status === "blocked" ? "sin refacción: OT pendiente" : wo && wo.status === "waiting" ? "en espera de " + SKILL[b.fault.skill] : st === "repair" ? "reparación en sitio · " + (wo.tech ? wo.tech.name : "") : st === "towed" ? "remolque a " + (wo.tech ? wo.tech.zone.name : "taller") : wo && wo.tech ? SKILL[wo.tech.skill] + " · " + wo.km + " km" : SKILL[b.fault.skill];
            ctx.font = "700 " + (10 * FS).toFixed(1) + "px " + MONO; var tw = Math.max(ctx.measureText(lab).width, ctx.measureText(lab2).width) + 14, th = 30 * FS, zz = wo && wo.tech ? wo.tech.zone : null,
              left = zz ? zz.x > b.x : b.x > W - 260, below = b.y < 90, bx2 = left ? b.x - 18 - tw : b.x + 18, by2 = below ? b.y + 14 : b.y - th - 14;
            bx2 = Math.max(6, Math.min(W - tw - 6, bx2)); by2 = Math.max(6, Math.min(H - th - 6, by2));
            ctx.fillStyle = rgba(P.paper, .94); rr(bx2, by2, tw, th, 6); ctx.fill(); ctx.strokeStyle = st === "repair" || st === "towed" ? P.warn : P.bad; ctx.lineWidth = 1.4; ctx.stroke();
            txt(10, lab, bx2 + 7, by2 + th * .32, P.ink, "left", 700); txt(9.5, lab2, bx2 + 7, by2 + th * .72, P.muted, "left", 500); } });
        // rescue units
        VANS.forEach(function (v) { var s = 6 * Math.min(FS, 1.4); ctx.fillStyle = P.rescue; rr(v.x - s, v.y - s, 2 * s, 2 * s, 3); ctx.fill(); ctx.strokeStyle = P.bg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(v.x - s * .55, v.y); ctx.lineTo(v.x + s * .55, v.y); ctx.moveTo(v.x, v.y - s * .55); ctx.lineTo(v.x, v.y + s * .55); ctx.stroke();
        });
        if (K.status !== "ok") txt(14, K.status === "error" ? "No se pudo cargar el núcleo: " + (K.error || "") : "Cargando " + KL + " …", W / 2, H / 2, P.muted, "center", 600);
        txt(10, "Red y volúmenes ilustrativos · " + KL, W - 14, H - 14, rgba(P.muted, .7), "right", 500);
      }
      function frame(t) { var dt = Math.min(.1, (t - last) / 1000); last = t; if (running.on) step(dt * running.speed); draw(); raf = requestAnimationFrame(frame); }
      raf = requestAnimationFrame(frame);
      function pick(e) { var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H, best = null, bd = 16 * FS;
        TRUCKS.forEach(function (b) { var d = Math.hypot(b.x - x, b.y - y) + (b.at && !b.path ? 9 : 0); if (d < bd) { bd = d; best = { type: "truck", id: b.id }; } });
        NODES.forEach(function (n) { var d = Math.hypot(n.x - x, n.y - y) - 5; if (d < bd) { bd = d; best = { type: "node", k: n.k }; } });
        if (!best) VANS.forEach(function (v) { if (Math.hypot(v.x - x, v.y - y) < 14 * FS) best = { type: "truck", id: v.truck.id }; });
        select(best); }
      c.addEventListener("click", pick);
      return function () { cancelAnimationFrame(raf); c.removeEventListener("click", pick); };
    }, []);
    var bn = BANNER.v, showB = bn && performance.now() - bn.t < 7000;
    return h("div", { className: "fd-fig", "data-fd": "map" }, h("canvas", { ref: cv, "aria-label": "Mapa de México: terminales con tanques de Magna, Premium y Diésel, pipas en los corredores, zonas de respuesta y unidades de rescate. Haz clic en una unidad o una terminal." }),
      h(TruckModal),
      showB ? h("div", { className: "fd-toast", "data-fd": "report-toast", style: { borderLeftColor: bn.falseReport ? OK : BAD } },
        h("b", null, bn.b.unit + " · el operador reporta sobrecalentamiento del motor. "), "Telemetría: refrigerante ", h("b", null, bn.coolant + " °C"), " (límite " + bn.limit + " °C). ", me("trucks." + bn.b.id + ".falseReport"), " = ", h("b", null, String(bn.falseReport)),
        bn.falseReport ? " → sin paro, no se despacha auxilio; la unidad sigue su ruta y el reporte queda registrado." : " → la lectura lo confirma.") : null);
  }

  // ── controls, legend and KPIs under the map ──
  function Toolbar() {
    var k = useKernel(), ok = k.status === "ok", rs = useState(running.on), run = rs[0], setRun = rs[1], ss = useState(running.speed), spd = ss[0], setSpd = ss[1];
    var nextCode = CODES[codeTurn % CODES.length];
    return h("div", { className: "fd-bar", "data-fd": "toolbar" },
      h("button", { type: "button", className: "fd-btn", "data-fd": "play", onClick: function () { running.on = !running.on; setRun(running.on); } }, h(Glyph, { kind: run ? "pause" : "play" }), run ? "Pausar" : "Reproducir"),
      h("span", { className: "fd-seg", role: "group", "aria-label": "Velocidad" }, [1, 2].map(function (n) { return h("button", { key: n, type: "button", className: "fd-btn" + (spd === n ? " on" : ""), "data-fd": "speed-" + n, "aria-pressed": spd === n ? "true" : "false", onClick: function () { running.speed = n; setSpd(n); } }, n + "×"); })),
      h("button", { type: "button", className: "fd-btn alert", "data-fd": "fault", disabled: !ok, title: "Dispara " + nextCode.spn + " en la unidad seleccionada (o la más cercana a Córdoba) y el núcleo elige el auxilio", onClick: function () { actions.fault(); } }, h(Glyph, { kind: "alert" }), "Simular falla · " + nextCode.spn),
      h("button", { type: "button", className: "fd-btn", "data-fd": "report", disabled: !ok, title: "El operador reporta sobrecalentamiento; el núcleo lo contrasta con la temperatura de refrigerante en vivo", onClick: function () { actions.report(); } }, h(Glyph, { kind: "check" }), "Reporte falso"),
      h("span", { className: "fd-sep" }),
      h("button", { type: "button", className: "fd-btn", "data-fd": "reset", disabled: !ok, onClick: function () { actions.reset(); } }, h(Glyph, { kind: "reset" }), "Reiniciar"));
  }
  function Glyph(p) { var d = { play: "M8 5v14l11-7z", pause: "M6 5h4v14H6zM14 5h4v14h-4z", alert: "M12 2 1 21h22L12 2zm1 15h-2v2h2v-2zm0-7h-2v5h2v-5z", check: "M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z", reset: "M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.74 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z" }[p.kind];
    return h("svg", { viewBox: "0 0 24 24", width: 14, height: 14, fill: "currentColor", "aria-hidden": "true" }, h("path", { d: d })); }
  function Legend() {
    var sw = function (p) { return h("i", { className: "fd-sw", style: { background: PROD[p].c, boxShadow: p === 3 ? "inset 0 0 0 1.5px " + PROD[3].c2 : "none" } }); };
    var shape = function (st) { return h("i", { style: Object.assign({ display: "inline-block", width: 10, height: 10, flex: "none" }, st) }); };
    return h("div", { className: "fd-legend", "data-fd": "legend" },
      h("span", null, sw(1), "Magna"), h("span", null, sw(2), "Premium"), h("span", null, sw(3), "Diésel"),
      h("span", null, shape({ border: "1.5px solid currentColor", borderRadius: 2 }), "Terminal de abasto"), h("span", null, shape({ border: "1.5px solid currentColor", borderRadius: "50%" }), "Terminal de almacenamiento"),
      h("span", null, shape({ border: "1px solid currentColor", transform: "rotate(45deg) scale(.75)" }), "Estación de servicio"), h("span", null, shape({ border: "1.5px solid #4fd1c5", borderRadius: "50%" }), "Zona de respuesta"),
      h("span", null, shape({ background: "#4fd1c5", borderRadius: 3 }), "Unidad de rescate"), h("span", null, shape({ border: "2px solid " + "#f85149", borderRadius: "50%" }), "Alerta de falla"));
  }
  function Kpis() { var k = useKernel(), ok = k.status === "ok", act = WOS.filter(function (w) { return w.status !== "closed"; }), pend = act.filter(function (w) { return w.status === "blocked" || w.status === "waiting"; });
    var items = [["Entregas a estaciones", ok ? Math.round(read("network.delivered") || 0) + " m³" : "–", "network.delivered"], ["Viajes", k.stats.trips], ["Tanques bajos", ok ? read("network.lowTanks") : "–", "network.lowTanks", ok && read("network.lowTanks") > 0],
      ["OTs activas", act.length - pend.length], ["OTs pendientes", pend.length, null, pend.length > 0], ["Paros falsos evitados", k.stats.falseStops]];
    return h("div", { className: "fd-kpis", "data-fd": "kpis" }, items.map(function (x) { return h("div", { key: x[0], className: "fd-kpi" + (x[3] ? " bad" : ""), title: x[2] ? "me(\"" + x[2] + "\")" : undefined }, h("b", null, String(x[1])), h("small", null, x[0])); })); }

  // ── the coordination chain: telemetry → kernel → nearest qualified tech → rescue unit → back in service ──
  function Chain() {
    var k = useKernel(), cv = COORD.v;
    var head = h("div", { className: "fd-h" }, h("span", null, "Telemetría → .me → Auxilio"), cv ? h("span", null, cv.b.unit) : null);
    if (!cv) return h("section", { className: "fd-card", "data-fd": "chain" }, head, h("div", { className: "fd-empty" }, "En espera de la siguiente alerta de telemetría. Las fallas también llegan solas; pulsa ", h("b", null, "Simular falla"), " para disparar una ahora."));
    var steps;
    if (cv.kind === "report") {
      steps = [["done", "Reporte del operador + telemetría", h(React.Fragment, null, "Reporte: sobrecalentamiento del motor. Lectura en vivo ", me("trucks." + cv.b.id + ".coolant"), " = " + cv.coolant + " °C")],
        ["done", "Evaluación reactiva de .me", h(React.Fragment, null, me("falseReport = report > 0 && !overheat"), " → ", h("b", null, String(cv.falseReport)), " · k = " + cv.k + " nodo" + (cv.k === 1 ? "" : "s") + " recalculado" + (cv.k === 1 ? "" : "s"))],
        [cv.falseReport ? "done" : "now", cv.falseReport ? "No se requiere despacho" : "Confirmado por telemetría", cv.falseReport ? "El refrigerante está a " + cv.coolant + " °C, por debajo del límite de " + cv.limit + " °C: no se envía técnico." : "La lectura confirma el reporte."],
        [cv.falseReport ? "done" : "wait", "La unidad sigue su ruta", cv.falseReport ? "Sin paro en falso: la entrega sigue en tiempo." : ""],
        ["done", "Registrado con explain()", h(React.Fragment, null, me("me.explain(\"trucks." + cv.b.id + ".falseReport\")"), " conserva las entradas y la regla que decidió.")]];
    } else {
      var TELN = { coolant: "refrigerante", volts: "voltaje", rail: "riel" }, wo = cv.wo, st = wo ? wo.status : "new", t = wo && wo.tech, tel = cv.tel.length ? cv.tel.map(function (x) { var f = x.path.split(".").pop(); return (TELN[f] || f) + " " + (typeof x.value === "number" ? Math.round(x.value * 10) / 10 : x.value) + (f === "coolant" ? " °C" : f === "volts" ? " V" : f === "rail" ? " bar" : ""); }).join(" · ") : "J1939 DTC";
      var assigned = !!t, onRoad = st === "rescue", working = st === "repair" || st === "tow" || st === "workshop", closed = st === "closed";
      steps = [["done", "1 · Telemetría / DTC", h(React.Fragment, null, h("b", null, cv.code.spn + " " + cv.code.fmi), " " + cv.code.what + " · " + tel)],
        ["done", "2 · Evaluación reactiva de .me", h(React.Fragment, null, me('trucks.' + cv.b.id + '.code -> codes.' + cv.code.k), " → especialidad ", h("b", null, SKILL[cv.skill] || "–"), ", estándar " + cv.stdMin + " min" + (cv.towRule === 1 ? ", remolque a taller" : "") + " · k = " + cv.k + " recalculados")],
        [assigned ? "done" : (st === "blocked" || st === "waiting") ? "stop" : "now", "3 · Técnico calificado más cercano + refacciones", assigned ? h(React.Fragment, null, h("b", null, t.name), " · " + SKILL[t.skill] + " · " + t.zone.name + " · " + wo.km + " km de " + (cv.nAvail || 1) + " candidato" + ((cv.nAvail || 1) === 1 ? "" : "s") + " · refacción ", h("b", null, wo.part), " reservada")
          : st === "blocked" ? h(React.Fragment, null, h("span", { style: { color: BAD } }, "Faltante de refacción: " + cv.code.part + " "), me("partOk = code.stock > 0"), " es falso. ", h("button", { type: "button", className: "fd-btn", "data-fd": "chain-restock", style: { marginTop: 4, padding: "2px 8px" }, onClick: function () { actions.restock(cv.code.k); } }, "Reabastecer " + cv.code.part))
          : st === "waiting" ? "No hay un " + SKILL[cv.skill] + " libre ahora; la OT espera y sale en cuanto se libera uno." : "Explorando zonas de respuesta…"],
        [onRoad ? "now" : (working || closed) ? "done" : "wait", "4 · Unidad de rescate despachada", assigned ? h(React.Fragment, null, "Desde " + t.zone.name + " · ETA ", me("trucks." + cv.b.id + ".eta"), " = " + wo.eta + " min" + (onRoad ? " · en camino" : "")) : "–"],
        [working ? "now" : closed ? "done" : "wait", "5 · Reparación y vuelta a servicio", closed ? h(React.Fragment, null, "OT-" + wo.id + " cerrada; ", me("trucks." + cv.b.id + ".code -> codes.none"), ", la unidad retoma su entrega.") : working ? (st === "repair" ? "Reparación en sitio (estándar " + wo.std + " min)" : st === "tow" ? "Remolque al taller de " + t.zone.name : "En taller de " + t.zone.name + " (estándar " + wo.std + " min)") : "–"]];
    }
    return h("section", { className: "fd-card", "data-fd": "chain" }, head,
      h("ol", { className: "fd-chain" }, steps.map(function (s, i) { return h("li", { key: i, className: s[0], "data-fd": "chain-" + (i + 1) }, h("span", { className: "dot" }, s[0] === "done" ? "✓" : s[0] === "stop" ? "!" : String(i + 1)), h("div", null, h("b", null, String(s[1]).replace(/^\d · /, "")), h("div", { className: "d" }, s[2]))); })),
      h("div", { className: "fd-note" }, "Cada paso lee lo que derivó el núcleo. ", link(L_EXP, "explain()"), " · ", link(L_PTR, "pointers"), " · ", link(L_OK, "O(k)")));
  }

  // ── the tabbed panel: Inspector · Work orders · Staff · Kernel ──
  var V = function (x) { return x === undefined ? "–" : x === null ? "null" : typeof x === "number" && !Number.isInteger(x) ? String(Math.round(x * 100) / 100) : typeof x === "object" ? JSON.stringify(x) : String(x); };
  function ExplainBox(p) { var ts = useState(null), tab = ts[0], setTab = ts[1]; useEffect(function () { setTab(p.initial || null); }, [p.id, p.initial]);
    var path = tab && p.tabs.indexOf(tab) >= 0 ? tab : p.tabs[0], ex = path && K.me ? K.me.explain(path) : null, d = ex && ex.derivation, m = ex && ex.meta;
    return h("div", { "data-fd": "explain" }, h("div", { className: "fd-sub" }, "me.explain()"), h("div", { className: "fd-xt" }, p.tabs.map(function (t) { return h("button", { key: t, type: "button", className: "fd-xb" + (t === path ? " on" : ""), onClick: function () { setTab(t); } }, t.split(".").slice(-1)[0]); })),
      ex ? h("pre", { className: "fd-json me-code" }, h("code", null, synJ([path + " = " + V(ex.value), d && d.expression ? "regla:  " + d.expression : null].concat(d && d.inputs ? d.inputs.map(function (x) { return "  " + x.path + " = " + V(x.value); }) : [])
        .concat(m && m.recomputed ? ["última escritura: " + m.sourcePath, "k = " + m.recomputed.length + " recalculados"] : []).filter(Boolean).join("\n")))) : null);
  }
  function Inspector() {
    var k = useKernel(), cur = useSel(), ok = k.status === "ok";
    if (!ok) return h("div", { className: "fd-empty" }, "Cargando el núcleo…");
    if (!cur) return h("div", { className: "fd-empty", "data-fd": "inspect-empty" }, "Selecciona una pipa, una terminal o una estación en el mapa. En las unidades verás al operador, la carga, la ruta, la telemetría y la orden de trabajo; en las terminales, sus tres tanques.");
    if (cur.type === "truck") { var b = TRUCKS[cur.id - 1], p = TRP(b), wo = b.wo || b.lastWo, P = PROD[b.prod];
      return h("div", { "data-fd": "inspect-truck" },
        h("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 4 } }, PDOT(b.prod, 12), h("b", { style: { fontSize: 15 } }, "Unidad " + b.unit), h("span", { className: "fd-pill " + (b.fault ? "bad" : b.state === "transit" ? "pri" : "mut") }, STATE_LABEL[b.state] || b.state)),
        h("div", { className: "fd-row" }, h("span", null, "Operador"), h("span", null, "OP: " + b.op)),
        h("div", { className: "fd-row" }, h("span", null, "Carga"), h("span", { className: "fd-num" }, P.name + " · " + L(read(p + ".load") || 0) + " / " + L(TRUCK_CAP) + " (" + Math.round(read(p + ".loadPct") || 0) + " %)")),
        h("div", { className: "fd-row" }, h("span", null, "Ruta"), h("span", null, (b.origin ? b.origin.name : "–") + " → " + (b.dest ? b.dest.name : "–"))),
        h("div", { className: "fd-row" }, h("span", null, "Telemetría"), h("span", { className: "fd-num" }, "refrigerante " + read(p + ".coolant") + " °C · " + (function (v) { return v == null ? "–" : (Math.round(v * 10) / 10).toFixed(1); })(read(p + ".volts")) + " V")),
        h("div", { className: "fd-row" }, h("span", null, "Riel · velocidad"), h("span", { className: "fd-num" }, V(read(p + ".rail")) + " bar · " + (read(p + ".speed") || 0) + " km/h")),
        h("div", { className: "fd-row" }, h("span", null, "Código de falla"), h("span", { className: "fd-num", style: { color: b.fault ? BAD : undefined } }, b.fault ? b.fault.spn + " " + b.fault.fmi + " · " + b.fault.what : "Sin códigos activos · OK")),
        wo ? h("div", { className: "fd-row" }, h("span", null, "Orden de trabajo"), h("span", null, "OT-" + wo.id + " · ", h("span", { className: "fd-pill " + WO_CLS[wo.status] }, WO_LABEL[wo.status]))) : null,
        wo && wo.tech ? h("div", { className: "fd-row" }, h("span", null, "Asignado"), h("span", null, wo.tech.name + " · " + SKILL[wo.tech.skill] + " (" + wo.tech.zone.name + ")")) : null,
        wo ? h("div", { className: "fd-row" }, h("span", null, "Tiempo estándar · refacción"), h("span", null, wo.std + " min · " + wo.part)) : null,
        h("div", { className: "fd-row" }, h("span", null, ".me path"), h("span", { className: "fd-num" }, me(p))),
        h(ExplainBox, { id: "t" + b.id, initial: cur.tab, tabs: b.fault ? [p + ".skill", p + ".stdMin", p + ".partOk", p + ".eta", p + ".overheat", p + ".lowRail"] : [p + ".loadPct", p + ".overheat", p + ".falseReport", p + ".lowVolt", p + ".lowRail", p + ".speed"] })); }
    if (cur.type === "node") { var n = NK[cur.k];
      if (n.kind === "station") { var inb = TRUCKS.filter(function (b) { return b.dest === n && (b.state === "transit" || b.state === "loading"); });
        return h("div", { "data-fd": "inspect-station" }, h("b", { style: { fontSize: 15 } }, n.name + " · estación de servicio"),
          h("div", { className: "fd-row" }, h("span", null, "Entregado"), h("span", { className: "fd-num" }, r1(read("stations." + n.s + ".delivered") || 0) + " m³ · " + n.cnt + " entregas")),
          h("div", { className: "fd-row" }, h("span", null, "En llegada"), h("span", null, inb.length ? inb.map(function (b) { return b.unit + " (" + PROD[b.prod].name + ")"; }).join(", ") : "ninguna")),
          h("div", { className: "fd-row" }, h("span", null, ".me path"), h("span", { className: "fd-num" }, me("stations." + n.s))), h(ExplainBox, { id: n.k, tabs: ["network.delivered"] })); }
      if (n.kind === "base" && !n.t) { var tz = TECHS.filter(function (t) { return t.zone === n; });
        return h("div", { "data-fd": "inspect-base" }, h("b", { style: { fontSize: 15 } }, "Córdoba · base de taller"), h("div", { className: "fd-note" }, "Zona de respuesta principal y taller. Personal en sitio:"),
          tz.map(function (t) { return h("div", { key: t.id, className: "fd-row" }, h("span", null, SKILL[t.skill]), h("span", null, t.name + " · ", h("span", { className: "fd-pill " + (t.busy ? "warn" : "ok") }, t.busy ? "en servicio" : "disponible"))); })); }
      var tp = TP(n), inb2 = TRUCKS.filter(function (b) { return b.dest === n && b.state !== "idle"; }), outb = TRUCKS.filter(function (b) { return b.origin === n && (b.state === "loading" || b.state === "transit"); });
      return h("div", { "data-fd": "inspect-terminal" }, h("b", { style: { fontSize: 15 } }, n.name), h("span", { className: "fd-pill mut", style: { marginLeft: 8 } }, n.kind === "supply" ? "terminal de abasto" : "terminal de almacenamiento" + (n.zone ? " · zona de respuesta" : "")),
        h("div", { className: "fd-sub" }, "Tanques"),
        [1, 2, 3].map(function (q) { var lv = read(tp + ".tanks." + q + ".level"), pct = read(tp + ".tanks." + q + ".pct") || 0, low = read(tp + ".tanks." + q + ".low") === true;
          return h("div", { key: q, className: "fd-tank", "data-fd": "tank-" + PROD[q].k }, h("span", { style: { display: "inline-flex", alignItems: "center", gap: 5 } }, PDOT(q), PROD[q].name),
            h("span", { className: "bar", style: { borderColor: low ? "var(--mui-palette-error-main,#e5534b)" : undefined } }, h("i", { style: { width: Math.max(0, Math.min(100, pct)) + "%", background: PROD[q].c, boxShadow: q === 3 ? "inset 0 2px 0 " + PROD[3].c2 : "none" } })),
            h("span", { className: "fd-num", style: { textAlign: "right", color: low ? BAD : undefined } }, Math.round(lv) + " m³ · " + Math.round(pct) + "%")); }),
        h("div", { className: "fd-row" }, h("span", null, "Tanques bajos (< " + read("network.lowPct") + " %)"), h("span", { className: "fd-num" }, String(read(tp + ".lowN")))),
        h("div", { className: "fd-row" }, h("span", null, "En llegada"), h("span", null, inb2.length ? inb2.map(function (b) { return b.unit; }).join(", ") : "ninguna")),
        h("div", { className: "fd-row" }, h("span", null, "En salida"), h("span", null, outb.length ? outb.map(function (b) { return b.unit; }).join(", ") : "ninguna")),
        h("div", { className: "fd-row" }, h("span", null, ".me path"), h("span", { className: "fd-num" }, me(tp))),
        h(ExplainBox, { id: n.k, tabs: [tp + ".tanks.1.pct", tp + ".tanks.2.low", tp + ".lowN", tp + ".stock", "network.lowTanks"] })); }
    return null;
  }
  function WorkOrders() {
    var k = useKernel(), act = WOS.filter(function (w) { return ["rescue", "repair", "tow", "workshop", "new"].indexOf(w.status) >= 0; }), pend = WOS.filter(function (w) { return w.status === "blocked" || w.status === "waiting"; }), done = WOS.filter(function (w) { return w.status === "closed"; }).slice(0, 4);
    var row = function (w) { return h("tr", { key: w.id, className: "click", onClick: function () { select({ type: "truck", id: w.b.id }); } },
      h("td", null, h("b", null, "OT-" + w.id), h("br"), h("span", { style: { display: "inline-flex", gap: 4, alignItems: "center" } }, PDOT(w.b.prod, 8), w.b.unit)),
      h("td", null, h("span", { className: "fd-num" }, w.code.spn), h("br"), h("small", { style: { color: TX2 } }, SKILL[w.code.skill])),
      h("td", null, w.tech ? w.tech.name : h("span", { style: { color: TX2 } }, "sin asignar"), w.tech ? h("br") : null, w.tech ? h("small", { style: { color: TX2 } }, w.tech.zone.name) : null),
      h("td", null, h("span", { className: "fd-pill " + WO_CLS[w.status] }, WO_LABEL[w.status]), h("br"), h("small", { className: "fd-num", style: { color: TX2 } }, "est. " + w.std + " min"))); };
    var table = function (list, empty) { return list.length ? h("table", { className: "fd-tbl" }, h("thead", null, h("tr", null, h("th", null, "OT · unidad"), h("th", null, "DTC"), h("th", null, "Técnico"), h("th", null, "Estado"))), h("tbody", null, list.map(row))) : h("div", { className: "fd-empty" }, empty); };
    return h("div", { "data-fd": "workorders" },
      h("div", { className: "fd-sub", style: { marginTop: 0 } }, "Órdenes de trabajo activas"), table(act, "No hay órdenes de trabajo activas."),
      h("div", { className: "fd-sub" }, "Pendientes sin actividad"), table(pend, "Nada pendiente: cada OT tiene técnico y refacción."),
      h("div", { className: "fd-sub" }, "Match de almacén"),
      h("table", { className: "fd-tbl", "data-fd": "parts" }, h("thead", null, h("tr", null, h("th", null, "Refacción (código)"), h("th", null, "En existencia"), h("th", null, "Reservada"), h("th", null, "Match"))),
        h("tbody", null, CODES.map(function (c) { var stock = read("codes." + c.k + ".stock") || 0, resv = read("codes." + c.k + ".reserved") || 0, need = pend.filter(function (w) { return w.code === c && w.status === "blocked"; }).length;
          return h("tr", { key: c.k, "data-fd": "part-" + c.k }, h("td", null, c.part, h("br"), h("small", { className: "fd-num", style: { color: TX2 } }, c.spn)), h("td", { className: "fd-num" }, String(stock)), h("td", { className: "fd-num" }, String(resv)),
            h("td", null, need ? h(React.Fragment, null, h("span", { className: "fd-pill bad" }, "Faltante · " + need + " OT"), h("br"), h("button", { type: "button", className: "fd-btn", "data-fd": "restock-" + c.k, style: { marginTop: 4, padding: "2px 8px", fontSize: 11.5 }, onClick: function () { actions.restock(c.k); } }, "Reabastecer +" + c.stock))
              : resv ? h("span", { className: "fd-pill pri" }, "Reservada") : stock > 0 ? h("span", { className: "fd-pill ok" }, "En existencia") : h("span", { className: "fd-pill warn" }, "Sin existencias"))); }))),
      h("div", { className: "fd-note" }, "Una OT sale solo cuando ", me("trucks[i].partOk = code.stock > 0"), " es verdadero; el despacho reserva la refacción. Reabastecer escribe ", me("codes.sNNN.stock"), " y la OT bloqueada se libera con la misma regla."),
      done.length ? h(React.Fragment, null, h("div", { className: "fd-sub" }, "Cerradas recientemente"), table(done, "")) : null);
  }
  function Staff() {
    var k = useKernel(), act = VANS.filter(function (v) { return v.phase === "toTruck" || v.phase === "repair" || v.phase === "tow"; }), shop = TRUCKS.filter(function (b) { return b.state === "workshop" || b.state === "towed"; });
    return h("div", { "data-fd": "staff" },
      h("div", { className: "fd-sub", style: { marginTop: 0 } }, "Rescates activos"), act.length ? act.map(function (v) { return h("div", { key: v.id, className: "fd-row", style: { cursor: "pointer" }, onClick: function () { select({ type: "truck", id: v.truck.id }); } }, h("span", null, v.tech.name + " · " + SKILL[v.tech.skill]), h("span", null, "→ " + v.truck.unit + " · ", h("span", { className: "fd-pill " + WO_CLS[v.wo.status] }, WO_LABEL[v.wo.status]))); }) : h("div", { className: "fd-empty" }, "Ninguno por ahora."),
      h("div", { className: "fd-sub" }, "Unidades en taller"), shop.length ? shop.map(function (b) { return h("div", { key: b.id, className: "fd-row", style: { cursor: "pointer" }, onClick: function () { select({ type: "truck", id: b.id }); } }, h("span", null, b.unit + " · " + (b.van ? b.van.zone.name : "")), h("span", null, STATE_LABEL[b.state])); }) : h("div", { className: "fd-empty" }, "Ninguna por ahora."),
      h("div", { className: "fd-sub" }, "Personal mecánico y eléctrico por zona de respuesta"),
      h("table", { className: "fd-tbl" }, h("tbody", null, ZONES.map(function (z) { return h("tr", { key: z.k, className: "click", onClick: function () { select({ type: "node", k: z.k }); } }, h("td", null, h("b", null, z.name)),
        h("td", null, TECHS.filter(function (t) { return t.zone === z; }).map(function (t) { return h("div", { key: t.id, style: { display: "flex", justifyContent: "space-between", gap: 6 } }, h("span", null, t.name, h("small", { style: { color: TX2 } }, " · " + SKILL[t.skill])), h("span", { className: "fd-pill " + (t.busy ? "warn" : "ok") }, t.busy ? "en servicio" : "disponible")); }))); }))));
  }
  function Feed() {
    var k = useKernel();
    return h("div", { "data-fd": "feed" }, h("div", { className: "fd-note", style: { marginTop: 0, marginBottom: 6 } }, k.writes + " escrituras · " + k.recomputes + " recálculos hasta ahora. Cada evento lista ", me("me.explain(path).meta.recomputed"), ": solo los dependientes (k), nunca toda la red."),
      h("div", { className: "fd-feed" }, k.traces.length ? k.traces.map(function (tr) { return h("div", { key: tr.id, className: "fd-ev" }, h("div", { className: "t" }, tr.label), h("div", { className: "p" }, synJ(tr.path + (tr.ptr ? " " : " = ") + V(tr.value)), " · k = " + tr.recomputed.length),
        h("div", { className: "fd-chips" }, tr.recomputed.slice(0, 12).map(function (p, x) { return h("span", { key: x, className: "fd-chip" + (tr.changed.indexOf(p) >= 0 ? " ch" : "") }, p); }).concat(tr.recomputed.length > 12 ? [h("span", { key: "m", className: "fd-chip" }, "+" + (tr.recomputed.length - 12))] : []))); }) : h("div", { className: "fd-empty" }, "En espera de la primera carga…")));
  }
  function Panel() {
    var ts = useState(tabSel.v), tab = ts[0], setTab = ts[1], k = useKernel(); useEffect(function () { tabSel.subs.push(setTab); return function () { tabSel.subs = tabSel.subs.filter(function (g) { return g !== setTab; }); }; }, []);
    var nAct = WOS.filter(function (w) { return w.status !== "closed"; }).length;
    var T = [["inspect", "Inspector"], ["wo", "Órdenes de trabajo", nAct], ["staff", "Personal"], ["kernel", "Núcleo"]];
    return h("section", { className: "fd-card", "data-fd": "panel" }, h("div", { className: "fd-tabs", role: "tablist" }, T.map(function (t) { return h("button", { key: t[0], type: "button", role: "tab", "aria-selected": tab === t[0] ? "true" : "false", className: "fd-tab" + (tab === t[0] ? " on" : ""), "data-fd": "tab-" + t[0], onClick: function () { tabSel.set(t[0]); } }, t[1], t[2] ? h("span", { className: "n" }, t[2]) : null); })),
      tab === "inspect" ? h(Inspector) : tab === "wo" ? h(WorkOrders) : tab === "staff" ? h(Staff) : h(Feed));
  }
  function KernelCard() { var k = useKernel(), st = MK.state;
    return h("section", { className: "fd-card" }, h("details", { className: "fd-k", "data-fd": "kernel" },
      h("summary", null, "Núcleo · ", link(MK.KERNEL.npm, KL), " · ", st.state === "ok" ? h("span", { className: "ok" }, "sha256 verificado") : st.state === "error" ? h("span", { className: "bad" }, "falló: " + st.text) : "cargando…"),
      st.state === "ok" ? [h("div", { key: "h" }, "sha256 " + st.hash), h("div", { key: "u" }, "desde ", link(st.url, st.url.replace("https://", ""))), h("div", { key: "s" }, "código de la página: ", link(SRC_URL, SRC_NAME))] : null)); }
  var HOW = [
    { t: "Los tanques se vacían y se llenan", p: "Una carga o una entrega es una sola escritura al nivel de un tanque. Su porcentaje, su bandera de bajo, el conteo de tanques bajos de la terminal y el total de la red se recalculan; nada más lo hace.",
      c: 'terminals[1].tanks["[i]"]["="]("pct", "level / cap * 100")\nterminals[1].tanks["[i]"]["="]("low", "pct < network.lowPct")\nterminals["[i]"]["="]("lowN", "terminals[i].tanks[].low")' },
    { t: "Una falla es un puntero", p: "La telemetría dispara un código J1939. La unidad apunta a él, y la especialidad, el tiempo estándar, el remolque y la verificación de refacción se leen a través del puntero. El despacho elige al técnico libre más cercano con esa especialidad.",
      c: 'trucks[7].code["->"]("codes.s110")\ntrucks["[i]"]["="]("skill", "code.skill")\ntrucks["[i]"]["="]("partOk", "code.stock > 0")\ntrucks["[i]"]["="]("eta", "tech.dist / tech.speed * 60")' },
    { t: "Los reportes se contrastan con la telemetría", p: "Un reporte del operador no detiene una unidad por sí solo. El núcleo lo compara con la lectura en vivo, y explain() muestra las entradas detrás de la respuesta.",
      c: 'trucks["[i]"]["="]("overheat", "coolant > policy.maxCoolant")\ntrucks["[i]"]["="]("falseReport", "report > 0 && !overheat")\nme.explain("trucks.7.falseReport")' }];
  function How() { return h("div", { className: "fd-how", "data-fd": "how" }, HOW.map(function (x, i) { return h("section", { key: i }, h("h3", null, x.t), h("p", null, x.p), h("pre", { className: "me-code" }, h("code", null, synJ(x.c)))); })); }
  function Dashboard() { return h(React.Fragment, null, h("div", { className: "fd-dash" },
      h("div", { className: "fd-main" }, h(MapFig), h(Toolbar), h(Legend), h(Kpis)),
      h("div", { className: "fd-side" }, h(Chain), h(Panel), h(KernelCard))), h(How)); }
  var RELATED = [
    ["https://neurons-me.github.io/.me/Demos/SmartCities/Veracruz.Port/", "https://neurons-me.github.io/.me/docs/assets/VERACRUZ-PORT-ME.png", "Puerto de Veracruz", "3 buques, 1 tren y 500 camiones en un mapa OSM real."],
    ["https://neurons-me.github.io/.me/Demos/Robots/Swarm/", "https://neurons-me.github.io/.me/Demos/Robots/Swarm/assets/swarm-og.png", "Rescue Swarm", "Los drones buscan una zona de desastre bajo niebla; un dron perdido solo recalcula lo que depende de él."],
    ["https://neurons-me.github.io/.me/Demos/Robots/Warehouse/", "https://neurons-me.github.io/.me/Demos/Robots/Warehouse/assets/warehouse-og.png", "Warehouse Fleet", "Los robots surten pedidos; agota una batería o bloquea un pasillo."],
    ["https://neurons-me.github.io/smart-cities/", "https://neurons-me.github.io/.me/Demos/SmartCities/AI-Decides/assets/ai-decides-og.png", "Smart Cities", "Todos los demos de ciudad en .me."]];
  function Related() {
    return h("section", { className: "sc-rel", "data-fd": "related" }, h("h2", null, "Relacionados"),
      h("div", { className: "sc-cards" }, RELATED.map(function (c) { return h("a", { key: c[0], className: "sc-card2", href: c[0] },
        h("span", { className: "img" }, h("img", { src: c[1], alt: "", loading: "lazy" })), h("span", { className: "tx" }, h("b", null, c[2]), h("small", null, c[3]))); })));
  }
  function SibSlot(p) { var f = React.useState(0)[1]; React.useEffect(function () { if (window.MeSiblings) return; var on = function () { f(1); }; addEventListener("me-siblings", on); if (!document.getElementById("me-siblings")) { var s = document.createElement("script"); s.id = "me-siblings"; s.src = "/assets/me-siblings.js?v=4"; document.head.appendChild(s); } return function () { removeEventListener("me-siblings", on); }; }, []); return window.MeSiblings ? window.MeSiblings.node(p.path, p.i) : null; }
  var PATH = [{ text: "me://", href: "https://neurons-me.github.io/.me/", title: ".me" }, { text: "Demos", href: "https://neurons-me.github.io/.me/Demos/", title: "Demos de .me" },
    { text: "SmartCities", href: "https://neurons-me.github.io/smart-cities/", title: "Smart Cities" }, { text: "FuelDistribution", href: null, title: "Esta página" }];
  var PAGE = { kicker: "Smart Cities · Flota · " + KL, title: "Distribución de combustible y mantenimiento de flota",
    lede: h(React.Fragment, null, "Las pipas cargan Magna, Premium y Diésel en las terminales de abasto, reponen las terminales de almacenamiento y entregan en estaciones de servicio. Cuando la telemetría dispara un código de falla, el núcleo lee lo que necesita, envía al técnico más cercano con esa especialidad y la refacción en existencia, y da seguimiento a la orden de trabajo hasta que la unidad vuelve a carretera. Cada número en esta página es una ruta en ", me(".me"), "."),
    api: function () { return window.FuelKernel; }, global: "__fd", expose: function () { return { K: K, TRUCKS: TRUCKS, TECHS: TECHS, NODES: NODES, WOS: function () { return WOS; }, VANS: function () { return VANS; }, COORD: COORD, select: select, actions: actions, running: running, read: read }; } };
  MK.load().then(function (ME) { ME_CLASS = ME; seed(ME); K.status = "ok"; emit(); }, function (e) { K.status = "error"; K.error = String(e && e.message || e); emit(); });
  var LOGO = "https://res.cloudinary.com/dkwnxf6gm/image/upload/v1760629064/neurons.me_b50f6a.png";
  var IC = {
    github: "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z",
    settings: "M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z",
    code: "M9.4 16.6 4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0 4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z",
    grid: "M20 2H4c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM8 20H4v-4h4v4zm0-6H4v-4h4v4zm0-6H4V4h4v4zm6 12h-4v-4h4v4zm0-6h-4v-4h4v4zm0-6h-4V4h4v4zm6 12h-4v-4h4v4zm0-6h-4v-4h4v4zm0-6h-4V4h4v4z",
    palette: "M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z",
    moon: "M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9 9-4.03 9-9c0-.46-.04-.92-.1-1.36-.98 1.37-2.58 2.26-4.4 2.26-2.98 0-5.4-2.42-5.4-5.4 0-1.81.89-3.42 2.26-4.4-.44-.06-.9-.1-1.36-.1z",
    sun: "M12 7c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM2 13h2c.55 0 1-.45 1-1s-.45-1-1-1H2c-.55 0-1 .45-1 1s.45 1 1 1zm18 0h2c.55 0 1-.45 1-1s-.45-1-1-1h-2c-.55 0-1 .45-1 1s.45 1 1 1zM11 2v2c0 .55.45 1 1 1s1-.45 1-1V2c0-.55-.45-1-1-1s-1 .45-1 1zm0 18v2c0 .55.45 1 1 1s1-.45 1-1v-2c0-.55-.45-1-1-1s-1 .45-1 1zM5.99 4.58c-.39-.39-1.03-.39-1.41 0-.39.39-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0s.39-1.03 0-1.41L5.99 4.58zm12.37 12.37c-.39-.39-1.03-.39-1.41 0-.39.39-.39 1.03 0 1.41l1.06 1.06c.39.39 1.03.39 1.41 0 .39-.39.39-1.03 0-1.41l-1.06-1.06zm1.06-10.96c.39-.39.39-1.03 0-1.41-.39-.39-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06zM7.05 18.36c.39-.39.39-1.03 0-1.41-.39-.39-1.03-.39-1.41 0l-1.06 1.06c-.39.39-.39 1.03 0 1.41s1.03.39 1.41 0l1.06-1.06z",
    search: "M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z",
    down: "M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z",
  };
  var Ico = function (p) { return h("svg", { viewBox: p.kind === "github" ? "0 0 16 16" : "0 0 24 24", width: p.size || 18, height: p.size || 18, fill: "currentColor", "aria-hidden": "true", focusable: "false", style: { display: "block", flex: "none" } }, h("path", { d: IC[p.kind] }), p.off ? h("path", { d: "M3 3 21 21", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" }) : null); };
  var A = G.Atoms, Mo = G.Molecules, SEARCH_SRC = "https://neurons-me.github.io/index.json";
  var searchSkin = function (t) { var P = t.palette, I = function (v) { return v + " !important"; }, shadow = (t.shadows && t.shadows[8]) || "none";
    return { "& > div > div:first-of-type": { background: I(P.background.paper), borderColor: I(P.divider), color: I(P.text.primary), padding: I("6px 12px") }, "& > div > div:first-of-type:focus-within": { borderColor: I(P.primary.main) },
      "& input": { color: I(P.text.primary), caretColor: P.primary.main }, "& input::placeholder": { color: P.text.secondary, opacity: 1 }, "& [role=listbox]": { background: I(P.background.paper), borderColor: I(P.divider), boxShadow: I(shadow), color: P.text.primary },
      "& [role=listbox] > div": { color: I(P.text.secondary) }, "& [role=option]": { color: I(P.text.primary), borderColor: I(P.divider) }, "& [role=option]:hover, & [role=option][aria-selected=true]": { background: I(P.action.hover) },
      "& [role=option] > span:nth-of-type(2) > span:nth-of-type(2), & [role=option] > span:nth-of-type(3)": { color: I(P.text.secondary) } }; };
  function TopSearch() {
    var SB = G.Components && G.Components.SearchBar, os = useState(false), open = os[0], setOpen = os[1], box = useRef(null), btn = useRef(null);
    useEffect(function () { if (open) { var i = box.current && box.current.querySelector("input"); if (i) i.focus(); } }, [open]);
    useEffect(function () { if (open) return undefined; var k = function (e) { var t = e.target; if (e.key === "/" && !e.metaKey && !e.ctrlKey && !(t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable))) { e.preventDefault(); setOpen(true); } };
      window.addEventListener("keydown", k); return function () { window.removeEventListener("keydown", k); }; }, [open]);
    if (!SB) return null;
    var close = function (refocus) { setOpen(false); if (refocus) setTimeout(function () { if (btn.current) btn.current.focus(); }, 0); };
    if (!open) return h(A.IconButton, { ref: btn, id: "site-search-open", size: "small", "aria-label": "Search", title: "Search (/)", onClick: function () { setOpen(true); }, sx: { color: "text.secondary", p: { xs: .5, sm: .625 } } }, h(Ico, { kind: "search" }));
    return h(A.Box, { ref: box, id: "site-search", role: "search", onKeyDown: function (e) { if (e.key === "Escape") { e.preventDefault(); close(true); } },
      onBlur: function (e) { var nx = e.relatedTarget; if (nx && box.current && box.current.contains(nx)) return; var i = box.current && box.current.querySelector("input"); if (!i || !i.value.trim()) close(false); },
      sx: function (t) { var o = { zIndex: 1200, width: 300, minWidth: 0, flexShrink: 1, "& > div": { maxWidth: "none !important" } }; o[t.breakpoints.down("sm")] = { position: "absolute", left: 8, right: 8, top: "50%", transform: "translateY(-50%)", width: "auto" }; return Object.assign(o, searchSkin(t)); } },
      h(SB, { src: SEARCH_SRC, placeholder: "Search in All.This", themeMode: "auto", enableSlashShortcut: false }));
  }
  function ThemePicker() {
    var as = useState(null), anchor = as[0], setAnchor = as[1], themeId = G.useThemeContext().themeId, close = function () { setAnchor(null); };
    return h(React.Fragment, null,
      h(A.Button, { id: "theme-picker", size: "small", variant: "outlined", "aria-label": "Theme: " + themeId, "aria-haspopup": "true", "aria-expanded": anchor ? "true" : "false", onClick: function (e) { setAnchor(e.currentTarget); },
        sx: { minWidth: 0, py: { xs: .5, sm: .25 }, px: { xs: .5, sm: .75 }, gap: .5, fontFamily: MONO, fontSize: 11, textTransform: "none", color: "text.secondary", borderColor: { xs: "transparent", sm: "divider" }, whiteSpace: "nowrap", "& .lbl": { display: { xs: "none", sm: "inline" } } } },
        h(Ico, { kind: "palette", size: 15 }), h(A.Box, { component: "span", className: "lbl" }, themeId), h(A.Box, { component: "span", className: "lbl" }, h(Ico, { kind: "down", size: 14 }))),
      h(Mo.Menu, { id: "theme-menu", anchorEl: anchor, open: !!anchor, onClose: close, anchorOrigin: { vertical: "bottom", horizontal: "right" }, transformOrigin: { vertical: "top", horizontal: "right" }, "data-gui-inspector-control": "true", slotProps: { list: { "aria-label": "Themes", dense: true }, paper: { sx: { width: 220, p: .5, mt: .5 } } } },
        h(G.ThemesCatalog, { sidebarView: "expanded", onThemeSelect: close })));
  }
  function ModeToggle() { var t = G.useThemeContext(), dark = t.mode === "dark";
    return h(A.IconButton, { id: "theme-mode-toggle", size: "small", onClick: function () { t.toggleMode(); }, "aria-label": dark ? "Switch to light mode" : "Switch to dark mode", title: dark ? "Light mode" : "Dark mode", sx: { color: "text.secondary", p: { xs: .5, sm: .625 } } }, h(Ico, { kind: dark ? "moon" : "sun" })); }
  function SettingsMenu() {
    var sel = G.useOptionalSelection ? G.useOptionalSelection() : null, as = useState(null), anchor = as[0], setAnchor = as[1], close = function () { setAnchor(null); };
    useEffect(function () { if (sel && params.get("grid") === "1" && !sel.gridEnabled) sel.setGridEnabled(true); }, []);
    var insp = Boolean(G.getInspectorEnabled()), grid = Boolean(sel && sel.gridEnabled);
    var items = [{ key: "inspector", label: insp ? "Inspector · ON" : "Inspector · OFF", icon: h(Ico, { kind: "code", off: !insp }), onClick: function () { G.toggleInspector(); } },
      sel && { key: "grid", label: grid ? "Grid Layout · ON" : "Grid Layout · OFF", icon: h(Ico, { kind: "grid", off: !grid }), onClick: function () { sel.setGridEnabled(!grid); } }].filter(Boolean);
    return h(React.Fragment, null,
      h(A.IconButton, { id: "gui-settings", "aria-label": "GUI settings", title: "GUI settings", size: "small", onClick: function (e) { setAnchor(e.currentTarget); }, sx: { color: "text.secondary", p: { xs: .5, sm: .625 } } }, h(Ico, { kind: "settings" })),
      h(Mo.Menu, { id: "settings-menu", anchorEl: anchor, open: !!anchor, onClose: close, "data-gui-inspector-control": "true", anchorOrigin: { vertical: "bottom", horizontal: "right" }, transformOrigin: { vertical: "top", horizontal: "right" } },
        items.map(function (it) { return h(Mo.MenuItem, { key: it.key, "data-settings-item": it.key, onClick: function () { close(); it.onClick(); } }, h(Mo.ListItemIcon, null, it.icon), h(Mo.ListItemText, null, it.label)); })));
  }
  // the person's QR.me (GUI.CleakerMark, this.gui >= 4.4.6): theme, light/dark, inspector and grid live in its panel
  // (QR settings). The person picks its corner there; the neurons.me logo takes the other end of the bar. Without
  // CleakerMark the bar keeps its own controls.
  function useBarQr() {
    var sel = G.useOptionalSelection ? G.useOptionalSelection() : null;
    useEffect(function () { if (sel && params.get("grid") === "1" && !sel.gridEnabled) sel.setGridEnabled(true); }, []);
    var cs = useState(function () { return G.readQrMePosition ? G.readQrMePosition(undefined, "top-right") : "top-right"; }), corner = cs[0], setCorner = cs[1];
    if (!G.CleakerMark) return { el: null, left: false };
    var left = /left$/.test(corner);
    return { left: left, el: h(G.CleakerMark, { key: "qr", namespace: "cleaker.me", corner: corner, slot: left ? "top.start" : "top.end", brand: { label: "neurons.me" },
      onMoveTo: function (c) { if (G.writeQrMePosition) G.writeQrMePosition(c); setCorner(c); } }) };
  }
  function TopBar(p) {
    var qr = useBarQr(), logoEl = h(A.Link, { key: "logo", href: "https://neurons-me.github.io/", title: "neurons.me", underline: "none", sx: { display: "inline-flex", lineHeight: 0, flexShrink: 0 } }, h("img", { src: LOGO, alt: "neurons.me", width: 28, height: 28, style: { display: "block", objectFit: "contain" } }));
    // when the path doesn't fit, the middle segments collapse to "…" (a link to the parent), so the page's own name always shows in full
    var cst = useState("measure"), mode = cst[0], setMode = cst[1], col = mode === "col", pathRef = useRef(null), last = PATH.length - 1;
    useEffect(function () { var re = function () { setMode("measure"); }; window.addEventListener("resize", re); if (document.fonts && document.fonts.ready) document.fonts.ready.then(re);
      return function () { window.removeEventListener("resize", re); }; }, []);
    useEffect(function () { var b = pathRef.current; if (mode === "measure" && b) setMode(b.scrollWidth > b.clientWidth + 1 ? "col" : "full"); }, [mode]);   // measured expanded, after commit
    var mids = PATH.slice(1, last).map(function (x) { return x.text; }).join(" / ");
    var seg = function (s, i) { var hide = col && i > 0 && i < last;
      return [i > 0 && !PATH[i - 1].text.endsWith("://") && !hide && !(col && i === last) ? h(A.Box, { component: "span", key: "sep" + i, sx: { color: "text.disabled", mx: .15 } }, "/") : null,
      col && i === last && last > 1 ? h(A.Link, { key: "ell", href: PATH[last - 1].href, underline: "hover", title: mids, "aria-label": mids, sx: { color: "primary.main", fontFamily: MONO, fontSize: { xs: 12, sm: 13 } } }, "…") : null,
      col && i === last && last > 1 ? h(A.Box, { component: "span", key: "ellsep", sx: { color: "text.disabled", mx: .15 } }, "/") : null,
      hide ? null : s.href ? h(A.Link, { key: s.text, href: s.href, underline: "hover", title: s.title, sx: { color: "primary.main", fontFamily: MONO, fontSize: { xs: 12, sm: 13 } } }, s.text)
        : h(A.Box, { component: "span", key: s.text, "aria-current": "page", sx: { color: "text.primary", fontFamily: MONO, fontSize: { xs: 12, sm: 13 }, fontWeight: 600, flexShrink: 0 } }, s.text), hide ? null : h(SibSlot, { key: "sib" + i, path: PATH, i: i })]; };
    return h(A.Box, { component: "nav", "aria-label": "me path", "data-gui-node-id": p["data-gui-node-id"], sx: { position: "sticky", top: 0, zIndex: 100, display: "flex", alignItems: "center", gap: { xs: .5, sm: 1.25 }, px: { xs: .75, sm: 2.5 }, minHeight: 48, borderBottom: 1, borderColor: "divider", bgcolor: "background.paper" } },
      qr.left ? qr.el : logoEl,
      h(A.Box, { ref: pathRef, "data-aid": "mepath", sx: { display: "inline-flex", alignItems: "center", minWidth: 0, overflowX: "auto", whiteSpace: "nowrap", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } } }, [].concat.apply([], PATH.map(seg))),
      h(A.Box, { sx: { ml: "auto", display: "inline-flex", alignItems: "center", gap: { xs: .25, sm: 1.25 }, flexShrink: 0 } }, h(TopSearch),
        h(A.Link, { href: "https://neurons-me.github.io/.me/docs/", underline: "hover", sx: { fontFamily: MONO, fontSize: 12, color: "text.secondary", mx: { xs: .5, sm: 0 } } }, "Docs"),
        h(A.Link, { href: "https://github.com/neurons-me/.me", underline: "none", target: "_blank", rel: "noopener", title: "GitHub · neurons-me/.me", "aria-label": "GitHub", sx: { display: "inline-flex", lineHeight: 0, color: "text.secondary", "&:hover": { color: "text.primary" } } }, h(Ico, { kind: "github", size: 18 })),
        qr.el ? (qr.left ? logoEl : qr.el) : h(A.Box, { "data-gui-inspector-control": "true", sx: { display: "inline-flex", alignItems: "center", gap: .25 } }, h(ThemePicker), h(ModeToggle), h(SettingsMenu))));
  }
  var N = function (type, id, props, children) { return Object.assign({ type: type, props: Object.assign({}, props || {}, { "data-gui-node-id": id }) }, children ? { children: children } : {}); };
  var spec = N("Box", "page", { sx: { minHeight: "100vh", bgcolor: "background.default", color: "text.primary" } }, [
    N("SCTopBar", "topbar"),
    N("Box", "main", { component: "main", sx: { maxWidth: 1480, mx: "auto", px: { xs: 1.5, sm: 3 }, pt: { xs: 2.5, sm: 3.5 }, pb: 8 } }, [
      N("Typography", "kicker", { component: "p", sx: { fontSize: ".75rem", fontWeight: 600, letterSpacing: ".18em", textTransform: "uppercase", color: "text.secondary", mb: 1 } }, [PAGE.kicker]),
      N("Typography", "title", { component: "h1", sx: { fontSize: "clamp(1.9rem, 5vw, 2.6rem)", fontWeight: 800, letterSpacing: "-.02em", lineHeight: 1.1, mb: 1 } }, [PAGE.title]),
      N("Typography", "lede", { component: "p", sx: { color: "text.secondary", mb: 3, maxWidth: 860 } }, [PAGE.lede]),
      N("SCDashboard", "network"),
      N("SCRelated", "related"),
    ]),
  ]);
  var scope = window.__thisGuiThemeScope || {};
  var mode = "dark"; try { mode = params.get("mode") || localStorage.getItem(scope.themeModeKey) || "dark"; } catch (e) {}
  var PageTheme = function (p) { return h(G.Theme, { initialThemeId: "neurons.me", initialMode: mode }, p.children); };
  if (G.getInspectorEnabled()) G.setInspectorEnabled(false);
  var pageType = function (Comp) { return { type: "x", resolve: function (s) { var p = Object.assign({}, s.props || {}); delete p.key; return h(Comp, p); } }; };
  var reg = Object.assign({}, G.Registry || G.registry); [["SCTopBar", TopBar], ["SCDashboard", Dashboard], ["SCRelated", Related]].forEach(function (x) { reg[x[0]] = pageType(x[1]); reg[x[0]].type = x[0]; });
  G.mount(spec, ROOT, { me: PAGE.api(), gui: Object.assign({}, G, { render: undefined, RunMe: undefined, Theme: PageTheme, registry: reg }), devtools: { enabled: true, inspector: false, adminView: false, inspectorToggleVisible: false } });
  document.documentElement.classList.add("gui-on");
  window[PAGE.global] = PAGE.expose();
})();

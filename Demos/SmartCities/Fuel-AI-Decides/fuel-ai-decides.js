/*! Fuel-AI-Decides 0.1.0 · "La IA decide, .me calcula" — Optimización Nacional de Combustible · MIT · neurons.me
 * A versioned policy proposes a national fuel assignment (base, more mid-size trucks, long-corridor rebalance,
 * or min-work / min-cost). Every unit's position and status live in a real this.me 4.2.1 kernel in a Web Worker
 * (CDN, SRI-checked). One write (asignacion.rev) recomputes routes, points, cost and target compliance; explain()
 * on any node leads back to that write. Dataset: modelo sintético de referencia.
 */
(function () {
  var G = window.GUI, React = window.React, ROOT = document.getElementById("root");
  if (!G || !React || !window.ReactDOM || typeof G.mount !== "function" || !ROOT) return;
  var h = React.createElement, useState = React.useState, useEffect = React.useEffect, useRef = React.useRef;
  var MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  var HERE = new URL(".", (document.currentScript && document.currentScript.src) || location.href).href;
  var MODEL_URL = HERE + "fuel-ai-model.js?v=0.1.0";
  var ME_VERSION = "4.2.1", ME_URL = "https://cdn.jsdelivr.net/npm/this.me@" + ME_VERSION + "/dist/me.umd.js", ME_SRI = "sha384-ElnWCZOb324gqFJ2M/Fxy4CZ6Si131WIbR54iYomzEbTloUDLfBzZ05qi1nZ7+4G";
  var SRC_URL = "https://github.com/neurons-me/.me/blob/main/Demos/SmartCities/Fuel-AI-Decides/";
  var params = new URLSearchParams(location.search);
  var NF = {}, fmt = function (n, d) { if (n == null || isNaN(n)) return "–"; var k = d == null ? 0 : d;
    var f = NF[k] || (NF[k] = new Intl.NumberFormat("es-MX", { maximumFractionDigits: k, minimumFractionDigits: Math.min(k, k > 0 ? 1 : 0) })); return f.format(Number(n)); };
  var mxn = function (n) { return n == null || isNaN(n) ? "–" : new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n); };
  var ms = function (x) { return x == null ? "–" : x >= 100 ? fmt(x) + " ms" : (Math.round(x * 10) / 10) + " ms"; };
  var pct = function (x) { return x == null || isNaN(x) ? "–" : fmt(x * 100, 1) + " %"; };
  var L = function (n) { return n == null ? "–" : n >= 1e6 ? fmt(n / 1e6, 2) + " M L" : fmt(n) + " L"; };
  var val = function (v) { return typeof v === "boolean" ? (v ? "sí" : "no") : typeof v === "number" ? (Number.isInteger(v) ? fmt(v) : fmt(v, 2)) : v == null ? "–" : String(v); };
  var CORR_NAMES = ["Tula → Valle de México","Cadereyta → Norte","Salamanca → Bajío","Veracruz → Golfo/Centro","Minatitlán → Sureste","Salina Cruz → Pacífico","Madero → Golfo Norte","Tula → Centro","Salamanca → Occidente","Cadereyta → Frontera","Veracruz → Altiplano","Bajío → Pacífico Norte"];
  var CORR_K = ["TUL-VMX","CAD-NOR","SAL-BJI","VER-GOL","MIN-SUR","SCZ-PAC","MAD-GNO","TUL-CEN","SAL-OCC","CAD-FRO","VER-ALT","BJI-PAC"];

  function KERNEL_WORKER() {
    var E = null, ready = null, KV = "?";
    function load(q) {
      KV = (String(q.url).match(/this\.me@([\w.-]+)/) || [])[1] || "?";
      if (!ready) ready = fetch(q.url, { integrity: q.sri, mode: "cors", credentials: "omit" }).then(function (r) { if (!r.ok) throw new Error("this.me: HTTP " + r.status); return r.text(); })
        .then(function (txt) { var u = URL.createObjectURL(new Blob([txt], { type: "text/javascript" })); importScripts(u); URL.revokeObjectURL(u); importScripts(q.model); if (!self.Me || !self.Me.ME || !self.FuelAIDecidesModel) throw new Error("this.me o el modelo no cargaron"); });
      return ready;
    }
    onmessage = function (e) {
      var q = e.data, reply = function (o) { o.id = q.id; o.ok = true; postMessage(o); }, fail = function (err) { postMessage({ id: q.id, ok: false, error: String(err && err.message || err) }); };
      load(q).then(function () {
        if (q.op === "build") {
          E = self.FuelAIDecidesModel.Engine(self.Me.ME, function (p) { postMessage({ op: "progress", id: q.id, p: p }); });
          reply({ idx: E.idx, buildMs: E.buildMs, kernel: "this.me " + KV, summary: E.summary(), state: E.state(), wave: E.init.wave, units: (E.init.units || E.snapshotUnits()).slice(0, 80) });
        } else if (q.op === "apply") {
          var r = E.apply(q.patch || {});
          reply({ summary: r.summary, state: r.state, wave: r.wave, units: (r.units || []).slice(0, 80) });
        } else if (q.op === "explain") reply({ x: E.explain(q.path) });
        else if (q.op === "inspect") reply({ x: E.inspect(q.path) });
        else if (q.op === "units") reply({ units: E.snapshotUnits().slice(0, q.limit || 120) });
        else throw new Error("op desconocida");
      }).catch(fail);
    };
  }

  var live = (function () {
    var st = { phase: "boot", error: null, idx: null, buildMs: null, summary: null, state: null, wave: null, units: [], busy: false, progress: null }, subs = [], seq = 0, pending = {}, w = null;
    var emit = function () { subs.forEach(function (f) { f(st); }); };
    var set = function (o) { for (var k in o) st[k] = o[k]; emit(); };
    function worker() {
      if (w) return w;
      var src = "(" + KERNEL_WORKER.toString() + ")()";
      w = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
      w.onmessage = function (e) {
        var m = e.data;
        if (m && m.op === "progress") { set({ progress: m.p }); return; }
        var p = pending[m.id]; if (!p) return; delete pending[m.id];
        if (m.ok) p.res(m); else p.rej(new Error(m.error || "worker"));
      };
      w.onerror = function (e) { set({ phase: "error", error: String(e && e.message || e) }); };
      return w;
    }
    function call(op, args) {
      return new Promise(function (res, rej) {
        var id = ++seq; pending[id] = { res: res, rej: rej };
        var msg = Object.assign({ id: id, op: op, url: ME_URL, sri: ME_SRI, model: MODEL_URL }, args || {});
        worker().postMessage(msg);
      });
    }
    function build() {
      set({ phase: "building", error: null });
      return call("build").then(function (r) {
        set({ phase: "ready", idx: r.idx, buildMs: r.buildMs, summary: r.summary, state: r.state, wave: r.wave, units: r.units || [], busy: false, progress: null });
        return r;
      }, function (err) { set({ phase: "error", error: err.message, busy: false }); throw err; });
    }
    function apply(patch, label) {
      set({ phase: "writing", busy: true, busyLabel: label || "Asignando…" });
      return call("apply", { patch: patch }).then(function (r) {
        set({ phase: "ready", summary: r.summary, state: r.state, wave: r.wave, units: r.units || st.units, busy: false, busyLabel: null });
        return r;
      }, function (err) { set({ phase: "error", error: err.message, busy: false }); throw err; });
    }
    var building = null;
    return {
      get: function () { return st; }, sub: function (f) { subs.push(f); return function () { subs = subs.filter(function (g) { return g !== f; }); }; },
      ready: function () { return st.phase === "ready" || st.phase === "writing" ? Promise.resolve() : building || (building = build()); },
      apply: apply, explain: function (path) { return call("explain", { path: path }).then(function (r) { return r.x; }); },
      inspect: function (path) { return call("inspect", { path: path }).then(function (r) { return r.x; }); }
    };
  })();
  window.FuelAIDecidesKernel = {
    explain: function (path) { return live.explain(path); },
    execute: function (req) { return live.inspect(req && req.path); }
  };
  live.ready();

  function useLive() { var s = useState(0), bump = s[1]; useEffect(function () { return live.sub(function () { bump(function (n) { return n + 1; }); }); }, []); return live.get(); }

  var CSS = [
    ".fai{font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}",
    ".fai-note{font-size:12.5px;line-height:1.6;color:var(--mui-palette-text-secondary,#8b949e);max-width:860px}",
    ".fai-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:18px 0 8px}",
    "@media(min-width:720px){.fai-kpis{grid-template-columns:repeat(4,minmax(0,1fr))}}",
    ".fai-kpi{border:1px solid var(--mui-palette-divider,rgba(128,128,128,.3));border-radius:12px;padding:12px 14px;background:var(--mui-palette-background-paper,transparent);min-width:0}",
    ".fai-kpi .l{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--mui-palette-text-secondary,#8b949e);font-weight:600}",
    ".fai-kpi .v{font-family:"+MONO+";font-size:1.15rem;font-weight:700;letter-spacing:-.02em;margin-top:4px;line-height:1.2}",
    ".fai-kpi .s{font-size:11.5px;color:var(--mui-palette-text-secondary,#8b949e);margin-top:4px}",
    ".fai-kpi.ok .v{color:var(--mui-palette-success-main,#3fb950)}",
    ".fai-kpi.bad .v{color:var(--mui-palette-warning-main,#d29922)}",
    ".fai-status{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0 18px}",
    "@media(min-width:800px){.fai-status{grid-template-columns:repeat(5,minmax(0,1fr))}}",
    ".fai-pill{border:1px solid var(--mui-palette-divider,rgba(128,128,128,.3));border-radius:12px;padding:10px 12px;background:var(--mui-palette-background-paper,transparent);color:inherit;cursor:pointer;text-align:left}",
    ".fai-pill .n{font-family:"+MONO+";font-weight:700;font-size:1.05rem}",
    ".fai-pill .l{font-size:11px;color:var(--mui-palette-text-secondary,#8b949e);margin-top:2px}",
    ".fai-grid{display:grid;grid-template-columns:1fr;gap:16px;margin:8px 0 20px}",
    "@media(min-width:980px){.fai-grid{grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);align-items:start}}",
    ".fai-card{border:1px solid var(--mui-palette-divider,rgba(128,128,128,.3));border-radius:14px;padding:14px 16px;background:var(--mui-palette-background-paper,transparent)}",
    ".fai-card h2{margin:0 0 10px;font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase}",
    ".fai-ctrl{display:flex;flex-direction:column;gap:2px;margin:0 0 12px}",
    ".fai-ctrl label{display:flex;justify-content:space-between;gap:8px;font-size:12.5px}",
    ".fai-ctrl label b{font-family:"+MONO+";font-weight:600}",
    ".fai-ctrl input[type=range]{width:100%}",
    ".fai-ctrl select,.fai-ctrl input[type=number]{font:12.5px/1.4 "+MONO+";padding:6px 8px;border-radius:8px;border:1px solid var(--mui-palette-divider,rgba(128,128,128,.3));background:transparent;color:inherit;max-width:100%}",
    ".fai-btnrow{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 4px}",
    ".fai-btn{font:12.5px/1 "+MONO+";padding:8px 10px;border-radius:8px;border:1px solid var(--mui-palette-divider,rgba(128,128,128,.4));background:transparent;color:inherit;cursor:pointer}",
    ".fai-btn:hover{border-color:var(--mui-palette-primary-main,#58a6ff)}",
    ".fai-btn:disabled{opacity:.5;cursor:wait}",
    ".fai-props{display:grid;grid-template-columns:1fr;gap:8px;margin:18px 0}",
    "@media(min-width:800px){.fai-props{grid-template-columns:repeat(2,minmax(0,1fr))}}",
    "@media(min-width:1200px){.fai-props{grid-template-columns:repeat(4,minmax(0,1fr))}}",
    ".fai-prop{text-align:left;border:1px solid var(--mui-palette-divider,rgba(128,128,128,.3));border-radius:14px;padding:12px 14px;background:transparent;color:inherit;cursor:pointer;min-width:0}",
    ".fai-prop.on{border-color:var(--mui-palette-primary-main,#58a6ff);box-shadow:0 0 0 1px var(--mui-palette-primary-main,#58a6ff)}",
    ".fai-prop .t{font-weight:700;font-size:13.5px;margin:0 0 6px}",
    ".fai-prop .d{font-size:12px;line-height:1.5;color:var(--mui-palette-text-secondary,#8b949e)}",
    ".fai-prop .m{font-family:"+MONO+";font-size:11.5px;margin-top:8px}",
    ".fai-tree-wrap{position:relative;width:100%;aspect-ratio:1/1;max-height:min(72vh,760px);border-radius:16px;overflow:hidden;border:1px solid var(--mui-palette-divider,rgba(128,128,128,.3));touch-action:manipulation}",
    ".fai-tree-wrap canvas{position:absolute;inset:0;width:100%;height:100%;display:block}",
    ".fai-kline{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:baseline;margin:8px 0 0;font-family:"+MONO+";font-size:12.5px}",
    ".fai-cap{font-size:12px;color:var(--mui-palette-text-secondary,#8b949e);margin:8px 0 0;line-height:1.5}",
    ".fai-legend{display:flex;flex-wrap:wrap;gap:8px 14px;margin-top:6px;font-size:12px;color:var(--mui-palette-text-secondary,#8b949e)}",
    ".fai-legend i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;vertical-align:1px}",
    ".fai-ex{font-size:12.5px;line-height:1.55;word-break:break-word}",
    ".fai-ex .path{font-family:"+MONO+";font-weight:700}",
    ".fai-ex pre{font:12px/1.6 "+MONO+";white-space:pre-wrap;margin:8px 0;overflow-x:auto}",
    ".fai-table{width:100%;border-collapse:collapse;font-size:12.5px}",
    ".fai-table th{text-align:left;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--mui-palette-text-secondary,#8b949e);padding:6px 8px;border-bottom:1px solid var(--mui-palette-divider,rgba(128,128,128,.3))}",
    ".fai-table td{padding:6px 8px;border-bottom:1px solid var(--mui-palette-divider,rgba(128,128,128,.2));font-family:"+MONO+"}",
    ".fai-table tr:hover td{background:rgba(128,128,128,.06);cursor:pointer}",
    ".fai-units{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;max-height:280px;overflow:auto}",
    ".fai-unit{border:1px solid var(--mui-palette-divider,rgba(128,128,128,.3));border-radius:10px;padding:8px 10px;font-size:12px;cursor:pointer;text-align:left;background:transparent;color:inherit}",
    ".fai-unit b{font-family:"+MONO+"}",
    ".fai-unit .st{font-size:11px;color:var(--mui-palette-text-secondary,#8b949e)}",
    ".fai-how{font-size:13.5px;line-height:1.65;max-width:860px}",
    ".fai-how h3{font-size:14px;margin:16px 0 6px}",
    ".fai-related{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin-top:8px}",
    ".fai-rel{border:1px solid var(--mui-palette-divider,rgba(128,128,128,.3));border-radius:12px;padding:12px;text-decoration:none;color:inherit;display:block}",
    ".fai-rel strong{display:block;margin-bottom:4px}",
    ".fai-rel span{font-size:12.5px;color:var(--mui-palette-text-secondary,#8b949e)}"
  ];
  if (!document.getElementById("fai-css")) { var stEl = document.createElement("style"); stEl.id = "fai-css"; stEl.textContent = CSS.join(""); document.head.appendChild(stEl); }

  function sw(c) { return h("i", { style: { background: c } }); }

  function Tree(p) {
    var canvasRef = useRef(null), wrapRef = useRef(null), liveS = useLive(), wave = liveS.wave, sum = liveS.summary, idx = liveS.idx;
    var sel = p.sel, setSel = p.setSel;
    useEffect(function () {
      var canvas = canvasRef.current, wrap = wrapRef.current; if (!canvas || !wrap) return;
      var dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
      function pal() {
        var cs = getComputedStyle(document.body), dark = (cs.color || "").indexOf("255") >= 0 || (cs.backgroundColor || "").indexOf("13") >= 0 || true;
        try { var bg = cs.getPropertyValue("background-color") || cs.backgroundColor; var m = String(bg).match(/\d+/g); if (m) dark = +m[0] < 80; } catch (e) {}
        return {
          dark: dark, bg: cs.backgroundColor || (dark ? "#0d1117" : "#fff"),
          ink: "var(--mui-palette-text-primary)", ink2: dark ? "rgba(230,237,243,.62)" : "rgba(30,30,30,.55)",
          line: dark ? "rgba(140,150,160,.28)" : "rgba(60,70,80,.25)",
          coral: "#e36b6b", gold: "#e3b341", teal: dark ? "#3fb950" : "#1a7f37",
          muted: dark ? "rgba(140,150,160,.45)" : "rgba(100,110,120,.4)",
          paper: dark ? "#161b22" : "#f6f8fa",
          text: dark ? "#e6edf3" : "#1f2328"
        };
      }
      var P = pal();
      function resize() {
        var r = wrap.getBoundingClientRect(), s = Math.max(280, Math.floor(r.width));
        canvas.width = s * dpr; canvas.height = s * dpr; canvas.style.width = s + "px"; canvas.style.height = s + "px";
        draw();
      }
      var hitmap = [];
      function draw() {
        var ctx = canvas.getContext("2d"), W = canvas.width, cx = W / 2, R = W * 0.46;
        P = pal();
        ctx.clearRect(0, 0, W, W);
        ctx.fillStyle = P.bg; ctx.fillRect(0, 0, W, W);
        hitmap = [];
        var hits = (wave && wave.hits) || { corredores: [], puntos: [], rutas: [], red: false, flota: false };
        var hC = {}, hP = {}, hR = {};
        (hits.corredores || []).forEach(function (i) { hC[i] = 1; });
        (hits.puntos || []).forEach(function (i) { hP[i] = 1; });
        (hits.rutas || []).forEach(function (i) { hR[i] = 1; });
        var corr = (sum && sum.corr) || [];
        var tot = sum && sum.tot;
        /* rings */
        var r0 = R * 0.16, r1 = R * 0.42, r2 = R * 0.68, r3 = R * 0.92;
        ctx.strokeStyle = P.line; ctx.lineWidth = Math.max(1, dpr * 0.6);
        [r1, r2, r3].forEach(function (rr) { ctx.beginPath(); ctx.arc(cx, cx, rr, 0, Math.PI * 2); ctx.stroke(); });
        var nC = 12, nP = 104, nRt = 260;
        var i, j, a0, a, x, y, cob;
        /* routes (outer ticks) */
        ctx.lineWidth = Math.max(1, dpr * 0.55);
        for (i = 0; i < nC; i++) {
          a0 = -Math.PI / 2 + i * (Math.PI * 2 / nC);
          for (j = 0; j < nRt; j++) {
            var rid = i * nRt + j + 1, ang = a0 + (j + 0.5) / nRt * (Math.PI * 2 / nC) * 0.86 - (Math.PI * 2 / nC) * 0.43;
            var hit = hR[rid], inner = r3 - (hit ? 10 : 7) * dpr, outer = r3 + (hit ? 2 : 0) * dpr;
            ctx.beginPath(); ctx.moveTo(cx + Math.cos(ang) * inner, cx + Math.sin(ang) * inner);
            ctx.lineTo(cx + Math.cos(ang) * outer, cx + Math.sin(ang) * outer);
            ctx.strokeStyle = hit ? P.gold : P.muted; ctx.stroke();
            if (j % 8 === 0) hitmap.push({ t: "ruta", id: rid, path: "rutas." + rid + ".litros", x: cx + Math.cos(ang) * r3, y: cx + Math.sin(ang) * r3, r: 6 * dpr });
          }
        }
        /* points */
        for (i = 0; i < nC; i++) {
          a0 = -Math.PI / 2 + i * (Math.PI * 2 / nC);
          for (j = 0; j < nP; j++) {
            var pid = i * nP + j + 1, ring = (j % 2) ? r2 - 8 * dpr : r2 + 6 * dpr;
            ang = a0 + (j + 0.5) / nP * (Math.PI * 2 / nC) * 0.86 - (Math.PI * 2 / nC) * 0.43;
            x = cx + Math.cos(ang) * ring; y = cx + Math.sin(ang) * ring;
            ctx.beginPath(); ctx.arc(x, y, (hP[pid] ? 2.4 : 1.35) * dpr, 0, Math.PI * 2);
            ctx.fillStyle = hP[pid] ? P.coral : P.muted; ctx.fill();
            if (j % 4 === 0) hitmap.push({ t: "punto", id: pid, path: "puntos." + pid + ".litros", x: x, y: y, r: 7 * dpr });
          }
        }
        /* corridors */
        for (i = 0; i < nC; i++) {
          a = -Math.PI / 2 + (i + 0.5) * (Math.PI * 2 / nC);
          x = cx + Math.cos(a) * r1; y = cx + Math.sin(a) * r1;
          cob = corr[i] ? corr[i].cobertura : 0;
          var ok = corr[i] && corr[i].metaCumplida, hit = hC[i + 1];
          ctx.beginPath(); ctx.arc(x, y, (hit ? 11 : 8.5) * dpr, 0, Math.PI * 2);
          ctx.fillStyle = hit ? P.gold : (ok ? P.teal : P.coral); ctx.fill();
          if (hit) { ctx.lineWidth = dpr; ctx.strokeStyle = P.text; ctx.stroke(); }
          ctx.fillStyle = P.text; ctx.font = "600 " + Math.round(8.5 * dpr) + "px " + MONO;
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(CORR_K[i], cx + Math.cos(a) * (r1 + 20 * dpr), cy(cx, a, r1 + 20 * dpr));
          hitmap.push({ t: "corredor", id: i + 1, path: "corredores." + (i + 1) + ".cobertura", x: x, y: y, r: 16 * dpr, title: CORR_NAMES[i] });
        }
        function cy(cx0, ang, rr) { return cx0 + Math.sin(ang) * rr; }
        /* fleet status nodes (left of centre, inner) */
        var fl = [
          { k: "d", path: "red.nDisponibles", label: "Disp.", n: tot && tot.nDisponibles, col: P.teal },
          { k: "c", path: "red.nCargadas", label: "Carg.", n: tot && tot.nCargadas, col: P.gold },
          { k: "m", path: "red.nMantenimiento", label: "Taller", n: tot && tot.nMantenimiento, col: P.coral },
          { k: "a", path: "red.nAsignadas", label: "Asig.", n: tot && tot.nAsignadas, col: P.text }
        ];
        for (i = 0; i < fl.length; i++) {
          a = Math.PI * 0.72 + i * 0.28; var rf = r0 * 1.85;
          x = cx + Math.cos(a) * rf; y = cx + Math.sin(a) * rf;
          ctx.beginPath(); ctx.arc(x, y, 7 * dpr, 0, Math.PI * 2); ctx.fillStyle = fl[i].col; ctx.globalAlpha = hits.flota || hits.red ? 1 : 0.85; ctx.fill(); ctx.globalAlpha = 1;
          hitmap.push({ t: "flota", path: fl[i].path, x: x, y: y, r: 14 * dpr, title: fl[i].label });
        }
        /* centre */
        ctx.beginPath(); ctx.arc(cx, cx, r0, 0, Math.PI * 2);
        ctx.fillStyle = (tot && tot.metaCumplida) ? P.teal : P.coral;
        if (hits.red) { ctx.fillStyle = P.gold; }
        ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = "700 " + Math.round(11 * dpr) + "px " + MONO;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(tot ? pct(tot.cobertura) : "…", cx, cx - 6 * dpr);
        ctx.font = "600 " + Math.round(7.5 * dpr) + "px " + MONO;
        ctx.fillText("Red Nacional", cx, cx + 10 * dpr);
        hitmap.push({ t: "red", path: "red.cobertura", x: cx, y: cx, r: r0, title: "Red Nacional" });
        if (sel && sel.path) {
          var mark = hitmap.filter(function (q) { return q.path === sel.path; })[0];
          if (mark) { ctx.beginPath(); ctx.arc(mark.x, mark.y, (mark.r || 12) + 3 * dpr, 0, Math.PI * 2); ctx.strokeStyle = P.text; ctx.lineWidth = dpr; ctx.setLineDash([3 * dpr, 3 * dpr]); ctx.stroke(); ctx.setLineDash([]); }
        }
      }
      function pick(ev) {
        var r = canvas.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width * canvas.width, y = (ev.clientY - r.top) / r.height * canvas.height;
        var best = null, bd = 18 * (window.devicePixelRatio || 1);
        hitmap.forEach(function (q) { var d = Math.hypot(q.x - x, q.y - y); if (d < Math.max(q.r, bd) && d < bd + 8) { bd = d; best = q; } });
        if (best) setSel({ path: best.path, title: best.title || best.path });
      }
      resize();
      var ro = new ResizeObserver(resize); ro.observe(wrap);
      canvas.addEventListener("click", pick);
      return function () { ro.disconnect(); canvas.removeEventListener("click", pick); };
    }, [wave, sum, idx, sel && sel.path]);
    var phase = liveS.phase;
    return h("div", { className: "fai-tree-wrap", ref: wrapRef, "data-fai": "tree" },
      h("canvas", { ref: canvasRef, "data-fai": "tree-canvas" }),
      (phase === "building" || (phase === "boot")) ? h("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, color: "var(--mui-palette-text-secondary)" } }, phase === "building" ? "Construyendo el núcleo this.me 4.2.1…" : "Arrancando el worker…") : null);
  }

  function Explain(p) {
    var sel = p.sel, liveS = useLive(), xs = useState(null), x = xs[0], setX = xs[1], errS = useState(null), err = errS[0], setErr = errS[1];
    useEffect(function () {
      if (!sel || !sel.path || liveS.phase !== "ready") return;
      var cancelled = false; setX(null); setErr(null);
      live.explain(sel.path).then(function (r) { if (!cancelled) setX(r); }, function (e) { if (!cancelled) setErr(e.message); });
      return function () { cancelled = true; };
    }, [sel && sel.path, liveS.wave && liveS.wave.sourcePath, liveS.phase]);
    if (!sel) return h("div", { className: "fai-ex", "data-fai": "explain" }, "Haz clic en un nodo del árbol (red, corredor, punto, ruta o flota) para ver ", h("code", { className: "me-code" }, "me.explain(path)"), " en vivo: fórmula, dependencias, valor y k.");
    return h("div", { className: "fai-ex", "data-fai": "explain" },
      h("div", { className: "path" }, sel.title ? sel.title + " · " : "", sel.path),
      err ? h("div", null, err) : !x ? h("div", null, "Consultando el worker…") : h(React.Fragment, null,
        h("div", null, "Valor: ", h("b", null, val(x.value)), x.isFact ? " · hecho" : " · derivado"),
        x.expr || (x.derivation && x.derivation.expression) ? h("pre", { className: "me-code" }, x.expr || x.derivation.expression) : null,
        x.derivation && x.derivation.inputs && x.derivation.inputs.length ? h("div", null, "Dependencias (", x.derivation.inputsTotal || x.derivation.inputs.length, "): ", x.derivation.inputs.map(function (inp, i) { return h("div", { key: i }, h("code", { className: "me-code" }, inp.path), " = ", val(inp.value)); })) : null,
        x.meta ? h("div", { style: { marginTop: 8, color: "var(--mui-palette-text-secondary)" } },
          "k = ", x.meta.k != null ? fmt(x.meta.k) : "–",
          x.meta.recomputedCount != null ? " · recálculos " + fmt(x.meta.recomputedCount) : "",
          x.meta.sourcePath ? " · fuente " + x.meta.sourcePath : "",
          " · ", (x.meta.explainMs != null ? x.meta.explainMs + " ms" : ""),
          h("div", { style: { marginTop: 4 } }, x.meta.kernel)) : null));
  }

  function Dashboard() {
    var S = useLive(), sum = S.summary, st = S.state, wave = S.wave, idx = S.idx, busy = S.busy || S.phase === "writing" || S.phase === "building";
    var selS = useState(null), sel = selS[0], setSel = selS[1];
    var tot = sum && sum.tot, mode = (st && st.mode) || "base";
    function go(patch, label) { if (busy) return; live.apply(patch, label); }
    var kpis = [
      { l: "Cobertura de la meta", v: tot ? pct(tot.cobertura) : "–", s: tot ? (tot.metaCumplida ? "Meta cumplida" : "Meta no cumplida") : "—", k: "cob", ok: tot && tot.metaCumplida, bad: tot && !tot.metaCumplida },
      { l: "Costo operativo", v: tot ? mxn(tot.costo) : "–", s: "MXN · derivado en .me", k: "costo" },
      { l: "Trabajo (km)", v: tot ? fmt(tot.km) + " km" : "–", s: tot ? ("en vacío " + fmt(tot.kmVacio) + " km") : "—", k: "km" },
      { l: "Km en vacío ahorrados", v: tot ? fmt(tot.kmVacioAhorrados) + " km" : "–", s: "Unidades ya cargadas, sin reposicionar", k: "saved" },
      { l: "Ola O(k)", v: wave ? ("k = " + fmt(wave.k)) : "–", s: wave ? (ms(wave.writeMs) + " de escritura · " + ME_VERSION) : "—", k: "k" },
      { l: "Viajes / horas-op.", v: tot ? (fmt(tot.viajes) + " / " + fmt(tot.hrs, 1) + " h") : "–", s: tot ? L(tot.litros) + " asignados" : "—", k: "viajes" }
    ];
    var pills = [
      { l: "Disponibles", n: tot && tot.nDisponibles, path: "red.nDisponibles" },
      { l: "Cargadas", n: tot && tot.nCargadas, path: "red.nCargadas" },
      { l: "En ruta", n: tot && tot.nEnRuta, path: "red.nEnRuta" },
      { l: "En mantenimiento", n: tot && tot.nMantenimiento, path: "red.nMantenimiento" },
      { l: "Asignadas", n: tot && tot.nAsignadas, path: "red.nAsignadas" }
    ];
    var props = [
      { id: "base", mode: "base", title: "Base actual", d: "Asignación proporcional por demanda, sin optimizar posición. Sirve de referencia." },
      { id: "sencillos", mode: "sencillos", title: "Propuesta IA 1: Más sencillos (+180)", d: "Suma 180 sencillos (31,000 L) a la flota disponible y vuelve a asignar. Más versatilidad en TAD medianas." },
      { id: "rebalance", mode: "rebalance", title: "Propuesta IA 2: Rebalanceo de fulls", d: "Mueve fulls a corredores largos y pipas urbanas a tramos urbanos, contemplando quién está en taller o ya cargado." },
      { id: "optimo", mode: "optimo", title: "Propuesta IA 3: Óptimo mínimo trabajo / menor costo", d: "Empareja cada unidad por posición y estatus: las cargadas evitan km en vacío; las de taller no se asignan. Se detiene al cumplir la meta." }
    ];
    function clickProp(pr) {
      var patch = { mode: pr.mode };
      if (pr.mode === "sencillos") patch.addSencillos = 180;
      go(patch, pr.title);
    }
    return h("div", { className: "fai", "data-fai": S.phase === "ready" ? "ready" : S.phase },
      h("p", { className: "fai-note" }, "Modelo sintético de referencia sobre ", h("code", { className: "me-code" }, "this.me@" + ME_VERSION), ": ", idx ? (fmt(idx.puntos) + " puntos de carga, " + fmt(idx.rutas) + " rutas, " + fmt(idx.base) + " unidades base y " + fmt(idx.slots) + " ranuras de flota (" + fmt(idx.nodes) + " nodos reactivos, construcción " + ms(S.buildMs) + ").") : "construyendo el núcleo…", " Cada unidad tiene posición (corredor / TAD y km al punto de carga) y estatus operativo. No es un dataset operativo real."),
      h("div", { className: "fai-kpis" }, kpis.map(function (k) {
        return h("div", { key: k.k, className: "fai-kpi" + (k.ok ? " ok" : "") + (k.bad ? " bad" : ""), "data-fai": "kpi-" + k.k },
          h("div", { className: "l" }, k.l), h("div", { className: "v" }, k.v), h("div", { className: "s" }, k.s));
      })),
      h("div", { className: "fai-status" }, pills.map(function (p) {
        return h("button", { key: p.l, type: "button", className: "fai-pill", onClick: function () { setSel({ path: p.path, title: p.l }); } },
          h("div", { className: "n" }, p.n == null ? "–" : fmt(p.n)), h("div", { className: "l" }, p.l));
      })),
      h("div", { className: "fai-props" }, props.map(function (pr) {
        return h("button", { key: pr.id, type: "button", className: "fai-prop" + (mode === pr.mode ? " on" : ""), "data-fai": "proposal-" + pr.id, disabled: busy, onClick: function () { clickProp(pr); } },
          h("div", { className: "t" }, pr.title), h("div", { className: "d" }, pr.d),
          mode === pr.mode && tot ? h("div", { className: "m" }, pct(tot.cobertura), " · ", mxn(tot.costo), " · ", fmt(tot.km), " km") : null);
      })),
      h("div", { className: "fai-grid" },
        h("div", { className: "fai-card" },
          h("h2", null, "¿Qué pasa si…?"),
          slider("Fulls (62,000 L)", st && st.addFulls, 0, 200, function (v) { go({ addFulls: v }, "Agregar fulls"); }, "add-fulls", " +" + (st ? st.addFulls : 0)),
          slider("Sencillos (31,000 L)", st && st.addSencillos, 0, 300, function (v) { go({ addSencillos: v }, "Agregar sencillos"); }, "add-sencillos", " +" + (st ? st.addSencillos : 0)),
          slider("Pipas urbanas (20,000 L)", st && st.addUrbanas, 0, 300, function (v) { go({ addUrbanas: v }, "Agregar urbanas"); }, "add-urbanas", " +" + (st ? st.addUrbanas : 0)),
          slider("% en mantenimiento", st ? Math.round(st.pctMant * 100) : 8, 0, 30, function (v) { go({ pctMant: v / 100 }, "Mantenimiento"); }, "pct-mant", st ? (" " + Math.round(st.pctMant * 100) + " %") : ""),
          h("div", { className: "fai-ctrl" }, h("label", null, "Corredor de foco", h("b", null, !st || !st.focus ? "Todos" : CORR_K[st.focus - 1])),
            h("select", { "data-fai": "focus", value: st ? st.focus : 0, disabled: busy, onChange: function (e) { go({ focus: +e.target.value }, "Foco"); } },
              h("option", { value: 0 }, "Todos los corredores"),
              CORR_NAMES.map(function (n, i) { return h("option", { key: i, value: i + 1 }, n); }))),
          h("div", { className: "fai-ctrl" }, h("label", null, "Paro de refinería / TAD", h("b", null, !st || !st.outage ? "Ninguno" : CORR_K[st.outage - 1])),
            h("select", { "data-fai": "outage", value: st ? st.outage : 0, disabled: busy, onChange: function (e) { go({ outage: +e.target.value }, "Paro"); } },
              h("option", { value: 0 }, "Sin paro"),
              CORR_NAMES.map(function (n, i) { return h("option", { key: i, value: i + 1 }, n); }))),
          h("div", { className: "fai-ctrl" }, h("label", null, "Meta diaria (millones de litros)", h("b", null, st ? fmt(st.target / 1e6, 1) : "22.0")),
            h("input", { type: "range", min: 16, max: 30, step: 0.5, value: st ? st.target / 1e6 : 22, disabled: busy, "data-fai": "target",
              onChange: function (e) { go({ target: Math.round(+e.target.value * 1e6) }, "Meta"); } })),
          h("div", { className: "fai-btnrow" },
            h("button", { type: "button", className: "fai-btn", "data-fai": "add-fulls-50", disabled: busy, onClick: function () { go({ addFulls: (st ? st.addFulls : 0) + 50 }, "+50 Fulls"); } }, "+50 Fulls"),
            h("button", { type: "button", className: "fai-btn", "data-fai": "shop-one", disabled: busy, onClick: function () { go({ shopOne: 1 }, "Una unidad a taller"); } }, "Una unidad entra a taller"),
            h("button", { type: "button", className: "fai-btn", "data-fai": "release-one", disabled: busy, onClick: function () { go({ releaseOne: 1 }, "Una unidad disponible"); } }, "Una unidad queda disponible"))),
        h("div", null,
          h(Tree, { sel: sel, setSel: setSel }),
          h("div", { className: "fai-kline" },
            h("span", { "data-fai": "k" }, wave ? ("k = " + fmt(wave.k)) : "k = –"),
            h("span", { "data-fai": "ms" }, wave ? ms(wave.writeMs) : "–"),
            wave && wave.valid ? h("span", null, "fuente ", wave.sourcePath) : null,
            busy ? h("span", null, S.busyLabel || "Calculando…") : null),
          h("p", { className: "fai-cap" }, "Centro: red nacional · anillo interno: 12 corredores / refinerías · medio: 1,248 puntos de carga · exterior: 3,120 rutas · nodos de flota: disponible, cargada, taller, asignada. La ola resalta los nodos que .me recálculó de verdad (O(k))."),
          h("div", { className: "fai-legend" },
            h("span", null, sw("#3fb950"), "meta cumplida"), h("span", null, sw("#e36b6b"), "bajo la meta / taller"),
            h("span", null, sw("#e3b341"), "recalculado en la última ola"), h("span", null, sw("rgba(140,150,160,.45)"), "sin toque")))),
      h("div", { className: "fai-grid" },
        h("div", { className: "fai-card" }, h("h2", null, "Inspector · me.explain(path)"), h(Explain, { sel: sel })),
        h("div", { className: "fai-card" }, h("h2", null, "Unidades (muestra en vivo)"),
          h("p", { className: "fai-cap", style: { marginTop: 0 } }, "Estatus y posición reales en el núcleo. Clic para explicar la unidad."),
          h("div", { className: "fai-units" }, (S.units || []).slice(0, 40).map(function (u) {
            return h("button", { key: u.id, type: "button", className: "fai-unit", onClick: function () { setSel({ path: "unidades." + u.id + ".assignable", title: u.name + " · " + u.op }); } },
              h("b", null, u.name), " · ", u.tipoName,
              h("div", { className: "st" }, u.statusName, u.productoName && u.productoName !== "—" ? " · " + u.productoName : "", " · ", u.hubName,
                u.status === 0 ? " · " + fmt(u.kmAlCarga) + " km al rack" : "",
                u.status === 1 ? " · ya cargada, 0 km en vacío" : "",
                u.op ? h("div", null, "OP " + u.op) : null));
          })))),
      sum ? h("div", { className: "fai-card", style: { marginTop: 8, overflowX: "auto" } },
        h("h2", null, "Corredores"),
        h("table", { className: "fai-table" },
          h("thead", null, h("tr", null, ["Corredor","Litros","Cobertura","Costo","Km","Km vacío","Flota"].map(function (t) { return h("th", { key: t }, t); }))),
          h("tbody", null, sum.corr.map(function (c) {
            return h("tr", { key: c.id, onClick: function () { setSel({ path: "corredores." + c.id + ".cobertura", title: c.name }); } },
              h("td", null, c.k), h("td", null, L(c.litros)), h("td", null, pct(c.cobertura), c.metaCumplida ? " · sí" : " · no"),
              h("td", null, mxn(c.costo)), h("td", null, fmt(c.km)), h("td", null, fmt(c.kmVacio)),
              h("td", null, c.fulls + "F · " + c.sencillos + "S · " + c.urbanas + "U"));
          })))) : null,
      S.error ? h("p", { style: { color: "#c97e7e" } }, "Error: ", S.error) : null);
  }
  function slider(label, value, min, max, onCommit, key, shown) {
    return h("div", { className: "fai-ctrl" },
      h("label", { htmlFor: "fai-" + key }, label, h("b", null, shown || value)),
      h("input", { id: "fai-" + key, "data-fai": key, type: "range", min: min, max: max, value: value == null ? min : value, disabled: live.get().busy || live.get().phase !== "ready",
        onChange: function (e) { /* live label only; commit on pointer up to avoid a wave per tick */ e.target.setAttribute("data-val", e.target.value); },
        onMouseUp: function (e) { onCommit(+e.target.value); }, onTouchEnd: function (e) { onCommit(+e.target.value); }, onKeyUp: function (e) { if (e.key === "Enter" || e.key === "ArrowLeft" || e.key === "ArrowRight") onCommit(+e.target.value); } }));
  }

  function How() {
    return h("div", { className: "fai-how", "data-fai": "how" },
      h("h3", null, "Cómo está armado"),
      h("p", null, "La IA (una política determinista, sin atar el demo a una marca de modelo) propone una asignación. El núcleo ", h("code", { className: "me-code" }, "this.me@4.2.1"), " corre en un Web Worker con SRI, guarda la flota como hechos —estatus, hub, km al rack, producto a bordo— y deriva ", h("code", { className: "me-code" }, "assignable"), ", cobertura, costo y ", h("code", { className: "me-code" }, "metaCumplida"), ". Una escritura (", h("code", { className: "me-code" }, "asignacion.rev"), ") dispara la ola; k y los milisegundos salen de ", h("code", { className: "me-code" }, "explain().meta"), " y de ", h("code", { className: "me-code" }, "performance.now()"), ", nunca de números inventados."),
      h("h3", null, "Estatus que la asignación sí contempla"),
      h("p", null, h("b", null, "Disponible"), ": vacía y lista; cuenta km en vacío hasta el punto de carga más el viaje cargado. ", h("b", null, "Cargado"), ": ya trae Magna, Premium o Diésel; se despacha directo, sin espera en llenadera ni reposicionamiento. ", h("b", null, "En mantenimiento"), ": ", h("code", { className: "me-code" }, "assignable = 0"), ", queda fuera. ", h("b", null, "En ruta"), ": compromiso ya en tránsito, no se reasigna."));
  }
  function Related() {
    var items = [
      ["https://neurons-me.github.io/.me/Demos/SmartCities/FuelDistribution/", "https://neurons-me.github.io/.me/Demos/SmartCities/FuelDistribution/assets/fuel-distribution-og.png", "Distribución de combustible", "El mapa nacional: pipas, telemetría y mantenimiento de flota."],
      ["https://neurons-me.github.io/.me/Demos/SmartCities/AI-Decides/", "https://neurons-me.github.io/.me/Demos/SmartCities/AI-Decides/assets/ai-decides-og.png", "AI decides, .me computes", "El árbol reactivo original: una decisión, la ola O(k) en GTFS Madrid."],
      ["https://neurons-me.github.io/smart-cities/", "https://neurons-me.github.io/.me/Demos/SmartCities/AI-Decides/assets/ai-decides-og.png", "Smart Cities", "Todos los demos de ciudad en .me."]
    ];
    return h("div", null, h("h2", { style: { fontSize: 16, margin: "28px 0 8px" } }, "También en Smart Cities"),
      h("div", { className: "fai-related" }, items.map(function (it) {
        return h("a", { key: it[0], className: "fai-rel", href: it[0] }, h("strong", null, it[2]), h("span", null, it[3]));
      })));
  }

  var PAGE = { kicker: "Smart Cities · Flota · this.me " + ME_VERSION, title: "La IA decide, .me calcula", lede: "Optimización nacional de combustible: miles de puntos de carga, miles de rutas y una flota cuya posición y estatus —disponible, cargado, en ruta o en mantenimiento— viven en .me. Una propuesta elige la asignación; el núcleo deriva si la meta se cumple, a qué costo y con cuánto trabajo." };

  var PATH = [{ text: "me://", href: "https://neurons-me.github.io/.me/", title: ".me" }, { text: "Demos", href: "https://neurons-me.github.io/.me/Demos/", title: "Demos de .me" },
    { text: "SmartCities", href: "https://neurons-me.github.io/smart-cities/", title: "Smart Cities" }, { text: "Fuel-AI-Decides", href: null, title: "Esta página" }];
  function SibSlot(p) { var f = React.useState(0)[1]; React.useEffect(function () { if (window.MeSiblings) return; var on = function () { f(1); }; addEventListener("me-siblings", on); if (!document.getElementById("me-siblings")) { var s = document.createElement("script"); s.id = "me-siblings"; s.src = "/assets/me-siblings.js?v=4"; document.head.appendChild(s); } return function () { removeEventListener("me-siblings", on); }; }, []); return window.MeSiblings ? window.MeSiblings.node(p.path, p.i) : null; }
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
      N("Typography", "lede", { component: "p", sx: { color: "text.secondary", mb: 3, maxWidth: 900 } }, [PAGE.lede]),
      N("SCDashboard", "network"),
      N("SCHow", "how"),
      N("SCRelated", "related"),
    ]),
  ]);
  var scope = window.__thisGuiThemeScope || {};
  var mode = "dark"; try { mode = params.get("mode") || localStorage.getItem(scope.themeModeKey) || "dark"; } catch (e) {}
  var PageTheme = function (p) { return h(G.Theme, { initialThemeId: "neurons.me", initialMode: mode }, p.children); };
  if (G.getInspectorEnabled()) G.setInspectorEnabled(false);
  var pageType = function (Comp) { return { type: "x", resolve: function (s) { var p = Object.assign({}, s.props || {}); delete p.key; return h(Comp, p); } }; };
  var reg = Object.assign({}, G.Registry || G.registry); [["SCTopBar", TopBar], ["SCDashboard", Dashboard], ["SCHow", How], ["SCRelated", Related]].forEach(function (x) { reg[x[0]] = pageType(x[1]); reg[x[0]].type = x[0]; });
  G.mount(spec, ROOT, { me: window.FuelAIDecidesKernel, gui: Object.assign({}, G, { render: undefined, RunMe: undefined, Theme: PageTheme, registry: reg }), devtools: { enabled: true, inspector: false, adminView: false, inspectorToggleVisible: false } });
  document.documentElement.classList.add("gui-on");
  window.__fai = { live: live };
})();

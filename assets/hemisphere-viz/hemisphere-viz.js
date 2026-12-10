/*! hemisphere-viz 1.1.0 · .me Hemisphere Scale, driven by a real this.me kernel · MIT · neurons.me
 * The live figure of docs/Hemisphere-Scale.md, placed under the sentence it shows ("One district loses power…").
 * - A real this.me 5.0.0 kernel runs in a Web Worker (jsDelivr, SRI-checked, same file as fanout-viz) and builds the
 *   doc's model: geo[1…N].powerUp(true); a hot district H = round(N × 0.777777) with trafficLoad 95 and hospital true;
 *   its zone Z = ceil(H / 10000); the six derivations of Step 3. N = 100,000 (~0.6 s); 1,000,000, the doc's size
 *   (H = 777777, Z = 78), on request on larger screens (10–30 s, ~400 MB in the worker).
 * - The button writes geo[H].powerUp once; the worker times that write and reads explain("services.generatorMode").meta
 *   (k, recomputed in the kernel's order). The chain geo → grid → traffic → services lights in that order, slowed
 *   down to be followed; the line under it gives the measured time (median over the writes made here).
 * - The dome: every district is a dot of a half disc, in index order; the band is zone Z; the marker is district H.
 * Mounted by landing-gui from <div data-live="HemisphereViz"> (front matter `scripts`).
 */
(function (root) {
  var React = root.React; if (!React) return;
  var h = React.createElement, useEffect = React.useEffect, useRef = React.useRef, useState = React.useState, useCallback = React.useCallback;
  var ME_VERSION = "5.0.0", ME_URL = "https://cdn.jsdelivr.net/npm/this.me@" + ME_VERSION + "/dist/me.umd.js", ME_SRI = "sha384-X6E+D0+vc7DUACV7ozQibrFyXzXPJqMQGZisy4CzE0pjWQr/yAwmffG4qbgsZRrk";
  var STEP_MS = 220, ZONE = 10000, MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
  var V = function (n, f) { return "var(--mui-palette-" + n + ", " + f + ")"; };
  var PRI = V("primary-main", "#2aa"), ERR = V("error-main", "#e5534b"), TX2 = V("text-secondary", "#8b949e"), DIV = V("divider", "rgba(128,128,128,.35)");
  var CSS = ".hv{margin:0 0 28px;padding:16px;border:1px solid " + DIV + ";border-radius:12px;background:" + V("background-paper", "transparent") + ";container-type:inline-size}" +
    ".hv-dome{position:relative;width:100%;max-width:440px;margin:0 auto;aspect-ratio:2/1}.hv-dome canvas{position:absolute;inset:0;width:100%;height:100%}" +
    ".hv-pin{position:absolute;transform:translate(-50%,-100%);margin-top:-12px;padding:1px 7px;border-radius:999px;font:600 11.5px/1.5 " + MONO + ";white-space:nowrap;pointer-events:none;background:" + V("background-paper", "#111") + ";border:1px solid currentColor}" +
    ".hv-chain{display:grid;grid-template-columns:1.3fr auto 1.1fr auto 1.25fr auto 1.2fr;column-gap:8px;row-gap:8px;align-items:start;margin-top:16px}" +
    ".hv-h{font:600 15px/1.3 " + MONO + ";color:" + TX2 + ";transition:color .2s}.hv-h.on{color:" + ERR + "}" +
    ".hv-arrow{font:600 15px/1.3 " + MONO + ";color:" + TX2 + ";text-align:center;transition:color .2s}.hv-arrow.on{color:" + ERR + "}" +
    ".hv-dom{display:flex;flex-direction:column;gap:4px;min-width:0}.hv-dom>b{display:none}" +
    ".hv-node{font:12px/1.3 " + MONO + ";padding:4px 8px;border-radius:999px;border:1px solid " + DIV + ";color:" + TX2 + ";white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background-color .2s,color .2s,border-color .2s}" +
    ".hv-node.lit{background:" + ERR + ";border-color:" + ERR + ";color:" + V("error-contrastText", "#fff") + "}" +
    ".hv-line{display:none}" +
    "@container (max-width: 620px){.hv-line{display:block;margin-top:14px;text-align:center}.hv-line .hv-h,.hv-line .hv-arrow{font-size:14px}.hv-chain{grid-template-columns:1fr 1fr;gap:12px;margin-top:10px}.hv-chain>.hv-h,.hv-chain>.hv-arrow,.hv-chain>.hv-sp{display:none}.hv-dom>b{display:block;font:600 12px/1.3 " + MONO + ";color:" + TX2 + "}}" +
    ".hv-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 14px;margin-top:16px}" +
    ".hv-btn{min-height:36px;padding:6px 16px;border-radius:8px;border:1px solid " + PRI + ";background:" + PRI + ";color:" + V("primary-contrastText", "#fff") + ";font:inherit;font-size:14px;font-weight:600;cursor:pointer}" +
    ".hv-btn:hover:not(:disabled){filter:brightness(1.08)}.hv-btn:focus-visible{outline:2px solid " + PRI + ";outline-offset:2px}.hv-btn:disabled{opacity:.5;cursor:default}" +
    ".hv-btn.off{background:transparent;color:" + V("text-primary", "inherit") + ";border-color:" + DIV + "}" +
    ".hv-out{font-size:13.5px;line-height:1.5;color:" + TX2 + ";text-align:center}.hv-out b{color:" + V("text-primary", "inherit") + ";font-weight:600;font-variant-numeric:tabular-nums}" +
    ".hv-size{margin-top:10px;text-align:center;font-size:12px;color:" + TX2 + "}.hv-size button{padding:0;border:0;background:none;color:" + PRI + ";font:inherit;cursor:pointer;text-decoration:underline;text-underline-offset:2px}.hv-size button:disabled{opacity:.5;cursor:default}" +
    ".hv-busy{display:inline-block;width:10px;height:10px;margin-right:6px;border-radius:50%;border:2px solid currentColor;border-right-color:transparent;vertical-align:-1px;animation:hvspin .8s linear infinite}@keyframes hvspin{to{transform:rotate(360deg)}}" +
    "@media (prefers-reduced-motion: reduce){.hv-node{transition:none}.hv-busy{animation:none;border-right-color:currentColor;opacity:.6}}";
  function injectCss() { if (document.getElementById("hv-css")) return; var s = document.createElement("style"); s.id = "hv-css"; s.textContent = CSS; document.head.appendChild(s); }
  var fmt = function (n) { return Number(n).toLocaleString("en-US"); };
  var ms = function (x) { return x == null ? "–" : x < 10 ? x.toFixed(1) + " ms" : x < 1000 ? Math.round(x) + " ms" : (x / 1000).toFixed(1) + " s"; };
  var median = function (a) { var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  function smallDevice() {
    if (!root.matchMedia) return false;
    if (root.matchMedia("(max-width: 600px)").matches) return true;
    var mem = root.navigator && root.navigator.deviceMemory;
    return !!(root.matchMedia("(pointer: coarse)").matches && typeof mem === "number" && mem <= 4);
  }

  // ── the kernel: a real this.me in a Web Worker ──
  function KERNEL_WORKER() {
    var me = null, N = 0, H = 0, Z = 0, P = null, ready = null;
    function load(url, sri) {
      if (!ready) ready = fetch(url, { integrity: sri, mode: "cors", credentials: "omit" }).then(function (r) { if (!r.ok) throw new Error("this.me: HTTP " + r.status); return r.text(); })
        .then(function (txt) { var u = URL.createObjectURL(new Blob([txt], { type: "text/javascript" })); importScripts(u); URL.revokeObjectURL(u); if (!self.Me || !self.Me.ME) throw new Error("this.me did not load"); });
      return ready;
    }
    function paths() {
      var g = "geo[" + H + "]";
      return { sensor: g + ".powerUp", blackout: g + ".blackout", gridlock: g + ".gridlock", hospitalAlert: g + ".hospitalAlert",
        zoneDown: "grid[" + Z + "].zoneDown", emergencyReroute: "traffic.emergencyReroute", generatorMode: "services.generatorMode" };
    }
    function state() { var s = {}; for (var k in P) s[k] = me(P[k]); return s; }
    function build(n, id) {
      var t = performance.now(), step = Math.max(1000, Math.round(n / 25));
      me = null; me = new self.Me.ME(); N = 0;
      for (var i = 1; i <= n; i++) { me.geo[i].powerUp(true); if (i % step === 0) postMessage({ op: "progress", id: id, done: i, n: n }); }
      H = Math.round(n * 0.777777); Z = Math.ceil(H / 10000); P = paths();
      var g = me.geo[H]; g.trafficLoad(95); g.hospital(true);
      g["="]("blackout", "!powerUp"); g["="]("gridlock", "blackout && trafficLoad > 80"); g["="]("hospitalAlert", "hospital && blackout");
      me.grid[Z]["="]("zoneDown", "geo[" + H + "].gridlock || geo[" + H + "].hospitalAlert");
      me.traffic["="]("emergencyReroute", "grid[" + Z + "].zoneDown");
      me.services["="]("generatorMode", "traffic.emergencyReroute");
      N = n;
      return performance.now() - t;
    }
    self.onmessage = function (e) {
      var d = e.data || {};
      if (d.op === "build") {
        load(d.url, d.sri).then(function () {
          var buildMs = build(d.n, d.id);
          postMessage({ op: "built", id: d.id, N: N, H: H, Z: Z, buildMs: buildMs, paths: P, state: state(), kernel: self.Me.VERSION || null });
        }).catch(function (err) { postMessage({ op: "error", id: d.id, message: String(err && err.message || err) }); });
      } else if (d.op === "write" && me) {
        var t0 = performance.now(); me.geo[H].powerUp(!!d.on); var writeMs = performance.now() - t0;
        var m = (me.explain(P.generatorMode) || {}).meta || {};
        postMessage({ op: "wrote", id: d.id, on: !!d.on, writeMs: writeMs, meta: { k: m.k, recomputed: m.recomputed || [], changed: m.changed || [], sourcePath: m.sourcePath }, state: state() });
      } else if (d.op === "explain" && me) {
        var ex = me.explain(P[d.key] || P.generatorMode) || {};
        postMessage({ op: "explained", id: d.id, path: P[d.key] || P.generatorMode, ex: ex });
      }
    };
  }

  // the chain, as the doc's sentence reads it: geo → grid → traffic → services
  var CHAIN = [["Geo", ["blackout", "gridlock", "hospitalAlert"]], ["Grid", ["zoneDown"]], ["Traffic", ["emergencyReroute"]], ["Services", ["generatorMode"]]];
  var dotted = function (p) { return p.replace(/\[(\d+)\]/g, ".$1"); };

  // the dome: a half disc of dots on a 4 px pitch; district i sits on dot floor((i - 1) × D / N), in index order
  var PITCH = 4;
  function domeDots(cw, ch) {
    var cx = cw / 2, cy = ch - 2, r = Math.min(cw / 2, ch) - 3, list = [];
    for (var y = cy - PITCH / 2; y > cy - r; y -= PITCH) for (var x = cx - r; x <= cx + r; x += PITCH) { var dx = x - cx, dy = y - cy; if (dx * dx + dy * dy <= r * r) list.push(x, y); }
    return list;
  }
  function cssColor(el, name, fallback) { var v = getComputedStyle(el).getPropertyValue("--mui-palette-" + name).trim(); return v || fallback; }

  function HemisphereViz(props) {
    injectCss();
    var rootId = (props && props["data-gui-node-id"]) || "hemisphere-viz";
    var small = useRef(smallDevice()).current;
    var reduced = useRef(!!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches)).current;
    var _n = useState(100000), n = _n[0], setN = _n[1];
    var _k = useState({ phase: "loading", done: 0 }), K = _k[0], setK = _k[1];
    var _w = useState(null), wave = _w[0], setWave = _w[1];
    var _l = useState(-1), lit = _l[0], setLit = _l[1];
    var _t = useState(0), themeTick = _t[0], setThemeTick = _t[1];
    var _pin = useState(null), pin = _pin[0], setPin = _pin[1];
    var writesRef = useRef([]), workerRef = useRef(null), idRef = useRef(0), canvasRef = useRef(null), domeRef = useRef(null), pxRef = useRef(null);

    var send = useCallback(function (msg) { var w = workerRef.current; if (!w) return; idRef.current += 1; msg.id = idRef.current; w.postMessage(msg); }, []);
    useEffect(function () {
      var url = URL.createObjectURL(new Blob(["(" + KERNEL_WORKER + ")();"], { type: "text/javascript" })), w = new Worker(url); URL.revokeObjectURL(url);
      workerRef.current = w;
      w.onmessage = function (e) {
        var d = e.data || {}; if (d.id !== idRef.current) return;
        if (d.op === "progress") setK({ phase: "loading", done: d.done, n: d.n });
        else if (d.op === "built") setK({ phase: "ready", N: d.N, H: d.H, Z: d.Z, buildMs: d.buildMs, paths: d.paths, state: d.state });
        else if (d.op === "wrote") { writesRef.current.push(d.writeMs); setK(function (k) { return Object.assign({}, k, { phase: "ready", state: d.state }); }); setWave(d); setLit(reduced ? 99 : 0); }
        else if (d.op === "error") setK({ phase: "error", message: d.message });
      };
      w.onerror = function (e) { setK({ phase: "error", message: (e && e.message) || "worker error" }); };
      return function () { w.terminate(); workerRef.current = null; };
    }, []);
    useEffect(function () { setK({ phase: "loading", done: 0, n: n }); writesRef.current = []; setWave(null); setLit(-1); send({ op: "build", n: n, url: ME_URL, sri: ME_SRI }); }, [n]);
    useEffect(function () {
      if (!wave || lit < 0 || lit >= wave.meta.recomputed.length) return;
      var t = setTimeout(function () { setLit(lit + 1); }, STEP_MS); return function () { clearTimeout(t); };
    }, [wave, lit]);
    useEffect(function () {
      var mo = new MutationObserver(function () { setThemeTick(function (x) { return x + 1; }); });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-mui-color-scheme", "data-theme"] });
      return function () { mo.disconnect(); };
    }, []);

    var ready = K.phase === "ready", on = ready ? K.state.sensor !== false : true, N = ready ? K.N : n;
    var order = wave ? wave.meta.recomputed.map(dotted) : [];
    // a node is lit once the replay reached it and its value is true (after Restore the wave clears them in the same order)
    var isLit = function (key) {
      if (!ready) return false;
      var i = order.indexOf(dotted(K.paths[key]));
      if (!wave || i < 0) return K.state[key] === true;
      return i < lit ? K.state[key] === true : !K.state[key];
    };
    var zoneLit = isLit("zoneDown"), done = wave && lit >= wave.meta.recomputed.length;

    useEffect(function () {
      var cv = canvasRef.current, box = domeRef.current; if (!cv || !box) return;
      var draw = function () {
        var cw = box.clientWidth, ch = box.clientHeight; if (!cw || !ch) return;
        var dpr = Math.min(2, root.devicePixelRatio || 1);
        if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr) || !pxRef.current) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); pxRef.current = domeDots(cw, ch); }
        var dots = pxRef.current, D = dots.length / 2, ctx = cv.getContext("2d");
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, cw, ch);
        var cold = cssColor(box, "text-secondary", "#8b949e"), zc = cssColor(box, "error-main", "#e5534b");
        var dz0 = -1, dz1 = -2;
        if (ready) { dz0 = Math.floor(((K.Z - 1) * ZONE) * D / N); dz1 = Math.floor((Math.min(N, K.Z * ZONE) - 1) * D / N); }
        var built = K.phase === "loading" && K.n ? Math.floor((K.done || 0) * D / K.n) : D;
        var pass = function (from, to, color, alpha, rad) { if (to < from) return; ctx.fillStyle = color; ctx.globalAlpha = alpha; ctx.beginPath();
          for (var j = from; j <= to; j++) { var x = dots[2 * j], y = dots[2 * j + 1]; ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, 6.2832); } ctx.fill(); };
        pass(0, Math.min(D, built) - 1, cold, .42, 1.1);
        pass(built, D - 1, cold, .12, 1.1);
        if (zoneLit) pass(dz0, dz1, zc, .9, 1.3);
        ctx.globalAlpha = 1;
        if (ready) {
          var j = Math.min(D - 1, Math.floor((K.H - 1) * D / N)), hx = dots[2 * j], hy = dots[2 * j + 1], col = cssColor(box, on ? "primary-main" : "error-main", on ? "#2aa" : "#e5534b");
          ctx.fillStyle = col; ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, 6.2832); ctx.fill();
          ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(hx, hy, 9, 0, 6.2832); ctx.stroke();
          setPin({ x: hx / cw * 100, y: hy / ch * 100, col: col });
        } else setPin(null);
      };
      draw();
      var ro = root.ResizeObserver ? new ResizeObserver(function () { pxRef.current = null; draw(); }) : null; if (ro) ro.observe(box);
      return function () { if (ro) ro.disconnect(); };
    }, [K, wave, lit, themeTick, n]);

    var domOn = function (c) { return c[1].some(isLit); };
    var sentence = function (k) { return CHAIN.reduce(function (acc, c, ci) {
      var on = domOn(c);
      if (ci) acc.push(h("span", { key: k + "a" + ci, className: "hv-arrow" + (on ? " on" : "") }, k === "l" ? " → " : "→"));
      acc.push(h("span", { key: k + c[0], className: "hv-h" + (on ? " on" : "") }, c[0].toLowerCase()));
      return acc; }, []); };
    var flip = function () { if (ready) send({ op: "write", on: !on }); };
    var where = ready ? "geo[" + K.H + "]" : "one district";

    var out = K.phase === "loading" ? h("span", null, h("span", { className: "hv-busy" }), "building " + fmt(K.done || 0) + " / " + fmt(K.n || n) + " districts")
      : K.phase === "error" ? "this.me did not load: " + K.message
      : !wave ? h("span", null, h("b", null, fmt(N)), " districts, all powered")
      : h("span", null, h("b", null, "1"), " write → ", h("b", null, done ? String(wave.meta.k) : "…"), " recomputed · ", h("b", null, fmt(N - 1)), " districts untouched · ",
          h("b", { title: "Median over the " + writesRef.current.length + " writes made here; the first after a build is slower while the engine warms up" }, ms(median(writesRef.current))));

    return h("figure", { className: "hv doc-wide", "data-gui-node-id": rootId, "data-gui-component": "HemisphereViz", "aria-label": "Live: " + fmt(N) + " districts in a real this.me kernel" },
      h("div", { className: "hv-dome", ref: domeRef, "data-gui-node-id": rootId + "/dome", role: "img", "aria-label": fmt(N) + " districts; " + where + (on ? " has power" : " lost power") + (zoneLit ? "; its zone grid[" + K.Z + "] is down" : "") },
        h("canvas", { ref: canvasRef, "aria-hidden": "true" }),
        pin ? h("span", { className: "hv-pin", style: { left: pin.x + "%", top: pin.y + "%", color: pin.col } }, where) : null),
      h("div", { className: "hv-line", "aria-hidden": "true" }, sentence("l")),
      h("div", { className: "hv-chain", "data-gui-node-id": rootId + "/chain", "aria-live": "polite" },
        sentence("g").concat(CHAIN.map(function (c, ci) {
          var stack = h("div", { key: c[0], className: "hv-dom" }, h("b", { className: domOn(c) ? "on" : "" }, c[0].toLowerCase()),
            c[1].map(function (key) {
              var label = key === "zoneDown" && ready ? "grid[" + K.Z + "].zoneDown" : key;
              return h("span", { key: key, className: "hv-node" + (isLit(key) ? " lit" : ""), "data-gui-node-id": rootId + "/chain/" + key, title: ready ? K.paths[key] : key }, label);
            }));
          return ci < CHAIN.length - 1 ? [stack, h("span", { key: "s" + ci, className: "hv-sp", "aria-hidden": "true" })] : [stack];
        }).reduce(function (a, b) { return a.concat(b); }, []))),
      h("div", { className: "hv-foot" },
        h("button", { type: "button", className: "hv-btn" + (on ? "" : " off"), disabled: !ready || (wave && !done), onClick: flip, "data-gui-node-id": rootId + "/write" }, on ? "Cut power to " + where : "Restore power"),
        h("span", { className: "hv-out", "aria-live": "polite" }, out)),
      small ? null : h("div", { className: "hv-size" }, n === 100000
        ? h(React.Fragment, null, "100,000 districts in this kernel. ", h("button", { type: "button", disabled: K.phase === "loading", onClick: function () { setN(1000000); }, title: "10–30 s to build, ~400 MB in the worker" }, "Build the doc's 1,000,000"))
        : h(React.Fragment, null, "1,000,000 districts, the doc's run. ", h("button", { type: "button", disabled: K.phase === "loading", onClick: function () { setN(100000); } }, "Back to 100,000"))));
  }
  root.LandingLive = Object.assign(root.LandingLive || {}, { HemisphereViz: HemisphereViz });
})(typeof window !== "undefined" ? window : this);

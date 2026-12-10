/*! hemisphere-viz 2.0.0 · .me Hemisphere Scale · live figure over the page's own this.me kernel · MIT · neurons.me
 * The figure of docs/Hemisphere-Scale.md. It has no kernel and no buttons of its own: the page's ▶ Run blocks
 * (assets/me-run in shared mode, one new ME() for the page, this.me 5.0.0 via assets/me-kernel) build the model step by
 * step, and after every Run ("me-run" event) the figure reads that kernel and draws what it holds:
 * - the dome: how many districts exist (largest i with geo[i].powerUp set, found by binary search: ~20 reads), one dot
 *   each in index order; the marker is geo[77777] (blue: powered, red: lost power); the band is zone grid[8]
 *   (geo[70,001…80,000]), red while grid[8].zoneDown is true;
 * - the chain geo → grid → traffic → services: a node is solid once me.explain(path).expr exists (Step 3 wired it),
 *   dashed before; red while its value is true. When a Run changes the chain's values the nodes switch in the kernel's
 *   own order (me.explain("services.generatorMode").meta.recomputed), slowed down to be followed;
 * - the line under it: what the kernel holds now, and after a flip k and the districts the write did not touch.
 * The page runs 100,000 districts (target 77777, zone 8); tests/Demos/Hemisphere_1M.ts runs 1,000,000 (777777, 78).
 */
(function (root) {
  var React = root.React; if (!React) return;
  root.MeRunShared = true;   // one new ME() for the whole page: every Run builds on the earlier steps
  var h = React.createElement, useEffect = React.useEffect, useRef = React.useRef, useState = React.useState;
  var H = 77777, Z = 8, ZONE = 10000, SCALE = 100000, STEP_MS = 220, MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
  var V = function (n, f) { return "var(--mui-palette-" + n + ", " + f + ")"; };
  var PRI = V("primary-main", "#2aa"), ERR = V("error-main", "#e5534b"), TX2 = V("text-secondary", "#8b949e"), DIV = V("divider", "rgba(128,128,128,.35)");
  var CSS = ".hv{margin:0 0 20px;padding:14px;border:1px solid " + DIV + ";border-radius:12px;background:" + V("background-paper", "transparent") + ";container-type:inline-size}" +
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
    ".hv-status{margin-top:12px;text-align:center;font-size:13px;line-height:1.5;color:" + TX2 + "}.hv-status b{color:" + V("text-primary", "inherit") + ";font-weight:600;font-variant-numeric:tabular-nums}" +
    ".hv-node.wired{border-style:solid;color:" + V("text-primary", "inherit") + "}.hv-node:not(.wired){border-style:dashed;opacity:.55}" +
    "@media (prefers-reduced-motion: reduce){.hv-node{transition:none}.hv-busy{animation:none;border-right-color:currentColor;opacity:.6}}";
  function injectCss() { if (document.getElementById("hv-css")) return; var s = document.createElement("style"); s.id = "hv-css"; s.textContent = CSS; document.head.appendChild(s); }
  var fmt = function (n) { return Number(n).toLocaleString("en-US"); };
  // the chain, as the doc's sentence reads it: geo → grid → traffic → services
  var CHAIN = [["Geo", ["blackout", "gridlock", "hospitalAlert"]], ["Grid", ["zoneDown"]], ["Traffic", ["emergencyReroute"]], ["Services", ["generatorMode"]]];
  var PATHS = { blackout: "geo[" + H + "].blackout", gridlock: "geo[" + H + "].gridlock", hospitalAlert: "geo[" + H + "].hospitalAlert",
    zoneDown: "grid[" + Z + "].zoneDown", emergencyReroute: "traffic.emergencyReroute", generatorMode: "services.generatorMode" };
  var KEYS = Object.keys(PATHS);
  var dotted = function (p) { return p.replace(/\[(\d+)\]/g, ".$1"); };

  // everything the figure shows, read from the page's kernel
  function readKernel(me) {
    var get = function (p) { try { return me(p); } catch (e) { return undefined; } };
    var lo = 0, hi = 1 << 20;   // districts: the largest i with geo[i].powerUp set
    while (lo < hi) { var m = (lo + hi + 1) >> 1; if (get("geo[" + m + "].powerUp") !== undefined) lo = m; else hi = m - 1; }
    var st = { districts: lo, sensor: get("geo[" + H + "].powerUp"), seeded: get("geo[" + H + "].trafficLoad") !== undefined && get("geo[" + H + "].hospital") !== undefined, wired: {}, val: {} };
    KEYS.forEach(function (k) { var ex = null; try { ex = me.explain(PATHS[k]); } catch (e) {} st.wired[k] = !!(ex && ex.expr); st.val[k] = st.wired[k] ? get(PATHS[k]) : undefined; });
    try { var meta = (me.explain(PATHS.generatorMode) || {}).meta || {}; st.k = meta.k; st.recomputed = meta.recomputed || []; } catch (e) { st.recomputed = []; }
    return st;
  }
  function cssColor(el, name, fallback) { var v = getComputedStyle(el).getPropertyValue("--mui-palette-" + name).trim(); return v || fallback; }

  // the dome: a half disc of dots on a 4 px pitch; district i sits on dot floor((i - 1) × D / N), in index order
  var PITCH = 4;
  function domeDots(cw, ch) {
    var cx = cw / 2, cy = ch - 2, r = Math.min(cw / 2, ch) - 3, list = [];
    for (var y = cy - PITCH / 2; y > cy - r; y -= PITCH) for (var x = cx - r; x <= cx + r; x += PITCH) { var dx = x - cx, dy = y - cy; if (dx * dx + dy * dy <= r * r) list.push(x, y); }
    return list;
  }

  function HemisphereViz(props) {
    injectCss();
    var rootId = (props && props["data-gui-node-id"]) || "hemisphere-viz";
    var reduced = useRef(!!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches)).current;
    var _s = useState(null), S = _s[0], setS = _s[1];            // the kernel as last read
    var _p = useState(null), prev = _p[0], setPrev = _p[1];      // the chain's values before the last change
    var _l = useState(99), lit = _l[0], setLit = _l[1];          // replay position in S.recomputed
    var _t = useState(0), themeTick = _t[0], setThemeTick = _t[1];
    var _pin = useState(null), pin = _pin[0], setPin = _pin[1];
    var canvasRef = useRef(null), domeRef = useRef(null), pxRef = useRef(null), lastRef = useRef(null);

    useEffect(function () {
      var onRun = function (e) {
        var me = e && e.detail && e.detail.me; if (!me) return;
        var st = readKernel(me), last = lastRef.current, changed = last && KEYS.some(function (k) { return last.val[k] !== st.val[k] && last.wired[k] && st.wired[k]; });
        lastRef.current = st; setS(st);
        if (changed && !reduced) { setPrev(last.val); setLit(0); } else { setPrev(null); setLit(99); }
      };
      root.addEventListener("me-run", onRun);
      var mo = new MutationObserver(function () { setThemeTick(function (x) { return x + 1; }); });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-mui-color-scheme", "data-theme"] });
      return function () { root.removeEventListener("me-run", onRun); mo.disconnect(); };
    }, []);
    useEffect(function () {
      if (!S || !prev || lit >= S.recomputed.length) return;
      var t = setTimeout(function () { setLit(lit + 1); }, STEP_MS); return function () { clearTimeout(t); };
    }, [S, prev, lit]);

    var order = S ? S.recomputed.map(dotted) : [];
    var valueOf = function (key) {   // during a replay a node keeps its old value until the kernel's order reaches it
      if (!S) return undefined;
      if (prev) { var i = order.indexOf(dotted(PATHS[key])); if (i < 0 || i >= lit) return prev[key]; }
      return S.val[key];
    };
    var isLit = function (key) { return valueOf(key) === true; };
    var domOn = function (c) { return c[1].some(isLit); };
    var N = S ? S.districts : 0, on = !S || S.sensor !== false, zoneLit = isLit("zoneDown"), replaying = S && prev && lit < S.recomputed.length;

    useEffect(function () {
      var cv = canvasRef.current, box = domeRef.current; if (!cv || !box) return;
      var draw = function () {
        var cw = box.clientWidth, ch = box.clientHeight; if (!cw || !ch) return;
        var dpr = Math.min(2, root.devicePixelRatio || 1);
        if (cv.width !== Math.round(cw * dpr) || cv.height !== Math.round(ch * dpr) || !pxRef.current) { cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); pxRef.current = domeDots(cw, ch); }
        var dots = pxRef.current, D = dots.length / 2, ctx = cv.getContext("2d"), scale = Math.max(SCALE, N);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, cw, ch);
        var cold = cssColor(box, "text-secondary", "#8b949e"), red = cssColor(box, "error-main", "#e5534b");
        var pass = function (from, to, color, alpha, rad) { if (to < from) return; ctx.fillStyle = color; ctx.globalAlpha = alpha; ctx.beginPath();
          for (var j = from; j <= to; j++) { var x = dots[2 * j], y = dots[2 * j + 1]; ctx.moveTo(x + rad, y); ctx.arc(x, y, rad, 0, 6.2832); } ctx.fill(); };
        var filled = Math.min(D, Math.floor(N * D / scale));
        pass(0, filled - 1, cold, .45, 1.1);          // districts that exist
        pass(filled, D - 1, cold, .1, 1.1);           // not allocated yet
        if (zoneLit) pass(Math.floor((Z - 1) * ZONE * D / scale), Math.floor((Z * ZONE - 1) * D / scale), red, .9, 1.3);
        ctx.globalAlpha = 1;
        if (S && S.sensor !== undefined) {
          var j = Math.min(D - 1, Math.floor((H - 1) * D / scale)), hx = dots[2 * j], hy = dots[2 * j + 1], col = cssColor(box, on ? "primary-main" : "error-main", on ? "#2aa" : "#e5534b");
          ctx.fillStyle = col; ctx.beginPath(); ctx.arc(hx, hy, 4.5, 0, 6.2832); ctx.fill();
          if (S.seeded) { ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(hx, hy, 9, 0, 6.2832); ctx.stroke(); }
          setPin({ x: hx / cw * 100, y: hy / ch * 100, col: col });
        } else setPin(null);
      };
      draw();
      var ro = root.ResizeObserver ? new ResizeObserver(function () { pxRef.current = null; draw(); }) : null; if (ro) ro.observe(box);
      return function () { if (ro) ro.disconnect(); };
    }, [S, prev, lit, themeTick]);

    var sentence = function (k) { return CHAIN.reduce(function (acc, c, ci) {
      var lt = domOn(c);
      if (ci) acc.push(h("span", { key: k + "a" + ci, className: "hv-arrow" + (lt ? " on" : "") }, k === "l" ? " → " : "→"));
      acc.push(h("span", { key: k + c[0], className: "hv-h" + (lt ? " on" : "") }, c[0].toLowerCase()));
      return acc; }, []); };

    var wiredN = S ? KEYS.filter(function (k) { return S.wired[k]; }).length : 0;
    var status = !S || N === 0 ? h("span", null, "Empty kernel. Press ", h("b", null, "▶ Run"), " on Step 1.")
      : !S.seeded ? h("span", null, h("b", null, fmt(N)), " districts, all powered. No derivations yet.")
      : wiredN < KEYS.length ? h("span", null, h("b", null, fmt(N)), " districts · geo[" + H + "] seeded · ", h("b", null, wiredN + " / 6"), " derivations wired")
      : S.k == null ? h("span", null, "Chain wired: ", h("b", null, "6"), " derivations, all ", h("b", null, "false"), ". Next: flip the sensor.")
      : h("span", null, h("b", null, "1"), " write → ", h("b", null, replaying ? "…" : String(S.k)), " recomputed · ", h("b", null, fmt(Math.max(0, N - 1))), " districts untouched");

    return h("figure", { className: "hv", "data-gui-node-id": rootId, "data-gui-component": "HemisphereViz", "aria-label": "Live view of this page's kernel" },
      h("div", { className: "hv-dome", ref: domeRef, "data-gui-node-id": rootId + "/dome", role: "img", "aria-label": fmt(N) + " districts" + (S && S.sensor !== undefined ? "; geo[" + H + "] " + (on ? "has power" : "lost power") : "") + (zoneLit ? "; zone grid[" + Z + "] is down" : "") },
        h("canvas", { ref: canvasRef, "aria-hidden": "true" }),
        pin ? h("span", { className: "hv-pin", style: { left: pin.x + "%", top: pin.y + "%", color: pin.col } }, "geo[" + H + "]") : null),
      h("div", { className: "hv-line", "aria-hidden": "true" }, sentence("l")),
      h("div", { className: "hv-chain", "data-gui-node-id": rootId + "/chain", "aria-live": "polite" },
        sentence("g").concat(CHAIN.map(function (c, ci) {
          var stack = h("div", { key: c[0], className: "hv-dom" }, h("b", null, c[0].toLowerCase()),
            c[1].map(function (key) {
              var label = key === "zoneDown" ? "grid[" + Z + "].zoneDown" : key;
              return h("span", { key: key, className: "hv-node" + (S && S.wired[key] ? " wired" : "") + (isLit(key) ? " lit" : ""), "data-gui-node-id": rootId + "/chain/" + key, title: PATHS[key] + (S && S.wired[key] ? " = " + String(valueOf(key)) : " (not wired yet)") }, label);
            }));
          return ci < CHAIN.length - 1 ? [stack, h("span", { key: "s" + ci, className: "hv-sp", "aria-hidden": "true" })] : [stack];
        }).reduce(function (a, b) { return a.concat(b); }, []))),
      h("div", { className: "hv-status", "aria-live": "polite" }, status));
  }
  root.LandingLive = Object.assign(root.LandingLive || {}, { HemisphereViz: HemisphereViz });
})(typeof window !== "undefined" ? window : this);

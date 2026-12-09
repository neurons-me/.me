/*! audience-ops 2.0.0 · the audience operators of .me, as a live graph on the kernel · MIT · neurons.me
 * Mounted by landing-gui.js from <div data-live="AudienceOps"> (window.LandingLive.AudienceOps) on docs/Audiences.md.
 * Pick an operator (OR, AND, minus, nesting, group): the real this.me (window.MeKernel, sha256-checked) seals one value to
 * that audience with ME.sealAudience, and the figure draws the sealed envelope's own tree (lock K at the top, ∪ / ∩ nodes,
 * one leaf per member). Toggle which keys you hold: held leaves light up, then every node that is satisfied, bottom-up,
 * and the lock opens or refuses. The verdict is ME.openAudience's, never the drawing's; the drawing only shows why.
 * "All 7 key sets" runs openAudience for every combination. Parties: ana, bob, eve; identityHash = new ME(name)'s, each
 * P-256 key pair random, made once per page. Cases checked on this.me 5.0.0 in Node (2026-12-08): the trees are
 * or(ana,bob), and(ana,bob), or(ana,bob) for minus, or(and(ana,bob),eve) and and(or(ana,bob),eve).
 */
(function (root) {
  var React = root.React; if (!React) return;
  var h = React.createElement;
  var MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  var OPC = "var(--me-syn-operator, var(--mui-palette-primary-main, #58a6ff))";
  var P = "var(--mui-palette-primary-main, #58a6ff)", OK = "var(--mui-palette-success-main, #2e9d6e)", ERR = "var(--mui-palette-error-main, #e5534b)";
  var TX2 = "var(--mui-palette-text-secondary, #8b949e)", DIV = "var(--mui-palette-divider, rgba(128,128,128,.35))", PAPER = "var(--mui-palette-background-paper, #111)";
  var NAMES = ["ana", "bob", "eve"];
  var HOLDERS = [["ana"], ["bob"], ["eve"], ["ana", "bob"], ["ana", "eve"], ["bob", "eve"], ["ana", "bob", "eve"]];
  var SETUP = ['const plan = "the plan";', "const [ana, bob, eve] = parties;   // identityHash of new ME(name) + a P-256 key each"];
  var STEP = 260; // ms per tree level, leaves first
  var OPS = [
    { id: "or", glyph: "∪", name: "OR", line: "const sealed = await ME.sealAudience(plan, [ana, bob]);", hold: ["bob"],
      formula: function (p) { return [p.ana, p.bob]; },
      means: "Any one member opens it: one content key, wrapped once for each member." },
    { id: "and", glyph: "∩", name: "AND", line: "const sealed = await ME.sealAudience(plan, { and: [ana, bob] });", hold: ["ana"],
      formula: function (p) { return { and: [p.ana, p.bob] }; },
      means: "Only the whole coalition opens it: the content key is split into XOR shares, one per member. Add bob's key." },
    { id: "minus", glyph: "\\", name: "minus", line: "const sealed = await ME.sealAudience(plan, minus([ana, bob, eve], eve));", hold: ["eve"], ghost: "eve",
      formula: function (p, m) { return m.minus([p.ana, p.bob, p.eve], p.eve); }, same: function (p) { return [p.ana, p.bob]; },
      means: "Everyone except one, resolved when sealing: eve is not in the envelope at all. Removing someone later means sealing again." },
    { id: "nest", glyph: "( )", name: "nesting", line: "const sealed = await ME.sealAudience(plan, [{ and: [ana, bob] }, eve]);", hold: ["ana"],
      formula: function (p) { return [{ and: [p.ana, p.bob] }, p.eve]; },
      means: "Operators nest: ana and bob together, or eve alone." },
    { id: "group", glyph: "{ }", name: "group", line: "const team = group([ana, bob]);\nconst sealed = await ME.sealAudience(plan, { and: [team, eve] });", hold: ["ana", "bob"],
      formula: function (p, m) { return { and: [m.group([p.ana, p.bob]), p.eve] }; },
      means: "A group is an audience used as a value: team = ana ∪ bob, inside another formula. Here eve plus anyone in team." }
  ];
  var CSS = "@keyframes aops-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-5px)}40%{transform:translateX(5px)}60%{transform:translateX(-3px)}80%{transform:translateX(3px)}}" +
    ".aops-shake{animation:aops-shake .45s ease}" +
    ".aops svg *{transition:stroke .3s ease,fill .3s ease,opacity .3s ease,transform .35s ease}" +
    ".aops-key{font:600 12.5px " + MONO + ";padding:4px 12px;border-radius:999px;border:1px solid " + DIV + ";background:transparent;color:inherit;cursor:pointer}" +
    ".aops-key[aria-pressed=true]{border-color:" + P + ";background:color-mix(in srgb," + P + " 14%,transparent)}";
  function code(src) { return h("code", { className: "me-code", style: { fontFamily: MONO, fontSize: 12.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" } },
    root.MeSyntax ? root.MeSyntax.render(h, src) : src); }

  var partiesP = null;
  function parties(ME) {
    if (!partiesP) partiesP = (async function () {
      var ID = Symbol.for("me.identity"), out = { byHash: {} };
      for (var i = 0; i < NAMES.length; i++) {
        var n = NAMES[i], pair = await ME.generateP256KeyPair(), identityHash = new ME(n)[ID].hash;
        out[n] = { identityHash: identityHash, publicKey: await ME.exportP256PublicKey(pair.publicKey) };
        out[n + "Key"] = { identityHash: identityHash, privateKey: pair.privateKey };
        out.byHash[identityHash] = n;
      }
      return out;
    })();
    return partiesP;
  }
  // the sealed envelope's tree with leaf ids turned into names
  function named(node, byHash) {
    if (node.leaf) return { leaf: byHash[node.leaf] || "?" };
    var k = node.or ? "or" : "and", o = {}; o[k] = node[k].map(function (c) { return named(c, byHash); }); return o;
  }
  function sat(node, held) { return node.leaf ? !!held[node.leaf] : node.or ? node.or.some(function (c) { return sat(c, held); }) : node.and.every(function (c) { return sat(c, held); }); }
  function depth(node) { return node.leaf ? 0 : 1 + Math.max.apply(null, (node.or || node.and).map(depth)); }
  // top-down layout: leaves spread evenly, a parent sits over its children
  function layout(tree, ghost) {
    var leaves = [], nodes = [], edges = [], d = depth(tree);
    (function walk(n) { if (n.leaf) leaves.push(n); else (n.or || n.and).forEach(walk); })(tree);
    var count = leaves.length + (ghost ? 1 : 0), W = 360, gap = W / (count + 1), Y0 = 78, DY = d > 1 ? 62 : 90, li = 0;
    function place(n, lvl) {
      var me = { n: n, y: Y0 + lvl * DY, lvl: d - lvl };
      if (n.leaf) { me.x = gap * (++li); me.y = Y0 + d * DY; me.lvl = 0; }
      else { var kids = (n.or || n.and).map(function (c) { return place(c, lvl + 1); }); me.x = kids.reduce(function (s, k) { return s + k.x; }, 0) / kids.length;
        kids.forEach(function (k) { edges.push({ a: me, b: k }); }); }
      nodes.push(me); return me;
    }
    var top = place(tree, 0);
    var ghostNode = ghost ? { n: { leaf: ghost }, x: gap * (++li), y: Y0 + d * DY, lvl: 0, ghost: true } : null;
    return { nodes: nodes, edges: edges, top: top, ghost: ghostNode, d: d, H: Y0 + d * DY + 48 };
  }

  function Graph(props) {
    var L = props.L, held = props.held, verdict = props.verdict, shakeKey = props.shakeKey, lockY = 30;
    var lit = function (node) { return sat(node.n, held); };
    var delay = function (lvl) { return (lvl * STEP) + "ms"; };
    var open = verdict && verdict.ok, rootLvl = L.d + 1;
    var lockColor = !verdict ? TX2 : open ? OK : ERR;
    return h("svg", { viewBox: "0 0 360 " + L.H, role: "img", "aria-label": "sealed envelope tree", style: { display: "block", width: "100%", maxWidth: 520, margin: "0 auto" } },
      // lock → top node
      h("line", { x1: 180, y1: lockY + 18, x2: L.top.x, y2: L.top.y - 16, stroke: lit(L.top) ? P : DIV, strokeWidth: 2, style: { transitionDelay: delay(rootLvl - 0.5) } }),
      L.edges.map(function (e, i) { var on = lit(e.b); return h("line", { key: "e" + i, x1: e.a.x, y1: e.a.y + 16, x2: e.b.x, y2: e.b.y - 18, stroke: on ? P : DIV, strokeWidth: on ? 2.4 : 1.6, style: { transitionDelay: delay(e.b.lvl + 0.5) } }); }),
      L.nodes.map(function (nd, i) {
        var on = lit(nd), st = { transitionDelay: delay(nd.lvl) };
        if (nd.n.leaf) return h("g", { key: "n" + i },
          h("circle", { cx: nd.x, cy: nd.y, r: 22, fill: on ? "color-mix(in srgb, " + P + " 22%, transparent)" : "transparent", stroke: on ? P : DIV, strokeWidth: 2, style: st }),
          h("text", { x: nd.x, y: nd.y + 4.5, textAnchor: "middle", fontFamily: MONO, fontWeight: 700, fontSize: 13, fill: on ? P : TX2, style: st }, nd.n.leaf),
          h("text", { x: nd.x, y: nd.y + 40, textAnchor: "middle", fontSize: 13, opacity: held[nd.n.leaf] ? 1 : 0, style: st }, "🔑"));
        var g = nd.n.or ? "∪" : "∩";
        return h("g", { key: "n" + i },
          h("rect", { x: nd.x - 20, y: nd.y - 16, width: 40, height: 32, rx: 9, fill: on ? "color-mix(in srgb, " + P + " 18%, transparent)" : PAPER, stroke: on ? P : DIV, strokeWidth: 2, style: st }),
          h("text", { x: nd.x, y: nd.y + 6, textAnchor: "middle", fontFamily: MONO, fontWeight: 800, fontSize: 18, fill: on ? P : TX2, style: st }, g));
      }),
      L.ghost && h("g", { opacity: .45 },
        h("circle", { cx: L.ghost.x, cy: L.ghost.y, r: 22, fill: "transparent", stroke: TX2, strokeWidth: 1.6, strokeDasharray: "5 5" }),
        h("text", { x: L.ghost.x, y: L.ghost.y + 4.5, textAnchor: "middle", fontFamily: MONO, fontWeight: 700, fontSize: 13, fill: TX2 }, L.ghost.n.leaf),
        h("line", { x1: L.ghost.x - 16, y1: L.ghost.y, x2: L.ghost.x + 16, y2: L.ghost.y, stroke: ERR, strokeWidth: 2 }),
        h("text", { x: L.ghost.x, y: L.ghost.y + 40, textAnchor: "middle", fontSize: 10.5, fill: TX2 }, "not sealed")),
      // the lock: opens (shackle lifts, green) or refuses (red, shakes)
      h("g", { key: "lock" + shakeKey, className: verdict && !open ? "aops-shake" : null, style: { transformOrigin: "180px 30px", transitionDelay: delay(rootLvl) } },
        h("path", { d: "M170 " + (lockY - 2) + " V" + (lockY - 8) + " a10 10 0 0 1 20 0 V" + (lockY - 2), fill: "none", stroke: lockColor, strokeWidth: 3,
          style: { transform: open ? "translateY(-7px)" : "none", transitionDelay: delay(rootLvl) } }),
        h("rect", { x: 164, y: lockY - 2, width: 32, height: 22, rx: 5, fill: lockColor, style: { transitionDelay: delay(rootLvl) } }),
        h("text", { x: 180, y: lockY + 13, textAnchor: "middle", fontFamily: MONO, fontWeight: 800, fontSize: 12, fill: PAPER }, "K")));
  }

  function AudienceOps() {
    var sel = React.useState("or"), op = OPS.filter(function (o) { return o.id === sel[0]; })[0], setSel = sel[1];
    var hs = React.useState(function () { var o = {}; OPS[0].hold.forEach(function (n) { o[n] = true; }); return o; }), held = hs[0], setHeld = hs[1];
    var sl = React.useState({}), sealed = sl[0], setSealed = sl[1];    // op id → { tree, audience, env, same, coalitions }
    var vd = React.useState(null), verdict = vd[0], setVerdict = vd[1];
    var mx = React.useState(null), matrix = mx[0], setMatrix = mx[1];
    var er = React.useState(null), err = er[0], setErr = er[1];
    var shake = React.useRef(0), run = React.useRef(0);
    React.useEffect(function () { if (!document.getElementById("aops-css")) { var s = document.createElement("style"); s.id = "aops-css"; s.textContent = CSS; document.head.appendChild(s); } }, []);
    function kernel() { return Promise.all([root.MeKernel.load(), root.MeKernel.module()]).then(function (r) { return parties(r[0]).then(function (p) { return { ME: r[0], m: r[1], p: p }; }); }); }
    // seal once per operator: the figure draws the envelope the kernel produced
    React.useEffect(function () {
      if (sealed[op.id] || !root.MeKernel || !root.MeKernel.module) return;
      kernel().then(async function (k) {
        var f = op.formula(k.p, k.m), env = await k.ME.sealAudience("the plan", f);
        var coalitions = k.m.canonicalize(f).coalitions.map(function (c) { return c.map(function (x) { return k.p.byHash[x]; }).sort().join(" + "); }).sort();
        var rec = { env: env, tree: named(env.tree, k.p.byHash), audience: env.audience, coalitions: coalitions, same: op.same ? k.m.audienceId(op.same(k.p)) === env.audience : null };
        setSealed(function (s) { var o = Object.assign({}, s); o[op.id] = rec; return o; });
      }).catch(function (e) { setErr(String(e && e.message || e)); });
    }, [op.id]);
    // every change of held keys: ask the kernel
    var rec = sealed[op.id], heldKey = NAMES.filter(function (n) { return held[n]; }).join("+");
    React.useEffect(function () {
      if (!rec) return; var id = ++run.current;
      kernel().then(async function (k) {
        var keys = NAMES.filter(function (n) { return held[n]; }).map(function (n) { return k.p[n + "Key"]; }), v;
        try { v = { ok: true, text: JSON.stringify(await k.ME.openAudience(rec.env, keys)) }; } catch (e) { v = { ok: false, text: String(e && e.message || e) }; }
        if (id === run.current) { shake.current++; setVerdict(v); }
      });
    }, [rec, heldKey]);
    function pick(o) { setSel(o.id); var hh = {}; o.hold.forEach(function (n) { hh[n] = true; }); setHeld(hh); setVerdict(null); setMatrix(null); }
    function all() {
      if (!rec) return; setMatrix({ running: true });
      kernel().then(async function (k) {
        var rows = [];
        for (var i = 0; i < HOLDERS.length; i++) {
          try { var v = await k.ME.openAudience(rec.env, HOLDERS[i].map(function (n) { return k.p[n + "Key"]; })); rows.push({ who: HOLDERS[i].join(" + "), ok: true, text: JSON.stringify(v) }); }
          catch (e) { rows.push({ who: HOLDERS[i].join(" + "), ok: false, text: String(e && e.message || e) }); }
        }
        setMatrix({ rows: rows });
      });
    }
    var chip = function (o) {
      var on = o.id === op.id;
      return h("button", { key: o.id, type: "button", onClick: function () { pick(o); }, "aria-pressed": on, title: o.name,
        style: { display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 3, minWidth: 64, padding: "7px 8px 6px", borderRadius: 10, cursor: "pointer",
          background: on ? "color-mix(in srgb, " + OPC + " 16%, transparent)" : "transparent",
          border: "1px solid color-mix(in srgb, " + OPC + " " + (on ? 90 : 40) + "%, transparent)", color: "inherit", font: "inherit" } },
        h("span", { style: { font: "800 20px/1 " + MONO, color: OPC } }, o.glyph),
        h("span", { style: { fontSize: 10.5, letterSpacing: ".04em", opacity: .8, whiteSpace: "nowrap" } }, o.name));
    };
    var L = rec ? layout(rec.tree, op.ghost) : null;
    var heldMap = {}; NAMES.forEach(function (n) { heldMap[n] = !!held[n]; });
    // the drawing must agree with the kernel; if it ever does not, say so
    var drawn = rec ? sat(rec.tree, heldMap) : null, disagree = verdict && drawn !== null && drawn !== verdict.ok;
    return h("div", { className: "aops", "data-audience-ops": op.id, style: { margin: "4px 0 18px" } },
      h("div", { role: "group", "aria-label": "audience operators", style: { display: "flex", flexWrap: "wrap", gap: 8 } }, OPS.map(chip)),
      h("div", { style: { marginTop: 8, fontSize: ".88rem", lineHeight: 1.55 } }, op.means),
      err ? h("div", { style: { color: ERR, font: "12px " + MONO, marginTop: 8 } }, "Kernel error: " + err)
      : !L ? h("div", { style: { opacity: .6, font: "12px " + MONO, margin: "18px 0" } }, "sealing on the kernel…")
      : h("figure", { style: { margin: "6px 0 0" } }, h(Graph, { L: L, held: heldMap, verdict: verdict, shakeKey: shake.current })),
      h("div", { style: { display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", margin: "4px 0 6px" } },
        NAMES.map(function (n) { return h("button", { key: n, type: "button", className: "aops-key", "aria-pressed": !!held[n],
          onClick: function () { var o = Object.assign({}, held); o[n] = !o[n]; setHeld(o); } }, (held[n] ? "🔑 " : "+ ") + n); })),
      h("div", { style: { textAlign: "center", font: "12.5px/1.6 " + MONO, minHeight: 20 } },
        verdict && h("span", { style: { color: verdict.ok ? OK : ERR } }, "openAudience(sealed, " + (heldKey ? "keys of " + heldKey.split("+").join(", ") : "no keys") + ") → " + (verdict.ok ? "✓ " : "✗ ") + verdict.text),
        disagree && h("div", { style: { color: ERR } }, "the drawing and the kernel disagree; the kernel's answer is the one above")),
      rec && h("div", { style: { textAlign: "center", font: "11.5px " + MONO, opacity: .7 } },
        "audience = { " + rec.coalitions.join(" | ") + " } · id " + rec.audience.slice(0, 10) + "…",
        rec.same !== null ? h("span", { style: { color: rec.same ? OK : ERR } }, " · same id as [ana, bob]: " + rec.same) : null),
      h("pre", { style: { margin: "10px 0 0", padding: "8px 10px", borderRadius: 8, border: "1px solid " + DIV, overflowX: "auto" } }, code(SETUP.join("\n") + "\n" + op.line)),
      h("details", { key: "all-" + op.id, style: { marginTop: 6 }, onToggle: function (e) { if (e.currentTarget.open && !matrix) all(); } },
        h("summary", { style: { cursor: "pointer", font: "12px " + MONO, opacity: .8 } }, "All 7 key sets"),
        matrix && matrix.rows && h("div", { style: { marginTop: 6, font: "12px/1.6 " + MONO } }, matrix.rows.map(function (r, i) {
          return h("div", { key: i, style: { display: "flex", gap: 10, flexWrap: "wrap" } }, h("span", { style: { minWidth: 120 } }, r.who),
            h("span", { style: { color: r.ok ? OK : ERR } }, (r.ok ? "✓ " : "✗ ") + r.text));
        }))));
  }
  root.LandingLive = root.LandingLive || {};
  root.LandingLive.AudienceOps = AudienceOps;
})(window);

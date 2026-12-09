/*! audience-ops 3.0.0 · who can read a sealed value, person by person, on the real kernel · MIT · neurons.me
 * Mounted by landing-gui.js from <div data-live="AudienceOps"> (window.LandingLive.AudienceOps) on docs/Audiences.md.
 * The story: ana's .me holds plans.trip = "Oaxaca, Friday", sealed with ME.sealAudience for an audience. Each person is
 * their own .me (new ME(name): own identityHash) with their own P-256 key, and tries ME.openAudience on what ana's .me
 * holds at plans.trip. Pick an audience (ana or bob, ana and bob together, everyone but eve, ...): every card shows what
 * that person reads; coalitions that only open together get their own row. Type your name to become a fourth .me, and
 * put yourself in or out of the audience. "How it is sealed" folds the envelope's own tree (lock K, ∪ / ∩, leaves) with
 * key toggles. Every verdict is the kernel's (window.MeKernel, sha256-checked); nothing is precomputed. Names give the
 * identityHash; the P-256 keys are random, made in the browser (the kernel does not derive them from the seed).
 * Checked on this.me 5.0.0 in Node (2026-12-09): a sealed envelope stored at a .me path is one memory, read back intact.
 */
(function (root) {
  var React = root.React; if (!React) return;
  var h = React.createElement;
  var MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  var OPC = "var(--me-syn-operator, var(--mui-palette-primary-main, #58a6ff))";
  var P = "var(--mui-palette-primary-main, #58a6ff)", OK = "var(--mui-palette-success-main, #2e9d6e)", ERR = "var(--mui-palette-error-main, #e5534b)";
  var TX2 = "var(--mui-palette-text-secondary, #8b949e)", DIV = "var(--mui-palette-divider, rgba(128,128,128,.35))", PAPER = "var(--mui-palette-background-paper, #111)";
  var BASE = ["ana", "bob", "eve"], VALUE = "Oaxaca, Friday", STEP = 260;
  var OPS = [
    { id: "or", glyph: "∪", name: "OR", say: "ana or bob", arg: "[bob, ana]", formula: function (p) { return [p.bob, p.ana]; } },
    { id: "and", glyph: "∩", name: "AND", say: "ana and bob, only together", arg: "{ and: [ana, bob] }", formula: function (p) { return { and: [p.ana, p.bob] }; } },
    { id: "minus", glyph: "\\", name: "minus", say: "everyone but eve", arg: "minus([ana, bob, eve], eve)", ghost: "eve", formula: function (p, m) { return m.minus([p.ana, p.bob, p.eve], p.eve); } },
    { id: "nest", glyph: "( )", name: "nesting", say: "ana and bob together, or eve alone", arg: "[{ and: [ana, bob] }, eve]", formula: function (p) { return [{ and: [p.ana, p.bob] }, p.eve]; } },
    { id: "group", glyph: "{ }", name: "group", say: "eve with anyone in team (team = ana or bob)", arg: "{ and: [group([ana, bob]), eve] }", formula: function (p, m) { return { and: [m.group([p.ana, p.bob]), p.eve] }; } }
  ];
  var CSS = "@keyframes aops-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-5px)}40%{transform:translateX(5px)}60%{transform:translateX(-3px)}80%{transform:translateX(3px)}}" +
    "@keyframes aops-in{from{transform:scale(.97);opacity:.6}to{transform:none;opacity:1}}" +
    ".aops-shake{animation:aops-shake .45s ease}.aops svg *{transition:stroke .3s ease,fill .3s ease,opacity .3s ease,transform .35s ease}" +
    ".aops-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:12px 0 6px}" +
    ".aops-card{border:1.5px solid " + DIV + ";border-radius:12px;padding:10px 12px;transition:border-color .35s,background .35s,opacity .35s;font-size:.86rem}" +
    ".aops-card.ok{border-color:" + OK + ";background:color-mix(in srgb," + OK + " 9%,transparent);animation:aops-in .35s ease}" +
    ".aops-card.no{opacity:.75}" +
    ".aops-key{font:600 12.5px " + MONO + ";padding:4px 12px;border-radius:999px;border:1px solid " + DIV + ";background:transparent;color:inherit;cursor:pointer}" +
    ".aops-key[aria-pressed=true]{border-color:" + P + ";background:color-mix(in srgb," + P + " 14%,transparent)}";
  function code(src) { return h("code", { className: "me-code", style: { fontFamily: MONO, fontSize: 12.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" } },
    root.MeSyntax ? root.MeSyntax.render(h, src) : src); }
  // one .me and one P-256 key per name, made once per page
  var people = {};
  function person(ME, name) {
    if (!people[name]) people[name] = (async function () {
      var pair = await ME.generateP256KeyPair(), identityHash = new ME(name)[Symbol.for("me.identity")].hash;
      return { name: name, id: { identityHash: identityHash, publicKey: await ME.exportP256PublicKey(pair.publicKey) }, key: { identityHash: identityHash, privateKey: pair.privateKey } };
    })();
    return people[name];
  }
  function cleanName(s) { return String(s || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 16); }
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
    var yn = React.useState(""), youRaw = yn[0], setYouRaw = yn[1];
    var yd = React.useState(""), you = yd[0], setYou = yd[1];   // the name settles 400 ms after typing stops: one .me per name, not per keystroke
    React.useEffect(function () { var t = setTimeout(function () { setYou(cleanName(youRaw)); }, 400); return function () { clearTimeout(t); }; }, [youRaw]);
    var yi = React.useState(false), youIn = yi[0], setYouIn = yi[1];
    var st = React.useState(null), state = st[0], setState = st[1];
    var hs = React.useState({}), held = hs[0], setHeld = hs[1];
    var gv = React.useState(null), gverdict = gv[0], setGverdict = gv[1];
    var run = React.useRef(0), shake = React.useRef(0);
    React.useEffect(function () { if (!document.getElementById("aops-css")) { var s = document.createElement("style"); s.id = "aops-css"; s.textContent = CSS; document.head.appendChild(s); } }, []);
    var youOk = you && BASE.indexOf(you) < 0;
    // seal for the chosen audience, store it in ana's .me, then every person reads it with their own key
    React.useEffect(function () {
      if (!root.MeKernel || !root.MeKernel.module) return;
      var id = ++run.current;
      (async function () {
        var ME = await root.MeKernel.load(), m = await root.MeKernel.module(), names = BASE.concat(youOk ? [you] : []), p = {}, byHash = {};
        for (var i = 0; i < names.length; i++) { var x = await person(ME, names[i]); p[names[i]] = x.id; p[names[i] + "Key"] = x.key; byHash[x.id.identityHash] = names[i]; }
        var formula = op.formula(p, m); if (youOk && youIn) formula = [formula, p[you]];
        var anaMe = new ME("ana"), t0 = performance.now();
        anaMe.plans.trip(await ME.sealAudience(VALUE, formula));
        var sealed = anaMe("plans.trip"), reads = {};
        for (var j = 0; j < names.length; j++) {
          try { reads[names[j]] = { ok: true, text: await ME.openAudience(sealed, [p[names[j] + "Key"]]) }; }
          catch (e) { reads[names[j]] = { ok: false, text: String(e && e.message || e) }; }
        }
        var coalitions = m.canonicalize(formula).coalitions.map(function (c) { return c.map(function (x) { return byHash[x]; }).sort(); }), together = [];
        for (var k = 0; k < coalitions.length; k++) if (coalitions[k].length > 1) {
          try { together.push({ who: coalitions[k], ok: true, text: await ME.openAudience(sealed, coalitions[k].map(function (n) { return p[n + "Key"]; })) }); }
          catch (e) { together.push({ who: coalitions[k], ok: false, text: String(e && e.message || e) }); }
        }
        if (id !== run.current) return;
        setState({ names: names, reads: reads, together: together, sealed: sealed, p: p, tree: named(sealed.tree, byHash), ms: performance.now() - t0, memories: anaMe.memories.length });
      })().catch(function (e) { if (id === run.current) setState({ error: String(e && e.message || e) }); });
    }, [op.id, youOk ? you : "", youIn]);
    // the folded graph: open with the keys toggled there
    var heldKey = (state && state.names || []).filter(function (n) { return held[n]; }).join("+");
    React.useEffect(function () {
      if (!state || !state.sealed) return;
      var keys = state.names.filter(function (n) { return held[n]; }).map(function (n) { return state.p[n + "Key"]; });
      root.MeKernel.load().then(function (ME) { return ME.openAudience(state.sealed, keys); })
        .then(function (v) { shake.current++; setGverdict({ ok: true, text: JSON.stringify(v) }); }, function (e) { shake.current++; setGverdict({ ok: false, text: String(e && e.message || e) }); });
    }, [state, heldKey]);

    var chip = function (o) {
      var on = o.id === op.id;
      return h("button", { key: o.id, type: "button", onClick: function () { setSel(o.id); setHeld({}); setGverdict(null); }, "aria-pressed": on, title: o.name,
        style: { display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 3, minWidth: 64, padding: "7px 8px 6px", borderRadius: 10, cursor: "pointer",
          background: on ? "color-mix(in srgb, " + OPC + " 16%, transparent)" : "transparent",
          border: "1px solid color-mix(in srgb, " + OPC + " " + (on ? 90 : 40) + "%, transparent)", color: "inherit", font: "inherit" } },
        h("span", { style: { font: "800 20px/1 " + MONO, color: OPC } }, o.glyph),
        h("span", { style: { fontSize: 10.5, letterSpacing: ".04em", opacity: .8, whiteSpace: "nowrap" } }, o.name));
    };
    var card = function (n, isYou) {
      var r = state && state.reads && state.reads[n], hash = people[n] && state && state.p[n] ? state.p[n].identityHash : "";
      return h("div", { key: n + (r ? (r.ok ? "1" : "0") : ""), className: "aops-card" + (r ? (r.ok ? " ok" : " no") : "") },
        h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 6 } },
          h("strong", { style: { fontFamily: MONO } }, n + ".me"), isYou ? h("span", { style: { fontSize: 11, color: TX2 } }, "you") : null),
        h("div", { style: { font: "10.5px " + MONO, color: TX2, marginTop: 2 } }, hash ? "id " + hash.slice(0, 8) + "…" : "…"),
        h("div", { style: { font: "11.5px " + MONO, marginTop: 8, color: TX2 } }, 'reads ana.me("plans.trip")'),
        h("div", { style: { marginTop: 3, font: "600 13px " + MONO, color: !r ? TX2 : r.ok ? OK : ERR, overflowWrap: "anywhere" } },
          !r ? "…" : r.ok ? "→ \"" + r.text + "\"" : "→ ✗ can't open"),
        r && !r.ok ? h("div", { style: { fontSize: 11, color: TX2, marginTop: 2 } }, r.text) : null);
    };
    var sentence = op.say + (youOk && youIn ? ", or " + you : "");
    var line = 'ana.plans.trip(await ME.sealAudience("' + VALUE + '", ' + (youOk && youIn ? "[" + op.arg + ", " + you + "]" : op.arg) + "));";
    var L = state && state.tree ? layout(state.tree, op.ghost) : null;
    var heldMap = {}; (state && state.names || []).forEach(function (n) { heldMap[n] = !!held[n]; });
    return h("div", { className: "aops", "data-audience-ops": op.id, style: { margin: "4px 0 18px" } },
      h("div", { role: "group", "aria-label": "audience operators", style: { display: "flex", flexWrap: "wrap", gap: 8 } }, OPS.map(chip)),
      h("div", { style: { marginTop: 10, fontSize: "1rem" } }, "ana shares ", h("b", null, "\"" + VALUE + "\""), " with: ", h("b", { style: { color: OPC } }, sentence)),
      state && state.error ? h("div", { style: { color: ERR, font: "12px " + MONO, marginTop: 8 } }, "Kernel error: " + state.error) : null,
      h("div", { className: "aops-cards" },
        BASE.map(function (n) { return card(n, false); }).concat(youOk ? [card(you, true)] : [
          h("div", { key: "you-empty", className: "aops-card", style: { borderStyle: "dashed" } },
            h("strong", { style: { fontFamily: MONO } }, "you.me"),
            h("div", { style: { fontSize: 12, color: TX2, marginTop: 6 } }, "Type your name below to read as yourself."))])),
      state && state.together && state.together.length ? h("div", { style: { margin: "2px 0 6px", font: "12.5px/1.7 " + MONO } },
        state.together.map(function (t, i) { return h("div", { key: i, style: { color: t.ok ? OK : ERR } }, t.who.join(" + ") + ", together → " + (t.ok ? "\"" + t.text + "\"" : "✗ " + t.text)); })) : null,
      h("div", { style: { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", margin: "8px 0" } },
        h("input", { type: "text", value: youRaw, placeholder: "your name", "aria-label": "your name", onChange: function (e) { setYouRaw(e.target.value); },
          style: { font: "13px " + MONO, padding: "5px 10px", borderRadius: 8, border: "1px solid " + DIV, background: "transparent", color: "inherit", width: 150 } }),
        h("button", { type: "button", className: "aops-key", disabled: !youOk, "aria-pressed": !!(youOk && youIn), onClick: function () { setYouIn(!youIn); },
          style: { opacity: youOk ? 1 : .5 } }, youOk && youIn ? "✓ " + you + " is in the audience" : "+ add me to the audience"),
        cleanName(youRaw) && BASE.indexOf(cleanName(youRaw)) >= 0 ? h("span", { style: { fontSize: 12, color: TX2 } }, "pick a name other than ana, bob or eve") : null),
      h("pre", { style: { margin: "6px 0 0", padding: "8px 10px", borderRadius: 8, border: "1px solid " + DIV, overflowX: "auto" } },
        code('const ana = new ME("ana");\n' + line + '\nawait ME.openAudience(ana("plans.trip"), [bobKey]);   // each person, with their own key')),
      state && state.ms != null ? h("div", { style: { font: "11px " + MONO, color: TX2, marginTop: 4 } },
        "audience id " + state.sealed.audience.slice(0, 10) + "… · ana.me holds it as " + state.memories + " memory · " + state.ms.toFixed(1) + " ms") : null,
      h("details", { style: { marginTop: 8 } },
        h("summary", { style: { cursor: "pointer", font: "12.5px " + MONO, opacity: .85 } }, "How it is sealed"),
        h("div", { style: { fontSize: ".86rem", margin: "8px 0 2px", color: TX2 } }, "The envelope's own tree. Pick whose keys you hold: satisfied leaves and nodes light up, and the lock opens or refuses."),
        L ? h(Graph, { L: L, held: heldMap, verdict: gverdict, shakeKey: shake.current }) : null,
        h("div", { style: { display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", margin: "4px 0 6px" } },
          (state && state.names || []).map(function (n) { return h("button", { key: n, type: "button", className: "aops-key", "aria-pressed": !!held[n],
            onClick: function () { var o = Object.assign({}, held); o[n] = !o[n]; setHeld(o); } }, (held[n] ? "🔑 " : "+ ") + n); })),
        gverdict ? h("div", { style: { textAlign: "center", font: "12.5px " + MONO, color: gverdict.ok ? OK : ERR } },
          "openAudience(sealed, " + (heldKey ? "keys of " + heldKey.split("+").join(", ") : "no keys") + ") → " + (gverdict.ok ? "✓ " : "✗ ") + gverdict.text) : null));
  }
  root.LandingLive = root.LandingLive || {};
  root.LandingLive.AudienceOps = AudienceOps;
})(window);

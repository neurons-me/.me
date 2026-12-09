/*! audience-ops 4.0.0 · who can read a sealed value, user by user, on claimed namespaces · MIT · neurons.me
 * Mounted by landing-gui.js from <div data-live="AudienceOps"> (window.LandingLive.AudienceOps) on docs/Audiences.md.
 * Every person is a user: new ME(handle, secret) with a local claim on <handle>.cleaker.me made by the kernel's own
 * me.prove({ rootNamespace, challenge }), where the challenge carries the SHA-256 of that user's P-256 encryption key.
 * Your .me keeps each member as me.users.<handle>.claim / .encryptionKey, but only after the claim verifies
 * (ME.verifyEd25519Signature, and the key matches the claimed fingerprint). The value lives in YOUR namespace,
 * me.plans.trip, sealed with ME.sealAudience for the chosen audience plus you: what lives in a namespace is always
 * readable by the namespace's owner (the widget adds you; the kernel itself seals exactly the formula it is given).
 * Each card opens me("plans.trip") with that user's own key via ME.openAudience; coalitions that open only together get
 * their own line. "How it is sealed" folds the envelope's own tree. Claims here are local: signed in this browser,
 * no cleaker witness; secrets are random per page and never shown or stored.
 * Checked on this.me 5.0.0 in Node (2026-12-09): claims verify, a swapped encryption key fails the claim, and
 * [{ and: [ana, bob] }, owner] opens for the owner and ana + bob only.
 */
(function (root) {
  var React = root.React; if (!React) return;
  var h = React.createElement;
  var MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  var OPC = "var(--me-syn-operator, var(--mui-palette-primary-main, #58a6ff))";
  var P = "var(--mui-palette-primary-main, #58a6ff)", OK = "var(--mui-palette-success-main, #2e9d6e)", ERR = "var(--mui-palette-error-main, #e5534b)";
  var TX2 = "var(--mui-palette-text-secondary, #8b949e)", DIV = "var(--mui-palette-divider, rgba(128,128,128,.35))", PAPER = "var(--mui-palette-background-paper, #111)";
  var ROOT = "cleaker.me", BASE = ["ana", "bob", "eve"], VALUE = "Oaxaca, Friday", STEP = 260;
  var OPS = [
    { id: "or", glyph: "∪", name: "OR", say: "@ana or @bob", arg: "[ana, bob]", formula: function (p) { return [p.ana, p.bob]; } },
    { id: "and", glyph: "∩", name: "AND", say: "@ana and @bob, only together", arg: "{ and: [ana, bob] }", formula: function (p) { return { and: [p.ana, p.bob] }; } },
    { id: "minus", glyph: "\\", name: "minus", say: "everyone but @eve", arg: "minus([ana, bob, eve], eve)", ghost: "eve", formula: function (p, m) { return m.minus([p.ana, p.bob, p.eve], p.eve); } },
    { id: "nest", glyph: "( )", name: "nesting", say: "@ana and @bob together, or @eve alone", arg: "[{ and: [ana, bob] }, eve]", formula: function (p) { return [{ and: [p.ana, p.bob] }, p.eve]; } },
    { id: "group", glyph: "{ }", name: "group", say: "@eve with anyone in team (team = @ana or @bob)", arg: "{ and: [group([ana, bob]), eve] }", formula: function (p, m) { return { and: [m.group([p.ana, p.bob]), p.eve] }; } }
  ];
  var CSS = "@keyframes aops-shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-5px)}40%{transform:translateX(5px)}60%{transform:translateX(-3px)}80%{transform:translateX(3px)}}" +
    "@keyframes aops-in{from{transform:scale(.97);opacity:.6}to{transform:none;opacity:1}}" +
    ".aops-shake{animation:aops-shake .45s ease}.aops svg *{transition:stroke .3s ease,fill .3s ease,opacity .3s ease,transform .35s ease}" +
    ".aops-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:12px 0 6px}" +
    ".aops-card{border:1.5px solid " + DIV + ";border-radius:12px;padding:10px 12px;transition:border-color .35s,background .35s,opacity .35s;font-size:.86rem}" +
    ".aops-card.ok{border-color:" + OK + ";background:color-mix(in srgb," + OK + " 9%,transparent);animation:aops-in .35s ease}" +
    ".aops-card.no{opacity:.75}" +
    ".aops-key{font:600 12.5px " + MONO + ";padding:4px 12px;border-radius:999px;border:1px solid " + DIV + ";background:transparent;color:inherit;cursor:pointer}" +
    ".aops-key[aria-pressed=true]{border-color:" + P + ";background:color-mix(in srgb," + P + " 14%,transparent)}";
  function code(src) { return h("code", { className: "me-code", style: { fontFamily: MONO, fontSize: 12.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" } },
    root.MeSyntax ? root.MeSyntax.render(h, src) : src); }
  function rand() { return Array.from(crypto.getRandomValues(new Uint8Array(16)), function (b) { return b.toString(16).padStart(2, "0"); }).join(""); }
  async function sha256(s) { var d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(d), function (b) { return b.toString(16).padStart(2, "0"); }).join(""); }
  function cleanName(s) { return String(s || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 16); }
  // a user: their own .me, a P-256 encryption key, and a claim on <handle>.cleaker.me binding the key's fingerprint
  var users = {};
  function user(ME, m, handle) {
    if (!users[handle]) users[handle] = (async function () {
      var me = new ME(handle, rand()), pair = await ME.generateP256KeyPair(), encryptionKey = await ME.exportP256PublicKey(pair.publicKey);
      var claim = await me.prove({ rootNamespace: ROOT, challenge: "encryptionKey:" + await sha256(m.normalizeProofMessage(encryptionKey)) });
      me.profile.encryptionKey(encryptionKey);
      return { handle: handle, me: me, claim: claim, encryptionKey: encryptionKey, key: { identityHash: claim.identityHash, privateKey: pair.privateKey } };
    })();
    return users[handle];
  }
  // what a sealer checks before keeping someone in me.users: the signature, and that the key is the one claimed
  async function verifyClaim(ME, m, claim, encryptionKey) {
    var sig = await ME.verifyEd25519Signature(claim.publicKey, claim.message, claim.signature), msg = JSON.parse(claim.message);
    var key = msg.challenge === "encryptionKey:" + await sha256(m.normalizeProofMessage(encryptionKey));
    return { ok: sig && key && msg.namespace === claim.namespace && msg.identityHash === claim.identityHash, sig: sig, key: key };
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
    var sel = React.useState("and"), op = OPS.filter(function (o) { return o.id === sel[0]; })[0], setSel = sel[1];
    var yn = React.useState("you"), youRaw = yn[0], setYouRaw = yn[1];
    var yd = React.useState("you"), you = yd[0], setYou = yd[1];   // settles 400 ms after typing stops: one .me per name, not per keystroke
    React.useEffect(function () { var t = setTimeout(function () { var c = cleanName(youRaw); if (c && BASE.indexOf(c) < 0) setYou(c); }, 400); return function () { clearTimeout(t); }; }, [youRaw]);
    var st = React.useState(null), state = st[0], setState = st[1];
    var hs = React.useState({}), held = hs[0], setHeld = hs[1];
    var gv = React.useState(null), gverdict = gv[0], setGverdict = gv[1];
    var run = React.useRef(0), shake = React.useRef(0);
    React.useEffect(function () { if (!document.getElementById("aops-css")) { var s = document.createElement("style"); s.id = "aops-css"; s.textContent = CSS; document.head.appendChild(s); } }, []);
    React.useEffect(function () {
      if (!root.MeKernel || !root.MeKernel.module) return;
      var id = ++run.current;
      (async function () {
        var ME = await root.MeKernel.load(), m = await root.MeKernel.module(), t0 = performance.now();
        var owner = await user(ME, m, you), members = {}, checks = {}, byHash = {};
        byHash[owner.claim.identityHash] = you;
        checks[you] = await verifyClaim(ME, m, owner.claim, owner.encryptionKey);
        // each member's claim is verified, then kept in YOUR .me as me.users.<handle>
        for (var i = 0; i < BASE.length; i++) {
          var u = await user(ME, m, BASE[i]), v = await verifyClaim(ME, m, u.claim, u.encryptionKey);
          checks[u.handle] = v; if (!v.ok) continue;
          owner.me.users[u.handle].claim(u.claim); owner.me.users[u.handle].encryptionKey(u.encryptionKey);
          var kept = owner.me("users." + u.handle + ".claim");
          members[u.handle] = { identityHash: kept.identityHash, publicKey: owner.me("users." + u.handle + ".encryptionKey") };
          byHash[kept.identityHash] = u.handle;
        }
        var self = { identityHash: owner.claim.identityHash, publicKey: owner.encryptionKey };
        var formula = [op.formula(members, m), self];          // + the namespace owner
        owner.me.plans.trip(await ME.sealAudience(VALUE, formula));
        var sealed = owner.me("plans.trip"), names = [you].concat(BASE), reads = {}, keys = {};
        for (var j = 0; j < names.length; j++) {
          var w = await user(ME, m, names[j]); keys[names[j]] = w.key;
          try { reads[names[j]] = { ok: true, text: await ME.openAudience(sealed, [w.key]) }; }
          catch (e) { reads[names[j]] = { ok: false, text: String(e && e.message || e) }; }
        }
        var together = [], coalitions = m.canonicalize(formula).coalitions.map(function (c) { return c.map(function (x) { return byHash[x]; }).sort(); });
        for (var k = 0; k < coalitions.length; k++) if (coalitions[k].length > 1) {
          try { together.push({ who: coalitions[k], ok: true, text: await ME.openAudience(sealed, coalitions[k].map(function (n) { return keys[n]; })) }); }
          catch (e) { together.push({ who: coalitions[k], ok: false, text: String(e && e.message || e) }); }
        }
        if (id !== run.current) return;
        var hashes = {}; names.forEach(function (n) { hashes[n] = keys[n].identityHash; });
        setState({ names: names, reads: reads, together: together, sealed: sealed, keys: keys, checks: checks, hashes: hashes, tree: named(sealed.tree, byHash), ms: performance.now() - t0 });
      })().catch(function (e) { if (id === run.current) setState({ error: String(e && e.message || e) }); });
    }, [op.id, you]);
    var heldKey = (state && state.names || []).filter(function (n) { return held[n]; }).join("+");
    React.useEffect(function () {
      if (!state || !state.sealed) return;
      var ks = state.names.filter(function (n) { return held[n]; }).map(function (n) { return state.keys[n]; });
      root.MeKernel.load().then(function (ME) { return ME.openAudience(state.sealed, ks); })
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
    var card = function (n) {
      var r = state && state.reads && state.reads[n], c = state && state.checks && state.checks[n], hash = state && state.hashes ? state.hashes[n] : "", isOwner = n === you;
      return h("div", { key: n + (r ? (r.ok ? "1" : "0") : ""), className: "aops-card" + (r ? (r.ok ? " ok" : " no") : "") },
        h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 6 } },
          h("strong", { style: { fontFamily: MONO } }, "@" + n), h("span", { style: { fontSize: 11, color: TX2 } }, isOwner ? "you · owner" : "member")),
        h("div", { style: { font: "10.5px " + MONO, color: TX2, marginTop: 2 } }, n + "." + ROOT),
        h("div", { style: { font: "10.5px " + MONO, marginTop: 4, color: !c ? TX2 : c.ok ? OK : ERR } },
          !c ? "claim …" : c.ok ? "claim ✓ id " + hash.slice(0, 8) + "… · key ✓" : "claim ✗ " + (!c.sig ? "signature" : "key mismatch")),
        h("div", { style: { font: "11.5px " + MONO, marginTop: 8, color: TX2 } }, "opens @" + you + "/plans.trip"),
        h("div", { style: { marginTop: 3, font: "600 13px " + MONO, color: !r ? TX2 : r.ok ? OK : ERR, overflowWrap: "anywhere" } },
          !r ? "…" : r.ok ? "→ \"" + r.text + "\"" : "→ ✗ can't open"),
        r && !r.ok ? h("div", { style: { fontSize: 11, color: TX2, marginTop: 2 } }, r.text) : null);
    };
    var src = 'const me = new ME("' + you + '", secret);   // claim: me.prove({ rootNamespace: "' + ROOT + '", challenge: <key fingerprint> })\n' +
      "me.users.ana.claim(anaClaim); me.users.ana.encryptionKey(anaKey);   // kept only if the claim verifies (same for bob, eve)\n" +
      'me.plans.trip(await ME.sealAudience("' + VALUE + '", [' + op.arg + ", me]));   // + me: the owner of the namespace\n" +
      'await ME.openAudience(me("plans.trip"), [anaKey]);   // each user, with their own key';
    var L = state && state.tree ? layout(state.tree, op.ghost) : null;
    var heldMap = {}; (state && state.names || []).forEach(function (n) { heldMap[n] = !!held[n]; });
    var bad = cleanName(youRaw) && BASE.indexOf(cleanName(youRaw)) >= 0;
    return h("div", { className: "aops", "data-audience-ops": op.id, style: { margin: "4px 0 18px" } },
      h("div", { role: "group", "aria-label": "audience operators", style: { display: "flex", flexWrap: "wrap", gap: 8 } }, OPS.map(chip)),
      h("div", { style: { marginTop: 10, fontSize: "1rem" } },
        h("b", { style: { fontFamily: MONO } }, "@" + you), " shares ", h("b", null, "\"" + VALUE + "\""), " with ", h("b", { style: { color: OPC } }, op.say),
        h("span", { style: { color: TX2 } }, " (and keeps reading it: it lives in @" + you + ")")),
      state && state.error ? h("div", { style: { color: ERR, font: "12px " + MONO, marginTop: 8 } }, "Kernel error: " + state.error) : null,
      h("div", { className: "aops-cards" }, [you].concat(BASE).map(card)),
      state && state.together && state.together.length ? h("div", { style: { margin: "2px 0 6px", font: "12.5px/1.7 " + MONO } },
        state.together.map(function (t, i) { return h("div", { key: i, style: { color: t.ok ? OK : ERR } }, t.who.map(function (n) { return "@" + n; }).join(" + ") + ", together → " + (t.ok ? "\"" + t.text + "\"" : "✗ " + t.text)); })) : null,
      h("div", { style: { display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", margin: "8px 0" } },
        h("span", { style: { font: "12.5px " + MONO, color: TX2 } }, "you are @"),
        h("input", { type: "text", value: youRaw, placeholder: "your handle", "aria-label": "your handle", onChange: function (e) { setYouRaw(e.target.value); },
          style: { font: "13px " + MONO, padding: "5px 10px", borderRadius: 8, border: "1px solid " + DIV, background: "transparent", color: "inherit", width: 140 } }),
        h("span", { style: { font: "12.5px " + MONO, color: TX2 } }, "." + ROOT),
        bad ? h("span", { style: { fontSize: 12, color: ERR } }, "@" + cleanName(youRaw) + " is already claimed here") : null),
      h("pre", { style: { margin: "6px 0 0", padding: "8px 10px", borderRadius: 8, border: "1px solid " + DIV, overflowX: "auto" } }, code(src)),
      state && state.ms != null ? h("div", { style: { font: "11px " + MONO, color: TX2, marginTop: 4 } },
        "local claims, signed in this browser, no cleaker witness · audience id " + state.sealed.audience.slice(0, 10) + "… · " + state.ms.toFixed(1) + " ms") : null,
      h("details", { style: { marginTop: 8 } },
        h("summary", { style: { cursor: "pointer", font: "12.5px " + MONO, opacity: .85 } }, "How it is sealed"),
        h("div", { style: { fontSize: ".86rem", margin: "8px 0 2px", color: TX2 } }, "The envelope's own tree. Pick whose keys you hold: satisfied leaves and nodes light up, and the lock opens or refuses."),
        L ? h(Graph, { L: L, held: heldMap, verdict: gverdict, shakeKey: shake.current }) : null,
        h("div", { style: { display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", margin: "4px 0 6px" } },
          (state && state.names || []).map(function (n) { return h("button", { key: n, type: "button", className: "aops-key", "aria-pressed": !!held[n],
            onClick: function () { var o = Object.assign({}, held); o[n] = !o[n]; setHeld(o); } }, (held[n] ? "🔑 @" : "+ @") + n); })),
        gverdict ? h("div", { style: { textAlign: "center", font: "12.5px " + MONO, color: gverdict.ok ? OK : ERR } },
          "openAudience(sealed, " + (heldKey ? "keys of " + heldKey.split("+").map(function (n) { return "@" + n; }).join(", ") : "no keys") + ") → " + (gverdict.ok ? "✓ " : "✗ ") + gverdict.text) : null));
  }
  root.LandingLive = root.LandingLive || {};
  root.LandingLive.AudienceOps = AudienceOps;
})(window);

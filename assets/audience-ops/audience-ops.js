/*! audience-ops · the audience operators of .me, proved on the kernel · MIT · neurons.me
 * Mounted by landing-gui.js from <div data-live="AudienceOps"> (window.LandingLive.AudienceOps) on docs/Audiences.md.
 * One chip per operator (OR, AND, minus, nesting, group). Picking one shows its line of code and what it means; "Prove it"
 * seals one value to that audience with the real this.me (window.MeKernel: sealAudience, openAudience, minus, group,
 * canonicalize; sha256-checked) and then tries to open it with every set of held keys, showing the kernel's answer for each.
 * Parties: ana, bob and eve. Each identityHash is new ME(name)'s; each P-256 key pair is random, made once per page.
 * Every case and its result were checked on this.me 5.0.0 in Node (2026-12-08).
 */
(function (root) {
  var React = root.React; if (!React) return;
  var h = React.createElement;
  var MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  var OPC = "var(--me-syn-operator, var(--mui-palette-primary-main, #58a6ff))";
  var OK = "var(--mui-palette-success-main, #2e9d6e)", ERR = "var(--mui-palette-error-main, #e5534b)", DIV = "var(--mui-palette-divider, rgba(128,128,128,.35))";
  var NAMES = ["ana", "bob", "eve"];
  var HOLDERS = [["ana"], ["bob"], ["eve"], ["ana", "bob"], ["ana", "eve"], ["bob", "eve"], ["ana", "bob", "eve"]];
  var SETUP = ['const plan = "the plan";', "const [ana, bob, eve] = parties;   // identityHash of new ME(name) + a P-256 key each"];
  var OPS = [
    { id: "or", glyph: "∪", name: "OR", line: "const sealed = await ME.sealAudience(plan, [ana, bob]);",
      formula: function (p, m) { return [p.ana, p.bob]; },
      means: "Any one member opens it. One content key encrypts the value, and that key is wrapped once for each member.",
      proves: "ana alone opens, bob alone opens, eve gets the kernel's refusal." },
    { id: "and", glyph: "∩", name: "AND", line: "const sealed = await ME.sealAudience(plan, { and: [ana, bob] });",
      formula: function (p, m) { return { and: [p.ana, p.bob] }; },
      means: "Only the whole coalition opens it. The content key is split into XOR shares, one per member; every share is needed.",
      proves: "Neither ana nor bob opens alone; the two keys together do." },
    { id: "minus", glyph: "\\", name: "minus", line: "const sealed = await ME.sealAudience(plan, minus([ana, bob, eve], eve));",
      formula: function (p, m) { return m.minus([p.ana, p.bob, p.eve], p.eve); }, same: function (p) { return [p.ana, p.bob]; },
      means: "Everyone in the audience except one, resolved when sealing. Removing someone later means sealing again with a new key: a key already read cannot be un-read.",
      proves: "eve is out, and the result is not \"a list minus eve\": it is the same audience as ana ∪ bob, with the same id." },
    { id: "nest", glyph: "( )", name: "nesting", line: "const sealed = await ME.sealAudience(plan, [{ and: [ana, bob] }, eve]);",
      formula: function (p, m) { return [{ and: [p.ana, p.bob] }, p.eve]; },
      means: "Operators nest: here, ana and bob together, or eve alone. The audience is the set of coalitions that can open it.",
      proves: "eve opens alone; ana or bob alone do not; ana with bob does." },
    { id: "group", glyph: "{ }", name: "group", line: "const team = group([ana, bob]);\nconst sealed = await ME.sealAudience(plan, { and: [team, eve] });",
      formula: function (p, m) { return { and: [m.group([p.ana, p.bob]), p.eve] }; },
      means: "A group is an audience used as a value: team is ana ∪ bob, and it can sit inside another formula. Here: eve together with anyone in team.",
      proves: "eve needs a team member: eve + ana or eve + bob opens; ana + bob without eve does not." }
  ];
  function code(src) { return h("code", { className: "me-code", style: { fontFamily: MONO, fontSize: 12.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" } },
    root.MeSyntax ? root.MeSyntax.render(h, src) : src); }
  var partiesP = null;
  function parties(ME) {
    if (!partiesP) partiesP = (async function () {
      var ID = Symbol.for("me.identity"), out = {};
      for (var i = 0; i < NAMES.length; i++) {
        var n = NAMES[i], pair = await ME.generateP256KeyPair(), identityHash = new ME(n)[ID].hash;
        out[n] = { identityHash: identityHash, publicKey: await ME.exportP256PublicKey(pair.publicKey) };
        out[n + "Key"] = { identityHash: identityHash, privateKey: pair.privateKey };
      }
      return out;
    })();
    return partiesP;
  }

  function AudienceOps() {
    var sel = React.useState("or"), op = OPS.filter(function (o) { return o.id === sel[0]; })[0], setSel = sel[1];
    var pr = React.useState(null), proof = pr[0], setProof = pr[1];
    var pick = function (id) { setSel(id); setProof(null); };

    function prove() {
      if (!root.MeKernel || !root.MeKernel.module) return;
      var cur = op; setProof({ running: true, id: cur.id });
      Promise.all([root.MeKernel.load(), root.MeKernel.module()]).then(async function (r) {
        var ME = r[0], m = r[1], p = await parties(ME), t0 = performance.now();
        var byHash = {}; NAMES.forEach(function (n) { byHash[p[n].identityHash] = n; });
        var formula = cur.formula(p, m);
        var coalitions = m.canonicalize(formula).coalitions.map(function (c) { return c.map(function (x) { return byHash[x]; }).sort().join(" + "); }).sort();
        var sealed = await ME.sealAudience("the plan", formula), rows = [];
        for (var i = 0; i < HOLDERS.length; i++) {
          var hs = HOLDERS[i];
          try { var v = await ME.openAudience(sealed, hs.map(function (n) { return p[n + "Key"]; })); rows.push({ who: hs.join(" + "), ok: true, text: JSON.stringify(v) }); }
          catch (e) { rows.push({ who: hs.join(" + "), ok: false, text: String(e && e.message || e) }); }
        }
        var same = cur.same ? m.audienceId(cur.same(p)) === sealed.audience : null;
        setProof({ id: cur.id, coalitions: coalitions, audience: sealed.audience, tree: Object.keys(sealed.tree)[0], rows: rows, same: same, ms: performance.now() - t0 });
      }).catch(function (e) { setProof({ id: cur.id, error: String(e && e.message || e) }); });
    }

    var chip = function (o) {
      var on = o.id === op.id;
      return h("button", { key: o.id, type: "button", onClick: function () { pick(o.id); }, "aria-pressed": on, title: o.name,
        style: { display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 3, minWidth: 64, padding: "7px 8px 6px", borderRadius: 10, cursor: "pointer",
          background: on ? "color-mix(in srgb, " + OPC + " 16%, transparent)" : "transparent",
          border: "1px solid color-mix(in srgb, " + OPC + " " + (on ? 90 : 40) + "%, transparent)", color: "inherit", font: "inherit" } },
        h("span", { style: { font: "800 20px/1 " + MONO, color: OPC } }, o.glyph),
        h("span", { style: { fontSize: 10.5, letterSpacing: ".04em", opacity: .8, whiteSpace: "nowrap" } }, o.name));
    };
    var mine = proof && proof.id === op.id ? proof : null;
    return h("div", { "data-audience-ops": op.id, style: { margin: "4px 0 18px" } },
      h("div", { role: "group", "aria-label": "audience operators", style: { display: "flex", flexWrap: "wrap", gap: 8 } }, OPS.map(chip)),
      h("div", { style: { marginTop: 10, padding: "10px 12px", borderRadius: 10, border: "1px solid color-mix(in srgb, " + OPC + " 40%, transparent)", background: "color-mix(in srgb, " + OPC + " 6%, transparent)" } },
        h("div", { style: { display: "flex", alignItems: "baseline", gap: 10 } },
          h("span", { style: { font: "800 26px/1 " + MONO, color: OPC } }, op.glyph),
          h("strong", { style: { fontSize: ".95rem" } }, op.name)),
        h("div", { style: { marginTop: 6, fontSize: ".88rem", lineHeight: 1.55 } }, op.means),
        h("pre", { style: { margin: "10px 0 0", padding: "8px 10px", borderRadius: 8, border: "1px solid " + DIV, overflowX: "auto" } }, code(SETUP.join("\n") + "\n" + op.line)),
        h("div", { style: { marginTop: 10 } },
          h("button", { type: "button", onClick: prove, disabled: !!(proof && proof.running),
            style: { font: "600 11px/1 " + MONO, padding: "5px 9px", borderRadius: 6, cursor: "pointer", color: "var(--mui-palette-primary-main, #58a6ff)",
              background: "var(--mui-palette-background-paper, transparent)", border: "1px solid color-mix(in srgb, var(--mui-palette-primary-main, #58a6ff) 45%, transparent)" } },
            mine && mine.running ? "Running…" : "▶ Prove it on the kernel")),
        mine && !mine.running && h("div", { style: { marginTop: 8, font: "12px/1.6 " + MONO } },
          mine.error ? h("div", { style: { color: ERR } }, "Kernel error: " + mine.error) : [
            h("div", { key: "a" }, "audience = { " + mine.coalitions.join(" | ") + " }  ", h("span", { style: { opacity: .65 } }, "id " + mine.audience.slice(0, 10) + "… · tree " + mine.tree)),
            mine.same !== null ? h("div", { key: "s", style: { color: mine.same ? OK : ERR } }, "audienceId(minus(…)) === audienceId([ana, bob]) → " + mine.same) : null,
            h("div", { key: "h", style: { marginTop: 6, opacity: .7 } }, "openAudience(sealed, keys held by …)"),
            mine.rows.map(function (r, i) {
              return h("div", { key: i, style: { display: "flex", gap: 10, flexWrap: "wrap" } },
                h("span", { style: { minWidth: 120 } }, r.who),
                h("span", { style: { color: r.ok ? OK : ERR, overflowWrap: "anywhere" } }, (r.ok ? "✓ " : "✗ ") + r.text));
            }),
            h("div", { key: "p", style: { marginTop: 6, fontFamily: "system-ui, sans-serif", fontSize: ".86rem" } }, op.proves),
            h("div", { key: "t", style: { marginTop: 2, opacity: .6 } }, mine.ms.toFixed(1) + " ms")
          ])));
  }
  root.LandingLive = root.LandingLive || {};
  root.LandingLive.AudienceOps = AudienceOps;
})(window);

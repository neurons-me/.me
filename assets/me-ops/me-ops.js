/*! me-ops · the .me landing's operator legend · MIT · neurons.me
 * Mounted by landing-gui.js from <div data-live="MeOps"> (window.LandingLive.MeOps), inside the "me.whatever(what) operators"
 * card of index.md. One chip per operator in that card's snippet; picking one (the chip, or the operator itself in the code)
 * highlights it in the code, says what it means, and "Prove it" runs the card's snippet plus a few lines on the real kernel
 * (window.MeKernel: this.me 5.0.0, sha256-checked) so the claim is a result, not a sentence.
 * Every probe and its result were checked on this.me 5.0.0 in Node (2026-12-08); keep SNIPPET in sync with index.md.
 */
(function (root) {
  var React = root.React; if (!React) return;
  var h = React.createElement;
  var MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  var OPC = "var(--me-syn-operator, var(--mui-palette-primary-main, #58a6ff))";
  var DOCS = "https://neurons-me.github.io/.me/docs/";
  // the writes of the card's snippet (index.md); each probe runs on a fresh new ME() after these
  var SNIPPET = ['me["@"]("jabellae")', 'me.wallet["_"]("wallet-key")', 'me.wallet.balance(120)', 'me.users.ana.age(22)',
    'me.friends.ana["->"]("users.ana")', 'me.users["[i]"]["="]("isAdult", "age >= 18")'];
  var OPS = [
    { id: "at", tok: '["@"]', glyph: "@", name: "identity", kind: "operator",
      means: "Who this namespace is. The name is normalized and recorded at the root; a name that is not valid is refused.",
      here: 'me["@"]("jabellae")', fresh: true,
      probe: ['me["@"]("Jabellae")', "me.inspect({ last: 1 }).memories[0].operator", "me.inspect({ last: 1 }).memories[0].value"],
      proves: "Recorded as an \"@\" memory, and \"Jabellae\" is stored normalized.",
      href: DOCS + "Axioms.html#a1--identity-normalization-", link: "Axiom A1" },
    { id: "secret", tok: '["_"]', glyph: "_", name: "secret", kind: "operator",
      means: "Everything written under this path is encrypted with a key derived from the secret. Without the key the branch does not exist: a read gives undefined, not \"forbidden\".",
      here: 'me.wallet["_"]("wallet-key")',
      probe: ['me("wallet.balance")', 'me.as(null)("wallet.balance")', 'me("wallet")'],
      proves: "You read 120 with the key; the public view gets undefined, and the scope root itself never shows.",
      href: DOCS + "Axioms.html#a2--path-bound-secret-scopes-_", link: "Axiom A2" },
    { id: "ptr", tok: '["->"]', glyph: "->", name: "link", kind: "operator",
      means: "A link, not a copy. It is stored as { __ptr } and followed when you read through it, so it always shows the current value.",
      here: 'me.friends.ana["->"]("users.ana")',
      probe: ['me("friends.ana")', "me.users.ana.age(15)", 'me("friends.ana.isAdult")'],
      proves: "Change users.ana and friends.ana sees it: there was never a second copy.",
      href: DOCS + "Pointer-Composition.html", link: "Pointer Composition" },
    { id: "def", tok: '["="]', glyph: "=", name: "rule", kind: "operator",
      means: "A rule, not a value. The kernel keeps the expression and recomputes it when an input changes; me.explain says which inputs.",
      here: 'me.users["[i]"]["="]("isAdult", "age >= 18")',
      probe: ['me.explain("users.ana.isAdult").expr', 'me.explain("users.ana.isAdult").meta.dependsOn', "me.users.ana.age(15)", 'me("users.ana.isAdult")'],
      proves: "The answer carries its own reason, and moves when its input does.",
      href: DOCS + "Explain.html", link: "me.explain" },
    { id: "each", tok: '["[i]"]', glyph: "[i]", name: "every member", kind: "selector",
      means: "A selector, not an operator: every member of the collection. A rule written on users[\"[i]\"] holds for each user, including the ones added later.",
      here: 'me.users["[i]"]["="]("isAdult", "age >= 18")',
      probe: ["me.users.luis.age(30)", 'me("users.luis.isAdult")'],
      proves: "luis did not exist when the rule was written, and he has isAdult anyway.",
      href: DOCS + "Syntax.html#selectors-", link: "Selectors" }
  ];
  var BY_TOK = {}; OPS.forEach(function (o) { BY_TOK[o.tok] = o; });
  var READ = /^\s*me(\(|\.explain\(|\.inspect\(|\.as\()/;
  function show(v) { if (v === undefined) return "undefined"; try { return JSON.stringify(v); } catch (e) { return String(v); } }
  function code(src) { return h("code", { className: "me-code", style: { fontFamily: MONO, fontSize: 12.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" } },
    root.MeSyntax ? root.MeSyntax.render(h, src) : src); }

  // one stylesheet: operator tokens in a tagged card are clickable; the picked one is boxed
  function css() {
    if (document.getElementById("me-ops-css")) return;
    var s = document.createElement("style"); s.id = "me-ops-css";
    s.textContent = "[data-me-ops] .mes-op[data-op]{cursor:pointer;border-radius:4px;transition:background .15s,box-shadow .15s}" +
      "[data-me-ops] .mes-op[data-op]:hover{background:color-mix(in srgb," + OPC + " 14%,transparent)}" +
      OPS.map(function (o) { return "[data-me-ops=\"" + o.id + "\"] .mes-op[data-op=\"" + o.id + "\"]{background:color-mix(in srgb," + OPC + " 24%,transparent);box-shadow:0 0 0 1.5px " + OPC + "}"; }).join("");
    document.head.appendChild(s);
  }

  function MeOps() {
    var ref = React.useRef(null);
    var sel = React.useState(null), op = sel[0] ? OPS.filter(function (o) { return o.id === sel[0]; })[0] : null, setSel = sel[1];
    var pr = React.useState(null), proof = pr[0], setProof = pr[1];
    var pick = React.useCallback(function (id) { setSel(function (cur) { return cur === id ? null : id; }); setProof(null); }, []);

    // tag the card's operator tokens (again whenever the Run block re-renders) and listen for clicks on them
    React.useEffect(function () {
      css();
      var card = ref.current && ref.current.closest("section"); if (!card) return;
      var tag = function () { card.querySelectorAll(".mes-op").forEach(function (t) { var o = BY_TOK[t.textContent];
        if (o && t.getAttribute("data-op") !== o.id) { t.setAttribute("data-op", o.id); t.setAttribute("title", o.glyph + " " + o.name + ": click to explain"); } }); };
      tag();
      var mo = new MutationObserver(tag); mo.observe(card, { childList: true, subtree: true });
      var click = function (e) { var t = e.target.closest && e.target.closest(".mes-op[data-op]"); if (t && card.contains(t) && !ref.current.contains(t)) pick(t.getAttribute("data-op")); };
      card.addEventListener("click", click);
      return function () { mo.disconnect(); card.removeEventListener("click", click); card.removeAttribute("data-me-ops"); };
    }, [pick]);
    React.useEffect(function () {
      var card = ref.current && ref.current.closest("section"); if (!card) return;
      if (op) card.setAttribute("data-me-ops", op.id); else card.removeAttribute("data-me-ops");
    }, [op]);

    function prove() {
      if (!op || !root.MeKernel) return;
      setProof({ running: true });
      root.MeKernel.load().then(function (ME) {
        var me = new ME(), out = [];
        (op.fresh ? [] : SNIPPET).forEach(function (l) { new Function("me", l + ";")(me); });
        op.probe.forEach(function (l) {
          try { if (READ.test(l)) out.push({ src: l, value: show(new Function("me", "return (" + l + ");")(me)) }); else { new Function("me", l + ";")(me); out.push({ src: l, write: true }); } }
          catch (e) { out.push({ src: l, error: String(e && e.message || e) }); }
        });
        setProof({ id: op.id, out: out });
      }, function (e) { setProof({ error: String(e && e.message || e) }); });
    }

    var chip = function (o) {
      var on = op && op.id === o.id;
      return h("button", { key: o.id, type: "button", onClick: function () { pick(o.id); }, "aria-pressed": on, title: o.name,
        style: { display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 3, minWidth: 58, padding: "7px 8px 6px", borderRadius: 10, cursor: "pointer",
          background: on ? "color-mix(in srgb, " + OPC + " 16%, transparent)" : "transparent",
          border: "1px solid color-mix(in srgb, " + OPC + " " + (on ? 90 : 40) + "%, transparent)", color: "inherit", font: "inherit" } },
        h("span", { style: { font: "800 20px/1 " + MONO, color: OPC } }, o.glyph),
        h("span", { style: { fontSize: 10.5, letterSpacing: ".04em", opacity: .8, whiteSpace: "nowrap" } }, o.name));
    };

    var mine = op && proof && (proof.running || proof.error || proof.id === op.id) ? proof : null;
    return h("div", { ref: ref, "data-me-ops-legend": "", style: { margin: "4px 0 12px" } },
      h("div", { role: "group", "aria-label": ".me operators", style: { display: "flex", flexWrap: "wrap", gap: 8 } }, OPS.map(chip)),
      !op ? h("div", { style: { marginTop: 8, fontSize: ".82rem", opacity: .75 } }, "Pick an operator, here or in the code, to see what it means and prove it on the kernel.")
      : h("div", { style: { marginTop: 10, padding: "10px 12px", borderRadius: 10, border: "1px solid color-mix(in srgb, " + OPC + " 40%, transparent)", background: "color-mix(in srgb, " + OPC + " 6%, transparent)" } },
          h("div", { style: { display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" } },
            h("span", { style: { font: "800 26px/1 " + MONO, color: OPC } }, op.glyph),
            h("strong", { style: { fontSize: ".95rem" } }, op.name),
            h("span", { style: { fontSize: ".72rem", textTransform: "uppercase", letterSpacing: ".08em", opacity: .65 } }, op.kind)),
          h("div", { style: { marginTop: 6, fontSize: ".88rem", lineHeight: 1.55 } }, op.means),
          h("div", { style: { marginTop: 8, fontSize: ".78rem", opacity: .7 } }, "In this code"),
          h("div", { style: { marginTop: 2 } }, code(op.here)),
          h("div", { style: { display: "flex", alignItems: "center", gap: 10, marginTop: 10, flexWrap: "wrap" } },
            h("button", { type: "button", onClick: prove, disabled: !!(proof && proof.running),
              style: { font: "600 11px/1 " + MONO, padding: "5px 9px", borderRadius: 6, cursor: "pointer", color: "var(--mui-palette-primary-main, #58a6ff)",
                background: "var(--mui-palette-background-paper, transparent)", border: "1px solid color-mix(in srgb, var(--mui-palette-primary-main, #58a6ff) 45%, transparent)" } },
              proof && proof.running ? "Running…" : "▶ Prove it"),
            h("a", { href: op.href, style: { fontSize: ".82rem", fontWeight: 700 } }, op.link + " →")),
          mine && h("div", { style: { marginTop: 8, font: "12px/1.6 " + MONO } },
            mine.error ? h("div", { style: { color: "var(--mui-palette-error-main, #e5534b)" } }, "Kernel not loaded: " + mine.error)
            : mine.out ? [h("div", { key: "k", style: { opacity: .7, fontFamily: "inherit" } }, (op.fresh ? "new ME(), this.me " : "the code above, then, on this.me ") + (root.MeKernel.KERNEL ? root.MeKernel.KERNEL.version : "5.0.0"))]
                .concat(mine.out.map(function (r, i) {
                  return h("div", { key: i, style: { display: "flex", flexWrap: "wrap", columnGap: 10 } }, code(r.src),
                    r.write ? null : h("span", { style: { color: r.error ? "var(--mui-palette-error-main, #e5534b)" : "var(--mui-palette-success-main, #2e9d6e)", overflowWrap: "anywhere" } }, "→ " + (r.error ? "error: " + r.error : r.value)));
                }), [h("div", { key: "p", style: { marginTop: 6, fontFamily: "system-ui, sans-serif", fontSize: ".86rem" } }, op.proves)])
            : null)));
  }
  root.LandingLive = root.LandingLive || {};
  root.LandingLive.MeOps = MeOps;
})(window);

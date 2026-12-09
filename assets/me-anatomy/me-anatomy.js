/*! me-anatomy · how me.whatever(what) becomes a path · MIT · neurons.me
 * Mounted by landing-gui.js from <div data-live="MeAnatomy"> (window.LandingLive.MeAnatomy) on docs/me-whatever-what.html.
 * Pick (or type) an expression; step through it token by token: each property access extends the path, an index is just
 * a segment, a call declares (or, at the root with one string, reads). "Run on the kernel" executes the exact text on a
 * fresh this.me 4.2.1 (window.MeKernel, sha256-checked) that already holds colony.ants.workers.1.carry = 3, and shows what
 * it returned and which memories it wrote, so every sentence here is checked by a result.
 * Facts used below were checked on this.me 4.2.1 in the browser (2026-12-08): property access writes 0 memories; a write
 * returns a proxy on the same path (a following .x(v) writes path.x); workers[1] and workers.1 read the same value;
 * carry() with no argument writes undefined; me.explain / me.inspect are kernel members; me("colony.ants") is undefined.
 */
(function (root) {
  var React = root.React; if (!React) return;
  var h = React.createElement;
  var MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  var ACC = "var(--mui-palette-primary-main, #58a6ff)";
  var OK = "var(--mui-palette-success-main, #2e9d6e)";
  var WARN = "var(--mui-palette-warning-main, #d29922)";
  var ERR = "var(--mui-palette-error-main, #e5534b)";
  var SETUP = "me.colony.ants.workers[1].carry(3)";
  // kernel members reachable as me.<name> (proxy.ts: a name that exists on the instance is that member, not a path)
  var MEMBERS = { explain: 1, inspect: 1, execute: 1, exportSnapshot: 1, hydrate: 1, setRecomputeMode: 1, getRecomputeMode: 1, prove: 1, learn: 1, toString: 1, constructor: 1, as: 1 };
  var PRESETS = [
    { label: "write", src: "me.colony.ants.workers[1].carry(3)" },
    { label: "read", src: 'me("colony.ants.workers.1.carry")' },
    { label: "same path", src: 'me("colony.ants.workers[1].carry")' },
    { label: "chain", src: "me.colony.ants.workers[1].carry(3).load(7)" },
    { label: "no argument", src: "me.colony.ants.workers[1].carry()", warn: true, note: "The 3 that was there is now undefined: the empty call overwrote it." },
    { label: "member", src: 'me.explain("colony.ants.workers.1.carry")' },
    { label: "branch", src: 'me("colony.ants")', note: "colony.ants holds children, not a value of its own, so the read is undefined. Read a leaf, or me.inspect() to see the tree." }
  ];

  // ── a tiny reader for the forms this page teaches: me  .name  [n]  ["n"]  (args) ──
  function parse(src) {
    var s = String(src || "").trim(), i = 0, toks = [];
    if (s.slice(0, 2) !== "me") return { error: "Start with me." };
    toks.push({ t: "me", kind: "root" }); i = 2;
    while (i < s.length) {
      var c = s[i], m;
      if (c === ".") {
        m = /^\.([A-Za-z_$][\w$]*)/.exec(s.slice(i)); if (!m) return { error: "A name must follow the dot.", toks: toks };
        toks.push({ t: m[0], kind: "name", name: m[1] }); i += m[0].length;
      } else if (c === "[") {
        m = /^\[\s*(?:(\d+)|"([^"\\]*)"|'([^'\\]*)')\s*\]/.exec(s.slice(i)); if (!m) return { error: "Use [1] or [\"name\"] here.", toks: toks };
        var seg = m[1] != null ? m[1] : (m[2] != null ? m[2] : m[3]);
        if (/^(?:@|_|__|->|=|~|\?|-|!|\[i\])$/.test(seg)) return { error: "Operators live on the Operators page; this one shows plain paths.", toks: toks };
        toks.push({ t: m[0], kind: "index", name: seg }); i += m[0].length;
      } else if (c === "(") {
        var depth = 0, j = i, q = null;
        for (; j < s.length; j++) {
          var d = s[j];
          if (q) { if (d === "\\") j++; else if (d === q) q = null; continue; }
          if (d === '"' || d === "'") q = d; else if (d === "(" || d === "[" || d === "{") depth++; else if (d === ")" || d === "]" || d === "}") { depth--; if (depth === 0) break; }
        }
        if (j >= s.length) return { error: "A ( is not closed.", toks: toks };
        var inner = s.slice(i + 1, j).trim(), args;
        try { args = inner ? new Function("return [" + inner + "];")() : []; } catch (e) { return { error: "The arguments are not plain values: " + inner, toks: toks }; }
        toks.push({ t: s.slice(i, j + 1), kind: "call", args: args, raw: inner }); i = j + 1;
      } else if (c === ";" || /\s/.test(c)) { i++; }
      else return { error: "Unexpected " + JSON.stringify(c) + ".", toks: toks };
    }
    return { toks: toks };
  }
  function lit(v) { try { return v === undefined ? "undefined" : JSON.stringify(v); } catch (e) { return String(v); } }
  function norm(p) { return String(p).replace(/\[(\d+)\]/g, ".$1").replace(/\["([^"]*)"\]/g, ".$1").replace(/^\./, ""); }

  // ── what each token does: the path before/after and one sentence ──
  function walk(toks) {
    var path = [], member = null, out = [], kind = "proxy";
    toks.forEach(function (tk, k) {
      var st = { k: k, before: path.slice() };
      if (tk.kind === "root") { st.say = "The root proxy. The path is empty; nothing is read or written yet."; }
      else if (tk.kind === "name") {
        if (!path.length && !member && MEMBERS[tk.name]) { member = tk.name; st.member = true; st.say = "\"" + tk.name + "\" exists on the kernel, so me." + tk.name + " is that member, not a path."; }
        else if (member) { st.say = "After a member, this is plain JavaScript, not a .me path."; }
        else { path.push(tk.name); st.say = "A property access extends the path. Still nothing is written."; }
      } else if (tk.kind === "index") {
        path.push(tk.name); st.say = "An index is just a segment: " + tk.t + " and ." + tk.name + " name the same path.";
      } else if (tk.kind === "call") {
        if (member) { st.say = "Calls the member me." + member + "(" + tk.raw + ")."; kind = "member"; st.op = "member"; }
        else if (!path.length) {
          if (tk.args.length === 1 && typeof tk.args[0] === "string") { st.read = norm(tk.args[0]); st.say = "At the root, one string is a read" + (st.read !== tk.args[0] ? ", and the brackets are normalized to " + st.read : "") + "."; kind = "read"; st.op = "read"; }
          else if (!tk.args.length) { st.say = "me() with nothing returns the root proxy."; }
          else { st.say = "Two strings at the root seed an identity (who + secret); anything else is a root postulate. Not what this page is about."; kind = "other"; st.op = "other"; }
        } else if (!tk.args.length) {
          st.say = "No argument is NOT a read: this writes undefined at " + path.join(".") + ". To read, use me(\"" + path.join(".") + "\")."; st.op = "write"; st.warn = true; st.value = undefined; kind = "write";
        } else {
          st.say = "The call declares: postulate(\"" + path.join(".") + "\", " + lit(tk.args[0]) + "). It returns a proxy on the same path, so a next segment continues from here."; st.op = "write"; st.value = tk.args[0]; kind = "write";
        }
      }
      st.after = path.slice(); st.member = st.member || !!member; out.push(st);
    });
    return { steps: out, path: path, kind: kind, member: member };
  }

  function code(src, style) { return h("code", { className: "me-code", style: Object.assign({ fontFamily: MONO, fontSize: 13 }, style || {}) }, root.MeSyntax ? root.MeSyntax.render(h, src) : src); }
  function chip(seg, i, fresh) {
    return h("span", { key: i, style: { display: "inline-block", padding: "2px 7px", borderRadius: 6, font: "600 12px/1.5 " + MONO,
      color: fresh ? ACC : "inherit", background: fresh ? "color-mix(in srgb, " + ACC + " 16%, transparent)" : "var(--mui-palette-action-hover, rgba(127,127,127,.08))",
      border: "1px solid color-mix(in srgb, " + ACC + " " + (fresh ? 70 : 20) + "%, transparent)" } }, JSON.stringify(seg));
  }
  var btn = function (label, on, extra) {
    return h("button", Object.assign({ type: "button", style: { font: "600 11px/1 " + MONO, padding: "5px 9px", borderRadius: 6, cursor: "pointer", color: ACC,
      background: "var(--mui-palette-background-paper, transparent)", border: "1px solid color-mix(in srgb, " + ACC + " 45%, transparent)" } }, extra || {}), label);
  };

  function MeAnatomy() {
    var a = React.useState(PRESETS[0].src), src = a[0], setSrc = a[1];
    var b = React.useState(0), step = b[0], setStep = b[1];
    var c = React.useState(false), playing = c[0], setPlaying = c[1];
    var d = React.useState(null), run = d[0], setRun = d[1];
    var parsed = React.useMemo(function () { return parse(src); }, [src]);
    var w = React.useMemo(function () { return parsed.toks ? walk(parsed.toks) : null; }, [parsed]);
    var preset = PRESETS.filter(function (p) { return p.src === src; })[0], note = preset && preset.note;
    var last = w ? w.steps.length - 1 : 0, cur = w && !parsed.error ? w.steps[Math.min(step, last)] : null;

    React.useEffect(function () { setStep(0); setRun(null); }, [src]);
    React.useEffect(function () {
      if (!playing) return;
      if (step >= last) { setPlaying(false); return; }
      var t = setTimeout(function () { setStep(function (n) { return n + 1; }); }, 900);
      return function () { clearTimeout(t); };
    }, [playing, step, last]);

    function exec() {
      if (!root.MeKernel || parsed.error) return;
      setRun({ running: true });
      root.MeKernel.load().then(function (ME) {
        var me = new ME(); new Function("me", SETUP + ";")(me);
        var n0 = me.inspect().memories.length, ret, err = null;
        try { ret = new Function("me", "return (" + src + ");")(me); } catch (e) { err = String(e && e.message || e); }
        var mems = me.inspect().memories.slice(n0).map(function (m) { return { path: m.path, value: m.value, op: m.operator }; });
        var shown = typeof ret === "function" ? (w && w.member ? "a function" : "a proxy on " + (w && w.path.length ? w.path.join(".") : "the root")) : lit(ret && ret.value !== undefined && w && w.member === "explain" ? ret.value : ret);
        if (w && w.member === "explain" && ret && typeof ret === "object") shown = "{ path: " + lit(ret.path) + ", value: " + lit(ret.value) + ", … }";
        setRun({ src: src, ret: shown, mems: mems, err: err });
      }, function (e) { setRun({ src: src, err: "Kernel not loaded: " + (e && e.message || e) }); });
    }

    var box = { marginTop: 10, padding: "10px 12px", borderRadius: 10, border: "1px solid color-mix(in srgb, " + ACC + " 35%, transparent)", background: "color-mix(in srgb, " + ACC + " 5%, transparent)" };
    return h("div", { "data-me-anatomy": "", style: { margin: "6px 0 16px" } },
      h("div", { style: { fontSize: ".82rem", opacity: .75, marginBottom: 6 } }, "Anatomy of a call: pick one, or type your own, and step through it."),
      h("div", { role: "group", "aria-label": "examples", style: { display: "flex", flexWrap: "wrap", gap: 6 } },
        PRESETS.map(function (p) {
          var on = p.src === src;
          return h("button", { key: p.label, type: "button", "aria-pressed": on, onClick: function () { setSrc(p.src); },
            style: { font: "600 11.5px/1 " + MONO, padding: "6px 9px", borderRadius: 999, cursor: "pointer", color: on ? (p.warn ? WARN : ACC) : "inherit",
              background: on ? "color-mix(in srgb, " + (p.warn ? WARN : ACC) + " 14%, transparent)" : "transparent",
              border: "1px solid color-mix(in srgb, " + (p.warn ? WARN : ACC) + " " + (on ? 80 : 30) + "%, transparent)" } }, p.label);
        })),
      h("input", { value: src, onChange: function (e) { setSrc(e.target.value); }, spellCheck: false, "aria-label": "expression",
        style: { display: "block", width: "100%", boxSizing: "border-box", marginTop: 8, padding: "7px 10px", borderRadius: 8, font: "13px/1.4 " + MONO,
          color: "inherit", background: "var(--mui-palette-background-paper, transparent)", border: "1px solid var(--mui-palette-divider, rgba(127,127,127,.35))" } }),
      parsed.error ? h("div", { style: { marginTop: 8, fontSize: ".85rem", color: ERR } }, parsed.error) :
      h("div", { style: box },
        // the expression, token by token; the current token is boxed, the ones already read are full strength
        h("div", { style: { display: "flex", flexWrap: "wrap", alignItems: "center", rowGap: 4, font: "15px/1.6 " + MONO, overflowWrap: "anywhere" } },
          parsed.toks.map(function (tk, k) {
            var on = k === step, done = k < step;
            return h("button", { key: k, type: "button", onClick: function () { setPlaying(false); setStep(k); }, title: "step " + (k + 1),
              style: { font: "inherit", padding: "1px 2px", margin: 0, cursor: "pointer", border: 0, borderRadius: 5, color: "inherit", opacity: on || done ? 1 : .45,
                background: on ? "color-mix(in srgb, " + (cur && cur.warn ? WARN : ACC) + " 22%, transparent)" : "transparent",
                boxShadow: on ? "0 0 0 1.5px " + (cur && cur.warn ? WARN : ACC) : "none" } }, code(tk.t, { fontSize: "inherit", background: "none", padding: 0 }));
          })),
        h("div", { style: { display: "flex", alignItems: "center", gap: 8, marginTop: 8, flexWrap: "wrap" } },
          btn("◂", false, { onClick: function () { setPlaying(false); setStep(Math.max(0, step - 1)); }, disabled: step === 0, "aria-label": "previous step" }),
          btn(playing ? "❚❚ Pause" : step >= last ? "↺ Replay" : "▶ Play", false, { onClick: function () { if (step >= last) setStep(0); setPlaying(!playing || step >= last); } }),
          btn("▸", false, { onClick: function () { setPlaying(false); setStep(Math.min(last, step + 1)); }, disabled: step >= last, "aria-label": "next step" }),
          h("span", { style: { fontSize: ".75rem", opacity: .65 } }, "step " + (Math.min(step, last) + 1) + " / " + (last + 1))),
        cur && h("div", { style: { marginTop: 10 } },
          h("div", { style: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 5 } },
            h("span", { style: { fontSize: ".75rem", opacity: .7, minWidth: 40 } }, cur.member && !cur.after.length ? "member" : "path"),
            cur.member && !cur.after.length ? code("me." + (w.member || "")) :
            cur.after.length ? cur.after.map(function (sgm, i) { return chip(sgm, i, i >= cur.before.length); }) : h("span", { style: { font: "12px " + MONO, opacity: .7 } }, "[]"),
            cur.read != null && [h("span", { key: "a", style: { opacity: .6 } }, "read"), code('"' + cur.read + '"', { key: "b" })]),
          h("div", { style: { marginTop: 8, fontSize: ".9rem", lineHeight: 1.55, color: cur.warn ? WARN : "inherit" } }, cur.say)),
        h("div", { style: { display: "flex", alignItems: "center", gap: 10, marginTop: 12, flexWrap: "wrap" } },
          btn(run && run.running ? "Running…" : "▶ Run on the kernel", false, { onClick: exec, disabled: !!(run && run.running) }),
          h("span", { style: { fontSize: ".75rem", opacity: .65 } }, "fresh new ME() holding ", code(SETUP, { fontSize: 11.5 }))),
        run && !run.running && run.src === src && h("div", { style: { marginTop: 8, font: "12.5px/1.65 " + MONO } },
          run.err ? h("div", { style: { color: ERR } }, run.err) : [
            h("div", { key: "r", style: { display: "flex", flexWrap: "wrap", columnGap: 10 } }, h("span", { style: { opacity: .7 } }, "returned"), h("span", { style: { color: OK, overflowWrap: "anywhere" } }, run.ret)),
            h("div", { key: "m", style: { display: "flex", flexWrap: "wrap", columnGap: 10 } }, h("span", { style: { opacity: .7 } }, "memories written"),
              h("span", { style: { color: run.mems.length ? OK : "inherit" } }, run.mems.length ? "" : "0 — nothing was written")),
            run.mems.map(function (m, i) { return h("div", { key: i, style: { paddingLeft: 12, color: m.value === undefined ? WARN : OK, overflowWrap: "anywhere" } },
              "+ " + m.path + " = " + lit(m.value) + (m.op ? "  (" + m.op + ")" : "")); }),
            note ? h("div", { key: "n", style: { marginTop: 6, fontFamily: "system-ui, sans-serif", fontSize: ".86rem" } }, note) : null
          ])));
  }
  root.LandingLive = root.LandingLive || {};
  root.LandingLive.MeAnatomy = MeAnatomy;
})(window);

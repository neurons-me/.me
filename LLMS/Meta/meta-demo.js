/*! meta-demo · LLMS hackathon demo: sentence -> Meta Muse Spark ops -> validate -> dry-run -> confirm, on a real this.me · MIT · neurons.me
 * Mounted by landing-gui.js from <div data-live="MetaDemo"> (window.LandingLive.MetaDemo). validate/paths/kernel below are a
 * line-by-line port of LLMS/typescript/src/{paths,validate,kernel}.ts to browser JS; the kernel is this.me@4.2.1 (jsDelivr UMD).
 * Recorded mode replays the ops muse-spark-1.3 returned in eval run 2026-10-29 (demo-data.js, generated from LLMS/eval/results).
 * With .GUI's LLMS component (this.gui >= 4.3.0, window.GUI.LLMS) each proposal's code, graph and explain() render through it;
 * older this.gui builds keep the built-in renderer below.
 * Live mode calls https://api.meta.ai/v1/chat/completions from the browser with a key the visitor types (kept in localStorage, Service keys).
 */
(function (root) {
  var React = root.React; if (!React) return;
  var D = root.MetaDemoData || { recorded: [], examples: [], system: "" };
  var API = "https://api.meta.ai/v1/chat/completions", MODEL = "muse-spark-1.3";
  // kernel-only test conversation (no model): hand-written ops, run through the same validate -> dry-run -> Confirm as model replies.
  // Kept in sync with LLMS/typescript/tests/logic.test.ts, which asserts the values on this.me.
  var TEST_SRC = "test · kernel only, no model";
  var TESTS = { logic: { chip: "Test: full bill logic", turns: [
    { text: "Back at the café, Ana and Luis order 2 coffees at 45 each and 2 breads at 25 each.", ops: [
      { op: "set", path: "cafe.order.coffee.price", value: 45 }, { op: "set", path: "cafe.order.coffee.qty", value: 2 },
      { op: "set", path: "cafe.order.bread.price", value: 25 }, { op: "set", path: "cafe.order.bread.qty", value: 2 },
      { op: "set", path: "cafe.order.guests", value: ["Ana", "Luis"] }, { op: "set", path: "cafe.order.diners", value: 2 }] },
    { text: "The subtotal is coffee price times its quantity plus bread price times its quantity.", ops: [
      { op: "define", path: "cafe.order", name: "subtotal", expr: "coffee.price * coffee.qty + bread.price * bread.qty" }] },
    { text: "They get a 10% discount on the subtotal, and 16% tax applies to what's left.", ops: [
      { op: "define", path: "cafe.order", name: "discount", expr: "subtotal * 0.10" },
      { op: "define", path: "cafe.order", name: "taxed", expr: "(subtotal - discount) * 1.16" }] },
    { text: "Leave a 15% tip on the taxed amount; the total is taxed plus tip.", ops: [
      { op: "define", path: "cafe.order", name: "tip", expr: "taxed * 0.15" },
      { op: "define", path: "cafe.order", name: "total", expr: "taxed + tip" }] },
    { text: "Ana and Luis split the total evenly.", ops: [
      { op: "define", path: "cafe.order", name: "per_person", expr: "total / diners" }] },
    { text: "The bread price just went up to 30.", ops: [{ op: "set", path: "cafe.order.bread.price", value: 30 }] },
    { text: "What's the total now, and how much does each of them pay?", ops: [{ op: "query", paths: ["cafe.order.subtotal", "cafe.order.total", "cafe.order.per_person"] }] }] } };
  // the three moments, scripted (no model): what Muse's reply WOULD be is hand-written and labelled as such, never shown as Muse
  var SCRIPT_SRC = "test · scripted, no model";
  var SETUP20 = { text: "I run a small café. Coffee is 45 and bread is 20; the total is coffee plus bread.", ops: [
    { op: "set", path: "cafe.coffee.price", value: 45 }, { op: "set", path: "cafe.bread.price", value: 20 },
    { op: "define", path: "cafe", name: "total", expr: "coffee.price + bread.price" }] };
  TESTS.happy = { chip: "Test: happy path", turns: [
    { text: "I run a small café. Coffee is 45 and bread is 20.", ops: [{ op: "set", path: "cafe.coffee.price", value: 45 }, { op: "set", path: "cafe.bread.price", value: 20 }] },
    { text: "Bread goes up to 25, and the total is coffee plus bread.", src: SCRIPT_SRC, ops: [{ op: "set", path: "cafe.bread.price", value: 25 }, { op: "define", path: "cafe", name: "total", expr: "coffee.price + bread.price" }] }] };
  TESTS.drift = { chip: "Test: drift check", turns: [SETUP20,
    { text: "Bread goes up to 25.", ops: [{ op: "set", path: "cafe.bread.price", value: 25 }] },
    { text: "Quick, from memory: what's the order total?", src: SCRIPT_SRC, reply: "The order total is 65: coffee 45 + bread 20." }] };
  TESTS.reject = { chip: "Test: rejected op", turns: [
    { text: "I run a small café. Coffee is 45 and bread is 25; the total is coffee plus bread.", ops: [
      { op: "set", path: "cafe.coffee.price", value: 45 }, { op: "set", path: "cafe.bread.price", value: 25 },
      { op: "define", path: "cafe", name: "total", expr: "coffee.price + bread.price" }] },
    { text: "Make the total include the tip.", src: SCRIPT_SRC, ops: [{ op: "define", path: "cafe", name: "total", expr: "coffee.price + bread.price + tip" }] }] };
  var LOGIC = TESTS.logic; delete TESTS.logic; TESTS.logic = LOGIC; // the three moments first
  var CHIPS = ["e24", "e05", "e20", "e07", "e23"]; // removals last, so no chip undoes an earlier chip's result

  // ── paths.ts ──
  var NAME = /^[\p{L}_$][\p{L}\p{N}_$-]*$/u, SEG = /^([\p{L}_$][\p{L}\p{N}_$-]*)(\[(\d+|i)\])?$/u;
  var OPS_SEG = new Set(["_", "~", "@", "__", "->", "=", "?", "-", "+"]);
  function pathError(p, broadcast) {
    if (typeof p !== "string" || !p.length) return "path must be a non-empty string";
    if (p.length > 200) return "path is longer than 200 chars";
    var segs = p.split("."); if (segs.length > 16) return "path is deeper than 16 segments";
    for (var i = 0; i < segs.length; i++) { var s = segs[i];
      if (OPS_SEG.has(s)) return 'segment "' + s + '" is an operator, not a name';
      if (/^\d+$/.test(s)) continue;
      var m = s.match(SEG); if (!m) return 'segment "' + s + '" is not a valid name';
      if (m[3] === "i" && !broadcast) return "[i] is only allowed in a define path"; }
    return null;
  }
  var nameError = function (n) { return typeof n === "string" && NAME.test(n) && !OPS_SEG.has(n) ? null : '"' + String(n) + '" is not a valid name'; };
  var canon = function (p) { return p.split(".").reduce(function (a, s) { return /^\d+$/.test(s) && a ? a + "[" + s + "]" : a ? a + "." + s : s; }, ""); };
  var keys = function (p) { var o = []; p.split(".").forEach(function (s) { var m = s.match(/^(.*)\[(\d+)\]$/); if (m) o.push(m[1], m[2]); else o.push(s); }); return o; };

  // ── validate.ts ── (returns per-op errors too, for the pass/fail list)
  var FIELDS = { set: ["path", "value"], define: ["path", "name", "expr"], pointer: ["path", "target"], remove: ["path", "key"], secret: ["path"], noise: ["path"], identity: ["handle"], query: ["paths"] };
  // GUI.* paths drive this page's own chrome; only these, only these values (set / query)
  var GUI_ALLOW = { "GUI.window.layout.qr.corner": ["top-left", "top-right", "bottom-left", "bottom-right"] };
  function guiError(o) { var ps = [o.path, o.target].concat(o.paths || []).filter(function (p) { return typeof p === "string"; }), bad = null;
    ps.forEach(function (p) { if (bad || !/^GUI(\.|\[|$)/.test(p)) return; var c = canon(p);
      if (!GUI_ALLOW[c]) bad = '"' + p + '" is not a writable GUI path (allowed: ' + Object.keys(GUI_ALLOW).join(", ") + ")";
      else if (o.op === "set" && GUI_ALLOW[c].indexOf(o.value) < 0) bad = p + " must be one of " + GUI_ALLOW[c].join(", ");
      else if (o.op !== "set" && o.op !== "query") bad = p + " only accepts set / query"; });
    return bad; }
  var SECRETISH = /(pass(word)?|contrase(ñ|n)a|clave|secret|seed|semilla|pin|token|api[_-]?key|private[_-]?key|^key$)/i;
  var EXPR = /^[\p{L}\p{N}_$.\[\]\s+\-*/%()<>=!&|?:,'"]+$/u;
  var CONFIRM = ["secret", "noise", "identity", "remove"];
  function extractJson(t) { if (typeof t !== "string") throw new Error("model reply is not text"); t = t.trim();
    var f = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/); try { return JSON.parse(f ? f[1] : t); } catch (e) { throw new Error("model reply is not a JSON object"); } }
  function validateOps(obj) {
    var top = function (e) { return { ops: [], errors: [e], per: [] }; };
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) return top('reply must be an object {"ops":[...]}');
    var ks = Object.keys(obj); if (ks.length !== 1 || ks[0] !== "ops") return top('reply must have exactly one key "ops"');
    var list = obj.ops; if (!Array.isArray(list)) return top("ops must be an array");
    if (list.length > 64) return top("ops has more than 64 items");
    var errors = [], per = list.map(function (o, i) {
      var e = [], w = "ops[" + i + "]", push = function (x) { e.push(x); errors.push(x); };
      if (!o || typeof o !== "object" || Array.isArray(o)) { push(w + " must be an object"); return e; }
      var f = FIELDS[o.op]; if (!f) { push(w + ".op " + JSON.stringify(o.op) + " is not one of " + Object.keys(FIELDS).join(", ")); return e; }
      Object.keys(o).forEach(function (k) { if (k !== "op" && f.indexOf(k) < 0) push(w + " (" + o.op + ') has unknown key "' + k + '"'); });
      f.forEach(function (k) { if (!(k in o)) push(w + " (" + o.op + ') is missing "' + k + '"'); });
      var pe = function (p, n, b) { var x = pathError(p, b); if (x) push(w + "." + n + ": " + x); };
      switch (o.op) {
        case "set": pe(o.path, "path"); if (o.value === undefined) push(w + ".value is missing");
          if (typeof o.path === "string" && SECRETISH.test(o.path.split(".").pop() || "")) push(w + ': "' + o.path + '" looks like a secret value; never write secrets'); break;
        case "define": pe(o.path, "path", true); var ne = nameError(o.name); if (ne) push(w + ".name: " + ne);
          if (typeof o.expr !== "string" || !o.expr.trim() || o.expr.length > 300 || !EXPR.test(o.expr)) push(w + ".expr must be an arithmetic/comparison expression over paths");
          else if (/=>|function|\bnew\b|`/.test(o.expr)) push(w + ".expr must not contain code"); break;
        case "pointer": pe(o.path, "path"); pe(o.target, "target"); break;
        case "remove": pe(o.path, "path"); var ke = nameError(o.key); if (ke && !/^\d+$/.test(String(o.key))) push(w + ".key: " + ke); break;
        case "secret": case "noise": pe(o.path, "path"); break;
        case "identity": if (typeof o.handle !== "string" || !/^[a-z0-9][a-z0-9._-]{0,62}$/i.test(o.handle.replace(/^@/, ""))) push(w + ".handle must be a username"); break;
        case "query": if (!Array.isArray(o.paths) || !o.paths.length) push(w + ".paths must be a non-empty array"); else o.paths.forEach(function (p, j) { pe(p, "paths[" + j + "]"); }); break;
      }
      var ge = guiError(o); if (ge) push(w + ": " + ge);
      return e;
    });
    if (errors.length) return { ops: [], errors: errors, per: per };
    return { ops: list.map(function (o) { return o.op === "identity" ? Object.assign({}, o, { handle: o.handle.replace(/^@/, "").toLowerCase() }) : o; }), errors: [], per: per };
  }

  // validate.ts refErrors: every name a define reads must exist (state, or written earlier in the batch), resolved from the
  // define's path up to the root. Unknown -> rejected at "validated", before any kernel sees it.
  var EXPR_WORDS = { "true": 1, "false": 1, "null": 1, "undefined": 1, and: 1, or: 1, not: 1 };
  function exprRefs(expr) { var w = String(expr).replace(/"[^"]*"|'[^']*'/g, " ").match(/[\p{L}_$][\p{L}\p{N}_$]*(?:\[(?:\d+|i)\])?(?:\.[\p{L}_$][\p{L}\p{N}_$]*(?:\[(?:\d+|i)\])?|\.\d+)*/gu) || [];
    return w.filter(function (x, i) { return !EXPR_WORDS[x] && w.indexOf(x) === i; }); }
  function refErrors(ops, knownPaths) { var has = {}, errors = [];
    var addP = function (p) { var q = ""; canon(p).split(".").forEach(function (s) { q = q ? q + "." + s : s; has[q] = 1; has[q.replace(/\[\d+\]/g, "[i]")] = 1; var m = q.match(/^(.*)\[\d+\]$/); if (m) has[m[1]] = 1; }); };
    knownPaths.forEach(addP);
    ops.forEach(function (o, i) { if (o.op === "set" || o.op === "pointer") addP(o.path); if (o.op !== "define" || typeof o.expr !== "string") return;
      var base = canon(o.path).split(".");
      exprRefs(o.expr).forEach(function (r) { var rc = canon(r), tried = [], ok = false;
        for (var k = base.length; k >= 0 && !ok; k--) { var c = (k ? base.slice(0, k).join(".") + "." : "") + rc; tried.push(c); if (has[c] || has[c.replace(/\[\d+\]/g, "[i]")]) ok = true; }
        if (!ok) errors.push("ops[" + i + "].expr: unknown path \"" + r + "\" — nothing in the state is called that (looked for " + tried.join(", ") + "); nothing was written"); });
      addP(o.path + "." + o.name); });
    return errors; }

  // claim check: numbers a plain-text reply states, matched to the state path they talk about (by the words just before them),
  // compared with what the kernel holds now. entries: [{ path, value }] (current state, derived values included).
  var STOP = { the: 1, is: 1, are: 1, of: 1, a: 1, an: 1, and: 1, at: 1, to: 1, it: 1, its: 1, "for": 1, now: 1, order: 0 };
  function claimCheck(text, entries, claims) { var out = [], used = {};
    var num = entries.filter(function (e) { return typeof e.value === "number"; });
    if (Array.isArray(claims)) claims.forEach(function (c) { var e = num.filter(function (x) { return x.path === canon(String(c.path)); })[0]; if (e && typeof c.value === "number") { used[e.path] = 1; out.push({ path: e.path, claim: c.value, state: e.value, ok: Math.abs(c.value - e.value) < 1e-9 }); } });
    var t = String(text || ""), re = /(-?\d+(?:\.\d+)?)/g, m, last = 0;
    while ((m = re.exec(t))) { var win = t.slice(last, m.index).toLowerCase(), words = (win.match(/[\p{L}_]+/gu) || []).filter(function (w) { return !STOP[w]; }).slice(-4); last = m.index + m[0].length;
      if (!words.length) continue;
      var best = null, bs = 0;
      num.forEach(function (e) { var segs = keys(e.path).map(function (x) { return x.toLowerCase(); }), sc = 0;
        segs.forEach(function (sg, j) { if (j && words.indexOf(sg) >= 0) sc += 2 + words.lastIndexOf(sg) / 10; else if (!j && words.indexOf(sg) >= 0) sc += 0.5; });
        if (sc > bs || (sc === bs && best && e.path.length < best.path.length)) { bs = sc; best = e; } });
      if (best && bs >= 2 && !used[best.path]) { used[best.path] = 1; var v = +m[1]; out.push({ path: best.path, claim: v, state: best.value, ok: Math.abs(v - best.value) < 1e-9 }); } }
    return out; }

  // ── kernel.ts ──
  var isPlain = function (v) { return !!v && typeof v === "object" && !Array.isArray(v); };
  function flatten(s, pre) { pre = pre || ""; if (!isPlain(s)) return pre ? [[canon(pre), s]] : []; var o = [];
    Object.keys(s).forEach(function (k) { var v = s[k], p = pre ? pre + "." + k : k; if (isPlain(v) && Object.keys(v).length) o.push.apply(o, flatten(v, p)); else if (!isPlain(v)) o.push([canon(p), v]); }); return o; }
  var MeK = function () { var M = root.Me; return M && (M.default || M.ME || M); };
  function node(me, p) { var n = me; keys(p).forEach(function (k) { n = n[k]; }); return n; }
  function read(me, p) { try { return me(canon(p)); } catch (e) { return undefined; } }
  function newME(state) { var K = MeK(); if (typeof K !== "function") throw new Error("this.me kernel not loaded"); var me = new K(); flatten(state).forEach(function (x) { node(me, x[0])(x[1]); }); return me; }
  function applyOps(me, ops, o) { o = o || {}; var reads = {};
    ops.forEach(function (op) {
      if (!o.dryRun && CONFIRM.indexOf(op.op) >= 0 && o.confirm !== true) throw new Error("op " + op.op + " needs user confirmation");
      switch (op.op) {
        case "set": node(me, op.path)(op.value); break;
        case "define": node(me, op.path)["="](op.name, op.expr); break;
        case "pointer": node(me, op.path)["->"](canon(op.target)); break;
        case "remove": node(me, op.path)["-"](op.key); break;
        case "secret": case "noise": var k = o.dryRun ? "llms-me-dry-run-placeholder" : (o.secretKeys || {})[op.path];
          if (!k) throw new Error("op " + op.op + " on " + op.path + ": the user must type the key"); node(me, op.path)[op.op === "secret" ? "_" : "~"](k); break;
        case "identity": me["@"](op.handle); break;
        case "query": op.paths.forEach(function (p) { reads[canon(p)] = read(me, p); }); break;
      }
    }); return reads; }
  function touched(ops, known) { var out = new Set();
    ops.forEach(function (o) {
      if (o.op === "set" || o.op === "pointer") out.add(canon(o.path));
      else if (o.op === "remove") out.add(canon(o.path + "." + o.key));
      else if (o.op === "define") { var p = canon(o.path);
        if (p.indexOf("[i]") >= 0) { var pre = p.split("[i]")[0], idx = new Set();
          known.forEach(function (k) { if (k.indexOf(pre + "[") === 0) { var m = k.slice(pre.length).match(/^\[(\d+)\]/); if (m) idx.add(m[1]); } });
          idx.forEach(function (i) { out.add(p.replace("[i]", "[" + i + "]") + "." + o.name); });
        } else out.add(p + "." + o.name); }
    }); return Array.from(out); }
  function dryRun(state, ops) {
    var known = flatten(state).map(function (x) { return x[0]; }), before = newME(state), after = newME(state), errors = [], reads = {};
    try { reads = applyOps(after, ops, { dryRun: true }); } catch (e) { errors.push("kernel rejected the ops: " + e.message); }
    var diff = touched(ops, known).map(function (p) { return { path: p, before: read(before, p), after: read(after, p) }; });
    ops.forEach(function (o, i) { if (o.op !== "define") return; var ps = touched([o], known);
      if (!ps.length) errors.push("ops[" + i + "]: define on " + o.path + " matches no existing members");
      ps.forEach(function (p) { if (read(after, p) === undefined) errors.push("ops[" + i + "]: " + p + ' = "' + o.expr + '" evaluates to undefined (unknown name in expr?)'); }); });
    return { diff: diff, reads: reads, errors: errors, known: known };
  }

  // ── prompt.ts (live mode) ──
  function userMessage(i) { var lv = flatten(i.state).map(function (x) { return x[0] + " = " + JSON.stringify(x[1]); });
    return [i.speaker ? 'Speaker ("I"/"me"/"yo"): ' + i.speaker : "", "State:\n" + (lv.length ? lv.join("\n") : "(empty)"), "Text: " + i.text].filter(Boolean).join("\n"); }
  function buildMessages(i) { var m = [{ role: "system", content: D.system }];
    D.examples.forEach(function (ex) { m.push({ role: "user", content: userMessage(ex) }); m.push({ role: "assistant", content: JSON.stringify({ ops: ex.ops }) }); });
    m.push({ role: "user", content: userMessage(i) }); return m; }
  async function callMeta(key, messages) {
    var res = await fetch(API, { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify({ model: MODEL, messages: messages, temperature: 0 }) })
      .catch(function (e) { throw new Error("request failed (" + (e && e.name || "network") + ")"); });
    var j = await res.json().catch(function () { return {}; });
    if (!res.ok) throw new Error("Meta Model API " + res.status + ": " + ((j.error && (j.error.code || j.error.message)) || j.detail || "error"));
    var c = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if (typeof c !== "string") throw new Error("reply has no message content"); return c; }
  // parse.ts loop: reply -> validate -> dry-run; on errors send them back, up to 2 repairs
  async function liveParse(key, input, onTry) { var msgs = buildMessages(input), last = null;
    for (var a = 1; a <= 3; a++) { var reply = await callMeta(key, msgs), errs = [], obj = null;
      try { obj = extractJson(reply); var v = validateOps(obj); errs = v.errors; if (!errs.length) errs = dryRun(input.state, v.ops).errors; } catch (e) { errs = [e.message]; }
      last = { reply: reply, obj: obj, attempts: a, errors: errs }; onTry && onTry(last); if (!errs.length) return last;
      msgs.push({ role: "assistant", content: reply }); msgs.push({ role: "user", content: "Your reply was rejected:\n- " + errs.join("\n- ") + '\nReply again with ONLY the corrected JSON object {"ops":[...]}.' }); }
    return last; }

  // ── chat mode (live): the model decides. State in the message -> {"ops":[...]} (same schema); otherwise plain text. ──
  var CHAT = "\n\nCHAT MODE: you are also a normal assistant in a chat. If the user's message contains state to record (facts, values, rules, links, deletions) or asks to read recorded values, reply with ONLY the JSON object {\"ops\":[...]} as above. If it has nothing to record (a greeting, a general question, a request for an opinion), reply in plain conversational text, no JSON. Never mix the two.";
  CHAT += "\n\nThis page's own layout is .me state too: GUI.window.layout.qr.corner (one of \"top-left\", \"top-right\", \"bottom-left\", \"bottom-right\") places the corner QR; \"move the QR to the top right\" is {\"ops\":[{\"op\":\"set\",\"path\":\"GUI.window.layout.qr.corner\",\"value\":\"top-right\"}]}. No other GUI.* path is writable.";
  var FORCE = "\n\nThis message MUST be answered with ONLY the JSON object {\"ops\":[...]}.";
  function chatMessages(i, hist, force) { var m = [{ role: "system", content: D.system + CHAT + (force ? FORCE : "") }];
    D.examples.forEach(function (ex) { m.push({ role: "user", content: userMessage(ex) }); m.push({ role: "assistant", content: JSON.stringify({ ops: ex.ops }) }); });
    hist.slice(-6).forEach(function (t) { m.push({ role: t.role, content: t.content }); });
    m.push({ role: "user", content: userMessage(i) }); return m; }
  var looksJson = function (t) { t = String(t).trim(); return /^(```(json)?\s*)?\{/.test(t); };
  async function liveChat(key, input, hist, force, onTry, check) { var msgs = chatMessages(input, hist, force), last = null;
    for (var a = 1; a <= 3; a++) { var reply = await callMeta(key, msgs);
      if (!looksJson(reply) && !force) return { text: reply, attempts: a };
      var errs = [], obj = null;
      try { obj = extractJson(reply); var v = validateOps(obj); errs = v.errors; if (!errs.length) errs = check(v.ops); } catch (e) { errs = [e.message]; }
      last = { reply: reply, obj: obj, attempts: a, errors: errs }; onTry && onTry(last); if (!errs.length) return last;
      msgs.push({ role: "assistant", content: reply }); msgs.push({ role: "user", content: "Your reply was rejected:\n- " + errs.join("\n- ") + '\nReply again with ONLY the corrected JSON object {"ops":[...]}.' }); }
    return last; }

  // ── view ──
  var V = function (n, fb) { return "var(--mui-palette-" + n + ", " + fb + ")"; };
  var FG2 = V("text-secondary", "#8b949e"), GRID = V("divider", "rgba(127,127,127,.3)"), ACC = V("primary-main", "#4fd1c5");
  var OK = V("success-main", "#3fb950"), BAD = V("error-main", "#f85149"), WARN = V("warning-main", "#d29922");
  var SYN = function (r, fb) { return "var(--me-syn-" + r + ", " + fb + ")"; };
  var PATHC = SYN("path", "#79c0ff"), NUM = SYN("number", "#d29922"), DER = SYN("derived", "#a371f7");
  var mix = function (a, p, b) { return "color-mix(in srgb, " + a + " " + p + "%, " + (b || "transparent") + ")"; };
  var MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  var FG = V("text-primary", "currentColor");
  var BG = V("background-default", "#0d1117"), PAPER = V("background-paper", "#161b22");
  var CSS = ".mc{position:fixed;left:0;right:0;bottom:0;top:var(--mc-top,56px);z-index:20;display:flex;font-size:15px;line-height:1.5;background:" + BG + ";color:inherit}.mc *{box-sizing:border-box}" +
    "body.mc-on{overflow:hidden}" +
    ".mc-sb{width:300px;flex:0 0 300px;border-right:1px solid " + GRID + ";display:flex;flex-direction:column;min-height:0;background:" + mix(FG2, 4, BG) + ";transition:margin .2s}" +
    ".mc.shut .mc-sb{margin-left:-300px}" +
    ".mc-sbx{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:14px}" +
    ".mc-qr{display:flex;align-items:center;justify-content:center;width:56px;height:48px;min-width:56px;flex:0 0 auto;margin:0;padding:0;color:inherit;text-decoration:none;cursor:pointer;border-radius:0}.mc-qr:hover{background:" + mix(FG2, 12, "transparent") + "}.mc-qr:focus-visible{outline:2px solid " + ACC + ";outline-offset:-2px}" +
    ".mc-qrb{display:flex;transform-origin:center}.mc-qrf{font:700 12px/1 " + MONO + ";color:" + ACC + ";border:1.5px solid " + ACC + ";border-radius:50%;width:34px;height:34px;display:grid;place-items:center}" +
    ".mc-qrc{position:absolute;z-index:22}.mc-qrc.tr{top:0;right:0}.mc-qrc.br{bottom:0;right:0}.mc-qrc.bl{bottom:0;left:0}.mc-qrsb{display:flex}" +
    ".mc-qr.mc-qrt{width:34px;height:34px;min-width:34px;margin:0 0 0 6px;border-radius:50%;align-self:center}.mc-qr.mc-qrt:hover{background:transparent}" +
    ".mc.qr-tr .mc-top{padding-right:0}.mc.qr-br .mc-hint{padding-right:58px}" +
    ".mc-sb h4{margin:0 0 6px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:" + FG2 + ";font-weight:600}" +
    ".mc-cv{display:flex;flex-direction:column;gap:2px}.mc-cv button{font:inherit;font-size:13px;text-align:left;background:transparent;color:inherit;border:0;border-radius:8px;padding:6px 9px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mc-cv button:hover{background:" + mix(FG2, 10) + "}.mc-cv button.cur{background:" + mix(ACC, 16) + "}" +
    ".mc-wide{width:100%;text-align:left;border-radius:10px!important;padding:7px 12px!important}" +
    ".mc-kc{display:flex;gap:8px;align-items:center;font:inherit;font-size:13px;width:100%;background:transparent;color:" + FG2 + ";border:1px solid " + GRID + ";border-radius:10px;padding:7px 10px;cursor:pointer}.mc-kc svg{flex:none}.mc-kc.on{color:" + ACC + ";border-color:" + ACC + ";box-shadow:0 0 10px " + mix(ACC, 35) + "}" +
    ".mc-info{font-size:12.5px;color:" + FG2 + ";margin:0}" +
    ".mc-main{flex:1;min-width:0;display:flex;flex-direction:column;position:relative}" +
    ".mc-top{display:flex;align-items:center;gap:8px;padding:8px 14px;font-size:13px;color:" + FG2 + "}.mc-top b{color:inherit;font-weight:600}.mc-sp{flex:1}" +
    ".mc-ib{font:inherit;font-size:13px;background:transparent;color:inherit;border:1px solid " + GRID + ";border-radius:999px;padding:4px 10px;cursor:pointer}.mc-ib.on{border-color:" + ACC + ";color:" + ACC + "}.mc-tg{border:0;font-size:17px;padding:2px 8px}" +
    ".mc-pop{position:absolute;z-index:30;width:min(340px,calc(100vw - 20px));padding:14px;border-radius:12px;border:1px solid " + GRID + ";background:" + PAPER + ";box-shadow:0 8px 30px rgba(0,0,0,.25);font-size:13px}" +
    ".mc-log{flex:1;overflow-y:auto;padding:16px 14px}.mc-col{max-width:780px;margin:0 auto;display:flex;flex-direction:column;gap:14px}" +
    ".mc-m{max-width:88%;padding:9px 13px;border-radius:16px;white-space:pre-wrap;word-break:break-word;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}.mc-u{align-self:flex-end;background:" + mix(ACC, 18, BG) + ";border-bottom-right-radius:5px}" +
    ".mc-a{align-self:flex-start;max-width:100%;width:100%;padding:2px 2px}.mc-a .mc-tx{white-space:pre-wrap}" +
    ".mc-src{font:11px/1.4 " + MONO + ";color:" + FG2 + ";opacity:.8;margin:2px 0 6px}" +
    ".mc pre{margin:0;font:12.5px/1.6 " + MONO + ";white-space:pre-wrap;word-break:break-word}" +
    ".mc-code{padding:10px 12px;border-radius:10px;background:" + mix(FG2, 9) + "}" +
    ".mc-v{font-size:12.5px;margin:6px 0 0}.mc-ok{color:" + OK + "}.mc-bad{color:" + BAD + "}.mc-warn{color:" + WARN + "}.mc-note{font-size:12.5px;color:" + FG2 + ";margin:6px 0 0}" +
    ".mc-diff{font:12px/1.55 " + MONO + ";margin:6px 0 0;color:" + FG2 + "}.mc-p{color:" + PATHC + "}.mc-n{color:" + NUM + "}.mc-d{color:" + DER + "}.mc-del{text-decoration:line-through;opacity:.7}" +
    ".mc-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}" +
    ".mc-btn{font:600 13px/1 inherit;font-family:inherit;padding:8px 14px;border-radius:999px;border:1px solid " + ACC + ";background:" + mix(ACC, 20) + ";color:inherit;cursor:pointer}.mc-btn.ghost{background:transparent;border-color:" + GRID + "}.mc-btn:disabled{opacity:.45;cursor:default}" +
    ".mc-in{flex:1 1 200px;min-width:0;font:inherit;padding:8px 12px;border-radius:10px;border:1px solid " + GRID + ";background:transparent;color:inherit}" +
    ".mc-foot{padding:8px 14px 14px}.mc-foot>div,.mc-foot>p{max-width:780px;margin-left:auto;margin-right:auto}.mc-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px!important}" +
    ".mc-chip{font:inherit;font-size:12.5px;line-height:1.3;padding:5px 10px;border-radius:999px;border:1px solid " + GRID + ";background:transparent;color:inherit;cursor:pointer;text-align:left}.mc-chip:hover{border-color:" + ACC + "}" +
    ".mc-send{display:flex;gap:8px;align-items:flex-end;padding:6px;border:1px solid " + GRID + ";border-radius:24px;background:" + PAPER + "}.mc-send textarea{flex:1;min-width:0;resize:none;font:inherit;padding:8px 12px;border:0;outline:0;background:transparent;color:inherit;max-height:180px}" +
    ".mc-hint{font-size:11.5px;color:" + FG2 + ";margin-top:6px!important;padding:0 4px;opacity:.85}.mc-hint code{font-family:" + MONO + "}" +
    ".mc-g{margin-top:4px}.mc-g svg{display:block;width:100%;height:auto}.mc-g svg text{font-family:" + MONO + ";font-size:10.5px;fill:currentColor}" +
    ".mc-mini{margin:8px 0 0;border-radius:10px;border:1px solid " + GRID + ";position:relative}.mc-gv{height:150px;overflow:hidden;touch-action:none;cursor:grab;padding:4px}.mc-gv.drag{cursor:grabbing}.mc-mini.big .mc-gv{height:min(360px,55vh)}" +
    ".mc-gv svg{display:block;width:100%;height:100%;user-select:none}.mc-gv svg text{font-family:" + MONO + ";font-size:10.5px;fill:currentColor}" +
    ".mc-gb{position:absolute;top:4px;right:4px;display:flex;gap:4px}.mc-gbt{font:inherit;font-size:13px;line-height:1;width:26px;height:26px;border-radius:8px;border:1px solid " + GRID + ";background:" + PAPER + ";color:" + FG2 + ";cursor:pointer}.mc-gbt:hover,.mc-gbt.on{color:" + ACC + ";border-color:" + ACC + "}" +
    ".mc-xp{margin:8px 0;border:1px solid " + GRID + ";border-left:3px solid " + DER + ";border-radius:10px;background:" + PAPER + ";font-size:12.5px;overflow:hidden}" +
    ".mc-xph{display:flex;align-items:center;padding:5px 10px;border-bottom:1px solid " + GRID + ";font:600 11px/1.4 " + MONO + ";color:" + FG2 + "}.mc-xpt{font-size:10px;letter-spacing:.06em;text-transform:uppercase;opacity:.8}" +
    ".mc-xpr{display:flex;gap:10px;align-items:center;padding:4px 10px;font-family:" + MONO + ";border-radius:6px;cursor:pointer}.mc-xpr.on{background:" + mix(ACC, 18) + ";box-shadow:inset 0 0 0 1px " + ACC + "}" +
    ".mc-xpe{padding:0 10px 4px 22px;color:" + FG2 + ";font-family:" + MONO + "}.mc-xpe code{color:" + DER + "}.mc-xpi{border-top:1px dashed " + GRID + ";padding:3px 0}.mc-xpi .mc-xpr{padding-left:22px}" +
    ".mc-xps{font:600 10px/1 " + MONO + ";padding:3px 6px;border:1px solid;border-radius:999px;text-transform:uppercase;letter-spacing:.04em}" +
    ".mc-sc{border-left-color:" + OK + "}.mc-sc.bad{border-left-color:" + BAD + "}.mc-sc pre{padding:6px 10px;font:12px/1.6 " + MONO + "}.mc-sc .mc-sp{flex:1}.mc-sc .lh-ex pre{padding:0}" +
    ".mc-mx{padding:0 8px}.mc-mx:empty{display:none}.mc-mx .lh-ex{margin:0 0 8px}.mc-llms-code{margin:0}.mc-chk{color:" + OK + ";font-size:13px;cursor:help;margin:0 2px}.mc-llms-g{margin:8px 0 0}.mc-llms-g .llms-xp{margin:8px 0 0}" +
    // marking copied from the LLMS hero (llms-hero.js): words .lh-w, op tokens .lh-t, nodes, explain .lh-ex
    ".lh-w{cursor:pointer;border-radius:4px;padding:0 2px;margin:0 -2px;text-decoration:underline dotted " + mix(ACC, 55) + ";text-underline-offset:4px;transition:background .12s,color .12s}" +
    ".lh-w.on{background:" + mix(ACC, 22) + ";color:" + FG + ";text-decoration-color:" + ACC + "}.lh-w.rel{background:" + mix(ACC, 10) + "}" +
    ".lh-t[data-k]{cursor:pointer;border-radius:3px;transition:background .12s,box-shadow .12s}.lh-t.on{background:" + mix(ACC, 25) + ";box-shadow:0 0 0 1px " + ACC + "}.lh-t.rel{background:" + mix(ACC, 10) + "}" +
    ".mc-gn{cursor:pointer}.mc-gn .mc-c{fill:" + PAPER + ";stroke-width:1.2;transition:stroke-width .12s,fill .12s}.mc-gn text{font-weight:400;opacity:.85;transition:opacity .12s}" +
    ".mc-gn.on .mc-c{stroke:" + ACC + ";stroke-width:2.4;fill:" + mix(ACC, 35, PAPER) + "}.mc-gn.rel .mc-c{stroke-width:1.8}" +
    ".mc-gn.on text,.mc-gn.rel text{opacity:1;paint-order:stroke;stroke-linejoin:round;stroke-width:6px}.mc-gn.on text{fill:" + FG + ";stroke:" + mix(ACC, 38, BG) + "}.mc-gn.rel text{stroke:" + mix(ACC, 16, BG) + "}" +
    ".lh-ex{margin:8px 0 0}.lh-ex pre{margin:0;font:11px/1.55 " + MONO + ";color:" + FG2 + ";white-space:pre;overflow-x:auto}.lh-exp{color:" + PATHC + "}.lh-exv{color:" + NUM + "}.lh-exd{color:" + DER + ";font-weight:600}" +
    ".lh-exr[data-k]{cursor:pointer}.lh-exr.on .lh-exp,.lh-exr.on .lh-exv,.lh-exr.ch .lh-exp,.lh-exr.ch .lh-exv{color:" + ACC + ";font-weight:600}.lh-exa{color:" + ACC + "}.lh-exn{margin:6px 0 0;font-size:12px;color:" + FG2 + "}.lh-exn code{font-family:" + MONO + ";color:" + PATHC + "}" +
    ".lh-fade{animation:lh-fade .45s ease both}@keyframes lh-fade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.lh-fade{animation:none}}@media (max-width:480px){.lh-ex pre{font-size:10px}}" +
    ".mc-hl{animation:mchl 2.4s ease}@keyframes mchl{0%,40%{r:9;opacity:1}100%{r:6.5}}" +
    ".mc-ex{margin-top:10px;padding:9px 11px;border-radius:10px;border:1px dashed " + mix(DER, 50) + ";background:" + mix(DER, 6) + "}.mc-ex pre{font-size:11.5px;white-space:pre;overflow-x:auto}" +
    ".mc-bd{display:none}" +
    ".mc-sbx>*{min-width:0;max-width:100%}.mc-sb .mc-info,.mc-sb .mc-note,.mc-sb .lh-exn{white-space:normal;overflow-wrap:anywhere}.mc-sb pre,.mc-sb .lh-ex pre,.mc-sb .mc-ex pre{white-space:pre-wrap!important;overflow-wrap:anywhere;word-break:break-word;overflow-x:visible}.mc-sb .mc-xpr,.mc-sb .mc-xph{flex-wrap:wrap;min-width:0}.mc-sb .mc-xpr>*,.mc-sb .mc-xpe{min-width:0;overflow-wrap:anywhere;white-space:normal}.mc-sb .mc-xp{overflow:visible}" +
    ".mc-hero{margin:0 0 8px;padding:10px 12px;border-radius:12px;border:1px solid " + mix(DER, 55) + ";background:" + mix(DER, 8) + ";font-family:" + MONO + ";overflow-wrap:anywhere}.mc-hero:empty{display:none}.mc-hero .mc-hp{font-size:13px;color:" + PATHC + "}.mc-hero .mc-hv{display:block;font-size:30px;line-height:1.15;font-weight:700;color:" + DER + "}.mc-hero .mc-hk{display:block;font-size:10.5px;color:" + FG2 + ";margin-top:2px}" +
    "@media(max-width:860px){.mc-sb{position:absolute;top:0;bottom:0;left:0;z-index:25;width:86vw;max-width:320px;margin-left:0!important;transform:translateX(-102%);transition:transform .2s;background:" + PAPER + "}.mc.drw .mc-sb{transform:none}.mc.drw .mc-bd{display:block;position:absolute;inset:0;z-index:24;background:rgba(0,0,0,.4)}}" +
    ".mc-gh{display:flex;align-items:center;justify-content:space-between;gap:6px}.mc-gh h4{margin:0 0 6px}.mc-gxo{font:inherit;font-size:13px;line-height:1;width:24px;height:24px;margin:-4px 0 2px;border-radius:6px;border:1px solid " + GRID + ";background:transparent;color:inherit;cursor:pointer;opacity:.75}.mc-gxo:hover{opacity:1;border-color:" + ACC + "}" +
    ".mc-gm{position:fixed;inset:0;z-index:2147483000;font-size:15px;line-height:1.5;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);backdrop-filter:blur(2px)}.mc-gm[hidden]{display:none}" +
    ".mc-gmp{position:relative;width:min(1200px,94vw);height:90vh;display:flex;flex-direction:column;border-radius:14px;border:1px solid " + GRID + ";background:" + PAPER + ";box-shadow:0 20px 60px rgba(0,0,0,.4);overflow:hidden}" +
    ".mc-gmh{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid " + GRID + "}.mc-gmh b{font-size:13px;letter-spacing:.06em;text-transform:uppercase}.mc-gmh span{flex:1;font-size:12px;color:" + FG2 + "}" +
    ".mc-gmx{font:inherit;font-size:16px;width:32px;height:32px;border-radius:8px;border:1px solid " + GRID + ";background:transparent;color:inherit;cursor:pointer}.mc-gmx:hover{border-color:" + ACC + "}" +
    ".mc-gmb{flex:1;min-height:0;padding:8px;overflow:hidden}.mc-gmb svg text{font-size:13px}" +
    "@media(max-width:860px){.mc-gm{background:" + PAPER + "}.mc-gmp{width:100vw;height:100dvh;border-radius:0;border:0;box-shadow:none}}" +
    ".mc a{color:" + ACC + "}.mc code{font-family:" + MONO + ";font-size:.92em}";

  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  // display-only number formatter: max 2 decimals, trailing zeros stripped (81.19999999999999 → 81.2); state values are untouched
  var NUM = function (v) { if (typeof v !== "number" || !isFinite(v) || Number.isInteger(v)) return String(v); var r = Math.round(v * 100) / 100; return String(Object.is(r, -0) ? 0 : r); };
  var J = function (v) { return v === undefined ? "∅" : typeof v === "number" ? NUM(v) : JSON.stringify(v, function (k, x) { return typeof x === "number" && !Number.isInteger(x) ? Math.round(x * 100) / 100 : x; }); };
  // post-process rendered text (incl. GUI.LLMS SVG) so float tails never show; the raw value goes into a title tooltip
  var TAIL = /-?\d+\.\d{3,}/g;
  function scrubNums(rootN) { if (!rootN || !document.createTreeWalker) return; var w = document.createTreeWalker(rootN, 4), n, hit = [];
    while ((n = w.nextNode())) { var pe = n.parentNode; if (pe && /^(SCRIPT|STYLE|TEXTAREA|TITLE|title)$/.test(pe.nodeName)) continue; TAIL.lastIndex = 0; if (TAIL.test(n.nodeValue)) hit.push(n); }
    hit.forEach(function (n) { var raw = n.nodeValue, pe = n.parentNode, nums = raw.match(TAIL); n.nodeValue = raw.replace(TAIL, function (m) { return NUM(+m); });
      var tip = nums.join(", "); if (pe.namespaceURI === "http://www.w3.org/2000/svg") { var g = (pe.closest && pe.closest("g")) || pe.parentNode, t0 = g && g.querySelector(":scope > title"); if (t0) { if (t0.textContent.indexOf(tip) < 0) t0.textContent += " · " + tip; } else if (g) { var t = document.createElementNS("http://www.w3.org/2000/svg", "title"); t.textContent = tip; g.insertBefore(t, g.firstChild); } }
      else if (!pe.title) pe.title = tip; }); }
  function watchNums(rootN) { if (!rootN || typeof MutationObserver === "undefined") return; scrubNums(rootN); new MutationObserver(function () { scrubNums(rootN); }).observe(rootN, { childList: true, subtree: true, characterData: true }); }
  // ops -> .me code (what the kernel runs), coloured by the shared .me highlighter
  function opCode(o) { var P = function (p) { return "me." + canon(p); }, Q = JSON.stringify;
    switch (o && o.op) {
      case "set": return P(o.path) + "(" + Q(o.value) + ")";
      case "define": return P(o.path) + '["="](' + Q(o.name) + ", " + Q(o.expr) + ")";
      case "pointer": return P(o.path) + '["->"](' + Q(canon(o.target)) + ")";
      case "remove": return P(o.path) + '["-"](' + Q(String(o.key)) + ")";
      case "secret": return P(o.path) + '["_"](/* your key */)';
      case "noise": return P(o.path) + '["~"](/* your key */)';
      case "identity": return 'me["@"](' + Q(o.handle) + ")";
      case "query": return (o.paths || []).map(function (p) { return "me(" + Q(canon(p)) + ")"; }).join("\n");
      default: return "// " + JSON.stringify(o); } }
  var hl = function (code) { try { return root.MeSyntax ? root.MeSyntax.toHTML(code) : esc(code); } catch (e) { return esc(code); } };

  // state graph: tree of leaf paths; index segments labelled by their path (items[1]); fits its box (viewBox, width 100%)
  function graph(leaves, derivedSet, deps, changed, fit) {
    var T = { c: {}, order: [] };
    leaves.forEach(function (lf) { var segs = keys(lf.path), n = T;
      segs.forEach(function (s, i) { if (!n.c[s]) { n.c[s] = { k: /^\d+$/.test(s) ? (segs[i - 1] || "") + "[" + s + "]" : s, c: {}, order: [] }; n.order.push(s); } n = n.c[s]; });
      n.leaf = lf; });
    var rows = [], y = 0, P = {};
    (function lay(n, d, pre) { n.order.forEach(function (s) { var c = n.c[s], p = pre ? pre + "." + s : s;
      if (c.order.length) { var y0 = y; lay(c, d + 1, p); c.y = (y0 + y - 1) / 2; } else { c.y = y++; }
      c.d = d; c.p = canon(p); rows.push(c); P[c.p] = c; }); })(T, 0, "");
    var RH = 24, CH = 6.7, XS = [10]; rows.forEach(function (r) { if (r.order.length) XS[r.d + 1] = Math.max(XS[r.d + 1] || 0, r.k.length); });
    for (var q = 1; q < XS.length; q++) XS[q] = XS[q - 1] + 48 + CH * (XS[q] || 0);
    var X = function (d) { return XS[d]; }, Y = function (r) { return 14 + r * RH; }, s = "";
    var val = function (r) { return String(r.leaf.value === undefined ? "∅" : J(r.leaf.value)).slice(0, 22); };
    var tx = function (r) { return X(r.d) + 12 + CH * (r.k.length + (r.leaf ? 1 + val(r).length : 0)); };
    var parentOf = function (p) { var i = Math.max(p.lastIndexOf("."), p.lastIndexOf("[")); return i < 0 ? null : p.slice(0, i); };
    rows.forEach(function (r) { var par = P[parentOf(r.p)];
      if (par) { var ax = tx(par), bx = X(r.d) - 4, cx = ax + Math.max(8, (bx - ax) * 0.6);
        s += '<path d="M' + ax + " " + Y(par.y) + " C" + cx + " " + Y(par.y) + " " + cx + " " + Y(r.y) + " " + bx + " " + Y(r.y) + '" fill="none" stroke="' + mix(FG2, 70, ACC) + '" stroke-width="1.6"/>'; } });
    var W = rows.reduce(function (m, r) { return Math.max(m, tx(r) + 10); }, 200);
    deps.forEach(function (e) { var a = P[canon(e.from)], b = P[canon(e.to)]; if (!a || !b) return; var ax = tx(a), bx = tx(b), cx = Math.max(ax, bx) + 24; W = Math.max(W, cx + 6);
      s += '<path d="M' + ax + " " + Y(a.y) + " C" + cx + " " + Y(a.y) + " " + cx + " " + Y(b.y) + " " + bx + " " + Y(b.y) + '" fill="none" stroke="' + DER + '" stroke-dasharray="3 3" stroke-width="1.2" opacity=".8"/>'; });
    rows.forEach(function (r) { var der = r.leaf && derivedSet[r.p], ch = changed[r.p], col = der ? DER : r.leaf ? NUM : ACC;
      s += '<g class="mc-gn" data-k="' + esc(r.p) + '">';
      if (ch) s += '<circle class="mc-hl" cx="' + X(r.d) + '" cy="' + Y(r.y) + '" r="7" fill="none" stroke="' + ACC + '" stroke-width="1.5"/>';
      s += '<circle class="mc-c" cx="' + X(r.d) + '" cy="' + Y(r.y) + '" r="' + (r.d ? 3.5 : 4.5) + '" stroke="' + col + '"/>';
      s += '<text x="' + (X(r.d) + 10) + '" y="' + (Y(r.y) + 4) + '"' + "" + ">" + esc(r.k) + (r.leaf ? ' <tspan fill="' + col + '">' + esc(val(r)) + "</tspan>" : "") + "</text></g>"; });
    var H = Math.max(1, y) * RH + 10;
    if (fit) { var R = rows.filter(function (r) { return !r.d; }), cy = R.reduce(function (m, r) { return m + Y(r.y); }, 0) / Math.max(1, R.length);
      return '<svg viewBox="0 0 ' + Math.ceil(W) + " " + H + '" data-rx="' + X(0) + '" data-ry="' + Math.round(cy) + '" role="img" aria-label="state graph">' + s + "</svg>"; }
    return '<svg viewBox="0 0 ' + Math.ceil(W) + " " + H + '" style="max-width:' + Math.ceil(W * 1.15) + 'px" role="img" aria-label="state graph">' + s + "</svg>";
  }
  function exBlock(x) { if (!x) return ""; var ins = (x.derivation && x.derivation.inputs) || [];
    var w = ins.reduce(function (m, i) { return Math.max(m, String(i.path).length); }, 0);
    return '<div class="mc-ex"><pre><span class="mc-p">' + esc(x.path) + '</span> = <span class="mc-d">' + esc(J(x.value)) + "</span>\n  ← " + esc(x.expr || "") +
      ins.map(function (i) { return "\n      " + '<span class="mc-p">' + esc(i.path) + "</span>" + " ".repeat(Math.max(1, w - String(i.path).length + 2)) + '<span class="mc-n">' + esc(J(i.value)) + "</span>"; }).join("") + "</pre></div>"; }

  // explain() card (.GUI tokens): target path = value, ← expression, inputs with value and status; rows carry data-k for linking
  function xpCard(x, p, v, ch) { ch = ch || {}; p = canon(p);
    var V0 = function (v) { return v === undefined ? "∅" : isPlain(v) ? "{ … }" : J(v); };
    if (!x || !x.expr) return '<div class="lh-ex lh-fade"><pre><span class="lh-exr" data-k="' + esc(p) + '"><span class="lh-exp">' + esc(p) + '</span> = <span class="lh-exv">' + esc(V0(v)) + "</span></span></pre></div>";
    var ins = (x.derivation && x.derivation.inputs) || [], t = canon(x.path || p), i0 = Math.max(t.lastIndexOf("."), t.lastIndexOf("[")), b = i0 < 0 ? "" : t.slice(0, i0);
    var rl = function (q) { return b && q.indexOf(b + ".") === 0 ? q.slice(b.length + 1) : q; }, chg = null;
    var w = ins.reduce(function (m, i) { return Math.max(m, rl(canon(String(i.path))).length); }, 0);
    var rows = ins.map(function (i) { var k = canon(String(i.path)), r = rl(k), on = !!ch[k]; if (on && !chg) chg = r;
      return '<span class="lh-exr' + (on ? " ch" : "") + '" data-k="' + esc(k) + '">      <span class="lh-exp">' + esc(r) + "</span>" + " ".repeat(w - r.length + 2) + '<span class="lh-exv">' + esc(i.masked || i.stealth ? "●●●" : V0(i.value)) + "</span>" + (on ? '<span class="lh-exa">   ← you just changed this</span>' : "") + "</span>"; });
    return '<div class="lh-ex lh-fade"><pre><span class="lh-exr" data-k="' + esc(t) + '"><span class="lh-exp">' + esc(t) + '</span> = <span class="lh-exd">' + esc(J(x.value)) + "</span></span>\n  ← " + '<span class="lh-exp">' + esc(x.expr) + "</span>\n" + rows.join("\n") + "</pre>" +
      (chg ? '<p class="lh-exn">You changed <code>' + esc(chg) + "</code>, so <code>" + esc(rl(t)) + "</code> recomputed on its own.</p>" : "") + "</div>"; }

  // deep-merge b into a, keeping what a already has (eval starting states seed the shared conversation state)
  function seedMerge(a, b) { Object.keys(b || {}).forEach(function (k) { if (isPlain(b[k])) { if (!isPlain(a[k])) { if (a[k] !== undefined) return; a[k] = {}; } seedMerge(a[k], b[k]); } else if (a[k] === undefined) a[k] = b[k]; }); return a; }
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };

  var KEYI = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/></svg>';
  function mount(el) {
    var KS = "llms-meta-key", ls = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} };
    try { var old = sessionStorage.getItem(KS); if (old && !ls(KS)) ls(KS, old); sessionStorage.removeItem(KS); } catch (e) {}
    var S = { live: false, key: ls(KS) || "", seed: {}, batches: [], paths: new Set(), derived: {}, hist: [], busy: false, changed: {}, focus: [], convs: [], cur: 0, n: 0 };
    var rec = {}; D.recorded.forEach(function (r) { rec[r.id] = r; });
    var byText = function (t) { t = t.trim().toLowerCase(); return D.recorded.filter(function (r) { return r.text.toLowerCase() === t; })[0]; };
    var mobile = function () { return !!(root.matchMedia && root.matchMedia("(max-width:860px)").matches); };
    el.className = "mc"; document.body.classList.add("mc-on");
    el.innerHTML = '<aside class="mc-sb"><div class="mc-qrsb"></div><div class="mc-sbx">' +
      '<button class="mc-ib mc-new mc-wide" title="Clear the chat and the state">+ New chat</button>' +
      '<div><h4>Chats</h4><div class="mc-cv"></div></div>' +
      '<div><div class="mc-gh"><h4>State · live graph</h4><button class="mc-gxo" title="Expand graph" aria-label="Expand graph">⤢</button></div><div class="mc-hero" aria-live="polite"></div><div class="mc-g"></div><div class="mc-exs"></div></div>' +
      '<div><h4>Service keys</h4><button class="mc-kc" title="Meta API key">' + KEYI + '<span>Meta · Muse Spark</span></button></div>' +
      '<div><h4>About</h4><p class="mc-info" style="margin-bottom:6px"><span style="color:inherit;font-weight:600">Coherence is a relationship between statements.</span><br>Correctness is a relationship between a statement and the state it describes.<br>A model can be coherent. Only the state can make it correct.</p><p class="mc-info">The model proposes .me ops; this.me validates, dry-runs and computes. Nothing is written until you confirm.</p>' +
      '<p class="mc-info" style="margin-top:4px"><a href="/.me/LLMS/">LLMS</a> · <a href="docs.html">Meta adapter docs</a> · <a href="https://github.com/neurons-me/.me/tree/main/LLMS/Meta" target="_blank" rel="noopener">source</a></p></div>' +
      '</div></aside><div class="mc-bd"></div>' +
      '<div class="mc-main"><div class="mc-top"><button class="mc-ib mc-tg" aria-label="sidebar" title="Sidebar">☰</button><b>Muse Spark</b><span class="mc-mode">recorded</span><span class="mc-sp"></span>' +
      '<button class="mc-ib mc-lv" title="Use your own Meta API key">Live</button></div>' +
      '<div class="mc-log" aria-live="polite"><div class="mc-col"></div></div>' +
      '<div class="mc-foot"><div class="mc-chips"></div><div class="mc-send"><textarea class="mc-t" rows="1" placeholder="Message Muse Spark"></textarea><button class="mc-btn mc-go">Send</button></div>' +
      '<p class="mc-hint">Tell it facts, values or rules and it proposes changes for you to confirm. Start with <code>me:</code> to force that.</p></div></div>' +
      '<div class="mc-pop" hidden><div style="font-weight:600;margin-bottom:6px">Keychain · Meta · Muse Spark</div><div class="mc-row" style="margin:0"><input class="mc-in mc-k" type="password" autocomplete="off" placeholder="Paste your Meta API key"></div>' +
      '<div class="mc-row"><button class="mc-btn mc-ksave">Save</button><button class="mc-btn ghost mc-kdel">Remove</button><button class="mc-btn ghost mc-kx">Close</button></div>' +
      '<p class="mc-note">Get one at <a href="https://dev.meta.ai/" target="_blank" rel="noopener">dev.meta.ai</a>. Stored only in this browser (localStorage), sent only to <code>api.meta.ai</code>. Each live message is a billed call to <code>' + MODEL + "</code>.</p></div>";
    var $ = function (s) { return el.querySelector(s); }, scr = $(".mc-log"), log = $(".mc-col"), EMPTY = '<p class="mc-note">Empty. Confirmed changes from the chat build up here.</p>', ta = $(".mc-t");
    // auto-scroll: follow new messages / proposals / Confirm results while the reader is near the bottom; their own send always follows
    var stick = true, autoY = -1, toBottom = function (force) { if (force) stick = true; if (!stick) return; var y = scr.scrollHeight - scr.clientHeight; if (y - scr.scrollTop < 2) return; autoY = y;
      try { scr.scrollTo({ top: y, behavior: "smooth" }); } catch (e) { scr.scrollTop = y; } };
    scr.addEventListener("scroll", function () { var gap = scr.scrollHeight - scr.clientHeight - scr.scrollTop; if (gap < 2) autoY = -1; if (autoY < 0) stick = gap < 80; }, { passive: true });
    ["wheel", "touchmove", "keydown"].forEach(function (ev) { scr.addEventListener(ev, function () { autoY = -1; }, { passive: true }); });
    if (typeof ResizeObserver !== "undefined") new ResizeObserver(function () { toBottom(); }).observe(log);
    // full height under the shared topbar
    function fit() { var tb = document.querySelector(".topbar") || document.querySelector("header"); var t = tb ? Math.max(0, tb.getBoundingClientRect().bottom) : 56; el.style.setProperty("--mc-top", t + "px"); }
    fit(); root.addEventListener("resize", fit); setTimeout(fit, 300); setTimeout(fit, 1500);
    $(".mc-tg").onclick = function () { if (mobile()) el.classList.toggle("drw"); else el.classList.toggle("shut"); };
    $(".mc-bd").onclick = function () { el.classList.remove("drw"); };
    // keychain
    var pop = $(".mc-pop");
    function openKeys() { var r = $(".mc-kc").getBoundingClientRect(), m = el.getBoundingClientRect(); pop.style.left = Math.max(10, Math.min(r.left - m.left, m.width - 350)) + "px"; pop.style.top = ""; pop.style.bottom = Math.max(10, m.bottom - r.top + 6) + "px";
      if (mobile() && !el.classList.contains("drw")) { pop.style.left = "10px"; pop.style.bottom = ""; pop.style.top = "50px"; }
      $(".mc-k").value = ""; $(".mc-k").placeholder = S.key ? "Key saved · paste to replace" : "Paste your Meta API key"; pop.hidden = false; $(".mc-k").focus(); }
    function keyUI() { $(".mc-kc").classList.toggle("on", !!S.key); $(".mc-kc").title = S.key ? "Meta API key saved" : "Add your Meta API key"; $(".mc-kdel").disabled = !S.key; }
    $(".mc-kc").onclick = function () { pop.hidden ? openKeys() : (pop.hidden = true); };
    $(".mc-kx").onclick = function () { pop.hidden = true; };
    $(".mc-ksave").onclick = function () { var k = $(".mc-k").value.trim(); if (!k) return; S.key = k; ls(KS, k); $(".mc-k").value = ""; keyUI(); setLive(true); pop.hidden = true; };
    $(".mc-k").onkeydown = function (e) { if (e.key === "Enter") $(".mc-ksave").onclick(); };
    $(".mc-kdel").onclick = function () { S.key = ""; ls(KS, null); keyUI(); setLive(false); pop.hidden = true; };
    function setLive(on) { S.live = on; $(".mc-lv").classList.toggle("on", on); $(".mc-mode").textContent = TM ? TEST_SRC : on ? "live · " + MODEL : "recorded"; $(".mc-t").placeholder = on ? "Message Muse Spark" : "Pick an example, or add your key for live"; }
    $(".mc-lv").onclick = function () { if (S.live) return setLive(false); if (!S.key) return openKeys(); setLive(true); };
    // conversations (this session, in memory)
    function snap() { return { seed: S.seed, batches: S.batches, paths: S.paths, derived: S.derived, hist: S.hist, changed: S.changed, turn: S.turn || 0, tm: TM, html: log.innerHTML, ex: $(".mc-exs").innerHTML, g: $(".mc-g").innerHTML }; }
    function load(c) { $(".mc-hero").innerHTML = ""; S.seed = c.seed; S.batches = c.batches; S.paths = c.paths; S.derived = c.derived; S.hist = c.hist; S.changed = c.changed; S.turn = c.turn || 0; TM = c.tm || null; TH = TM ? TESTS[TM].turns : TH0; S.waiting = false; chips(); setLive(S.live); if (qrEl) drawQR(); log.innerHTML = c.html; $(".mc-exs").innerHTML = sideDef = c.ex; sideSig = null; $(".mc-g").innerHTML = c.g;
      log.querySelectorAll(".mc-yes,.mc-no,.mc-addkey").forEach(function (b) { b.remove(); }); if (LL() && S.batches.length) try { render(build()); } catch (e) {} }
    function conv() { return S.convs.filter(function (c) { return c.id === S.cur; })[0]; }
    function save() { var c = conv(); if (c) Object.assign(c, snap()); }
    function listUI() { var box = $(".mc-cv"); box.innerHTML = "";
      S.convs.slice().reverse().forEach(function (c) { var b = document.createElement("button"); b.textContent = c.title; b.title = c.title; if (c.id === S.cur) b.className = "cur";
        b.onclick = function () { if (S.busy || c.id === S.cur) return; save(); S.cur = c.id; load(c); listUI(); el.classList.remove("drw"); scr.scrollTop = scr.scrollHeight; }; box.appendChild(b); });
      if (!S.convs.length) box.innerHTML = '<p class="mc-info">No chats yet.</p>'; }
    function fresh() { TM = null; TH = TH0; S.turn = 0; S.waiting = false; if (typeof chips === "function") chips(); S.seed = {}; S.batches = []; S.paths = new Set(); S.derived = {}; S.hist = []; S.changed = {}; S.focus = [];
      log.innerHTML = ""; $(".mc-exs").innerHTML = ""; $(".mc-hero").innerHTML = ""; $(".mc-g").innerHTML = EMPTY; ta.value = ""; ta.oninput(); S.cur = 0; listUI(); if (typeof drawQR === "function" && qrEl) drawQR(); }
    function title(text) { if (S.cur) return; S.cur = ++S.n; S.convs.push(Object.assign({ id: S.cur, title: text.length > 42 ? text.slice(0, 40) + "…" : text }, snap())); listUI(); }
    $(".mc-new").onclick = function () { if (S.busy) return; save(); fresh(); setLive(S.live); el.classList.remove("drw"); ta.focus(); };
    // recorded conversation (D.thread, from record-demo.ts): one chat, each message builds on the confirmed state of the previous ones,
    // so only the next message is offered (after the previous one is confirmed). Fully manual: nothing sends or confirms by itself. Older data: the 5 separate examples.
    var TH0 = D.thread && D.thread.length ? D.thread : null, TH = TH0, TM = null;
    var TH_DATE = "2026-11-04"; // recording date of LLMS/Meta/recorded-en.json (the thread)
    if (TH0) { delete TESTS.drift; delete TESTS.reject; } // real recorded d1 (drift) and r1 (reject) are in the thread; drop the scripted stand-ins
    function startTest(name) { var T = TESTS[name]; if (!T || S.busy) return; save(); fresh(); TM = name; TH = T.turns; S.turn = 0; S.waiting = false; chips(); setLive(S.live); }
    function chips() { var box = $(".mc-chips"); box.innerHTML = "";
      var tc = function () { if (TM && S.waiting) return; Object.keys(TESTS).forEach(function (n) { if (n === TM) return; var b = document.createElement("button"); b.className = "mc-chip mc-test"; b.textContent = TESTS[n].chip; b.title = "Kernel-only test: hand-written ops, no model call"; b.onclick = function () { startTest(n); }; box.appendChild(b); }); };
      if (!TH) { CHIPS.forEach(function (id) { var r = rec[id]; if (!r) return; var b = document.createElement("button"); b.className = "mc-chip"; b.textContent = r.text;
        b.onclick = function () { send(r.text, r); }; box.appendChild(b); }); tc(); return; }
      var i = S.turn || 0; if (i >= TH.length || S.waiting) return tc();
      var b = document.createElement("button"); b.className = "mc-chip"; b.textContent = TH[i].text; b.onclick = function () { turn(); }; box.appendChild(b);
      if (i) b.textContent = "Next \u2192 " + TH[i].text; b.title = "Step " + (i + 1) + " of " + TH.length + ": click to send, then Confirm"; }
    function turn() { var r = TH[S.turn || 0]; if (!r || S.busy) return; if (S.live && !TM) return send(r.text);
      S.waiting = true; chips(); send(r.text, { id: r.id, text: r.text, ops: r.ops, reply: r.reply, claims: r.claims, src: r.src, context: r.context, state: null, thread: true, test: !!TM }); }
    chips();
    ta.oninput = function () { ta.style.height = "auto"; ta.style.height = Math.min(180, ta.scrollHeight) + "px"; };
    ta.onkeydown = function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(ta.value); } };
    $(".mc-go").onclick = function () { send(ta.value); };
    keyUI(); setLive(!!S.key); listUI();

    // the conversation's this.me: seed state + every confirmed batch, replayed on a real kernel
    function build(extraSeed, extraOps) { var seed = extraSeed ? seedMerge(clone(S.seed), extraSeed) : S.seed, me = newME(seed);
      S.batches.forEach(function (b) { applyOps(me, b.ops, { confirm: true, secretKeys: b.keys }); }); if (extraOps) applyOps(me, extraOps, { dryRun: true }); return me; }
    function known(extraSeed) { var k = new Set(S.paths); if (extraSeed) flatten(extraSeed).forEach(function (x) { k.add(x[0]); }); Object.keys(S.derived).forEach(function (p) { k.add(p); }); return Array.from(k); }
    // kernel.ts dryRun, against the cumulative state
    function dry(ops, seed) { var kn = known(seed), before = build(seed), after, errors = [], reads = {};
      try { after = build(seed); reads = applyOps(after, ops, { dryRun: true }); } catch (e) { errors.push("kernel rejected the ops: " + e.message); }
      var diff = touched(ops, kn).map(function (p) { return { path: p, before: read(before, p), after: after ? read(after, p) : undefined }; });
      ops.forEach(function (o, i) { if (o.op !== "define") return; var ps = touched([o], kn);
        if (!ps.length) errors.push("ops[" + i + "]: define on " + o.path + " matches no existing members");
        ps.forEach(function (p) { if (after && read(after, p) === undefined) errors.push("ops[" + i + "]: " + p + ' = "' + o.expr + '" evaluates to undefined (unknown name in expr?)'); }); });
      return { diff: diff, reads: reads, errors: errors, known: kn, after: after }; }
    // only what the proposal touches: written paths, derived nodes that recompute, and their direct inputs
    // only what the proposal touches: written paths, derived nodes that recompute, and their direct inputs
    function miniModel(ops, d) { if (!d.after || d.errors.length) return null; var ch = {}, der = {}, deps = [], nodes = new Set();
      d.diff.forEach(function (x) { ch[x.path] = 1; nodes.add(x.path); });
      ops.forEach(function (o) { if (o.op === "define") touched([o], d.known).forEach(function (p) { der[p] = 1; }); });
      Object.keys(S.derived).concat(Object.keys(der)).forEach(function (p) { try { var on = ((d.after.explain(p).meta || {}).dependsOn || []).map(canon);
        if (der[p] || on.some(function (f) { return ch[f]; })) { der[p] = 1; ch[p] = 1; nodes.add(p); on.forEach(function (f) { nodes.add(f); deps.push({ from: f, to: p }); }); } } catch (e) {} });
      return nodes.size ? { nodes: Array.from(nodes), der: der, deps: deps, ch: ch } : null; }
    function fullModel(M, me) { var der = Object.assign({}, S.derived, M.der), deps = [], nodes = new Set(Array.from(S.paths).concat(Object.keys(der), M.nodes));
      Object.keys(der).forEach(function (p) { try { ((me.explain(p).meta || {}).dependsOn || []).forEach(function (f) { deps.push({ from: canon(f), to: p }); }); } catch (e) {} });
      return { nodes: Array.from(nodes).filter(function (p) { return !Array.from(nodes).some(function (q) { return q !== p && (q.indexOf(p + ".") === 0 || q.indexOf(p + "[") === 0); }); }), der: der, deps: deps, ch: M.ch }; }
    // accent-insensitive fold, one char per char so offsets map back to the original text (menú = menu, café = cafe)
    var fold = function (t) { return Array.from(String(t)).map(function (c) { var n = c.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(); return n.length === 1 ? n : c.length === 1 ? c.toLowerCase() : "\0"; }).join(""); };
    // word -> node keys, from path segments (and their prefixes) and leaf values. Only real matches link.
    function linkIndex(M, me) { var idx = {}, add = function (w, k) { w = fold(String(w).trim()); if (w.length < 2 || /^\d$/.test(w)) return; (idx[w] = idx[w] || new Set()).add(k); };
      M.nodes.forEach(function (p) { var segs = keys(p), pre = "";
        segs.forEach(function (sg, i) { pre = i ? (/^\d+$/.test(sg) ? pre + "[" + sg + "]" : pre + "." + sg) : sg; if (/^\d+$/.test(sg)) return; add(sg, pre); if (sg.indexOf("_") >= 0) add(sg.replace(/_/g, " "), pre); });
        var v = read(me, p); if (typeof v === "string" || typeof v === "number") add(v, p); if (Array.isArray(v)) v.forEach(function (x) { if (typeof x === "string") add(x, p); }); });
      return idx; }
    function linkText(root0, idx, cls) { var ws = Object.keys(idx).sort(function (a, b) { return b.length - a.length; }); if (!ws.length || !root0) return;
      var re = new RegExp("(^|[^\\p{L}\\p{N}_])(" + ws.map(function (w) { return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")(?![\\p{L}\\p{N}_])", "gu");
      var tw = document.createTreeWalker(root0, NodeFilter.SHOW_TEXT), list = []; while (tw.nextNode()) if (!(tw.currentNode.parentNode.closest && tw.currentNode.parentNode.closest("[data-k]"))) list.push(tw.currentNode);
      list.forEach(function (t) { var txt = t.nodeValue, ft = fold(txt), m, last = 0, frag = document.createDocumentFragment(), hit = false; if (ft.length !== txt.length) return; re.lastIndex = 0;
        while ((m = re.exec(ft))) { var st = m.index + m[1].length; frag.appendChild(document.createTextNode(txt.slice(last, st)));
          var sp = document.createElement("span"); sp.className = cls; sp.textContent = txt.substr(st, m[2].length); sp.dataset.k = Array.from(idx[m[2]]).join(" "); frag.appendChild(sp); last = st + m[2].length; hit = true; }
        if (hit) { frag.appendChild(document.createTextNode(txt.slice(last))); t.parentNode.replaceChild(frag, t); } }); }
    // one active path for the whole page (as in the LLMS hero): words, op tokens, graph nodes (mini + sidebar) and explain rows
    var HB = { hov: null, pin: null, deps: {}, views: [], touch: false };
    var addDeps = function (ds) { ds.forEach(function (e) { var t = canon(e.to), f = canon(e.from); (HB.deps[t] = HB.deps[t] || []).indexOf(f) < 0 && HB.deps[t].push(f); }); };
    function relK(B, A) { if (A === B) return 2; if (B.indexOf(A + ".") === 0 || B.indexOf(A + "[") === 0) return 1;
      return (HB.deps[A] || []).indexOf(B) >= 0 || (HB.deps[B] || []).indexOf(A) >= 0 ? 1 : 0; }
    function paint() { var a = HB.hov || HB.pin, A = a ? a.split(" ") : [];
      HB.views = HB.views.filter(function (v) { return v.box.isConnected; }); HB.views.forEach(function (v) { v.fn(A); });
      HB.roots = (HB.roots || []).filter(function (r) { return r.box.isConnected || (r.root.unmount(), false); }); HB.roots.forEach(drawLLMS);
      el.querySelectorAll("[data-k]").forEach(function (n) { var r = 0; if (A.length) n.dataset.k.split(" ").forEach(function (b) { A.forEach(function (x) { r = Math.max(r, relK(b, x)); }); });
        n.classList.toggle("on", r === 2); n.classList.toggle("rel", r === 1); }); }
    var hit = function (e) { return e && e.closest ? e.closest("[data-k]") : null; };
    var hitAny = function (e) { return e && e.closest ? e.closest("[data-k],[data-llms-k]") : null; };
    el.addEventListener("pointerdown", function (e) { HB.touch = e.pointerType === "touch"; }, true);
    el.addEventListener("mouseover", function (e) { if (HB.touch) return; var t = hit(e.target); if (t && t.dataset.k !== HB.hov) { HB.hov = t.dataset.k; paint(); } });
    el.addEventListener("mouseout", function (e) { if (HB.hov && !hitAny(e.relatedTarget)) { HB.hov = null; paint(); } });
    el.addEventListener("click", function (e) { var gv = e.target.closest && e.target.closest(".mc-gv"), t = hit(e.target) || (gv && gv._down);
      if (gv && gv._moved) return; if (!t) return; HB.pin = HB.pin === t.dataset.k ? null : t.dataset.k; if (HB.touch) HB.hov = null; paint(); });
    document.addEventListener("pointerdown", function (e) { if (HB.pin && !hitAny(e.target) && !(e.target.closest && e.target.closest(".mc-gv,.llms-gv,.llms-gb"))) { HB.pin = null; paint(); } });
    function exInline(me, p, ch) { var x = null; try { x = me.explain(p); } catch (e) {} return xpCard(x, p, read(me, p), ch || {}); }
    // navigable mini graph: wheel/pinch zoom, drag pan, reset, expand to the full graph, click a node for explain()
    // start zoomed out: fit with padding, and center the root node when that still leaves the labels readable
    function fitVB(sv) { var bb = sv.getBBox(), cw = sv.clientWidth || 300, chh = sv.clientHeight || 140, px = 22, py = 14;
      var rx = +sv.dataset.rx, ry = +sv.dataset.ry, hx = Math.max(rx - bb.x, bb.x + bb.width - rx) + px, hy = Math.max(ry - bb.y, bb.y + bb.height - ry) + py;
      var sc = Math.min(cw / (2 * hx), chh / (2 * hy));
      return sc >= 1 ? [rx - hx, ry - hy, 2 * hx, 2 * hy] : [bb.x - px, bb.y - py, bb.width + 2 * px, bb.height + 2 * py]; }
    function wireMini(box, M, d, card) {
      var full = false, vb0, vb, svgEl, inst = function () { return card.applied ? build() : d.after; };
      function draw() { var me = inst(), G = full ? fullModel(M, me) : M;
        box.querySelector(".mc-gv").innerHTML = graph(G.nodes.map(function (p) { return { path: p, value: read(me, p) }; }), G.der, G.deps, G.ch, true);
        svgEl = box.querySelector("svg"); svgEl.removeAttribute("style"); vb0 = fitVB(svgEl); vb = vb0.slice(); setVB();
        box.classList.toggle("big", full); box.querySelector(".mc-gx").classList.toggle("on", full); }
      function setVB() { svgEl.setAttribute("viewBox", vb.join(" ")); }
      function zoom(f, cx, cy) { var r = svgEl.getBoundingClientRect(), px = vb[0] + (cx - r.left) / r.width * vb[2], py = vb[1] + (cy - r.top) / r.height * vb[3];
        var w = Math.max(vb0[2] / 8, Math.min(vb0[2] * 4, vb[2] * f)), k = w / vb[2]; vb = [px - (px - vb[0]) * k, py - (py - vb[1]) * k, w, vb[3] * k]; setVB(); }
      var gv = box.querySelector(".mc-gv"), pts = {}, moved = 0, last = null, dist = 0;
      gv.addEventListener("wheel", function (e) { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
      var downN = null;
      gv.addEventListener("pointerdown", function (e) { gv._down = e.target.closest && e.target.closest(".mc-gn"); gv._moved = false; pts[e.pointerId] = [e.clientX, e.clientY]; moved = 0; last = null; dist = 0; try { gv.setPointerCapture(e.pointerId); } catch (x) {} });
      gv.addEventListener("pointermove", function (e) { if (!pts[e.pointerId]) return; var prev = pts[e.pointerId]; pts[e.pointerId] = [e.clientX, e.clientY]; var ids = Object.keys(pts);
        if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]], nd = Math.hypot(a[0] - b[0], a[1] - b[1]); if (dist) zoom(dist / nd, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); dist = nd; moved += 10; return; }
        var dx = e.clientX - prev[0], dy = e.clientY - prev[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved < 4) return;
        var r = svgEl.getBoundingClientRect(), sc = Math.max(vb[2] / r.width, vb[3] / r.height); vb[0] -= dx * sc; vb[1] -= dy * sc; setVB(); gv.classList.add("drag"); });
      var up = function (e) { delete pts[e.pointerId]; dist = 0; gv.classList.remove("drag"); };
      gv.addEventListener("pointerup", up); gv.addEventListener("pointercancel", up);
      gv.addEventListener("pointermove", function () { if (moved >= 4) gv._moved = true; });
      // explain follows the shared active path: a derived path, or the formula an input feeds, or the value itself
      var mx = box.querySelector(".mc-mx"), sig = null, dflt = Object.keys(M.der)[0] || null;
      function show(A) { var me = inst(), G = full ? fullModel(M, me) : M, t = null;
        A.forEach(function (k) { if (t) return; if (G.der[k]) t = k; else { var e = G.deps.filter(function (x) { var q = canon(x.from); return q === k || q.indexOf(k + ".") === 0 || q.indexOf(k + "[") === 0; })[0]; if (e) t = canon(e.to); else if (G.nodes.some(function (p) { return p === k || p.indexOf(k + ".") === 0 || p.indexOf(k + "[") === 0; })) t = k; } });
        t = t || dflt; if (t === sig) return; sig = t; mx.innerHTML = t ? exInline(me, t, M.ch) : ""; }
      HB.views.push({ box: box, fn: show });
      box.querySelector(".mc-gr").onclick = function () { vb = vb0.slice(); setVB(); };
      box.querySelector(".mc-gx").onclick = function () { full = !full; draw(); };
      card.redraw = function () { draw(); sig = null; paint(); };
      draw(); addDeps(M.deps); show([]); }

    // .GUI LLMS (this.gui >= 4.3.0): the proposal's code / graph / explain() as React roots, driven by the page's one active path (HB)
    var LL = function () { return root.GUI && root.GUI.LLMS && root.ReactDOM && root.ReactDOM.createRoot ? root.GUI.LLMS : null; };
    function drawLLMS(r) { r.root.render(React.createElement(LL(), Object.assign({}, r.props(), { activePath: HB.hov || HB.pin || null, pinnedPath: HB.pin || null, colors: "css",
      onHoverPath: function (k) { if (HB.hov !== k) { HB.hov = k; paint(); } },
      onPinPath: function (k) { HB.pin = HB.pin === k ? null : k; if (HB.touch) HB.hov = null; paint(); },
      onNodeClick: function (p) { if (p) focusWriter(p); } }))); }
    // a graph node click (sidebar or mini) scrolls to the confirmed message whose op wrote that path, opens it and highlights the line
    var CARDS = [], wrote = function (o) { var p = canon(o.path || ""); return o.op === "define" ? canon(p + "." + o.name) : o.op === "remove" ? canon(p + "." + o.key) : o.op === "query" || o.op === "identity" ? null : p; };
    function focusWriter(p) { p = canon(p); CARDS = CARDS.filter(function (c) { return c.a.isConnected; });
      var hitc = null; for (var i = CARDS.length - 1; i >= 0 && !hitc; i--) if (CARDS[i].card.applied && CARDS[i].ops.some(function (o) { return wrote(o) === p; })) hitc = CARDS[i];
      if (!hitc) return; if (typeof gmClose === "function") gmClose(); CARDS.forEach(function (c) { if (c.card.focus) { c.card.focus = null; c.card.code && c.card.code(); } });
      hitc.card.focus = p; hitc.card.code(); setTimeout(function () { var ln = hitc.a.querySelector(".llms-ln.focus") || hitc.a; ln.scrollIntoView({ block: "center", behavior: "smooth" }); }, 60); }
    // an inline value edit becomes a local proposal (no model call): same validate / dry-run / pending graph / Confirm
    function editOp(op, v) { var o = Object.assign({}, op, { value: v });
      bubble("mc-u mc-edit", '✎ <span style="color:' + FG2 + '">edit</span> <span class="mc-p">' + esc(canon(o.path)) + '</span> ' + '<span class="mc-del">' + esc(J(op.value)) + '</span> → <span class="mc-n">' + esc(J(v)) + "</span>");
      proposal(bubble("mc-a", ""), { ops: [o] }, "your edit · local, no model call", null, {}); save(); }
    // the corner QR: .GUI's QRme naming this page's in-browser .me (the same linkQrValue the GUI corner encodes); its corner is .me state
    var QRC = { "top-left": "tl", "top-right": "tr", "bottom-left": "bl", "bottom-right": "br" }, qrR = null, qrEl = null, qrCorner = null;
    function meHandle() { var h = null; S.batches.forEach(function (b) { b.ops.forEach(function (o) { if (o.op === "identity") h = o.handle; }); }); return h; }
    function qrInfo() { var host = location.host || "localhost", h = meHandle(), ep = location.origin, G = root.GUI || {}, v;
      try { v = G.linkQrValue ? G.linkQrValue({ endpoint: ep, namespace: host, handle: h }) : ep + (h ? "/@" + h : ""); } catch (e) { v = ep; }
      // without a handle the address must stay this page's own (the cleaker parser reads a 3-label host like a.github.io as prefix.host)
      try { if (!h && new URL(v).host !== host) v = ep; } catch (e) { v = ep; }
      return { value: v, handle: h, host: host, label: (h ? "@" + h + " · " : "") + host }; }
    // the shared topbar's right-hand group (search · Docs · GitHub · theme…): the top-right QR goes last, at the screen's far right
    function topRight() { var n = document.querySelector(".topbar") || document.querySelector("header") || document.querySelector("nav"); return n && n.lastElementChild || null; }
    // keep it there if the topbar re-renders
    setInterval(function () { if (qrEl && qrCorner === "top-right") { var t = topRight(); if (t && (qrEl.parentNode !== t || t.lastElementChild !== qrEl)) { qrEl.className = "mc-qr mc-qrt"; t.appendChild(qrEl); } } }, 1000);
    function drawQR(me) {
      var c = null; try { c = read(me || build(), "GUI.window.layout.qr.corner"); } catch (e) {}
      if (!QRC[c]) c = "top-right";
      if (!qrEl) { qrEl = document.createElement("a"); qrEl.className = "mc-qr"; qrEl.href = "/.me/"; qrEl.setAttribute("data-gui-node-id", "GUI.window.layout.qr");
        qrEl.innerHTML = '<span class="mc-qrb"></span>'; }
      var q = qrInfo(); qrEl.setAttribute("aria-label", "Open .me — " + q.label); qrEl.title = q.label + " — in-browser .me · GUI.window.layout.qr.corner = " + c;
      qrEl.dataset.qrValue = q.value; qrEl.dataset.corner = c;
      if (c !== qrCorner) { qrCorner = c; Object.keys(QRC).forEach(function (k) { el.classList.remove("qr-" + QRC[k]); }); el.classList.add("qr-" + QRC[c]);
        if (c === "top-left") { qrEl.className = "mc-qr"; $(".mc-qrsb").appendChild(qrEl); }
        else if (c === "bottom-left") { qrEl.className = "mc-qr"; $(".mc-sb").appendChild(qrEl); }
        else if (c === "top-right" && topRight()) { qrEl.className = "mc-qr mc-qrt"; topRight().appendChild(qrEl); }
        else { qrEl.className = "mc-qr mc-qrc " + QRC[c]; el.appendChild(qrEl); } }
      var box = qrEl.querySelector(".mc-qrb"), G = root.GUI || {};
      if (G.QRme && root.ReactDOM && root.ReactDOM.createRoot) {
        var sz = 34; try { sz = G.resolveTopbarQrSize ? G.resolveTopbarQrSize(q.value) : 34; } catch (e) {}
        box.style.transform = "scale(" + (34 / sz) + ")";
        if (!qrR) qrR = root.ReactDOM.createRoot(box);
        var qr = React.createElement(G.QRme, { variant: "topbar", value: q.value, username: q.handle || undefined, status: "confirmed", statusLabel: "in-browser .me",
          perimeterLabel: q.label, perimeterRootLabel: q.host, clickFlip: false, hoverFlip: false, cursor: "pointer", "data-gui-node-id": "GUI.window.layout.qr.badge" });
        // QRme reads the GUI palette: give it the GUI theme (same mode as the page)
        qrR.render(G.Theme ? React.createElement(G.Theme, { initialMode: root.matchMedia && root.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light" }, qr) : qr);
      } else if (!box.firstChild) box.innerHTML = '<span class="mc-qrf">.me</span>'; // fallback without this.gui's QRme
    }
    // "move the QR to the top right": a local proposal (no model call), through the same validate / dry-run / Confirm
    function qrIntent(t) { var m = /\b(?:move|put|place|send)\b.*\bqr\b.*?\b(top|bottom|upper|lower)[\s-]*(left|right)\b/i.exec(t); if (!m) return null;
      var v = (/top|upper/i.test(m[1]) ? "top" : "bottom") + "-" + m[2].toLowerCase(); return { ops: [{ op: "set", path: "GUI.window.layout.qr.corner", value: v }] }; }
    // operator nodes: each derived ("=") path gets a small pill (+ − × ÷, ×1.16, or the expression) where its dotted inputs meet,
    // one line from the pill to the result, and a muted "= 45 + 25" under the result (values from the box's current state)
    var PRETTY = { "+": "+", "-": "−", "*": "×", "/": "÷" };
    var pretty = function (s) { return String(s).replace(/\s*([+\-*/])\s*/g, function (m, o, i) { return i ? " " + PRETTY[o] + " " : PRETTY[o]; }).replace(/\s+/g, " ").trim(); };
    var clip = function (s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
    function opInfo(x) { if (!x || !x.expr) return null; var expr = String(x.expr).trim(), t = canon(x.path || ""), i0 = Math.max(t.lastIndexOf("."), t.lastIndexOf("[")), b = i0 < 0 ? "" : t.slice(0, i0);
      var ins = ((x.derivation && x.derivation.inputs) || []).map(function (i) { var k = canon(String(i.path)); return { k: k, r: b && k.indexOf(b + ".") === 0 ? k.slice(b.length + 1) : k, v: i.value }; });
      var tok = expr.match(/[A-Za-z_$\u00C0-\uFFFF][\w$.\[\]\u00C0-\uFFFF]*|\d+(?:\.\d+)?%?|\*\*|[+\-*/()]|\S/g) || [];
      var isRef = function (s) { return /^[A-Za-z_$\u00C0-\uFFFF]/.test(s); }, isNum = function (s) { return /^\d/.test(s); };
      var val = function (s) { var c = canon(s), hit = ins.filter(function (i) { return i.k === c || i.r === c || i.k.slice(-c.length - 1) === "." + c; })[0];
        return hit ? (typeof hit.v === "number" ? NUM(hit.v) : J(hit.v)) : s; };
      var opers = tok.filter(function (s) { return PRETTY[s]; }), operands = tok.filter(function (s) { return !PRETTY[s]; });
      var simple = tok.length >= 3 && tok.length % 2 === 1 && tok.every(function (s, i) { return i % 2 ? !!PRETTY[s] : isRef(s) || isNum(s); });
      var label;
      if (simple && opers.every(function (o) { return o === opers[0]; })) { var nums = operands.filter(isNum);
        label = !nums.length ? PRETTY[opers[0]] : nums.length === 1 && operands.length === 2 && isNum(operands[1]) ? PRETTY[opers[0]] + nums[0] : clip(pretty(expr), 18); }
      else label = clip(pretty(expr), 18);
      var f = "= " + tok.map(function (s) { return PRETTY[s] ? " " + PRETTY[s] + " " : isRef(s) ? val(s) : s; }).join("").replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").trim();
      return { label: label, formula: clip(f, 30), title: t + " = " + expr }; }
    var SVGNS = "http://www.w3.org/2000/svg";
    function svgEl(tag, at, txt) { var e = document.createElementNS(SVGNS, tag); for (var k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; return e; }
    function decorate(box) { var svg = box && box.querySelector(".llms-gv svg"); if (!svg || !box._me) return;
      var old = svg.querySelector("g.mc-ops"); if (old) old.remove();
      var dp = svg.querySelectorAll(':scope > path[stroke="var(--llms-der)"]'); dp.forEach(function (p) { p.style.display = "none"; });
      var pos = {}; svg.querySelectorAll(".llms-gn[data-llms-k]").forEach(function (g) { var c = g.querySelector(".llms-c"), t = g.querySelector("text"); if (!c) return;
        var bb = null; try { bb = t.getBBox(); } catch (e) {} pos[g.getAttribute("data-llms-k")] = { y: +c.getAttribute("cy"), x: bb && bb.width ? bb.x + bb.width + 4 : +c.getAttribute("cx") + 8, g: g }; });
      var by = {}; (box._deps || []).forEach(function (e) { var t = canon(e.to), f = canon(e.from); if (pos[t] && pos[f]) (by[t] = by[t] || []).indexOf(f) < 0 && by[t].push(f); });
      var keys0 = Object.keys(by); if (!keys0.length) return;
      var G = svgEl("g", { "class": "mc-ops" }), first = svg.querySelector(".llms-gn"); svg.insertBefore(G, first);
      // deep chains: place pills in dependency order and nudge right past any pill / formula already there, so none overlap
      var placed = [], FT = [], hitR = function (a, b) { return a.x < b.x + b.w + 4 && b.x < a.x + a.w + 4 && a.y < b.y + b.h + 2 && b.y < a.y + a.h + 2; };
      var lvl = {}, depth = function (t, k) { if (lvl[t] != null) return lvl[t]; if ((k || 0) > 50) return 0; lvl[t] = 0; var m = 0; (by[t] || []).forEach(function (f) { if (by[f]) m = Math.max(m, depth(f, (k || 0) + 1) + 1); }); return lvl[t] = m; };
      keys0.forEach(function (t) { depth(t); }); keys0.sort(function (a, b) { return lvl[a] - lvl[b] || pos[a].y - pos[b].y; });
      keys0.forEach(function (t) { var tt0 = pos[t].g.querySelector("text"), fx = tt0 ? +tt0.getAttribute("x") : pos[t].x; var x0 = null; try { x0 = box._me.explain(t); } catch (e) {} var o0 = opInfo(x0); if (o0 && o0.formula && !box._pending) placed.push({ x: fx - 2, y: pos[t].y + 5, w: o0.formula.length * 5.2 + 4, h: 10 }); });
      keys0.forEach(function (t) { var x = null; try { x = box._me.explain(t); } catch (e) {} var oi = opInfo(x) || { label: "ƒ", formula: "", title: t };
        var b = pos[t], ins = by[t].map(function (f) { return pos[f]; }), xs = ins.concat([b]).map(function (p) { return p.x; });
        var w = Math.max(14, oi.label.length * 6.1 + 8), ox = Math.max.apply(null, xs) + 16 + w / 2;
        var ys = ins.map(function (p) { return p.y; }), oy = ins.length > 1 ? (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2 : (ins[0].y + b.y) / 2;
        for (var g0 = 0; g0 < 40 && placed.some(function (q) { return hitR({ x: ox - w / 2, y: oy - 7, w: w, h: 14 }, q); }); g0++) ox += 10;
        placed.push({ x: ox - w / 2, y: oy - 7, w: w, h: 14 }); var R = ox + w / 2;
        // inputs run right, then turn into the pill's top / bottom edge, so every curve ends visibly on the pill (none loop past it)
        ins.forEach(function (a) { var ey = a.y < oy - 1 ? oy - 7 : a.y > oy + 1 ? oy + 7 : oy, ex = ey === oy ? ox - w / 2 : ox;
          G.appendChild(svgEl("path", { d: ey === oy ? "M" + a.x + " " + a.y + " L" + ex + " " + ey : "M" + a.x + " " + a.y + " C" + ex + " " + a.y + " " + ex + " " + a.y + " " + ex + " " + ey,
          fill: "none", stroke: "var(--llms-der)", "stroke-dasharray": "3 3", "stroke-width": "1.1", opacity: ".75" })); });
        var L0 = ox - w / 2, mx = Math.max(b.x + 6, L0 - 14);
        G.appendChild(svgEl("path", { d: "M" + L0 + " " + oy + " C" + mx + " " + oy + " " + mx + " " + b.y + " " + (b.x + 2) + " " + b.y,
          fill: "none", stroke: "var(--llms-der)", "stroke-width": "1.2", opacity: ".85" }));
        var pg = svgEl("g", { "class": "mc-opn", "data-k": t }); pg.appendChild(svgEl("title", {}, oi.title));
        pg.appendChild(svgEl("rect", { x: ox - w / 2, y: oy - 7, width: w, height: 14, rx: 7, fill: "var(--llms-paper, " + PAPER + ")", stroke: "var(--llms-der)", "stroke-width": "1" }));
        pg.appendChild(svgEl("text", { x: ox, y: oy + 3.4, "text-anchor": "middle", style: "font-size:9.5px;font-weight:500;fill:var(--llms-der);stroke-width:0" }, oi.label)); G.appendChild(pg);
        if (oi.formula && !box._pending) { var tt = b.g.querySelector("text"), tx = tt ? +tt.getAttribute("x") : b.x;
          FT.push(svgEl("text", { x: tx, y: b.y + 13, "class": "mc-opf", style: "font-size:8.5px;font-weight:400;fill:var(--llms-fg2, " + FG2 + ");stroke:var(--llms-paper, " + PAPER + ");stroke-width:3px;stroke-linejoin:round;paint-order:stroke" }, oi.formula)); } });
      // formulas on top of every line, with a paper halo so dotted lines pass behind the text
      FT.forEach(function (n) { G.appendChild(n); });
      // the result's pill and formula sit to the right / below: grow the viewBox only if they fall outside it
      try { var bb = G.getBBox(), vb = svg.viewBox.baseVal, x1 = Math.max(vb.x + vb.width, bb.x + bb.width + 30), y1 = Math.max(vb.y + vb.height, bb.y + bb.height + 4);
        if (x1 > vb.x + vb.width || y1 > vb.y + vb.height) svg.setAttribute("viewBox", [vb.x, vb.y, x1 - vb.x, y1 - vb.y].map(function (n) { return n.toFixed(1); }).join(" ")); } catch (e) {} }
    function watchOps(box, me, deps, pending) { if (!box) return; box._me = me; box._deps = deps; box._pending = !!pending;
      if (!box._mo) { var busy = false; box._mo = new MutationObserver(function (ms) { if (busy) return; if (ms.every(function (m) { return m.target.closest && m.target.closest("g.mc-ops"); })) return;
          busy = true; box._mo.disconnect(); try { decorate(box); } finally { box._mo.observe(box, { childList: true, subtree: true, characterData: true }); busy = false; } });
        box._mo.observe(box, { childList: true, subtree: true, characterData: true }); }
      requestAnimationFrame(function () { box._mo.disconnect(); decorate(box); box._mo.observe(box, { childList: true, subtree: true, characterData: true }); }); }
    function mountLLMS(box, props) { var r = { box: box, root: root.ReactDOM.createRoot(box), props: props }; (HB.roots = HB.roots || []).push(r); drawLLMS(r); return r; }
    // graph + explain() props from the mini model (or the full state when expanded), on the dry-run kernel until confirmed
    function llmsProps(M, d, card) { var me = card.applied ? build() : d.after, F = fullModel(M, me);
      var bf = {}; d.diff.forEach(function (x) { if (x.before !== undefined) bf[canon(x.path)] = x.before; });
      var G = function (g) { return { nodes: g.nodes.map(function (p) { var n = { path: p, value: read(me, p), derived: !!g.der[p] }; if (p in bf) n.before = bf[p]; return n; }), edges: g.deps.map(function (e) { return { from: canon(e.from), to: canon(e.to) }; }) }; };
      var ex = Object.keys(F.der).filter(function (p) { return M.der[p] || F.nodes.indexOf(p) >= 0; }).sort(function (a, b) { return (M.der[b] ? 1 : 0) - (M.der[a] ? 1 : 0); })
        .map(function (p) { try { var x = me.explain(p); return x && x.expr ? JSON.parse(JSON.stringify(x)) : null; } catch (e) { return null; } }).filter(Boolean);
      return { graph: G(M), explain: ex, changed: Object.keys(M.ch), graphHeight: 150, graphMode: "static", explainOnSelect: true }; }
    function bubble(cls, html) { var d = document.createElement("div"); d.className = "mc-m " + cls; d.innerHTML = html; log.appendChild(d); toBottom(cls === "mc-u"); return d; }
    function send(text, r) {
      text = String(text || "").trim(); if (!text || S.busy) return; ta.value = ""; ta.oninput();
      var qi = qrIntent(text); if (qi) { title(text); bubble("mc-u", esc(text)); proposal(bubble("mc-a", ""), qi, "local · no model call", null, {}); return save(); }
      var force = /^me:/i.test(text), body = force ? text.replace(/^me:\s*/i, "") : text;
      r = r || byText(body);
      title(text); bubble("mc-u", esc(text));
      if (r && r.test) { if (r.reply != null) textReply(bubble("mc-a", ""), r.reply, r.src || SCRIPT_SRC, r.claims, true); else proposal(bubble("mc-a", ""), { ops: r.ops }, r.src || TEST_SRC, null, { text: r.text, thread: true }); return save(); }
      if (r && r.thread && r.reply != null && !S.live) { textReply(bubble("mc-a", ""), r.reply, "recorded · " + MODEL + " · " + (r.thread ? TH_DATE : String((D.run && D.run.date) || "").slice(0, 10)) + (r.context === "stale" ? " · stale context (earlier messages only, no State)" : ""), r.claims, true); return save(); }
      if (!S.live) {
        if (!r) { bubble("mc-a", '<div class="mc-note">Recorded mode only replays real responses from the eval run, so there is no answer for this message. <a href="#" class="mc-addkey">Add your Meta API key</a> to talk to ' + MODEL + " live, or pick an example above.</div>")
          .querySelector(".mc-addkey").onclick = function (e) { e.preventDefault(); openKeys(); }; save(); return; }
        proposal(bubble("mc-a", ""), { ops: r.ops }, "recorded · " + MODEL + " · " + (r.thread ? TH_DATE : String((D.run && D.run.date) || "").slice(0, 10)), r.state, { text: r.text, thread: r.thread }); return save();
      }
      var seed = r ? r.state : null, a = bubble("mc-a", '<div class="mc-note">…</div>'), t0 = performance.now();
      var input = { text: body, state: (function () { var me = build(seed), st = {}; known(seed).forEach(function (p) { st[p] = read(me, p); }); return st; })(), speaker: r && r.speaker };
      // userMessage() flattens nested objects; here state is already flat path -> value
      S.busy = true; $(".mc-go").disabled = true;
      liveChat(S.key, input, S.hist, force, function (t) { if (t.errors.length) a.innerHTML = '<div class="mc-note">attempt ' + t.attempts + " rejected, sending the errors back…</div>"; },
        function (ops) { var re = refErrors(ops, known(seed)); return re.length ? re : dry(ops, seed).errors; })
        .then(function (t) { var src = "live · " + MODEL + " · " + Math.round(performance.now() - t0) + " ms" + (t.attempts > 1 ? " · " + t.attempts + " attempts" : "");
          S.hist.push({ role: "user", content: body });
          if (t.text !== undefined) { S.hist.push({ role: "assistant", content: t.text }); textReply(a, t.text, src, null, false); return; }
          S.hist.push({ role: "assistant", content: t.reply });
          if (t.obj == null) { a.innerHTML = '<div class="mc-src">' + esc(src) + '</div><pre class="mc-code">' + esc(t.reply) + '</pre><div class="mc-v mc-bad">✗ model reply is not a JSON object</div>'; return; }
          proposal(a, t.obj, src, seed, { text: body }); })
        .catch(function (e) { a.innerHTML = '<div class="mc-v mc-bad">' + esc(e.message) + "</div>"; })
        .then(function () { S.busy = false; $(".mc-go").disabled = false; toBottom(); save(); });
    }

    // a plain-text reply, then .me's state check: every number it claims about a path vs. what the kernel holds now
    function textReply(a, text, src, claims, thread) { var me = build(), ent = known().map(function (p) { return { path: p, value: read(me, p) }; });
      var cs = claimCheck(text, ent, claims), bad = cs.filter(function (c) { return !c.ok; });
      var h = '<div class="mc-src">' + esc(src) + '</div><div class="mc-tx">' + esc(text) + "</div>";
      if (cs.length) { var w = cs.reduce(function (m, c) { return Math.max(m, c.path.length); }, 0);
        h += '<div class="mc-xp mc-sc' + (bad.length ? " bad" : "") + '"><div class="mc-xph"><span class="mc-xpt">state check · .me</span><span class="mc-sp"></span>' + (bad.length ? '<span class="mc-bad">✗ ' + bad.length + " claim" + (bad.length > 1 ? "s" : "") + " ≠ state</span>" : '<span class="mc-ok">✓ matches state</span>') + "</div><pre>" +
          cs.map(function (c) { return '<span class="lh-exr" data-k="' + esc(c.path) + '">' + (c.ok ? '<span class="mc-ok">✓</span> ' : '<span class="mc-bad">✗</span> ') + '<span class="lh-exp">' + esc(c.path) + "</span>" + " ".repeat(w - c.path.length + 2) +
            "claim " + (c.ok ? '<span class="lh-exv">' : '<span class="mc-bad">') + esc(J(c.claim)) + '</span> · state <span class="' + (S.derived[c.path] ? "lh-exd" : "lh-exv") + '">' + esc(J(c.state)) + "</span></span>"; }).join("\n") + "</pre>";
        if (bad.length) { var dv = bad.filter(function (c) { return S.derived[c.path]; })[0];
          h += '<p class="mc-note" style="margin:6px 10px">Coherent, not correct: the reply agrees with itself, not with the state. The model did not read the runtime; .me did.</p>';
          if (dv) h += '<div style="padding:0 10px 8px">' + exInline(me, dv.path, {}) + "</div>"; }
        h += "</div>"; }
      else h += '<div class="mc-note">state check · no numeric claims about recorded paths in this reply.</div>';
      a.innerHTML = h; linkText(a.querySelector(".mc-tx"), linkIndex({ nodes: known() }, me), "lh-w"); paint(); toBottom();
      if (thread) { S.turn = (S.turn || 0) + 1; S.waiting = false; chips(); } }
    function proposal(a, obj, src, seed, opt) {
      var list = obj && Array.isArray(obj.ops) ? obj.ops : [], v = validateOps(obj);
      if (!v.errors.length) { var re = refErrors(v.ops, known(seed)); if (re.length) v = { ops: [], errors: re, per: [], refs: true }; }
      var h = '<div class="mc-src">' + esc(src) + "</div>";
      var useL = !!LL() && !v.errors.length;
      if (list.length) h += useL ? '<div class="mc-llms-code"></div>' : '<pre class="mc-code me-code">' + hl(list.map(opCode).join("\n")) + "</pre>";
      else if (!v.errors.length) { a.innerHTML = h + '<div class="mc-note">Nothing to record in that message.</div>'; return; }
      if (v.errors.length) { a.innerHTML = h + '<div class="mc-v mc-bad"><b>✗ rejected at validated</b><br>✗ ' + v.errors.map(esc).join("<br>✗ ") + '</div><div class="mc-note">Nothing was written and there is nothing to confirm: the model proposes, only the state decides. The graph is unchanged.</div>';
        toBottom(); if (opt && opt.thread) { S.turn = (S.turn || 0) + 1; S.waiting = false; chips(); } return; }
      var d = dry(v.ops, seed);
      if (!useL || d.errors.length) h += '<div class="mc-v ' + (d.errors.length ? "mc-bad" : "mc-ok") + '">' + (d.errors.length ? "✗ " + d.errors.map(esc).join("<br>✗ ") : '✓ <span style="color:' + FG2 + '">validated · dry-run ok</span>') + "</div>";
      var onlyQ = v.ops.every(function (o) { return o.op === "query"; });
      var df = (useL ? [] : d.diff).map(function (x) { return '<span class="mc-p">' + esc(x.path) + "</span> " + (x.before === undefined ? "" : '<span class="mc-del">' + esc(J(x.before)) + "</span> ") + '→ <span class="mc-n">' + esc(J(x.after)) + "</span>"; })
        .concat((useL && !onlyQ ? [] : Object.keys(d.reads)).map(function (p) { return '<span class="mc-p">' + esc(p) + '</span> = <span class="mc-n">' + esc(J(d.reads[p])) + "</span>"; }));
      if (df.length) h += '<div class="mc-diff">' + df.join("<br>") + "</div>";
      var M = miniModel(v.ops, d);
      if (M && useL) h += '<div class="mc-llms-g"></div>';
      else if (M) h += '<div class="mc-mini"><div class="mc-gv"></div><div class="mc-gb"><button class="mc-gbt mc-gx" title="Full graph">⤢</button><button class="mc-gbt mc-gr" title="Reset view">⟲</button></div><div class="mc-mx"></div></div>';
      var onlyQuery = v.ops.every(function (o) { return o.op === "query"; });
      if (!d.errors.length && !onlyQuery) {
        var sec = v.ops.filter(function (o) { return o.op === "secret" || o.op === "noise"; }), need = v.ops.filter(function (o) { return CONFIRM.indexOf(o.op) >= 0; });
        if (need.length) h += '<div class="mc-note mc-warn">Needs your OK: ' + need.map(function (o) { return o.op; }).join(", ") + ".</div>";
        h += sec.map(function (o) { return '<div class="mc-row"><input class="mc-in mc-sk" data-p="' + esc(o.path) + '" type="password" placeholder="key for ' + esc(o.path) + ' (never sent to the model)"></div>'; }).join("");
        h += '<div class="mc-row"><button class="mc-btn mc-yes">Confirm</button>' + (useL ? '<span class="mc-chk" title="validated · dry-run ok" aria-label="validated · dry-run ok">✓</span>' : '') + '<button class="mc-btn ghost mc-no">Discard</button><span class="mc-out mc-note" style="margin:0"></span></div>';
      }
      a.innerHTML = h; toBottom();
      var card = {}, ub = a.previousElementSibling, scope = [a].concat(ub && ub.classList.contains("mc-u") ? [ub] : []);
      if (useL) { var lc = a.querySelector(".mc-llms-code"), lg = a.querySelector(".mc-llms-g");
        var cr = mountLLMS(lc, function () { return { ops: v.ops, graph: M ? llmsProps(M, d, card).graph : undefined, parts: ["syntax"], pending: !card.applied, collapsed: !!card.applied, output: card.applied ? "Applied." : undefined, focusPath: card.focus || null,
          onEditValue: card.focus ? function (i, x) { card.focus = null; card.code(); editOp(v.ops[i], x); } : undefined }; });
        CARDS.push({ a: a, ops: v.ops, card: card });
        card.code = function () { drawLLMS(cr); paint(); };
        card.code = card.code || function () {}; if (!M) { var idx0 = linkIndex({ nodes: Array.from(known(seed)) }, d.after); linkText(a.querySelector(".mc-diff"), idx0, "lh-t"); paint(); }
      }
      if (M && useL) { var idx = linkIndex(M, d.after); linkText(a.querySelector(".mc-diff"), idx, "lh-t");
        if (ub && ub.classList.contains("mc-u")) linkText(ub, idx, "lh-w");
        var gr = mountLLMS(lg, function () { return Object.assign(llmsProps(M, d, card), { parts: ["graph", "explain"], pending: !card.applied }); });
        addDeps(M.deps); watchOps(lg, d.after, M.deps, true); card.redraw = function () { drawLLMS(gr); watchOps(lg, card.applied ? build() : d.after, M.deps, !card.applied); paint(); }; paint(); }
      else if (M) { var idx = linkIndex(M, d.after); a.querySelectorAll(".mc-code").forEach(function (c) { linkText(c, idx, "lh-t"); }); linkText(a.querySelector(".mc-diff"), idx, "lh-t");
        if (ub && ub.classList.contains("mc-u")) linkText(ub, idx, "lh-w"); wireMini(a.querySelector(".mc-mini"), M, d, card); paint(); }
      var yes = a.querySelector(".mc-yes"); if (!yes) { if (opt && opt.thread && onlyQuery && !d.errors.length) { S.turn = (S.turn || 0) + 1; S.waiting = false; chips(); } return; }
      var done = function (msg, cls) { a.querySelectorAll(".mc-yes,.mc-no").forEach(function (b) { b.remove(); }); var o = a.querySelector(".mc-out"); o.className = "mc-out mc-note " + (cls || ""); o.textContent = msg; };
      a.querySelector(".mc-no").onclick = function () { done("Discarded. Nothing changed."); if (opt && opt.thread) { S.waiting = false; chips(); } save(); };
      yes.onclick = function () {
        var sk = {}; a.querySelectorAll(".mc-sk").forEach(function (i) { if (i.value) sk[i.dataset.p] = i.value; });
        var prevSeed = S.seed, prevPaths = new Set(S.paths), prevDer = Object.assign({}, S.derived);
        try {
          if (seed) S.seed = seedMerge(clone(S.seed), seed);
          flatten(S.seed).forEach(function (x) { S.paths.add(x[0]); });
          S.batches.push({ ops: v.ops, keys: sk });
          var me = build();
          d.diff.forEach(function (x) { if (x.after !== undefined) S.paths.add(x.path); });
          v.ops.forEach(function (o) { if (o.op === "remove") { var p = canon(o.path + "." + o.key); Array.from(S.paths).forEach(function (q) { if (q === p || q.indexOf(p + ".") === 0 || q.indexOf(p + "[") === 0) S.paths.delete(q); }); delete S.derived[p]; try { var so = keys(canon(o.path)).reduce(function (x, k) { return x[k]; }, S.seed); if (so) delete so[o.key]; } catch (e) {} }
            if (o.op === "define") touched([o], d.known).forEach(function (p) { S.derived[p] = 1; S.paths.delete(p); }); });
          S.changed = {}; d.diff.forEach(function (x) { S.changed[x.path] = 1; });
          render(me); card.applied = true; card.redraw && card.redraw();
          if (card.code) { var row = yes.closest(".mc-row"); a.querySelectorAll(".mc-sk").forEach(function (i) { var r = i.closest(".mc-row"); if (r) r.remove(); }); a.querySelectorAll(".mc-warn").forEach(function (w) { w.remove(); }); if (row) row.remove(); card.code(); } else done("Applied.", "mc-ok");
          if (opt && opt.thread) { S.turn = (S.turn || 0) + 1; S.waiting = false; chips(); } save();
        } catch (e) { S.batches.pop(); S.seed = prevSeed; S.paths = prevPaths; S.derived = prevDer; done(e.message, "mc-bad"); }
      };
    }

    // sidebar explain follows the shared active path too; with nothing active it lists what just recomputed
    var sideDef = "", sideSig = null;
    HB.views.push({ box: $(".mc-exs"), fn: function (A) { var t = null;
      A.forEach(function (k) { if (t) return; if (S.derived[k]) t = k; else Object.keys(HB.deps).forEach(function (d) { if (!t && S.derived[d] && HB.deps[d].indexOf(k) >= 0) t = d; }); });
      var sg = t || ""; if (sg === sideSig) return; sideSig = sg; var me = build(), x = null;
      if (t) { try { x = me.explain(t); } catch (e) {} }
      $(".mc-exs").innerHTML = t ? xpCard(x, t, read(me, t), S.changed) : sideDef; } });
    var sideR = null, sideP = null, gmR = null, gmMe = null, gmDeps = [];
    // expanded live graph: a modal with the same props as the sidebar graph, redrawn on every render (Confirm)
    var gm = document.createElement("div"); gm.className = "mc-gm"; gm.hidden = true; gm.setAttribute("role", "dialog"); gm.setAttribute("aria-modal", "true"); gm.setAttribute("aria-label", "State · live graph");
    gm.innerHTML = '<div class="mc-gmp"><div class="mc-gmh"><b>State · live graph</b><span>wheel / pinch to zoom · drag to pan · click a node to open the message that wrote it</span><button class="mc-gmx" title="Close (Esc)" aria-label="Close">✕</button></div><div class="mc-gmb"></div></div>';
    document.body.appendChild(gm); var gmB = gm.querySelector(".mc-gmb"); watchNums(gm); watchNums(el);
    function gmProps() { return Object.assign({}, sideP || { graph: { nodes: [], edges: [] }, changed: [], parts: ["graph"] }, { graphHeight: Math.max(240, gmB.clientHeight - 16) }); }
    function gmDraw() { if (gm.hidden) return; if (!LL() || !sideP || !sideP.graph.nodes.length) { gmClose(); gm.hidden = false; document.body.style.overflow = "hidden"; gmB.innerHTML = EMPTY; return; }
      if (gmR && gmR.box.isConnected) drawLLMS(gmR); else { gmB.innerHTML = '<div class="mc-llms-side mc-gmg"></div>'; gmR = mountLLMS(gmB.firstChild, gmProps); }
      if (gmMe) watchOps(gmB.firstChild, gmMe, gmDeps, false); gmFitSoon(); }
    // modal view: fit the whole drawing (nodes, op pills, "= ..." labels) with padding, a bit smaller, centered on its bbox, zoom capped;
    // the modal owns zoom/pan/reset (capture phase) so the library's root-centered view never takes over
    var gmVB = null, gmVB0 = null, gmT = 0;
    function gmSvg() { return gmB.querySelector(".llms-gv svg"); }
    function gmSet() { var sv = gmSvg(); if (sv && gmVB) sv.setAttribute("viewBox", gmVB.map(function (n) { return n.toFixed(1); }).join(" ")); }
    function gmFit() { var sv = gmSvg(); if (!sv || gm.hidden) return; var bb; try { bb = sv.getBBox(); } catch (e) { return; } if (!bb.width) return;
      var cw = sv.clientWidth || 600, ch = sv.clientHeight || 400, narrow = cw < 500, PAD = narrow ? 1.2 : 1.28, CALM = narrow ? 1.04 : 1.15, MAXZ = 1.5;
      var sc = Math.min(MAXZ, Math.min(cw / (bb.width * PAD), ch / (bb.height * PAD)) / CALM), w = cw / sc, h = ch / sc;
      gmVB0 = [bb.x + bb.width / 2 - w / 2, bb.y + bb.height / 2 - h / 2, w, h]; gmVB = gmVB0.slice(); gmSet(); }
    function gmFitSoon() { clearTimeout(gmT); requestAnimationFrame(function () { requestAnimationFrame(gmFit); }); gmT = setTimeout(gmFit, 120); }
    function gmZoom(f, cx, cy) { var sv = gmSvg(); if (!sv || !gmVB) return; var r = sv.getBoundingClientRect(), k0 = Math.max(gmVB[2] / r.width, gmVB[3] / r.height);
      var ox = gmVB[0] + gmVB[2] / 2 - r.width * k0 / 2, oy = gmVB[1] + gmVB[3] / 2 - r.height * k0 / 2;
      var px = cx === undefined ? gmVB[0] + gmVB[2] / 2 : ox + (cx - r.left) * k0, py = cy === undefined ? gmVB[1] + gmVB[3] / 2 : oy + (cy - r.top) * k0;
      var w = Math.max(gmVB0[2] / 8, Math.min(gmVB0[2] * 4, gmVB[2] * f)), k = w / gmVB[2]; gmVB = [px - (px - gmVB[0]) * k, py - (py - gmVB[1]) * k, w, gmVB[3] * k]; gmSet(); }
    (function () { var pts = {}, moved = 0, dist = 0;
      gmB.addEventListener("wheel", function (e) { if (!gmSvg()) return; e.preventDefault(); e.stopPropagation(); gmZoom(Math.exp(e.deltaY * 0.0015), e.clientX, e.clientY); }, { capture: true, passive: false });
      gmB.addEventListener("pointerdown", function (e) { if (e.target.closest && e.target.closest(".llms-gb")) return; pts[e.pointerId] = [e.clientX, e.clientY]; moved = 0; dist = 0; }, true);
      gmB.addEventListener("pointermove", function (e) { var prev = pts[e.pointerId], sv = gmSvg(); if (!prev || !sv || !gmVB) return; e.stopPropagation(); pts[e.pointerId] = [e.clientX, e.clientY]; var ids = Object.keys(pts);
        if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]], nd = Math.hypot(a[0] - b[0], a[1] - b[1]); if (dist) gmZoom(dist / nd, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); dist = nd; moved += 10; return; }
        var dx = e.clientX - prev[0], dy = e.clientY - prev[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved < 5) return;
        var r = sv.getBoundingClientRect(), k = Math.max(gmVB[2] / r.width, gmVB[3] / r.height); gmVB[0] -= dx * k; gmVB[1] -= dy * k; gmSet(); }, true);
      var up = function (e) { delete pts[e.pointerId]; dist = 0; }; gmB.addEventListener("pointerup", up, true); gmB.addEventListener("pointercancel", up, true);
      gmB.addEventListener("click", function (e) { var bt = e.target.closest && e.target.closest(".llms-gbt");
        if (!bt) { if (moved >= 5) { e.stopPropagation(); e.preventDefault(); moved = 0; } return; }
        var t = bt.textContent; if (t === "+" || t === "\u2212" || t === "\u27f2") { e.stopPropagation(); e.preventDefault(); if (t === "\u27f2") { gmFit(); } else gmZoom(t === "+" ? 1 / 1.35 : 1.35); } else gmFitSoon(); }, true);
      root.addEventListener("resize", function () { if (!gm.hidden) gmFitSoon(); }); })();
    function gmOpen() { gm.hidden = false; document.body.style.overflow = "hidden"; gmDraw(); gm.querySelector(".mc-gmx").focus(); gmFitSoon(); setTimeout(gmFit, 400); }
    function gmClose() { if (gm.hidden) return; gm.hidden = true; document.body.style.overflow = ""; if (gmR) { var r0 = gmR; HB.roots = HB.roots.filter(function (r) { return r !== r0; }); r0.root.unmount(); gmR = null; } gmB.innerHTML = ""; }
    $(".mc-gxo").onclick = gmOpen; gm.querySelector(".mc-gmx").onclick = gmClose;
    gm.addEventListener("click", function (e) { if (e.target === gm) gmClose(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !gm.hidden) gmClose(); });
    function render(me) {
      var deps = [], exs = [], dpaths = Object.keys(S.derived);
      dpaths.forEach(function (p) { try { var x = me.explain(p); var on = ((x.meta && x.meta.dependsOn) || []);
        on.forEach(function (f) { deps.push({ from: f, to: p }); });
        if (S.changed[p] || on.some(function (f) { return S.changed[canon(f)]; })) exs.push(x); } catch (e) {} });
      var leaves = Array.from(S.paths).concat(dpaths).map(function (p) { return { path: p, value: read(me, p) }; });
      if (LL()) { sideP = { graph: { nodes: leaves.map(function (l) { return { path: l.path, value: l.value, derived: !!S.derived[l.path] }; }), edges: deps.map(function (e) { return { from: canon(e.from), to: canon(e.to) }; }) },
          changed: Object.keys(S.changed), parts: ["graph"], graphHeight: 300 };
        if (!leaves.length) $(".mc-g").innerHTML = "";
        else if (sideR && sideR.box.isConnected) drawLLMS(sideR);
        else { $(".mc-g").innerHTML = '<div class="mc-llms-side"></div>'; sideR = mountLLMS($(".mc-llms-side"), function () { return sideP; }); }
        if (leaves.length) watchOps($(".mc-g .mc-llms-side"), me, deps, false); gmMe = me; gmDeps = deps; gmDraw(); }
      else $(".mc-g").innerHTML = leaves.length ? graph(leaves, S.derived, deps, S.changed) : "";
      sideDef = exs.length ? exs.map(function (x) { return xpCard(x, x.path, x.value, S.changed); }).join("") + '<p class="mc-note">The model only named the formula; the kernel computed the value. <a href="https://neurons-me.github.io/.me/docs/Explain.html">explain()</a> shows where it came from.</p>' : "";
      var hp = null; exs.forEach(function (x) { if (S.changed[canon(x.path)]) hp = canon(x.path); }); if (!hp && exs.length) hp = canon(exs[exs.length - 1].path); if (!hp && dpaths.length) hp = canon(dpaths[dpaths.length - 1]);
      var up = function (p) { var q = null; deps.forEach(function (e) { if (!q && canon(e.to) === p && S.derived[canon(e.from)]) q = canon(e.from); }); return q; }, top = hp, g = 0; while (top && up(top) && g++ < 8) top = up(top);
      var fv = function (v) { return J(v); }, hv = top ? read(me, top) : undefined;
      $(".mc-hero").innerHTML = top && hv !== undefined ? '<span class="mc-hp">' + esc(top) + ' =</span><span class="mc-hv" title="' + esc(typeof hv === "number" ? String(hv) : "") + '">' + esc(fv(hv)) + '</span>' + (hp !== top ? '<span class="mc-hk">' + esc(hp) + " = " + esc(fv(read(me, hp))) + '</span>' : "") + '<span class="mc-hk">computed by this.me · derived</span>' : "";
      addDeps(deps); sideSig = null; paint(); drawQR(me); sideFitSoon();
    }
    // sidebar graph: fit the whole drawing (nodes, pills, "= ..." labels) into its box, no clipping
    var sfT = 0; function sideFit() { var sv = el.querySelector(".mc-g .llms-gv svg") || el.querySelector(".mc-g svg"); if (!sv) return; var bb; try { bb = sv.getBBox(); } catch (e) { return; } if (!bb.width) return;
      var p = 10; sv.setAttribute("viewBox", [bb.x - p, bb.y - p, bb.width + 2 * p, bb.height + 2 * p].map(function (n) { return n.toFixed(1); }).join(" ")); sv.setAttribute("preserveAspectRatio", "xMidYMid meet"); }
    function sideFitSoon() { clearTimeout(sfT); requestAnimationFrame(function () { requestAnimationFrame(sideFit); }); sfT = setTimeout(sideFit, 150); setTimeout(sideFit, 600); }
    root.addEventListener("resize", sideFitSoon);
    $(".mc-g").innerHTML = EMPTY; drawQR();
    try { var qt = new URLSearchParams(location.search).get("test"); if (qt && TESTS[qt]) setTimeout(function () { startTest(qt); }, 400); } catch (e) {}
  }

  function MetaDemo() {
    var ref = React.useRef(null);
    React.useEffect(function () {
      if (!document.getElementById("mc-css")) { var s = document.createElement("style"); s.id = "mc-css"; s.textContent = CSS; document.head.appendChild(s); }
      if (ref.current && !ref.current.dataset.on) { ref.current.dataset.on = "1"; mount(ref.current); }
    }, []);
    return React.createElement("div", { ref: ref });
  }
  root.LandingLive = Object.assign(root.LandingLive || {}, { MetaDemo: MetaDemo });
  root.MetaDemoMount = mount; root.MetaDemoTests = TESTS; root.MetaDemoCheck = { refErrors: refErrors, claimCheck: claimCheck, validateOps: validateOps };
})(typeof window !== "undefined" ? window : this);

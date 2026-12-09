// Grok demo page (/LLMS/Grok/). Same shell as the Meta demo: sentence, ops, kernel graph.
// Precomputed FullTrailer steps are replayed and labelled as precomputed. Live mode calls grokModel().
import { grokModel, GROK_DEFAULTS } from "../adapters/grok.ts";
import { parse } from "../parse.ts";
import { applyOps, newME, touchedPaths } from "../kernel.ts";
import { canonicalPath } from "../paths.ts";
import { refErrors, validateOps } from "../validate.ts";
import type { Json, Op } from "../types.ts";

type Turn = { id: string; lang: string; text: string; ops: Op[] };
type DemoData = { model: string; label: string; threads: { en: Turn[]; es: Turn[] }; system: string; examples: unknown[] };

const root = globalThis as {
  React?: { createElement: (...a: unknown[]) => unknown; useRef: <T>(v: T) => { current: T }; useEffect: (fn: () => void, d?: unknown[]) => void };
  ReactDOM?: { createRoot: (el: Element) => { render: (n: unknown) => void; unmount: () => void } };
  GUI?: { LLMS?: unknown };
  GrokDemoData?: DemoData;
  LandingLive?: Record<string, unknown>;
};

const React = root.React;
const D: DemoData = root.GrokDemoData || { model: GROK_DEFAULTS.model, label: "precomputed", threads: { en: [], es: [] }, system: "", examples: [] };
const KS = "llms-xai-key";
const MODEL = D.model || GROK_DEFAULTS.model;

const V = (n: string, fb: string) => `var(--mui-palette-${n}, ${fb})`;
const FG2 = V("text-secondary", "#8b949e");
const GRID = V("divider", "rgba(127,127,127,.3)");
const ACC = V("primary-main", "#4fd1c5");
const OK = V("success-main", "#3fb950");
const BAD = V("error-main", "#f85149");
const PAPER = V("background-paper", "#161b22");
const BG = V("background-default", "#0d1117");
const mix = (a: string, p: number, b?: string) => `color-mix(in srgb, ${a} ${p}%, ${b || "transparent"})`;
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

const CSS = `
.mc{position:fixed;left:0;right:0;bottom:0;top:var(--mc-top,56px);z-index:20;display:flex;font-size:15px;line-height:1.5;background:${BG};color:inherit}
.mc *{box-sizing:border-box} body.mc-on{overflow:hidden}
.mc-sb{width:300px;flex:0 0 300px;border-right:1px solid ${GRID};display:flex;flex-direction:column;min-height:0;background:${mix(FG2, 4, BG)}}
.mc.shut .mc-sb{margin-left:-300px}
.mc-sbx{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:14px}
.mc-sb h4{margin:0 0 6px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:${FG2};font-weight:600}
.mc-wide{width:100%;text-align:left;border-radius:10px!important;padding:7px 12px!important}
.mc-info{font-size:12.5px;color:${FG2};margin:0}
.mc-main{flex:1;min-width:0;display:flex;flex-direction:column;position:relative}
.mc-top{display:flex;align-items:center;gap:8px;padding:8px 14px;font-size:13px;color:${FG2}}
.mc-top b{color:inherit;font-weight:600}.mc-sp{flex:1}
.mc-ib{font:inherit;font-size:13px;background:transparent;color:inherit;border:1px solid ${GRID};border-radius:999px;padding:4px 10px;cursor:pointer}
.mc-ib.on{border-color:${ACC};color:${ACC}}.mc-tg{border:0;font-size:17px;padding:2px 8px}
.mc-log{flex:1;overflow-y:auto;padding:16px 14px}.mc-col{max-width:780px;margin:0 auto;display:flex;flex-direction:column;gap:14px}
.mc-m{max-width:88%;padding:9px 13px;border-radius:16px;white-space:pre-wrap;word-break:break-word}
.mc-u{align-self:flex-end;background:${mix(ACC, 18, BG)};border-bottom-right-radius:5px}
.mc-a{align-self:flex-start;max-width:100%;width:100%;padding:2px 2px}
.mc-src{font:11px/1.4 ${MONO};color:${FG2};opacity:.8;margin:2px 0 6px}
.mc pre{margin:0;font:12.5px/1.6 ${MONO};white-space:pre-wrap;word-break:break-word}
.mc-code{padding:10px 12px;border-radius:10px;background:${mix(FG2, 9)}}
.mc-v{font-size:12.5px;margin:6px 0 0}.mc-ok{color:${OK}}.mc-bad{color:${BAD}}
.mc-note{font-size:12.5px;color:${FG2};margin:6px 0 0}
.mc-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px}
.mc-btn{font:600 13px/1 inherit;padding:8px 14px;border-radius:999px;border:1px solid ${ACC};background:${mix(ACC, 20)};color:inherit;cursor:pointer}
.mc-btn.ghost{background:transparent;border-color:${GRID}}.mc-btn:disabled{opacity:.45;cursor:default}
.mc-in{flex:1 1 200px;min-width:0;font:inherit;padding:8px 12px;border-radius:10px;border:1px solid ${GRID};background:transparent;color:inherit}
.mc-foot{padding:8px 14px 14px}.mc-foot>div,.mc-foot>p{max-width:780px;margin-left:auto;margin-right:auto}
.mc-chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px!important}
.mc-chip{font:inherit;font-size:12.5px;line-height:1.3;padding:5px 10px;border-radius:999px;border:1px solid ${GRID};background:transparent;color:inherit;cursor:pointer;text-align:left}
.mc-chip:hover,.mc-chip.on{border-color:${ACC}}
.mc-send{display:flex;gap:8px;align-items:flex-end;padding:6px;border:1px solid ${GRID};border-radius:24px;background:${PAPER}}
.mc-send textarea{flex:1;min-width:0;resize:none;font:inherit;padding:8px 12px;border:0;outline:0;background:transparent;color:inherit;max-height:180px}
.mc-hint{font-size:11.5px;color:${FG2};margin-top:6px!important;padding:0 4px}
.mc-hint code{font-family:${MONO}}
.mc-pop{position:absolute;z-index:30;width:min(340px,calc(100vw - 20px));padding:14px;border-radius:12px;border:1px solid ${GRID};background:${PAPER};box-shadow:0 8px 30px rgba(0,0,0,.25);font-size:13px}
.mc-kc{display:flex;gap:8px;align-items:center;font:inherit;font-size:13px;width:100%;background:transparent;color:${FG2};border:1px solid ${GRID};border-radius:10px;padding:7px 10px;cursor:pointer}
.mc-kc.on{color:${ACC};border-color:${ACC}}
.mc-g{min-height:80px}.mc-llms-code,.mc-llms-g,.mc-llms-side{min-width:0}
.mc-bd{display:none}
.mc a{color:${ACC}}.mc code{font-family:${MONO};font-size:.92em}
@media(max-width:860px){
  .mc-sb{position:absolute;top:0;bottom:0;left:0;z-index:25;width:86vw;max-width:320px;transform:translateX(-102%);transition:transform .2s;background:${PAPER}}
  .mc.drw .mc-sb{transform:none}
  .mc.drw .mc-bd{display:block;position:absolute;inset:0;z-index:24;background:rgba(0,0,0,.4)}
}`;

const esc = (s: unknown) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const canon = (p: string) => canonicalPath(p);
const read = (me: any, p: string): Json | undefined => { try { return me(canon(p)); } catch { return undefined; } };
const ptrOf = (v: unknown) => v && typeof v === "object" && !Array.isArray(v) && typeof (v as { __ptr?: unknown }).__ptr === "string" ? (v as { __ptr: string }).__ptr : null;

function ls(k: string, v?: string | null): string {
  try {
    if (v === undefined) return localStorage.getItem(k) || "";
    if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
  } catch { /* private mode */ }
  return "";
}

function nested(flat: Record<string, Json>): Record<string, Json> {
  const rootO: any = {};
  for (const [path, value] of Object.entries(flat)) {
    const parts = canon(path).replace(/\[(\d+)\]/g, ".$1").split(".").filter(Boolean);
    let cur = rootO;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!cur[parts[i]] || typeof cur[parts[i]] !== "object" || Array.isArray(cur[parts[i]])) cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    const ptr = ptrOf(value);
    cur[parts[parts.length - 1]] = ptr ?? value;
  }
  return rootO;
}

type Batch = { ops: Op[] };

function mount(el: HTMLElement) {
  const $ = (s: string) => el.querySelector(s) as HTMLElement;
  let lang: "en" | "es" = "en";
  let turn = 0;
  let live = false;
  let key = ls(KS);
  let busy = false;
  const batches: Batch[] = [];
  const paths = new Set<string>();
  let changed: Record<string, 1> = {};
  const roots: { box: HTMLElement; root: { render: (n: unknown) => void; unmount: () => void }; props: () => Record<string, unknown> }[] = [];

  const mobile = () => !!(window.matchMedia && window.matchMedia("(max-width:860px)").matches);
  el.className = "mc";
  document.body.classList.add("mc-on");
  el.innerHTML = `<aside class="mc-sb"><div class="mc-sbx">
      <button class="mc-ib mc-new mc-wide" type="button">+ New chat</button>
      <div><div class="mc-gh"><h4>State · kernel graph</h4></div><div class="mc-g"></div></div>
      <div><h4>Service keys</h4><button class="mc-kc" type="button" title="xAI API key"><span>xAI · ${esc(MODEL)}</span></button></div>
      <div><h4>About</h4>
        <p class="mc-info">Sentence, then ops, then the kernel graph. FullTrailer yard: geofence, pre-checklist, fault, maintenance alert, warehouse request, work order, technician.</p>
        <p class="mc-info" style="margin-top:4px">Precomputed steps are not a live Grok call. Live sends the sentence to api.x.ai with your key. Nothing is written until you confirm.</p>
        <p class="mc-info" style="margin-top:4px"><a href="/.me/LLMS/">LLMS</a> · <a href="docs.html">Grok adapter docs</a></p>
      </div>
    </div></aside><div class="mc-bd"></div>
    <div class="mc-main"><div class="mc-top"><button class="mc-ib mc-tg" type="button" aria-label="sidebar">☰</button><b>Grok</b><span class="mc-mode">precomputed</span><span class="mc-sp"></span>
      <button class="mc-ib mc-lv" type="button" title="Use your own xAI key">Live</button></div>
      <div class="mc-log" aria-live="polite"><div class="mc-col"></div></div>
      <div class="mc-foot"><div class="mc-chips"></div><div class="mc-send"><textarea class="mc-t" rows="1" placeholder="Sentence for the kernel"></textarea><button class="mc-btn mc-go" type="button">Send</button></div>
      <p class="mc-hint">One yard step at a time. The kernel dry-runs the ops. Confirm writes them.</p></div></div>
    <div class="mc-pop" hidden><div style="font-weight:600;margin-bottom:6px">Keychain · xAI · ${esc(MODEL)}</div>
      <div class="mc-row" style="margin:0"><input class="mc-in mc-k" type="password" autocomplete="off" placeholder="xAI API key" aria-label="xAI API key"></div>
      <div class="mc-row"><button class="mc-btn mc-ksave" type="button">Save</button><button class="mc-btn ghost mc-kdel" type="button">Remove</button><button class="mc-btn ghost mc-kx" type="button">Close</button></div>
      <p class="mc-note">Stored in this browser. Sent only to <code>api.x.ai</code>.</p></div>`;

  const scr = $(".mc-log"), log = $(".mc-col"), ta = $(".mc-t") as HTMLTextAreaElement;
  const thread = () => D.threads[lang] || [];
  const fit = () => {
    const tb = document.querySelector(".topbar") || document.querySelector("header");
    const t = tb ? Math.max(0, tb.getBoundingClientRect().bottom) : 56;
    el.style.setProperty("--mc-top", t + "px");
  };
  fit(); window.addEventListener("resize", fit); setTimeout(fit, 400);

  $(".mc-tg").onclick = () => { if (mobile()) el.classList.toggle("drw"); else el.classList.toggle("shut"); };
  $(".mc-bd").onclick = () => el.classList.remove("drw");

  const pop = $(".mc-pop");
  const keyEl = $(".mc-k") as HTMLInputElement;
  function openKeys() {
    const r = $(".mc-kc").getBoundingClientRect(), m = el.getBoundingClientRect();
    pop.style.left = Math.max(10, Math.min(r.left - m.left, m.width - 350)) + "px";
    pop.style.bottom = Math.max(10, m.bottom - r.top + 6) + "px";
    pop.style.top = "";
    keyEl.value = "";
    keyEl.placeholder = key ? "Key saved · paste to replace" : "xAI API key";
    pop.hidden = false; keyEl.focus();
  }
  function keyUI() {
    $(".mc-kc").classList.toggle("on", !!key);
    $(".mc-kc").title = key ? "xAI API key saved" : "Add your xAI API key";
  }
  $(".mc-kc").onclick = () => { pop.hidden ? openKeys() : (pop.hidden = true); };
  $(".mc-kx").onclick = () => { pop.hidden = true; };
  $(".mc-ksave").onclick = () => { const k = keyEl.value.trim(); if (!k) return; key = k; ls(KS, k); keyEl.value = ""; keyUI(); setLive(true); pop.hidden = true; };
  keyEl.onkeydown = (e) => { if (e.key === "Enter") $(".mc-ksave").click(); };
  $(".mc-kdel").onclick = () => { key = ""; ls(KS, null); keyUI(); setLive(false); pop.hidden = true; };
  function setLive(on: boolean) {
    live = on; $(".mc-lv").classList.toggle("on", on);
    $(".mc-mode").textContent = on ? "live · " + MODEL : "precomputed";
    ta.placeholder = on ? "Sentence for " + MODEL : "Sentence for the kernel";
  }
  $(".mc-lv").onclick = () => { if (live) return setLive(false); if (!key) return openKeys(); setLive(true); };

  function build(): any {
    const me = newME();
    for (const b of batches) applyOps(me, b.ops, { confirm: true });
    return me;
  }
  function known(): string[] { return [...paths]; }

  function graphOf(me: any, list: string[], ch: Record<string, 1>) {
    const nodes: { path: string; value: unknown; derived?: boolean }[] = [];
    const edges: { from: string; to: string }[] = [];
    const seen = new Set<string>();
    const add = (p: string) => { p = canon(p); if (!p || seen.has(p)) return; seen.add(p); const v = read(me, p); const ptr = ptrOf(v);
      let derived = false;
      try { const x = me.explain(p); if (x && x.expr) { derived = true; for (const f of (x.meta && x.meta.dependsOn) || []) edges.push({ from: canon(String(f)), to: p }); } } catch { /* leaf */ }
      if (ptr) edges.push({ from: p, to: canon(ptr) });
      nodes.push({ path: p, value: ptr ? "→ " + ptr : v, derived });
    };
    list.forEach(add);
    edges.forEach((e) => add(e.to));
    return { nodes, edges, changed: Object.keys(ch).filter((p) => seen.has(canon(p))) };
  }

  const LL = () => root.GUI && root.GUI.LLMS && root.ReactDOM ? root.GUI.LLMS : null;
  function draw(r: typeof roots[0]) { r.root.render(React!.createElement(LL(), r.props())); }
  function mountLLMS(box: HTMLElement, props: () => Record<string, unknown>) {
    const r = { box, root: root.ReactDOM!.createRoot(box), props };
    roots.push(r); draw(r); return r;
  }

  function renderSide() {
    const box = $(".mc-g");
    const me = paths.size ? build() : null;
    if (!me || !LL()) { box.innerHTML = '<p class="mc-note">Empty. Confirmed ops from the chat build the kernel graph here.</p>'; return; }
    const g = graphOf(me, known(), changed);
    box.innerHTML = '<div class="mc-llms-side"></div>';
    mountLLMS(box.firstChild as HTMLElement, () => ({ graph: { nodes: g.nodes, edges: g.edges }, changed: g.changed, parts: ["graph"], graphMode: "static", graphHeight: 420, colors: "css" }));
  }

  function fresh() {
    batches.length = 0; paths.clear(); changed = {}; turn = 0;
    roots.splice(0).forEach((r) => { try { r.root.unmount(); } catch { /* gone */ } });
    log.innerHTML = ""; ta.value = ""; chips(); renderSide();
  }
  $(".mc-new").onclick = () => { if (busy) return; fresh(); el.classList.remove("drw"); ta.focus(); };

  function chips() {
    const box = $(".mc-chips"); box.innerHTML = "";
    (["en", "es"] as const).forEach((l) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "mc-chip" + (l === lang ? " on" : "");
      b.textContent = l === "en" ? "English" : "Español";
      b.onclick = () => { if (busy || l === lang) return; lang = l; fresh(); };
      box.appendChild(b);
    });
    const th = thread();
    if (turn < th.length && !busy) {
      const b = document.createElement("button"); b.type = "button"; b.className = "mc-chip";
      b.textContent = (turn ? "Next → " : "") + th[turn].text;
      b.title = "Step " + (turn + 1) + " of " + th.length;
      b.onclick = () => step();
      box.appendChild(b);
    }
  }

  function bubble(cls: string, html: string) {
    const d = document.createElement("div"); d.className = "mc-m " + cls; d.innerHTML = html; log.appendChild(d);
    scr.scrollTop = scr.scrollHeight; return d;
  }

  function remember(ops: Op[]) {
    for (const p of touchedPaths(ops, known())) paths.add(canon(p));
    for (const o of ops) if (o.op === "pointer") paths.add(canon(o.target));
    changed = {};
    for (const p of touchedPaths(ops, known())) changed[canon(p)] = 1;
  }

  function proposal(host: HTMLElement, ops: Op[], src: string) {
    const v = validateOps({ ops });
    let errors = v.errors;
    if (!errors.length) errors = refErrors(v.ops, known());
    let html = '<div class="mc-src">' + esc(src) + "</div>";
    if (errors.length) {
      host.innerHTML = html + '<div class="mc-v mc-bad">✗ ' + errors.map(esc).join("<br>✗ ") + '</div><div class="mc-note">Nothing was written.</div>';
      return;
    }
    const me = build();
    try { applyOps(me, v.ops, { dryRun: true }); } catch (e) {
      host.innerHTML = html + '<div class="mc-v mc-bad">✗ ' + esc(e instanceof Error ? e.message : e) + "</div>";
      return;
    }
    const useL = !!LL();
    html += useL ? '<div class="mc-llms-code"></div>' : "<pre class=\"mc-code\">" + esc(JSON.stringify(v.ops, null, 2)) + "</pre>";
    html += '<div class="mc-v mc-ok">✓ validated · dry-run ok</div>';
    html += useL ? '<div class="mc-llms-g"></div>' : "";
    html += '<div class="mc-row"><button class="mc-btn mc-yes" type="button">Confirm</button><button class="mc-btn ghost mc-no" type="button">Discard</button><span class="mc-out mc-note" style="margin:0"></span></div>';
    host.innerHTML = html;
    const preview = known().concat(touchedPaths(v.ops, known()));
    for (const o of v.ops) if (o.op === "pointer") preview.push(canon(o.target));
    const before = new Set(paths);
    const tmp = build();
    applyOps(tmp, v.ops, { dryRun: true });
    const ch: Record<string, 1> = {};
    for (const p of touchedPaths(v.ops, known())) ch[canon(p)] = 1;
    const g = graphOf(tmp, preview, ch);
    if (useL) {
      mountLLMS(host.querySelector(".mc-llms-code") as HTMLElement, () => ({ ops: v.ops, parts: ["syntax"], colors: "css" }));
      mountLLMS(host.querySelector(".mc-llms-g") as HTMLElement, () => ({ graph: { nodes: g.nodes, edges: g.edges }, explain: explainOf(tmp, g), changed: g.changed, parts: ["graph", "explain"], graphMode: "static", graphHeight: 280, colors: "css", pending: !host.dataset.applied }));
    }
    const done = (msg: string, cls: string) => {
      host.querySelectorAll(".mc-yes,.mc-no").forEach((b) => b.remove());
      const o = host.querySelector(".mc-out") as HTMLElement; o.className = "mc-out mc-note " + cls; o.textContent = msg;
    };
    host.querySelector(".mc-no")!.addEventListener("click", () => done("Discarded. Nothing changed.", ""));
    host.querySelector(".mc-yes")!.addEventListener("click", () => {
      try {
        batches.push({ ops: v.ops });
        build();
        for (const p of preview) if (!before.has(canon(p)) || ch[canon(p)]) paths.add(canon(p));
        remember(v.ops);
        host.dataset.applied = "1";
        done("Applied.", "mc-ok");
        turn += 1; chips(); renderSide();
      } catch (e) { batches.pop(); done(e instanceof Error ? e.message : String(e), "mc-bad"); }
    });
  }

  function explainOf(me: any, g: { nodes: { path: string; derived?: boolean }[] }) {
    return g.nodes.filter((n) => n.derived).map((n) => { try { return JSON.parse(JSON.stringify(me.explain(n.path))); } catch { return null; } }).filter(Boolean);
  }

  function showTurn(t: Turn) {
    bubble("mc-u", esc(t.text));
    const src = "precomputed · " + MODEL + " · not a live call";
    proposal(bubble("mc-a", ""), t.ops, src);
  }

  function step() {
    const t = thread()[turn]; if (!t || busy) return;
    if (live) return send(t.text);
    showTurn(t);
  }

  async function send(text: string) {
    text = text.trim(); if (!text || busy) return;
    ta.value = "";
    bubble("mc-u", esc(text));
    if (!live) {
      const hit = thread().find((t) => t.text === text);
      if (!hit) { bubble("mc-a", '<div class="mc-note">Precomputed mode only replays the FullTrailer steps. Switch to Live, or use the next step above.</div>'); return; }
      proposal(bubble("mc-a", ""), hit.ops, "precomputed · " + MODEL + " · not a live call");
      return;
    }
    if (!key) { bubble("mc-a", '<div class="mc-note">xAI API key is not set.</div>'); openKeys(); return; }
    const host = bubble("mc-a", '<div class="mc-note">…</div>');
    busy = true; ($(".mc-go") as HTMLButtonElement).disabled = true; chips();
    const t0 = performance.now();
    try {
      const me = paths.size ? build() : null;
      const flat: Record<string, Json> = {};
      if (me) for (const p of known()) flat[p] = read(me, p) as Json;
      const r = await parse({ text, state: nested(flat) }, { model: grokModel({ apiKey: key }) });
      const ms = Math.round(performance.now() - t0);
      const src = "live · " + MODEL + " · " + ms + " ms" + (r.attempts > 1 ? " · " + r.attempts + " tries" : "");
      if (!r.ok) { host.innerHTML = '<div class="mc-src">' + esc(src) + '</div><div class="mc-v mc-bad">✗ ' + r.errors.map(esc).join("<br>✗ ") + "</div>"; return; }
      host.innerHTML = ""; proposal(host, r.ops, src);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      host.innerHTML = '<div class="mc-v mc-bad">' + esc(key ? msg.split(key).join("…") : msg) + "</div>";
    } finally { busy = false; ($(".mc-go") as HTMLButtonElement).disabled = false; chips(); }
  }

  ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(ta.value); } };
  $(".mc-go").onclick = () => send(ta.value);
  keyUI(); setLive(!!key); chips(); renderSide();
}

function GrokDemo() {
  const ref = React!.useRef<HTMLDivElement | null>(null);
  React!.useEffect(() => {
    if (!document.getElementById("gk-css")) { const s = document.createElement("style"); s.id = "gk-css"; s.textContent = CSS; document.head.appendChild(s); }
    if (ref.current && !ref.current.dataset.on) { ref.current.dataset.on = "1"; mount(ref.current); }
  }, []);
  return React!.createElement("div", { ref });
}

root.LandingLive = Object.assign(root.LandingLive || {}, { GrokDemo });

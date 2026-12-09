// Grok card on /LLMS/. Same request path as grokModel(): xAI chat completions, then parse() dry-runs on a throwaway kernel.
import { grokModel } from "../adapters/grok.ts";
import { parse } from "../parse.ts";
import type { ParseResult } from "../types.ts";

const KS = "llms-xai-key";
const React = (globalThis as { React?: { createElement: (...a: unknown[]) => unknown; useState: <T>(v: T | (() => T)) => [T, (v: T | ((p: T) => T)) => void] } }).React;
const h = React?.createElement;
const useState = React?.useState;

function stored(): string {
  try { return localStorage.getItem(KS) || ""; } catch { return ""; }
}
function store(v: string | null) {
  try { if (v === null) localStorage.removeItem(KS); else localStorage.setItem(KS, v); } catch { /* private mode */ }
}
function hideKey(s: string, key: string) { return key ? s.split(key).join("…") : s; }

function formatResult(r: ParseResult): string {
  if (!r.ok) return r.errors.join("\n");
  const head = "ok · " + r.ops.length + (r.ops.length === 1 ? " op" : " ops") + (r.attempts > 1 ? " · " + r.attempts + " tries" : "");
  const ops = r.ops.map((o) => JSON.stringify(o));
  const diff = r.diff.map((d) => d.path + ": " + JSON.stringify(d.before) + " → " + JSON.stringify(d.after));
  return [head, ...ops, ...(diff.length ? ["", ...diff] : [])].join("\n");
}

export async function runGrok(key: string, text: string): Promise<string> {
  const model = grokModel({ apiKey: key });
  const r = await parse({ text, state: {} }, { model });
  return formatResult(r);
}

const field = {
  font: "inherit", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", fontSize: ".8rem",
  color: "text.primary", bgcolor: "background.default", border: 1, borderColor: "divider", borderRadius: "8px",
  px: 1, py: .75, width: "100%", boxSizing: "border-box", outline: "none",
  "&:focus": { borderColor: "primary.main" },
};
const btn = (ghost?: boolean) => ({
  font: "inherit", fontSize: ".8rem", fontWeight: 700, cursor: "pointer",
  color: ghost ? "text.secondary" : "primary.main", bgcolor: "transparent",
  border: 1, borderColor: ghost ? "divider" : "primary.main", borderRadius: "8px",
  px: 1.5, py: .75,
  "&:disabled": { opacity: .5, cursor: "default" },
});

export function GrokAdapter() {
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState(stored);
  const [text, setText] = useState("");
  const [out, setOut] = useState("");
  const [bad, setBad] = useState(false);
  const [busy, setBusy] = useState(false);
  const Box = (globalThis as { GUI?: { Atoms?: { Box?: unknown } } }).GUI?.Atoms?.Box;

  async function onRun() {
    const typed = draft.trim();
    const key = typed || saved;
    if (!key) { setBad(true); setOut("xAI API key is not set."); return; }
    if (!text.trim()) { setBad(true); setOut("Text is required."); return; }
    if (typed) { store(typed); setSaved(typed); setDraft(""); }
    setBusy(true); setOut(""); setBad(false);
    try {
      const body = await runGrok(key, text);
      setBad(!body.startsWith("ok"));
      setOut(body);
    } catch (e) {
      setBad(true);
      setOut(hideKey(e instanceof Error ? e.message : String(e), key));
    } finally { setBusy(false); }
  }
  function onRemove() { store(null); setSaved(""); setDraft(""); }

  if (!h || !Box) return null;
  return h(Box, { component: "section", "aria-label": "xAI adapter", sx: {
    display: "flex", flexDirection: "row", alignItems: "stretch", minHeight: 140, overflow: "hidden",
    border: 1, borderColor: "divider", borderRadius: "12px", bgcolor: "background.paper", color: "text.primary", minWidth: 0,
    transition: "border-color .14s, box-shadow .14s", "&:hover": { borderColor: "primary.main", boxShadow: 3 },
  } },
    h(Box, { "aria-hidden": "true", sx: { width: "clamp(140px, 45%, 240px)", minHeight: 140, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: "action.hover", fontSize: "1.5rem", fontWeight: 800, letterSpacing: ".04em" } }, "xAI"),
    h(Box, { sx: { display: "flex", flexDirection: "column", justifyContent: "center", gap: .75, px: 2.5, py: 2, flex: 1, minWidth: 0 } },
      h(Box, { component: "div", sx: { fontSize: "1.1rem", fontWeight: 800, lineHeight: 1.2, color: "text.primary" } }, "xAI · grok-4.7"),
      h(Box, { component: "div", sx: { fontSize: ".875rem", color: "text.secondary", lineHeight: 1.5 } }, "Built · unit-tested with mocks · eval not run yet (no API key)."),
      h(Box, { component: "a", href: "https://github.com/neurons-me/.me/blob/main/LLMS/typescript/src/adapters/grok.ts", sx: { fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", fontSize: ".75rem", color: "primary.main", textDecoration: "none", overflowWrap: "anywhere", "&:hover": { textDecoration: "underline" } } }, "me://LLMS/adapters/grok"),
      h(Box, { component: "input", type: "password", value: draft, placeholder: saved ? "Key saved · paste to replace" : "xAI API key", "aria-label": "xAI API key", autoComplete: "off", spellCheck: false, onChange: (e: { target: { value: string } }) => setDraft(e.target.value), sx: field }),
      h(Box, { component: "input", type: "text", value: text, placeholder: "Sentence", "aria-label": "Sentence", autoComplete: "off", onChange: (e: { target: { value: string } }) => setText(e.target.value), onKeyDown: (e: { key: string; preventDefault: () => void }) => { if (e.key === "Enter") { e.preventDefault(); onRun(); } }, sx: field }),
      h(Box, { sx: { display: "flex", gap: 1 } },
        h(Box, { component: "button", type: "button", onClick: onRun, disabled: busy, sx: btn(false) }, busy ? "Running" : "Run"),
        h(Box, { component: "button", type: "button", onClick: onRemove, disabled: !saved && !draft, sx: btn(true) }, "Remove")),
      h(Box, { component: "p", sx: { m: 0, fontSize: ".75rem", lineHeight: 1.45, color: "text.secondary" } }, "Stored in this browser. Sent only to api.x.ai. The kernel dry-runs the ops. Nothing is written."),
      out ? h(Box, { component: "pre", sx: { m: 0, maxHeight: 160, overflow: "auto", whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", fontSize: ".75rem", lineHeight: 1.45, color: bad ? "error.main" : "text.primary" } }, out) : null,
    ));
}

function bindStatic() {
  const form = document.querySelector("#static-landing .grok-form") as HTMLFormElement | null;
  if (!form || form.dataset.bound) return;
  form.dataset.bound = "1";
  const keyEl = form.querySelector(".grok-key") as HTMLInputElement;
  const textEl = form.querySelector(".grok-text") as HTMLInputElement;
  const outEl = form.querySelector(".grok-out") as HTMLElement;
  if (stored()) keyEl.placeholder = "Key saved · paste to replace";
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (document.documentElement.classList.contains("gui-on")) return;
    const typed = keyEl.value.trim();
    const key = typed || stored();
    const text = textEl.value;
    if (!key) { outEl.textContent = "xAI API key is not set."; return; }
    if (!text.trim()) { outEl.textContent = "Text is required."; return; }
    if (typed) { store(typed); keyEl.value = ""; keyEl.placeholder = "Key saved · paste to replace"; }
    outEl.textContent = "";
    try { outEl.textContent = await runGrok(key, text); }
    catch (err) { outEl.textContent = hideKey(err instanceof Error ? err.message : String(err), key); }
  });
  const rm = form.querySelector(".grok-rm");
  if (rm) rm.addEventListener("click", () => { store(null); keyEl.value = ""; keyEl.placeholder = "xAI API key"; });
}

const live = (globalThis as { LandingLive?: Record<string, unknown> }).LandingLive || {};
(globalThis as { LandingLive?: Record<string, unknown> }).LandingLive = Object.assign(live, { GrokAdapter });
if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindStatic);
  else bindStatic();
}

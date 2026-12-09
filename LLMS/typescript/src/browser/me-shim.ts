// Browser stand-in for `import { ME } from "this.me"`. The page loads the UMD (window.Me) before this bundle.
function ctor() {
  const Me = (globalThis as { Me?: { ME?: new (...a: unknown[]) => unknown; default?: new (...a: unknown[]) => unknown } }).Me;
  const C = Me && (Me.ME || Me.default || (Me as unknown as new (...a: unknown[]) => unknown));
  if (typeof C !== "function") throw new Error("this.me kernel is not loaded");
  return C;
}

/** `new ME()` returns a kernel instance from the UMD already on the page. */
export function ME(this: unknown, ...args: unknown[]) {
  return new (ctor())(...args);
}

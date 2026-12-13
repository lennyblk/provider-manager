export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// A "label value" line used by cards and panels.
export function row(label: string, value: string, valueCls = "hi"): HTMLDivElement {
  const r = el("div", "row");
  r.append(el("span", "dim", label), el("span", valueCls, value));
  return r;
}

import { CONFIG } from "../data/config";
import { clampPanels, compactToolbar, type PanelSizes } from "./layout";

// Lets the player drag the gutters to resize the side panels and the bottom bar.
export function mountPanelResize(app: HTMLElement): void {
  let sizes: PanelSizes = { ...CONFIG.panels.default };
  const bottom = document.getElementById("bottom")!;
  const half = CONFIG.panels.gutter / 2;

  function apply(next: PanelSizes): void {
    sizes = clampPanels(next, { w: window.innerWidth, h: window.innerHeight });
    app.style.setProperty("--left", `${sizes.left}px`);
    app.style.setProperty("--right", `${sizes.right}px`);
    app.style.setProperty("--bottom", `${sizes.bottom}px`);
    bottom.classList.toggle("compact", compactToolbar(sizes.bottom));
  }

  function drag(id: string, move: (e: PointerEvent) => Partial<PanelSizes>): void {
    const g = document.getElementById(id)!;
    g.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      g.setPointerCapture(e.pointerId);
      g.classList.add("drag");
    });
    g.addEventListener("pointermove", (e) => {
      if (g.hasPointerCapture(e.pointerId)) apply({ ...sizes, ...move(e) });
    });
    const end = (e: PointerEvent) => {
      if (g.hasPointerCapture(e.pointerId)) g.releasePointerCapture(e.pointerId);
      g.classList.remove("drag");
    };
    g.addEventListener("pointerup", end);
    g.addEventListener("pointercancel", end);
  }

  drag("g-left", (e) => ({ left: e.clientX - half }));
  drag("g-right", (e) => ({ right: window.innerWidth - e.clientX - half }));
  drag("g-bottom", (e) => ({ bottom: window.innerHeight - e.clientY - half }));
  window.addEventListener("resize", () => apply(sizes));
  apply(sizes);
}

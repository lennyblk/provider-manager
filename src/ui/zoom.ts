import { t } from "../i18n";
import { el } from "./dom";

const STEP = 1.25;

// Zoom buttons over the floor: out, current level (click: back to 100 %), in.
export function mountZoom(
  root: HTMLElement,
  onZoom: (factor: number) => void,
  onReset: () => void,
): { update(zoom: number): void } {
  const box = el("div", "zoom");
  const button = (text: string, title: string, on: () => void) => {
    const b = el("button", "", text);
    b.type = "button";
    b.title = title;
    b.setAttribute("aria-label", title);
    b.addEventListener("click", on);
    box.append(b);
    return b;
  };
  button("−", t("zoom.out"), () => onZoom(1 / STEP));
  const level = button("", t("zoom.reset"), onReset);
  level.classList.add("level");
  button("+", t("zoom.in"), () => onZoom(STEP));
  root.querySelector(".zoom")?.remove();
  root.append(box);
  let shown = "";
  return {
    update(zoom: number) {
      const text = `${Math.round(zoom * 100)} %`;
      if (text !== shown) level.textContent = shown = text;
    },
  };
}

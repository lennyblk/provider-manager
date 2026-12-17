import { t } from "../i18n";
import { el } from "./dom";
import { placeCard, segments, type Box } from "./tutorial-layout";

// A one-off card: the first rack of a game played without the tutorial, and the first breakdown.
// Returns a function that keeps it in place, and closes it when given null.
export function showFirstHelp(kind: "rack" | "fault", onClose: () => void): { place(target: Box | null): void; close(): void } {
  const box = el("div", "tuto");
  const arrow = el("i", "tuto-arrow");
  const body = el("div", "tuto-body");
  const text = el("p");
  for (const s of segments(t(`help.${kind}.text`))) text.append(s.accent ? el("b", `k ${s.accent}`, s.text) : s.text);
  const ok = el("button", "next", t("help.ok"));
  ok.type = "button";
  const actions = el("div", "cactions");
  actions.append(ok);
  body.append(el("div", "tuto-title", t(`help.${kind}.title`)), text, actions);
  box.append(arrow, body);
  box.style.setProperty("--accent", kind === "fault" ? "var(--alert)" : "var(--cold)");
  document.body.append(box);
  const close = () => box.remove();
  ok.addEventListener("click", () => {
    close();
    onClose();
  });
  return {
    close,
    place(target) {
      if (!target) return;
      const at = placeCard(target, { w: box.offsetWidth, h: box.offsetHeight }, { w: window.innerWidth, h: window.innerHeight });
      box.dataset.side = at.side;
      box.style.left = `${at.x}px`;
      box.style.top = `${at.y}px`;
      box.style.setProperty("--arrow", `${at.arrow}px`);
    },
  };
}

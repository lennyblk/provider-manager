import { getLang, t, type Lang } from "../i18n";
import { el } from "./dom";
import { placeCard, segments, type Box } from "./tutorial-layout";
import { needsButton, STEPS, type Accent, type Tour } from "./tutorial-steps";

export interface TutorialView {
  update(tour: Tour | null): void;
  // Moves the card and the blinking frame next to what must be clicked; null: nothing to point at.
  point(target: Box | null, accent: Accent): void;
}

// The tutorial card. It follows the place to click and never blocks the game.
export function mountTutorial(
  on: { next(): void; skip(): void; lang(l: Lang): void },
): TutorialView {
  for (const old of document.querySelectorAll(".tuto, .tuto-spot")) old.remove();
  const box = el("div", "tuto");
  const spot = el("div", "tuto-spot");
  const arrow = el("i", "tuto-arrow");
  const body = el("div", "tuto-body");
  box.append(arrow, body);
  box.hidden = spot.hidden = true;
  document.body.append(spot, box);
  let shown = "";

  const button = (label: string, cls: string, run: () => void) => {
    const b = el("button", cls, label);
    b.type = "button";
    b.addEventListener("click", run);
    return b;
  };

  return {
    update(tour) {
      box.hidden = !tour;
      if (!tour) spot.hidden = true;
      const key = tour ? `${tour.step} ${tour.already}` : "";
      if (!tour || key === shown) return;
      shown = key;
      const name = STEPS[tour.step]!;
      const last = tour.step === STEPS.length - 1;

      const head = el("div", "tuto-head");
      const langs = el("div", "langs");
      for (const l of ["fr", "en"] as const) langs.append(button(l, l === getLang() ? "on" : "", () => on.lang(l)));
      head.append(el("span", "dim", `${t("tuto.title")} ${tour.step + 1}/${STEPS.length}`), langs);

      const text = el("p");
      for (const s of segments(t(`tuto.${name}.text`))) {
        text.append(s.accent ? el("b", `k ${s.accent}`, s.text) : s.text);
      }
      const actions = el("div", "cactions");
      if (!last) actions.append(button(t("tuto.skip"), "skip", on.skip));
      if (needsButton(tour)) actions.append(button(t(last ? "tuto.done" : "tuto.next"), "next", on.next));
      else actions.append(el("span", "dim", t("tuto.waiting")));
      body.replaceChildren(head, el("div", "tuto-title", t(`tuto.${name}.title`)), text, actions);
    },

    point(target, accent) {
      if (box.hidden) return;
      box.style.setProperty("--accent", `var(--${accent})`);
      spot.style.setProperty("--accent", `var(--${accent})`);
      spot.hidden = !target;
      if (!target) {
        delete box.dataset.side;
        box.style.left = box.style.top = "";
        return;
      }
      Object.assign(spot.style, {
        left: `${target.x - 4}px`, top: `${target.y - 4}px`, width: `${target.w + 8}px`, height: `${target.h + 8}px`,
      });
      const at = placeCard(target, { w: box.offsetWidth, h: box.offsetHeight }, { w: window.innerWidth, h: window.innerHeight });
      box.dataset.side = at.side;
      box.style.left = `${at.x}px`;
      box.style.top = `${at.y}px`;
      box.style.setProperty("--arrow", `${at.arrow}px`);
    },
  };
}

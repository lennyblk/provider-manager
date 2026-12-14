import { t } from "../i18n";
import { el } from "./dom";
import { needsButton, STEPS, type Tour } from "./tutorial-steps";

// The tutorial card over the floor. It never blocks the game.
export function mountTutorial(
  root: HTMLElement,
  onNext: () => void,
  onSkip: () => void,
): { update(tour: Tour | null): void } {
  root.querySelector(".tuto")?.remove();
  const box = el("div", "tuto");
  root.append(box);
  let shown = "";
  return {
    update(tour: Tour | null) {
      const key = tour ? `${tour.step} ${tour.already}` : "";
      box.hidden = !tour;
      if (!tour || key === shown) return;
      shown = key;
      const name = STEPS[tour.step]!;
      const last = tour.step === STEPS.length - 1;
      const button = (label: string, cls: string, run: () => void) => {
        const b = el("button", cls, label);
        b.type = "button";
        b.addEventListener("click", run);
        return b;
      };
      const actions = el("div", "cactions");
      if (!last) actions.append(button(t("tuto.skip"), "skip", onSkip));
      if (needsButton(tour)) actions.append(button(t(last ? "tuto.done" : "tuto.next"), "next", onNext));
      else actions.append(el("span", "dim", t("tuto.waiting")));
      box.replaceChildren(
        el("div", "dim", `${t("tuto.title")} ${tour.step + 1}/${STEPS.length}`),
        el("div", "hi", t(`tuto.${name}.title`)),
        el("p", "", t(`tuto.${name}.text`)),
        actions,
      );
    },
  };
}

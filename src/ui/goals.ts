import { fmtEur, t, type Key } from "../i18n";
import { activeGoals, GOALS, type Goal } from "../sim/goals";
import type { GameState } from "../sim/state";
import { el, row } from "./dom";

export const goalName = (g: Goal) => t(`goal.${g.id}` as Key, { n: g.target });

// The three open goals, with how far the player is.
export function goalsSection(state: GameState): HTMLElement {
  const s = el("section");
  s.append(el("h2", "dim", `${t("panel.goals")} (${state.goalsDone.length}/${GOALS.length})`));
  const open = activeGoals(state);
  if (open.length === 0) s.append(el("p", "cold", t("goal.all")));
  for (const g of open) {
    const have = Math.min(g.target, g.value(state));
    const box = el("div", "goal");
    box.append(el("div", "hi", goalName(g)), row(`${have} / ${g.target}`, `+${fmtEur(g.reward)}`, "cold"));
    const bar = el("div", "goal-bar");
    const fill = el("i");
    fill.style.width = `${(100 * have) / g.target}%`;
    bar.append(fill);
    box.append(bar);
    s.append(box);
  }
  return s;
}

// A short announcement over the floor when a goal is reached; several stack.
export function announce(text: string): void {
  let stack = document.querySelector(".toasts");
  if (!stack) document.body.append((stack = el("div", "toasts")));
  const box = el("div", "toast", text);
  stack.append(box);
  setTimeout(() => box.remove(), 4000);
}

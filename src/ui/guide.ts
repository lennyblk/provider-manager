import { t } from "../i18n";
import { el } from "./dom";

const SECTIONS = ["room", "rack", "network", "stuck"] as const;

// What a sound data centre looks like, read from the menu at any time.
export function showGuide(): void {
  document.getElementById("guide")?.remove();
  const back = el("div");
  back.id = "guide";
  const box = el("div", "guidebox");
  box.append(el("h1", "hi", t("guide.title")));
  for (const s of SECTIONS) {
    box.append(el("h2", "cold", t(`guide.${s}.title`)), el("pre", "", t(`guide.${s}.text`)));
  }
  const close = el("button", "", t("guide.close"));
  close.type = "button";
  close.addEventListener("click", () => back.remove());
  box.append(close);
  back.append(box);
  document.body.append(back);
}

import { fmtClock, getLang, t, type Lang } from "../i18n";
import { el } from "./dom";

export interface MenuView {
  over: "cash" | "reputation" | null;
  canResume: boolean;
  canSave: boolean;
  files: boolean; // the browser can read and write save files
  file: string | null;
  savedAt: number | null; // game minute of the last save
  minute: number;
  error: "load" | "save" | null;
  confirming: "new" | "load" | null; // that button now means "abandon and go on"
}

export interface MenuActions {
  resume(): void;
  newGame(): void;
  load(): void;
  save(): void;
  lang(l: Lang): void;
}

// The menu over the game; `null` closes it.
export function showMenu(view: MenuView | null, on: MenuActions): void {
  document.getElementById("menu")?.remove();
  if (!view) return;
  const back = el("div");
  back.id = "menu";
  const box = el("div", "menubox");
  box.append(el("h1", "hi", "provider manager"));
  if (view.over) {
    box.append(
      el("h2", "alert", t("menu.over")),
      el("p", "", t(`menu.over.${view.over}`)),
      el("p", "dim", `${t("menu.reached")} ${fmtClock(view.minute)}`),
    );
  }
  const button = (label: string, run: () => void, disabled = false) => {
    const b = el("button", "", label);
    b.type = "button";
    b.disabled = disabled;
    b.addEventListener("click", run);
    box.append(b);
  };
  if (view.canResume) button(t("menu.resume"), on.resume);
  button(t(view.confirming === "new" ? "menu.confirm" : "menu.new"), on.newGame);
  button(t(view.confirming === "load" ? "menu.confirm" : "menu.load"), on.load, !view.files);
  if (view.canSave) button(t("menu.save"), on.save, !view.files);

  if (view.confirming) box.append(el("p", "heat", t("menu.discard")));

  if (!view.files) box.append(el("p", "heat", t("menu.nofiles")));
  else if (view.file) {
    const at = view.savedAt === null ? "" : ` · ${t("menu.savedAt")} ${fmtClock(view.savedAt)}`;
    box.append(el("p", "dim", `${view.file}${at}`), el("p", "dim", t("menu.auto")));
  } else box.append(el("p", "dim", t("menu.nofile")));
  if (view.error) box.append(el("p", "alert", t(`menu.error.${view.error}`)));

  const langs = el("div", "langs");
  for (const l of ["fr", "en"] as const) {
    const b = el("button", l === getLang() ? "on" : "", l);
    b.type = "button";
    b.addEventListener("click", () => on.lang(l));
    langs.append(b);
  }
  box.append(langs);
  back.append(box);
  document.body.append(back);
}

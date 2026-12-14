// Where the game is kept: one save in the browser's own storage.
const BROWSER_KEY = "provider-manager.save";

export function readBrowserSave(): string | null {
  try {
    return localStorage.getItem(BROWSER_KEY);
  } catch {
    return null;
  }
}

// False if the browser refuses (storage blocked or full).
export function writeBrowserSave(text: string): boolean {
  try {
    localStorage.setItem(BROWSER_KEY, text);
    return true;
  } catch {
    return false;
  }
}

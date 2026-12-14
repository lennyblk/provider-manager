// The save file on the player's computer, through the File System Access API
// (Chrome and Edge). The pickers are not in TypeScript's DOM types yet.
type Handle = FileSystemFileHandle & {
  requestPermission?(o: { mode: "readwrite" }): Promise<PermissionState>;
};
interface Pickers {
  showSaveFilePicker?(o: object): Promise<Handle>;
  showOpenFilePicker?(o: object): Promise<Handle[]>;
}
const pickers = window as unknown as Pickers;
const TYPES = [{ description: "provider-manager", accept: { "application/json": [".json"] } }];

export const filesSupported = (): boolean => !!pickers.showSaveFilePicker && !!pickers.showOpenFilePicker;

let handle: Handle | null = null;
let queue: Promise<unknown> = Promise.resolve();

export const fileName = (): string | null => handle?.name ?? null;
export const forgetFile = (): void => {
  handle = null;
};

// Asks where to save. False if the player cancels.
export async function chooseSaveFile(): Promise<boolean> {
  try {
    handle = await pickers.showSaveFilePicker!({ suggestedName: "provider-manager.json", types: TYPES });
    return true;
  } catch {
    return false;
  }
}

// Asks for a save to open; its text, or null if the player cancels. The file is
// only kept for later saves once `keep` is called, when its content is valid.
export async function chooseLoadFile(): Promise<{ text: string; keep(): void } | null> {
  try {
    const [picked] = await pickers.showOpenFilePicker!({ types: TYPES });
    // asked now, while the click still counts, so autosave can write later
    await picked!.requestPermission?.({ mode: "readwrite" }).catch(() => {});
    const text = await (await picked!.getFile()).text();
    return {
      text,
      keep() {
        handle = picked!;
      },
    };
  } catch {
    return null;
  }
}

// Writes to the current file, one write at a time. False without a file or if writing fails.
export function writeSave(text: string): Promise<boolean> {
  const target = handle;
  const done = queue.then(async () => {
    if (!target) return false;
    try {
      const out = await target.createWritable();
      await out.write(text);
      await out.close();
      return true;
    } catch {
      return false;
    }
  });
  queue = done;
  return done;
}

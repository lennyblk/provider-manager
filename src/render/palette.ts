export const PALETTE = {
  bg: "#0e1013",
  panel: "#111418",
  line: "#22262c",
  line2: "#2e333a",
  txt: "#c3c7cd",
  hi: "#e6e8eb",
  dim: "#6b7079",
  cold: "#6fb5a8",
  heat: "#d9a648",
  alert: "#e0574f",
  // server kinds, so a rack reads at a glance
  web: "#6f9fe0",
  storage: "#a397e8",
  gpu: "#d987b4",
  // floor tints, the only shades outside the UI palette
  floor: "#121519",
  floorDot: "#2e333a",
} as const;

export const FONT = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

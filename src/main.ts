import "./style.css";
import { pickLang, setLang, type Lang } from "./i18n";
import { advanceClock } from "./loop";
import { clampCamera, pan, startCamera, toWorld, wheelFactor, zoomAt, type Camera } from "./render/camera";
import { drawEquipment, drawGhost } from "./render/equipment";
import { PALETTE } from "./render/palette";
import { buildLinks, drawLinks, Requests } from "./render/links";
import { drawFixtureGhost, drawFixtures, drawRoom, drawZone } from "./render/room";
import { buyGridUpgrade, checkMove, checkMoveGroup, movableAt, movableRect, movablesIn, moveGroup, moveItem, objectAt, removeServer, type Movable } from "./sim/actions";
import { usedKw } from "./sim/power";
import { refuseOffer, signOffer } from "./sim/contracts";
import { pushLog } from "./sim/log";
import { createGameState } from "./sim/state";
import { step } from "./sim/step";
import { placedItem } from "./ui/catalog";
import { mountLeftPanel } from "./ui/leftpanel";
import { mountRightPanel } from "./ui/rightpanel";
import { mountPanelResize } from "./ui/resize";
import { applyTool, previewTool, type Tool } from "./ui/tool";
import { shortCard, showTip } from "./ui/tooltip";
import { mountToolbar } from "./ui/toolbar";
import { mountTopbar } from "./ui/topbar";
import { mountZoom } from "./ui/zoom";

const state = createGameState();
const room = state.site.rooms[0]!;
let speed = 1;
let tool: Tool = { kind: "select" };
let selectedId: number | null = null;
let hover: { x: number; y: number; sx: number; sy: number } | null = null;
let acc = 0;
// An item being dragged with the move tool, and where the pointer grabbed it.
let moving: { item: Movable; dx: number; dy: number } | null = null;
// Move tool, several at once: a zone dragged on empty floor picks what it
// touches; dragging one of the picked items then moves them all.
let picked: Movable[] = [];
let zone: { x: number; y: number } | null = null; // where the zone drag started
let groupFrom: { x: number; y: number } | null = null; // where the group drag started
const same = (a: Movable, b: Movable) =>
  a.kind === b.kind && (a.kind === "fixture" ? a.which === (b as typeof a).which : a.id === (b as typeof a).id);
const zoneRect = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
  x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y),
});
// Grid upgrade feedback: the cabinet lights up for a moment when capacity grows.
const FLASH_MS = 1500;
let lastCap = state.site.capKw;
let flashAt = -Infinity;
const requests = new Requests();

const canvas = document.getElementById("room") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
let viewW = 0;
let viewH = 0;
let cam: Camera = { x: 0, y: 0, zoom: 1 };
let userMoved = false;

function resize(): void {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  viewW = rect.width;
  viewH = rect.height;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  cam = userMoved ? clampCamera(cam, viewW, viewH, room) : startCamera(viewW, viewH, room);
}
new ResizeObserver(resize).observe(canvas);
resize();

// Language: saved between visits; switching remounts the panels in place,
// the game itself is untouched.
const LANG_KEY = "provider-manager.lang";
function applyLang(l: Lang): void {
  setLang(l);
  document.documentElement.lang = l;
}
applyLang(pickLang(localStorage.getItem(LANG_KEY), navigator.language));

let topbar: ReturnType<typeof mountTopbar>;
let left: ReturnType<typeof mountLeftPanel>;
let right: ReturnType<typeof mountRightPanel>;
let toolbar: ReturnType<typeof mountToolbar>;
let zoomBar: ReturnType<typeof mountZoom>;

function zoomView(sx: number, sy: number, factor: number): void {
  cam = clampCamera(zoomAt(cam, sx, sy, factor), viewW, viewH, room);
  userMoved = true;
}

function refresh(): void {
  topbar.update(speed);
  toolbar.update(tool);
  left.update();
  right.update();
}

function mountUi(): void {
  for (const id of ["top", "left", "right", "bottom"]) document.getElementById(id)!.replaceChildren();
  topbar = mountTopbar(
    document.getElementById("top")!,
    () => state,
    (s) => {
      speed = s;
      topbar.update(speed);
    },
    (l) => {
      localStorage.setItem(LANG_KEY, l);
      applyLang(l);
      mountUi();
    },
  );
  left = mountLeftPanel(
    document.getElementById("left")!,
    () => state,
    () => selectedId,
    (rackId, serverId) => {
      const rack = room.racks.find((r) => r.id === rackId);
      if (rack) removeServer(state, rack, serverId);
      refresh();
    },
  );
  right = mountRightPanel(
    document.getElementById("right")!,
    () => state,
    (id) => { signOffer(state, id); refresh(); },
    (id) => { refuseOffer(state, id); refresh(); },
  );
  toolbar = mountToolbar(
    document.getElementById("bottom")!,
    () => state,
    (t) => {
      tool = t;
      picked = [];
      refresh();
    },
    () => {
      const r = buyGridUpgrade(state);
      if (!r.ok) pushLog(state, r.reason);
      refresh();
    },
  );
  zoomBar = mountZoom(
    document.getElementById("view")!,
    (factor) => zoomView(viewW / 2, viewH / 2, factor),
    () => zoomView(viewW / 2, viewH / 2, 1 / cam.zoom),
  );
  refresh();
}
mountUi();
mountPanelResize(document.getElementById("app")!);

// Pointer position on the floor, in dots.
function pointAt(e: MouseEvent): [number, number] {
  const rect = canvas.getBoundingClientRect();
  return toWorld(cam, e.clientX - rect.left, e.clientY - rect.top);
}

// Short card for the equipment under the pointer, select tool only.
function updateHoverTip(): void {
  const at = hover && tool.kind === "select" ? objectAt(room, hover.x, hover.y) : null;
  const item = at && placedItem(at);
  showTip(item ? shortCard(item) : null, hover?.sx ?? 0, hover?.sy ?? 0);
}

let drag: { x: number; y: number } | null = null;
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("mousedown", (e) => {
  if (e.button === 1 || e.button === 2) {
    e.preventDefault();
    drag = { x: e.clientX, y: e.clientY };
    return;
  }
  if (e.button !== 0) return;
  const [x, y] = pointAt(e);
  if (tool.kind === "move") {
    const item = movableAt(room, x, y);
    if (item && picked.some((p) => same(p, item))) {
      groupFrom = { x, y };
      return;
    }
    picked = [];
    const r = item && movableRect(room, item);
    if (item && r) moving = { item, dx: x - r.x, dy: y - r.y };
    else zone = { x, y };
    return;
  }
  const out = applyTool(state, room, tool, x, y);
  if (out.type === "select") {
    selectedId = out.target ? (out.target.kind === "rack" ? out.target.rack.id : out.target.clim.id) : null;
  } else if (out.type === "demolished" && selectedId !== null && !room.racks.some((r) => r.id === selectedId) && !room.clims.some((c) => c.id === selectedId)) {
    selectedId = null;
  }
  refresh();
  updateHoverTip();
});
canvas.addEventListener("mousemove", (e) => {
  const [x, y] = pointAt(e);
  hover = { x, y, sx: e.clientX, sy: e.clientY };
  canvas.style.cursor = moving || groupFrom ? "grabbing" : zone ? "crosshair" : tool.kind === "move" && movableAt(room, x, y) ? "grab" : "";
  updateHoverTip();
});
canvas.addEventListener("mouseleave", () => {
  hover = null;
  showTip(null, 0, 0);
});
window.addEventListener("mousemove", (e) => {
  if (!drag) return;
  cam = clampCamera(pan(cam, e.clientX - drag.x, e.clientY - drag.y), viewW, viewH, room);
  drag = { x: e.clientX, y: e.clientY };
  userMoved = true;
});
window.addEventListener("mouseup", (e) => {
  drag = null;
  const [ux, uy] = pointAt(e);
  if (zone) {
    picked = movablesIn(room, zoneRect(zone, { x: ux, y: uy }));
    zone = null;
    return;
  }
  if (groupFrom) {
    const r = moveGroup(room, picked, Math.round(ux - groupFrom.x), Math.round(uy - groupFrom.y));
    if (r) pushLog(state, r);
    groupFrom = null;
    refresh();
    return;
  }
  if (!moving) return;
  const [x, y] = pointAt(e);
  const r = moveItem(room, moving.item, Math.round(x - moving.dx), Math.round(y - moving.dy));
  if (r) pushLog(state, r);
  moving = null;
  refresh();
});
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  const rect = canvas.getBoundingClientRect();
  zoomView(e.clientX - rect.left, e.clientY - rect.top, wheelFactor(e.deltaY, e.ctrlKey));
}, { passive: false });
window.addEventListener("keydown", (e) => {
  const shortcut: Record<string, Tool> = { Escape: { kind: "select" }, KeyS: { kind: "select" }, KeyC: { kind: "move" }, KeyX: { kind: "demolish" } };
  const next = shortcut[e.code];
  if (next && !e.metaKey && !e.ctrlKey && !e.altKey) {
    tool = next;
    moving = null;
    picked = [];
    zone = null;
    groupFrom = null;
    refresh();
    return;
  }
  if (e.code !== "Space") return;
  e.preventDefault();
  speed = speed === 0 ? 1 : 0;
  refresh();
});

if (import.meta.env.DEV) Object.assign(window, { state });

let last = performance.now();
let uiTimer = 0;
function frame(now: number): void {
  const dt = (now - last) / 1000;
  last = now;
  const r = advanceClock(acc, dt, speed);
  acc = r.acc;
  for (let i = 0; i < r.steps; i++) step(state);

  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, viewW, viewH);
  if (state.site.capKw > lastCap) flashAt = now;
  lastCap = state.site.capKw;
  zoomBar.update(cam.zoom);
  drawRoom(ctx, room, cam);
  const under = hover ? objectAt(room, hover.x, hover.y) : null;
  const hoverId = under ? (under.kind === "rack" ? under.rack.id : under.clim.id) : null;
  const links = buildLinks(room);
  requests.update(dt, speed, state, room, links);
  drawLinks(ctx, cam, links);
  requests.draw(ctx, cam, room);
  drawFixtures(ctx, room, cam, state.site.capKw, usedKw(state.site), Math.max(0, 1 - (now - flashAt) / FLASH_MS));
  drawEquipment(ctx, room, cam, selectedId, hoverId, new Map(state.contracts.map((c) => [c.id, { client: c.client, no: c.no }])));
  if (moving && hover) {
    const from = movableRect(room, moving.item);
    if (from) {
      const target = { ...from, x: Math.round(hover.x - moving.dx), y: Math.round(hover.y - moving.dy) };
      drawFixtureGhost(ctx, cam, target, checkMove(room, moving.item, target.x, target.y) === null);
    }
  }
  picked = picked.filter((m) => movableRect(room, m) !== null); // drop demolished ones
  if (tool.kind === "move") {
    const shift = groupFrom && hover ? { dx: Math.round(hover.x - groupFrom.x), dy: Math.round(hover.y - groupFrom.y) } : { dx: 0, dy: 0 };
    const ok = !groupFrom || checkMoveGroup(room, picked, shift.dx, shift.dy) === null;
    for (const m of picked) {
      const r = movableRect(room, m)!;
      drawFixtureGhost(ctx, cam, { ...r, x: r.x + shift.dx, y: r.y + shift.dy }, ok);
    }
    if (zone && hover) drawZone(ctx, cam, zoneRect(zone, hover));
  }
  if (hover && !moving && !zone && !groupFrom) drawGhost(ctx, room, cam, tool, hover.x, hover.y, previewTool(state, room, tool, hover.x, hover.y));

  uiTimer += dt;
  if (uiTimer >= 0.2) {
    uiTimer = 0;
    refresh();
  }
  requestAnimationFrame(frame);
}
refresh();
requestAnimationFrame(frame);

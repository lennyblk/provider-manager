import { CONFIG } from "../data/config";
import { t } from "../i18n";
import type { Room } from "../sim/state";
import { TILE, toScreen, type Camera } from "./camera";
import { FONT, PALETTE as P } from "./palette";

export function drawRoom(ctx: CanvasRenderingContext2D, room: Room, cam: Camera): void {
  const ts = TILE * cam.zoom;
  const throttle = CONFIG.heat.throttleC;
  const from = CONFIG.display.heatFromC;

  for (let y = 0; y < room.h; y++) {
    for (let x = 0; x < room.w; x++) {
      const [sx, sy] = toScreen(cam, x, y);
      const temp = room.temp[y * room.w + x]!;
      ctx.fillStyle = P.floor;
      ctx.fillRect(sx, sy, ts, ts);
      if (temp > from) {
        const hot = temp > throttle;
        ctx.globalAlpha = hot ? 0.35 : Math.min(0.5, ((temp - from) / (throttle - from)) * 0.5);
        ctx.fillStyle = hot ? P.alert : P.heat;
        ctx.fillRect(sx, sy, ts, ts);
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = P.floorGrid;
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 0.5, sy + 0.5, ts - 1, ts - 1);
    }
  }

  const [wx, wy] = toScreen(cam, 0, 0);
  ctx.strokeStyle = P.line2;
  ctx.lineWidth = 2;
  ctx.strokeRect(wx, wy, room.w * ts, room.h * ts);

  // network entry: a gap in the left wall and a box just outside it
  const [ex, ey] = toScreen(cam, room.entry.x - 1, room.entry.y);
  ctx.fillStyle = P.bg;
  ctx.fillRect(wx - 2, ey + ts * 0.2, 4, ts * 0.6);
  ctx.strokeStyle = P.dim;
  ctx.lineWidth = 1;
  ctx.strokeRect(ex + ts * 0.25 + 0.5, ey + ts * 0.25 + 0.5, ts * 0.5, ts * 0.5);
  ctx.fillStyle = P.dim;
  ctx.font = `${Math.max(10, Math.round(11 * cam.zoom))}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText(t("room.entry"), ex + ts / 2, ey + ts * 0.15);
  ctx.textAlign = "left";
}

// Small canvas helpers shared by the room and equipment drawings.

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rr);
}

// Text that fits a width, or nothing when there is no room for it.
export function fitText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number): void {
  if (ctx.measureText(text).width <= maxW) ctx.fillText(text, x, y);
}

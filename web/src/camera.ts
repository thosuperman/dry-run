export interface Bounds { minx: number; miny: number; maxx: number; maxy: number }

export class Camera {
  zoom = 1;
  x = 0;
  y = 0;

  reset() {
    this.zoom = 1;
    this.x = this.y = 0;
  }

  zoomAt(factor: number, x: number, y: number, width: number, height: number) {
    const next = Math.max(1, Math.min(4, this.zoom * factor));
    if (next === 1) {
      this.reset();
      return;
    }
    const ratio = next / this.zoom;
    this.x = x - width / 2 - (x - width / 2 - this.x) * ratio;
    this.y = y - height / 2 - (y - height / 2 - this.y) * ratio;
    this.zoom = next;
  }

  project(width: number, height: number, bounds: Bounds) {
    const sc = Math.min(width / (bounds.maxx - bounds.minx), height / (bounds.maxy - bounds.miny)) * this.zoom;
    const ox = width / 2 + this.x - (bounds.minx + bounds.maxx) * sc / 2;
    const oy = height / 2 + this.y + (bounds.miny + bounds.maxy) * sc / 2;
    return {
      sc,
      toPx: (x: number, y: number): [number, number] => [ox + x * sc, oy - y * sc],
      toWorld: (x: number, y: number): [number, number] => [(x - ox) / sc, (oy - y) / sc],
    };
  }
}

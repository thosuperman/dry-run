import { CELL, cellId, cellXY } from './model';

/**
 * Real feeds contain clusters of off-map positions (for example about 70 cells far outside Lotus). Returns the main
 * walkable area: the largest connected region (cells up to two apart) plus any region that lies within reach of it.
 */
export function mainArea(walk: number[]): [number, number][] {
  const cells = walk.map(cellXY), at = new Map(walk.map((id, i) => [id, i])), group = new Int32Array(cells.length).fill(-1);
  const groups: number[][] = [];
  for (let i = 0; i < cells.length; i++) {
    if (group[i] >= 0) continue;
    const members = [i]; group[i] = groups.length;
    for (let k = 0; k < members.length; k++) {
      const [x, y] = cells[members[k]];
      for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
        const j = at.get(cellId(x + dx * CELL, y + dy * CELL));
        if (j !== undefined && group[j] < 0) { group[j] = groups.length; members.push(j); }
      }
    }
    groups.push(members);
  }
  if (!groups.length) return [];
  groups.sort((a, b) => b.length - a.length);
  const main = groups[0].map(i => cells[i]);
  const mx = main.map(c => c[0]), my = main.map(c => c[1]);
  const [x0, x1, y0, y1] = [Math.min(...mx), Math.max(...mx), Math.min(...my), Math.max(...my)];
  const reach = 0.15 * Math.max(x1 - x0, y1 - y0);
  const near = ([x, y]: [number, number]) => x >= x0 - reach && x <= x1 + reach && y >= y0 - reach && y <= y1 + reach;
  return groups.flatMap(g => g.some(i => near(cells[i])) ? g.map(i => cells[i]) : []);
}

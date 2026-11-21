import { describe, expect, it } from 'vitest';
import { CELL, cellId } from './model';
import { mainArea } from './area';

const block = (x0: number, y0: number, w: number, h: number) =>
  Array.from({ length: w * h }, (_, i) => cellId((x0 + (i % w)) * CELL + 1, (y0 + Math.floor(i / w)) * CELL + 1));

describe('main map area', () => {
  it('drops a distant cluster of off-map positions but keeps nearby regions', () => {
    const map = block(0, 0, 40, 40), nearby = block(44, 0, 3, 3), stray = block(-400, 0, 6, 6);
    const kept = mainArea([...map, ...nearby, ...stray]);
    expect(kept).toHaveLength(map.length + nearby.length);
    expect(Math.min(...kept.map(c => c[0]))).toBeGreaterThan(0);
  });
  it('keeps every cell of a single connected map', () => {
    expect(mainArea(block(0, 0, 10, 5))).toHaveLength(50);
  });
});

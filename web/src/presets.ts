// Preloaded plans for the synthetic demo map ("Synthetic Range"). Coordinates are map cells -> centimetres.
import { newRoute, Plan, PACES } from './plan';

const c = (x: number, y: number, hold = 0) => ({ x: (x + 0.5) * 150, y: (y + 0.5) * 150, hold });
function plan(id: string, name: string, routes: { pts: ReturnType<typeof c>[]; start?: number; pace?: number }[]): Plan {
  return { id, name, preset: true, updated: 0, routes: routes.map((r, i) => ({ ...newRoute(i), id: `${id}-${i}`, start: r.start ?? 0, pace: r.pace ?? PACES.run, pts: r.pts })) };
}

export const SYNTHETIC_PRESETS: Plan[] = [
  plan('preset-a-rush', 'A rush through the long lane', [
    { pts: [c(42, 6), c(22, 10), c(14, 12), c(14, 38), c(14, 44), c(18, 50)] },
    { pts: [c(40, 5), c(20, 9), c(12, 12), c(12, 38), c(10, 46)] },
  ]),
  plan('preset-a-split', 'A split: lane + mid connector', [
    { pts: [c(42, 6), c(22, 10), c(14, 12), c(14, 38), c(14, 44)] },
    { pts: [c(43, 6), c(42, 24), c(42, 38), c(40, 44), c(30, 48), c(22, 50)], start: 2 },
  ]),
  plan('preset-b-slow', 'B slow default, late hit', [
    { pts: [c(44, 6), c(60, 10), c(70, 12), c(70, 30, 8), c(70, 40), c(66, 48)], pace: PACES.walk },
    { pts: [c(46, 6), c(62, 9), c(72, 12), c(72, 30, 8), c(74, 42)], pace: PACES.walk },
  ]),
];

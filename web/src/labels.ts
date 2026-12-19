// Wording for outcomes that depend on how much of a route was actually observed. A round can only be judged in the
// seconds where every defender was observed and the round was still in play, so "clear" must never be read as
// "the whole opening was safe". Pure functions, shared by the UI, the export and the regression tests.
export const NO_EXPOSURE = 'No exposure in observed moments';
export const NO_EXPOSURE_TAB = 'No exposure seen';

export const TAB_NOTES = {
  supports: 'A defender was within 8 m of, or had an established sightline to, the route.',
  contradicts: `${NO_EXPOSURE}: in the seconds where every defender was observed, none had the route. Unobserved seconds, and seconds after the round's own first fight or end, are not judged, so this is not a claim that the whole opening was clear.`,
  unclear: 'At least one defender was unobserved in some second and no exposure was seen in the others.',
} as const;

export function noExposureLine(safeSec: number, routeSec: number, endedSec: number, recordEnd: string) {
  const tail = endedSec > 0 ? `; the other ${endedSec} s fall after this round's record ends (${recordEnd}) and are not judged` : '';
  return `${NO_EXPOSURE}: every defender observed in ${safeSec} of ${routeSec} route seconds${tail}`;
}

export function unclearLine(unknownSec: number, safeSec: number, routeSec: number) {
  return `${unknownSec} of ${routeSec} route seconds with a defender unobserved${safeSec ? ` · ${safeSec} fully observed, none exposed` : ''}`;
}

export const kindLabel = (k: 'supports' | 'contradicts' | 'unclear') =>
  k === 'supports' ? 'Exposure seen' : k === 'contradicts' ? NO_EXPOSURE : 'Unclear';

export function briefSummary(caught: number, noExposure: number, unclear: number) {
  return `Rounds with exposure: ${caught}. Rounds with ${NO_EXPOSURE.toLowerCase()}: ${noExposure} (judged only on seconds where every defender was observed and the round was still in play; not a claim about the whole opening). Unclear: ${unclear}.`;
}

/** Compare-panel outcome for a plan in one round, with the number of fully observed moments behind it. */
export const compareOutcome = (caught: boolean, observed: number) => caught ? 'caught' : `no exposure in ${observed} observed moment${observed === 1 ? '' : 's'}`;

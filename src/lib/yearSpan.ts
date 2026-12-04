// The years a group of releases spans, as text. Kept apart from data.ts (which loads the export) so it can be tested.
type Dated = { year?: number; released?: string; announced?: string; seen_by?: string; model_year?: number };
const yearOfIso = (iso: string) => Number(iso.slice(0, 4));

/** The year a source states for the release itself: released, else the year field. */
export const releasedYear = (r: Dated) => (r.released ? yearOfIso(r.released) : r.year);

/** "2016-2026", "2019"; "by 2016-2026" when a seen_by bound is earlier than every stated date (the platform was on
 * sale by then); "by 2016" when only bounds date it; "2014 model" when only model years do; '' when nothing does.
 * A seen_by later than the stated dates does not extend the end: the release may be much older than its bound. */
export function yearSpan(releases: Dated[]): string {
  const stated: number[] = [], bounds: number[] = [], models: number[] = [];
  for (const r of releases) {
    const year = releasedYear(r) ?? (r.announced ? yearOfIso(r.announced) : undefined);
    if (year) stated.push(year);
    else if (r.seen_by) bounds.push(yearOfIso(r.seen_by));
    else if (r.model_year) models.push(r.model_year);
  }
  const first = Math.min(...stated), last = Math.max(...stated), bound = Math.min(...bounds);
  if (stated.length) return bound < first ? `by ${bound}-${last}` : first === last ? `${first}` : `${first}-${last}`;
  if (bounds.length) return `by ${bound}`;
  if (models.length) { const a = Math.min(...models), b = Math.max(...models); return `${a === b ? a : `${a}-${b}`} model`; }
  return '';
}

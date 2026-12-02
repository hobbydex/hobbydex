// Inch sizes, shown inch first with millimetres second. A spec is inch only when its data says so (the hobbydex-rc
// rules, docs/schema.md): a bearing whose three sizes are 64ths of an inch to the data's three decimals (7.938 mm =
// 5/16 in) or that carries an R-series designation (R1810; R3's odd width as a decimal inch), and a screw with an
// inch thread (thread_standard UNC or UNF) or an inch length (length_in). Metric specs keep their own figures.

/** The data's mm fields carry three decimals: an inch size converted to mm is within this of the exact 64th. */
export const INCH_TOL = 0.0011;
const R_SERIES = /^R\d+(?:-\d+)?$/;

/** "5/16" for 7.938 mm, "1 1/4" for 31.75, "1" for 25.4: the 64th of an inch within INCH_TOL, else undefined. */
export function inchFraction(mm: unknown): string | undefined {
  if (typeof mm !== 'number' || !(mm > 0)) return undefined;
  const n = Math.round(mm / 25.4 * 64);
  if (n === 0 || Math.abs(n * 25.4 / 64 - mm) > INCH_TOL) return undefined;
  const whole = Math.floor(n / 64);
  let rest = n % 64, den = 64;
  if (rest === 0) return String(whole);
  while (rest % 2 === 0) { rest /= 2; den /= 2; }
  return whole ? `${whole} ${rest}/${den}` : `${rest}/${den}`;
}

/** The value of an inch size as written: "1 1/2" -> 1.5, "3/8" -> 0.375, "8" -> 8, "0.196" -> 0.196. */
export function inchValue(s: unknown): number | undefined {
  const m = String(s ?? '').trim().match(/^(?:(\d+)\s+)?(\d+(?:\.\d+)?)(?:\/(\d+))?$/);
  if (!m) return undefined;
  const v = (m[1] ? Number(m[1]) : 0) + (m[3] ? Number(m[2]) / Number(m[3]) : Number(m[2]));
  return Number.isFinite(v) && v > 0 ? v : undefined;
}

/** A millimetre figure of an inch size: two decimals ("7.94", "12.70"). */
export const mm2 = (mm: number) => mm.toFixed(2);

type Rec = Record<string, unknown>;
const BEARING_DIMS = ['bore_mm', 'outer_mm', 'width_mm'] as const;

/** The inch sizes of an inch bearing spec (["5/16", "1/2", "5/32"]), or undefined for a metric one. */
export function bearingInch(spec: Rec): string[] | undefined {
  if (spec.category !== 'bearing') return undefined;
  const dims = BEARING_DIMS.map((k) => spec[k]);
  if (!dims.every((v) => typeof v === 'number')) return undefined;
  const f = dims.map(inchFraction);
  if (f.every(Boolean)) return f as string[];
  if (typeof spec.designation === 'string' && R_SERIES.test(spec.designation)) return f.map((x, i) => x ?? ((dims[i] as number) / 25.4).toFixed(3));
  return undefined;
}

/** The major diameter in inches of a unified (UNC/UNF) thread: "4-40" -> 0.112 (#4), "1/4-20" -> 0.25. */
export function threadInches(thread: unknown): number | undefined {
  const m = String(thread ?? '').match(/^#?(\d+(?:\/\d+)?)-(\d+)$/);
  if (!m) return undefined;
  if (m[1].includes('/')) return inchValue(m[1]);
  const n = Number(m[1]);
  return n <= 12 ? Math.round((0.06 + 0.013 * n) * 1000) / 1000 : undefined;   // ASME B1.1 numbered sizes
}

/** A screw spec whose data states an inch thread or an inch length. */
export function isInchScrew(spec: Rec): boolean {
  return spec.category === 'screw' && (spec.length_in !== undefined || /^UN[CFE]?F?$/.test(String(spec.thread_standard ?? '')));
}

/** Whether the spec is shown inch first. */
export const isInchSpec = (spec: Rec) => !!bearingInch(spec) || isInchScrew(spec);

/** The millimetre line under an inch spec's heading ("7.94 x 12.70 x 3.97 mm"), or undefined for a metric spec. */
export function metricLine(spec: Rec): string | undefined {
  const b = bearingInch(spec);
  if (b) return `${BEARING_DIMS.map((k) => mm2(spec[k] as number)).join(' x ')} mm`;
  if (!isInchScrew(spec)) return undefined;
  const d = threadInches(spec.thread), l = inchValue(spec.length_in);
  const parts = [d && `${mm2(d * 25.4)} mm thread`, l && `${mm2(l * 25.4)} mm long`].filter(Boolean);
  return parts.length ? parts.join(', ') : undefined;
}

/** A spec field's text where an inch spec shows it differently: an inch bearing's mm sizes to two decimals, an
 *  inch length with its mm ("1/4 (6.35 mm)"); undefined where the plain value stands. */
export function inchFieldText(spec: Rec, key: string, value: unknown): string | undefined {
  if (typeof value === 'number' && (BEARING_DIMS as readonly string[]).includes(key) && bearingInch(spec)) return mm2(value);
  if (key === 'length_in') { const v = inchValue(value); return v ? `${value} (${mm2(v * 25.4)} mm)` : undefined; }
  return undefined;
}

/** A screw's length for a table cell and its sort: "10 mm" or "1/4 in", and the length in mm. */
export function screwLength(spec: Rec): { text: string; mm: number } | undefined {
  if (typeof spec.length_mm === 'number') return { text: `${spec.length_mm} mm`, mm: spec.length_mm };
  const v = inchValue(spec.length_in);
  return v ? { text: `${spec.length_in} in`, mm: v * 25.4 } : undefined;
}

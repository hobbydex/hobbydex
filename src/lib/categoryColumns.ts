// Key spec columns per part category, from the category definitions in the data
// (data/categories/<slug>.toml): each value comes from the part or its linked spec.
import { db, type Part, type Spec, type KeyField } from './data';
import { radioUnitLabel } from './radio';
import { rawValue } from './columnValue';
import { chargerWatts, chargerInput, chemistries } from './chargers';

// pick: a filter dropdown for the column (undefined: one when it has 2 to 60 values); multi: a cell holds a list joined by ', ' (scales); plug: a connector name, linked to its spec
export type Column = { label: string; num?: boolean; pick?: boolean; multi?: boolean; plug?: boolean; field: KeyField; get: (p: Part, s?: Spec) => string | number | undefined };
const cat = new Map(db.categories.map((c) => [c.id.split('/')[1], c]));

const POSITION: Record<string, string> = { 'front-rear': 'front and rear', 'front-2wd': 'front (2WD)', 'front-4wd': 'front (4WD)' };

export function format(v: unknown, f: KeyField, p?: Part): string | number | undefined {
  // charger figures that join several fields (hobbydex-rc docs/schema.md "Chargers")
  if (f.format === 'watts') return p ? chargerWatts(p) : undefined;
  if (f.format === 'input') return p ? chargerInput(p) : undefined;
  if (f.format === 'chemistries') return p && p.charges?.length ? chemistries(p).join(', ') : undefined;
  if (f.format === 'plugs') return Array.isArray(v) && v.length ? v.join(', ') : undefined;
  if (v === undefined || v === null || v === '') return undefined;
  if (f.format === 'yesno' && typeof v === 'boolean') return v ? 'yes' : 'no';
  if (f.format === 'cells' && Array.isArray(v)) return v[0] === v[1] ? `${v[0]}S` : `${v[0]}-${v[1]}S`;
  if (f.format === 'range' && Array.isArray(v)) return `${v[0]}-${v[1]}`;
  if (f.field === 'wire_awg' && Array.isArray(v)) return v.join(' + ');   // a lead with two gauges
  if (f.format === 'volts') return `${Array.isArray(v) ? v.join('/') : v} V`;
  if (f.field === 'radio_unit' && typeof v === 'string') return radioUnitLabel[v] ?? v;   // Transmitter, Receiver, Set..., Gyro
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && f.field === 'position') return POSITION[v] ?? v.replace(/-/g, ' ');
  if (typeof v === 'string') return v.replace(/-/g, ' ');
  return String(v);
}

// a column is numeric when every value the data has for it is a number (sorting, alignment)
function isNumeric(slug: string, f: KeyField) {
  const vals = [...db.specs.filter((s) => s.category === cat.get(slug)?.spec_type).map((s) => (s as unknown as Record<string, unknown>)[f.field]),
    ...db.parts.filter((p) => p.category === slug).map((p) => rawValue(f, p))];
  const present = vals.filter((v) => v !== undefined && v !== null && v !== '');
  return present.length > 0 && present.every((v) => typeof v === 'number');
}

export const columns: Record<string, Column[]> = Object.fromEntries([...cat.entries()].filter(([, c]) => c.key_fields?.length).map(([slug, c]) => [slug,
  c.key_fields!.map((f) => ({
    label: f.unit ? `${f.label} ${f.unit}` : f.label,
    num: f.format !== 'cells' && f.format !== 'range' && !f.format?.match(/^(input|chemistries|plugs)$/) && isNumeric(slug, f),
    field: f,
    get: (p: Part, s?: Spec) => format(rawValue(f, p, s), f, p),
    multi: f.multi, plug: f.plug, pick: f.pick,
  }))]));

/** The generic spec of a part for its category's columns. */
export function specOf(p: Part): Spec | undefined {
  const st = p.category && cat.get(p.category)?.spec_type;
  const link = st && (p.equivalent_to ?? []).find((e) => e.spec.startsWith(`spec/${st}/`));
  return link ? db.spec.get(link.spec) : undefined;
}

// The span of a category's first numeric key column over some parts, for the meta descriptions:
// "Capacity 450-16000 mAh". Undefined when no numeric column has two distinct values among them.
export function keyRange(category: string, parts: Part[]): string | undefined {
  for (const c of columns[category] ?? []) {
    if (!c.num || c.field.compare_only) continue;
    let lo = Infinity, hi = -Infinity;
    for (const p of parts) {
      const v = c.get(p, specOf(p));
      if (typeof v === 'number' && Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    }
    if (lo < hi) return `${c.field.label} ${lo}-${hi}${c.field.unit ? ` ${c.field.unit}` : ''}`;
  }
  return undefined;
}

// the labels of a category's key columns shown in its tables ("chemistry, cells, capacity")
export const keyLabels = (category: string) => [...new Set((columns[category] ?? []).filter((c) => !c.field.compare_only)
  .map((c) => (/^[A-Z][a-z]/.test(c.field.label) ? c.field.label.toLowerCase() : c.field.label)))];

// A part's spec table from its category's `spec_fields` (hobbydex-rc docs/schema.md "Spec fields"): the fields the
// category defines once, in its order, each with the part's value and, when it is not the part's own official page,
// the page it comes from (`sources`). Enum values show with the label their field gives (`labels`), plugs link their
// connector spec.
import { db, type Part, type SpecField } from './data';
import { protocolSpecs } from './protocols';
import { plugLinks, balanceSpecId } from './plugs';

export type SpecCell = { text: string; part?: string; spec?: string; note?: string };
export type SpecRow = { field: string; label: string; cells: SpecCell[]; source?: string };
/** A page the table's values come from, with the labels of the rows it gives. */
export type SpecSource = { url: string; labels: string[] };

// the fields that hold a plug name (or a list of them): each links its connector spec
const PLUG_FIELDS = new Set(['connector', 'motor_connector', 'receiver_connector', 'dc_input_connector', 'output_connector']);

const cat = new Map(db.categories.map((c) => [c.id.split('/')[1], c]));

const num = (v: number) => String(v);

// how many parts list each document: a product page only one part lists is that part's own page
let docUses: Map<string, number> | undefined;
function usesOf(id: string) {
  if (!docUses) {
    docUses = new Map();
    for (const q of db.parts) for (const d of q.documents ?? []) docUses.set(d, (docUses.get(d) ?? 0) + 1);
  }
  return docUses.get(id) ?? 0;
}

/** The part's own official pages: its maker links, and the product-page documents of its brand that only it lists.
 * A value from one of them needs no source mark (the page already links them). */
function ownPages(p: Part): Set<string> {
  const out = new Set((p.links ?? []).filter((l) => !l.kind).map((l) => l.url));
  for (const id of p.documents ?? []) {
    const d = db.doc.get(id);
    if (d?.kind === 'product_page' && d.url && d.brand === p.brand && usesOf(id) === 1) out.add(d.url);
  }
  return out;
}
// cell counts and turns read as one word: "1-8S", "12T"
const withUnit = (s: string, unit?: string) => (!unit ? s : unit === 'S' || unit === 'T' ? `${s}${unit}` : `${s} ${unit}`);
const rangeText = (v: unknown) => (Array.isArray(v) ? (v[0] === v[1] ? num(v[0]) : `${num(v[0])}-${num(v[1])}`) : num(v as number));
/** An enum value as the site shows it: the field's label for it (`labels`), else the value as written. */
export const enumLabel = (f: SpecField, x: string) => f.labels?.[x] ?? x;

/** The fields of the part's category that apply to it (`when`), whatever their value. */
export function specFieldsOf(p: Part): SpecField[] {
  const fields = (p.category && cat.get(p.category)?.spec_fields) || [];
  const rec = p as unknown as Record<string, unknown>;
  return fields.filter((f) => Object.entries(f.when ?? {}).every(([k, vals]) => vals.includes(rec[k] as string)));
}

const given = (v: unknown) => v !== undefined && v !== null && v !== '';

/** One row per field the part has a value for, less the fields in `skip` (shown elsewhere on the page). A figure with
 * `at` reads "13.56 kg·cm at 8.4 V", and the field it is stated at has no row of its own. */
export function specRows(p: Part, skip: string[] = []): SpecRow[] {
  const rec = p as unknown as Record<string, unknown>;
  const rows: SpecRow[] = [];
  const own = ownPages(p);
  const fields = specFieldsOf(p).filter((f) => !skip.includes(f.field));
  const byField = new Map(fields.map((f) => [f.field, f]));
  const atShown = new Set(fields.filter((f) => f.at && given(rec[f.field]) && given(rec[f.at])).map((f) => f.at!));
  for (const f of fields) {
    const v = rec[f.field];
    if (!given(v) || atShown.has(f.field)) continue;
    let cells: SpecCell[];
    switch (f.type) {
      case 'bool': cells = [{ text: v ? 'yes' : 'no' }]; break;
      case 'range': cells = [{ text: withUnit(rangeText(v), f.unit) }]; break;
      case 'numbers': cells = [{ text: withUnit(([v].flat() as number[]).map(num).join(', '), f.unit) }]; break;
      case 'dims': cells = [{ text: withUnit((v as number[]).join(' x '), f.unit) }]; break;
      case 'enum': cells = [{ text: enumLabel(f, String(v)), note: f.field === 'mains_plug' && p.mains_plug_basis === 'name' ? 'stated in the part name' : undefined }]; break;
      case 'enums': cells = [{ text: ([v].flat() as string[]).map((x) => enumLabel(f, x)).join(', ') }]; break;
      case 'parts': cells = ([v].flat() as (string | { part?: string; name?: string; note?: string })[]).map((x) => {
        // a row { part } or { name } with the maker's note (older data: a bare id or code)
        const row = typeof x === 'string' ? (x.startsWith('part/') ? { part: x } : { name: x }) : x;
        const q = row.part ? db.part.get(row.part) : undefined;
        return q ? { text: q.number ?? q.name, part: q.id, note: row.note } : { text: row.name ?? row.part ?? '', note: row.note };
      }); break;
      case 'string':
        // the protocol links its protocol specs where the part names them (docs/schema.md "Protocol specs")
        if (f.field === 'protocol' && protocolSpecs(p).length) { cells = protocolSpecs(p).map((s) => ({ text: s.name ?? s.id, spec: s.id })); break; }
        if (PLUG_FIELDS.has(f.field)) { cells = [v].flat().flatMap((c) => plugLinks(String(c))); break; }
        // a battery's balance lead links the connector spec of its pin count; a plug the maker does not state says so
        if (f.field === 'balance_connector' && balanceSpecId(p)) {
          cells = [{ text: `${v} ${p.cells! + 1}-pin`, spec: balanceSpecId(p), note: p.balance_connector_basis === 'convention' ? 'usual for LiPo packs; not stated by the maker' : undefined }]; break;
        }
        cells = [{ text: [v].flat().map(String).join(', ') }]; break;
      default: cells = [{ text: withUnit(Array.isArray(v) ? rangeText(v) : typeof v === 'number' ? num(v) : String(v), f.unit) }];
    }
    const at = f.at ? byField.get(f.at) : undefined;
    if (at && given(rec[at.field]) && cells.length === 1) cells[0].text += ` at ${withUnit(rangeText(rec[at.field]), at.unit)}`;
    const src = p.sources?.[f.field];
    rows.push({ field: f.field, label: f.label, cells, source: src && !own.has(src) ? src : undefined });
  }
  return rows;
}

/** The pages the rows come from, other than the part's own official page, each once with the rows it gives. */
export function specSources(rows: SpecRow[]): SpecSource[] {
  const out = new Map<string, string[]>();
  for (const r of rows) if (r.source) out.set(r.source, [...(out.get(r.source) ?? []), r.label]);
  return [...out].map(([url, labels]) => ({ url, labels }));
}

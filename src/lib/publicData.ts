// The public data file (/data/rc.json): the export the site is built from, with its facts and their sources but without
// how a fact was found. The site reads the full export; its pages leave the same text out (lib/notes.ts).
import { closeSync, openSync, readFileSync, writeSync } from 'node:fs';
import { publicNote } from './notes.ts';

type Row = Record<string, unknown>;
// fields that hold only that: OCR readings that are no names, the ground of an owner's report, why an id was retired
const LEFT_OUT: Record<string, string[]> = { parts: ['ocr_names'], documents: ['basis'], retired: ['reason'] };

// Cleans the notes of a value and all it holds, in place; whether anything changed.
function cleanNotes(x: unknown): boolean {
  if (!x || typeof x !== 'object') return false;
  let changed = false;
  for (const [k, v] of Object.entries(x)) {
    if ((k !== 'notes' && k !== 'note') || typeof v !== 'string') { if (cleanNotes(v)) changed = true; continue; }
    const s = publicNote(v);
    if (s === v) continue;
    if (s) (x as Row)[k] = s; else delete (x as Row)[k];
    changed = true;
  }
  return changed;
}

/** Cleans a record of the list `kind` (parts, releases...) in place; whether anything changed. */
export function cleanRecord(kind: string, r: Row): boolean {
  let changed = cleanNotes(r);
  for (const f of LEFT_OUT[kind] ?? []) if (f in r) { delete r[f]; changed = true; }
  // "text layer: copyright: (c) 2016" leaves what the document prints
  if (typeof r.printed_source === 'string') { r.printed_source = r.printed_source.replace(/^(?:text layer|OCR): (?:[a-z-]+: )?/, ''); changed = true; }
  if (typeof r.title_source === 'string' && !r.title_source.startsWith('https://')) { delete r.title_source; changed = true; }
  return changed;
}

/**
 * Writes the public copy of the export `from` to `to`, one record at a time: the parsed export takes more memory than
 * the build has left. A record with nothing to clean is copied byte for byte.
 */
export function writePublicData(from: string, to: string): void {
  const buf = readFileSync(from);
  const out = openSync(to, 'w');
  const write = (b: Buffer) => { for (let at = 0; at < b.length;) at += writeSync(out, b, at); };
  let depth = 0, quote = -1, text = '', kind = '', start = 0, copied = 0, records = 0;
  try {
    for (let i = 0; i < buf.length; i++) {
      const c = buf[i];
      if (quote >= 0) {
        if (c === 0x5c) i++;   // backslash: the next byte is escaped
        else if (c === 0x22) { if (depth === 1) text = buf.toString('utf8', quote + 1, i); quote = -1; }
      } else if (c === 0x22) quote = i;
      else if (c === 0x7b || c === 0x5b) {   // { [
        if (depth === 1) kind = text;   // the key of a list of records
        if (depth === 2) start = i;
        depth++;
      } else if (c === 0x7d || c === 0x5d) {   // } ]
        depth--;
        if (depth !== 2 || c !== 0x7d) continue;
        records++;
        const r = JSON.parse(buf.toString('utf8', start, i + 1));
        if (!cleanRecord(kind, r)) continue;
        write(buf.subarray(copied, start));
        write(Buffer.from(JSON.stringify(r)));
        copied = i + 1;
      }
    }
    write(buf.subarray(copied));
  } finally { closeSync(out); }
  if (depth !== 0 || !records) throw new Error(`${from}: not a dataset export (${records} records)`);
}

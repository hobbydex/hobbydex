// A fit, spec or link note as the site shows it. The linkers match their own rows by what they write in them: their
// name ("Listed for the Blitzer Beetle XB (link_car_kits.py)"), record ids ("Also listed by doc/mugen/mtx7-part-list"),
// owner decisions, and how a size was read ("Size parsed from the manufacturer's description"). That is bookkeeping,
// not something to print; a part id leaves its number.
export function shownNote(note?: string): string | undefined {
  if (!note) return note;
  const s = note
    .split(/;\s+/).filter((c) => !/^Also listed (as \w+ )?by doc\/|^[\w ,]+ (parsed|read) from the (manufacturer's description|name)$/.test(c)).join('; ')
    .replace(/\s*\((?:[a-z0-9_]+\.py|tools\/|(?:doc|kit|part|release)\/)[^()]*\)/g, '')
    .replace(/\s*Corrected from kit\/\S+/g, '')
    .replace(/^Owner fact, \d{4}-\d\d-\d\d: /, '').replace(/,? (?:by )?owner (?:report|decision)\b/g, '')
    .replace(/\bpart\/[\w-]+\/([\w.+-]*\w)/g, '$1').replace(/,? ?\b(?:kit|doc|release)\/[\w-]+\/[\w-]+/g, '')
    .trim().replace(/[;,]$/, '').trim();
  return s || undefined;
}

// How, where or when a fact was found, in a clause of a record's notes: the wordings of hobbydex-rc's
// record-notes-research-wording (tests/invariants/rules.py), and those of release and document notes.
const RESEARCH = new RegExp([
  String.raw`\bsitemaps?\b|\bcrawl(?:ed| queue)\b|\bqueued\b|\b(?:un|not )?cached\b|\bin the cache\b|\bcache/|\bcdx\b|\bwayback\b|\binternet archive\b`,
  String.raw`\bproduct (?:url|handle)\b|\b(?:page|product)(?:'s)? address\b|\baddress of its\b|\bweb search\b|\brobots\.txt|\bgpsr\b|\bbest[- ](?:supported|guess)\b|\bhttp [45]\d\d\b`,
  String.raw`\bmaker page on record\b|\b(?:in|from) (?:the|our) data\b(?! table)|\b(?:read|checked|archived)\b[^.;]{0,30}\b20\d\d-\d\d|\barchived shop page of\b`,
  String.raw`\b(?:colour|piece count) (?:read from|as shown on)[^.;]{0,30} product photo\b|\bcontents not recorded\b|\bocr engines?\b|\bengines (?:dis)?agree|\bonly ocr has\b|\btext layer\b|\bvector pdf\b`,
  String.raw`\btools/data\b|\b[a-z_]+\.py\b|\b(?:owner|coordinator)(?:'s)? (?:decision|fact|correction|report)\b|\bthe (?:user|owner) (?:saved|gave)\b|\b(?:saved|scanned|downloaded|accepted) by the (?:user|owner)\b|\bthe owner's list\b|\bon record\b|\bno (?:part|kit) record\b|\b(?:confirmed|given) by the (?:user|owner)\b|\buser-supplied\b`,
  String.raw`\b(?:pdf|link)\b.* (?:is not fetched|is not recorded)\b|^not saved\b|\bnot been read\b|\bare not read\b|\bcloses the platform's gap\b`,
  String.raw`\b(?:doc|kit|part|release|spec)/[\w-]+/|\b(?:brand|company)/[a-z]`,
].join('|'), 'i');

// A note as the public data file (/data/rc.json) holds it: shownNote, without the clauses and remarks in brackets that
// say how the fact was found. The fact, its source and a warning stay.
export function publicNote(note?: string): string | undefined {
  const s = shownNote(note?.replace(/\s*Same file also named: .*/s, '').replace(/, source doc\/[^\s()]+/g, '').replace(/\bas release\/[\w-]+\/(\w)/g, 'as $1'))
    ?.replace(/(Known from spare parts only) \(no car release yet\).*/s, '$1')
    .replace(/^link_\w+(?: \(\w+\))?(?:: )?/, '')
    .replace(/ when read\b(?: \(20\d\d-[\d-]+\))?/g, '').replace(/ per brand record\b/g, '').replace(/\bPartial (?:release|record): /g, '')
    .replace(/,? ?\b(?:(?:first|last|listing) )?(?:read|seen|cached|archived|checked) (?:on )?20\d\d-\d\d(?:-\d\d)?(?=\))/g, '')
    .replace(/\s*\((?:|\w+\.(?:json|csv)|brand\/[^()]*|fallback: [^()]*|three engines voting|item page not held|no maker page on record|the owner saved [^()]*|its page is read from [^()]*)\)/g, '')
    .replace(/, which no [^.;]* we hold serves\b|,? a release not held here\b| we hold\b/g, '');
  const kept = s?.split(/(?<=[.;])\s+/).filter((c) => !RESEARCH.test(c.replace(/https?:\/\/\S+/g, ''))).join(' ').replace(/;$/, '');
  return kept === note?.trim().replace(/[;,]$/, '').trim() ? note : kept || undefined;   // nothing internal in it: word for word
}

// Notes that say where a fact was read ("Yokomo's store lists it for BD10", "Car taken from 3Racing's part
// number prefix", "Chassis column in Tamiya's matching list: TT-02") are provenance, not part of the fact:
// the site shows them as a small source note (SourceNote.astro) instead of in the running text.
const SOURCE = /store lists it for|part number prefix|named in .*product name|^Listed for the |^Listed on |column in .*list|shop's category|^Chassis named in |as the reseller|not stated by the reseller|set by hand|^(Category|Type)\b[^;]* from |^From [a-z0-9-]+\.[a-z.]+:/i;
export const isSourceNote = (note?: string) => !!note && SOURCE.test(note);

// The line tools/link_kit_sources.py writes on a platform with no release: the platform page shows it as a label
// with the count of parts instead, so the line (the part ids and their source) is left out of the running text.
const KNOWN_FROM_PARTS = 'Known from spare parts only';
export function withoutKnownFromParts(note?: string): string | undefined {
  if (!note) return note;
  const at = note.indexOf(KNOWN_FROM_PARTS);
  if (at < 0) return note;
  return note.slice(0, at).replace(/[\s;]+$/, '') || undefined;
}

// A note that names the document it was read from ("... from a scanned Tamiya manual; verify ...") links the word
// "manual" (or "parts list") to that document's page: [before, word, after], or undefined when the note has no such word.
export function splitAtDocWord(note: string | undefined): [string, string, string] | undefined {
  const m = note?.match(/\b(manual|parts list)\b/);
  if (!note || !m || m.index === undefined) return undefined;
  return [note.slice(0, m.index), m[0], note.slice(m.index + m[0].length)];
}

// The document a part's name or note was read from: its own documents and source first, else the sources of the
// releases that list it (a box content before an option). Only a manual, parts list or exploded view with a page counts.
export function readFromDoc<D extends { kind: string }>(ids: (string | undefined)[], get: (id: string) => D | undefined, page: (d: D) => string | undefined): { doc: D; page: string } | undefined {
  for (const id of ids) {
    const d = id ? get(id) : undefined;
    const pg = d && ['manual', 'part_list', 'exploded_view'].includes(d.kind) ? page(d) : undefined;
    if (d && pg) return { doc: d, page: pg };
  }
  return undefined;
}

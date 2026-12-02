// Meta descriptions from a page's own facts, at most DESC_MAX characters (search engines show about 160).
// No padding: every sentence states a fact the page holds; a page with few facts gets a short description.
export const DESC_MAX = 160;

// A text cut at a word boundary to at most max characters, ending in "..." when cut.
export function clip(text: string, max = DESC_MAX): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 3);
  const at = cut.lastIndexOf(' ');
  return `${(at > 0 ? cut.slice(0, at) : cut).replace(/[\s,;:.(-]+$/, '')}...`;
}

// Sentences in order of importance: each one that still fits is added, the others are left out.
// An item may be a list of alternatives, longest first (a list of names that shrinks): the first that fits is used.
// The first sentence is always kept, clipped when it is too long on its own.
type Sentence = string | false | null | undefined | 0;
export function sentences(items: (Sentence | Sentence[])[], max = DESC_MAX): string {
  let out = '';
  for (const item of items) {
    const options = (Array.isArray(item) ? item : [item]).filter((s): s is string => !!s);
    if (!options.length) continue;
    if (!out) { out = clip(options.find((s) => s.length <= max) ?? options[options.length - 1], max); continue; }
    const fit = options.find((s) => out.length + 1 + s.length <= max);
    if (fit) out += ` ${fit}`;
  }
  return out;
}

// "A, B and C"
export function joinNames(names: string[]): string {
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

// A sentence naming the first k of `names`, as alternatives from all names down to one. With a `total`, the
// rest is counted ("Releases include the A, B and 3 more."); without one, the names are a sample ("Most parts from A and B.").
export function nameList(prefix: string, names: string[], total?: number, end = '.'): string[] {
  const out: string[] = [];
  for (let k = names.length; k >= 1; k--) {
    const rest = total === undefined ? 0 : total - k;
    out.push(`${prefix}${rest > 0 ? `${names.slice(0, k).join(', ')} and ${rest} more` : joinNames(names.slice(0, k))}${end}`);
  }
  return out;
}

// A title, a first sentence of its lead clauses, then short sentences (each an item for `sentences`).
// Clauses are dropped from the end until the first sentence fits the limit, so a long title keeps only what fits.
export function describe(head: string, lead: string[], tail: (Sentence | Sentence[])[] = [], limit = DESC_MAX): string {
  const first = (xs: string[]) => (xs.length ? `${head}: ${xs.join(', ')}.` : `${head}.`);
  const clauses = lead.filter(Boolean);
  let out = first(clauses);
  while (clauses.length && out.length > limit) { clauses.pop(); out = first(clauses); }
  return sentences([out, ...tail], limit);
}

// the plural of a count: "1 platform", "3 platforms"
export const count = (n: number, word: string) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;

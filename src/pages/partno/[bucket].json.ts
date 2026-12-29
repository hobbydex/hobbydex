// The part number index the scan page reads: /partno/123.json holds {key: [[url, title, kind], ...]} for the
// printed numbers (number and numbers) of the parts and the numbers of the releases, bucketed by hash of the key.
import { db, url, brandName, type Part, type Release } from '../../lib/data';
import { partNoKey, bucketOf, PARTNO_BUCKETS } from '../../lib/gtinCode';

type Hit = [string, string, 'part' | 'release'];
// The numbers of each bucket with their record; the addresses and titles are made per file, not kept for the whole build.
type Row = { key: string; part?: Part; release?: Release };
let buckets: Map<number, Row[]> | undefined;

function index() {
  if (buckets) return buckets;
  buckets = new Map();
  const add = (number: string, of: Omit<Row, 'key'>) => {
    const key = partNoKey(number);
    if (key.length < 2) return;
    const b = bucketOf(key, PARTNO_BUCKETS);
    if (!buckets!.has(b)) buckets!.set(b, []);
    buckets!.get(b)!.push({ key, ...of });
  };
  for (const part of db.parts) for (const n of new Set([part.number, ...(part.numbers ?? [])].filter((x): x is string => !!x))) add(n, { part });
  for (const release of db.releases) if (release.number) add(release.number, { release });
  return buckets;
}

function hits(rows: Row[]) {
  const out: Record<string, Hit[]> = {};
  for (const { key, part, release } of rows) {
    const hit: Hit = part ? [url.part(part.id), `${brandName(part.brand)} ${part.name}`, 'part']
      : [url.release(release!.id), `${brandName(release!.brand)} ${release!.name}`, 'release'];
    const list = (out[key] ??= []);
    if (!list.some((h) => h[0] === hit[0])) list.push(hit);   // a number listed twice on one record is one hit
  }
  return out;
}

export function getStaticPaths() {
  return [...index().keys()].map((b) => ({ params: { bucket: String(b) } }));
}

export function GET({ params }: { params: { bucket: string } }) {
  return new Response(JSON.stringify(hits(index().get(Number(params.bucket)) ?? [])), { headers: { 'Content-Type': 'application/json' } });
}

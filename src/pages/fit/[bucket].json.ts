// The fitment the scan page shows for a part: /fit/123.json holds {part url: {p: [[platform, url]], pn, r: [[release, url, role]], rn}}
// for the parts of its bucket (hash of the part url). p and r are the first 40 of the platforms and releases; pn and rn the counts.
import { db, url, brandName, type Part } from '../../lib/data';
import { bucketOf, FIT_BUCKETS } from '../../lib/gtinCode';

const SHOWN = 40;
// The parts of each bucket. The texts are made per file: 1.2 million rows of titles and addresses would stay in memory
// for the rest of the build.
let buckets: Map<number, Part[]> | undefined;

function index() {
  if (buckets) return buckets;
  buckets = new Map();
  for (const part of db.parts) {
    if (!db.usesByPart.get(part.id)?.length && !part.fits?.length) continue;
    const b = bucketOf(url.part(part.id), FIT_BUCKETS);
    if (!buckets.has(b)) buckets.set(b, []);
    buckets.get(b)!.push(part);
  }
  return buckets;
}

function fitment(part: Part) {
  const uses = db.usesByPart.get(part.id) ?? [];
  const kits = new Set([...uses.map((u) => u.release.kit), ...(part.fits ?? []).map((f) => f.kit)]);
  const platforms = [...kits].map((id) => {
    const kit = db.kit.get(id);
    return [kit ? `${brandName(kit.brand)} ${kit.name}` : id, url.platformPage(id) ?? ''] as [string, string];
  }).sort((a, b) => a[0].localeCompare(b[0]));
  const releases = uses.map((u) => [`${brandName(u.release.brand)} ${u.release.name}`, url.release(u.release.id), u.role === 'kit' ? 'in the box' : u.role] as [string, string, string])
    .sort((a, b) => a[0].localeCompare(b[0]));
  return { p: platforms.slice(0, SHOWN), pn: platforms.length, r: releases.slice(0, SHOWN), rn: releases.length };
}

export function getStaticPaths() {
  return [...index().keys()].map((b) => ({ params: { bucket: String(b) } }));
}

export function GET({ params }: { params: { bucket: string } }) {
  return new Response(JSON.stringify(Object.fromEntries((index().get(Number(params.bucket)) ?? []).map((p) => [url.part(p.id), fitment(p)]))), { headers: { 'Content-Type': 'application/json' } });
}

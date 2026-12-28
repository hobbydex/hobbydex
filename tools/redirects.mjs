// Build-time redirect map: every redirect page of the build (the stubs Astro writes for a redirect, "Redirecting to"
// with a meta refresh) becomes a real 301 in Caddy. Writes <dist>/redirects.caddy, a Caddy `map` plus `redir` that
// the Caddyfile imports from the live release (ops/server/Caddyfile). The stub pages stay in the build as a fallback.
// The file also holds the rules for emptied pages (category x brand, platform x category), which need no list.
// Usage: node tools/redirects.mjs [--dist dist] [--stubs .astro/redirect-stubs.json] [--check]
//   --stubs: the stub list the build wrote (astro.config.mjs, the sitemap hook); without it the stubs are found by
//            walking the dist, which reads the first bytes of every page (about a minute on a full build).
//   --check: no write; exit 1 unless the written map covers every stub, and every target is a live (non-stub) page.
import { readdirSync, readFileSync, writeFileSync, openSync, readSync, closeSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const dist = resolve(arg('--dist', 'dist'));
const stubFile = arg('--stubs', '');
const check = process.argv.includes('--check');
const out = join(dist, 'redirects.caddy');
const STUB = '<!doctype html><title>Redirecting to';   // the start of an Astro redirect page (see astro.config.mjs)

// site path of every stub ("/rc/kits/x/") -> target
const stubs = new Map();
if (stubFile) {
  for (const [from, to] of Object.entries(JSON.parse(readFileSync(stubFile, 'utf8')))) stubs.set(from, to);
} else {
  // the path of every index.html, and the first bytes of each to spot a stub without reading whole pages
  const pages = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name === 'index.html') pages.push(p);
    }
  };
  walk(dist);
  const head = (p) => {
    const fd = openSync(p, 'r');
    try { const b = Buffer.alloc(STUB.length); readSync(fd, b, 0, b.length, 0); return b.toString('latin1'); } finally { closeSync(fd); }
  };
  for (const p of pages) {
    const dir = relative(dist, dirname(p)).split(sep).join('/');   // no trailing slash from relative(): add it
    const path = dir ? `/${dir}/` : '/';
    if (head(p) !== STUB) continue;
    const html = readFileSync(p, 'utf8');
    const m = html.match(/<meta http-equiv="refresh" content="0;url=([^"]+)">/);
    if (!m) throw new Error(`redirect page without a meta refresh: ${path}`);
    stubs.set(path, m[1]);
  }
}
// a live page is a built page that is not a stub: its index.html is there, and it is not in the stub list
const isLive = (path) => path.endsWith('/') && !stubs.has(path) && existsSync(join(dist, path, 'index.html'));

const errors = [];
// paths are slugs; a character that needs escaping in a Caddyfile word is an error, not something to escape
const quoted = (s) => {
  if (/[\s"\\{}]/.test(s)) errors.push(`unsupported character in ${s}`);
  return `"${s}"`;
};
// target resolution: the target must be a live page (a stub that points at a stub would be a chain)
for (const [from, to] of stubs) {
  // a target may name a section of its page ("/rc/makes/nissan/#model-180sx"): the page part must be live
  if (!/^\/[^\s?#]*(?:#[A-Za-z0-9_-]+)?$/.test(to)) errors.push(`${from}: odd target ${to}`);
  if (!isLive(to.split('#')[0])) errors.push(`${from}: target ${to} is not a live page${stubs.has(to) ? ' (it is a redirect itself)' : ''}`);
}

// both spellings: "/x/" (the stub) and "/x" (without the slash, which file_server would otherwise send to "/x/" first)
const rows = [];
// an old address with a character a Caddyfile word cannot hold (a space, from an id renamed for being unsafe) keeps
// only its HTML redirect page: it is left out of the map, counted, never an error
const unsafeFrom = (s) => /[\s"\\{}]/.test(s);
const skipped = [...stubs.keys()].filter(unsafeFrom);
for (const [from, to] of [...stubs].filter(([f]) => !unsafeFrom(f)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
  rows.push([from, to]);
  if (from.length > 1) rows.push([from.slice(0, -1), to]);
}
// Pages that come and go with the data: a category x brand page (no part of that brand left in the category) and a
// platform x category page (the platform is no longer split by category, or that category is empty there). An address of
// such a page that has no file in the live release goes to the page above it. Caddy looks for the files itself, so a page
// that comes back is served again. Words it does not know (category, brand, platform) stay a 404.
const slugsIn = (dir) => existsSync(join(dist, dir)) ? readdirSync(join(dist, dir), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : [];
const categories = slugsIn('rc/categories').filter((c) => isLive(`/rc/categories/${c}/`)).sort();
// old category slug -> new one, from the redirect pages of the renamed categories
const renamed = [...stubs].flatMap(([from, to]) => {
  const a = from.match(/^\/rc\/categories\/([^/]+)\/$/), b = to.match(/^\/rc\/categories\/([^/]+)\/$/);
  return a && b ? [[a[1], b[1]]] : [];
}).sort();
for (const c of [...categories, ...renamed.flat()]) if (!/^[a-z0-9-]+$/.test(c)) errors.push(`unsupported category slug ${c}`);
// where the page above has a redirect itself, its target is taken: never a chain
const movedTo = (re) => rows.filter(([from]) => re.test(from));
const oneOf = (words) => `(${words.join('|')})`;
const mapOf = (source, name, entries, fallback) => [
  `\tmap ${source} {${name}} {`,
  ...entries.map(([from, to]) => `\t\t${quoted(from)} ${quoted(to)}`),
  `\t\tdefault ${fallback}`,
  '\t}',
];
const redirWhenGone = (id, to, status) => [
  `\t@${to} {`,
  '\t\tnot file {path}/index.html',
  `\t\tfile {${to}}/index.html`,
  '\t}',
  `\tredir @${to} {${to}} ${status}`,
];
const categoryBrand = (id, slugs, target) => slugs.length ? [
  `@${id} {`,
  `\tpath_regexp ${id} ^/rc/categories/${oneOf(slugs)}/([a-z0-9-]+)/?$`,
  '}',
  `route @${id} {`,
  `\t@${id}_brand file /rc/brands/{re.${id}.2}/index.html`,
  `\troute @${id}_brand {`,
  ...target(id).map((l) => `\t${l}`),
  '\t}',
  '}',
] : [];
const platformCategory = (id, slugs, status) => slugs.length ? [
  `@${id} path_regexp ${id} ^(/rc/platforms/[^/]+/[^/]+/)parts/${oneOf(slugs)}/?$`,
  `route @${id} {`,
  ...mapOf(`{re.${id}.1}`, `${id}_to`, movedTo(/^\/rc\/platforms\/[^/]+\/[^/]+\/$/), `{re.${id}.1}`),
  ...redirWhenGone(id, `${id}_to`, status),
  '}',
] : [];
const renamedSlugs = renamed.map(([from]) => from);
const newCategory = renamed.map(([from, to]) => [from, `/rc/categories/${to}/`]);
const emptied = [
  ...categoryBrand('emptied_category', categories, (id) => [
    ...mapOf(`{re.${id}.1}`, `${id}_to`, [], `/rc/categories/{re.${id}.1}/`),
    ...redirWhenGone(id, `${id}_to`, 'permanent'),
  ]),
  // a renamed category: the brand's page in the new category when there is one, else the new category
  ...categoryBrand('renamed_category', renamedSlugs, (id) => [
    ...mapOf(`{re.${id}.1}`, `${id}_to`, newCategory, '""'),
    ...mapOf(`{${id}_to}{re.${id}.2}/`, `${id}_page`, movedTo(new RegExp(`^/rc/categories/${oneOf(renamed.map(([, to]) => to))}/[^/]+/$`)), `{${id}_to}{re.${id}.2}/`),
    ...redirWhenGone(id, `${id}_page`, 'permanent'),
    ...redirWhenGone(id, `${id}_to`, 'permanent'),
  ]),
  // the platform can be split again, so 302; "other" is its page of parts without a category
  ...platformCategory('emptied_split', [...categories, 'other'], 'temporary'),
  ...platformCategory('renamed_split', renamedSlugs, 'permanent'),
];
const text = [
  '# Generated by tools/redirects.mjs from the redirect pages of this build. Do not edit.',
  `# ${stubs.size} redirect pages; each old address answers 301 to its target${skipped.length ? ` (${skipped.length} with an unsafe character keep only their redirect page)` : ''}.`,
  '',
  'map {http.request.uri.path} {hobbydex_to} {',
  '\tdefault ""',
  ...rows.map(([from, to]) => `\t${quoted(from)} ${quoted(to)}`),
  '}',
  '@hobbydex_moved expression {hobbydex_to} != ""',
  'redir @hobbydex_moved {hobbydex_to} permanent',
  '',
  '# An emptied category x brand or platform x category page: to the page above it, as long as the release has no such file.',
  ...emptied,
  '',
].join('\n');

if (check) {
  if (!existsSync(out)) errors.push(`${out} is missing`);
  else {
    const written = new Set([...readFileSync(out, 'utf8').matchAll(/^\t"([^"]+)" "([^"]+)"$/gm)].map((m) => `${m[1]}\t${m[2]}`));
    const want = new Set(rows.map(([a, b]) => `${a}\t${b}`));
    for (const r of want) if (!written.has(r)) errors.push(`no redirect entry for ${r.split('\t')[0]}`);
    for (const r of written) if (!want.has(r)) errors.push(`stale entry ${r.split('\t')[0]}`);
    if (!readFileSync(out, 'utf8').includes(emptied.join('\n'))) errors.push('the rules for emptied pages differ from this build');
  }
}
if (errors.length) {
  console.error(`redirects: ${errors.length} problem(s)`);
  for (const e of errors.slice(0, 50)) console.error(`  ${e}`);
  process.exit(1);
}
if (!check) writeFileSync(out, text);
console.log(`redirects: ${stubs.size} redirect pages, ${rows.length} map lines ${check ? 'checked' : `written to ${out}`}`);

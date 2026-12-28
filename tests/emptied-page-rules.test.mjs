// The rules for emptied pages in redirects.caddy (tools/redirects.mjs), asked of a real Caddy: a small site is built in a
// temp folder, its generated file is imported as the server's Caddyfile does. Needs podman and the image
// docker.io/library/caddy:2 on this machine (it is never downloaded here); skipped without them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const IMAGE = 'docker.io/library/caddy:2';
const podman = (...args) => spawnSync('podman', args, { encoding: 'utf8' });
const tool = fileURLToPath(new URL('../tools/redirects.mjs', import.meta.url));
const stub = (to) => `<!doctype html><title>Redirecting to: ${to}</title><meta http-equiv="refresh" content="0;url=${to}">`;
const freePort = () => new Promise((ok) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });

const LIVE = ['/rc/categories/pin/', '/rc/categories/wheel/', '/rc/categories/pin/axial/', '/rc/categories/wheel/axial/', '/rc/brands/axial/', '/rc/brands/losi/', '/rc/brands/lrp/',
  '/rc/platforms/axial/scx10/', '/rc/platforms/axial/scx10/parts/wheel/', '/rc/platforms/yokomo/md1.0/'];
const STUBS = { '/rc/categories/pin-clip/': '/rc/categories/pin/', '/rc/categories/pin-clip/lrp/': '/rc/brands/lrp/', '/rc/categories/pin/lrp/': '/rc/brands/lrp/', '/rc/platforms/axial/scx-10/': '/rc/platforms/axial/scx10/' };
const ASKED = {
  // category x brand
  '/rc/categories/wheel/axial/': [200],
  '/rc/categories/wheel/losi/': [301, '/rc/categories/wheel/'],
  '/rc/categories/wheel/losi': [301, '/rc/categories/wheel/'],
  '/rc/categories/wheel/nobody/': [404],
  '/rc/categories/nothing/losi/': [404],
  '/rc/categories/pin-clip/axial/': [301, '/rc/categories/pin/axial/'],
  '/rc/categories/pin-clip/losi/': [301, '/rc/categories/pin/'],
  '/rc/categories/pin-clip/nobody/': [404],
  '/rc/categories/pin-clip/lrp/': [301, '/rc/brands/lrp/'],   // its own redirect page goes first
  // platform x category
  '/rc/platforms/axial/scx10/parts/wheel/': [200],
  '/rc/platforms/axial/scx10/parts/pin/': [302, '/rc/platforms/axial/scx10/'],
  '/rc/platforms/axial/scx10/parts/pin': [302, '/rc/platforms/axial/scx10/'],
  '/rc/platforms/axial/scx10/parts/other/': [302, '/rc/platforms/axial/scx10/'],
  '/rc/platforms/axial/scx10/parts/pin-clip/': [301, '/rc/platforms/axial/scx10/'],
  '/rc/platforms/axial/scx10/parts/nothing/': [404],
  '/rc/platforms/axial/none/parts/pin/': [404],
  '/rc/platforms/yokomo/md1.0/parts/wheel/': [302, '/rc/platforms/yokomo/md1.0/'],
  '/rc/platforms/axial/scx-10/parts/wheel/': [302, '/rc/platforms/axial/scx10/'],   // a renamed platform: no chain
  '/rc/platforms/axial/scx-10/parts/pin-clip/': [301, '/rc/platforms/axial/scx10/'],
};

test('a real Caddy: emptied pages redirect, live ones are served, unknown words are a 404', { skip: podman('image', 'exists', IMAGE).status !== 0 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'emptied-'));
  let id = '';
  try {
    // the server's layout: `current` is a link to the release directory
    const release = join(dir, 'releases/1');
    const page = (path, html) => { mkdirSync(join(release, path), { recursive: true }); writeFileSync(join(release, path, 'index.html'), html); };
    for (const p of LIVE) page(p, '<!doctype html><title>Page</title>');
    for (const [p, to] of Object.entries(STUBS)) page(p, stub(to));
    symlinkSync('releases/1', join(dir, 'current'));
    const made = spawnSync(process.execPath, [tool, '--dist', release], { encoding: 'utf8' });
    assert.equal(made.status, 0, made.stderr);
    assert.equal(spawnSync(process.execPath, [tool, '--dist', release, '--check'], { encoding: 'utf8' }).status, 0);
    writeFileSync(join(dir, 'Caddyfile'), ['{', '\tadmin off', '\tauto_https off', '}', ':8080 {', '\troot * /srv/hobbydex/current', '\timport /srv/hobbydex/current/redirects.caddy*', '\tfile_server', '}', ''].join('\n'));
    const port = await freePort();
    const run = podman('run', '--detach', '--rm', '--pull=never', '--security-opt', 'label=disable', '--publish', `127.0.0.1:${port}:8080`, '--volume', `${dir}:/srv/hobbydex:ro`, IMAGE, 'caddy', 'run', '--config', '/srv/hobbydex/Caddyfile', '--adapter', 'caddyfile');
    assert.equal(run.status, 0, run.stderr);
    id = run.stdout.trim();
    const ask = async (path) => { const r = await fetch(`http://127.0.0.1:${port}${path}`, { redirect: 'manual' }); await r.arrayBuffer(); return r; };
    for (let i = 0; ; i++) {
      try { await ask('/'); break; } catch (e) {
        if (i > 50) throw new Error(`Caddy does not answer: ${podman('logs', id).stderr.slice(-1500)}`, { cause: e });
        await new Promise((ok) => setTimeout(ok, 100));
      }
    }
    const wrong = [];
    for (const [path, [status, to]] of Object.entries(ASKED)) {
      const r = await ask(path);
      const got = r.headers.get('location') ?? undefined;
      if (r.status !== status || got !== to) wrong.push(`${path}: ${r.status} ${got ?? ''}, expected ${status} ${to ?? ''}`);
    }
    assert.deepEqual(wrong, [], readFileSync(join(release, 'redirects.caddy'), 'utf8'));
    // the page comes back: served at once, without a new map
    page('/rc/categories/wheel/losi/', '<!doctype html><title>Page</title>');
    assert.equal((await ask('/rc/categories/wheel/losi/')).status, 200);
  } finally {
    if (id) podman('stop', '--time', '2', id);
    rmSync(dir, { recursive: true, force: true });
  }
});

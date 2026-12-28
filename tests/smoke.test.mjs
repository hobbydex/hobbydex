import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const TOOL = new URL('../tools/smoke.mjs', import.meta.url).pathname;
const ENTRY = JSON.stringify({ languages: { en: { hash: 'en_1', wasm: 'en' } } });

function dist(t) {
  const dir = mkdtempSync(join(tmpdir(), 'smoke-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, '_astro'));
  mkdirSync(join(dir, 'pagefind'));
  writeFileSync(join(dir, 'index.html'), 'home');
  writeFileSync(join(dir, 'pagefind', 'pagefind-entry.json'), ENTRY);
  return dir;
}

function smoke(base, dir) {
  return new Promise((done) => {
    const p = spawn(process.execPath, [TOOL, '--dist', dir, '--base', base, '--retry-wait', '0']);
    let out = '';
    p.stdout.on('data', (c) => { out += c; });
    p.stderr.on('data', (c) => { out += c; });
    p.on('close', (code) => done({ code, out }));
  });
}

// a server that drops the first `drops` requests without an answer, and answers `status` for /robots.txt
async function serve(t, { drops = 0, status = 200 } = {}) {
  const asked = [];
  const s = http.createServer((q, a) => {
    asked.push(q.url);
    if (drops-- > 0) { q.socket.destroy(); return; }
    a.statusCode = q.url.startsWith('/this-page') ? 404 : q.url === '/robots.txt' ? status : 200;
    a.setHeader('Content-Encoding', 'gzip');
    a.end(q.url.endsWith('entry.json') ? ENTRY : 'x');
  });
  await new Promise((go) => s.listen(0, '127.0.0.1', go));
  t.after(() => s.close());
  return { base: `http://127.0.0.1:${s.address().port}`, asked };
}

test('a dropped connection is tried again and said', async (t) => {
  const { base } = await serve(t, { drops: 2 });
  const { code, out } = await smoke(base, dist(t));
  assert.match(out, /\/: no connection \(.+\), try 2 of 3/);
  assert.equal(code, 0, out);
});

test('three dropped connections fail', async (t) => {
  const { base } = await serve(t, { drops: 3 });
  const { code, out } = await smoke(base, dist(t));
  assert.match(out, /FAIL 0 \/ \S+/);
  assert.equal(code, 1, out);
});

test('a wrong status is not asked again', async (t) => {
  const { base, asked } = await serve(t, { status: 500 });
  const { code, out } = await smoke(base, dist(t));
  assert.match(out, /FAIL 500 \/robots\.txt/);
  assert.equal(asked.filter((u) => u === '/robots.txt').length, 1);
  assert.equal(code, 1, out);
});

test('a certificate that cannot be read names the reason', async (t) => {
  const s = http.createServer();
  await new Promise((go) => s.listen(0, '127.0.0.1', go));
  const { port } = s.address();
  await new Promise((go) => s.close(go));
  const { code, out } = await smoke(`https://127.0.0.1:${port}`, dist(t));
  assert.match(out, /FAIL certificate for 127\.0\.0\.1: .*ECONNREFUSED/);
  assert.equal(code, 1, out);
});

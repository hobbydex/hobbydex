// tools/run-peak.py: the command's exit code goes through, and the end line has its peak memory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const tool = fileURLToPath(new URL('../tools/run-peak.py', import.meta.url));
const run = (...args) => spawnSync('python3', ['-I', tool, ...args], { encoding: 'utf8' });

test('the end line has the exit code, the seconds and the peak', () => {
  const r = run('node', '-e', 'const a = Buffer.alloc(300 * 2 ** 20, 1); process.exit(a[5] - 1)');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^node: started\nnode: exit 0 after \d+ s, peak memory 0\.[3-9] GiB of [\d.]+ GiB \(\d+%\)$/m);
});

test('the exit code of the command goes through', () => {
  assert.equal(run('sh', '-c', 'exit 3').status, 3);
  assert.equal(run('sh', '-c', 'kill -9 $$').status, 137);
  assert.equal(run('no-such-command-here').status, 127);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { gitContentDate } from './git-content-date.mjs';

function repo(t) {
  const dir = mkdtempSync(join(tmpdir(), 'hobbydex-git-date-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: dir });
  git('init', '-q');
  const commit = (at) => {
    git('add', '-A');
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', String(at)], { cwd: dir, env: { ...process.env, GIT_AUTHOR_DATE: `@${at} +0000`, GIT_COMMITTER_DATE: `@${at} +0000` } });
  };
  return { dir, git, commit };
}

const body = (colour) => `id = "part/x/A-${colour}"\nbrand = "brand/x"\nnumber = "A-${colour}"\nname = "Battery post (${colour})"\ncategory = "chassis"\ncolor = "${colour}"\nnotes = "a long enough shared text for git to call the files similar"\n`;

test('a new file that git --follow takes for a copy of an older one gets the date it was added', (t) => {
  const r = repo(t);
  mkdirSync(join(r.dir, 'p'));
  writeFileSync(join(r.dir, 'p/A-BU.toml'), body('blue'));
  r.commit(1000000000);
  writeFileSync(join(r.dir, 'p/A-RE.toml'), body('red'));
  r.commit(1100000000);
  assert.equal(gitContentDate(r.dir, 'p/A-RE.toml'), '1100000000');
});

test('a pure move keeps the date of the last change before it', (t) => {
  const r = repo(t);
  mkdirSync(join(r.dir, 'p'));
  writeFileSync(join(r.dir, 'p/A-BU.toml'), body('blue'));
  r.commit(1000000000);
  r.git('mv', 'p/A-BU.toml', 'p/A-BLUE.toml');
  r.commit(1100000000);
  assert.equal(gitContentDate(r.dir, 'p/A-BLUE.toml'), '1000000000');
});

test('a move with edits is a change, dated at the move', (t) => {
  const r = repo(t);
  mkdirSync(join(r.dir, 'p'));
  writeFileSync(join(r.dir, 'p/A-BU.toml'), body('blue'));
  r.commit(1000000000);
  r.git('mv', 'p/A-BU.toml', 'p/A-BLUE.toml');
  writeFileSync(join(r.dir, 'p/A-BLUE.toml'), `${body('blue')}fits = []\n`);
  r.commit(1100000000);
  assert.equal(gitContentDate(r.dir, 'p/A-BLUE.toml'), '1100000000');
});

test('a removed file (an art outline taken out) is dated at its removal; a file never there has no date', (t) => {
  const r = repo(t);
  mkdirSync(join(r.dir, 'art'));
  writeFileSync(join(r.dir, 'art/A.svg'), '<svg/>');
  r.commit(1000000000);
  r.git('rm', '-q', 'art/A.svg');
  r.commit(1100000000);
  assert.equal(gitContentDate(r.dir, 'art/A.svg'), '1100000000');
  assert.equal(gitContentDate(r.dir, 'art/B.svg'), '');
});

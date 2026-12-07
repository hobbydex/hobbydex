// The last commit that added, changed or removed a file, following its pure moves; for the sitemap test. Not a test file.
import { execFileSync } from 'node:child_process';

// `git log --follow` also follows copies: a new file like an existing one (a colour variant of a part) shows as a copy
// of it, and the history would go on with the other file. With -M100% only an exact move is followed (and skipped:
// no change); a copy (C) is the commit that added this file and an edited move shows as one, so both count like an add.
// Returns the commit time (unix seconds, string), or '' when the file has no history.
export const gitContentDate = (cwd, file) => execFileSync('git', ['-c', 'log.showSignature=false', 'log', '-1', '--follow', '-M100%', '--diff-filter=ACMD', '--format=%ct', '--', file], { cwd, encoding: 'utf8' }).trim();

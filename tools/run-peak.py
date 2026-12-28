#!/usr/bin/env python3
"""Runs a command and prints its peak memory: python3 -I tools/run-peak.py pagefind --site dist

Prints one line at the start and one at the end: the exit code, the seconds, and the peak memory of the largest process
the command started, beside the memory of the machine. In GitHub Actions a peak above 75% of the memory is also a warning
on the run. The exit code is the command's own.
"""
import os, resource, subprocess, sys, time

WARN = 0.75


def line(name, code, seconds, peak, total):
    return f"{name}: exit {code} after {seconds:.0f} s, peak memory {peak / 2**30:.1f} GiB of {total / 2**30:.1f} GiB ({peak / total:.0%})"


def main(argv):
    if not argv:
        print(__doc__.strip(), file=sys.stderr)
        return 2
    name = os.path.basename(argv[0])
    print(f"{name}: started", flush=True)
    start = time.monotonic()
    try:
        code = subprocess.run(argv).returncode
    except FileNotFoundError:
        print(f"{name}: no such command", file=sys.stderr)
        return 127
    peak = resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss * 1024   # Linux counts it in KiB
    total = os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES")
    text = line(name, code, time.monotonic() - start, peak, total)
    print(text, flush=True)
    if peak > WARN * total and os.environ.get("GITHUB_ACTIONS"):
        print(f"::warning title={name} is near the runner's memory::{text}", flush=True)
    return code if code >= 0 else 128 - code   # killed by a signal: 137 for a memory kill, as a shell says it


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

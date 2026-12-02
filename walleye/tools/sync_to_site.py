#!/usr/bin/env python3
"""Copy this repository into a checkout of the website, at <site>/walleye/.

The website serves Walleye from its own /walleye/ folder. That way the pages
work on wkusner.github.io whether or not this repository is public or has
GitHub Pages switched on. This repository is the source; the site's copy is
generated and says so in walleye/VENDORED.md.

    python3 tools/sync_to_site.py ../wkusner.github.io

Then commit the site's walleye/ folder there.
"""
import os
import shutil
import subprocess
import sys

SKIP = {'.git', '.github', 'screenshots', '_shots', 'node_modules', '.DS_Store'}


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    site = os.path.abspath(sys.argv[1])
    if not os.path.exists(os.path.join(site, '_config.yml')):
        sys.exit(f'{site} does not look like the website checkout (no _config.yml)')
    dest = os.path.join(site, 'walleye')
    if dest == here:
        sys.exit('the destination is this repository')
    if os.path.isdir(dest):
        shutil.rmtree(dest)
    shutil.copytree(here, dest, ignore=lambda d, names: [n for n in names if n in SKIP])
    try:
        sha = subprocess.check_output(['git', '-C', here, 'rev-parse', '--short', 'HEAD'], text=True).strip()
    except Exception:
        sha = 'unknown'
    with open(os.path.join(dest, 'VENDORED.md'), 'w') as f:
        f.write('# Generated copy\n\n'
                f'This folder is copied from github.com/wkusner/walleye at commit {sha} by\n'
                'tools/sync_to_site.py. Edit the walleye repository, not this folder.\n')
    print(f'copied walleye {sha} to {dest}')


if __name__ == '__main__':
    main()

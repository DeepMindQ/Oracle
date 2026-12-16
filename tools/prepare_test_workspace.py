#!/usr/bin/env python3
"""Prepare a disposable application copy for the legacy nonempty regression suite."""
from pathlib import Path
import shutil, sys, subprocess
root=Path(__file__).resolve().parents[1]
target=Path(sys.argv[1]).resolve()
if target.exists() or target==root or root in target.parents:
    raise SystemExit('Choose a new path outside the application checkout')
shutil.copytree(root,target,ignore=shutil.ignore_patterns('.git','node_modules','dist','__pycache__','*.pyc','.egi-test-only'))
(target/'.egi-test-only').touch()
subprocess.run([sys.executable,str(target/'tools/build_test_fixtures.py'),str(target)],check=True)

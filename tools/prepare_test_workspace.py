#!/usr/bin/env python3
"""Prepare isolated empty or synthetic regression data; never change the source checkout."""
from pathlib import Path
import shutil, sys, subprocess, json
root=Path(__file__).resolve().parents[1]
target=Path(sys.argv[1]).resolve()
mode=sys.argv[2] if len(sys.argv)>2 else 'synthetic'
if mode not in {'empty','synthetic'}:
    raise SystemExit('Mode must be empty or synthetic')
if target.exists() or target==root or root in target.parents or target in root.parents:
    raise SystemExit('Choose a new path outside the application checkout')
snapshot=root/'tests/fixtures/empty'
if json.loads((snapshot/'data/companies.json').read_text())!=[]:
    raise SystemExit('Invalid empty fixture snapshot')
shutil.copytree(root,target,ignore=shutil.ignore_patterns('.git','node_modules','dist','__pycache__','*.pyc','.egi-test-only'))
# Replace the entire copied data directory, not a selected subset of live overlays.
shutil.rmtree(target/'data')
shutil.copytree(snapshot/'data',target/'data')
shutil.copy2(root/'data/oracle-policy.json',target/'data/oracle-policy.json')
shutil.copy2(snapshot/'docs/FC_RESEARCH_BACKLOG.json',target/'docs/FC_RESEARCH_BACKLOG.json')
assert json.loads((target/'data/companies.json').read_text())==[]
(target/'.egi-test-only').touch()
if mode=='synthetic':
    subprocess.run([sys.executable,str(target/'tools/build_test_fixtures.py'),str(target)],check=True)
else:
    subprocess.run([sys.executable,str(target/'tools/publish_p2_model.py')],cwd=target,check=True)

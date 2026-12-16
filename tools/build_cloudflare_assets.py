#!/usr/bin/env python3
"""Generate the canonical model and stage only browser assets for Wrangler."""
import pathlib, shutil, json, hashlib, re, subprocess
from publish_p2_model import main as generate
ROOT=pathlib.Path(__file__).resolve().parents[1]
def build():
    generate()
    dist=ROOT/"dist"
    dist.mkdir(exist_ok=True)
    # Preserve existing staged assets; refresh the public application files.
    for name in ("assets","data"):
        source=ROOT/name
        target=dist/name
        target.mkdir(exist_ok=True)
        for p in source.rglob("*"):
            if p.is_file() and p.suffix in (".js",".css",".json",".svg",".png",".jpg",".jpeg",".webp",".ico",".woff",".woff2"):
                dest=target/p.relative_to(source)
                dest.parent.mkdir(parents=True,exist_ok=True)
                shutil.copy2(p,dest)
    for p in ROOT.glob("*.html"):
        shutil.copy2(p,dist/p.name)
    model=dist/"data/p2-model.js"
    assert model.is_file() and model.stat().st_size>0
    assert 'data/p2-model.js' in (dist/"index.html").read_text()
    return model
if __name__=="__main__": build()

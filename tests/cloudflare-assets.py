import pathlib,sys,json,hashlib
root=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/"tools"))
from build_cloudflare_assets import build
from deep_intelligence import build as canonical
from publish_p2_model import projection
p=build()
raw=p.read_text()
assert raw.startswith("window.ORACLE_INTEL_P2_MODEL = ") and raw.endswith(";\n")
actual=json.loads(raw[len("window.ORACLE_INTEL_P2_MODEL = "):-2])
assert actual==projection(canonical())
assert p.read_bytes()==(root/"data/p2-model.js").read_bytes()
assert (root/"dist/index.html").read_bytes()==(root/"index.html").read_bytes()
assert json.loads((root/"wrangler.jsonc").read_text())["build"]["command"]=="python3 tools/build_cloudflare_assets.py"
print("PASS Wrangler build, staged canonical model and exact account projection")

# Validate the actual discovery release, not the disposable synthetic/empty workspace.
if not (root/".egi-test-only").exists() and (root/"assets/discovery.js").is_file():
    import subprocess
    for name in ("discovery-stage1.json","discovery-stage2.json"):
        assert (root/"data"/name).is_file(), name
        assert (root/"dist/data"/name).read_bytes()==(root/"data"/name).read_bytes(), name
    assert (root/"dist/assets/discovery.js").read_bytes()==(root/"assets/discovery.js").read_bytes()
    subprocess.run(["node","--test",str(root/"tests/discovery-stage1.test.cjs")],cwd=root,check=True)
    print("PASS discovery source preservation, staged assets, attribute mapping and review shortlist")

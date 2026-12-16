import pathlib,json,sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from market_universe import validate
p=pathlib.Path(__file__).resolve().parents[1]/"data"
load=lambda n:json.loads((p/n).read_text())
companies=load("companies.json");ids={c["id"] for c in companies}
assert len(companies)==len(ids)
market=validate(p.parent)
for file,key,glob in [("account-research","accounts","ORACLE_INTEL_RESEARCH"),("executive-research",None,"ORACLE_INTEL_EXECUTIVES"),("linkedin-intelligence","posts","ORACLE_INTEL_LINKEDIN"),("oracle-intel-intelligence","events","ORACLE_INTEL_INTELLIGENCE"),("revenue-intelligence","plans","ORACLE_INTEL_REVENUE_INTELLIGENCE")]:
    obj=load(file+".json");s=(p/(file+".js")).read_text().strip()
    assert s.startswith("window."+glob+" = ") and s.endswith(";"),file
    assert json.loads(s.split(" = ",1)[1][:-1])==obj,file+" JSON/JS parity"
    subset=obj[key] if key else obj
    assert (set(subset) if isinstance(subset,dict) else {x["cid"] for x in subset})<=ids,file+" invalid ID"
reg=load("enrichment-register.json")
assert reg["scope"]==len(companies)==len(reg["accounts"]) and {x["id"] for x in reg["accounts"]}==ids
plans=load("revenue-intelligence.json")["plans"]
assert len(plans)==len({x["cid"] for x in plans}),"Duplicate revenue plans"
assert set(load("people.json"))<=ids
assert all(s["cid"] in ids for s in load("signals.curated.json"))
assert all(s["cid"] in ids for s in load("signals.auto.json")["signals"])
print("PASS canonical universe, research overlay parity and source account IDs",market)

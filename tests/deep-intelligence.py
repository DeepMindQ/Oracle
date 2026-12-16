import sys,pathlib,datetime as dt
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from deep_intelligence import build,valid_url,valid_date
rows=build()
assert len(rows)>=878 and len({r["cid"] for r in rows})==len(rows)
assert all(r["qualification"]=="unconfirmed" for r in rows)
assert all(r["priorityScore"]==0 for r in rows if r["route"]=="research-only")
assert all(r["hypotheses"] and r["stakeholders"] and r["events"] for r in rows if r["level"]=="L3 candidate")
assert not valid_url("https://user:pass@example.com")
assert not valid_date("2999-01-01",dt.date.today())
assert rows==build()
print("PASS P2 read-only intelligence aggregation, stable ranking, source structure, qualification guard")

assert all(not r['discoveryLeads'] for r in rows if r['route']=='research-only')

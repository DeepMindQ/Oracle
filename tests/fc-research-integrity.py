import json,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
def read(p):return json.loads((root/p).read_text())
ids={c["id"] for c in read("data/companies.json")}
reg=read("data/enrichment-register.json")["accounts"]
q=read("docs/FC_RESEARCH_BACKLOG.json")
assert len(q["priority500"])==len(set(q["priority500"])) and len(q["priority500"])<=500
assert set(q["priority500"])<=ids
assert len(q["unresearched"])==len({r["id"] for r in q["unresearched"]})
assert {r["id"] for r in q["unresearched"]}=={r["id"] for r in reg if r["status"]!="partial-evidence"}
assert all(r["gaps"] for r in q["unresearched"])
for a in read("data/account-research.json")["accounts"].values():
    for k in ("technology","vendors"):
        if k in a["fields"]:
            f=a["fields"][k]
            assert f["source"].startswith("https://") and f["date"] and f["value"],k
for e in read("data/oracle-intel-intelligence.json")["events"]:
    assert e["cid"] in ids and e["fact"] and e["action"] and e["sources"]
    assert all(s["url"].startswith("https://") for s in e["sources"])
print("PASS FC10 backlog membership and MI02–MI05 stored evidence structure (not factual completeness)")

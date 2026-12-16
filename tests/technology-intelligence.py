import pathlib,sys,datetime as dt
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from research_import_validation import partition,valid
from technology_intelligence import analyse
from deep_intelligence import build
today=dt.date(2026,12,16)
good=dict(source="https://example.com/report",value="SAP ERP and CRM",date="2026-12-15")
bad=dict(good,source="http://example.com")
assert valid(good,today) and not valid(bad,today)
assert not valid(dict(good,date="2999-01-01"),today)
assert not valid(dict(good,source="https://user:pass@example.com"),today)
original={"x":{"fields":{"technology":good,"vendors":bad}}}
clean,rejected=partition(original,today)
assert clean["x"]["fields"]=={"technology":good}
assert rejected[0]["record"]==bad and original["x"]["fields"]["vendors"]==bad
out=analyse({"technology":good},[])
assert {x["category"] for x in out["technologyMentions"]}=={"ERP","CRM"}
assert out["buyingAuthority"]=="unknown"
assert not analyse({},[])["technologyMentions"]
rows=build()
assert len(rows)>=878 and all(r["technologyIntelligence"]["buyingAuthority"]=="unknown" for r in rows)
print("PASS import quarantine fixtures and P2 technology procurement stakeholder integration")

import pathlib,sys,datetime as dt,json
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from deep_intelligence import build
from publish_p2_model import projection
from business_intelligence import monetary_context
from technology_intelligence import lifecycle_context
assert monetary_context("AED 70 million project award")=="contract or project value"
assert monetary_context("Revenue unknown; AED 70 million project")=="ambiguous or undisclosed"
assert "planned or proposed" in lifecycle_context("planned SAP implementation")
rows=build()
p=projection(rows)
assert len(p)==len(rows)
for r in rows:
    m=p[r["cid"]]
    assert m["discoveryLeads"]==r["discoveryLeads"]
    assert m["researchPriority"]==r["researchPriority"]
    assert all(a["authority"]=="unconfirmed" for a in m["access"])
    if r["route"]=="research-only": assert not m["discoveryLeads"] and m["discoveryScore"]==0
print("PASS canonical projection and conservative evidence context")

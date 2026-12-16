import datetime as dt
import pathlib
import sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from business_intelligence import analyse
from deep_intelligence import build
today=dt.date(2026,12,16)
def rec(value,date="2026-12-15"):
    return dict(value=value,source="https://example.com/report",date=date,kind="synthetic fixture",dateType="accessed")
empty=analyse({},today)
assert all(not x["evidence"] and x["gaps"] for x in empty.values())
assert empty["financial"]["availableBudget"]=="unknown"
sample=analyse({"ownership":rec("Family owned"),"group":rec("No subsidiaries disclosed"),"financial":rec("No public revenue disclosure"),"growth":rec("AED 70 million distribution project"),"process":rec("Warehouse inventory and reconciliation"),"headcount":rec("500 staff","2025-01-01")},today)
assert sample["business"]["recordedFields"]==2
assert sample["financial"]["monetaryMentions"][0]["text"]=="AED 70 million"
assert sample["financial"]["revenue"]=="unknown" and sample["financial"]["investmentCapacity"]=="unknown"
assert any(g["field"]=="financial" for g in sample["financial"]["gaps"])
assert any(g["field"]=="headcount" for g in sample["operations"]["gaps"])
assert len(sample["operations"]["discoveryHypotheses"])==2
assert not sample["operations"]["confirmedDemand"] and not sample["operations"]["confirmedBottlenecks"]
rows=build()
assert len(rows)>=878
for r in rows:
    s=r["businessIntelligence"]
    assert set(s)=={"business","financial","operations"}
    assert s["financial"]["availableBudget"]=="unknown"
    assert not s["operations"]["confirmedDemand"]
    for section in s.values():
        assert all(e["source"].startswith("https://") and e["verification"] for e in section["evidence"])
assert rows==build()
print("PASS P2.03–P2.05 business, financial and operational evidence, gaps, conservative monetary extraction and discovery hypotheses")

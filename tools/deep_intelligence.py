#!/usr/bin/env python3
"""Read-only deep intelligence work queue. Stored evidence is not live verification."""
import argparse, datetime as dt, json, pathlib, re
from urllib.parse import urlsplit
from business_intelligence import analyse
from technology_intelligence import analyse as analyse_technology
ROOT=pathlib.Path(__file__).resolve().parents[1]
DIMENSIONS={
 "business":("overview","business","products","financial"),
 "operations":("process","locations","growth"),
 "technology":("technology",),
 "vendors":("vendors","competitors"),
 "procurement":("contracting",),
}
def valid_url(value):
    try:
        u=urlsplit(value)
        return u.scheme=="https" and bool(u.hostname) and "." in u.hostname and not u.username and not u.password
    except (ValueError,TypeError): return False
def valid_date(value,today):
    try: return dt.date.fromisoformat(value)<=today
    except (ValueError,TypeError): return False
def text(value): return isinstance(value,str) and bool(value.strip())
def read(root,name): return json.loads((root/"data"/name).read_text())

# Shared discovery contract: emitted by the Python model and consumed by the browser.
DISCOVERY = (
    ("Enterprise applications and integration", r"\b(erp|sap|oracle|dynamics|integration|api|middleware)\b", "Explore application integration and engineering support", "Which integrations or application changes have an approved scope?"),
    ("Operational automation", r"\b(workflow|automation|reconciliation|invoice|inventory|warehouse|logistics)\w*\b", "Explore workflow automation and operational engineering", "Where is manual effort measured, and who owns improvement?"),
    ("Data and AI engineering", r"\b(analytics|reporting|data platform|ai|machine learning)\b", "Explore data engineering or AI feasibility", "Which data outcomes have a sponsor, baseline and approved initiative?"),
    ("Application modernisation", r"\b(legacy|migration|modernisation|modernization|cloud)\b", "Explore application modernisation assessment", "What is the current roadmap and incumbent contract boundary?"),
)
def discovery(fields, excluded=False):
    leads=[]
    if not excluded:
        for theme, pattern, offer, question in DISCOVERY:
            for key in ("process","technology","growth","business"):
                rec=fields.get(key)
                if rec and re.search(pattern,rec["value"],re.I) and not re.search(r"^\s*(no |not |unknown)",rec["value"],re.I):
                    leads.append(dict(theme=theme,offer=offer,question=question,field=key,evidence=rec))
                    break
    return leads

def build(root=ROOT,today=None):
    today=today or dt.datetime.now(dt.timezone.utc).date()
    profiles=read(root,"account-research.json")["accounts"]
    executives=read(root,"executive-research.json")
    plans=read(root,"revenue-intelligence.json")["plans"]
    events=read(root,"oracle-intel-intelligence.json")["events"]
    rows=[]
    policy=json.loads((ROOT/"data/oracle-policy.json").read_text())
    for c in read(root,"companies.json"):
        cid=c["id"]
        fields={k:v for k,v in profiles.get(cid,{}).get("fields",{}).items() if isinstance(v,dict) and text(v.get("value")) and valid_url(v.get("source")) and valid_date(v.get("date"),today)}
        dims={k:{f:fields[f] for f in fs if f in fields} for k,fs in DIMENSIONS.items()}
        roles=[{k:e.get(k) for k in ("name","title","src","reviewed","sourceType")} for e in executives.get(cid,[]) if text(e.get("name")) and text(e.get("title")) and valid_url(e.get("src")) and valid_date(e.get("reviewed"),today)]
        triggers=[{k:e.get(k) for k in ("title","phase","eventDate","milestone","vendor","stack","fact","sources","action","question")} for e in events if e.get("cid")==cid and text(e.get("fact")) and e.get("sources") and all(valid_url(s.get("url")) for s in e["sources"]) and (not e.get("eventDate") or valid_date(e["eventDate"],today))]
        hypotheses=[{k:p.get(k) for k in ("trigger","entry","offer","buyer","role","question","objection","gate","source","observed","route","window")} for p in plans if p.get("cid")==cid and valid_url(p.get("source")) and valid_date(p.get("observed"),today) and all(text(p.get(k)) for k in ("offer","question","gate"))]
        gaps=[k for k,v in dims.items() if not v]
        if "financial" not in fields: gaps.append("financial")
        if not roles: gaps.append("stakeholders")
        if not triggers: gaps.append("dated project or buying trigger")
        if not hypotheses: gaps.append("commercial hypothesis")
        # Never infer budget, authority, need or qualification from source counts.
        excluded=c.get("ind")=="gov" or "government-owned" in str(c.get("note","")).lower() or "state-owned" in str(c.get("sub","")).lower()
        route="research-only" if excluded else "partner-discovery" if c.get("ind")=="it" or c.get("seg")=="STAFFING" else "direct-discovery"
        score=0 if excluded else min(len(fields),8)+min(len(roles),3)*2+min(len(triggers),3)*3+min(len(hypotheses),2)*4
        level="L3 candidate" if hypotheses and roles and triggers and fields else "L2" if triggers or dims["technology"] else "L1" if fields else "L0"
        access=stakeholder_access(roles,hypotheses,today)
        readiness=0 if excluded else min(len(hypotheses),2)*5+min(len(access),3)*2+sum(3 for e in triggers if e.get('eventDate') and (today-dt.date.fromisoformat(e['eventDate'])).days<=90)
        research=0 if excluded else len(gaps)*3+(4 if not fields else 0)
        discovery_leads=discovery(fields,excluded)
        discovery_score=len(discovery_leads)*3+int("growth" in fields)+int("contracting" in fields) if not excluded else 0
        if c.get("oracle"):
            o=c["oracle"];e=o.get("evidence",{}).get("technology",{})
            allowed={s["id"]:s for s in policy["services"] if s["id"] in (policy["partnerServiceIds"] if o.get("segment")=="oracleIT" else policy["directServiceIds"])}
            eligible=not excluded and o.get("market") in policy["markets"] and o.get("relevance") in policy["relevance"].get(o.get("segment"),[]) and o.get("offshore")!="no" and valid_url(e.get("source")) and valid_date(e.get("date"),today)
            discovery_leads=[dict(theme=allowed[i]["practice"],offer=allowed[i]["name"]+" — discovery hypothesis",question="Is there a current requirement, accessible sponsor, approved scope and feasible offshore delivery for "+allowed[i]["name"]+"?",field="oracle.technology",evidence=e) for i in o.get("services",[]) if eligible and i in allowed]
            discovery_score=len(discovery_leads)*3
        rows.append(dict(oracleResearch=c.get("oracle",{}),discoveryLeads=discovery_leads,discoveryScore=discovery_score,technologyIntelligence=analyse_technology(fields,access),businessIntelligence=analyse(fields,today),access=access,commercialReadiness=readiness,researchPriority=research,cid=cid,name=c["n"],route=route,priorityScore=score,level=level,dimensions=dims,stakeholders=roles,events=triggers,hypotheses=hypotheses,gaps=gaps,qualification="unconfirmed",nextAction="Verify "+gaps[0] if gaps else "Revalidate source status and seek customer confirmation"))
    return sorted(rows,key=lambda r:(r["route"]=="research-only",-r["priorityScore"],r["cid"]))
def stakeholder_access(roles,hypotheses,today):
    result=[]
    for role in roles:
        title=role["title"]
        categories=[]
        for category,pattern in (("technology",r"\b(cio|cto|it|technology|digital|information systems)\b"),("finance",r"\b(cfo|finance|financial)\b"),("procurement",r"\b(procurement|sourcing|purchasing)\b"),("operations",r"\b(coo|operations|operational)\b"),("executive",r"\b(ceo|managing director|general manager|owner)\b")):
            if re.search(pattern,title,re.I): categories.append(category)
        if not categories: continue
        matched=any(str(h.get("buyer") or "").strip().casefold()==role["name"].strip().casefold() for h in hypotheses)
        result.append(dict(name=role["name"],publishedTitle=title,possibleFunctions=categories,source=role["src"],reviewed=role["reviewed"],daysSinceReview=(today-dt.date.fromisoformat(role["reviewed"])).days,planNameMatch=matched,authority="unconfirmed",access="unconfirmed; verify public corporate introduction route"))
    return sorted(result,key=lambda r:(not r["planNameMatch"],r["daysSinceReview"],r["name"]))
def main():
    p=argparse.ArgumentParser();p.add_argument("--limit",type=int,default=20);p.add_argument("--account");p.add_argument("--queue",choices=["commercial","research"],default="commercial");a=p.parse_args()
    rows=build()
    key="commercialReadiness" if a.queue=="commercial" else "researchPriority"
    rows.sort(key=lambda r:(r["route"]=="research-only",-r[key],r["cid"]))
    if a.account: rows=[r for r in rows if r["cid"]==a.account]
    print(json.dumps(rows[:max(0,a.limit)],ensure_ascii=False,indent=2))
if __name__=="__main__": main()

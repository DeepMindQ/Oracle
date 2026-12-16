#!/usr/bin/env python3
"""AE07: validate and prepare research-only admission of new market accounts.

No network, CRM or credential access. Source verification is the researcher's
responsibility. Use a fresh branch and a single non-force commit for each batch.
"""
import argparse
import copy
import datetime as dt
import json
import pathlib
import re
import sys
import tempfile
import shutil
import unicodedata
from collections import Counter
from urllib.parse import urlsplit

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = "data/mission-baseline.json"
LEDGER = "data/market-admissions.json"
COMP = "data/companies.json"
REG = "data/enrichment-register.json"
BACKLOG = "docs/FC_RESEARCH_BACKLOG.json"
PROFILE = "data/account-research.json"
FIELDS = {"overview","ownership","headcount","financial","locations","business","products","growth","group","competitors","technology","vendors","process","contracting"}
INDUSTRIES = {"bfsi","fintech","energy","health","retail","realestate","logistics","aviation","telecom","it","gov","edu","hospitality","industrial"}
SIZES = {"5000+","1000-5000","500-1000","100-500","<100","unk"}
EMIRATES = {"Abu Dhabi","Dubai","Sharjah","Ajman","Umm Al Quwain","Ras Al Khaimah","Fujairah"}
ID_RE = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*\Z")

def require(condition, message):
    if not condition:
        raise ValueError(message)

def load(root, path):
    return json.loads((root / path).read_text(encoding="utf-8"))

def dump(obj, indent=2):
    return json.dumps(obj, ensure_ascii=False, indent=indent)+"\n"

def asset(name, obj, indent=2):
    return "window."+name+" = "+json.dumps(obj, ensure_ascii=False, indent=indent)+";\n"

def parse_asset(root, path, name):
    raw=(root/path).read_text(encoding="utf-8")
    m=re.search(r"(?m)^window\."+re.escape(name)+r" = ",raw)
    require(m is not None, "Missing generated asset: "+name)
    value,end=json.JSONDecoder().raw_decode(raw[m.end():])
    require(raw[m.end()+end:].startswith(";"), "Invalid generated asset: "+name)
    return value

def nonempty(x):
    return isinstance(x,str) and bool(x.strip())

def https(x):
    try:
        u=urlsplit(x)
        return u.scheme=="https" and bool(u.hostname) and not u.username and not u.password and "." in u.hostname and u.hostname not in {"localhost"}
    except (TypeError,ValueError):
        return False

def date(x):
    try:
        return isinstance(x,str) and dt.date.fromisoformat(x).isoformat()==x and x<=dt.datetime.now(dt.timezone(dt.timedelta(hours=4))).date().isoformat()
    except (TypeError,ValueError):
        return False

def domain(x):
    if not nonempty(x):return ""
    try:
        host=urlsplit(x if "://" in x else "https://"+x).hostname or ""
        return host.lower().removeprefix("www.").rstrip(".")
    except ValueError:return ""

def namekey(x):
    x=unicodedata.normalize("NFKC",x).casefold()
    x=re.sub(r"[^\w]+"," ",x).strip()
    # common legal suffixes, only when terminal
    x=re.sub(r"(?:\s+(?:l\s*l\s*c|llc|fze|fzco|fzc|limited|ltd|pjsc|psc|inc|dmcc|llp))+$","",x)
    return "".join(x.split())

def source_field(f):
    return isinstance(f,dict) and nonempty(f.get("value")) and https(f.get("source")) and date(f.get("date")) and nonempty(f.get("kind")) and f.get("dateType") in {"accessed","published","event"}


def check_oracle(company):
    policy=json.loads((ROOT/"data/oracle-policy.json").read_text())
    o=company.get("oracle")
    require(isinstance(o,dict),"Oracle ICP record required")
    segment=o.get("segment"); limits=policy["size"].get(segment)
    require(limits is not None,"Invalid Oracle ICP segment")
    require((segment=="oracleIT" and company["ind"]=="it" and company["seg"]=="STAFFING") or (segment=="nonIT" and company["ind"] not in {"it","gov"} and company["seg"]=="ICP"),"Segment and industry mismatch")
    require(o.get("market") in policy["markets"],"Outside Mission 550 geography")
    require(nonempty(company.get("city")) and nonempty(company.get("hq")),"Operating city and HQ required")
    lo,hi=o.get("headcountMin"),o.get("headcountMax")
    require(type(lo) is int and type(hi) is int and limits["min"]<=lo<=hi<=limits["max"],"Evidence-backed headcount range outside ICP")
    require(o.get("relevance") in policy["relevance"][segment],"Invalid Oracle relevance route")
    e=o.get("evidence")
    require(isinstance(e,dict) and {"market","core","headcount","technology"}<=set(e),"Market, core, workforce and Oracle relevance evidence required")
    require(all(source_field(v) for v in e.values()),"Every Oracle evidence claim needs source, date, type and value")
    if segment=="nonIT":
        rev=policy["revenueUSD"]["nonIT"]; rlo,rhi=o.get("revenueMinUSD"),o.get("revenueMaxUSD")
        if rlo is not None or rhi is not None:
            require(type(rlo) is int and type(rhi) is int and 0<rlo<=rhi and "revenue" in e,"Reported revenue requires a valid sourced range; unknown revenue may be omitted")
    if "trigger" in e:
        require(e["trigger"].get("triggerType") in policy["triggerTypes"] and date(e["trigger"].get("eventDate")),"Dated relevant buying signal required")
    ids=o.get("services")
    allowed=set(policy["partnerServiceIds"] if segment=="oracleIT" else policy["directServiceIds"])
    require(isinstance(ids,list) and bool(ids) and all(i in allowed for i in ids) and len(ids)==len(set(ids)),"Relevant unique service IDs required")
    require(o.get("offshore","unknown") in {"unknown","yes"},"Offshore prohibition blocks admission")
    require(o.get("offshore")!="yes" or "offshore" in e,"Offshore suitability requires evidence")
    require(o.get("deliveryConfirmed") in {None,False} or (o.get("deliveryConfirmed") is True and "delivery" in e),"Delivery confirmation needs evidence")
    research=o.get("research",{})
    keys={k for group in policy["groups"].values() for k in group}
    require(isinstance(research,dict) and set(research)<=keys and all(source_field(v) for v in research.values()),"Invalid 60-attribute Oracle research record")

def check_candidate(company, evidence, fields, existing):
    require(isinstance(company,dict) and isinstance(evidence,dict) and isinstance(fields,dict),"Candidate must contain company, evidence and fields objects")
    cid=company.get("id")
    require(isinstance(cid,str) and ID_RE.fullmatch(cid),"Invalid stable ID")
    require(nonempty(company.get("n")) and nonempty(company.get("sub")),"Name and business description required")
    require(company.get("ind") in INDUSTRIES-{"gov"},"Government or unsupported industry: research-only, not admission")
    require(company.get("seg") in {"ICP","STAFFING"} and (company["ind"]!="it" or company["seg"]=="STAFFING"),"Invalid customer/partner segment")
    check_oracle(company)
    require(company.get("size") in SIZES and company.get("conf") in {"low","med","high"} and type(company.get("tech")) is int and 1<=company["tech"]<=3,"Invalid existing schema classification")
    require(nonempty(company.get("web")) and https("https://"+domain(company["web"])) and domain(company["web"])==company["web"].lower().removeprefix("www."),"Use canonical corporate hostname, no path")
    require(evidence.get("route") in {"direct-discovery","partner-discovery","research-only"},"Admission route must be an unqualified discovery route")
    require(company["ind"]!="it" or evidence["route"]!="direct-discovery","IT service providers must be partner/research only")
    require(company["ind"]=="it" or evidence["route"]!="partner-discovery","Direct customer cannot enter partner worklist")
    require(evidence.get("ownership") in {"private","unknown"},"Public/government or invalid ownership classification")
    require(evidence.get("offshore") in {"unknown","yes"},"Explicit offshore prohibition blocks admission")
    n=evidence.get("headcount")
    require(n is None or type(n) is int and 0<n<10000,"Invalid headcount or excluded 10,000+ organization")
    require(evidence.get("eligibility")=="unconfirmed","Desk research cannot certify customer eligibility")
    for k in ("identitySource","marketSource","relevanceSource"):
        require(https(evidence.get(k)),k+" must be an HTTPS source")
    for k in ("identity","marketPresence","commercialRationale","limitations"):
        require(nonempty(evidence.get(k)),k+" is required")
    require(date(evidence.get("observed")),"Valid observation date required")
    require({"overview","business","locations"}<=set(fields) and set(fields)<=FIELDS,"Source-backed identity, business and operating location fields required")
    require(all(source_field(f) for f in fields.values()),"Every new profile field requires value, HTTPS source, date, kind and dateType")
    require(evidence["ownership"]!="private" or "ownership" in fields,"Private ownership classification requires evidence field")
    require(n is None or "headcount" in fields,"Exact headcount requires evidence field")
    require(evidence["offshore"]!="yes" or "contracting" in fields,"Offshore permission requires evidence field")
    key=namekey(company["n"]);host=domain(company["web"])
    require(bool(key),"Empty normalized name")
    for old in existing:
        require(old["id"]!=cid,"Duplicate ID: "+cid)
        require(namekey(old["n"])!=key,"Potential duplicate legal/trading name: "+old["id"])
        if domain(old.get("web"))==host:
            review=evidence.get("sharedDomainReview",{})
            require(isinstance(review,dict) and old["id"] in review.get("relatedIds",[]) and https(review.get("source")) and nonempty(review.get("distinctEntityReason")),"Shared corporate domain requires documented distinct-entity review: "+old["id"])

def validate(root):
    companies=load(root,COMP);ids=[c["id"] for c in companies];byid={c["id"]:c for c in companies}
    require(len(ids)==len(set(ids)),"Duplicate canonical IDs")
    baseline=load(root,BASE)["ids"]
    require(len(baseline)==len(set(baseline)),"Initial account baseline manifest invalid")
    require(set(baseline)<=set(ids),"Initial account baseline ID removed")
    ledger=load(root,LEDGER)["accounts"]
    require(set(ledger)==set(ids)-set(baseline),"Every new ID must have exactly one admission audit; no orphan audit")
    profiles=load(root,PROFILE)["accounts"]
    for cid,record in ledger.items():
        require(isinstance(record,dict) and record.get("admittedId")==cid,"Admission ID mismatch")
        check_candidate(byid[cid],record,profiles.get(cid,{}).get("fields",{}),[c for c in companies if c["id"]!=cid])
    reg=load(root,REG)
    require(reg.get("scope")==len(ids),"Enrichment scope does not match current universe")
    require(len(reg["accounts"])==len(ids) and {r["id"] for r in reg["accounts"]}==set(ids),"Register membership or duplicate mismatch")
    backlog=load(root,BACKLOG)
    require(backlog["stats"].get("scope")==len(ids),"Backlog scope does not match current universe")
    require(backlog["stats"].get("remaining")==len(backlog["unresearched"]),"Backlog remaining count mismatch")
    require(set(backlog["priority500"])<=set(baseline),"Historical priority 500 must remain within baseline")
    require(parse_asset(root,"data/companies.js","SEED_COMPANIES")==sorted(companies,key=lambda c:c["id"]),"Canonical companies JSON/JS mismatch")
    meta=parse_asset(root,"data/signals.js","SEED_META")
    require(meta.get("total")==len(ids),"Generated universe count is stale")
    require(meta.get("industries")==dict(Counter(c["ind"] for c in companies)) and meta.get("segments")==dict(Counter(c["seg"] for c in companies)),"Generated industry/segment counts stale")
    return {"original":len(baseline),"current":len(ids),"admitted":len(ledger)}

def prepare(root,candidate):
    companies=load(root,COMP);company=copy.deepcopy(candidate["company"]);evidence=copy.deepcopy(candidate["evidence"]);fields=copy.deepcopy(candidate["fields"])
    check_candidate(company,evidence,fields,companies)
    company["src"]="ae07-admission"
    cid=company["id"];observed=evidence["observed"]
    evidence["admittedId"]=cid
    ledger=load(root,LEDGER);ledger["accounts"][cid]=evidence
    companies.append(company);companies.sort(key=lambda c:c["id"])
    profiles=load(root,PROFILE);profiles["accounts"][cid]={"fields":fields}
    reg=load(root,REG)
    reg["accounts"].append({"id":cid,"name":company["n"],"industry":company["ind"],"seedSize":company["size"],"companyResearchFields":len(fields),"legacyContacts":0,"reviewedContacts":0,"status":"partial-evidence"})
    reg["accounts"].sort(key=lambda r:r["id"]);reg["scope"]=len(companies);reg["asOf"]=max(reg["asOf"],observed)
    backlog=load(root,BACKLOG)
    backlog["asOf"]=max(backlog["asOf"],observed)
    backlog["stats"].update(scope=len(companies),partial=sum(r["status"]=="partial-evidence" for r in reg["accounts"]),remaining=len(backlog["unresearched"]),withCompanyEvidence=sum(bool(a.get("fields")) for a in profiles["accounts"].values()))
    # Preserve previous signal history exactly; only update derived metadata.
    raw=(root/"data/signals.js").read_text(encoding="utf-8")
    marker="window.SEED_META = "
    require(raw.count(marker)==1,"Cannot safely locate signal metadata")
    prefix,_=raw.split(marker,1)
    meta=parse_asset(root,"data/signals.js","SEED_META")
    meta.update(total=len(companies),industries=dict(sorted(Counter(c["ind"] for c in companies).items())),segments=dict(Counter(c["seg"] for c in companies)))
    return {COMP:dump(companies,1),LEDGER:dump(ledger),PROFILE:dump(profiles),"data/account-research.js":asset("ORACLE_INTEL_RESEARCH",profiles),REG:dump(reg),BACKLOG:dump(backlog),"data/companies.js":"// Generated by tools/build_data.py — edit data/*.json and rebuild\n"+asset("SEED_COMPANIES",companies,1),"data/signals.js":prefix+asset("SEED_META",meta,1)}

def copy_research_inputs(root,stage):
    """Copy only required public research datasets, never private vault files."""
    paths=(BASE,LEDGER,COMP,REG,BACKLOG,PROFILE,"data/account-research.js","data/companies.js","data/signals.js")
    for path in paths:
        target=stage/path
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copy2(root/path,target)

def checked_changes(root,candidate):
    validate(root)
    changes=prepare(root,candidate)
    # Validate on a temporary copy; never publish a fixture or partly checked data.
    with tempfile.TemporaryDirectory() as tmp:
        stage=pathlib.Path(tmp)
        copy_research_inputs(root,stage)
        for path,content in changes.items():(stage/path).write_text(content,encoding="utf-8")
        validate(stage)
    return changes

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--root",type=pathlib.Path,default=ROOT)
    ap.add_argument("candidate",type=pathlib.Path,nargs="?")
    ap.add_argument("--apply",action="store_true",help="Write prevalidated changes to the working tree; commit atomically after existing tests")
    args=ap.parse_args()
    if args.candidate is None:
        require(not args.apply,"--apply requires a candidate")
        print(json.dumps(validate(args.root)));return
    changes=checked_changes(args.root,json.loads(args.candidate.read_text(encoding="utf-8")))
    if args.apply:
        original={p:(args.root/p).read_bytes() for p in changes}
        try:
            for path,content in changes.items():(args.root/path).write_text(content,encoding="utf-8")
            validate(args.root)
        except BaseException:
            for path,content in original.items():(args.root/path).write_bytes(content)
            raise
    print(json.dumps({"applied":args.apply,"files":sorted(changes),"note":"Validate full regression, then use a single non-force commit. No automatic CRM qualification."}))

if __name__=="__main__":
    try:main()
    except (ValueError,KeyError,TypeError,OSError) as exc:
        print("AE07 validation failed: "+str(exc),file=sys.stderr);sys.exit(1)

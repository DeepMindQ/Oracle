"""Read-only live RSS smoke: no canonical writes, no claim of scheduled run."""
import json, sys
from fetch_signals import load_companies, fetch_rss, parse_items
ids={"synthetic-account-16","synthetic-account-22","synthetic-account-04"}
rows=[]
for c in load_companies():
    if c["id"] not in ids: continue
    for provider in ("google","bing"):
        try:
            items=parse_items(fetch_rss(c["n"],provider),c)
            rows.append({"account":c["id"],"provider":provider,"status":"rss_parsed","matched":len(items)})
        except Exception as e:
            rows.append({"account":c["id"],"provider":provider,"status":"failed","error":str(e)[:200]})
for row in rows: print(json.dumps(row))
ok={r["provider"] for r in rows if r["status"]=="rss_parsed"}
print("LIVE PROBE",json.dumps({"attempts":len(rows),"providers_with_parsed_rss":sorted(ok),"matched":sum(r.get("matched",0) for r in rows)}))
sys.exit(0 if ok=={"google","bing"} else 1)

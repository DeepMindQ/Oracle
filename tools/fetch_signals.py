#!/usr/bin/env python3
"""Nightly signal sweep: pull Google News RSS per company, classify, write data/signals.auto.json.

Designed to run inside GitHub Actions (stdlib only). Preserves auto evidence each run;
curated signals live in signals.curated.json and always take precedence.
"""
import json, re, os, time, html, datetime, urllib.request, urllib.parse, xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "data")
TIME_BUDGET_SEC = float(os.environ.get("SWEEP_BUDGET", "1500"))   # 25 min default
MAX_PER_COMPANY = int(os.environ.get("SWEEP_MAX_PER_COMPANY", "3"))
GLOBAL_CAP      = int(os.environ.get("SWEEP_GLOBAL_CAP", "350"))
START = time.time()

def load_companies():
    with open(os.path.join(DATA, "companies.json")) as f:
        return json.load(f)

def query_name(n):
    n = re.sub(r"\(.*?\)", "", n).strip()
    return n

LEX = [
    ("cost",        r"layoffs|job cuts|restructur\w+|cost-?cut|downsiz|shut(s|ter|ting)? (plant|office|store)s?"),
    ("cyber",       r"cyberattack|data breach|ransomware|hacked|phishing|cyber ?attack|data leak|information leak"),
    ("m&a",         r"acquir\w+|merger|takeover|buyout|stake (in|sale|purchase)|ipo|listing on"),
    ("funding",     r"rais\w+ (us)?\$|\$?\d[\d.,]*\s*(m|bn|million|billion).{0,30}(round|funding|invest)|series [abc]\+?|seed round|valuation"),
    ("contract",    r"wins? (a )?contract|award\w* contract|selected as|preferred bidder|secures? (a )?(deal|contract)|awarded"),
    ("leadership",  r"appoints?|appointed|named (ceo|cto|cio|cfo|chairman|md|managing director)|steps down|resign|joins as (ceo|cto|cio|cfo)|new (ceo|cto|cio|cfo)"),
    ("jobposting",  r"system analyst|erp specialist|job vacancy|hiring|job (openings|vacancies|fair)|careers (day|week|drive)|walk-?in (interview|day)|100\+ (jobs|roles)|openings"),
    ("dt",          r"erp|warehouse management|e-invoicing|system integration|digital transformation|ai-?powered|artificial intelligence|machine learning|cloud (migration|platform|computing)|data cent\w+|smart (city|platform|services)|automation|digitis|digitiz|robotics|blockchain"),
    ("regulatory",  r"licen[cs]e|regulator\w*|approval|compliance|penalty|fined|regulation|framework|directive"),
    ("expansion",   r"logistics hub|inaugurat\w+|new warehouse|expansion|expands?|opens? (its |a |new )?(office|branch|facility|store|centre|center|hub)|enters? (the )?(market|region)|new (market|branch|facility|campus)"),
    ("partnership", r"partners? (with|up)|partnership|signs? (an? )?(mou|agreement|deal)|joint venture|\bjv\b|collaborat\w+|tie-?up"),
    ("product",     r"launch(es|ed|ing)?|unveils?|debuts?|introduces?|rolls? out|new (app|platform|service|product|solution|feature)"),
    ("award",       r"wins? (award|title|prize|honou?r)|recogni\w+|ranked|named among|top \d+"),
    ("rebrand",     r"rebrand\w*|renamed|new (brand )?identity"),
]
NOISE = r"cricket|\bipl\b|t20|football (match|cup|league)|horse ?rac|lottery|weather forecast|box office|bollywood"
COMMON = {"enhance","impact","vision","focus","create","save","sav","stake","now","one","noon","mal","first","prime","palm","core","care","life","one","rise","peak","link","fuse","next","open"}

def name_tokens(n):
    q = re.sub(r"\(.*?\)", "", n).lower()
    return [t for t in re.split(r"[^a-z0-9]+", q) if len(t) >= 3]

def distinctive_tokens(company):
    toks = name_tokens(company["n"])
    good = [t for t in toks if len(t) >= 4 and t not in COMMON and not t.isdigit()]
    return toks, good

def title_matches(company, title):
    """Title must contain the company's name tokens. Generic single-word names
    (Enhance, NOW, Noon...) are skipped to avoid attributing random headlines."""
    toks, good = distinctive_tokens(company)
    if not good:
        return False
    t = title.lower()
    if toks[0] in COMMON or len(good) > 1:
        return all(g in t for g in good)   # require every distinctive token
    return good[0] in t

def classify(title):
    t = title.lower()
    if re.search(NOISE, t): return None
    for typ, pat in LEX:
        if re.search(pat, t): return typ
    return None

def fetch_rss(name, provider="google"):
    q = f'"{query_name(name)}" UAE when:40d'
    url = "https://news.google.com/rss/search?q=" + urllib.parse.quote(q) + "&hl=en&gl=AE&ceid=AE:en"
    if provider == "bing":
        url = "https://www.bing.com/news/search?q=" + urllib.parse.quote(f'"{query_name(name)}" UAE') + "&format=rss&setlang=en-AE"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (compatible; SignalDeskSweep/2.0)"})
    with urllib.request.urlopen(req, timeout=15) as r:
        return r.read().decode("utf-8", "ignore")

def parse_items(xml_text, company):
    out = []
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        raise ValueError("Invalid RSS response")
    if root.tag.lower() != "rss" or root.find("channel") is None:
        raise ValueError("Not an RSS channel")
    for item in root.iter("item"):
        title = html.unescape(item.findtext("title") or "")
        link  = (item.findtext("link") or "").strip()
        pub   = item.findtext("pubDate") or ""
        srcel = item.find("source")
        src   = srcel.text.strip() if (srcel is not None and srcel.text) else "Google News"
        # strip " - Publisher" suffix Google adds
        title = re.sub(r"\s+-\s+[^-]{3,40}$", "", title).strip()
        m = re.match(r"([A-Z][a-z]{2}),\s+(\d{1,2})\s+([A-Z][a-z]{2})\s+(\d{4})", pub)
        if not m: continue
        months = {mn: i+1 for i, mn in enumerate(["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"])}
        try:
            d = datetime.date(int(m.group(4)), months[m.group(3)], int(m.group(2))).isoformat()
        except Exception:
            continue
        if d > datetime.date.today().isoformat() or not link.startswith(("https://", "http://")): continue
        typ = classify(title)
        if not typ: continue
        if not title_matches(company, title): continue
        out.append({"cid": company["id"], "d": d, "type": typ, "h": title[:140], "s": src[:40], "u": link, "src": "auto"})
    return out

def main():
    companies = load_companies()
    # skip generic-named companies (no distinctive token) for auto-sweep; they rely on curated drops
    sweepable = []
    for c in companies:
        toks, good = distinctive_tokens(c)
        if good:
            sweepable.append(c)
    print(f"sweepable: {len(sweepable)}/{len(companies)} (generic names skipped)")
    ap = os.path.join(DATA, "signals.auto.json")
    hp = os.path.join(DATA, "sweep-health.json")
    old = json.load(open(ap)) if os.path.exists(ap) else {"signals": []}
    previous = json.load(open(hp)) if os.path.exists(hp) else {}
    visited = previous.get("visited", {})
    # SME non-IT first, rotate by least recently attempted within each priority.
    eligible = [c for c in sweepable if c.get("ind") != "gov" and not re.search(r"state[- ]owned|government[- ]owned", (c.get("sub") or "")+" "+(c.get("note") or ""), re.I)]
    order = sorted(eligible, key=lambda c: (c.get("ind") == "it", c.get("size") not in ("<100","100-500","500-1000"), visited.get(c["id"], ""), c["id"]))
    collected, errors, attempted, successful = [], 0, 0, 0
    providers = {p: {"attempted":0,"successful":0,"errors":0} for p in ("google","bing")}
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    for c in order:
        if time.time() - START > TIME_BUDGET_SEC: break
        if len(collected) >= GLOBAL_CAP: break
        items = []
        for provider in ("google","bing"):
            if time.time() - START > TIME_BUDGET_SEC: break
            attempted += 1
            providers[provider]["attempted"] += 1
            try:
                items.extend(parse_items(fetch_rss(c["n"], provider), c))
                successful += 1
                providers[provider]["successful"] += 1
            except Exception as e:
                errors += 1
                providers[provider]["errors"] += 1
                print(c["id"], provider, type(e).__name__)
        visited[c["id"]] = now
        collected.extend(sorted(items, key=lambda x:x["d"], reverse=True)[:MAX_PER_COMPANY])
        time.sleep(1)
    merged = list(old.get("signals", []))
    seen = {(s["cid"],s["u"]) for s in merged}
    names = {(s["cid"],re.sub(r"\W+","",s["h"].lower())) for s in merged}
    for s in collected:
        key=(s["cid"],s["u"]); title=(s["cid"],re.sub(r"\W+","",s["h"].lower()))
        if key in seen or title in names: continue
        seen.add(key);names.add(title);merged.append(s)
    def atomic(path,obj):
        with open(path+".tmp","w") as f: json.dump(obj,f,ensure_ascii=False,indent=1)
        os.replace(path+".tmp",path)
    if successful:
        atomic(ap, {"generated":now,"signals":merged})
    status = "failed" if not successful else "partial" if errors or len([v for v in visited.values() if v==now])<len(order) else "success"
    health = {"at":now,"status":status,"attempted":attempted,"successful":successful,"errors":errors,"new":len(merged)-len(old.get("signals",[])),"visited":visited,"providers":providers,"lastSuccessful":now if status=="success" else previous.get("lastSuccessful"),"lastAnySuccessful":now if successful else previous.get("lastAnySuccessful",previous.get("lastSuccessful"))}
    atomic(hp,health)
    with open(os.path.join(DATA,"sweep-health.js")+".tmp","w") as f: f.write("window.ORACLE_INTEL_SWEEP_HEALTH = "+json.dumps(health)+";\n")
    os.replace(os.path.join(DATA,"sweep-health.js")+".tmp",os.path.join(DATA,"sweep-health.js"))
    print(json.dumps({k:v for k,v in health.items() if k!="visited"}))

if __name__ == "__main__":
    main()

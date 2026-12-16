"""P2.03–P2.05: conservative, read-only business intelligence from stored evidence."""
import datetime as dt
import re

GROUPS = {
    "business": ("overview", "business", "products", "ownership", "group", "competitors"),
    "financial": ("financial", "growth"),
    "operations": ("locations", "headcount", "process", "technology", "growth"),
}
QUESTIONS = {
    "overview": "What are the principal business units and markets?",
    "business": "How does the company generate revenue?",
    "products": "Which offerings and customer segments drive demand?",
    "ownership": "What is the current ownership structure?",
    "group": "Which legal entities and subsidiaries operate independently?",
    "competitors": "Which competitors influence operating priorities?",
    "financial": "What financial performance and approved investment are disclosed?",
    "growth": "Which initiatives are funded, scheduled and still active?",
    "locations": "Which operating sites are in scope?",
    "headcount": "What is the current verified workforce and operating scale?",
    "process": "Which processes create measurable delays, errors or manual effort?",
    "technology": "Which systems support the process and where are the integration gaps?",
}
UNKNOWN = re.compile(r"\b(?:not (?:publicly )?(?:disclosed|confirmed|established|stated|available|verified)|unknown|unverified|no (?:public|dated|specific|incumbent)|unavailable|could not be|not named|not found|not evidenced)\b", re.I)
AMOUNT = re.compile(r"(?<!\w)(AED|USD|EUR|GBP|SAR|INR|US\$|\$|€|£)\s*(\d[\d,]*(?:\.\d+)?)\s*(billion|million|thousand|bn|mn|m|k)?\b", re.I)
PROCESS = {
    "finance and reconciliation": r"\b(invoice|invoicing|reconciliation|accounting|finance|billing|payment)\w*\b",
    "supply chain and inventory": r"\b(warehouse|warehousing|inventory|logistics|procurement|fulfilment|fulfillment|shipment)\w*\b",
    "customer operations": r"\b(customer service|contact cent(?:er|re)|customer support|crm|sales order)\b",
    "integration and data": r"\b(integration|data migration|data quality|reporting|analytics|erp|api)\b",
    "production and quality": r"\b(manufacturing|production|quality control|maintenance|inspection)\b",
}
def evidence(field, record, today):
    age = (today - dt.date.fromisoformat(record["date"])).days
    return {"field": field, "value": record["value"], "source": record["source"],
            "date": record["date"], "dateType": record.get("dateType", "unspecified"),
            "kind": record.get("kind", "unspecified"), "daysSinceRecordedDate": age,
            "freshness": "review due" if age > 180 else "recent recorded date",
            "status": "limited or mixed disclosure" if UNKNOWN.search(record["value"]) else "recorded statement",
            "verification": "stored evidence; not independently verified"}
def monetary_context(value):
    categories = []
    for label, pattern in (
        ("reported revenue", r"\b(revenue|turnover|sales revenue)\b"),
        ("profit or earnings", r"\b(profit|earnings|ebitda)\b"),
        ("contract or project value", r"\b(contract|award|project)\b"),
        ("investment or funding", r"\b(investment|funding|capital expenditure)\b"),
    ):
        if re.search(pattern,value,re.I): categories.append(label)
    return categories[0] if len(categories)==1 and not UNKNOWN.search(value) else "ambiguous or undisclosed"
def analyse(fields, today):
    sections = {}
    for name, keys in GROUPS.items():
        items = [evidence(k, fields[k], today) for k in keys if k in fields]
        gaps = [{"field": k, "question": QUESTIONS[k], "reason": "missing evidence" if k not in fields else "limited disclosure or stale evidence"}
                for k in keys if k not in fields or UNKNOWN.search(fields[k]["value"]) or (today-dt.date.fromisoformat(fields[k]["date"])).days > 180]
        sections[name] = {"evidence": items, "gaps": gaps, "recordedFields": len(items), "expectedFields": len(keys)}
    mentions = []
    for k in ("financial", "growth"):
        if k not in fields:
            continue
        rec = fields[k]
        for match in AMOUNT.finditer(rec["value"]):
            mentions.append({"text": match.group(0).strip(), "field": k, "context": rec["value"],
                             "source": rec["source"], "date": rec["date"], "classification": monetary_context(rec["value"]), "qualification": "context cue only; amount-to-metric relationship and reporting period require verification"})
    sections["financial"].update(monetaryMentions=mentions, revenue="unknown", profitability="unknown", availableBudget="unknown", investmentCapacity="unknown")
    leads = []
    for key in ("process", "technology"):
        if key not in fields:
            continue
        rec = fields[key]
        for label, pattern in PROCESS.items():
            if re.search(pattern, rec["value"], re.I):
                leads.append({"process": label, "field": key, "evidence": rec["value"], "source": rec["source"], "date": rec["date"],
                              "status": "discovery hypothesis; bottleneck and demand unconfirmed",
                              "question": "How is "+label+" measured today, and is there an approved improvement initiative?"})
    sections["operations"].update(discoveryHypotheses=leads, confirmedBottlenecks=[], confirmedDemand=False)
    return sections

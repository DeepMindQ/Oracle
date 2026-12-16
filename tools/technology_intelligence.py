"""P2.06–P2.08: evidence-led discovery, not confirmed buying intent."""
import re
PATTERNS = {
    "ERP": r"\b(?:ERP|SAP|Oracle|Dynamics|NetSuite)\b",
    "CRM": r"\b(?:CRM|Salesforce)\b",
    "cloud": r"\b(?:cloud|Azure|AWS|OCI)\b",
    "AI": r"\b(?:AI|machine learning|artificial intelligence)\b",
    "integration": r"\b(?:API|integration|middleware)\b",
    "legacy": r"\b(?:legacy|modernisation|modernization|migration)\b",
}
def lifecycle_context(value):
    cues=[]
    for label, pattern in (
        ("historical announcement",r"\b(announced|historical|formerly|previously)\b"),
        ("planned or proposed",r"\b(planned|proposed|roadmap|intend|will implement)\b"),
        ("deployment claim",r"\b(deployed|implemented|live|in use|operational)\b"),
        ("uncertain",r"\b(unknown|unconfirmed|not confirmed|not established|no evidence)\b"),
    ):
        if re.search(pattern,value,re.I): cues.append(label)
    return cues or ["unspecified"]
def analyse(fields, access):
    mentions = []
    for field in ("technology", "vendors", "process"):
        rec = fields.get(field)
        if not rec:
            continue
        for category, pattern in PATTERNS.items():
            if re.search(pattern, rec["value"], re.I):
                mentions.append(dict(category=category, field=field, evidence=rec,
                                     lifecycleContext=lifecycle_context(rec["value"]), status="text mention only; deployment and demand unconfirmed"))
    procurement = fields.get("contracting")
    return dict(technologyMentions=mentions, vendorEvidence=fields.get("vendors"),
                procurementEvidence=procurement, procurementStatus="unconfirmed",
                supplierRegistration="unknown", tenderStatus="unknown",
                buyingAuthority="unknown", stakeholderFunctions=access,
                discoveryQuestions=[
                    "Which systems and vendors are currently deployed and under contract?",
                    "What is the approved supplier onboarding and procurement route?",
                    "Who owns the business outcome, technical decision and budget?"
                ])

#!/usr/bin/env python3
"""Publish a derived read-only browser projection; never modify source records."""
import json
from deep_intelligence import build, ROOT
def projection(rows):
    keys=("cid","oracleResearch","route","discoveryLeads","discoveryScore","commercialReadiness","researchPriority","businessIntelligence","technologyIntelligence","access","gaps","nextAction")
    return {r["cid"]:{k:r[k] for k in keys} for r in rows}
def main():
    data=projection(build())
    path=ROOT/"data"/"p2-model.js"
    path.write_text("window.ORACLE_INTEL_P2_MODEL = "+json.dumps(data,ensure_ascii=True,separators=(",",":"))+";\n")
if __name__=="__main__": main()

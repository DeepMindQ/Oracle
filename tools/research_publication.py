#!/usr/bin/env python3
"""Strict, resumable publication gates for the scheduled research operator.
Network observations must be obtained independently by the operator. No automatic writes.
"""
import re
from research_transaction import advance
SHA=re.compile(r"^[0-9a-f]{40}$")
MANDATORY={"Mission 90 regression","Authentication stability","Dynamic market universe"}
def sha(v):
    if not isinstance(v,str) or not SHA.fullmatch(v): raise ValueError("exact SHA required")
    return v
def require(ok,message):
    if not ok: raise ValueError(message)
def certify(db,ident,target,observation):
    row=db.execute("SELECT stage,evidence,base,cid FROM tx WHERE id=?",(ident,)).fetchone()
    require(row is not None,"unknown transaction")
    import json
    stage,raw,base,cid=row
    prior=json.loads(raw)
    if target=="validated":
        require(observation.get("cid")==cid and observation.get("packetDigest")==prior.get("researched",{}).get("reference"),"packet binding required")
        require(observation.get("preservationPassed") is True and observation.get("integrityPassed") is True,"validation gates failed")
        expected="researched"
    elif target=="committed":
        require(sha(observation.get("base"))==base,"base changed; reconcile before publication")
        sha(observation.get("head"))
        require(isinstance(observation.get("pr"),int) and observation["pr"]>0,"PR required")
        require(observation.get("force") is False,"force push forbidden")
        expected="validated"
    elif target=="ci-passed":
        commit=prior.get("committed",{})
        require(sha(observation.get("head"))==commit.get("head") and observation.get("pr")==commit.get("pr"),"CI must match committed PR head")
        runs=observation.get("runs",[])
        require(isinstance(runs,list),"workflow list required")
        require(all(r.get("head")==commit["head"] and r.get("status")=="completed" and r.get("conclusion")=="success" and isinstance(r.get("id"),int) for r in runs),"failed or stale CI")
        require(MANDATORY <= {r.get("name") for r in runs},"missing mandatory workflows")
        expected="committed"
    elif target=="merged":
        commit=prior.get("committed",{})
        require(observation.get("pr")==commit.get("pr") and sha(observation.get("head"))==commit.get("head") and observation.get("merged") is True,"merge not verified")
        sha(observation.get("mergeSha"))
        expected="ci-passed"
    elif target=="live-verified":
        merged=prior.get("merged",{})
        require(sha(observation.get("deployedSha"))==merged.get("mergeSha"),"deployment SHA mismatch")
        require(observation.get("cid")==cid and observation.get("accountVisible") is True and observation.get("evidenceMatches") is True,"live account verification failed")
        require(observation.get("httpStatus")==200 and observation.get("url","").startswith("https://"),"production response missing")
        expected="merged"
    else: raise ValueError("unsupported certification stage")
    advance(db,ident,expected,target,observation)

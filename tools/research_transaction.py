#!/usr/bin/env python3
"""Local durable, single-account research checkpoint. No network or production writes.
An external researcher supplies evidence; publication requires independently checked CI.
"""
import argparse, hashlib, json, os, pathlib, sqlite3, subprocess
from deep_intelligence import build, ROOT
STAGES=("selected","researched","validated","committed","ci-passed","merged","live-verified")
def connect(path):
    db=sqlite3.connect(path,timeout=10,isolation_level=None)
    db.execute("CREATE TABLE IF NOT EXISTS tx (id TEXT PRIMARY KEY, cid TEXT NOT NULL, base TEXT NOT NULL, stage INTEGER NOT NULL, evidence TEXT NOT NULL)")
    return db
def select(db, rows, base):
    if not isinstance(base,str) or len(base)!=40 or any(c not in "0123456789abcdef" for c in base): raise ValueError("exact base SHA required")
    db.execute("BEGIN IMMEDIATE")
    try:
        active=db.execute("SELECT id,cid,stage FROM tx WHERE stage<6").fetchone()
        if active: db.commit();return active
        completed={r[0] for r in db.execute("SELECT cid FROM tx WHERE stage=6")}
        row=next((r for r in sorted(rows,key=lambda r:(-r["researchPriority"],r["cid"])) if r["route"]!="research-only" and r["cid"] not in completed),None)
        if not row: db.commit();return None
        cid=row["cid"]; ident=hashlib.sha256((base+":"+cid).encode()).hexdigest()
        db.execute("INSERT INTO tx VALUES (?,?,?,?,?)",(ident,cid,base,0,"{}"))
        db.commit();return (ident,cid,0)
    except BaseException: db.rollback();raise
def advance(db,ident,expected,target,evidence):
    if expected not in STAGES or target not in STAGES or STAGES.index(target)!=STAGES.index(expected)+1: raise ValueError("stage skip forbidden")
    if not isinstance(evidence,dict) or not isinstance(evidence.get("reference"),str) or not evidence["reference"].strip(): raise ValueError("evidence reference required")
    # Evidence is recorded, not independently certified by this state machine.
    db.execute("BEGIN IMMEDIATE")
    try:
        row=db.execute("SELECT stage,evidence FROM tx WHERE id=?",(ident,)).fetchone()
        if not row: raise ValueError("unknown transaction")
        prior=json.loads(row[1])
        if row[0]==STAGES.index(target) and prior.get(target)==evidence: db.commit();return
        if row[0]!=STAGES.index(expected): raise ValueError("stale checkpoint")
        prior[target]=evidence
        db.execute("UPDATE tx SET stage=?,evidence=? WHERE id=?",(STAGES.index(target),json.dumps(prior,sort_keys=True),ident))
        db.commit()
    except BaseException: db.rollback();raise
def record_packet(db,ident,packet):
    from deep_intelligence import valid_url, valid_date
    import datetime as dt
    row=db.execute("SELECT cid FROM tx WHERE id=?",(ident,)).fetchone()
    if not row or packet.get("cid")!=row[0]: raise ValueError("packet account mismatch")
    facts=packet.get("facts")
    if packet.get("qualification")!="unconfirmed" or not isinstance(facts,list) or not facts or not valid_date(packet.get("observed"),dt.date.today()): raise ValueError("invalid research packet")
    if any(not isinstance(f,dict) or not valid_url(f.get("source")) or not isinstance(f.get("claim"),str) or not f["claim"].strip() for f in facts): raise ValueError("source-backed claims required")
    for key in ("access","procurement"):
        if not isinstance(packet.get(key),dict) or not valid_url(packet[key].get("source")): raise ValueError("access and procurement source required")
    if packet["access"].get("authority")!="unconfirmed" or packet["procurement"].get("status")!="unknown": raise ValueError("desk research cannot establish authority or procurement")
    h=packet.get("hypothesis",{})
    if not all(isinstance(h.get(k),str) and h[k].strip() for k in ("offer","question","gate")): raise ValueError("commercial hypothesis required")
    digest=hashlib.sha256(json.dumps(packet,sort_keys=True).encode()).hexdigest()
    advance(db,ident,"selected","researched",{"reference":"packet-sha256:"+digest})
    return digest
def main():
    p=argparse.ArgumentParser();p.add_argument("--db",required=True);s=p.add_subparsers(dest="command",required=True)
    q=s.add_parser("select");q.add_argument("--base",required=True)
    q=s.add_parser("advance");q.add_argument("id");q.add_argument("expected");q.add_argument("target");q.add_argument("evidence_file")
    q=s.add_parser("record-packet");q.add_argument("id");q.add_argument("packet_file")
    q=s.add_parser("certify");q.add_argument("id");q.add_argument("target");q.add_argument("evidence_file")
    s.add_parser("status")
    a=p.parse_args();db=connect(a.db)
    if a.command=="select": print(json.dumps(select(db,build(),a.base)))
    elif a.command=="advance": advance(db,a.id,a.expected,a.target,json.loads(pathlib.Path(a.evidence_file).read_text()))
    elif a.command=="record-packet": print(record_packet(db,a.id,json.loads(pathlib.Path(a.packet_file).read_text())))
    elif a.command=="certify":
        from research_publication import certify
        certify(db,a.id,a.target,json.loads(pathlib.Path(a.evidence_file).read_text()))
    else: print(json.dumps(list(db.execute("SELECT * FROM tx ORDER BY rowid"))))
if __name__=="__main__": main()

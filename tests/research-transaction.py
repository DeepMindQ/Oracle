import sys,pathlib,tempfile,datetime as dt
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from research_transaction import connect,select,advance,STAGES
from deep_intelligence import build
rows=build()
assert all(a["authority"]=="unconfirmed" for r in rows for a in r["access"])
assert all(r["commercialReadiness"]==r["researchPriority"]==0 for r in rows if r["route"]=="research-only")
with tempfile.TemporaryDirectory() as t:
    path=pathlib.Path(t)/"tx.db";db=connect(path)
    a=select(db,rows,"a"*40);assert a
    db.close();db=connect(path)
    assert select(db,rows,"b"*40)==a
    try: advance(db,a[0],"selected","validated",{"reference":"fixture"})
    except ValueError: pass
    else: raise AssertionError("stage skip accepted")
    for old,new in zip(STAGES,STAGES[1:]):
        evidence={"reference":"synthetic:"+new}
        advance(db,a[0],old,new,evidence)
        advance(db,a[0],old,new,evidence)
    b=select(db,rows,"b"*40);assert b and b[1]!=a[1]
print("PASS P2 durable checkpoint restart, no stage skip, idempotency, next account and authority guard")

from research_transaction import record_packet
import json
root=pathlib.Path(__file__).resolve().parents[1]
packet=json.loads((root/"docs/research-packets/synthetic-packet.json").read_text())
with tempfile.TemporaryDirectory() as t:
    db=connect(pathlib.Path(t)/"packet.db")
    chosen=select(db,[r for r in rows if r["cid"]==packet["cid"]],"c"*40)
    assert chosen
    for bad in (dict(packet,qualification="qualified"),dict(packet,cid="wrong-account"),dict(packet,facts=[])):
        try: record_packet(db,chosen[0],bad)
        except ValueError: pass
        else: raise AssertionError("invalid packet accepted")
    digest=record_packet(db,chosen[0],packet)
    assert digest==record_packet(db,chosen[0],packet)
    assert select(db,rows,"d"*40)[2]==1
print("PASS source-recorded packet ingestion, resume and qualification guard")

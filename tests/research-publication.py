import pathlib,sys,tempfile
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from research_transaction import connect,select,advance
from research_publication import certify,MANDATORY
with tempfile.TemporaryDirectory() as t:
    db=connect(pathlib.Path(t)/"tx.db")
    i,c,_=select(db,[{"cid":"example","researchPriority":1,"route":"direct-discovery"}],"a"*40)
    advance(db,i,"selected","researched",{"reference":"packet-sha256:fixture"})
    def check(stage,**kw):
        certify(db,i,stage,{"reference":"fixture:"+stage,**kw})
    def reject(stage,**kw):
        try: check(stage,**kw)
        except ValueError: return
        raise AssertionError("invalid transition accepted")
    reject("validated",cid=c,packetDigest="wrong",preservationPassed=True,integrityPassed=True)
    check("validated",cid=c,packetDigest="packet-sha256:fixture",preservationPassed=True,integrityPassed=True)
    reject("committed",base="b"*40,head="c"*40,pr=42,force=False)
    check("committed",base="a"*40,head="c"*40,pr=42,force=False)
    reject("ci-passed",head="c"*40,pr=42,runs=[])
    runs=[dict(name=n,head="c"*40,status="completed",conclusion="success",id=j+1) for j,n in enumerate(sorted(MANDATORY))]
    check("ci-passed",head="c"*40,pr=42,runs=runs)
    check("merged",head="c"*40,pr=42,merged=True,mergeSha="d"*40)
    reject("live-verified",deployedSha="e"*40,cid=c,accountVisible=True,evidenceMatches=True,httpStatus=200,url="https://example.com")
    check("live-verified",deployedSha="d"*40,cid=c,accountVisible=True,evidenceMatches=True,httpStatus=200,url="https://example.com")
    assert db.execute("SELECT stage FROM tx WHERE id=?",(i,)).fetchone()[0]==6
print("PASS publication gates, exact head, conflict rejection, mandatory CI and live verification")

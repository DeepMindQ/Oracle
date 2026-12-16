#!/usr/bin/env python3
"""Check browser discovery rules against the canonical Python definitions."""
import json, pathlib, subprocess, sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"tools"))
from deep_intelligence import DISCOVERY, discovery
root=pathlib.Path(__file__).resolve().parents[1]
js=(root/"assets/revenue-intelligence.js").read_text()
start=js.index("const P2_DISCOVERY=")
end=js.index("function p2Evidence",start)
fragment=js[start:end]
script=fragment+"\nconsole.log(JSON.stringify(P2_DISCOVERY.map(([t,p,o,q])=>[t,p.source,o,q])));"
actual=json.loads(subprocess.check_output(["node","-e",script],text=True))
assert actual==[list(r) for r in DISCOVERY], "Browser/Python discovery rules diverge"
fixtures=[{},{"technology":{"value":"SAP ERP"}},{"process":{"value":"No invoice automation"}},{"growth":{"value":"cloud migration"}},{"business":{"value":"analytics and logistics"}}]
script=fragment+"""
const fixtures=JSON.parse(process.argv[1]);
console.log(JSON.stringify(fixtures.map(fields=>P2_DISCOVERY.flatMap(([theme,pattern,offer,question])=>{
const entry=["process","technology","growth","business"].map(k=>[k,fields[k]]).find(([k,v])=>v&&pattern.test(v.value)&&!/^\\s*(no |not |unknown)/i.test(v.value));
return entry?[{theme,offer,question,field:entry[0],evidence:entry[1]}]:[];
}))));
"""
assert json.loads(subprocess.check_output(["node","-e",script,json.dumps(fixtures)],text=True))==[discovery(f) for f in fixtures]
assert all(not discovery(f,True) for f in fixtures)
print("PASS browser/Python discovery contract and exclusion fixtures")

import assert from "node:assert/strict";
import {createRequire} from "node:module";
import worker from "../worker.mjs";
import {fixtureDB} from "./p1-db-fixture.mjs";
const require=createRequire(import.meta.url),M=require("../assets/shared-merge.js");
const origin="https://synthetic.example.test",db=fixtureDB();
const env={CRM_DB:db,APP_PASSWORD:"synthetic-only-password",SESSION_SECRET:"synthetic-only-secret-".repeat(4),LOGIN_LIMIT:{limit:async()=>({success:true})},ASSETS:{fetch:async req=>new URL(req.url).pathname.endsWith("oracle-intel-contact-vault.json")?Response.json({format:"oracle-intel-contact-vault-v2",salt:Buffer.alloc(16,9).toString("base64url")}):new Response("synthetic asset")}};
const call=(path,method="GET",cookie="",data,override=env)=>worker.fetch(new Request(origin+path,{method,headers:{Origin:origin,Accept:"application/json",...(cookie?{Cookie:cookie}:{}),...(data===undefined?{}:{"Content-Type":"application/json"})},body:data===undefined?undefined:JSON.stringify(data)}),override);
const login=async()=>{const r=await call("/__auth/login","POST","",{password:env.APP_PASSWORD});assert.equal(r.status,200);return r.headers.getSetCookie()[0].split(";")[0];};
const clients=await Promise.all([login(),login(),login()]);assert.equal(new Set(clients).size,3);
const ids=["synthetic-account-08","synthetic-account-16","synthetic-account-07"],read=async c=>{const r=await call("/api/state","GET",c);assert.equal(r.status,200);return r.json();};
let conflicts=0;const rounds=120,start=performance.now();
for(let round=0;round<rounds;round++){
 const bases=await Promise.all(clients.map(read));
 const desired=bases.map((b,j)=>{const s=M.clone(b.state),id=ids[j];s.companies[id]||={status:"Contacted",activity:[],people:[]};s.companies[id].activity.push({note:"Synthetic client "+j+" iteration "+round});return s;});
 const responses=await Promise.all(clients.map((c,j)=>call("/api/state","PUT",c,{revision:bases[j].revision,state:desired[j]})));
 assert.equal(responses.filter(r=>r.status===200).length,1);
 for(let j=0;j<3;j++)if(responses[j].status===409){
  conflicts++;const remote=await read(clients[j]),merged=M.merge(bases[j].state,desired[j],remote.state);assert.deepEqual(merged.conflicts,[]);
  assert.equal((await call("/api/state","PUT",clients[j],{revision:remote.revision,state:merged.state})).status,200);
 }else assert.equal(responses[j].status,200);
}
const final=await read(clients[0]);assert.equal(final.revision,rounds*3);for(const id of ids){assert.equal(final.state.companies[id].activity.length,rounds);assert.equal(new Set(final.state.companies[id].activity.map(x=>x.note)).size,rounds);}
assert.equal(conflicts,rounds*2);
const before=await read(clients[1]);assert.equal((await call("/__auth/logout","POST",clients[0])).status,200);
for(const path of ["/assets/core.js","/data/companies.json","/api/state"])assert.equal((await call(path,"GET",clients[0])).status,401,path);
assert.equal((await call("/api/state","PUT",clients[0],{revision:before.revision,state:{companies:{}}})).status,401);
for(const c of clients.slice(1))assert.equal((await read(c)).revision,rounds*3);
const offline={...env,CRM_DB:{prepare(){throw Error("Synthetic database unavailable")}}};
assert.equal((await call("/api/state","GET",clients[1],undefined,offline)).status,503);
assert.equal((await call("/__auth/logout","POST",clients[1],undefined,offline)).status,503);
assert.equal((await call("/__auth/login","POST","",{password:env.APP_PASSWORD},offline)).status,503);
assert.equal((await read(clients[1])).revision,rounds*3);
console.log("PASS 3 authenticated synthetic clients, "+rounds+" concurrent rounds, "+final.revision+" acknowledged revisions, "+conflicts+" CAS retries, no lost/duplicate activities, selective revocation and database outage fail-closed; elapsed ms "+Math.round(performance.now()-start));
db.close();

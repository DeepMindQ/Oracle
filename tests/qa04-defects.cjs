const assert=require("node:assert/strict"),fs=require("node:fs"),I=require("../assets/state-integrity.js"),M=require("../assets/shared-merge.js");
const ids=new Set(["synthetic-account-08","synthetic-account-16"]),copy=x=>JSON.parse(JSON.stringify(x));
const base={companies:{},opportunities:{records:[{id:"op",cid:"synthetic-account-08",stage:"Qualified"}]},commercial:{records:[{id:"p",cid:"synthetic-account-08",opId:"op",versionId:"v",status:"Won",commitment:{amount:1000,date:"2026-12-01",due:"2026-12-31",evidence:"fixture",versionId:"v"}}],versions:[{id:"v",proposalId:"p",number:1}],collections:[]}};
assert.deepEqual(I.errors(base,ids),[]);
const l=copy(base),r=copy(base);l.commercial.collections.push({id:"l",proposalId:"p",amount:700,reference:"L",date:"2026-12-02"});r.commercial.collections.push({id:"r",proposalId:"p",amount:700,reference:"R",date:"2026-12-02"});
assert.ok(I.errors(M.merge(base,l,r).state,ids).includes("Collections exceed signed commitment"));
const a={touches:[{id:"existing"}]},b={touches:[...a.touches,{id:"same",note:"same"},{id:"l"}]},c={touches:[...a.touches,{id:"same",note:"same"},{id:"r"}]};
assert.equal(M.merge(a,b,c).state.touches.length,4);c.touches[1].note="conflict";assert.ok(M.merge(a,b,c).conflicts.length);
assert.equal(M.merge([],[{id:"same"},{id:"l"}],[{id:"same"},{id:"r"}]).state.length,3);
const v={companies:{},fieldSales:{visits:[{id:"a",cid:"synthetic-account-08",date:"2027-01-04",time:"10:00",duration:60,status:"Confirmed"},{id:"b",cid:"synthetic-account-16",date:"2027-01-04",time:"10:30",duration:60,status:"Confirmed"}]}};assert.ok(I.errors(v,ids).includes("Overlapping field visits"));
assert.ok(I.errors({companies:{},commercial:{records:[{id:"broken",status:"Won"}],collections:[{proposalId:"missing",amount:-100}]},meetings:{records:[{id:"duplicate"},{id:"duplicate"}]},opportunities:{records:[{id:"orphan",cid:"no-such-account"}]}},ids).length);
assert.ok(I.errors({companies:{"synthetic-account-08":{value:-100}}},ids).length);
const priv={companies:{"synthetic-account-08":{people:[{privateCandidate:true,privateEmail:"fixture@example.test"}]}}};assert.equal(I.newPrivate(priv,{companies:{}}),true);assert.equal(I.newPrivate(priv,priv),false);
const read=p=>fs.readFileSync(p,"utf8"),crm=read("assets/crm.js"),field=read("assets/field-sales.js"),views=read("assets/views.js");
const q=crm.match(/const q = v => \{let s=String\(v==null\?"":v\);[^\n]+/)[0];assert.equal(new Function(q+"\nreturn q;")()("=1+1"),"\"'=1+1\"");
const old=Array.from({length:15},(_,i)=>({u:"https://example.test/"+i})),rec={fetched:old},S={drawerId:"a",byId:{a:{n:"Synthetic"}}};
new Function("window","S","crm","signalsOf","saveState","openDrawer","render","toast",crm.slice(crm.indexOf("function saveFetchedSigs()"),crm.indexOf("function renderEpOut()"))+"\nsaveFetchedSigs();")({_lastFetch:{id:"a",items:[{u:"https://example.test/15"}]}},S,()=>rec,()=>[],()=>{},()=>{},()=>{},()=>{});assert.equal(rec.fetched.length,16);
const d=class extends Date{static now(){return Date.parse("2026-12-16T05:00:00Z");}};
const state={byId:{a:{id:"a"}},state:{}},f=new Function("S","saveState","mProspect","osArr","osDate","Date",field.split("function fsMap")[0]+"\nreturn fsSave;")(state,()=>{},()=>true,()=>[],()=>true,d);assert.notEqual(f({cid:"a",date:"2026-12-16",time:"18:00",duration:30,status:"Completed",outcome:"Discovery meeting"}),"");
const start=views.indexOf("function callsToday()"),end=views.indexOf("\n}",start)+2;assert.equal(new Function("todayStr","S",views.slice(start,end)+"\nreturn callsToday();")(()=>"2026-12-16",{state:{companies:{a:{activity:[{d:"2026-12-15T21:00:00Z"}]}}}}),1);
const companies=JSON.parse(read("data/companies.json")),large={companies:Object.fromEntries(companies.map(x=>[x.id,{status:"Contacted",notes:"x".repeat(800),activity:Array.from({length:3},()=>({d:"2026-12-16T09:00:00Z",note:"x".repeat(100)}))}]))};assert.ok(I.bytes(large)>1000000&&I.bytes(large)<I.MAX);assert.deepEqual(I.errors(large,new Set(companies.map(x=>x.id))),[]);
console.log("PASS QA02-QA04: concurrency, finance, schedule, restore, privacy, CSV, value, retention, UAE dates, capacity fixture");

// Execute legacy editor and import entry points with synthetic state.
const editor=crm.slice(crm.indexOf('  if(t.id==="saveCrm"){'),crm.indexOf('  if(t.id==="addAct"){'));
let edited={value:500},message="";
const values={drOffer:"test",drValue:"-100",drNext:"",drDue:"",drNotes:""};
new Function("t","rec","document","saveState","drRefreshRecorded","id","render","toast",editor)({id:"saveCrm"},edited,{getElementById:id=>({value:values[id]})},()=>{throw Error("Invalid record saved")},()=>{},"a",()=>{},x=>message=x);
assert.equal(edited.value,500);assert.match(message,/non-negative/);
const backup=crm.slice(crm.indexOf("function backupObject"),crm.indexOf("function restoreBackup"));
const validate=new Function("EmphoraSoftIntegrity","S","window",backup+"\nreturn validateBackup;")(I,{byId:{"synthetic-account-08":{}},state:{companies:{}}},{location:{hostname:"oracle-intelligence.growth360.workers.dev"}});
assert.throws(()=>validate({state:{companies:{"synthetic-account-08":{value:-1}}}}));assert.throws(()=>validate({state:priv}),/Private contact/);
const importPrivate=new Function("window",crm.slice(crm.indexOf("function mergePrivateContacts"),crm.indexOf("function doImport"))+"\nreturn mergePrivateContacts;")({location:{hostname:"oracle-intelligence.growth360.workers.dev"}});
assert.throws(()=>importPrivate({}),/encrypted contact vault/);
console.log("PASS actual legacy editor, backup validator and production raw-import guard");

(async()=>{
 const context=require("node:vm").createContext({console,TextEncoder,AbortSignal,JSON,Map,Set,Date});
 const callbacks={},nodes={},stored=new Map(),S={state:{companies:{},settings:{}},byId:{"synthetic-account-08":{id:"synthetic-account-08"}},view:"mission",drawerId:null};let offline=true,remote={revision:0,state:{companies:{}}},puts=0,failStatus=0,expired=0;
 Object.assign(context,{CV:{expire(){expired++;}},S,RF:{},ER:{},LS_KEY:"workspace-fixture",localStorage:{getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v)},document:{getElementById:id=>nodes[id]||=( {textContent:"",dataset:{},children:[]} ),activeElement:{matches:()=>false},visibilityState:"visible",addEventListener(){}},window:{location:{hostname:"oracle-intelligence.growth360.workers.dev"},addEventListener:(k,f)=>callbacks[k]=f},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,enrich(){},render(){},fetch:async(_,options)=>{if(offline)throw Error("Synthetic network interruption");if(failStatus)return {ok:false,status:failStatus,json:async()=>({error:"Synthetic API failure"})};if(options.method==="PUT"){puts++;const p=JSON.parse(options.body);remote={revision:remote.revision+1,state:p.state};}return {ok:true,status:200,json:async()=>copy(remote)};}});
 require("node:vm").runInContext(read("assets/shared-merge.js")+"\n"+read("assets/state-integrity.js")+"\n"+read("assets/shared-crm.js"),context);
 const sync=require("node:vm").runInContext("SharedCRM",context);await sync.start();
 S.state.companies["synthetic-account-08"]={status:"Contacted",notes:"Offline fixture"};stored.set("workspace-fixture",JSON.stringify(S.state));sync.changed();await sync.sync(true);
 assert.match(nodes.sharedStatus.textContent,/Not synced/);assert.equal(puts,0);assert.ok(JSON.parse(stored.get("workspace-fixture")).companies["synthetic-account-08"]);
 offline=false;await sync.sync(true);assert.equal(puts,1);assert.equal(remote.state.companies["synthetic-account-08"].notes,"Offline fixture");assert.match(nodes.sharedStatus.textContent,/revision 1/);
 console.log("PASS simulated network interruption, retained local data and acknowledged reconnect");
 S.state.companies["synthetic-account-08"].notes="Unsynced recovery fixture";stored.set("workspace-fixture",JSON.stringify(S.state));sync.changed();failStatus=503;await sync.sync(true);assert.match(nodes.sharedStatus.textContent,/Not synced/);assert.equal(puts,1);assert.equal(remote.state.companies["synthetic-account-08"].notes,"Offline fixture");
 failStatus=401;await sync.sync(true);assert.equal(expired,1);await sync.sync(true);assert.equal(expired,1,"suspended session does not retry");assert.equal(S.state.companies["synthetic-account-08"].notes,"Unsynced recovery fixture");assert.equal(puts,1);
 failStatus=0;sync.resume();await sync.sync(true);assert.equal(puts,2);assert.equal(remote.state.companies["synthetic-account-08"].notes,"Unsynced recovery fixture");assert.match(nodes.sharedStatus.textContent,/revision 2/);
 console.log("PASS P1.46/49-52 API failure, session suspension, retained local changes and acknowledged recovery");
})().catch(e=>{console.error(e);process.exitCode=1;});

// P1.71 final boundary cases: real shared invariant code, no production writes.
for(const value of [-0.01,Infinity,NaN,Number.MAX_SAFE_INTEGER])assert.ok(I.errors({companies:{"synthetic-account-08":{value}}},ids).length,"reject unsafe financial value");
assert.deepEqual(I.errors({companies:{"synthetic-account-08":{value:0}}},ids),[]);
for(const date of ["2026-02-29","2026-04-31","2026-13-01"])assert.ok(I.errors({companies:{},forecast:{start:date,target:0}},ids).length);
assert.deepEqual(I.errors({companies:{},forecast:{start:"2028-02-29",target:0}},ids),[]);
const boundary=copy(v);boundary.fieldSales.visits[1].time="11:00";assert.deepEqual(I.errors(boundary,ids),[],"adjacent visits valid");boundary.fieldSales.visits[1].time="10:59";assert.ok(I.errors(boundary,ids).includes("Overlapping field visits"));
console.log("PASS P1.71 finite money, zero, leap dates, and adjacent/overlap schedule boundaries");

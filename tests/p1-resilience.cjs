const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),read=p=>fs.readFileSync(p,"utf8"),copy=x=>JSON.parse(JSON.stringify(x));
const src=read("assets/shared-merge.js")+"\n"+read("assets/state-integrity.js")+"\n"+read("assets/shared-crm.js");
const base={companies:{"synthetic-account-08":{status:"Contacted",notes:"Acknowledged fixture",people:[],activity:[]}}};
async function boot(raw,{offline=false,remote=copy(base)}={}){
 const state={companies:{},settings:{}},S={state,byId:{"synthetic-account-08":{id:"synthetic-account-08"}},view:"mission",drawerId:null},store=new Map([["oracleIntelligence.shared.v1",JSON.stringify({base,revision:7})]]);
 if(raw!==undefined)store.set("workspace",raw);
 let cloud={revision:8,state:remote},writes=0;const nodes={};
 const context=vm.createContext({S,RF:{},ER:{},LS_KEY:"workspace",console,TextEncoder,AbortSignal,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},document:{getElementById:id=>nodes[id]||=({dataset:{},children:[]}),activeElement:{matches:()=>false},addEventListener(){}},window:{location:{hostname:"oracle-intelligence.growth360.workers.dev"},addEventListener(){}},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,enrich(){},render(){},fetch:async(_,o)=>{if(offline)throw Error("Synthetic connection loss");if(o.method==="PUT"){writes++;const p=JSON.parse(o.body);cloud={revision:cloud.revision+1,state:p.state};}return {ok:true,status:200,json:async()=>copy(cloud)};}});
 vm.runInContext(src,context);const sync=vm.runInContext("SharedCRM",context);await sync.start();return {S,sync,writes:()=>writes,cloud:()=>cloud,reconnect:()=>offline=false,nodes};
}
(async()=>{
 for(const raw of [undefined,"invalid JSON",JSON.stringify({companies:[]}),JSON.stringify({companies:{"synthetic-account-08":null}}),JSON.stringify({companies:{},settings:{}})]){
  const b=await boot(raw);assert.equal(b.writes(),0,"Missing/corrupt local storage cannot write cloud deletions");assert.equal(b.S.state.companies["synthetic-account-08"].notes,"Acknowledged fixture");assert.equal(b.cloud().state.companies["synthetic-account-08"].notes,"Acknowledged fixture");
 }
 const changed=copy(base);changed.companies["synthetic-account-08"].notes="New remote revision";
 const b=await boot(undefined,{offline:true,remote:changed});assert.equal(b.S.state.companies["synthetic-account-08"].notes,"Acknowledged fixture");assert.equal(b.writes(),0);b.reconnect();await b.sync.sync(true);assert.equal(b.S.state.companies["synthetic-account-08"].notes,"New remote revision");assert.equal(b.writes(),0);
 // A valid but unexpectedly empty startup copy is recovered. Only an explicitly
 // confirmed restore in the active session is permitted to remove acknowledged records.
 const explicit=await boot(undefined);explicit.sync.authorizeRestore();explicit.S.state.companies={};explicit.sync.changed();await explicit.sync.sync(true);assert.equal(explicit.writes(),1);assert.equal(Object.keys(explicit.cloud().state.companies).length,0);
 const accidental=await boot(undefined);accidental.S.state.companies={};accidental.sync.changed();await accidental.sync.sync(true);assert.equal(accidental.writes(),0);assert.match(accidental.nodes.sharedStatus.textContent,/Previously acknowledged records missing/);
 const core=read("assets/core.js"),fn=core.slice(core.indexOf("function workspaceRecordId"));
 const id=new Function("crypto","Date",fn+"\nreturn workspaceRecordId;")(require("node:crypto").webcrypto,{now:()=>123456});
 const ids=Array.from({length:10000},()=>id("visit"));assert.equal(new Set(ids).size,10000);
 const crm=read("assets/crm.js"),start=crm.indexOf('    if(act==="status"){'),end=crm.indexOf('\n  }\n  if(t.hasAttribute("data-outcome"))',start);
 const records={"synthetic-account-08":{status:"New"},archived:{status:"New"}},S={sel:new Set(["synthetic-account-08","archived","missing"]),byId:{"synthetic-account-08":{id:"synthetic-account-08"},archived:{id:"archived"}}};let saves=0;
 new Function("S","act","document","mProspect","crm","saveState","render","toast",crm.slice(start,end))(S,"status",{getElementById:()=>({value:"Contacted"})},c=>c.id==="synthetic-account-08",id=>records[id],()=>saves++,()=>{},()=>{});
 assert.equal(records["synthetic-account-08"].status,"Contacted");assert.equal(records.archived.status,"New");assert.equal(saves,1);
 console.log("PASS P1 resilience: missing/corrupt local storage, offline recovery, remote preservation, 10,000 unique IDs, archived bulk guard");
})().catch(e=>{console.error(e);process.exitCode=1});

{
 const crm=read("assets/crm.js"),outreach=read("assets/outreach.js"),mission=read("assets/mission.js");
 const S={view:"outreach",drawerId:"synthetic-account-08",filters:{q:""},sel:new Set(),tableLimit:60},OS={cid:"synthetic-account-08",person:"Synthetic",draft:{body:"Unsaved customer note"}};
 let allow=false,closed=0,renders=0,prompts=0;
 const nav=crm.slice(crm.indexOf("function workspaceNavigate("),crm.indexOf('document.getElementById("nav").addEventListener'));
 const mnav=mission.split("\n").find(x=>x.startsWith("function mNav("));
 const actions=outreach.slice(outreach.indexOf("function osPick("),outreach.indexOf("function osCapture("));
 const b={dataset:{view:"outreach"}};
 const open=new Function("S","OS","document","window","workspaceEditsPending","closeDrawer","clearGlobalSearch","render","mProspect","exPeople","toast",nav+"\n"+mnav+"\n"+actions+"\nreturn osOpen;")(S,OS,{querySelector:()=>b},{confirm:()=>{prompts++;return allow;}},()=>true,()=>{closed++;S.drawerId=null;},()=>{},()=>renders++,()=>true,()=>[],()=>{});
 assert.equal(open({id:"synthetic-account-16"}),false);assert.equal(OS.cid,"synthetic-account-08");assert.equal(OS.draft.body,"Unsaved customer note");assert.equal(closed,0);assert.equal(renders,0);assert.equal(prompts,1);
 allow=true;assert.equal(open({id:"synthetic-account-16"}),true);assert.equal(OS.cid,"synthetic-account-16");assert.equal(OS.draft,null);assert.equal(closed,1);assert.equal(renders,1);assert.equal(prompts,2);
 console.log("PASS cancel/confirm account-context transition before clearing active draft");
}

{
 const I=require("../assets/state-integrity.js");
 const a={companies:{"synthetic-account-08":{people:[{name:"Synthetic"}],activity:[{note:"History"}]}},outreach:{touches:[{id:"a",cid:"synthetic-account-08",person:"Buyer",channel:"Email",body:"Note"}]}};
 const b=copy(a);b.companies["synthetic-account-08"].people=[];assert.equal(I.historyLoss(a,b),false,"Explicit contact remove remains supported");
 b.companies["synthetic-account-08"].activity=[];assert.equal(I.historyLoss(a,b),true);
 const c=copy(a);c.outreach.touches.push({...c.outreach.touches[0],id:"b",person:" buyer ",body:" NOTE "});assert.equal(I.duplicateOutreach(a,c),true);
 assert.equal(I.duplicateOutreach(c,c),false,"Legacy duplicates do not prevent unrelated edits");
 console.log("PASS history preservation and semantic outreach duplicate preflight");
}

{
 const s=read("assets/crm.js");
 assert.ok(!s.includes("localStorage.clear()"),"error recovery must not erase all local storage");
 assert.match(s,/Reload application without clearing saved CRM/);
 console.log("PASS error recovery preserves browser storage");
}

{
 const s=read("assets/core.js"),fn=s.slice(s.indexOf("function workspaceConfirmDiscard("));
 let prompts=0,allow=false;
 const confirmDiscard=new Function("workspaceFormChanges","window",fn+"\nreturn workspaceConfirmDiscard;")(()=>[{id:"os-company",value:"alternate"},{id:"os-body",value:"Synthetic draft"}],{confirm:()=>{prompts++;return allow;}});
 assert.equal(confirmDiscard("os-company"),false);assert.equal(prompts,1);allow=true;assert.equal(confirmDiscard("os-company"),true);assert.equal(prompts,2);
 console.log("PASS in-place replacement guard ignores selector itself but protects other edited controls");
}

{
 const s=read("assets/core.js"),fn=s.slice(s.indexOf("const workspaceDraftFlags"));
 const S={view:"outreach"},OS={draft:{body:"Synthetic note"}};let fields=[{id:"os-body",value:"Synthetic note"}],prompts=0;
 const g=new Function("S","OS","workspaceFormChanges","window",fn+"\nreturn {workspaceRememberDraft,workspaceHasRememberedDraft,workspaceConfirmDiscard,workspaceDiscardActiveDraft};")(S,OS,()=>fields,{confirm:()=>{prompts++;return false;}});
 g.workspaceRememberDraft("outreach");fields=[];assert.equal(g.workspaceHasRememberedDraft(),true);assert.equal(g.workspaceConfirmDiscard(),false);assert.equal(prompts,1);assert.equal(OS.draft.body,"Synthetic note");g.workspaceDiscardActiveDraft();assert.equal(g.workspaceHasRememberedDraft(),false);assert.equal(OS.draft,null);
 console.log("PASS dirty metadata survives a non-destructive rerender and clears on explicit discard");
}

const fs=require("node:fs"),assert=require("node:assert/strict"),vm=require("node:vm"),read=p=>fs.readFileSync(p,"utf8");
const companies=JSON.parse(read("data/companies.json")),profile=JSON.parse(read("data/account-research.json")),executives=JSON.parse(read("data/executive-research.json"));
const crm=read("assets/crm.js"),code=crm.slice(crm.indexOf("function globalNorm"),crm.indexOf("function showGlobalSearch"));
const make=companies=>new Function("S","window","INDUSTRIES",code+"\nreturn globalAccountResults;")({companies},{ORACLE_INTEL_RESEARCH:profile,ORACLE_INTEL_EXECUTIVES:executives},{it:{label:"IT Services"}});
const search=make(companies);
for(const q of ["Synthetic Account Partner","synthetic account partner","Synthetic  Account Partner","synthetic-partner.example.test","synthetic-account-07"]){assert.equal(search(q)[0].c.id,"synthetic-account-07",q);}
assert.ok(search("Dynamics 365").some(x=>x.c.id==="synthetic-account-07"));assert.ok(search("Synthetic Executive One").some(x=>x.c.id==="synthetic-account-08"));assert.equal(search("zzzz-p1-no-match").length,0);assert.equal(search("   ").length,0);
const expanded=[...companies,...Array.from({length:5000},(_,i)=>({id:"fixture-"+i,n:"Fixture "+i,city:"Dubai",ind:"it",web:"fixture-"+i+".example.test"}))];
const begin=performance.now(),big=make(expanded);assert.equal(big("Fixture 4999")[0].c.id,"fixture-4999");assert.equal(big("Synthetic Account Partner")[0].c.id,"synthetic-account-07");console.log("PASS normalized global search, public stakeholder lookup and 5,000 additional synthetic accounts; elapsed ms:",Math.round(performance.now()-begin));
const core=read("assets/core.js"),formCode=core.slice(core.indexOf("function workspaceFormChanges"));
const form=[{id:"fs-notes",tagName:"TEXTAREA",type:"textarea",defaultValue:"",value:"Draft"},{id:"fs-city",tagName:"SELECT",type:"select-one",value:"Dubai",options:[{value:"",defaultSelected:true}]}];
const guard=new Function("document",formCode+"\nreturn workspaceEditsPending;")({getElementById:()=>({querySelectorAll:()=>form})});
assert.ok(guard());form[0].value="";assert.equal(guard(),false);
(async()=>{
 const context=vm.createContext({console,TextEncoder,AbortSignal,JSON,Map,Set,Date});
 const nodes={},store=new Map(),S={state:{companies:{},settings:{}},byId:{"synthetic-account-08":{id:"synthetic-account-08"}},view:"mission",drawerId:null};let remote={revision:0,state:{companies:{}}},editing=false,gets=0,puts=0;
 Object.assign(context,{S,RF:{},ER:{},LS_KEY:"p1-fixture",workspaceEditsPending:()=>editing,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},document:{getElementById:id=>nodes[id]||=({textContent:"",dataset:{},children:[]}),activeElement:{matches:()=>false},visibilityState:"visible",addEventListener(){}},window:{location:{hostname:"oracle-intelligence.growth360.workers.dev"},addEventListener(){}},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,enrich(){},render(){},fetch:async(_,o)=>{if(o.method==="PUT"){puts++;const p=JSON.parse(o.body);remote={revision:remote.revision+1,state:p.state};}else gets++;return {ok:true,status:200,json:async()=>JSON.parse(JSON.stringify(remote))};}});
 vm.runInContext(read("assets/shared-merge.js")+"\n"+read("assets/state-integrity.js")+"\n"+read("assets/shared-crm.js"),context);
 const sync=vm.runInContext("SharedCRM",context);await sync.start();
 for(const view of ["mission","today","radar","actions","direct","signals","linkedin","intelligence","people","partners","pipeline","outreach","field","meetings","opportunities","commercial","research","archive","table","match","forecast","executive"]){
 S.view=view;remote={revision:remote.revision+1,state:{companies:{"synthetic-account-08":{status:"Contacted",notes:"Revision "+view,activity:[],people:[]}}}};const n=gets;await sync.sync(false);assert.equal(gets,n+1,view);assert.equal(S.state.companies["synthetic-account-08"].notes,"Revision "+view,view);
 }
 editing=true;remote={revision:remote.revision+1,state:{companies:{"synthetic-account-08":{status:"Contacted",notes:"Remote during editing",activity:[],people:[]}}}};await sync.sync(false);assert.equal(S.state.companies["synthetic-account-08"].notes,"Revision executive");assert.match(nodes.sharedStatus.textContent,/finish editing/);editing=false;await sync.sync(false);assert.equal(S.state.companies["synthetic-account-08"].notes,"Remote during editing");assert.equal(puts,0);
 console.log("PASS all 22 workspace remote polling, deferred edit refresh and acknowledgement");
})().catch(e=>{console.error(e);process.exitCode=1});

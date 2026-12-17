const test=require("node:test"),assert=require("node:assert/strict");const fs=require("node:fs"),path=require("node:path");const root=path.resolve(__dirname,"..");require("../assets/discovery.js");const read=n=>JSON.parse(fs.readFileSync(path.join(root,"data",n)));const first=read("discovery-stage1.json"),second=read("discovery-stage2.json"),canonical=read("companies.json"),pack=DFDiscovery.consolidate(first,second,canonical),all=[...pack.accounts,...pack.quarantine];test("all source records preserved exactly once; canonical IDs stay separate",()=>{assert.equal(first.accounts.length,392);assert.equal(second.length,900);assert.equal(pack.rawCount,1292);assert.equal(all.length,1292);assert.equal(new Set(all.map(a=>a["Account ID"])).size,1292);assert.equal(pack.quarantine.filter(a=>a.foundation.reasons.includes("Cross-batch name duplicate")).length,8);assert(pack.quarantine.some(a=>a["Account Name"]==="Picarro"));for(const name of ["Contact Us","Scale Your Multi-Latin Revenue","Why A Government Contractor","Extend","Zip","Opensearch"])assert(pack.quarantine.some(a=>a["Account Name"]===name),name);});test("stage 2 attributes retain evidence and do not invent identity",()=>{const a=all.find(x=>x["Account ID"]==="E14-0393");assert.equal(a["Oracle Evidence URL"],second[0]["Evidence URL"]);assert.equal(a["Commercial Opportunity"],second[0]["Intelligence Signal (why EmphoraSoft can sell now)"]);assert.equal(a["Corporate Website"],"Not publicly verified");assert.equal(a["Headquarters"],"Not publicly verified");assert.equal(a.Country,"Brazil");assert.equal(a["Opportunity Priority"],"P2");assert.equal(a.foundation.originalPriority,"P1");});test("review shortlist and URL safety",()=>{const top=DFDiscovery.shortlist(pack.accounts);assert.equal(top.length,25);assert.equal(new Set(top.map(a=>a["Account ID"])).size,25);assert(top.every(a=>a.Segment==="NetSuite"&&a.foundation.status==="Qualification pending"));assert.equal(DFDiscovery.safeURL("javascript:alert(1)"),"");assert.equal(DFDiscovery.safeURL("https://user:password@example.org"),"");assert.equal(DFDiscovery.safeURL("https://example.org"),"https://example.org/");});test("workspace route is wired",()=>{const html=fs.readFileSync(path.join(root,"index.html"),"utf8");assert(html.includes('data-view="discovery"'));assert(html.indexOf("assets/discovery.js")<html.indexOf("assets/crm.js"));assert(fs.readFileSync(path.join(root,"assets/mission.js"),"utf8").includes('if(S.view==="discovery")return dfDiscoveryRender();'));});
require("../assets/pages-demo.js");
test("Pages uses full workspace and legacy demo redirects",()=>{const demo=fs.readFileSync(path.join(root,"demo.html"),"utf8"),index=fs.readFileSync(path.join(root,"index.html"),"utf8"),entry=fs.readFileSync(path.join(root,"assets/pages-entry.js"),"utf8"),vault=fs.readFileSync(path.join(root,"assets/contact-vault.js"),"utf8");assert(index.indexOf("assets/pages-entry.js")<index.indexOf("assets/core.js"));assert(index.includes("cvGate")&&index.includes("assets/contact-vault.js"));assert(index.includes('data-view="commercial"')&&index.includes('data-view="forecast"'));assert(demo.includes("url=./index.html"));assert(entry.includes("ORACLE_PAGES_LOCAL")&&!entry.includes("location.replace"));assert(vault.includes("if(pagesLocal())")&&vault.includes("Browser-local CRM"));assert(!/Mission 1400/i.test(index));});

const R1=require("../assets/oracle-foundation.js");
test("R1 evidence projection preserves canonical input, separates customer and partner evidence, and filters real data",()=>{
 const before=JSON.stringify(canonical),now="2026-12-17",profiles=read("account-research.json").accounts;
 const rows=canonical.map(c=>R1.model(c,profiles[c.id],{},now)),s=R1.summary(rows);
 assert.equal(rows.length,canonical.length);assert.equal(s.customers+s.partners+s.unknown,s.total);
 assert(s.customers>0&&s.partners>0&&s.markets>0);assert.equal(JSON.stringify(canonical),before);
 assert(rows.every(r=>r.covered+r.missing.length===R1.fields.length));
 assert(rows.flatMap(r=>Object.values(r.facts)).every(e=>R1.valid(e,now)));
 for(const row of rows){
  assert(R1.filter(rows,{market:row.market,relationship:row.relationship}).some(r=>r.id===row.id));
  for(const p of row.products)assert(R1.filter(rows,{product:p}).some(r=>r.id===row.id));
  for(const m of row.missing)assert(R1.filter(rows,{gap:m.key}).some(r=>r.id===row.id));
 }
 const partner=canonical.find(c=>c.oracle?.segment==="oracleIT"),p=R1.model(partner,{}, {},now);
 assert.equal(p.relationship,"Documented partner practice");
 assert.equal(R1.model({id:"x",n:"Unknown",ind:"it",oracle:{relevance:"netsuite-existing"}},{},{},now).relationship,"Research required");
 assert(!R1.valid({value:"bad",source:"https://example.com",date:"2026-02-30"},now));
 assert(!R1.valid({value:"bad",source:"https://user:pass@example.com",date:now},now));
 assert(!R1.valid({value:"bad",source:"javascript:alert(1)",date:now},now));
 assert(!R1.valid({value:"future",source:"https://example.com",date:"2027-01-01"},now));
 assert.equal(R1.summary([]).coverage,0);
});


const R2=require("../assets/oracle-commercial.js");
test("R2 actual account-specific entry plans preserve source data and distinguish customer and partner routes",()=>{
 const now="2026-12-17",before=JSON.stringify(canonical),profiles=read("account-research.json").accounts,rows=canonical.map(c=>R2.build(c,{profile:profiles[c.id]},now));
 assert.equal(rows.length,canonical.length);assert.equal(rows.filter(r=>r.route==="Direct customer").length,canonical.filter(c=>c.oracle.relevance==="netsuite-existing").length);
 assert(rows.every(r=>r.eligible&&r.tech&&r.strategy&&r.questions.length===3&&!r.qualified&&!r.confirmed&&!r.signals.length));
 assert.equal(new Set(rows.map(r=>r.strategy)).size,rows.length);assert.equal(JSON.stringify(canonical),before);
 const p=rows.find(r=>r.route==="Partner delivery"),a=rows.find(r=>r.route==="Direct customer");
 assert(p.roles.includes("Practice / delivery leadership"));assert(!a.roles.includes("Practice / delivery leadership"));assert(R2.select(rows,{route:p.route}).every(r=>r.route===p.route));
 assert(R2.select(rows,{market:a.market,access:"Named role missing"}).every(r=>r.market===a.market&&!r.priorityNames.length));
 assert(R2.draft(a).body.includes(a.strategy));assert(R2.draft(p).body.includes("subcontractor approval"));assert.equal(R2.draft(a).source,a.tech.source);
});
test("R2 distinguishes publication, observation, suppression and confirmed commercial state",()=>{
 const c=canonical[0],now="2026-12-17",good={h:"ERP expansion",u:"https://example.com/news",d:"2026-12-10",dateType:"published",type:"expansion"};
 assert(R2.signal(good,now).recent);assert(!R2.signal({...good,dateType:"accessed"},now).recent);assert(!R2.signal({...good,dateType:""},now).recent);assert(!R2.signal({...good,type:"award"},now).recent);assert(!R2.signal({...good,d:"2026-01-01"},now).recent);assert.equal(R2.signal({...good,d:"2027-01-01"},now),null);assert.equal(R2.signal({...good,u:"javascript:alert(1)"},now),null);
 const named={name:"Synthetic Fixture",title:"IT owner",roleGroup:"it",src:"https://example.com/role",reviewed:now};
 let r=R2.build(c,{signals:[good,good],people:[named,{...named,name:"Suppressed",allowed:false},{...named,name:"Undated",reviewed:""}]},now);
 assert.equal(r.signals.length,1);assert.equal(r.status,"Dated buying trigger — verify");assert.equal(r.priorityNames.length,1);assert.equal(r.qualified,false);
 assert.equal(R2.build(c,{eligible:false,qualified:true},now).status,"Research only");
 assert.equal(R2.build(c,{confirmed:true},now).status,"Customer-confirmed need");assert.equal(R2.build(c,{qualified:true},now).status,"Qualified pursuit recorded");
});


const U=require("../assets/oracle-universe.js"),R3=require("../assets/oracle-sales.js");
test("R3 unified identity registry reconciles every imported row and excludes false identities from company count",()=>{
 const before=JSON.stringify([first,second,canonical]),u=U.registry(first,second,canonical);
 assert.equal(u.rawCount,1292);assert.equal(u.records.length,canonical.length+u.imported);assert.equal(u.imported+u.exceptions.length,1292);assert.equal(new Set(u.records.map(r=>r.id)).size,u.records.length);
 assert.equal(u.records.reduce((n,r)=>n+r.sourceRows.length,0)+u.unresolved.length,1292);
 assert(u.records.filter(r=>r.kind==="Qualification pending").every(r=>r.imported&&!r.seed));
 assert.equal(U.search(u,"","CRM dossier").length,canonical.length);assert.equal(U.search(u,"","Qualification pending").length,u.imported);assert.equal(JSON.stringify([first,second,canonical]),before);
});
test("R3 lifecycle uses linked evidence, exact action identity and suppression, without advancing CRM",()=>{
 const c={id:"a",n:"Fixture"},now="2026-12-17",m={id:"m",cid:"a",status:"Held",date:now,purpose:"Discovery",person:"Buyer"},r={id:"r",cid:"a",meetingId:"m",status:"Customer confirmed",evidence:"Confirmed minutes",description:"ERP change"},o={id:"o",cid:"a",requirementId:"r",stage:"Discovery",next:"Review scope",nextDue:now};
 const ctx={meetings:[m],requirements:[r],opportunities:[o],actions:[{id:"a1",cid:"a",meetingId:"m",status:"Open",due:now,description:"Review",owner:"Consultant"}],plans:[{cid:"a",key:"a::buyer",person:"Buyer",status:"Active",due:now}]};
 const before=JSON.stringify(ctx);let x=R3.project(c,ctx,now);assert.equal(x.stage,"Discovery opportunity");assert.equal(x.unlinked.length,0);assert(x.due.some(a=>a.id==="m")&&x.due.some(a=>a.id==="o"));
 assert.equal(R3.project(c,{...ctx,opportunities:[]},now).unlinked.length,1);assert.equal(R3.project(c,{...ctx,qualified:["o"]},now).stage,"Qualified opportunity");
 assert.equal(R3.project(c,{...ctx,eligible:false},now).actions.length,0);assert.equal(R3.project(c,{...ctx,suppressed:[{cid:"a",person:"*"}]},now).stage,"Review only");
 assert.equal(R3.project(c,{requirements:[r]},now).confirmed.length,0);assert.equal(JSON.stringify(ctx),before);
});

const R4=require("../assets/oracle-deals.js");
test("R4 actual-data reconciliation quarantines unsupported source identities and preserves aliases",()=>{
 const u=U.registry(first,second,canonical);
 assert.equal(u.records.length,1318);assert.equal(u.imported,1268);assert.equal(u.exceptions.length,24);
 for(const id of ["E14-0329","E14-0334","E14-0337","E14-0350","E14-0359"])assert(u.exceptions.some(x=>x["Account ID"]===id));
 assert(u.records.some(r=>r.name==="Gymshark"&&r.imported.foundation.originalName==="Online Apparel Firm Gymshark"));
 const lf=u.records.find(r=>r.name==="Lfplaza Group");assert.equal(lf.sourceRows.length,2);assert(lf.sourceRows.some(r=>r["Account ID"]==="E14-0740"));
 assert.equal(u.records.reduce((n,r)=>n+r.sourceRows.length,0)+u.unresolved.length,1292);
});
test("R4 uses submitted immutable valuation, not draft or double counted estimate; closes with actual collections",()=>{
 const o={id:"o",cid:"c",title:"fixture",value:1500,probability:60,target:"2026-12-29"},p={id:"p",opId:"o",status:"Negotiation",versionId:"v2"},v1={id:"v1",proposalId:"p",number:1,fee:2000,cost:1200},v2={id:"v2",proposalId:"p",number:2,fee:1800,cost:1200},e={proposalId:"p",versionId:"v1",type:"Submit",date:"2026-12-16"},ctx={proposals:[p],versions:[v1,v2],events:[e],receipts:[],milestones:[{opId:"o",status:"Open",due:"2026-12-17"}],qualified:["o"],calculate:v=>({revenue:v.fee,investment:v.cost})};
 const before=JSON.stringify(ctx),a=R4.project(o,ctx,"2026-12-17");assert.equal(a.value,2000);assert.equal(a.versionId,"v1");assert.equal(a.difference,-200);assert.equal(a.overdue.length,1);assert(a.missing.includes("Presales owner / handoff"));assert.equal(JSON.stringify(ctx),before);
 const b=R4.project(o,{...ctx,proposals:[{...p,status:"Won",commitment:{amount:1700}}],receipts:[{proposalId:"p",amount:1000}]}, "2026-12-17");assert.equal(b.closed,true);assert.equal(b.active,false);assert.equal(b.commitment,1700);assert.equal(b.remaining,700);assert.equal(b.difference,-300);
 const c=R4.project({...o,value:null},{...ctx,events:[],proposals:[]}, "2026-12-17");assert.equal(c.value,null);assert.equal(c.basis,"Not valued");
});

const R5=require("../assets/oracle-strategy.js");
test("R5 separates candidate geography and documented coverage using actual canonical data",()=>{
 const u=U.registry(first,second,canonical),accounts=canonical.map(c=>{const r=R1.model(c,{},{},"2026-12-17");return {id:c.id,name:c.n,market:r.market,route:r.relationship==="Documented customer"?"Direct customer":"Partner delivery",eligible:true};}),candidates=u.records.filter(r=>r.kind==="Qualification pending");
 const ctx={accounts,candidates,touches:[],meetings:[],requirements:[],deals:[],proposals:[],receipts:[],events:[]},before=JSON.stringify(ctx),r=R5.project(ctx,"2026-12-01","2027-12-01","2026-12-17");
 assert.equal(r.coverage.dossiers,50);assert.equal(r.coverage.candidates,1268);assert.equal(r.markets.reduce((n,x)=>n+x.candidates,0),1268);assert.equal(r.markets.reduce((n,x)=>n+x.dossiers,0),50);assert.equal(r.activity.contacted,0);assert.equal(r.values.bookings,0);assert.equal(r.concentration.bookings.topShare,null);assert(r.markets.some(m=>m.market==="Geography unverified"&&m.candidates>0));assert.equal(JSON.stringify(ctx),before);
 assert.equal(R5.market("United Arab Emirates"),"UAE");assert.equal(R5.market("Enter the region and industry (for example, North America"),"Geography unverified");assert.equal(R5.market("Europe"),"Region only: Europe");
 const partner=R5.project(ctx,"2026-12-01","2027-12-01","2026-12-17",{route:"Partner delivery"});assert.equal(partner.coverage.dossiers,15);assert.equal(partner.coverage.candidates,null);
});
test("R5 period filters reconcile unique activity, submitted-only estimates, booked concentration and historical collections",()=>{
 const accounts=[{id:"a",name:"Fixture A",market:"USA",route:"Direct customer",eligible:true,tech:{source:"https://example.org"}},{id:"b",name:"Fixture B",market:"UK",route:"Partner delivery",eligible:true,signals:[{recent:true}]}],now="2026-12-17",start="2026-12-01",end="2026-12-31";
 const p1={id:"p1",cid:"a",status:"Won",commitment:{amount:1000,date:"2026-12-03",due:"2026-12-12"}},p2={id:"p2",cid:"b",status:"Won",commitment:{amount:3000,date:"2026-11-01",due:"2026-12-12"}},d1={cid:"a",id:"d1",title:"Fixture opportunity",active:true,target:"2026-12-20",value:2000,probability:50,nextDue:now,next:"Review proposal",missing:["Scope"],overdue:[]},d2={cid:"b",id:"d2",title:"Undated",active:true,value:900,probability:100,target:"",missing:[],overdue:[]};
 const ctx={accounts,candidates:[],touches:[{cid:"a",at:now},{cid:"a",at:now},{cid:"b",at:"2026-11-01"}],meetings:[{cid:"a",id:"m",status:"Held",date:now},{cid:"b",id:"m2",status:"Proposed",date:now}],requirements:[{cid:"a",meetingId:"m",status:"Customer confirmed",evidence:"Minutes"},{cid:"b",meetingId:"m2",status:"Customer confirmed",evidence:"Not held"}],deals:[d1,d2],proposals:[p1,p2],receipts:[{proposalId:"p1",amount:250,date:now},{proposalId:"p2",amount:100,date:now}],events:[{proposalId:"p1",type:"Submit",date:now},{proposalId:"p1",type:"Submit",date:now}]};
 const r=R5.project(ctx,start,end,now);
 assert.deepEqual(r.values,{bookings:1000,cash:350,open:2000,weighted:1000});assert.equal(r.activity.touches,2);assert.equal(r.activity.contacted,1);assert.equal(r.activity.met,1);assert.equal(r.activity.requirements,1);assert.equal(r.activity.submitted,1);assert.equal(r.coverage.engagement,.5);assert.equal(r.unknown.undated,1);assert.equal(r.concentration.bookings.topShare,1);assert.equal(r.priorities[0].id,"a");assert.equal(r.risks.filter(x=>x.kind==="proposal").length,2);
 const uk=R5.project(ctx,start,end,now,{market:"UK"});assert.deepEqual(uk.values,{bookings:0,cash:100,open:0,weighted:0});assert.equal(uk.coverage.dossiers,1);assert.equal(uk.activity.contacted,0);
});

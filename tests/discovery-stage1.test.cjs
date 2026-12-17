const test=require("node:test"),assert=require("node:assert/strict");const fs=require("node:fs"),path=require("node:path");const root=path.resolve(__dirname,"..");require("../assets/discovery.js");const read=n=>JSON.parse(fs.readFileSync(path.join(root,"data",n)));const first=read("discovery-stage1.json"),second=read("discovery-stage2.json"),canonical=read("companies.json"),pack=DFDiscovery.consolidate(first,second,canonical),all=[...pack.accounts,...pack.quarantine];test("all source records preserved exactly once; canonical IDs stay separate",()=>{assert.equal(first.accounts.length,392);assert.equal(second.length,900);assert.equal(pack.rawCount,1292);assert.equal(all.length,1292);assert.equal(new Set(all.map(a=>a["Account ID"])).size,1292);assert.equal(pack.quarantine.filter(a=>a.foundation.reasons.includes("Cross-batch name duplicate")).length,7);assert(pack.quarantine.some(a=>a["Account Name"]==="Picarro"));for(const name of ["Contact Us","Scale Your Multi-Latin Revenue","Why A Government Contractor","Extend","Zip","Opensearch"])assert(pack.quarantine.some(a=>a["Account Name"]===name),name);});test("stage 2 attributes retain evidence and do not invent identity",()=>{const a=all.find(x=>x["Account ID"]==="E14-0393");assert.equal(a["Oracle Evidence URL"],second[0]["Evidence URL"]);assert.equal(a["Commercial Opportunity"],second[0]["Intelligence Signal (why EmphoraSoft can sell now)"]);assert.equal(a["Corporate Website"],"Not publicly verified");assert.equal(a["Headquarters"],"Not publicly verified");assert.equal(a.Country,"Brazil");assert.equal(a["Opportunity Priority"],"P2");assert.equal(a.foundation.originalPriority,"P1");});test("review shortlist and URL safety",()=>{const top=DFDiscovery.shortlist(pack.accounts);assert.equal(top.length,25);assert.equal(new Set(top.map(a=>a["Account ID"])).size,25);assert(top.every(a=>a.Segment==="NetSuite"&&a.foundation.status==="Qualification pending"));assert.equal(DFDiscovery.safeURL("javascript:alert(1)"),"");assert.equal(DFDiscovery.safeURL("https://user:password@example.org"),"");assert.equal(DFDiscovery.safeURL("https://example.org"),"https://example.org/");});test("workspace route is wired",()=>{const html=fs.readFileSync(path.join(root,"index.html"),"utf8");assert(html.includes('data-view="discovery"'));assert(html.indexOf("assets/discovery.js")<html.indexOf("assets/crm.js"));assert(fs.readFileSync(path.join(root,"assets/mission.js"),"utf8").includes('if(S.view==="discovery")return dfDiscoveryRender();'));});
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

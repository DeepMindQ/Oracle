const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
module.exports=async function pagesWorkspaceJourney(browser){
 const root=process.env.GITHUB_WORKSPACE||path.resolve(__dirname,"..");
 const canonical=JSON.parse(fs.readFileSync(path.join(root,"data/companies.json"),"utf8"));
 for(const width of [1440,820,390]){
  const context=await browser.newContext({viewport:{width,height:900}});
  try{
   const page=await context.newPage(),errors=[],violations=[];
   page.on("pageerror",e=>errors.push(e.message));
   page.on("dialog",d=>d.accept());
   await page.route("**/*",async route=>{
    const req=route.request(),u=new URL(req.url());
    if(req.method()!=="GET"||/contact-vault\.json|\/api\/|\/__auth\//.test(u.pathname)){
      violations.push(u.pathname);return route.abort();
    }
    if(u.hostname!=="deepmindq.github.io")return route.abort();
    const file=path.resolve(root,u.pathname.replace(/^\/Oracle\//,"")||"index.html");
    if(file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
    return route.fulfill({status:404,body:"Not found"});
   });
   const ready=async()=>{
    await page.waitForURL("**/Oracle/workspace.html");
    await page.waitForFunction(()=>window.OraclePages?.candidates.size===1274);
    await page.evaluate(()=>OraclePages.load().then(()=>true));
    assert.equal(await page.locator('#cvGate,input[type="password"],#app[inert]').count(),0);
    assert(await page.locator("#app").isVisible());
    assert.doesNotMatch(await page.locator("body").innerText(),/Mission 1400|read.only demo/i);
   };
   const click=selector=>page.locator(selector).first().evaluate(b=>b.click());
   const fill=(id,value)=>page.locator("#"+id).fill(value);
   try{await page.goto("https://deepmindq.github.io/Oracle/"+(width===820?"demo.html":width===390?"index.html":""));}
   catch(e){if(!/ERR_ABORTED|interrupted|cancelled/i.test(String(e)))throw e;}
   await ready();
   assert.equal(await page.evaluate(()=>S.companies.length),canonical.length);
   await page.evaluate(()=>{S.state.settings.autoBrief=false;});
   const views=await page.locator(".nav-btn[data-view]").evaluateAll(ns=>[...new Set(ns.map(n=>n.dataset.view))]);
   assert.equal(views.length,23);
   for(const view of [...views.filter(v=>v!=="discovery"),"discovery"]){
     await click('.nav-btn[data-view="'+view+'"]');
     assert.equal(await page.evaluate(()=>S.view),view);
     if(view==="discovery")await page.locator("#viewRoot article").first().waitFor();
     assert((await page.locator("#viewRoot").textContent()).trim(),view+" at "+width);
   }
   assert.equal(await page.locator("#viewRoot article").count(),50);
   await page.getByRole("button",{name:"Show shortlist"}).click();
   assert.equal(await page.locator("#viewRoot article").count(),25);
   await click("#viewRoot article .m-name");
   await page.getByRole("button",{name:"Close account"}).click();
   await page.getByRole("button",{name:"Show all discovery"}).click();
   await page.getByRole("searchbox",{name:"Search imported accounts"}).fill("Brasforma");
   assert.equal(await page.locator("#viewRoot article").count(),1);
   await click('#viewRoot article [data-promote="E14-0393"]');
   assert.equal(await page.evaluate(()=>S.drawerId),"E14-0393");
   await fill("ppName","Test contact");await fill("ppTitle","Finance");
   await fill("ppEmail","initial@example.invalid");await click("#addPerson");
   await click('[data-edit-person="0"]');
   await fill("ppEmail","updated@example.invalid");
   await fill("actNote","Call prepared");await click("#addAct");
   assert.equal(await page.locator("#addPerson").textContent(),"Save contact");
   await click("#addPerson");
   await fill("drNotes","Review Oracle scope");await fill("drNext","Arrange meeting");
   await fill("drValue","12500");await fill("drDue","2027-02-02");await click("#saveCrm");
   await page.reload();await ready();
   assert.equal(await page.evaluate(()=>S.companies.length),canonical.length+1);
   const record=await page.evaluate(()=>S.state.companies["E14-0393"]);
   assert.equal(record.people.length,1);assert.equal(record.people[0].email,"updated@example.invalid");
   assert.equal(record.nextAction,"Arrange meeting");assert.equal(record.notes,"Review Oracle scope");
   assert.equal(record.due,"2027-02-02");assert.equal(record.value,12500);
   assert(record.activity.some(a=>a.note==="Call prepared"));
   assert.deepEqual(await page.evaluate(()=>EmphoraSoftIntegrity.errors(S.state,new Set(Object.keys(S.byId)))),[]);
   if(width===1440){
    // Exercise the actual commercial modules against the Pages storage adapter.
    const result=await page.evaluate(()=>{
      const check=(v,l)=>{if(!v)throw Error(l);};const c=S.byId["aa-medical"],person="Acceptance fixture contact",today=fsToday();
      check(osLog(c,person,"Email","Acceptance fixture introduction","Test",today,"intro")==="","outreach");
      const visit={cid:c.id,date:rfDatePlus(today,-1),time:"09:00",duration:45,status:"Confirmed",address:"Test address",purpose:"Acceptance fixture visit",outcome:"Not recorded"};
      check(fsSave(visit)==="","visit");
      const fv=fsVisits()[0];check(fsSave({...fv,status:"Completed",outcome:"Discovery meeting"})==="","visit completion");
      const mv=mtBlank(c,fv),m=mtSave({...mv,date:rfDatePlus(today,-1),status:"Held",attendees:person,notes:"Synthetic meeting notes",outcome:"Requirement discussed"});
      check(m.id,"held meeting");check(mtRequirement(m.id,{description:"Synthetic integration",status:"Customer confirmed",priority:"High",evidence:"Synthetic confirmation"}),"requirement");
      const req=mtItems("requirements")[0];check(mtAction(m.id,{description:"Scope",owner:"Sales",due:today,status:"Open"}),"meeting action");
      const o=opSave(opBlank(c,req));check(o.id,"opportunity");const checks={};for(const k of ["need","authority","timing","offshore","procurement"])checks[k]={status:"Confirmed",evidence:"Synthetic evidence"};
      check(opSave({...pcOp(o.id),stage:"Qualified",decision:"Pursue",checks,next:"Prepare proposal",nextDue:today,target:today,value:2000,probability:50}).id,"qualify");
      const p=pcBlank(pcOp(o.id));for(const [k] of PC_FIELDS)p[k]="Synthetic "+k;p.resources=[{role:"Developer / hours",qty:2,units:10,cost:50,rate:100}];p.fixedFee=2000;p.otherCost=200;
      const pr=pcSave(p);check(pr.id,"proposal");for(const event of ["Approve","Submit","Negotiate"])check(pcTransition(pr.id,event,"Test owner","Synthetic evidence",today)==="",event);
      check(pcTransition(pr.id,"Won","Test owner","Synthetic signed contract",today,2000,today)==="","won");check(pcCollect(pr.id,{amount:1000,date:today,reference:"Test receipt"}),"receipt");
      check(rfSave(today,10000),"forecast settings");const summary=erSummary(today,rfDatePlus(today,89));check(summary.s.commit===2000&&summary.s.cash===1000,"executive reconciliation");
      check(!rfOpen().some(x=>x.id===o.id),"won excluded from open forecast");saveState();return {proposalId:pr.id};
    });
    const backup=await page.evaluate(()=>JSON.parse(localStorage.getItem(LS_KEY)));
    assert.equal(backup.commercial.records[0].id,result.proposalId);
    await page.reload();await ready();
    assert.equal(await page.evaluate(()=>pcStats(pcItems("records")).cash),1000);
    assert.equal(await page.evaluate(()=>S.state.forecast.target),10000);
    assert.deepEqual(await page.evaluate(()=>EmphoraSoftIntegrity.errors(S.state,new Set(Object.keys(S.byId)))),[]);
    console.log("PASS Pages outreach, visit, meeting, opportunity, proposal, won business, receipt and forecast after reload");
   }
   assert.deepEqual(errors,[]);assert.deepEqual(violations,[]);
   console.log("PASS Oracle Pages "+width+"px • 23 workspaces, discovery, account promotion, contact edit, activity and pipeline after reload");
  }finally{await context.close();}
 }
};

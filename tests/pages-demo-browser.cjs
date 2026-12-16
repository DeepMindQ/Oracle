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
   await fill("ppEmail","updated@example.invalid");await click("#addPerson");
   await fill("drNotes","Review Oracle scope");await fill("drNext","Arrange meeting");
   await fill("drValue","12500");await fill("drDue","2027-02-02");await click("#saveCrm");
   await fill("actNote","Call prepared");await click("#addAct");
   await page.reload();await ready();
   assert.equal(await page.evaluate(()=>S.companies.length),canonical.length+1);
   const record=await page.evaluate(()=>S.state.companies["E14-0393"]);
   assert.equal(record.people.length,1);assert.equal(record.people[0].email,"updated@example.invalid");
   assert.equal(record.nextAction,"Arrange meeting");assert.equal(record.notes,"Review Oracle scope");
   assert.equal(record.due,"2027-02-02");assert.equal(record.value,12500);
   assert(record.activity.some(a=>a.note==="Call prepared"));
   assert.deepEqual(await page.evaluate(()=>EmphoraSoftIntegrity.errors(S.state,new Set(Object.keys(S.byId)))),[]);
   assert.deepEqual(errors,[]);assert.deepEqual(violations,[]);
   console.log("PASS Oracle Pages "+width+"px • 23 workspaces, discovery, account promotion, contact edit, activity and pipeline after reload");
  }finally{await context.close();}
 }
};

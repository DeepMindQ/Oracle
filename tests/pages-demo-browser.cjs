const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
module.exports=async function pagesWorkspaceJourney(browser){
 const root=process.env.GITHUB_WORKSPACE||path.resolve(__dirname,"..");
 const canonical=JSON.parse(fs.readFileSync(path.join(root,"data/companies.json"),"utf8"));
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:900}});
  try{
   const page=await context.newPage(),violations=[],errors=[];
   page.on("pageerror",e=>errors.push(String(e)));
   await page.route("**/*",async route=>{
    const u=new URL(route.request().url());if(u.hostname!=="deepmindq.github.io")return route.abort();
    const rel=u.pathname.replace(/^\/Oracle\//,"")||"index.html";
    if(route.request().method()!=="GET"||/contact-vault\.json|^api\/|^__auth\//.test(rel)){violations.push(rel);return route.abort();}
    const file=path.resolve(root,rel);
    if(file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
    return route.fulfill({status:404,body:"Not found"});
   });
   await page.goto("https://deepmindq.github.io/Oracle/");
   await page.locator("#app").waitFor({state:"visible"});
   assert(!page.url().includes("demo.html"));
   assert.equal(await page.locator("#cvGate").isVisible(),false);
   assert.equal(await page.locator("#sharedSync").isVisible(),false);
   assert.match(await page.locator("#sharedStatus").textContent(),/Browser-local CRM/);
   assert.equal(await page.evaluate(()=>S.companies.length),canonical.length);
   assert(await page.locator(".r1-executive").isVisible());
   assert(await page.locator(".r2-executive").isVisible());
   assert(await page.locator(".r3-execution").isVisible());
   await page.locator("[data-u-mode=overview]").getByText("Canonical account identities").waitFor();
   assert.equal(await page.locator("#topbar #sharedStatus,#topbar #verPill,#topbar #briefBtn").count(),0);
   const views=await page.locator("#nav [data-view],#managementNav [data-view]").evaluateAll(ns=>ns.map(n=>n.dataset.view));
   assert(views.length>=22);
   for(const view of views){
    const management=["forecast","executive"].includes(view);
    const button=page.locator((management?"#managementNav":"#nav")+' [data-view="'+view+'"]');
    if(width<700&&!management&&!await page.locator("#app").evaluate(el=>el.classList.contains("m-sidebar-open")))await page.locator("#m-menu").click();
    await button.click();
    await page.waitForFunction(v=>S.view===v,view);
    assert((await page.locator("#viewRoot").innerText()).trim().length>0,view);
    if(view==="research"&&await page.locator("#modalRoot #mClose").isVisible())await page.locator("#modalRoot #mClose").click();
    if(["radar","signals","people","partners","intelligence"].includes(view)){const desk=page.locator("[data-r2-desk]");assert(await desk.isVisible(),view);assert(await desk.locator(".r2-card").count()>0,view);if(view==="radar"){await desk.locator("[data-r2-filter=route]").selectOption("Partner delivery");assert((await desk.locator(".r2-card").allTextContents()).every(t=>t.includes("Partner delivery")));await desk.locator("[data-r2-reset]").click();assert.equal(await desk.locator("[data-r2-filter=route]").inputValue(),"");}}
    if(view==="actions"){const sales=page.locator("[data-r3-sales]");assert(await sales.isVisible());await sales.locator("[data-r3-stage]").selectOption("Research / prospect");assert(await sales.locator(".r2-card").count()>0);await sales.locator("[data-r3-stage]").selectOption("");}
    if(view==="direct"){const u=page.locator("[data-u-mode=directory]");await u.getByText("Canonical account identities").waitFor();await u.locator("[data-u-kind]").selectOption("Qualification pending");const first=u.locator("[data-u-open]").first();assert(await first.count());await first.click();await page.getByRole("dialog",{name:"Canonical research account"}).waitFor();assert.match(await page.locator("#modalRoot").innerText(),/Qualification pending/);await page.locator("#mClose").click();await u.locator("[data-u-reset]").click();const desk=page.locator("[data-r1-desk=market]");assert(await desk.isVisible());const market=canonical[0].oracle.market;await desk.locator("[data-r1-filter=market]").selectOption(market);assert((await desk.locator(".r1-result").count())>0);assert((await desk.locator(".r1-result").allTextContents()).every(t=>t.includes(market)));await desk.locator("[data-r1-reset]").click();assert.equal(await desk.locator("[data-r1-filter=market]").inputValue(),"");}
    if(view==="research"){const desk=page.locator("[data-r1-desk=research]");assert(await desk.isVisible());await desk.locator("[data-r1-filter=gap]").selectOption("hiring");assert((await desk.locator(".r1-result").allTextContents()).every(t=>t.includes("Hiring evidence")));await desk.locator("[data-r1-reset]").click();}
   }
   const discovery=page.locator('#nav [data-view="discovery"]');
   if(width<700&&!await page.locator("#app").evaluate(el=>el.classList.contains("m-sidebar-open")))await page.locator("#m-menu").click();
   await discovery.click();await page.getByRole("heading",{name:"Oracle market discovery"}).waitFor();
   await page.getByRole("button",{name:"Show demo shortlist"}).click();assert.equal(await page.locator("#viewRoot article").count(),25);
   const account=canonical[0];assert(account);
   await page.locator("#search").fill(account.n);
   await page.locator('[data-global-open="'+account.id+'"]').click();
   await page.locator("#drawer.open").waitFor();
   assert(await page.locator(".r3-account").isVisible());assert(await page.locator(".r1-account").isVisible());assert(await page.locator(".r2-account").isVisible());assert((await page.locator(".r2-account").innerText()).includes(account.note.replace(/^Discovery hypothesis:\s*/i,"")));assert((await page.locator(".r1-account").innerText()).includes("Oracle product / practice"));
   await page.locator("#drNotes").fill("Oracle local acceptance note");
   await page.locator("#saveCrm").click();
   assert.match(await page.evaluate(id=>JSON.stringify(S.state.companies[id]),account.id),/Oracle local acceptance note/);
   await page.reload();await page.locator("#app").waitFor({state:"visible"});
   assert.match(await page.evaluate(id=>JSON.stringify(S.state.companies[id]),account.id),/Oracle local acceptance note/);
   await page.locator("#search").fill("");
   if(width<700&&!await page.locator("#app").evaluate(el=>el.classList.contains("m-sidebar-open")))await page.locator("#m-menu").click();
   await page.locator('#nav [data-view="radar"]').click();await page.locator("[data-r2-desk=radar] [data-r2-draft]").first().click();await page.locator("#os-body").waitFor();assert.match(await page.locator("#os-body").inputValue(),/not assuming an active requirement/);assert.equal(await page.evaluate(()=>osArr("touches").length),0);
   assert.deepEqual(violations,[]);assert.deepEqual(errors,[]);
   console.log("PASS Pages functional workspace "+width+"px: all modules, discovery, local CRM save/reload, no shared authentication or vault calls");
  }finally{await context.close();}
 }
};



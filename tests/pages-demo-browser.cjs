const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
module.exports=async function pagesDemoJourney(browser){
 const root=process.env.GITHUB_WORKSPACE||path.resolve(__dirname,"..");
 const canonical=JSON.parse(fs.readFileSync(path.join(root,"data/companies.json"),"utf8"));
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:900}});
  try{
   const page=await context.newPage(),requests=[],violations=[];
   await page.addInitScript(()=>{for(const key of ["getItem","setItem","removeItem","clear"]){const original=Storage.prototype[key];Storage.prototype[key]=function(...args){window.__demoStorageCalls=(window.__demoStorageCalls||0)+1;return original.apply(this,args);};}});
   await page.route("**/*",async route=>{
    const u=new URL(route.request().url());if(u.hostname!=="deepmindq.github.io")return route.abort();
    const rel=u.pathname.replace(/^\/Oracle\//,"")||"index.html";requests.push(rel);
    if(route.request().method()!=="GET"||/contact-vault\.json|\/api\/|\/__auth\//.test(rel)){violations.push(rel);return route.abort();}
    const file=path.resolve(root,rel);
    if(file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return route.fulfill({path:file});
    return route.fulfill({status:404,body:"Not found"});
   });
   try{await page.goto("https://deepmindq.github.io/Oracle/");}catch(e){if(!/ERR_ABORTED|interrupted|cancelled/i.test(String(e)))throw e;}
   await page.waitForURL("**/Oracle/demo.html");
   await page.getByRole("heading",{name:"Global Oracle Growth Intelligence"}).waitFor();
   if(width<700)await page.getByRole("button",{name:"Toggle navigation"}).click();
   await page.locator('#nav [data-view="discovery"]').click();
   await page.locator('#viewRoot #pd-q').waitFor();
   assert.equal(await page.locator("#cvGate,#importFile,#sharedSync").count(),0);
   await page.getByRole("button",{name:"Show demo shortlist"}).click();
   assert.equal(await page.locator("#viewRoot article").count(),25);
   await page.locator("#viewRoot article button").first().click();
   await page.getByRole("dialog").getByRole("button",{name:"Close",exact:true}).waitFor();
   assert.equal(await page.getByText("Full source record").count(),0);
   assert.equal(await page.getByText("Named Decision Maker:").count(),0);
   await page.getByRole("dialog").getByRole("button",{name:"Close",exact:true}).click();
   await page.getByRole("button",{name:"Show all discovery"}).click();
   await page.locator("#pd-q").fill("Brasforma");
   assert.equal(await page.locator("#viewRoot article").count(),1);
   if(width<700)await page.getByRole("button",{name:"Toggle navigation"}).click();
   await page.locator('#nav [data-view="direct"]').click();
   await page.locator('#nav [data-view="direct"][aria-current="page"]').waitFor({state:"attached"});
   while(await page.locator("#matches [data-more]").count())await page.locator("#matches [data-more]").click();
   assert.equal(await page.locator("#viewRoot article").count(),canonical.length);
   assert.equal(await page.evaluate(()=>window.__demoStorageCalls||0),0);
   assert.deepEqual(violations,[]);
   assert(requests.includes("assets/pages-market.json"));
   assert(!requests.some(p=>/^data\/.*\.json$/.test(p)),"Demo must not fetch raw sources");
   console.log("PASS Pages read-only demo "+width+"px: redirect, 25 review candidates, search, detail privacy, canonical universe, no vault or CRM calls/storage");
  }finally{await context.close();}
 }
};

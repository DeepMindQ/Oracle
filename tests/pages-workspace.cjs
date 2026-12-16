/* Run against checked-in Pages assets in an isolated, offline browser context. */
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const base="https://deepmindq.github.io/Oracle/";
const allowed=new Set(["demo.html","assets/pages-demo.js","assets/styles.css","assets/favicon.svg",
  "assets/pages-demo.css","assets/pages-market.json","assets/discovery.js"]);

module.exports=async function testPages(browser,viewport){
  const context=await browser.newContext({viewport});
  const page=await context.newPage();
  const errors=[],blocked=[],requests=[];
  page.setDefaultTimeout(7000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(e.type()==="error")errors.push(e.text());});
  await context.route("**/*",route=>{
    const request=route.request(),u=new URL(request.url());
    if(u.hostname==="fonts.googleapis.com")return route.fulfill({body:"",contentType:"text/css"});
    const rel=u.pathname.slice("/Oracle/".length);
    if(!request.url().startsWith(base)||request.method()!=="GET"||!allowed.has(rel)){
      blocked.push(request.method()+" "+rel);
      return route.abort();
    }
    requests.push(rel);
    return route.fulfill({path:path.resolve(__dirname,"..",rel)});
  });
  const el=s=>page.locator(s);
  const click=s=>el(s).first().click();
  const text=s=>el(s).innerText();
  const ready=async id=>el('[data-view="'+id+'"][aria-current="page"]').waitFor({state:"attached"});
  async function go(id){
    if(viewport.width<=700&&await el('#nav [data-view="'+id+'"]').count())await click("#m-menu");
    await click('[data-view="'+id+'"]');
    await ready(id);
  }
  try{
    await page.goto(base+"demo.html");
    await el(".gr-hero").waitFor();
    assert.equal(await el('input[type=password],input[type=file],form').count(),0);
    assert(requests.includes("assets/pages-market.json"));
    const ids=await el("[data-view]").evaluateAll(nodes=>nodes.map(n=>n.dataset.view));
    assert.equal(new Set(ids).size,23);
    for(const id of ids){
      await go(id);
      const content=await text("#viewRoot");
      assert(content.length>100&&!content.includes("undefined"),"Missing content in "+id);
      const overflow=await el("#viewRoot").evaluate(x=>x.scrollWidth-x.clientWidth);
      assert(overflow<=2,id+" overflow "+overflow+"px at "+viewport.width);
      assert.deepEqual(errors,[],id+" console errors: "+errors.join(", "));
    }
    if(viewport.width<=700)await click("#m-menu");
    assert(await el("#sidebar").evaluate(n=>n.scrollWidth<=n.clientWidth+2),"Sidebar overflow");
    if(viewport.width<=700)await click("#m-menu");
    await go("discovery");
    await click("[data-short]");
    assert.match(await text("#matches [role=status]"),/^25 matching/);
    await click("[data-short]");
    await page.selectOption("#pd-family","NetSuite");
    assert.match(await text("#matches [role=status]"),/^888 matching/);
    await click("[data-more]");
    assert.equal(await el("#matches .m-item").count(),60);
    await go("partners");
    assert.match(await text("#matches [role=status]"),/^15 matching/);
    await click("[data-pick]");
    await el("[data-pick]").nth(1).click();
    await click("[data-comparison]");
    assert.equal(await el("#profile th").count(),3);
    await page.keyboard.press("Escape");
    await page.fill("#search","AA Medical");
    await click(".gs-result");
    assert.equal(await text("#profile-title"),"AA Medical");
    for(const tab of ["Evidence","Buyer roles","Commercial entry","Research gaps"]){
      await click('[data-profile="'+tab+'"]');
      assert((await text("#profile")).length>200);
    }
    await click("#profile [data-draft]");
    await ready("outreach");
    assert.equal(await el("#recipient").inputValue(),"aa-medical");
    await page.selectOption("#channel","LinkedIn");
    assert.match(await text(".pd-copy"),/AA Medical/);
    await go("actions");
    await click('[data-review="Cedar"]');
    await ready("commercial");
    assert.equal(await el("#sample").inputValue(),"Cedar");
    await go("field");
    await page.selectOption("#territory","Riyadh");
    assert.equal(await el("#visits tbody tr").count(),1);
    await go("pipeline");
    await click('[data-deal="Cedar"]');
    for(const target of ["meetings","opportunities","commercial"]){
      await click((target==="meetings"?"#profile":"#viewRoot")+' [data-go="'+target+'"]');
      await ready(target);
      assert.equal(await el("#sample").inputValue(),"Cedar");
    }
    await page.goBack();
    await ready("opportunities");
    await go("forecast");
    assert.match(await text("#viewRoot"),/\$67,200/);
    await page.selectOption("#days","30");
    assert.match(await text("#viewRoot"),/\$36,000/);
    const [download]=await Promise.all([page.waitForEvent("download"),click("[data-report]")]);
    const csv=fs.readFileSync(await download.path(),"utf8");
    assert(csv.includes("Fictional examples only")&&csv.endsWith("48000,,36000,30000,12000,18000"));
    assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
    assert.deepEqual(errors,[]);
    assert.deepEqual(blocked,[]);
    console.log("PASS Pages demo: 23 views at "+viewport.width+"px, public-only requests, profiles, comparison, outreach, sample sales flow and report");
  }catch(e){console.error("Pages test",viewport.width,errors,blocked);throw e;}
  finally{await context.close();}
};

/* Verify the empty initial workspace in a real browser, using an intercepted synthetic empty vault. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {randomBytes,pbkdf2Sync,createCipheriv}=require('node:crypto');
const {gzipSync}=require('node:zlib');
const format='oracle-intel-contact-vault-v2',password='synthetic-empty-workspace-test-only',salt=randomBytes(16),iv=randomBytes(12),iterations=1000000;
const c=createCipheriv('aes-256-gcm',pbkdf2Sync(password,salt,iterations,32,'sha256'),iv);c.setAAD(Buffer.from(format));
const ciphertext=Buffer.concat([c.update(gzipSync(JSON.stringify({format:'oracle-intel-private-contacts-v1',country:'United Arab Emirates',contacts:[]}))),c.final(),c.getAuthTag()]);
const vault={format,algorithm:'AES-256-GCM',encoding:'gzip+base64url',kdf:'PBKDF2-HMAC-SHA256',iterations,salt:salt.toString('base64url'),iv:iv.toString('base64url'),ciphertext:ciphertext.toString('base64url')};
const base=process.env.P1_BASE_URL||'http://127.0.0.1:8765';
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.P1_CHROMIUM_EXECUTABLE?{executablePath:process.env.P1_CHROMIUM_EXECUTABLE}: {})});
 try{
  for(const viewport of [{width:1440,height:900},{width:820,height:1180},{width:390,height:844}]){
   const context=await browser.newContext({viewport});
   try{
    await context.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    await context.route('**/data/oracle-intel-contact-vault.json?*',r=>r.fulfill({json:vault}));
    const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(base+'/',{waitUntil:'domcontentloaded'});
    await page.locator('#cvGate').waitFor({state:'visible'});
    assert(!(await page.locator('#app').isVisible()));
    await page.locator('#cvCode').fill(password);await page.locator('#cvSubmit').click();
    await page.locator('#app').waitFor({state:'visible'});
    assert.equal(await page.evaluate(()=>S.companies.length),0);
    assert.equal(await page.locator('.es-mission-plan').count(),0);assert.equal(await page.locator('.r1-executive .gr-metrics strong').allTextContents().then(a=>a.join(',')),'0,0,0,0');
    assert.equal(await page.title(),'EmphoraSoft | Global Oracle Growth Intelligence');
    assert(await page.locator('#sidebar .es-brand-mark img').evaluate(img=>img.complete&&img.naturalWidth>0),'local brand asset loaded');
    assert.equal(await page.evaluate(()=>Object.keys(S.state.companies).length),0);
    const views=await page.locator('.nav-btn[data-view]').evaluateAll(ns=>[...new Set(ns.map(n=>n.dataset.view))]);
    for(const view of views){
     await page.evaluate(v=>{const b=document.querySelector('.nav-btn[data-view="'+v+'"]');b.click();},view);
     await page.waitForFunction(v=>S.view===v,view,{timeout:5000});
     assert((await page.locator('#viewRoot').textContent()).trim().length>0,'Empty view: '+view);
    }
    assert.deepEqual(errors,[],'Browser errors at '+viewport.width);
    console.log('PASS empty workspace: '+views.length+' views at '+viewport.width+'×'+viewport.height+'; no application JS errors');
   } finally{await context.close();}
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

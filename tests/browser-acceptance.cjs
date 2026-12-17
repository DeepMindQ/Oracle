const assert=require("node:assert/strict");
const engines=require("playwright"),engine=process.env.P1_BROWSER||"chromium";
const fs=require("node:fs");
const canonical=JSON.parse(fs.readFileSync("data/companies.json","utf8"));
const baseline=JSON.parse(fs.readFileSync("data/mission-baseline.json","utf8")).ids;
const {randomBytes,pbkdf2Sync,createCipheriv}=require("node:crypto"),{gzipSync}=require("node:zlib");
const PASSWORD="synthetic-browser-fixture-only",format="oracle-intel-contact-vault-v2",salt=randomBytes(16),iv=randomBytes(12),iterations=1000000;
const fixture={format:"oracle-intel-private-contacts-v1",country:"United Arab Emirates",contacts:[{cid:"synthetic-account-08",name:"Vault acceptance fixture",title:"Synthetic role",email:"vault-fixture@example.test",phone:"123",linkedin:"https://www.linkedin.com/in/synthetic-fixture/",source:"test",match:"test",route:"test",roleStatus:"unverified",roleSource:"",country:"United Arab Emirates"}]};
const cipher=createCipheriv("aes-256-gcm",pbkdf2Sync(PASSWORD,salt,iterations,32,"sha256"),iv);cipher.setAAD(Buffer.from(format));
const ciphertext=Buffer.concat([cipher.update(gzipSync(JSON.stringify(fixture))),cipher.final(),cipher.getAuthTag()]);
const vault={format,algorithm:"AES-256-GCM",encoding:"gzip+base64url",kdf:"PBKDF2-HMAC-SHA256",iterations,salt:salt.toString("base64url"),iv:iv.toString("base64url"),ciphertext:ciphertext.toString("base64url")};
async function signIn(page,wrong=false){
 await page.locator("#cvGate").waitFor({state:"visible"});
 assert(!(await page.locator("#app").isVisible()),"entire workspace hidden before login");
 assert(await page.locator("#app").evaluate(x=>x.inert),"workspace inert");
 if(wrong){await page.locator("#cvCode").fill("wrong-test-password");await page.locator("#cvSubmit").click();await page.locator("#cvMessage").filter({hasText:"Unable to sign in"}).waitFor();assert(!(await page.locator("#app").isVisible()),"wrong password rejected");}
 await page.locator("#cvCode").fill(PASSWORD);await page.locator("#cvSubmit").click();
 await page.locator("#app").waitFor({state:"visible"});assert(!(await page.locator("#cvGate").isVisible()),"single sign-in");
}
async function dailyJourney(page){
 const fill=(id,v)=>page.locator("#"+id).fill(String(v)),pick=(id,v)=>page.locator("#"+id).selectOption(v),click=id=>page.locator("#"+id).click(),wait=(fn,arg)=>page.waitForFunction(fn,arg);
 const today=await page.evaluate(()=>fsToday()),yesterday=await page.evaluate(()=>rfDatePlus(fsToday(),-1));
 const nav=async v=>{await page.locator('#nav [data-view="'+v+'"]').click();await wait(v=>S.view===v,v);};
 await nav("table");await fill("search","Synthetic Account 08");await page.locator('[data-global-open="synthetic-account-08"]').click();
 await page.locator("#drawer.open .dr-overview").waitFor({state:"visible"});
 await page.locator('#drawer .dr-jump [data-dr-jump="followup"]').click();
 await fill("drNext","UX08 synthetic follow-up");await fill("drDue",today);await fill("drNotes","Synthetic acceptance note");await click("saveCrm");
 await wait(()=>S.state.companies["synthetic-account-08"]?.nextAction==="UX08 synthetic follow-up");
 assert((await page.locator("#drawer .dr-overview").textContent()).includes("UX08 synthetic follow-up"),"working brief refresh after save");
 await page.locator('#drawer .dr-jump [data-dr-jump="activity"]').click();await fill("actNote","UX08 synthetic interaction");await click("addAct");
 await wait(()=>S.state.companies["synthetic-account-08"].activity.some(x=>x.note==="UX08 synthetic interaction"));
 await page.locator("#drClose").click();await fill("search","");await page.locator("#globalSearchResults").waitFor({state:"hidden"});
 await nav("mission");assert((await page.locator(".gr-action-list").textContent()).includes("UX08 synthetic follow-up"),"P1.11 mission reflects recorded due work");const missionIds=await page.locator("[data-growth-account]").evaluateAll(ns=>ns.map(n=>n.dataset.growthAccount));assert.deepEqual(missionIds,await page.evaluate(()=>grRows().slice(0,6).map(x=>x.c.id)),"mission ranked shortlist");assert(await page.locator("[data-growth-account]").evaluateAll(ns=>ns.every(n=>n.querySelector(".gr-sources a")&&n.textContent.includes("not confirmed demand"))),"mission evidence and qualification caveat");
 await nav("today");assert((await page.locator(".gr-action-list").textContent()).includes("UX08 synthetic follow-up"),"P1.12 today due work");const review=page.locator('.gr-action').filter({hasText:"UX08 synthetic follow-up"}).getByRole("button",{name:"Review"});await review.click();await wait(()=>S.drawerId==="synthetic-account-08");await click("drClose");
 await nav("radar");assert(await page.locator("#viewRoot").getByRole("heading",{name:/Confirmed quick wins/}).isVisible(),"P1.13 quick wins distinguished");const radarIds=await page.locator(".m-item [data-cmpsel]").evaluateAll(ns=>ns.map(n=>n.dataset.cmpsel));assert(await page.evaluate(ids=>ids.every(id=>mPriority(S.byId[id])&&!!bsLead(S.byId[id])&&!mQ(S.byId[id]).quick),radarIds),"radar discovery eligibility");
 await nav("signals");const signalIds=await page.locator(".m-item [data-cmpsel]").evaluateAll(ns=>ns.map(n=>n.dataset.cmpsel));assert(await page.evaluate(ids=>ids.length>0&&ids.every(id=>mProspect(S.byId[id])&&bsItems(S.byId[id]).length),signalIds),"P1.16 signals have evidence");
 await nav("partners");const partnerIds=await page.locator(".m-item [data-cmpsel]").evaluateAll(ns=>ns.map(n=>n.dataset.cmpsel));assert(await page.evaluate(ids=>ids.length>0&&ids.every(id=>{const c=S.byId[id],q=mQ(c);return mProspect(c)&&(q.route==="partner"||q.route==="research"&&q.segment==="IT partnership");}),partnerIds),"P1.20 partner route eligibility");
 await nav("people");const peopleIds=await page.locator(".m-item [data-cmpsel]").evaluateAll(ns=>ns.map(n=>n.dataset.cmpsel));assert(await page.evaluate(ids=>ids.length>0&&ids.every(id=>mProspect(S.byId[id])&&exPeople(S.byId[id]).length),peopleIds),"P1.19 decision maker coverage");
 await nav("research");const researchBefore=await page.evaluate(()=>JSON.stringify(S.companies.map(c=>[c.id,c.signals])));await nav("archive");const archivedIds=await page.locator(".m-item [data-cmpsel]").evaluateAll(ns=>ns.map(n=>n.dataset.cmpsel));assert(await page.evaluate(ids=>ids.every(id=>mQ(S.byId[id]).route==="archive"),archivedIds),"P1.30 archive route");assert.equal(await page.locator(".m-item [data-log],.m-item [data-os-open]").count(),0,"archive read only");await nav("table");assert(await page.evaluate(()=>S.companies.length)===canonical.length,"all records retained");await nav("match");assert.equal(await page.evaluate(()=>JSON.stringify(S.companies.map(c=>[c.id,c.signals]))),researchBefore,"P1.29 research and signals preserved across views");
 console.log("PASS P1.11-20 and P1.29-30 commercial priority, eligibility, evidence and historical outcomes");
 await nav("field");await pick("fs-company","synthetic-account-08");await fill("fs-vdate",yesterday);await fill("fs-time","10:00");await fill("fs-duration",10);await click("fs-save");assert.equal(await page.evaluate(()=>fsVisits().length),0,"invalid duration rejected");await fill("fs-duration",30);await pick("fs-status","Confirmed");await fill("fs-address","");await click("fs-save");assert.equal(await page.evaluate(()=>fsVisits().length),0,"confirmation requires address");await fill("fs-address","Synthetic office");await fill("fs-purpose","P1 visit fixture");await click("fs-save");await wait(()=>fsVisits().length===1);const visit=await page.evaluate(()=>fsVisits()[0].id);await page.locator('[data-fs-edit="'+visit+'"]').first().click();await pick("fs-status","Completed");await pick("fs-outcome","Discovery meeting");await click("fs-save");await wait(()=>fsVisits()[0].status==="Completed");assert.equal(await page.evaluate(()=>fsVisits().length),1,"visit edit does not duplicate");
 await nav("actions");assert((await page.locator("#viewRoot").textContent()).includes("UX08 synthetic follow-up"),"follow-up visible in actions");
 await page.locator('#viewRoot [data-open="synthetic-account-08"]').first().click();
 await click("prepBtn");await page.locator(".eng-prep").waitFor({state:"visible"});
 await page.locator(".eng-prep").getByRole("button",{name:"Prepare outreach",exact:true}).click();await wait(()=>S.view==="outreach");
 assert.equal(await page.locator("#os-company").inputValue(),"synthetic-account-08","account context passed to outreach");
 await click("os-generate");assert((await page.locator("#os-body").inputValue()).trim().length>0,"outreach generated");await fill("os-subject","UX08 synthetic introduction");await fill("os-body","UX08 synthetic outreach fixture — never sent.");await click("os-save");
 await page.evaluate(()=>{Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async t=>{window.__p1Copied=t;}}});});await click("os-copy");assert.equal(await page.evaluate(()=>window.__p1Copied),await page.locator("#os-body").inputValue(),"outreach clipboard exact draft");await click("os-log");await wait(()=>osArr("touches").some(x=>x.cid==="synthetic-account-08"&&x.body.includes("UX08 synthetic outreach")));
 const count=await page.evaluate(()=>osArr("touches").length);await click("os-log");assert.equal(await page.evaluate(()=>osArr("touches").length),count,"duplicate outreach blocked");
 await fill("os-due",today);await click("os-plan");await wait(()=>osArr("plans").some(x=>x.cid==="synthetic-account-08"&&x.status==="Active"));await pick("os-stage","In discussion");await fill("os-relnotes","Synthetic relationship");await click("os-rel");assert(await page.evaluate(()=>osArr("relationships").some(x=>x.cid==="synthetic-account-08"&&x.stage==="In discussion")),"P1.22 relationship recorded");const touch=await page.evaluate(()=>osArr("touches").find(x=>x.cid==="synthetic-account-08").id);const response=page.locator('[data-os-response="'+touch+'"]');await response.locator("..").locator("summary").click();await pick("os-out-"+touch,"Meeting agreed");await fill("os-rdate-"+touch,today);await fill("os-notes-"+touch,"Synthetic reply");await response.click();await wait(id=>osArr("touches").some(x=>x.id===id&&x.outcome==="Meeting agreed"),touch);assert(await page.evaluate(()=>osArr("plans").some(x=>x.cid==="synthetic-account-08"&&x.status==="Review response")),"response pauses sequence");
 await nav("actions");const responseCard=page.locator("[data-r3-sales] .r2-card").filter({hasText:"Synthetic Account 08"});assert((await responseCard.innerText()).includes("Response / meeting agreed"));await responseCard.locator("[data-r3-meeting]").click();await wait(()=>S.view==="meetings");assert.equal(await page.locator("#mt-company").inputValue(),"synthetic-account-08");await nav("today");const outreachReview=page.locator(".gr-action").filter({hasText:"Outreach follow-up"});assert.equal(await outreachReview.count(),0,"responded outreach removed from due queue");await nav("outreach");await pick("os-company","synthetic-account-08");
 await page.locator('.eng-context [data-mt-open="synthetic-account-08"]').click();await wait(()=>S.view==="meetings");assert.equal(await page.locator("#mt-company").inputValue(),"synthetic-account-08");
 await click("mt-generate");assert((await page.locator("#mt-agenda").inputValue()).trim().length>0,"meeting agenda generated");await fill("mt-date",yesterday);await pick("mt-status","Held");await fill("mt-person","UX08 fixture contact");await fill("mt-attendees","UX08 fixture contact");await fill("mt-notes","Synthetic meeting notes");await pick("mt-outcome","Requirement discussed");await click("mt-save");
 await wait(()=>mtItems("records").some(x=>x.cid==="synthetic-account-08"&&x.status==="Held"));
 await fill("mt-notes","P1 unsaved meeting fixture");await page.evaluate(()=>{window.__p1Confirm=window.confirm;window.confirm=()=>false;});try{await click("mt-follow");assert.equal(await page.locator("#mt-notes").inputValue(),"P1 unsaved meeting fixture","cancel follow-up regeneration retains meeting edits");}finally{await page.evaluate(()=>{window.confirm=window.__p1Confirm;delete window.__p1Confirm;});}await fill("mt-notes","Synthetic meeting notes");await click("mt-save");
 await fill("mt-ad-new","P1 action fixture");await page.evaluate(()=>{window.__p1Confirm=window.confirm;window.confirm=()=>false;});try{await page.locator('#nav [data-view="today"]').click();assert.equal(await page.evaluate(()=>S.view),"meetings","cancel navigation retains child form");assert.equal(await page.locator("#mt-ad-new").inputValue(),"P1 action fixture");assert.equal(await page.evaluate(()=>mtItems("actions").length),0,"cancel does not persist child action");}finally{await page.evaluate(()=>{window.confirm=window.__p1Confirm;delete window.__p1Confirm;});}await fill("mt-ao-new","");await page.locator('[data-mt-action="new"]').click();assert.equal(await page.evaluate(()=>mtItems("actions").length),0,"meeting action requires owner");await fill("mt-ao-new","Fixture owner");await fill("mt-au-new",today);await page.locator('[data-mt-action="new"]').click();await wait(()=>mtItems("actions").length===1);assert((await page.locator("#mt-minutes").inputValue()).includes("P1 action fixture"),"action appears in minutes");
 const actionId=await page.evaluate(()=>mtItems("actions")[0].id);await page.locator('[data-mt-action="'+actionId+'"]').locator("..").locator("summary").click();await pick("mt-as-"+actionId,"Completed");await page.locator('[data-mt-action="'+actionId+'"]').click();await wait(()=>mtItems("actions").some(x=>x.status==="Completed"));assert(!(await page.evaluate(()=>grActions().some(x=>x.title==="Meeting action"&&x.detail.includes("P1 action fixture")))),"P1.24 completed action removed from daily queue");
 await fill("mt-rd-new","UX08 synthetic integration requirement");await pick("mt-rs-new","Customer confirmed");await pick("mt-rp-new","High");
 await page.locator('[data-mt-req="new"]').click();assert.equal(await page.evaluate(()=>mtItems("requirements").length),0,"confirmation without evidence rejected");
 await fill("mt-re-new","Synthetic confirmation evidence");await page.locator('[data-mt-req="new"]').click();await wait(()=>mtItems("requirements").length===1);
 const req=await page.evaluate(()=>mtItems("requirements")[0].id);assert(await page.locator('[data-op-req="'+req+'"]').isVisible(),"saved requirement remains expanded");await page.locator('[data-op-req="'+req+'"]').click();await wait(()=>S.view==="opportunities");
 assert.equal(await page.locator("#op-company").inputValue(),"synthetic-account-08");await pick("op-stage","Qualified");await pick("op-decision","Pursue");await click("op-save");assert.equal(await page.evaluate(()=>opItems("records").length),0,"qualification without gates blocked");
 for(const k of ["need","authority","timing","offshore","procurement"]){await pick("op-c-"+k,"Confirmed");await fill("op-e-"+k,"Synthetic documented evidence");}
 await fill("op-valueBasis","Synthetic scope estimate");await fill("op-probabilityBasis","Synthetic sponsor evidence");await fill("op-value","2000");await fill("op-probability","50");await fill("op-target",today);await fill("op-next","Prepare proposal");await fill("op-nextDue",today);await click("op-save");await wait(()=>opItems("records").some(opQualified));
 assert(await page.evaluate(()=>r3SalesDesk("worklist").includes("Qualified opportunity")));
 await fill("op-sn-new","Fixture stakeholder");await pick("op-ss-new","Confirmed");await page.locator('[data-op-stake="new"]').click();assert.equal(await page.evaluate(()=>opItems("stakeholders").length),0,"stakeholder evidence required");await fill("op-se-new","Synthetic stakeholder evidence");await page.locator('[data-op-stake="new"]').click();await wait(()=>opItems("stakeholders").length===1);await fill("op-md-new","Fixture milestone");await fill("op-mo-new","Fixture owner");await fill("op-mu-new",today);await page.locator('[data-op-milestone="new"]').click();await wait(()=>opItems("milestones").length===1);
 const op=await page.evaluate(()=>opItems("records")[0].id);assert.equal(await page.locator('[data-pc-op="'+op+'"]').count(),1,"existing proposal action remains unique");await page.locator('[data-r4-prepare="'+op+'"]').click();await wait(()=>S.view==="commercial");
 for(const k of ["title","summary","trace","solution","scope","deliverables","assumptions","terms"])await fill("pc-"+k,"Synthetic "+k);
 for(const [k,v] of Object.entries({role:"Developer / hours",qty:2,units:10,cost:50,rate:100}))await fill("pc-r-0-"+k,v);
 await click("pc-add");assert.equal(await page.locator("#pc-r-1-role").count(),1,"resource row added");await page.locator('[data-pc-remove="1"]').click();assert.equal(await page.locator("#pc-r-1-role").count(),0,"resource row removed");await click("pc-recalc");assert.equal(await page.locator("#pc-r-0-role").inputValue(),"Developer / hours","recalc preserves resource draft");
 await fill("pc-fixedFee",2000);await fill("pc-otherCost",200);
 await fill("pc-title","");await click("pc-save");assert.equal(await page.evaluate(()=>pcItems("records").length),0,"invalid draft creates no record");assert.equal(await page.locator("#pc-fixedFee").inputValue(),"2000","invalid save retains fee");assert.equal(await page.locator("#pc-r-0-role").inputValue(),"Developer / hours","invalid save retains resources");await fill("pc-title","Synthetic title");
 await page.evaluate(()=>{window.__p1SetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===LS_KEY)throw new Error("Synthetic storage failure");return window.__p1SetItem.call(this,k,v);};});
 let failedId;try{await click("pc-save");await page.locator("#storageWarn").waitFor();assert.equal(await page.evaluate(()=>STORAGE_OK),false);assert.equal(await page.locator("#pc-title").inputValue(),"Synthetic title");assert.equal(await page.evaluate(()=>workspaceDraftFlags.has("commercial")),true);failedId=await page.evaluate(()=>pcItems("records")[0].id);assert(failedId);assert.equal(await page.evaluate(()=>pcItems("versions").length),1);}finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__p1SetItem;delete window.__p1SetItem;});}
 await click("pc-save");await wait(()=>STORAGE_OK&&pcItems("records").length===1);assert.equal(await page.evaluate(()=>pcItems("records")[0].id),failedId,"retry keeps proposal identity");assert.equal(await page.evaluate(()=>pcItems("versions").length),1,"retry no duplicate version");assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem(LS_KEY)).commercial.records[0].id),failedId,"retry actually persists");assert.equal(await page.locator("#storageWarn").count(),0);console.log("PASS residual P1.05/06/24/26/51 invalid save, storage failure, retry and child-form cancellation");
 await fill("pc-title","P1 unsaved proposal fixture");await pick("pc-event","Approve");await fill("pc-actor","Fixture approver");await fill("pc-evidence","Synthetic approval evidence");await page.evaluate(()=>{window.__p1Confirm=window.confirm;window.confirm=()=>false;});try{await click("pc-event-save");assert.equal(await page.locator("#pc-title").inputValue(),"P1 unsaved proposal fixture","cancel transition retains proposal text");assert.equal(await page.evaluate(()=>pcItems("records")[0].status),"Draft","cancel transition does not change financial state");}finally{await page.evaluate(()=>{window.confirm=window.__p1Confirm;delete window.__p1Confirm;});}await fill("pc-title","Synthetic title");await click("pc-save");
 const firstVersion=await page.evaluate(()=>JSON.stringify(pcItems("versions")[0]));const firstVersionId=await page.evaluate(()=>pcItems("versions")[0].id);
 await pick("pc-event","Approve");await fill("pc-actor","Fixture approver");await fill("pc-evidence","Synthetic initial approval");await fill("pc-date",today);await click("pc-event-save");await wait(()=>pcItems("records")[0].status==="Approved");
 await pick("pc-event","Revise");await fill("pc-actor","Fixture approver");await fill("pc-evidence","Synthetic revision");await fill("pc-date",today);await click("pc-event-save");await wait(()=>pcItems("versions").length===2);assert.equal(await page.evaluate(()=>pcItems("records")[0].status),"Draft","revision reopens draft");await fill("pc-summary","Synthetic revised summary");await click("pc-save");assert.equal(await page.evaluate(id=>JSON.stringify(pcItems("versions").find(v=>v.id===id)),firstVersionId),firstVersion,"approved prior version immutable");assert.equal(await page.evaluate(()=>pcVersion(pcItems("records")[0]).number),2,"new version active");
 for(const [event,status] of [["Approve","Approved"],["Submit","Submitted"],["Negotiate","Negotiation"],["Won","Won"]]){
  await pick("pc-event",event);await fill("pc-actor","Fixture approver");await fill("pc-evidence","Synthetic "+event+" evidence");await fill("pc-date",today);if(event==="Won"){await fill("pc-amount",2000);await fill("pc-due",today);}
  await click("pc-event-save");await wait(status=>pcItems("records")[0].status===status,status);
  if(event==="Submit"){
   const id=await page.evaluate(()=>pcItems("records")[0].id);
   await pick("pc-event","Followup");await fill("pc-actor","Fixture approver");await fill("pc-evidence","Synthetic follow-up");await fill("pc-date",today);await fill("pc-due",today);await click("pc-event-save");await wait(()=>pcItems("records")[0].nextFollowup===fsToday());
   await nav("today");await page.locator('.gr-action [data-pc-edit="'+id+'"]').click();await wait(id=>S.view==="commercial"&&PC.edit===id,id);
   assert.equal(await page.evaluate(()=>pcVersion(pcItems("records").find(r=>r.id===PC.edit)).number),2,"exact active proposal version reopened");
   console.log("PASS residual P1.02/12/26 proposal follow-up opens exact saved proposal");
  }
 }
 await fill("pc-receipt",1000);await fill("pc-receipt-date",today);await fill("pc-receipt-ref","UX08 synthetic receipt");await click("pc-collect");await wait(()=>pcStats(pcItems("records")).cash===1000);
 assert.equal(await page.evaluate(()=>pcItems("records")[0].commitment.versionId),await page.evaluate(()=>pcItems("records")[0].versionId),"commitment links final version");assert.notEqual(await page.evaluate(()=>pcItems("records")[0].versionId),firstVersionId,"commitment not linked to obsolete version");
 await fill("pc-receipt",1);await fill("pc-receipt-date",today);await fill("pc-receipt-ref"," ux08 SYNTHETIC receipt ");await click("pc-collect");assert.equal(await page.evaluate(()=>pcItems("collections").length),1,"case-insensitive duplicate receipt blocked");await fill("pc-receipt",1001);await fill("pc-receipt-date",today);await fill("pc-receipt-ref","Excess fixture");await click("pc-collect");assert.equal(await page.evaluate(()=>pcStats(pcItems("records")).cash),1000,"overcollection blocked");
 await page.locator('.commercial-nav [data-mnav="forecast"]').click();await wait(()=>S.view==="forecast");
 await fill("rf-start",today);await pick("rf-days","180");await click("rf-save");assert.equal(await page.evaluate(()=>S.state.forecast.days),180,"R4 reporting horizon persists");assert.equal(await page.locator("#rf-target").count(),0,"no assumed revenue target");
 const stats=await page.evaluate(()=>{const s=rfStats(RF.start,rfDatePlus(RF.start,89));return [s.commit,s.cash,s.outstanding,s.openValue]});assert.deepEqual(stats,[2000,1000,1000,0],"actual financial reconciliation");
 const forecastDownload=page.waitForEvent("download");await click("rf-export");const forecastFile=await forecastDownload;assert(forecastFile.suggestedFilename().endsWith(".csv"),"forecast CSV download");const forecastCsv=fs.readFileSync(await forecastFile.path(),"utf8");assert(forecastCsv.includes('"Won commitment"')&&forecastCsv.includes('"2000"')&&forecastCsv.includes('"1000"'),"forecast export contains actual transaction values");
 await page.locator('.commercial-nav [data-mnav="executive"]').click();await wait(()=>S.view==="executive");assert.equal(await page.locator("#viewTitle").textContent(),"Commercial Reporting");
 const previousPeriod=await page.evaluate(()=>[ER.start,ER.end]);await fill("er-start",today);await fill("er-end",yesterday);await click("er-period");assert.deepEqual(await page.evaluate(()=>[ER.start,ER.end]),previousPeriod,"invalid reporting dates rejected");await fill("er-start",yesterday);await fill("er-end",today);await click("er-period");const reportStats=await page.evaluate(()=>{const r=erSummary(ER.start,ER.end);return [r.s.commit,r.s.cash,r.activity.touches,r.activity.meetings,r.activity.dueActions]});assert.deepEqual(reportStats,[2000,1000,1,1,0],"P1.28 reporting reconciles actual sales records");const r5=await page.evaluate(()=>{const x=r5Summary(ER.start,ER.end);return [x.values.bookings,x.values.cash,x.activity.contacted,x.activity.met,x.concentration.bookings.topShare]});assert.deepEqual(r5,[2000,1000,1,1,1],"R5 executive commercial reconciliation");assert(await page.locator("[data-r5-strategy]").isVisible(),"R5 strategic workbench visible");await page.locator("[data-r5-filter=market]").selectOption({index:1});assert((await page.locator("#er-text").inputValue()).includes("STRATEGIC MANAGEMENT INTELLIGENCE"),"R5 report contains decision support");await page.locator("[data-r5-reset]").click();assert.equal(await page.locator("[data-r5-filter=market]").inputValue(),"","R5 filter resets");const reportDownload=page.waitForEvent("download");await click("er-download");assert((await reportDownload).suggestedFilename().endsWith(".txt"),"report download");await click("er-copy");assert.equal(await page.evaluate(()=>window.__p1Copied),await page.locator("#er-text").inputValue(),"report clipboard matches");
 await nav("linkedin");const liMore=page.locator("#li-more");if(await liMore.count()){const prior=await page.locator("#viewRoot [data-open]").count();await liMore.click();assert(await page.locator("#viewRoot [data-open]").count()>prior,"LinkedIn pagination");}const liType=await page.locator("#li-type option").evaluateAll(ns=>ns.find(n=>n.value)?.value);if(liType){await pick("li-type",liType);assert.equal(await page.evaluate(()=>LI.type),liType,"LinkedIn trigger filter");assert.equal(await page.evaluate(()=>LI.limit),40,"LinkedIn filter resets pagination");}
 await nav("intelligence");await pick("ai-filter","Research gaps");await fill("ai-query","zzzz-p1-no-match");await click("ai-search");assert(await page.getByText("No matching accounts.",{exact:true}).isVisible(),"intelligence empty state");await click("ai-copy");assert.equal(await page.evaluate(()=>window.__p1Copied),"","copy empty briefing does not leak default rows");await fill("ai-query","");await click("ai-search");const expected=await page.evaluate(()=>aiVisibleRows().map((x,i)=>(i+1)+". "+x.c.n+"\n"+x.fact+"\nNext: "+x.action+"\n"+x.source.map(s=>s.url).join("\n")).join("\n\n"));await click("ai-copy");assert.equal(await page.evaluate(()=>window.__p1Copied),expected,"copy matches filtered briefing");
 await nav("outreach");await pick("os-company","synthetic-account-08");await click("os-stop-account");assert(await page.evaluate(()=>osArr("suppression").some(x=>x.cid==="synthetic-account-08"&&x.person==="*")),"account stop persisted");assert(!(await page.evaluate(()=>osAllowed(S.byId["synthetic-account-08"],"Fixture"))),"suppressed account blocked");
 console.log("PASS P1.21-28 response pause, completed action, commercial lifecycle and report reconciliation");console.log("PASS P1 remaining visit, outreach, meeting action, stakeholder, milestone, resource, intelligence and report controls");
 await nav("table");await fill("search","Synthetic Account 08");await page.locator('[data-global-open="synthetic-account-08"]').click();await page.locator("#drawer.open").waitFor();await fill("drNotes",'=P1 fixture, "quoted"');await click("saveCrm");await click("drClose");
 const admin=page.locator("#gr-admin");if(!(await admin.evaluate(el=>el.open)))await admin.locator("summary").click();await page.locator("#csvBtn").waitFor({state:"visible"});
 const [csvDownload]=await Promise.all([page.waitForEvent("download"),click("csvBtn")]);const csv=fs.readFileSync(await csvDownload.path(),"utf8");assert(csv.includes("Company")&&csv.includes("Synthetic Account 08"),"canonical CRM export content");assert(csv.includes("'=P1 fixture, "+'""quoted""'),"CSV formula escaped and quotes doubled");
 console.log("PASS P1.38 CRM CSV actual download and content");await page.locator("#exportBtn").waitFor({state:"visible"});const [backupDownload]=await Promise.all([page.waitForEvent("download"),click("exportBtn")]);const backup=JSON.parse(fs.readFileSync(await backupDownload.path(),"utf8"));assert.equal(backup.state.commercial.versions.length,2,"backup retains both proposal versions");assert.equal(backup.state.commercial.collections[0].amount,1000,"backup retains receipt");assert.equal(backup.state.meetings.actions[0].status,"Completed","backup retains completed action");assert.equal(backup.state.fieldSales.visits[0].status,"Completed","backup retains field visit");
 await page.reload({waitUntil:"domcontentloaded"});await signIn(page);assert.equal(await page.evaluate(()=>pcStats(pcItems("records")).cash),1000,"UI lifecycle persists on reload");assert.equal(await page.evaluate(()=>pcItems("versions").length),2,"version history persists");assert.equal(await page.evaluate(()=>JSON.stringify(pcItems("versions")[0])),firstVersion,"prior version persists unchanged");
 console.log("PASS P1.35-38 version immutability, commitment linkage, duplicate receipt, actual CSV and cross-module backup contents");
 // Independent tab uses same-origin saved storage, but must unlock its own private directory.
 const second=await page.context().newPage();try{
 await second.goto("http://127.0.0.1:8765/",{waitUntil:"domcontentloaded"});
 await second.locator("#cvGate").waitFor({state:"visible"});assert.equal(await second.locator("[data-cv-private] article").count(),0,"new tab has no decrypted contacts");
 await signIn(second,true);assert.equal(await second.evaluate(()=>pcStats(pcItems("records")).cash),1000,"second tab reads saved commercial state");
 await second.locator('#nav [data-view="people"]').click();await second.locator("#cvSearch").fill("vault-fixture@example.test");await second.locator("#cvResults").getByText("vault-fixture@example.test",{exact:false}).waitFor();await second.locator("#cvSearch").fill("nonexistent-p1-private-fixture");assert.equal(await second.locator("#cvResults article").count(),0,"private contact search empty result");
 await second.locator("#cvSearch").fill("vault-fixture@example.test");await second.locator("#cvResults article").waitFor();await second.evaluate(()=>CV.expire());assert.equal(await second.locator("[data-cv-private] article").count(),0,"expiry clears search results");assert(!(await second.locator("#app").isVisible()),"expired tab locked");
 assert(await page.locator("#app").isVisible(),"other local fixture tab unaffected");
 await signIn(second);await second.reload({waitUntil:"domcontentloaded"});await second.locator("#cvGate").waitFor();assert.equal(await second.locator("[data-cv-private] article").count(),0,"refresh clears decrypted contacts");await signIn(second);assert.equal(await second.evaluate(()=>pcStats(pcItems("records")).cash),1000,"refresh retains acknowledged local fixture");
 await second.locator("#cvSide").click();await second.locator("#cvGate").waitFor({state:"visible"});assert.equal(await second.locator("[data-cv-private] article").count(),0,"manual lock clears private directory");
 }finally{await second.close();}
 console.log("PASS P1.44-48 independent browser tab, private search, expiry, refresh and manual lock");
 console.log("PASS UX08 browser-driven search, account follow-up, outreach, duplicate guard, meeting, evidence gate, qualification, proposal, collection, overcollection guard, forecast and reload");
}


async function expansionJourney(browser){
 const extra={id:"ae07-browser-fixture-only",n:"AE07 Browser Fixture Only",ind:"industrial",sub:"Synthetic local fixture",seg:"ICP",city:"Dubai",size:"unk",hq:"UAE",conf:"low",tech:1,web:"ae07-browser.example.test",note:null,swept:"2026-12-15",src:"test-only"};
 assert(!canonical.some(c=>c.id===extra.id),"fixture must never be committed to canonical data");
 const expanded=[...canonical,extra].sort((a,b)=>a.id.localeCompare(b.id));
 const signals=fs.readFileSync("data/signals.js","utf8");
 const [prefix,json]=signals.split("window.SEED_META = ");
 const meta=JSON.parse(json.trim().slice(0,-1));
 meta.total=expanded.length;meta.industries[extra.ind]=(meta.industries[extra.ind]||0)+1;meta.segments[extra.seg]=(meta.segments[extra.seg]||0)+1;
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 try{
  await context.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
  await context.route("**/data/oracle-intel-contact-vault.json?*",route=>route.fulfill({json:vault}));
  await context.route("**/data/companies.js*",route=>route.fulfill({contentType:"application/javascript",body:"window.SEED_COMPANIES = "+JSON.stringify(expanded)+";"}));
  await context.route("**/data/signals.js*",route=>route.fulfill({contentType:"application/javascript",body:prefix+"window.SEED_META = "+JSON.stringify(meta)+";"}));
  await context.addInitScript(()=>localStorage.setItem("oracleIntelligence.v1",JSON.stringify({companies:{},settings:{autoBrief:false}})));
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:8765/",{waitUntil:"domcontentloaded"});
  await signIn(page);
  assert.equal(await page.evaluate(()=>S.companies.length),expanded.length,"expanded universe rendered");
  assert(await page.evaluate(ids=>ids.every(id=>!!S.byId[id]),baseline),"all original accounts preserved under expansion");
  assert.equal(await page.evaluate(()=>erSummary(fsToday(),rfDatePlus(fsToday(),89)).coverage.universe),expanded.length,"commercial report count expands");
  await page.locator('#nav [data-view="direct"]').click();
  await page.locator("#search").fill("Synthetic Account Partner Business Solutions");
  await page.locator('[data-global-open="synthetic-account-07"]').click();
  await page.locator("#drawer.open").waitFor({state:"visible"});
  assert((await page.locator("#drawer").textContent()).includes("Synthetic Account Partner Business Solutions"),"real partner findable from Company Universe");
  assert.equal(await page.evaluate(()=>mQ(S.byId["synthetic-account-07"]).segment),"IT partnership");
  await page.locator("#drClose").click();
  await page.locator('#nav [data-view="table"]').click();
  await page.locator("#search").fill(extra.n);
  await page.locator('[data-global-open="'+extra.id+'"]').click();
  await page.locator("#drawer.open").waitFor({state:"visible"});
  assert((await page.locator("#drawer").textContent()).includes(extra.n),"new account profile accessible");
  assert.deepEqual(errors,[],"no errors during synthetic expansion");
  console.log("PASS AE07 isolated Chromium expanded-universe, baseline, reporting, search and profile journey");
 }finally{await context.close();}
}

(async()=>{
 const browser=await engines[engine].launch({headless:true});
 try{
  for(const viewport of [{width:1440,height:900},{width:820,height:1180},{width:390,height:844}]){
   const context=await browser.newContext({viewport});
   // Deterministic fixture: local static site only; live feeds are a separate acceptance item.
   await context.route("**/*",route=>route.request().url().startsWith("http://127.0.0.1:8765/")?route.continue():route.abort());
   await context.route("**/data/oracle-intel-contact-vault.json?*",route=>route.fulfill({json:vault}));
   await context.addInitScript(()=>{if(!sessionStorage.getItem("acceptance-init")){if(localStorage.getItem("oracleIntelligence.v1")===null)localStorage.setItem("oracleIntelligence.v1",JSON.stringify({companies:{},settings:{autoBrief:false}}));sessionStorage.setItem("acceptance-init","1");}});
   const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));let dismissNext=false;page.on("dialog",async d=>{if(dismissNext){dismissNext=false;await d.dismiss();}else await d.accept();});
   const started=performance.now();await page.goto("http://127.0.0.1:8765/",{waitUntil:"domcontentloaded"});const domMs=performance.now()-started;
   const loginStarted=performance.now();await signIn(page,true);const loginMs=performance.now()-loginStarted;
   const navigation=await page.evaluate(()=>{const n=performance.getEntriesByType("navigation")[0];return {domContentLoadedMs:n.domContentLoadedEventEnd,transferBytes:n.transferSize,resources:performance.getEntriesByType("resource").length};});assert(Number.isFinite(domMs)&&domMs>0&&Number.isFinite(loginMs)&&loginMs>0,"measured loading and login");console.log("P1.59 local benchmark "+JSON.stringify({engine,viewport,domMs:Math.round(domMs),loginMs:Math.round(loginMs),...navigation}));
   await page.locator("#viewRoot").waitFor();
   assert.equal(await page.evaluate(()=>S.companies.length),canonical.length,"current canonical account count");
   assert(await page.evaluate(ids=>ids.every(id=>!!S.byId[id]),baseline),"historical baseline remains visible");
   await page.locator(".gr-hero").waitFor({state:"visible"});
   assert((await page.locator(".gr-hero").innerText()).includes("Global Oracle Growth Intelligence"),"executive landing");
   assert(await page.locator(".gr-account").count()>0,"source-backed priority cards");
   assert(await page.locator(".r1-executive").isVisible(),"R1 actual market overview visible");
   assert.equal(await page.locator(".es-mission-plan").count(),0,"research target absent from executive dashboard");
   assert((await page.locator(".r1-executive").innerText()).includes("Documented Oracle customers"),"R1 evidence-based executive metrics");
   assert(!(await page.locator("#viewRoot").innerText()).includes("Companies on file"),"old stats not visible");
   assert(!(await page.locator("#exportBtn").isVisible()),"admin controls collapsed");
   assert(await page.evaluate(()=>{const r=document.querySelector(".gr-shell");return r.scrollWidth<=r.clientWidth+2;}),"growth horizontal overflow");
   await page.locator(".gr-account").first().locator(".gr-company").click();
   await page.locator("#drawer.open").waitFor({state:"visible"});
   await page.locator("#drawer .dr-overview").waitFor({state:"visible"});
   assert((await page.locator("#verPill").textContent()).includes("3.6.0 · R5"),"release identifier in settings");
   await page.locator("#prepBtn").click();
   await page.locator(".eng-prep").waitFor({state:"visible"});
   assert.equal((await page.locator(".eng-prep h3").first().textContent()).trim(),"Three discovery questions","call preparation heading");
   await page.locator(".eng-prep #mClose").click();
   await page.locator("#drawer .dr-jump [data-dr-jump=activity]").click();
   await page.locator("#actNote").fill("Synthetic unsaved note");
   await page.locator("#drawer .dr-jump [data-dr-jump=technology]").click();
   assert.equal(await page.locator("#actNote").inputValue(),"Synthetic unsaved note","section jump preserves draft");
   assert(await page.locator("#dr-jump-technology").isVisible(),"technology group accessible");
   await page.locator("#drawer .dr-jump [data-dr-jump=people]").click();
   assert.equal(await page.locator("#drawer #addPerson").count(),1,"people editing retained");
   assert(await page.evaluate(()=>{const x=document.querySelector("#drawer .dr-head");return x.scrollWidth<=x.clientWidth+2;}),"drawer header fits viewport");
   dismissNext=true;await page.keyboard.press("Escape");assert(await page.locator("#drawer.open").isVisible(),"Escape cancellation retains unsaved profile");assert.equal(await page.locator("#actNote").inputValue(),"Synthetic unsaved note");await page.keyboard.press("Escape");assert(!(await page.locator("#drawer.open").isVisible()),"confirmed Escape closes profile");
   assert.equal(await page.locator("#managementNav .nav-btn").count(),2,"CEO shortcuts in top banner");
   assert.equal(await page.locator("#nav [data-view=forecast],#nav [data-view=executive]").count(),0,"management links moved, not duplicated");
   const views=await page.locator("#nav .nav-btn,#managementNav .nav-btn").evaluateAll(ns=>ns.map(n=>n.dataset.view));
   assert(views.length>=20,"navigation preserved");
   const controlMatrix={},viewTimings=[];
   for(const view of views){
    const management=["forecast","executive"].includes(view);
    if(!management&&viewport.width<=700&&!(await page.locator("#sidebar").isVisible()))await page.locator("#m-menu").click();
    if(management)assert(await page.locator('#managementNav .nav-btn[data-view="'+view+'"]').isVisible(),"CEO shortcut visible");
    const viewStart=performance.now();await page.locator((management?"#managementNav":"#nav")+' .nav-btn[data-view="'+view+'"]').click();
    await page.waitForFunction(v=>S.view===v,view);viewTimings.push({view,ms:Math.round(performance.now()-viewStart)});
    assert.equal(await page.locator(".nav-btn.active").count(),1,"one active navigation item");
    assert.equal(await page.locator(".nav-btn.active").getAttribute("data-view"),view,"active view indicator");
    assert((await page.locator("#viewRoot").innerText()).trim().length>0,"empty view "+view);
    if(viewport.width===1440){
     controlMatrix[view]=await page.locator("#viewRoot button,#viewRoot select,#viewRoot input,#viewRoot textarea,#viewRoot a[href],#viewRoot summary,#viewRoot [data-sort],#viewRoot tr[data-open]").evaluateAll(ns=>[...new Set(ns.map(n=>[n.tagName,n.id.replace(/\d+/g,"#"),[...n.attributes].filter(a=>a.name.startsWith("data-")).map(a=>a.name).sort().join(","),n.getAttribute("type")||""].join("|")))].sort());
     assert(controlMatrix[view].length>0,"control inventory "+view);
     const unsafe=await page.locator("#viewRoot a[href]").evaluateAll(ns=>ns.map(n=>n.getAttribute("href")).filter(h=>/^\s*(javascript|data|vbscript):/i.test(h)));assert.deepEqual(unsafe,[],"unsafe links "+view);
    }
    if(view==="today"){assert((await page.locator(".gr-hero").innerText()).includes("execution priorities"),"today distinct");assert(await page.locator(".gr-action-list,.gr-empty").count()>0,"execution panel");}
    if(["pipeline","opportunities","commercial","forecast","executive"].includes(view))assert.equal(await page.locator(".commercial-nav [aria-current=page]").count(),1,"commercial navigation active");
    if(view==="forecast")assert.equal(await page.locator(".rf-visual-row").count(),3,"forecast scenarios");
    if(view==="direct"){
     assert.equal(await page.locator(".m-advanced summary").count(),1,"advanced filters retained");
     if(viewport.width===1440){
      await page.locator("#viewRoot [data-mmode=list]").click();
      await page.locator("#m-sort").selectOption("name");
      const names=()=>page.locator("#viewRoot .m-item .m-name").allTextContents();
      const initial=await names();assert(initial.length>1,"nonempty direct worklist");assert.deepEqual(initial,initial.slice().sort((a,b)=>a.localeCompare(b)),"A–Z sorting");
      const more=page.locator("#viewRoot [data-mmore]");if(await more.count()){await more.click();const expanded=await names();assert(expanded.length>initial.length,"pagination expands result count");assert.deepEqual(expanded.slice(0,initial.length),initial,"pagination preserves prior order");}
      const city=page.locator("#m-city");const option=await city.locator("option").evaluateAll(opts=>opts.find(x=>x.value)?.value);assert(option,"city filter available");await city.selectOption(option);assert.equal(await page.evaluate(()=>S.tableLimit),60,"filter resets pagination");assert.equal(await city.inputValue(),option,"city selection retained");
      await page.locator("#search").fill("zzzz-p1-reset-fixture");await page.locator("#globalSearchResults").getByText("No matching company or recorded public intelligence.",{exact:false}).waitFor();await page.locator("#m-reset").click();assert.equal(await city.inputValue(),"","city reset");assert.equal(await page.locator("#m-sort").inputValue(),"priority","sort reset");assert.equal(await page.locator("#search").inputValue(),"","search input reset");assert(await page.locator("#globalSearchResults").isHidden(),"search panel reset");assert.equal(await page.locator("#globalSearchResults").innerHTML(),"","stale search content cleared");
      await page.locator("#viewRoot [data-mmode=table]").click();assert(await page.locator("#viewRoot .ctable tbody tr").count()>0,"table view populated");await page.locator("#viewRoot [data-sort=name]").click();const firstDir=await page.evaluate(()=>S.sort.dir);await page.locator("#viewRoot [data-sort=name]").click();assert.equal(await page.evaluate(()=>S.sort.dir),-firstDir,"table header reverses sorting");await page.locator("#viewRoot [data-mmode=card]").click();assert(await page.locator("#viewRoot .m-card-shell").count()>0,"card view populated");await page.locator("#viewRoot [data-mmode=list]").click();await page.locator("#m-reset").click();
      await page.locator(".m-advanced summary").click();
      await page.locator("#m-focus").selectOption("Starred");assert.equal(await page.locator("#viewRoot .m-item").count(),0,"empty watchlist has no fabricated accounts");assert(await page.locator("#viewRoot .m-empty").getByText("No matching records.",{exact:false}).isVisible(),"explicit filtered empty state");await page.locator("#m-reset").click();assert(await page.locator("#viewRoot .m-item").count()>0,"empty state recovery");
      const controls=await page.locator("#viewRoot button,#viewRoot select,#viewRoot a[href],#viewRoot input").evaluateAll(ns=>ns.map(n=>({tag:n.tagName,id:n.id,actions:[...n.attributes].filter(a=>a.name.startsWith("data-")).map(a=>a.name).sort().join(","),type:n.getAttribute("type")||""})));console.log("P1.03 direct worklist control families "+JSON.stringify([...new Set(controls.map(c=>[c.tag,c.id,c.actions,c.type].join("|")))]));
      await page.locator("#m-focus").selectOption("Starred");await page.locator("#viewRoot [data-mmode=card]").click();assert(await page.locator("#viewRoot .m-empty").isVisible(),"card empty state");await page.locator("#viewRoot [data-mmode=list]").click();await page.locator("#m-reset").click();
      const advancedChecks={tier:"A",signal:"No signal",coverage:"Below 40%",ownership:"Unknown",multi:"Unknown",growth:"Unknown",executives:"No names"};
      for(const [key,value] of Object.entries(advancedChecks)){const filter=page.locator("#m-"+key);if(!(await filter.isVisible()))await page.locator(".m-advanced summary").click();await filter.selectOption(value);assert.equal(await filter.inputValue(),value,"advanced selection "+key);const matching=await page.locator("#viewRoot .m-item [data-cmpsel]").evaluateAll(ns=>ns.map(n=>n.dataset.cmpsel));assert(await page.evaluate(({ids,key})=>ids.every(id=>{const c=S.byId[id];return {tier:()=>c.fit.tier==="A",signal:()=>!c.signals.length,coverage:()=>a360Coverage(c).percent<40,ownership:()=>a360Flags(c).ownership==="Unknown",multi:()=>a360Flags(c).multi==="Unknown",growth:()=>a360Flags(c).growth==="Unknown",executives:()=>!exCoverage(c).people.length}[key]();}),{ids:matching,key}),"advanced filter results "+key);if(!matching.length)assert(await page.locator("#viewRoot .m-empty").isVisible(),"advanced empty state "+key);await page.locator("#m-reset").click();}
      const picks=page.locator("#viewRoot .m-item [data-cmpsel]");const ids=await picks.evaluateAll(ns=>ns.slice(0,3).map(n=>n.dataset.cmpsel));assert.equal(ids.length,3,"compare fixture");for(const id of ids.slice(0,2))await page.locator('#viewRoot [data-cmpsel="'+id+'"]').click();assert.equal(await page.evaluate(()=>S.sel.size),2,"selection count");await page.locator('#viewRoot [data-bulk="compare"]').click();assert(await page.locator("#modalRoot .compare-grid").isVisible(),"comparison rendered");await page.locator("#mClose").click();assert.equal(await page.evaluate(()=>S.sel.size),2,"compare close retains selection");await page.locator('#viewRoot [data-bulk="star"]').click();assert(await page.evaluate(ids=>ids.every(id=>isStarred(S.byId[id])),ids.slice(0,2)),"bulk star persisted");assert.equal(await page.evaluate(()=>S.sel.size),0,"bulk selection cleared");for(const id of ids.slice(0,2))await page.locator('#viewRoot [data-cmpsel="'+id+'"]').click();await page.locator('#viewRoot [data-bulk="unstar"]').click();assert(await page.evaluate(ids=>ids.every(id=>!isStarred(S.byId[id])),ids.slice(0,2)),"bulk unstar persisted");const star=page.locator('#viewRoot [data-star="'+ids[0]+'"]').first();await star.click();assert(await page.evaluate(id=>isStarred(S.byId[id]),ids[0]),"individual watchlist on");await star.click();assert(!(await page.evaluate(id=>isStarred(S.byId[id]),ids[0])),"individual watchlist off");await page.locator('#viewRoot [data-cmpsel="'+ids[0]+'"]').click();await page.locator('#viewRoot [data-bulk="clear"]').click();assert.equal(await page.evaluate(()=>S.sel.size),0,"clear selection");
      const logId=ids[0];await page.locator('#viewRoot [data-log="'+logId+'"]').first().click();const outcome=page.locator("#modalRoot [data-outcome]").first();const target=await outcome.getAttribute("data-next");const before=await page.evaluate(id=>S.state.companies[id]?.activity?.length||0,logId);await outcome.click();assert.equal(await page.evaluate(id=>S.state.companies[id].status,logId),target,"quick outcome updates stage");assert.equal(await page.evaluate(id=>S.state.companies[id].activity.length,logId),before+1,"quick outcome recorded");await page.locator('#viewRoot [data-cmpsel="'+logId+'"]').click();const bulk=page.locator("#bulkStatus");const bulkTarget=await bulk.locator("option").last().getAttribute("value")||await bulk.locator("option").last().textContent();await bulk.selectOption(bulkTarget);await page.locator('#viewRoot [data-bulk="status"]').click();assert.equal(await page.evaluate(id=>S.state.companies[id].status,logId),bulkTarget,"bulk status persisted");
      console.log("PASS P1 residual advanced filters, card empty state, quick outcome and bulk status");console.log("PASS P1.03 shared comparison, selection and watchlist controls");console.log("PASS P1.04 list sorting, pagination, city filter, reset and display modes; P1.07 empty watchlist and recovery");
     }
    }
    if(view==="match"){
     const row=page.locator("#viewRoot .mboard tbody tr[data-open]").first();
     const cid=await row.getAttribute("data-open");assert(cid,"match account row available");
     await row.click();await page.locator("#drawer.open").waitFor({state:"visible"});
     assert.equal(await page.evaluate(()=>S.drawerId),cid,"Match Board row opens correct account");
     await page.locator("#drClose").click();
    }
    if(view==="research")assert((await page.locator("#viewRoot").innerText()).includes("Companies on file"),"historical stats relocated");
    await page.locator("#search").fill("Synthetic  Account Partner");
    await page.locator('[data-global-open="synthetic-account-07"]').click();
    await page.locator("#drawer.open").waitFor({state:"visible"});
    assert((await page.locator("#drawer").textContent()).includes("Synthetic Account Partner Business Solutions"),"global account search from "+view);
    assert.equal(await page.evaluate(()=>S.view),view,"search preserves working view");
    await page.locator("#drClose").click();
    assert.equal(await page.locator("#search").inputValue(),"","search cleared after account open");
    if(view==="field"){
     const draft="P1 unsaved visit fixture";
     await page.locator("#fs-notes").fill(draft);
     await page.locator("#fs-reset").click();
     assert.equal(await page.locator("#fs-notes").inputValue(),draft,"territory reset preserves unsaved visit");
     await page.locator("#search").fill("synthetic-partner.example.test");
     await page.locator('[data-global-open="synthetic-account-07"]').click();
     await page.locator("#drClose").click();
     assert.equal(await page.locator("#fs-notes").inputValue(),draft,"global search preserves visit form");
     await page.locator("#fs-notes").fill("");
    }
    if(view==="mission"){
     await page.locator("#search").fill("zzzz-p1-nonexistent");
     await page.locator("#globalSearchResults").getByText("No matching company or recorded public intelligence.",{exact:false}).waitFor();
     await page.locator("#globalSearchClose").click();
    }


   }
   if(viewport.width===1440){await page.locator('#nav [data-view="mission"]').click();await page.locator('#nav [data-view="direct"]').click();await page.goBack();await page.waitForFunction(()=>S.view==="mission");await page.goForward();await page.waitForFunction(()=>S.view==="direct");await page.locator('#nav [data-view="outreach"]').click();await page.locator("#os-body").fill("P1 history draft fixture");dismissNext=true;await page.goBack();await page.waitForFunction(()=>!workspaceHistoryRestoring&&history.state?.oracleIntelWorkspace==="outreach");assert.equal(await page.evaluate(()=>S.view),"outreach","cancel browser back retains workspace");assert.equal(await page.locator("#os-body").inputValue(),"P1 history draft fixture","cancel browser back retains draft");await page.goBack();await page.waitForFunction(()=>S.view==="direct");console.log("PASS P1.10 browser back/forward and cancelled history draft");assert.equal(Object.keys(controlMatrix).length,views.length,"all workspace inventories captured");console.log("P1.03 all-workspace control inventory "+JSON.stringify(controlMatrix));}
   const profile=await page.evaluate(()=>{const c=S.byId["synthetic-account-16"];return {exists:!!c,allowed:aiAllowed(c),route:mQ(c).route,markup:drawerHTML(c).includes("EmphoraSoft next best action")};});
   assert(profile.exists&&profile.allowed&&profile.markup,"Synthetic Account 16 eligibility and profile markup: "+JSON.stringify(profile));
   await page.evaluate(()=>openDrawer("synthetic-account-16"));
   await page.locator("#drawer.open").waitFor({state:"visible"});
   await page.locator("#drawer h3").filter({hasText:"EmphoraSoft next best action"}).waitFor({state:"visible",timeout:5000}).catch(async()=>{throw Error("Intelligence heading not visible: "+JSON.stringify({profile,drawer:(await page.locator("#drawer").textContent()).slice(0,2500),errors}));});
   await page.keyboard.press("Escape");
   await page.evaluate(()=>openDrawer("synthetic-account-08"));
   await page.locator("#drawer [data-cv-private]").filter({hasText:"vault-fixture@example.test"}).waitFor({state:"visible"});
   await page.keyboard.press("Escape");
   assert.equal(await page.locator('[data-cv-action="open"]').count(),0,"no second login");
   await Promise.all([page.waitForEvent("domcontentloaded"),page.locator("#cvSide").click()]);
   await signIn(page);
   if(viewport.width===1440){
    await page.locator("#search").fill("Synthetic Account 08");await page.locator("#search").press("Enter");
    await page.locator('[data-global-open="synthetic-account-08"]').first().waitFor({state:"visible"});
    await page.locator('[data-global-open="synthetic-account-08"]').first().press("Enter");
    await page.locator("#drawer.open").waitFor({state:"visible"});
    const initialValue=await page.evaluate(()=>S.state.companies["synthetic-account-08"]?.value||0);
    await page.locator("#drawer .dr-jump [data-dr-jump=followup]").click();await page.locator("#drValue").fill("-1");await page.locator("#saveCrm").click();assert.equal(await page.evaluate(()=>S.state.companies["synthetic-account-08"]?.value||0),initialValue,"negative financial input rejected");assert.equal(await page.locator("#drValue").inputValue(),"-1","invalid input remains editable");await page.locator("#drValue").fill(String(initialValue));
    await page.locator("#drawer .dr-jump [data-dr-jump=people]").click();const initialPeople=await page.evaluate(()=>S.state.companies["synthetic-account-08"]?.people?.length||0);await page.locator("#ppName").fill(" ");await page.locator("#addPerson").click();assert.equal(await page.evaluate(()=>S.state.companies["synthetic-account-08"]?.people?.length||0),initialPeople,"blank contact rejected");
    await page.locator("#ppName").fill("P1 synthetic control contact");await page.locator("#ppTitle").fill("Synthetic role");await page.locator("#addPerson").click();
    await page.waitForFunction(()=>S.state.companies["synthetic-account-08"]?.people.some(x=>x.name==="P1 synthetic control contact"));
    const count=await page.evaluate(()=>S.state.companies["synthetic-account-08"].people.length);
    await page.locator("#ppName").fill("P1 synthetic control contact");await page.locator("#ppTitle").fill("Synthetic role");await page.locator("#addPerson").click();
    assert.equal(await page.evaluate(()=>S.state.companies["synthetic-account-08"].people.length),count,"duplicate contact rejected via control");
    await page.locator("#ppName").fill("");await page.locator("#ppTitle").fill("");
    const remove=page.locator('#drawer [data-delperson="synthetic-account-08"]').last();
    dismissNext=true;await remove.click();assert.equal(await page.evaluate(()=>S.state.companies["synthetic-account-08"].people.length),count,"cancel contact removal");
    await remove.click();assert.equal(await page.evaluate(()=>S.state.companies["synthetic-account-08"].people.length),count-1,"confirmed contact removal");
    await page.locator("#drNotes").fill("Unsaved synthetic account note");
    dismissNext=true;await page.locator("#drClose").click();assert(await page.locator("#drawer.open").isVisible(),"cancelled close retains profile");assert.equal(await page.locator("#drNotes").inputValue(),"Unsaved synthetic account note");
    await page.locator("#drClose").click();
    await page.locator('#nav [data-view="outreach"]').click();await page.locator("#os-body").fill("P1 unsaved navigation fixture");dismissNext=true;await page.locator('#nav [data-view="meetings"]').click();assert.equal(await page.evaluate(()=>S.view),"outreach","cancel workspace switch retains view");assert.equal(await page.locator("#os-body").inputValue(),"P1 unsaved navigation fixture","cancel workspace switch retains draft");await page.locator('#nav [data-view="meetings"]').click();assert.equal(await page.evaluate(()=>S.view),"meetings","confirmed workspace switch");await page.locator('#nav [data-view="mission"]').click();
    console.log("PASS P1.02 workspace navigation cancellation; P1.05 negative value and blank contact validation");
    console.log("PASS browser keyboard account lookup, contact add/duplicate/cancel/remove and unsaved profile close");
   }
   if(viewport.width===1440){
    await page.locator("#search").fill("Synthetic Account 08");await page.locator('[data-global-open="synthetic-account-08"]').click();
    await page.locator("#drNotes").fill("P1 expiry recovery synthetic unsaved draft");
    await page.evaluate(()=>CV.expire());
    assert(!(await page.locator("#drawer").isVisible()),"expired session hides profile");
    assert(!(await page.locator("#app").isVisible()),"expired session hides workspace");
    assert.equal(await page.locator("[data-cv-private] article").count(),0,"private contact markup removed");
    await page.locator("#cvCode").fill("wrong-test-password");await page.locator("#cvSubmit").click();
    await page.locator("#cvMessage").filter({hasText:"Your open forms remain"}).waitFor();
    await signIn(page);
    assert.equal(await page.locator("#drNotes").inputValue(),"P1 expiry recovery synthetic unsaved draft","same-tab reauthentication retains unsaved text");
    assert.equal(await page.evaluate(()=>S.drawerId),"synthetic-account-08","account context retained");
    await page.locator("#drawer [data-cv-private]").filter({hasText:"vault-fixture@example.test"}).waitFor({state:"visible"});
    await page.locator("#drClose").click();
    assert.equal(await page.locator("#drawer").evaluate(e=>e.childElementCount),0,"closed account DOM released");
    const sample=async()=>page.evaluate(()=>({nodes:document.getElementsByTagName("*").length,drawer:document.getElementById("drawer").childElementCount}));
    const visitAll=async()=>{for(const view of views){
     await page.locator((["forecast","executive"].includes(view)?"#managementNav":"#nav")+' .nav-btn[data-view="'+view+'"]').click();
     await page.waitForFunction(v=>S.view===v,view);
     await page.locator("#search").fill("Synthetic Account Partner");await page.locator('[data-global-open="synthetic-account-07"]').click();await page.locator("#drClose").click();
    }await page.locator('#nav .nav-btn[data-view="mission"]').click();};
    const cdp=engine==="chromium"?await context.newCDPSession(page):null;
    const heap=async()=>{if(!cdp)return null;await cdp.send("HeapProfiler.collectGarbage");return (await cdp.send("Runtime.getHeapUsage")).usedSize;};
    await visitAll();const first=await sample(),heapFirst=await heap();
    await visitAll();const last=await sample(),heapLast=await heap();
    assert.equal(last.drawer,0);assert.equal(last.nodes,first.nodes,"repeated navigation returns to same DOM size");
    console.log("PASS same-tab expiry recovery and 44 repeated workspace/profile cycles; DOM nodes "+first.nodes+" -> "+last.nodes+"; post-GC heap bytes "+heapFirst+" -> "+heapLast);
    if(cdp){
     const samples=[heapFirst,heapLast];
     const snapshot=async(label)=>{
      await cdp.send("HeapProfiler.collectGarbage");
      const chunks=[],receive=e=>chunks.push(e.chunk);
      cdp.on("HeapProfiler.addHeapSnapshotChunk",receive);
      try{await cdp.send("HeapProfiler.takeHeapSnapshot",{reportProgress:false});}finally{cdp.off("HeapProfiler.addHeapSnapshotChunk",receive);}
      const snap=JSON.parse(chunks.join("")),fields=snap.snapshot.meta.node_fields,types=snap.snapshot.meta.node_types[0],nodes=snap.nodes,groups=new Map();
      for(let i=0;i<nodes.length;i+=fields.length){
       const type=types[nodes[i+fields.indexOf("type")]],name=snap.strings[nodes[i+fields.indexOf("name")]],key=["object","closure","native","synthetic"].includes(type)?type+":"+name:type;
       const entry=groups.get(key)||{count:0,bytes:0};entry.count++;entry.bytes+=nodes[i+fields.indexOf("self_size")];groups.set(key,entry);
      }
      // Traverse strong edges from the synthetic root; report representative shortest retaining paths.
      const ef=snap.snapshot.meta.edge_fields,et=snap.snapshot.meta.edge_types[0],edges=snap.edges,n=nodes.length/fields.length;
      const nf=k=>fields.indexOf(k),ei=k=>ef.indexOf(k),parent=new Int32Array(n).fill(-1),via=new Int32Array(n),offsets=new Uint32Array(n+1),queue=new Uint32Array(n);
      for(let i=0;i<n;i++)offsets[i+1]=offsets[i]+nodes[i*fields.length+nf("edge_count")]*ef.length;
      let tail=1;parent[0]=0;
      for(let head=0;head<tail;head++){const from=queue[head];for(let e=offsets[from];e<offsets[from+1];e+=ef.length){if(et[edges[e+ei("type")]]==="weak")continue;const to=edges[e+ei("to_node")]/fields.length;if(parent[to]!==-1)continue;parent[to]=from;via[to]=e;queue[tail++]=to;}}
      const nodeLabel=i=>{const t=types[nodes[i*fields.length+nf("type")]];return ["object","closure","native","synthetic"].includes(t)?t+":"+snap.strings[nodes[i*fields.length+nf("name")]]:t;};
      const paths=new Map();
      for(let i=1;i<n;i++){if(parent[i]<0)continue;const key=nodeLabel(i);if(!/^(object|closure|native):/.test(key))continue;const size=nodes[i*fields.length+nf("self_size")];if((paths.get(key)?.size??-1)>=size)continue;let p=i,chain=[];while(p!==0&&chain.length<20){const e=via[p],t=et[edges[e+ei("type")]],name=edges[e+ei("name_or_index")];chain.push({node:nodeLabel(p),edge:t==="element"||t==="hidden"?t+":"+name:t+":"+snap.strings[name]});p=parent[p];}paths.set(key,{size,path:chain.reverse()});}
      const counters=await cdp.send("Memory.getDOMCounters");
      console.log("P1 heap diagnostics "+label+" "+JSON.stringify(counters));
      return {groups,paths};
     };
     const baselineGroups=await snapshot("baseline");
     const rounds=Math.max(5,Math.ceil(500/views.length));
     for(let round=2;round<rounds;round++){await visitAll();const check=await sample();assert.equal(check.nodes,first.nodes,"DOM count stable in extended iteration "+round);assert.equal(check.drawer,0);samples.push(await heap());}
     const finalGroups=await snapshot("final");
     const deltas=[...finalGroups.groups].map(([key,v])=>({key,count:v.count-(baselineGroups.groups.get(key)?.count||0),bytes:v.bytes-(baselineGroups.groups.get(key)?.bytes||0)})).filter(x=>x.bytes>0).sort((a,b)=>b.bytes-a.bytes);
     console.log("P1 heap object-group growth "+JSON.stringify(deltas.slice(0,30)));
     console.log("P1 representative strong retaining paths "+JSON.stringify(deltas.filter(x=>finalGroups.paths.has(x.key)).slice(0,12).map(x=>({...x,...finalGroups.paths.get(x.key)}))));
     console.log("P1 all post-GC samples "+JSON.stringify(samples));
     const growth=samples.at(-1)-samples[0];
     assert(growth<=Math.max(2000000,samples[0]*0.30),"extended heap retention exceeds 2 MB / 30% budget: "+samples.join(","));
     console.log("PASS extended Chromium "+(rounds*views.length)+" workspace/profile cycles; post-GC heap bytes "+samples.join(" -> ")+"; growth "+growth+"; DOM nodes "+first.nodes);
     await cdp.detach();
    }
   }
   if(viewport.width===1440){
    for(const [view,selector,field,replace] of [["outreach","os-company","os-body","os-generate"],["meetings","mt-company","mt-notes","mt-new"],["opportunities","op-company","op-problem","op-new"]]){
     await page.locator('#nav .nav-btn[data-view="'+view+'"]').click();
     const select=page.locator("#"+selector),form=page.locator("#"+field);
     const original=await select.inputValue(),initial=await form.inputValue(),alternate=await select.locator("option").evaluateAll((opts,current)=>opts.find(x=>x.value!==current&&!x.disabled)?.value,original);
     assert(alternate,"alternate eligible account available for "+view);
     await form.fill("P1 unsaved commercial control fixture "+view);
     dismissNext=true;await select.selectOption(alternate);
     assert.equal(await select.inputValue(),original,"cancel selector retains account "+view);
     assert.equal(await form.inputValue(),"P1 unsaved commercial control fixture "+view,"cancel selector retains draft "+view);
     dismissNext=true;await page.locator("#"+replace).click();
     assert.equal(await form.inputValue(),"P1 unsaved commercial control fixture "+view,"cancel destructive action "+view);
     const filter=page.locator("#"+selector.split("-")[0]+"-filter"),filterValue=await filter.inputValue(),otherFilter=await filter.locator("option").evaluateAll((opts,value)=>opts.find(x=>x.value!==value)?.value,filterValue);
     assert(otherFilter,"history filter exists "+view);await filter.selectOption(otherFilter);
     assert.equal(await form.inputValue(),"P1 unsaved commercial control fixture "+view,"history filter retains draft "+view);
     assert(await page.evaluate(()=>workspaceEditsPending()),"rerendered draft remains dirty "+view);
     dismissNext=true;await select.selectOption(alternate);
     assert.equal(await select.inputValue(),original,"rerendered dirty draft cancellation retains account "+view);
     assert.equal(await form.inputValue(),"P1 unsaved commercial control fixture "+view);
     await select.selectOption(alternate);assert.equal(await select.inputValue(),alternate,"confirmed selector changes account "+view);
     assert(!(await page.evaluate(()=>workspaceHasRememberedDraft())),"confirmed replacement clears remembered dirty flag "+view);
    }
    console.log("PASS commercial account selector and draft replacement cancellation controls");
   }
   if(viewport.width===820)await dailyJourney(page);
   if(viewport.width===1440){
    const result=await page.evaluate(()=>{
      const check=(v,l)=>{if(!v)throw Error(l);};const c=S.byId["synthetic-account-08"],person="Acceptance fixture contact",today=fsToday();
      check(osLog(c,person,"Email","Acceptance fixture introduction","Test",today,"intro")==="","outreach");
      const visit={cid:c.id,date:rfDatePlus(today,-1),time:"09:00",duration:45,status:"Confirmed",address:fsLoc(c).address,purpose:"Acceptance fixture visit",outcome:"Not recorded"};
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
    await page.locator("#gr-admin > summary").click();
    const [download]=await Promise.all([page.waitForEvent("download"),page.locator("#exportBtn").click()]);
    const payload=JSON.parse(fs.readFileSync(await download.path(),"utf8"));assert.equal(payload.state.commercial.records[0].id,result.proposalId);
    await page.reload({waitUntil:"domcontentloaded"});await signIn(page);assert.equal(await page.evaluate(()=>pcStats(pcItems("records")).cash),1000,"reload persistence");
    await page.locator("#importFile").setInputFiles({name:"invalid.json",mimeType:"application/json",buffer:Buffer.from('{"state":{"companies":[]}}')});
    await page.waitForFunction(()=>document.getElementById("toast")?.textContent.includes("Import failed"));assert.equal(await page.evaluate(()=>pcStats(pcItems("records")).cash),1000,"invalid file did not erase state");
    await page.locator("#importFile").setInputFiles({name:"restore.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(payload))});
    await page.waitForFunction(()=>document.getElementById("toast")?.textContent.includes("CRM data restored"));assert.equal(await page.evaluate(()=>pcStats(pcItems("records")).cash),1000,"backup restore");
    assert.equal(await page.evaluate(()=>S.state.forecast.target),10000,"forecast settings restored");
    console.log("PASS Chromium lifecycle, actual download, reload and file restore");
   }
   assert.equal(viewTimings.length,views.length,"all workspace timings captured");console.log("P1.59 workspace timings "+JSON.stringify({engine,viewport,timings:viewTimings}));assert.deepEqual(errors,[],"uncaught browser errors "+viewport.width);
   console.log("PASS Chromium viewport "+viewport.width+"x"+viewport.height+" · "+views.length+" views and company drawer");
   await context.close();
  }
  await require('./pages-demo-browser.cjs')(browser);
  await expansionJourney(browser);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});



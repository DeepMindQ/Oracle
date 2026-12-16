/* Cloudflare only. Local journal remains a recovery copy; D1 is authoritative after acknowledgement. */
const SharedCRM=(()=>{
 const enabled=()=>window.location.hostname==="oracle-intelligence.growth360.workers.dev";
 const journalKey="oracleIntelligence.shared.v1",baseEmpty={companies:{}};
 let started=false,busy=false,dirty=false,conflicted=false,base=baseEmpty,revision=0,timer=null,poll=null,updatedAt="",pendingRemote=false,recovering=false,restoreAuthorized=false,suspended=false;
 const pick=()=>{const s=SharedMerge.clone(S.state);delete s.settings;return s;};
 const modules=["outreach","fieldSales","meetings","opportunities","commercial","forecast"];
 function missingWorkspaceData(prior,next){
  return Object.keys(prior?.companies||{}).some(id=>!Object.hasOwn(next?.companies||{},id))||modules.some(k=>Object.hasOwn(prior||{},k)&&!Object.hasOwn(next||{},k));
 }
 function emptyWorkspace(s){return !Object.keys(s?.companies||{}).length&&!modules.some(k=>Object.hasOwn(s||{},k));}
 const status=(message,kind="")=>{const el=document.getElementById("sharedStatus");if(el){el.textContent=message;el.dataset.state=kind;el.title=message;}const b=document.getElementById("sharedSync");if(b)b.hidden=!enabled();};
 function saveJournal(){try{localStorage.setItem(journalKey,JSON.stringify({base,revision}));return true;}catch{return false;}}
 function persist(){try{localStorage.setItem(LS_KEY,JSON.stringify(S.state));return saveJournal();}catch{return false;}}
 function safeRender(){return !suspended&&!S.drawerId&&!document.getElementById("modalRoot")?.children.length&&!document.activeElement?.matches("input,textarea,select,[contenteditable=true]")&&!(typeof workspaceEditsPending==="function"&&workspaceEditsPending());}
 function apply(state,redraw){const settings=S.state.settings||{hotN:120};S.state={...SharedMerge.clone(state),settings};for(const r of Object.values(S.state.companies)){if(!Array.isArray(r.people))r.people=[];if(!Array.isArray(r.activity))r.activity=[];if(typeof r.status!=="string")r.status="New";}RF.loaded=false;ER.loaded=false;enrich();if(redraw&&safeRender()){for(const editor of [typeof OS==="undefined"?null:OS,typeof MT==="undefined"?null:MT,typeof OP==="undefined"?null:OP,typeof PC==="undefined"?null:PC])if(editor)editor.draft=null;render();}else pendingRemote=true;}
 async function request(method="GET",data){
  const r=await fetch("/api/state",{signal:AbortSignal.timeout(15000),method,credentials:"same-origin",cache:"no-store",headers:method==="PUT"?{"Content-Type":"application/json"}:{},body:method==="PUT"?JSON.stringify(data):undefined});
  if(r.status===401){if(!suspended&&typeof CV!=="undefined"&&typeof CV.expire==="function"){suspended=true;CV.expire();}throw Error("Session expired — local changes retained; sign in again");}
  let p;try{p=await r.json();}catch{throw Error("Cloud connection unavailable");}
  if(!r.ok&&r.status!==409)throw Error(p.error||"Shared save unavailable");
  if(!Number.isSafeInteger(p.revision)||!p.state||!p.state.companies)throw Error("Invalid cloud response");return {...p,conflict:r.status===409};
 }
 function reportConflict(paths){conflicted=true;dirty=true;status("Conflict — local changes retained; cloud not overwritten. "+paths.slice(0,3).join(", "),"error");}
 function queue(){clearTimeout(timer);timer=setTimeout(()=>sync(false),450);}
 async function sync(force=false){
  if(!started||busy||conflicted||suspended)return;

  busy=true;status(dirty?"Saving to cloud…":"Checking shared CRM…","pending");
  try{
   for(let attempt=0;attempt<3;attempt++){
    const remote=await request();
    if(suspended)return;
    if(recovering){
     if(!safeRender()&&S.drawerId){status("Recovery waiting · close account profile","pending");return;}
     // An absent/corrupt local copy is NOT a deletion request. Only the acknowledged
     // baseline plus any subsequent local changes can be reconciled with cloud.
     recovering=false;
    }
    const snapshot=pick();
    if(!restoreAuthorized&&(missingWorkspaceData(base,snapshot)||EmphoraSoftIntegrity.historyLoss(base,snapshot))){
     reportConflict(["Previously acknowledged records missing from local copy; export backup and recover cloud version"]);return;
    }
    if(!safeRender()&&!SharedMerge.equal(remote.state,base)){
     pendingRemote=true;status("New shared revision "+remote.revision+" available · finish editing or close profile to synchronize","pending");return;
    }
    const m=SharedMerge.merge(base,snapshot,remote.state);
    if(m.conflicts.length){reportConflict(m.conflicts);return;}
    const violations=EmphoraSoftIntegrity.errors(m.state,new Set(Object.keys(S.byId)));
    if(EmphoraSoftIntegrity.newPrivate(m.state,remote.state))violations.push("Raw private contact import blocked");
    if(!restoreAuthorized&&EmphoraSoftIntegrity.historyLoss(remote.state,m.state))violations.push("Acknowledged business history cannot be removed by ordinary saves");
    if(!restoreAuthorized&&EmphoraSoftIntegrity.duplicateOutreach(remote.state,m.state))violations.push("Duplicate outreach in concurrent updates");
    if(violations.length){reportConflict(violations);return;}
    const size=EmphoraSoftIntegrity.bytes(m.state);
    if(size>EmphoraSoftIntegrity.MAX){status("Not synced · workspace exceeds 1.5 MB; export backup, do not delete records","error");return;}
    const needsWrite=!SharedMerge.equal(m.state,remote.state);
    const ack=needsWrite?await request("PUT",{revision:remote.revision,state:m.state,restore:restoreAuthorized===true}):remote;
    if(suspended)return;
    if(ack.conflict)continue;
    restoreAuthorized=false;
    const latest=pick(),after=SharedMerge.merge(snapshot,latest,ack.state);
    if(after.conflicts.length){reportConflict(after.conflicts);return;}
    const changed=!SharedMerge.equal(latest,after.state);
    base=SharedMerge.clone(ack.state);revision=ack.revision;updatedAt=ack.updatedAt||"";
    if(changed)apply(after.state,true);
    dirty=!SharedMerge.equal(pick(),base);
    const stored=persist();
    if(dirty){status("Cloud save pending…","pending");queue();}
    else if(!stored)status("Saved to shared CRM · browser backup unavailable","ok");
    else if(pendingRemote&&!safeRender())status("Saved to shared CRM · refresh deferred while editing","ok");
    else{if(pendingRemote&&safeRender())render();pendingRemote=false;status("Saved to shared CRM · revision "+revision+(size>=EmphoraSoftIntegrity.MAX*.75?" · capacity "+Math.round(size/EmphoraSoftIntegrity.MAX*100)+"% — export backup and plan capacity":"") ,size>=EmphoraSoftIntegrity.MAX*.75?"pending":"ok");}
    return;
   }
   dirty=true;status("Concurrent update — retrying; local copy retained","pending");queue();
  }catch(e){dirty=!SharedMerge.equal(pick(),base);status("Not synced · "+e.message,"error");}
  finally{busy=false;}
 }
 async function start(){
  if(!enabled())return;
  if(started)return;started=true;
  try{
   const j=JSON.parse(localStorage.getItem(journalKey)||"null");
   if(j&&Number.isSafeInteger(j.revision)&&j.revision>=0&&j.base&&j.base.companies&&EmphoraSoftIntegrity.errors(j.base).length===0){
    base=j.base;revision=j.revision;
    let raw=null;try{raw=JSON.parse(localStorage.getItem(LS_KEY)||"null");}catch{}
    if(!raw||EmphoraSoftIntegrity.errors(raw).length||emptyWorkspace(raw)&&!emptyWorkspace(base)){
     recovering=true;apply(base,false);status("Local copy missing or invalid · recovering acknowledged cloud records","pending");
    }
   }
  }catch{}
  dirty=!SharedMerge.equal(pick(),base);await sync(true);
  poll=setInterval(()=>{if(document.visibilityState==="visible"&&!conflicted)sync(false);},20000);
 }
 function changed(){if(!started||!enabled())return;dirty=!SharedMerge.equal(pick(),base);if(!dirty||conflicted)return;status("Saved locally · cloud save pending","pending");queue();}
 async function manual(){if(!started||suspended)return;if(conflicted){
   if(!safeRender()&&((typeof workspaceEditsPending==="function"&&workspaceEditsPending())||S.drawerId||document.getElementById("modalRoot")?.children.length)){toast("Finish editing or close the profile before conflict recovery.");return;}
   if(!confirm("Conflicting changes are retained locally. Download a backup and load the cloud version? You can reconcile the backup later."))return;
   try{doExport();const r=await request();base=SharedMerge.clone(r.state);revision=r.revision;apply(r.state,true);dirty=false;conflicted=false;restoreAuthorized=false;const stored=persist();status(stored?"Cloud version loaded · local backup download requested":"Cloud version loaded · browser backup unavailable; export again before closing",stored?"ok":"error");}catch(e){status("Conflict recovery failed · "+e.message,"error");}return;
  }
  if(!safeRender()&&S.drawerId){toast("Close the company profile before refreshing shared records");return;}
  await sync(true);if(!conflicted&&!dirty&&safeRender()){render();pendingRemote=false;}
 }
 document.addEventListener("click",e=>{if(e.target.id==="sharedSync")manual();});
 window.addEventListener("online",()=>sync(false));
 window.addEventListener("focus",()=>sync(false));
 window.addEventListener("beforeunload",e=>{if(started&&(dirty||conflicted||typeof workspaceEditsPending==="function"&&(workspaceEditsPending()||workspaceEditsPending("drawer")&&S.drawerId))){e.preventDefault();e.returnValue="";}});
 function authorizeRestore(){restoreAuthorized=true;}
 function cancelRestore(){restoreAuthorized=false;}
 function suspend(){suspended=true;clearTimeout(timer);}
 function resume(){suspended=false;}
 return Object.freeze({start,changed,sync,authorizeRestore,cancelRestore,suspend,resume});
})();

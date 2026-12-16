/* EmphoraSoft UAE contact vault. Only ciphertext ships; decrypted records stay in tab memory. */
"use strict";
const CV=(()=>{
 let rows=[],opened=false,busy=false,restoring=false,query="",limit=50,timeout=null,epoch=0,reauth=false;
 const pagesLocal=()=>window.ORACLE_PAGES_LOCAL===true;
 const workerHost=()=>window.location.hostname==="oracle-intelligence.growth360.workers.dev";
 const format="oracle-intel-contact-vault-v2",iterations=1000000;
 function bytes(s){
  if(typeof s!=="string"||!/^[A-Za-z0-9_-]+$/.test(s)||s.length%4===1)throw Error("Invalid encoding");
  const b=atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"="));
  return Uint8Array.from(b,c=>c.charCodeAt(0));
 }
 async function decrypt(envelope,code,derived=false){
  if(!envelope||envelope.format!==format||envelope.algorithm!=="AES-256-GCM"||envelope.encoding!=="gzip+base64url"||typeof envelope.ciphertext!=="string"||envelope.ciphertext.length>8000000)throw Error("Invalid vault");
  if(envelope.kdf!=="PBKDF2-HMAC-SHA256"||envelope.iterations!==iterations)throw Error("Invalid derivation settings");
  const raw=derived?bytes(code):new TextEncoder().encode(String(code)),iv=bytes(envelope.iv),salt=bytes(envelope.salt);
  if(raw.length<1||raw.length>1024||(derived&&raw.length!==32)||iv.length!==12||salt.length!==16)throw Error("Invalid password or vault parameters");
  let plaintext;
  try{
   const key=derived?await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["decrypt"]):await (async()=>{const material=await crypto.subtle.importKey("raw",raw,"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations},material,{name:"AES-GCM",length:256},false,["decrypt"]);})();
   plaintext=await crypto.subtle.decrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode(format),tagLength:128},key,bytes(envelope.ciphertext));
  }finally{raw.fill(0);}
  if(typeof DecompressionStream!=="function")throw Error("Browser needs an update");
  const stream=new Blob([plaintext]).stream().pipeThrough(new DecompressionStream("gzip"));
  const reader=stream.getReader();let count=0,chunks=[];
  for(;;){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>12000000){await reader.cancel();throw Error("Vault exceeds safety limit");}chunks.push(value);}
  const p=JSON.parse(await new Blob(chunks).text());
  if(p.format!=="oracle-intel-private-contacts-v1"||p.country!=="United Arab Emirates"||!Array.isArray(p.contacts)||p.contacts.length>10000)throw Error("Invalid contact data");
  const seen=new Set(),email=/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
  for(const x of p.contacts){
   if(!x||x.country!==p.country||typeof x.cid!=="string"||!x.cid||typeof x.name!=="string"||!x.name.trim()||typeof x.email!=="string"||!email.test(x.email)||seen.has(x.email.trim().toLowerCase()))throw Error("Invalid or duplicate contact");
   for(const field of ["cid","name","title","email","phone","linkedin","source","match","route","roleStatus","roleSource"])if(typeof x[field]!=="string"||x[field].length>2000)throw Error("Invalid contact field");
   seen.add(x.email.trim().toLowerCase());
  }
  return p.contacts;
 }
 function linked(s){
  try{const u=new URL(s.startsWith("http")?s:"https://"+s);if(u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&(u.hostname==="linkedin.com"||u.hostname.endsWith(".linkedin.com"))&&/^\/(in|pub)\//i.test(u.pathname))return u.href;}catch{}
  return "";
 }
 function record(x,company){
  const c=S.byId[x.cid],url=linked(x.linkedin),blocked=!c||!mProspect(c)||!osAllowed(c,x.name);
  return '<article class="a360-field"><div class="os-line"><b>'+esc(x.name)+'</b>'+(company&&c?'<button class="m-name" data-open="'+esc(c.id)+'">'+esc(c.n)+'</button>':'')+'</div><p>'+esc(x.title||"Designation not supplied")+'</p><p><b>Email:</b> '+esc(x.email)+'</p>'+(x.phone?'<p><b>Phone:</b> '+esc(x.phone)+'</p>':'')+(x.linkedin?'<p><b>LinkedIn:</b> '+(url?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Supplied profile ↗</a>':esc(x.linkedin))+'</p>':'')+'<p class="m-muted">'+esc(x.source+" · "+x.match+" · "+x.roleStatus)+(blocked?" · Excluded or suppressed: research only.":"")+'</p></article>';
 }
 function filtered(){
  const q=query.trim().toLowerCase();
  return rows.filter(x=>!q||[x.name,x.title,x.email,x.phone,x.linkedin,S.byId[x.cid]?.n||x.cid,x.route].some(v=>String(v||"").toLowerCase().includes(q)));
 }
 function results(){
  const a=filtered();return '<p class="m-muted">'+a.length+' matching contacts · '+Math.min(limit,a.length)+' displayed</p>'+a.slice(0,limit).map(x=>record(x,true)).join("")+(a.length>limit?'<button type="button" class="act" data-cv-action="more">Show 50 more</button>':'');
 }
 function panel(c){
  if(pagesLocal())return '<section class="iq"><h3>Contact directory</h3><p class="m-muted">Manage account contacts in the browser-local CRM. The encrypted shared directory is available only in the authenticated workspace.</p></section>';
  if(!opened)return '<section class="iq"><h3>Private UAE contacts</h3><p class="m-muted">Unlock the application to see shared contacts.</p>'+'</section>';
  const a=rows.filter(x=>x.cid===c.id);
  return '<section class="iq" data-cv-private><h3>Private UAE contacts <span class="val">'+a.length+' candidates</span></h3><p class="m-muted">User-supplied, unverified contact details; confirm identity, role, permission and buying authority before outreach.</p>'+a.map(x=>record(x,false)).join("")+(a.length?"":'<p class="m-muted">No matched records in this encrypted package.</p>')+'</section>';
 }
 function desk(){
  if(pagesLocal())return '<section class="chart-card"><h3>Contact directory</h3><p class="m-muted">Account contacts and CRM activity are saved in this browser. Shared encrypted contacts require the authenticated workspace.</p></section>';
  if(!opened)return '<section class="chart-card"><h3>Shared UAE contact vault</h3><p>Unlock the application to see shared contacts.</p>'+'</section>';
  return '<section class="chart-card" data-cv-private><h3>Shared UAE contact vault <span class="val">'+rows.length+' candidates</span></h3><p class="m-muted">Unverified supplied contacts; private read-only directory. Decrypted data clears from memory on lock or refresh; a valid session can restore access. Shared CRM activity uses cloud storage when the sync indicator confirms it.</p>'+'<label class="field">Search private contacts<input id="cvSearch" type="search" autocomplete="off" placeholder="Company, name, title, email or phone" value="'+esc(query)+'"></label><div id="cvResults">'+results()+'</div></section>';
 }
 function touch(){
  if(!opened)return;
  clearTimeout(timeout);timeout=setTimeout(()=>{if(workerHost()&&typeof workspaceEditsPending==="function"&&(workspaceEditsPending()||S.drawerId&&workspaceEditsPending("drawer"))){expire("Idle session locked");const button=document.getElementById("cvSubmit");button.disabled=true;fetch("/__auth/logout",{method:"POST",credentials:"same-origin",cache:"no-store",signal:AbortSignal.timeout(15000)}).then(r=>{if(!r.ok)throw Error("Logout unavailable");}).catch(()=>{document.getElementById("cvMessage").textContent="Workspace locked locally; server sign-out could not be confirmed. Sign in to recover open forms without refreshing.";}).finally(()=>{button.disabled=false;});}else lock(true);},30*60*1000);
 }
 function gate(locked){
  document.body.toggleAttribute("data-app-locked",locked);
  const app=document.getElementById("app"),g=document.getElementById("cvGate");
  app.inert=locked;if(locked)app.setAttribute("aria-hidden","true");else app.removeAttribute("aria-hidden");g.hidden=!locked;
 }
 function lock(reload=true){
  epoch++;rows=[];opened=false;query="";limit=50;clearTimeout(timeout);
  const i=document.getElementById("cvCode");if(i)i.value="";
  gate(true);document.querySelectorAll("[data-cv-private]").forEach(x=>x.replaceChildren());
  if(typeof SharedCRM!=="undefined")SharedCRM.suspend?.();
  if(reload){
   if(workerHost()){try{sessionStorage.removeItem("oracle-intel.once.key");}catch{}fetch("/__auth/logout",{method:"POST",credentials:"same-origin",cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Logout unavailable");window.location.replace("/");}).catch(()=>{document.getElementById("cvMessage").textContent="Workspace locked locally. Server sign-out failed; close this tab or retry signing out.";});}else window.location.reload();
  }
 }
 // Keep unsaved inputs in this tab only. Never persist password or draft text.
 function expire(reason="Session expired"){
  if(reauth&&!opened)return;
  reauth=true;lock(false);
  document.getElementById("cvMessage").textContent=reason+" — sign in here to recover your open forms. Do not refresh or close this tab.";
  document.getElementById("cvCode").focus();
 }
 function restorePrivatePanels(){
  for(const x of document.querySelectorAll("[data-cv-private]")){
   if(x.closest("#drawer")&&S.drawerId&&S.byId[S.drawerId])x.outerHTML=panel(S.byId[S.drawerId]);
   else if(x.closest("#viewRoot"))x.outerHTML=desk();
  }
 }
 async function deriveResumeCode(envelope,code){
  if(envelope.format!==format||envelope.iterations!==iterations||envelope.kdf!=="PBKDF2-HMAC-SHA256")throw Error("Invalid vault");
  const raw=new TextEncoder().encode(code);
  try{const material=await crypto.subtle.importKey("raw",raw,"PBKDF2",false,["deriveBits"]);const k=new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:bytes(envelope.salt),iterations},material,256));try{return btoa(String.fromCharCode(...k)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}finally{k.fill(0);}}finally{raw.fill(0);}
 }
 async function submit(e,derivedCode=null,resumed=false){
  if(e)e.preventDefault();if(busy||opened||(restoring&&e))return;
  const i=document.getElementById("cvCode"),msg=document.getElementById("cvMessage"),b=document.getElementById("cvSubmit"),attempt=epoch;
  let code=derivedCode||i.value;i.value="";busy=true;b.disabled=true;msg.textContent="Signing in…";
  try{
   if(!window.isSecureContext||!crypto.subtle)throw Error("HTTPS and a modern browser are required");
   const recovering=reauth;
   if(recovering&&workerHost()){
    const signed=await fetch("/__auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password:code}),credentials:"same-origin",cache:"no-store"});
    if(!signed.ok)throw Error("Session sign-in failed");
   }
   const response=await fetch(workerHost()?"/data/oracle-intel-contact-vault.json?v=2":"data/oracle-intel-contact-vault.json?v=2",{cache:"no-store",credentials:"same-origin",redirect:"error"});
   if(!response.ok)throw Error("Vault unavailable");
   const envelope=await response.json();
   if(workerHost()&&derivedCode===null){code=await deriveResumeCode(envelope,code);derivedCode=code;}
   const unlocked=await decrypt(envelope,code,derivedCode!==null);
   if(attempt!==epoch)return;
   if(unlocked.some(x=>!S.byId[x.cid]))throw Error("Account references need review");
   if(workerHost()&&!resumed){
    const saved=await fetch("/__auth/vault",{method:"POST",headers:{"Content-Type":"text/plain"},body:code,credentials:"same-origin",cache:"no-store"});
    if(!saved.ok)throw Error("Unable to establish resumable session");
   }
   if(attempt!==epoch)return;
   rows=unlocked;opened=true;query="";limit=50;
   if(typeof SharedCRM!=="undefined"){
    if(recovering){SharedCRM.resume?.();await SharedCRM.start();}else await SharedCRM.start();
   }
   if(attempt!==epoch)return;
   reauth=false;gate(false);
   if(recovering){restorePrivatePanels();if(typeof SharedCRM!=="undefined")SharedCRM.sync?.(false);}else render();
   touch();msg.textContent="";

  }catch(err){lock(false);msg.textContent=reauth?"Unable to sign in. Your open forms remain in this tab; retry without refreshing.":"Unable to sign in. Check the password and connection.";i.focus();}
  finally{code="";busy=false;b.disabled=false;}
 }
 document.addEventListener("click",e=>{
  const b=e.target.closest("[data-cv-action],#cvSide");
  if(!b||!opened)return;
  if(b.id==="cvSide"){if(typeof workspaceEditsPending==="function"&&(workspaceEditsPending()||typeof S!=="undefined"&&S.drawerId&&workspaceEditsPending("drawer"))&&!window.confirm("Lock workspace and discard unsaved form changes? Saved CRM records are retained."))return;lock(true);return;}
  if(b.dataset.cvAction==="more"){limit+=50;document.getElementById("cvResults").innerHTML=results();touch();}
 });
 document.addEventListener("input",e=>{if(opened&&e.target.id==="cvSearch"){query=e.target.value;limit=50;document.getElementById("cvResults").innerHTML=results();touch();}});
 document.addEventListener("submit",e=>{if(e.target.id==="cvForm")return submit(e);});
 document.addEventListener("pointerdown",touch);document.addEventListener("keydown",touch);
 document.addEventListener("DOMContentLoaded",async()=>{
  if(pagesLocal()){
   gate(false);
   document.getElementById("cvSide").style.display="none";
   const status=document.getElementById("sharedStatus");
   status.textContent="Browser-local CRM · not synced across users";
   status.title="Use Export and Import to back up or move your work. No shared cloud storage on GitHub Pages.";
   render();
   return;
  }
  if(!workerHost())return;
  restoring=true;const b=document.getElementById("cvSubmit"),msg=document.getElementById("cvMessage");b.disabled=true;msg.textContent="Restoring secure session…";
  try{
   const r=await fetch("/__auth/resume",{method:"POST",credentials:"same-origin",cache:"no-store"});
   if(r.status===401){window.location.reload();return;}
   if(r.ok){const {key}=await r.json();if(typeof key==="string"&&/^[A-Za-z0-9_-]{43}$/.test(key)){await submit(null,key,true);return;}}
   let legacy=null;try{legacy=sessionStorage.getItem("oracle-intel.once.key");sessionStorage.removeItem("oracle-intel.once.key");}catch{}
   if(legacy){await submit(null,legacy);return;}
   msg.textContent="Enter the application password to restore access.";
  }catch{msg.textContent="Session restoration unavailable. Sign in again.";}
  finally{restoring=false;b.disabled=false;}
 });
 window.addEventListener("pagehide",()=>{if(!pagesLocal())lock(false);});
 window.addEventListener("pageshow",e=>{if(e.persisted&&!pagesLocal()){if(workerHost())window.location.reload();else lock(true);}});
 return Object.freeze({panel,desk,decrypt,linked,expire});
})();
function cvPanel(c){return CV.panel(c);}
function cvDesk(){return CV.desk();}

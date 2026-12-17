/* Shared browser/Worker state invariants, no mutation or network. */
const EmphoraSoftIntegrity=(()=>{
 const MAX=1500000,object=x=>!!x&&typeof x==="object"&&!Array.isArray(x),str=x=>typeof x==="string"&&!!x.trim();
 const date=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
 const money=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&Number.isSafeInteger(Math.round(x*100)),cents=x=>Math.round(x*100);
 const bytes=s=>new TextEncoder().encode(JSON.stringify(s)).length;
 const safe=(x,d=0)=>d<=40&&(x===null||typeof x==="string"||typeof x==="boolean"||typeof x==="number"&&Number.isFinite(x)||Array.isArray(x)&&x.every(v=>safe(v,d+1))||object(x)&&Object.keys(x).every(k=>!["__proto__","prototype","constructor"].includes(k)&&safe(x[k],d+1)));
 const modules={outreach:["touches","plans","relationships","drafts","suppression"],fieldSales:["visits"],meetings:["records","requirements","actions"],opportunities:["records","stakeholders","milestones"],commercial:["records","versions","events","collections"]};
 function errors(s,ids=null){
  if(!object(s)||!object(s.companies)||!safe(s))return ["Invalid workspace envelope"];
  const e=[],add=x=>{if(e.length<30&&!e.includes(x))e.push(x);},known=cid=>str(cid)&&(!ids||ids.has(cid));
  if(s.settings!==undefined&&!object(s.settings))add("Invalid settings");
  for(const [cid,r] of Object.entries(s.companies)){
   if(!known(cid)||!object(r)){add("Invalid company reference");continue;}
   for(const k of ["people","activity","fetched"])if(r[k]!==undefined&&(!Array.isArray(r[k])||!r[k].every(object)))add("Invalid company "+k);
   if(r.value!=null&&r.value!==""&&!money(r.value))add("Invalid legacy pipeline value");
  }
  for(const [k,lists] of Object.entries(modules)){if(s[k]===undefined)continue;if(!object(s[k])){add("Invalid "+k);continue;}for(const l of lists)if(s[k][l]!==undefined&&(!Array.isArray(s[k][l])||!s[k][l].every(object)))add("Invalid "+k+"."+l);}
  if(s.forecast!==undefined&&(!object(s.forecast)||s.forecast.start&&!date(s.forecast.start)||s.forecast.target!=null&&s.forecast.target!==""&&!money(s.forecast.target)||s.forecast.days!==undefined&&![30,90,180,365].includes(s.forecast.days)))add("Invalid forecast");
  if(e.length)return e;
  const list=(k,l)=>s[k]?.[l]||[],index=(rows,label,key=x=>x.id)=>{const m=new Map();for(const x of rows){const id=key(x);if(!str(id)||m.has(id))add("Missing or duplicate "+label+" identity");else m.set(id,x);}return m;};
  const visits=list("fieldSales","visits"),vi=index(visits,"visit"),meetings=list("meetings","records"),mi=index(meetings,"meeting"),reqs=list("meetings","requirements"),ri=index(reqs,"requirement"),ops=list("opportunities","records"),oi=index(ops,"opportunity"),prs=list("commercial","records"),pi=index(prs,"proposal"),versions=list("commercial","versions"),vsi=index(versions,"proposal version"),receipts=list("commercial","collections");
  for(const [k,l] of [["meetings","actions"],["opportunities","stakeholders"],["opportunities","milestones"],["commercial","events"],["commercial","collections"],["outreach","touches"]])index(list(k,l),k+"."+l);
  for(const l of ["plans","relationships","drafts","suppression"])index(list("outreach",l),"outreach."+l,x=>l==="drafts"?[x.key,x.kind,x.channel].join("|"):l==="suppression"?[x.cid,String(x.person||"").trim().toLowerCase()].join("|"):x.key);
  for(const l of modules.outreach)for(const x of list("outreach",l))if(!known(x.cid))add("Invalid outreach account");
  const mins=x=>typeof x==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x)?Number(x.slice(0,2))*60+Number(x.slice(3)):NaN,schedule=new Map();
  for(const v of visits){const t=mins(v.time);if(!known(v.cid)||!date(v.date)||!Number.isFinite(t)||!Number.isInteger(v.duration)||v.duration<15||v.duration>240||t+v.duration>1440||!["Proposed","Confirmed","Completed","Cancelled"].includes(v.status))add("Invalid field visit");if(v.status!=="Cancelled"&&Number.isFinite(t)){const day=schedule.get(v.date)||[];day.push([t,t+v.duration]);schedule.set(v.date,day);}}
  for(const day of schedule.values()){day.sort((a,b)=>a[0]-b[0]);let end=-1;for(const [a,b] of day){if(a<end)add("Overlapping field visits");end=Math.max(end,b);}}
  const linkedVisits=new Set();
  for(const m of meetings){if(!known(m.cid)||!date(m.date)||!Number.isFinite(mins(m.time))||!["Proposed","Confirmed","Held","Cancelled","No show"].includes(m.status))add("Invalid meeting");if(m.visitId){if(vi.get(m.visitId)?.cid!==m.cid||linkedVisits.has(m.visitId))add("Invalid or duplicate meeting visit link");linkedVisits.add(m.visitId);}}
  for(const x of [...reqs,...list("meetings","actions")])if(mi.get(x.meetingId)?.cid!==x.cid||!known(x.cid))add("Invalid meeting child reference");
  const linkedReq=new Set();
  for(const o of ops){if(!known(o.cid)||!["Discovery","Qualified","Presales","Proposal preparation","On hold","Closed lost"].includes(o.stage)||o.value!=null&&o.value!==""&&!money(o.value)||o.probability!=null&&o.probability!==""&&(!money(o.probability)||o.probability>100))add("Invalid opportunity");if(o.requirementId){if(ri.get(o.requirementId)?.cid!==o.cid||linkedReq.has(o.requirementId))add("Invalid or duplicate opportunity requirement link");linkedReq.add(o.requirementId);}}
  for(const l of ["stakeholders","milestones"])for(const x of list("opportunities",l))if(!oi.has(x.opId))add("Invalid opportunity child reference");
  const linkedOp=new Set(),versionNumbers=new Set(),amounts=new Map(),references=new Set();
  for(const v of versions){const k=v.proposalId+"|"+v.number;if(!pi.has(v.proposalId)||!Number.isInteger(v.number)||v.number<1||versionNumbers.has(k))add("Invalid or duplicate proposal version");versionNumbers.add(k);}
  for(const p of prs){if(!known(p.cid)||oi.get(p.opId)?.cid!==p.cid||linkedOp.has(p.opId)||vsi.get(p.versionId)?.proposalId!==p.id||!["Draft","Approved","Submitted","Negotiation","Won","Lost","Withdrawn"].includes(p.status))add("Invalid proposal or version link");linkedOp.add(p.opId);if(p.status==="Won"){const c=p.commitment;if(!object(c)||!money(c.amount)||c.amount<=0||!date(c.date)||!date(c.due)||c.due<c.date||vsi.get(c.versionId)?.proposalId!==p.id||!str(c.evidence))add("Invalid signed commitment");}}
  for(const x of list("commercial","events"))if(!pi.has(x.proposalId)||vsi.get(x.versionId)?.proposalId!==x.proposalId||!date(x.date))add("Invalid commercial event");
  for(const x of receipts){const p=pi.get(x.proposalId),k=x.proposalId+"|"+String(x.reference||"").trim().toLowerCase();if(p?.status!=="Won"||!object(p.commitment)||!money(x.amount)||x.amount<=0||!date(x.date)||x.date<p.commitment.date||!str(x.reference)||references.has(k)){add("Invalid or duplicate receipt");continue;}references.add(k);amounts.set(x.proposalId,(amounts.get(x.proposalId)||0)+cents(x.amount));}
  for(const [id,n] of amounts)if(!money(pi.get(id)?.commitment?.amount)||n>cents(pi.get(id).commitment.amount))add("Collections exceed signed commitment");
  return e;
 }
 function privateRows(s){const a=new Set();for(const [cid,r] of Object.entries(s?.companies||{}))for(const p of Array.isArray(r?.people)?r.people:[])if(p?.privateCandidate||p?.privateEmail||p?.privateSource||p?.privateRoleSource)a.add(cid+"|"+JSON.stringify(Object.keys(p).sort().map(k=>[k,p[k]])));return a;}
 function newPrivate(next,prior){const prev=privateRows(prior);return [...privateRows(next)].some(x=>!prev.has(x));}
 // Ordinary saves must never remove acknowledged business history. Contact deletion,
 // editable drafts and event-attendance toggles remain supported by existing controls.
 function historyLoss(prior,next){
  for(const [id,r] of Object.entries(prior?.companies||{})){
   const n=next?.companies?.[id];if(!object(n))return true;
   for(const k of ["activity","fetched"])if(Array.isArray(r[k])&&r[k].length>(Array.isArray(n[k])?n[k].length:0))return true;
  }
  for(const k of [...Object.keys(modules),"forecast"])if(Object.hasOwn(prior||{},k)&&!Object.hasOwn(next||{},k))return true;
  for(const [k,l] of [["outreach","touches"],["fieldSales","visits"],["meetings","records"],["meetings","requirements"],["meetings","actions"],["opportunities","records"],["opportunities","stakeholders"],["opportunities","milestones"],["commercial","records"],["commercial","versions"],["commercial","events"],["commercial","collections"]]){
   const before=prior?.[k]?.[l]||[],after=new Map((next?.[k]?.[l]||[]).map(x=>[x.id,x]));
   if(before.some(x=>!after.has(x.id)))return true;
   if(k==="commercial"&&["events","collections"].includes(l)&&before.some(x=>{const n=after.get(x.id);return Object.keys(x).length!==Object.keys(n).length||Object.keys(x).some(key=>JSON.stringify(x[key])!==JSON.stringify(n[key]));}))return true;
  }
  return false;
 }
 // Do not introduce additional identical outreach logs in concurrent snapshots.
 // Existing legacy duplicates, if any, do not block unrelated edits.
 function duplicateOutreach(prior,next){
  const norm=v=>String(v||"").trim().toLowerCase().replace(/\s+/g," ");
  const counts=s=>{const m=new Map();for(const x of s?.outreach?.touches||[]){const k=JSON.stringify([x.cid,norm(x.person),x.channel,norm(x.body)]);m.set(k,(m.get(k)||0)+1);}return m;};
  const old=counts(prior);return [...counts(next)].some(([k,n])=>n>1&&n>(old.get(k)||0));
 }
 return Object.freeze({MAX,bytes,errors,newPrivate,historyLoss,duplicateOutreach});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=EmphoraSoftIntegrity;


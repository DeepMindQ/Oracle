/* Read-only imported discovery workbench. No CRM mutations. */
(function(g){
"use strict";
const value=(a,k)=>String(a[k]??"");
const present=(a,k)=>!!value(a,k).trim()&&!/^not (publicly verified|applicable)/i.test(value(a,k));
const safeURL=s=>{try{const u=new URL(s);return ["https:","http:"].includes(u.protocol)&&!u.username&&!u.password?u.href:"";}catch{return "";}};
const missing="Not publicly verified";
const norm=s=>String(s||"").normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
const map2={"Oracle Adoption Evidence":"Evidence Signal (from source)","Oracle Evidence URL":"Evidence URL","Commercial Opportunity":"Intelligence Signal (why EmphoraSoft can sell now)","Recommended Service":"Recommended EmphoraSoft Service","Commercial Entry Strategy":"Commercial Entry Point","Target Decision-Maker Role":"Target Buyer Role","Named Decision Maker":"Named Decision Maker (verified in source)","Opportunity Priority":"Priority","Research Status":"Research Date & Status"};
const invalidNames=/^(contact us|scale your multi-latin revenue|why a government contractor|just|opensearch|🚀 new batch announcement|solved mcdonald's)$/i;
// Evidence-derived name repairs retain original source text; no external adoption claim is added.
const nameRepairs={"E14-0322":"Aphex BioCleanse Systems","E14-0339":"Lfplaza Group","E14-0343":"Gymshark"};
const evidenceExceptions={"E14-0334":"Embedded banking service integration; not evidence of internal adoption","E14-0337":"Implementation supplier, not the customer named in source","E14-0329":"Source snippet describes another organisation; internal adoption unverified"};

function consolidate(first,second,canonical=[]){
 const byName=new Map(),quarantine=[],raw=[...first.accounts.map(a=>({raw:a,batch:1})),...second.map(a=>({raw:a,batch:2}))];
 const canonicalNames=new Set(canonical.map(c=>norm(c.n)));
 for(const {raw:a,batch} of raw){
  const n={...a};if(batch===2){for(const [dest,src] of Object.entries(map2))n[dest]=a[src]||missing;
   for(const k of Object.keys(first.accounts[0]||{}))if(!(k in n)&&k!=="foundation")n[k]=missing;
   n.Segment=/netsuite/i.test(a["Oracle Product"])?"NetSuite":"Oracle Enterprise";n["Operating Geography"]=a.Country===missing?missing:[a.Country,a.Region].filter(Boolean).join(" · ");n["Research Date"]=String(a["Research Date & Status"]||"").split(" | ")[0]||missing;
   n["Headquarters"]=missing; // country of customer story is not necessarily HQ
  }
  const originalName=n["Account Name"];
  if(nameRepairs[n["Account ID"]])n["Account Name"]=nameRepairs[n["Account ID"]];
  const key=norm(n["Account Name"]),reasons=[];
  if(evidenceExceptions[n["Account ID"]])reasons.push(evidenceExceptions[n["Account ID"]]);
  if(!key||invalidNames.test(n["Account Name"]))reasons.push("Extracted page title or ambiguous identity");
  if(/achieves-built-for-netsuite-status|\/contactus\.shtml/i.test(n["Oracle Evidence URL"]||""))reasons.push("Vendor integration or generic page; not proof of internal adoption");
  if(canonicalNames.has(key)||a.foundation?.status==="Existing-name overlap")reasons.push("Existing canonical account overlap");
  if(byName.has(key))reasons.push("Cross-batch name duplicate");
  const originalPriority=n["Opportunity Priority"];
  const stale=/\b(?:201[0-9]|202[0-3])\b|aged evidence/i.test(n["Oracle Adoption Evidence"]||"");
  const noTrigger=/no recent buying signal|no active buying signal/i.test(n["Business Trigger"]||"");
  if(originalPriority==="P1"&&(stale||noTrigger||!present(n,"Business Trigger")))n["Opportunity Priority"]="P2";
  n.foundation={...a.foundation,originalName,batch,status:reasons.length?"Quarantined":"Qualification pending",reasons,originalPriority,evidence_validation:"Imported; not independently verified",commercial_validation:"Hypothesis only",identity_fields_present:["Corporate Website","LinkedIn Company Profile","Headquarters","Employee Size"].filter(k=>present(n,k)).length};
  if(reasons.length){quarantine.push(n);continue;}
  byName.set(key,n);
 }
 return {accounts:[...byName.values()],quarantine,rawCount:raw.length};
}
const score=a=>["Corporate Website","LinkedIn Company Profile","Headquarters","Employee Size"].filter(k=>present(a,k)).length*10+(a["Evidence Grade"]==="A"?8:0)+(a["Opportunity Priority"]==="P1"?5:0)+(safeURL(a["News URL"])?3:0);
const shortlist=rows=>rows.filter(a=>a.Segment==="NetSuite"&&a["Evidence Grade"]!=="C"&&a.foundation?.status==="Qualification pending"&&safeURL(a["Oracle Evidence URL"])&&safeURL(a["Corporate Website"])&&!/government|public sector|technology & software/i.test(a.Industry||"")&&!/hospital district|university|municipality/i.test(a["Account Name"])&&!/10,001|1,001-5,000|11-50|2-10/i.test(a["Employee Size"]||"")).sort((a,b)=>score(b)-score(a)||a["Account Name"].localeCompare(b["Account Name"])).slice(0,25);
g.DFDiscovery={shortlist,score,safeURL,consolidate};
let data=null,pending=null;
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n;};
const link=(url,label)=>{const href=safeURL(url);if(!href)return el("span","Not publicly verified");const n=el("a",label);n.href=href;n.target="_blank";n.rel="noopener noreferrer";return n;};
const field=(root,k,v)=>{const p=el("p");p.append(el("strong",k+": "),document.createTextNode(v||"Not publicly verified"));root.append(p);};
const select=(label,options)=>{const wrapper=el("label",label+" ");const s=el("select");for(const x of options){const o=el("option",x||"All");o.value=x;s.append(o);}wrapper.append(s);return [wrapper,s];};
function view(root,pack,{publicDemo=false}={}){
 const rows=pack.accounts;
 root.replaceChildren();
 const wrap=el("div",undefined,"m-workspace"),head=el("header",undefined,"m-heading");head.append(el("h2","Oracle market discovery"),el("p","Imported research • qualification pending • no CRM or pipeline commitments"));wrap.append(head);
 const top=shortlist(rows),summary=el("div",undefined,"m-kpis");
 for(const [label,n] of [["Source rows",pack.rawCount],["Discovery review",rows.length],["Quarantined / overlaps",pack.quarantine.length],["NetSuite",rows.filter(a=>a.Segment==="NetSuite").length],["Oracle Enterprise reserve",rows.filter(a=>a.Segment==="Oracle Enterprise").length],["Demo review shortlist",top.length]]){const c=el("div",undefined,"m-kpi");c.append(el("span",label),el("strong",String(n)));summary.append(c);}
 wrap.append(summary,el("p","Evidence grades and priorities are supplied by the research agent, not independently confirmed. The shortlist prioritises identity completeness and source availability; it is not an eligible or qualified prospect list.","m-muted"));
 const filter=el("div",undefined,"m-filter"),q=el("input");q.type="search";q.placeholder="Search imported accounts";q.setAttribute("aria-label","Search imported accounts");
 const [cl,country]=select("Country / operating geography",["",...new Set(rows.map(a=>a.Country||a["Operating Geography"]||missing))].sort()),[fl,f]=select("Product family",["","NetSuite","Oracle Enterprise"]),[gl,grade]=select("Evidence grade",["","A","B","C"]),[il,ind]=select("Industry",["",...new Set(rows.map(a=>a.Industry).filter(Boolean))].sort()),[pl,priority]=select("Priority",["","P1","P2","P3"]);
 const b=el("button","Show demo shortlist","act");b.type="button";b.setAttribute("aria-pressed","false");filter.append(q,fl,gl,il,pl,cl,b);wrap.append(filter);
 const count=el("p"),list=el("div"),detail=el("section",undefined,"chart-card");detail.hidden=true;wrap.append(count,detail,list);const audit=el("details"),auditTitle=el("summary","Quarantined source rows ("+pack.quarantine.length+")");audit.append(auditTitle);for(const a of pack.quarantine){const p=el("p");p.append(el("strong",a["Account Name"]+" · "),document.createTextNode(a.foundation.reasons.join("; ")+" · "),link(a["Oracle Evidence URL"],"Source"));audit.append(p);}wrap.append(audit);root.append(wrap);
 let only=false,limit=50;
 const show=a=>{detail.replaceChildren();detail.hidden=false;const close=el("button","Close account","ghost-btn");close.type="button";close.onclick=()=>{detail.hidden=true;};detail.append(close,el("h3",a["Account Name"]),el("p","Discovery candidate • "+(a.foundation?.status||"Qualification pending"),"m-muted"));
 for(const k of ["Business Description","Industry","Country","Region","Operating Geography","Headquarters","Employee Size","Oracle Product","Oracle Relationship","Oracle Adoption Evidence","Evidence Date","Relevant Business News","News Date","Business Trigger","Commercial Opportunity","Recommended Service","Commercial Entry Strategy","Target Decision-Maker Role"])field(detail,k,value(a,k));if(!publicDemo)field(detail,"Named Decision Maker",value(a,"Named Decision Maker"));
 for(const [k,label] of [["Corporate Website","Corporate website"],["LinkedIn Company Profile","Company LinkedIn"],["Oracle Evidence URL","Oracle evidence"],["News URL","News source"]]){const p=el("p");p.append(link(a[k],label));detail.append(p);}
 field(detail,"Source batch",String(a.foundation.batch));field(detail,"Imported priority",a.foundation.originalPriority);field(detail,"Next action","Confirm current Oracle deployment, responsible buyer, eligibility, incumbent delivery arrangements and appetite for the proposed service before outreach.");if(!publicDemo){detail.append(el("p","Original imported fields remain available below.","m-muted"));const extra=el("details"),sum=el("summary","Full source record");extra.append(sum);for(const [k,v] of Object.entries(a))if(k!=="foundation")field(extra,k,String(v??""));detail.append(extra);}detail.scrollIntoView({block:"nearest"});};
 function refresh(){const term=q.value.toLowerCase().trim(),source=only?top:rows;const matched=source.filter(a=>(!f.value||a.Segment===f.value)&&(!grade.value||a["Evidence Grade"]===grade.value)&&(!ind.value||a.Industry===ind.value)&&(!priority.value||a["Opportunity Priority"]===priority.value)&&(!country.value||(a.Country||a["Operating Geography"]||missing)===country.value)&&(!term||["Account Name","Oracle Product","Industry","Country","Operating Geography","Headquarters","Corporate Website"].some(k=>value(a,k).toLowerCase().includes(term))));count.textContent=matched.length+" matching discovery records";list.replaceChildren();for(const a of matched.slice(0,limit)){const card=el("article",undefined,"chart-card");const name=el("button",a["Account Name"],"m-name");name.type="button";name.onclick=()=>show(a);card.append(name,el("p",[a.Segment,a["Oracle Product"],a.Industry,a["Opportunity Priority"],"Grade "+a["Evidence Grade"]].filter(Boolean).join(" · ")),el("p",value(a,"Commercial Opportunity")),link(a["Oracle Evidence URL"],"Evidence source"));list.append(card);}if(matched.length>limit){const more=el("button","Show more","ghost-btn");more.type="button";more.onclick=()=>{limit+=50;refresh();};list.append(more);}if(!matched.length)list.append(el("p","No matching discovery records."));}
 for(const input of [q,f,grade,ind,priority,country])input.addEventListener(input===q?"input":"change",()=>{limit=50;detail.hidden=true;refresh();});b.onclick=()=>{only=!only;b.textContent=only?"Show all discovery":"Show demo shortlist";b.setAttribute("aria-pressed",String(only));limit=50;detail.hidden=true;refresh();};refresh();
}
g.DFDiscovery.renderReadOnly=(root,pack)=>view(root,pack,{publicDemo:true});
g.dfDiscoveryRender=function(){const root=document.getElementById("viewRoot");document.getElementById("viewTitle").textContent="Discovery intelligence";document.getElementById("topCounts").textContent="Source research and reconciliation";document.getElementById("viewFilters").replaceChildren();if(data){view(root,data);return;}root.replaceChildren(el("p","Loading discovery research…"));if(!pending)pending=Promise.all(["data/discovery-stage1.json","data/discovery-stage2.json"].map(url=>fetch(url,{credentials:"same-origin"}).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json();}))).then(([a,b])=>{if(!Array.isArray(a.accounts)||!Array.isArray(b))throw Error("Unexpected discovery dataset");data=consolidate(a,b,window.SEED_COMPANIES||[]);return data;}).finally(()=>{pending=null;});pending.then(p=>{if(S.view==="discovery"&&!document.body.hasAttribute("data-app-locked"))view(root,p);}).catch(()=>{if(S.view==="discovery"){root.replaceChildren(el("p","Discovery dataset unavailable. Retry."));const retry=el("button","Retry","act");retry.onclick=g.dfDiscoveryRender;root.append(retry);}});};
})(typeof window==="undefined"?globalThis:window);


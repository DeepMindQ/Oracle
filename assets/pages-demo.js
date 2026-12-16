/* Read-only public market-data demo. No CRM, storage, contacts or authentication APIs. */
(function(g){
"use strict";
const fields=["Account ID","Account Name","Segment","Business Description","Industry","Country","Region","Operating Geography","Headquarters","Employee Size","Oracle Product","Oracle Relationship","Oracle Adoption Evidence","Evidence Date","Relevant Business News","News Date","Business Trigger","Commercial Opportunity","Recommended Service","Commercial Entry Strategy","Target Decision-Maker Role","Corporate Website","LinkedIn Company Profile","Oracle Evidence URL","News URL","Opportunity Priority","Evidence Grade"];
const project=a=>{
 const row=Object.fromEntries(fields.filter(k=>typeof a[k]==="string").map(k=>[k,a[k]]));
 if(row["LinkedIn Company Profile"]&&!/^https?:\/\/(?:[a-z]+\.)?linkedin\.com\/company\//i.test(row["LinkedIn Company Profile"]))delete row["LinkedIn Company Profile"];
 const f=a.foundation||{};
 row.foundation={batch:f.batch,status:f.status,reasons:Array.isArray(f.reasons)?f.reasons.map(String):[],originalPriority:f.originalPriority};
 return row;
};
const packForDemo=(a,b,c)=>{const p=g.DFDiscovery.consolidate(a,b,c);return {rawCount:p.rawCount,accounts:p.accounts.map(project),quarantine:p.quarantine.map(project)};};
g.OraclePagesDemo={project,packForDemo};
if(typeof document==="undefined")return;
const root=document.getElementById("viewRoot"),title=document.getElementById("viewTitle"),counts=document.getElementById("topCounts");
if(location.origin!=="https://deepmindq.github.io"||location.pathname!=="/Oracle/demo.html"){root.textContent="This password-free preview is available only on the designated GitHub Pages demo.";return;}
const el=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
let pack,canonical=[],current="discovery";
function show(){
 for(const button of document.querySelectorAll("[data-demo-view]"))button.classList.toggle("active",button.dataset.demoView===current);
 if(!pack)return;
 if(current==="discovery"){title.textContent="Discovery Intelligence";counts.textContent="Read-only · imported research and commercial hypotheses";g.DFDiscovery.renderReadOnly(root,pack);return;}
 title.textContent="Company Universe";counts.textContent=canonical.length+" canonical accounts · read-only";
 root.replaceChildren();
 const input=el("input");input.type="search";input.placeholder="Search canonical companies";input.setAttribute("aria-label","Search canonical companies");
 const list=el("div"),summary=el("p");
 function draw(){const q=input.value.toLowerCase();const rows=canonical.filter(a=>[a.n,a.ind,a.sub,a.hq,a.tech].some(v=>String(v||"").toLowerCase().includes(q)));summary.textContent=rows.length+" matching companies";list.replaceChildren();for(const a of rows){const card=el("article");card.className="chart-card";card.append(el("h3",a.n),el("p",[a.sub||a.ind,a.hq,a.size].filter(Boolean).join(" · ")),el("p",a.tech||"Oracle technology not publicly verified"));if(g.DFDiscovery.safeURL(a.web)){const link=el("a","Corporate website");link.href=g.DFDiscovery.safeURL(a.web);link.target="_blank";link.rel="noopener noreferrer";card.append(link);}list.append(card);}}
 input.addEventListener("input",draw);root.append(input,summary,list);draw();
}
for(const b of document.querySelectorAll("[data-demo-view]"))b.addEventListener("click",()=>{current=b.dataset.demoView;document.getElementById("app").classList.remove("m-sidebar-open");document.getElementById("m-menu").setAttribute("aria-expanded","false");show();});
const menu=document.getElementById("m-menu");menu.addEventListener("click",()=>{const app=document.getElementById("app");const open=app.classList.toggle("m-sidebar-open");menu.setAttribute("aria-expanded",String(open));});
async function load(){try{const [a,b,c]=await Promise.all(["data/discovery-stage1.json","data/discovery-stage2.json","data/companies.json"].map(path=>fetch(path,{credentials:"omit",cache:"no-store"}).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json();})));if(a.accounts?.length!==392||b.length!==900||!Array.isArray(c))throw Error("Invalid market data");canonical=c.map(({id,n,ind,sub,hq,size,tech,web})=>({id,n,ind,sub,hq,size,tech,web}));pack=packForDemo(a,b,canonical);show();}catch{root.replaceChildren(el("p","Demo dataset unavailable."));const retry=el("button","Retry");retry.type="button";retry.addEventListener("click",load);root.append(retry);}}
load();
})(typeof window==="undefined"?globalThis:window);

/* Read-only public market-data demo. No CRM, storage, contacts or authentication APIs. */
(function(g){
"use strict";
const fields=["Account ID","Account Name","Segment","Business Description","Industry","Country","Region","Operating Geography","Headquarters","Employee Size","Oracle Product","Oracle Relationship","Oracle Adoption Evidence","Evidence Date","Relevant Business News","News Date","Business Trigger","Commercial Opportunity","Recommended Service","Commercial Entry Strategy","Target Decision-Maker Role","Corporate Website","LinkedIn Company Profile","Oracle Evidence URL","News URL","Opportunity Priority","Evidence Grade","Implementation Partner","Annual Revenue","Current Technology Stack","Research Date"];
const project=a=>{
 const row=Object.fromEntries(fields.filter(k=>typeof a[k]==="string").map(k=>[k,a[k]]));
 if(row["LinkedIn Company Profile"]&&!/^https?:\/\/(?:[a-z]+\.)?linkedin\.com\/company\//i.test(row["LinkedIn Company Profile"]))delete row["LinkedIn Company Profile"];
 const name=a["Named Decision Maker"];
 // Quoted names sometimes recur in the source narrative. Omit those excerpts.
 if(name&&!/^not (publicly verified|applicable)/i.test(name))delete row["Oracle Adoption Evidence"];
 for(const [k,v] of Object.entries(row)){
  if(/^not (publicly verified|applicable)|^enter the region and industry/i.test(v)
    ||(!/^https?:\/\//i.test(v)&&/(?:[ ().+-]*\d){10,}/.test(v)))delete row[k];
  else if(!/^https?:\/\//i.test(v))row[k]=v.replace(/&quot;/g,'"').replace(/&#x27;|&#39;/g,"'").replace(/&amp;/g,"&");
 }
 const f=a.foundation||{};
 row.foundation={batch:f.batch,status:f.status,reasons:Array.isArray(f.reasons)?f.reasons.map(String):[],originalPriority:f.originalPriority};
 return row;
};
const packForDemo=(a,b,c)=>{const p=g.DFDiscovery.consolidate(a,b,c);return {rawCount:p.rawCount,accounts:p.accounts.map(project),quarantine:p.quarantine.map(project)};};
g.OraclePagesDemo={project,packForDemo};
})(typeof window==="undefined"?globalThis:window);

/* The public workspace has no authenticated state. Only the build-time projection is read. */
(function(){
"use strict";
if (typeof document==="undefined") return;
const $=id=>document.getElementById(id);
const root=$("viewRoot"), dialog=$("profile"), search=$("search"), results=$("globalSearchResults");
if(location.origin!=="https://deepmindq.github.io" || location.pathname!=="/Oracle/demo.html"){
  root.textContent="This preview is available only on the designated GitHub Pages site.";
  return;
}
const nav=[...document.querySelectorAll("[data-view]")];
const titles=new Map(nav.map(b=>[b.dataset.view,b.textContent.trim()]));
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const url=DFDiscovery.safeURL;
const link=(u,label)=>url(u)?`<a href="${esc(url(u))}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:"";
const links=a=>[link(a.web,"Website"),link(a.linkedin,"Company LinkedIn"),link(a.source,"Oracle evidence"),link(a.newsUrl,"News")].filter(Boolean).join(" · ");
const btn=(key,id,label,cls="gr-btn")=>`<button type="button" class="${cls}" data-${key}="${esc(id)}">${esc(label)}</button>`;
const go=(id,label=titles.get(id))=>btn("go",id,label);
const name=a=>btn("account",a.id,a.name,"gr-company");
const head=(title,desc,action="")=>`<div class="gr-section-head"><div><h3>${esc(title)}</h3><p>${esc(desc)}</p></div>${action}</div>`;
const section=(title,desc,body,action)=>`<section class="gr-section">${head(title,desc,action)}${body}</section>`;
const facts=rows=>`<dl class="pd-facts">${rows.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v||"Research required")}</dd></div>`).join("")}</dl>`;
const cards=rows=>`<div class="pd-counts">${rows.map(([label,v,view,sub])=>`<${view?"button":"div"} class="m-kpi" ${view?`data-go="${view}"`:""}><span>${esc(label)}</span><strong>${esc(v)}</strong>${sub?`<small>${esc(sub)}</small>`:""}</${view?"button":"div"}>`).join("")}</div>`;
const table=(labels,rows)=>`<div class="pd-table"><table><thead><tr>${labels.map(l=>`<th scope="col">${esc(l)}</th>`).join("")}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${cell}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const opts=(values,value)=>values.map(v=>{
  const [id,label]=Array.isArray(v)?v:[v,v];
  return `<option value="${esc(id)}" ${String(id)===String(value)?"selected":""}>${esc(label)}</option>`;
}).join("");
const select=(id,label,values,value)=>`<label>${esc(label)}<select id="${id}">${opts(values,value)}</select></label>`;
const pill=text=>`<span class="gr-tag">${esc(text)}</span>`;
const note=s=>`<p class="gr-note">${esc(s)}</p>`;
const count=n=>n.toLocaleString("en-US");
const norm=s=>String(s||"").normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Dubai"}).format(new Date());
const date=offset=>new Date(Date.parse(today)+offset*86400000).toISOString().slice(0,10);
const niceDate=offset=>new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(date(offset)));
const gap="To verify";
let data, companies, direct, partners, discovered, shortlist, ranked, all, byId, selected, view, importedSignals, shortlistIds;
const compared=new Set(), prefs=new Map();
let filter, list, lastFocus, reportDays=90, sampleId="Atlas", channel="Email";

function discovery(a){
  const trigger=a["Business Trigger"];
  return {id:a["Account ID"],name:a["Account Name"],market:a.Country||a["Operating Geography"]||a.Headquarters,
    web:a["Corporate Website"],linkedin:a["LinkedIn Company Profile"],industry:a.Industry,
    source:a["Oracle Evidence URL"],evidence:a["Oracle Adoption Evidence"],reviewed:a["Research Date"],
    product:a["Oracle Product"],family:a.Segment,role:a["Target Decision-Maker Role"],services:[a["Recommended Service"]].filter(Boolean),
    news:a["Relevant Business News"],newsUrl:a["News URL"],trigger:/no (recent|active)/i.test(trigger)?"":trigger,
    vendor:a["Implementation Partner"],entry:a["Commercial Entry Strategy"],hypothesis:a["Commercial Opportunity"],
    team:a["Employee Size"],revenue:a["Annual Revenue"],business:a["Business Description"],priority:a["Opportunity Priority"],
    grade:a["Evidence Grade"],batch:a.foundation.batch,original:a.foundation.originalPriority,raw:a,route:"Discovery"};
}
function canonical(c){
  const p=c.proof;
  return {...c,source:p.technology?.url,evidence:p.technology?.text,business:p.business?.text,
    family:"NetSuite",vendor:p.vendor?.text,revenue:p.revenue?.text,team:p.team?.text,
    news:p.news?.text,newsUrl:p.news?.url,route:c.partner?"Oracle partner":"Direct customer",
    role:c.partner?"NetSuite practice director / Head of delivery":
      /logistics|shipping|distribution|manufactur|warehouse/i.test(c.industry+" "+p.business?.text)?"COO / ERP applications lead":
      /retail|ecommerce/i.test(c.industry+" "+p.business?.text)?"Head of ecommerce / Finance systems lead":"CFO / Head of finance systems"};
}
function prepare(pack){
  data=pack;
  companies=pack.companies.map(canonical);
  direct=companies.filter(a=>!a.partner);
  partners=companies.filter(a=>a.partner);
  discovered=pack.accounts.map(discovery);
  all=[...companies,...discovered];
  byId=new Map(all.map(a=>[a.id,a]));
  shortlist=DFDiscovery.shortlist(pack.accounts).map(a=>byId.get(a["Account ID"]));
  shortlistIds=new Set(shortlist.map(a=>a.id));
  for (const a of all){
    a.search=norm([a.name,a.id,a.market,a.city,a.business,a.product,a.industry,a.role,a.vendor,a.web,...a.services].join(" "));
    a.missing=[["Corporate site",a.web],["LinkedIn",a.linkedin],["Workforce",a.team],["Geography",a.market],["Revenue",a.revenue],["Implementation partner",a.vendor],["News",a.newsUrl]].filter(([,v])=>!v).map(([k])=>k);
    a.coverage=Math.round((7-a.missing.length)*100/7);
    a.rank=Number(!!a.newsUrl)*4+Number(a.preferred)*2+Number(!!a.vendor)+Number(!!a.linkedin);
  }
  ranked=companies.filter(a=>a.admitted&&!a.blocked&&a.source).sort((a,b)=>b.rank-a.rank||a.name.localeCompare(b.name));
  importedSignals=discovered.filter(a=>a.trigger).sort((a,b)=>a.priority.localeCompare(b.priority)||Number(!!b.newsUrl)-Number(!!a.newsUrl));
  selected=ranked[0]||companies[0];
}
function question(a){
  if(a.partner)return "Which NetSuite work packages can be delivered by a specialist subcontractor, and who approves that arrangement?";
  const context=[a.product,a.entry,a.services[0]].join(" ");
  for(const [pattern,q] of [
    [/freight|shipment|logistics/i,"Where does a shipment require manual reconciliation before NetSuite can issue the invoice?"],
    [/OneWorld|intercompany|multi-entity/i,"Which intercompany adjustments still need manual approval before consolidation?"],
    [/SuiteCommerce|ecommerce|storefront|marketplace/i,"Which order, return or inventory exceptions still require manual intervention between commerce and ERP?"],
    [/inventory|warehouse|manufacturing/i,"How are discrepancies between warehouse movements and financial postings resolved?"],
    [/HCM|payroll/i,"Which payroll or HR integrations create exceptions during a payroll run?"],
    [/cloud infrastructure|\bOCI\b|database/i,"Which workload has a measured reliability or cost problem and an approved review window?"],
    [/workflow|SuiteScript/i,"Which approval or custom script slows down a close, and how is that delay measured?"],
    [/migration|legacy/i,"Which data validations must pass before the next cutover?"]
  ])if(pattern.test(context))return q;
  return "Which finance or integration issue is taking the most time, and who owns its resolution?";
}
const gate=a=>a.partner?"Confirm subcontracting terms, geography, client consent, delivery capacity and IP boundaries.":"Check the incumbent’s remit, budget owner, vendor registration, data access and offshore approval.";
const signal=a=>a.trigger||a.news||"Platform evidence only";
const next=a=>a.partner?"Confirm the partner’s current delivery gap and onboarding process.":a.trigger?"Check the original announcement date and establish whether the project is still open.":a.vendor?"Verify the current support contract before proposing complementary work.":"Confirm the current platform, process owner and support provider.";
function openDialog(title,body){
  if(!dialog.open)lastFocus=document.activeElement;
  dialog.innerHTML=`<header><h2 id="profile-title">${esc(title)}</h2>${btn("close","1","Close")}</header><div class="pd-body">${body}</div>`;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function proofBlock(a){
  if(a.raw){
    const r=a.raw;
    return facts(["Oracle Relationship","Oracle Adoption Evidence","Evidence Date","Current Technology Stack","Relevant Business News","News Date","Business Trigger","Commercial Opportunity","Research Date"].map(k=>[k,r[k]]))+
      note(`Batch ${a.batch} · Grade ${a.grade} · Imported priority ${a.original} · Review priority ${a.priority}. Source claims require validation.`);
  }
  return Object.entries(a.proof).map(([k,p])=>`<article class="pd-proof"><strong>${esc(k)}</strong><p>${esc(p.text)}</p>${link(p.url,"Source")} · ${esc(p.kind||"reviewed")} ${esc(p.date)}</article>`).join("");
}
function profile(a,tab="Brief"){
  const tabs=["Brief","Evidence","Buyer roles","Commercial entry","Research gaps"];
  const overview=facts([["Business",a.business],["Market",a.proof?.location?.text||a.market],
    ...(a.raw?[["Headquarters",a.raw.Headquarters],["Operating region",a.raw.Region||a.raw["Operating Geography"]]]:[]),["Employees",a.team],["Annual revenue",a.revenue],
    ["Technology",a.product],["Implementation partner",a.vendor],["Business signal",signal(a)],["Proposed approach",a.entry]]);
  const body={
    Brief:overview,
    Evidence:proofBlock(a),
    "Buyer roles":facts([["Start with",a.role],["Business sponsor",a.partner?"Practice or alliance director":"Business unit head or CFO"],["Technical validation",a.partner?"Solution architect and delivery manager":"ERP owner and integration lead"],["Approvals","Procurement, finance and data security"],["Opening question",question(a)]])+note("Suggested roles only. Confirm authority before contact."),
    "Commercial entry":facts([["Service hypotheses",a.services.join(" · ")],["Proposed scope",a.hypothesis||a.entry],["Discovery question",question(a)],["Vendor onboarding",gate(a)],["Likely objection",a.partner?"Existing internal capacity or preferred subcontractors.":"Existing support agreement or competing priorities."],["Next action",next(a)]]),
    "Research gaps":facts([["Profile coverage",a.coverage+"% across seven public fields"],["Missing fields",a.missing.join(" · ")||"All seven present"],["Qualification checks",[...(a.gaps||[]),gate(a)].join(" ")],["Required confirmation","Current need, authority, timing, budget and feasible delivery."]])+
      (a.factors?`<h3>Oracle research score · ${a.score}/100</h3>${facts(Object.entries(a.factors))}`:note("Imported discovery is excluded from research admission and pipeline totals."))
  };
  openDialog(a.name,`<p class="pd-meta">Account 360° · ${esc([a.route,a.industry,a.market].filter(Boolean).join(" · "))}</p>
    <div class="pd-links">${links(a)}</div><div class="pd-tabs">${tabs.map(t=>btn("profile",t,t,t===tab?"gr-btn chosen":"gr-btn")).join("")}</div>
    ${body[tab]}<div class="pd-tabs">${btn("draft",a.id,"Preview outreach") }${btn("compare",a.id,compared.has(a.id)?"Remove from comparison":"Compare account") }${compared.size>=2?btn("comparison","1","Open comparison"):""}</div><p id="compare-note" role="status"></p>`);
  dialog.dataset.account=a.id;
}
function compare(){
  const accounts=[...compared].map(id=>byId.get(id));
  openDialog("Account comparison",table(["Research field",...accounts.map(name)],[
    ["Route",...accounts.map(a=>esc(a.route))],["Location",...accounts.map(a=>esc(a.market||gap))],
    ["Technology",...accounts.map(a=>esc(a.product))],["Workforce",...accounts.map(a=>esc(a.team||gap))],
    ["Partner",...accounts.map(a=>esc(a.vendor||gap))],["Evidence",...accounts.map(a=>link(a.source,"Source"))],
    ["Roles",...accounts.map(a=>esc(a.role))],["Proposed entry",...accounts.map(a=>esc(a.entry))],
    ["Open questions",...accounts.map(a=>esc(question(a)))],["",...accounts.map(a=>btn("remove",a.id,"Remove"))]
  ]));
}
function opportunityCard(a){
  return `<article class="gr-account"><div class="gr-account-top"><div>${name(a)}<p>${esc([a.market,a.industry,a.product].filter(Boolean).join(" · "))}</p></div>${pill(a.route)}</div>
    <p class="gr-fact">${esc(a.news||a.evidence||"Review the original source for the deployment context.")}</p>
    <div class="gr-entry"><span>PROPOSED ENTRY</span><p>${esc(a.entry)}</p></div>
    <div class="gr-meta"><b>Approach</b><span>${esc(a.role)}</span><b>Ask</b><span>${esc(question(a))}</span></div>
    <div class="gr-card-foot"><div class="gr-sources">${links(a)}</div>${btn("account",a.id,"Account 360°")}</div></article>`;
}
function researchQueue(rows){
  return rows.map(a=>`<article class="m-item"><div class="m-item-main">${name(a)}<p>${esc(next(a))}</p>${note(a.role+" · "+a.product)}</div>${btn("draft",a.id,"Preview outreach")}</article>`).join("");
}
function dashboard(daily){
  const intro=`<header class="gr-hero"><div class="gr-eyebrow">EMPHORASOFT · ${daily?niceDate(0):"MISSION 1400"}</div><h2>${daily?"Today’s execution priorities":"Global Oracle Growth Intelligence"}</h2><p>${daily?"Review scheduled examples and prepare account-specific conversations.":"NetSuite customers and Oracle delivery partners across "+new Set(companies.map(a=>a.market)).size+" markets. Select an account to review the evidence and plan a first conversation."}</p></header>`;
  const quick=`<nav class="gr-quick">${[["today","Today"],["direct","Companies"],["people","Decision makers"],["outreach","Outreach"],["meetings","Meetings"],["actions","Follow-ups"],["pipeline","Pipeline"]].map(([v,l])=>go(v,l)).join("")}</nav>`;
  const priority=section("Where should EmphoraSoft start?", "Research priorities only. Confirm current need, buyer access and timing.",
    `<div class="gr-account-grid">${ranked.slice(0,4).map(opportunityCard).join("")}</div>`,go("intelligence","Ranked intelligence"));
  const queue=section("Revenue hunting","Evidence-backed entry plans for the first 20 accounts.",researchQueue(ranked.slice(0,20)),go("radar","Opportunity radar"));
  const actions=section("Next seven days","Fictional schedule, including overdue actions.",actionRows(7),go("actions"));
  const commercial=section("90-day commercial position","Illustrative USD figures from fictional pursuits only.",metrics(stats(90)),go("forecast","Revenue forecast"));
  const recovery=section("Deal recovery","Overdue next steps from the sample portfolio.",actionRows(-1),go("opportunities","Review pursuits"));
  if(daily)return intro+quick+actions+section("Accounts to investigate today","Suggested work from public research.",researchQueue(ranked.slice(0,6)),go("intelligence","Top 20"))+recovery+commercial;
  return intro+quick+cards([["Company universe",count(companies.length)+" / "+count(data.target),"direct","Research accounts · plan"],
    ["Direct customers",direct.length+" / "+data.segments.nonIT,"direct","70% target"],["Partner candidates",partners.length+" / "+data.segments.oracleIT,"partners","30% target"],
    ["Discovery review",count(discovered.length),"discovery",shortlist.length+" shortlisted"]])+priority+
    section("Market pulse","Explore potential services by existing account evidence.",themes(),go("match","Service match"))+commercial+actions+queue+recovery+
    section("Management review","Check requirements, delivery capacity and commercial exposure.",go("meetings","Requirements")+" "+go("commercial","Proposals")+" "+go("executive","Commercial reporting"));
}
function themes(){
  const groups=[["Finance & consolidation",/reporting|oneworld/i],["Integration & automation",/suite(talk|flow|script)/i],["Managed services",/support/i],["Partner delivery",/subcontracting/i]];
  return `<div class="gr-themes">${groups.map(([label,re])=>{
    const rows=ranked.filter(a=>a.services.some(s=>re.test(s)));
    return `<div><h4>${label} · ${rows.length}</h4><p>${rows.slice(0,4).map(name).join(" · ")}</p></div>`;
  }).join("")}</div>`;
}

// Each public worklist uses the same account identity, profile and comparison controls.
function catalogue(id){
  const social=all.filter(a=>a.linkedin);
  const signals=[...ranked.filter(a=>a.news),...importedSignals,...discovered.filter(a=>a.newsUrl&&!a.trigger)];
  const customers=companies.filter(a=>!a.blocked);
  const summary={
    direct:["Company Universe","Research-admitted companies. Confirm ownership, budget and procurement before qualification.",companies],
    discovery:["Discovery Intelligence","Imported research stays separate from the company universe. Review priority and evidence grade come from the source register.",discovered],
    partners:["Partner Intelligence","Review Oracle delivery capability, scope boundaries and subcontracting fit.",partners],
    radar:["Live Opportunity Radar","Snapshot of projects and changes to investigate. Confirm dates and current demand at the source.",[...ranked.filter(a=>a.news),...importedSignals]],
    signals:["Buying Signals","Distinguish adoption evidence from potential changes. A research date is not an event date.",signals],
    linkedin:["LinkedIn Intelligence","Company profiles only. Check current activities and team size at the source.",social],
    people:["Decision Makers","Buyer roles by account. Named contacts and personal profiles are excluded.",all],
    intelligence:["EmphoraSoft Intelligence Engine","Ranked research priorities. A news source adds 4 points, preferred size 2, a recorded vendor and company LinkedIn 1 each. Ties sort by name.",ranked],
    research:["Research Centre","Coverage checks seven fields across the two separate research registers.",all],
    archive:["Archived Accounts","Excluded company records and quarantined imports are tracked separately.",companies.filter(a=>a.blocked)],
    table:["All Records","Search the company universe and discovery register together. Quarantined rows are excluded.",all],
    match:["EmphoraSoft Match","Review the Oracle service mapping and the evidence behind each potential engagement.",customers]
  }[id];
  const [title,desc,source]=summary;
  const lists={
    discovery:[["short","Shortlist"],["signal","Potential triggers"],["news","News sources"]],
    intelligence:[["top","Top 20"],["missing","Research gaps"],["preferred","Preferred size"]],
    research:[["low","Below 40% coverage"],["missing","Missing information"],["nonews","No news source"]],
    radar:[["migration","Migration"],["growth","Growth"],["implementation","Implementation"],["procurement","Procurement"]],
    signals:[["news","News sources"],["signal","Potential triggers"]],
    linkedin:[["workforce","Workforce recorded"],["news","News source"]],
    people:[["finance","Finance"],["operations","Operations"],["technology","Technology"],["partner","Partner delivery"]]
  };
  const fields={
    direct:["route","market","city","industry","service","size"],partners:["market","city","service","size"],match:["service","route","market"],
    discovery:["family","priority","grade","industry","market"],people:["role","route","market"],linkedin:["market","industry","route"],
    signals:["trigger","family","market"],radar:["family","market","industry"],research:["missing","route","family","market"],
    table:["route","industry","market","family","service"],intelligence:["market","route","service"]
  };
  const labels={route:"Route",market:"Geography",city:"City",industry:"Industry",family:"Product family",priority:"Priority",grade:"Evidence grade",service:"Service",role:"Buyer role",size:"Employees",trigger:"Business trigger",missing:"Missing field"};
  const values=(a,k)=>k==="service"?a.services:k==="missing"?a.missing:k==="size"?[a.team?.split(/ employees|;| · /)[0]]:[a[k]];
  let summaryCards="";
  const audit=`<details class="pd-audit" ${id==="archive"?"open":""}><summary>Quarantined source rows (${data.quarantine.length})</summary>${table(["Source ID","Account","Reason","Reference"],data.quarantine.map(q=>[esc(q.id),esc(q.name),esc(q.reasons.join(" · ")),link(q.url,"Source")]))}</details>`;
  if(id==="archive")return head(title,desc)+note(`${source.length} archived companies. Quarantined imports remain outside the active lists.`)+source.map(opportunityCard).join("")+audit;
  if(id==="research")summaryCards=cards([["Company universe",companies.length,"direct"],["Imported rows",count(data.rawCount),"discovery"],["Quarantined",data.quarantine.length,"archive"],["Company LinkedIn",social.length,"linkedin"]])+audit;
  if(id==="discovery")summaryCards=cards([["Discovery review",count(source.length)],["NetSuite",source.filter(a=>a.family==="NetSuite").length],["Enterprise reserve",source.filter(a=>a.family==="Oracle Enterprise").length],["Quarantined",data.quarantine.length,"archive"]])+audit;
  if(id==="radar")summaryCards=cards([["Company updates",source.length-importedSignals.length],["Imported triggers",importedSignals.length],["News links",source.filter(a=>a.newsUrl).length],["Confirmed deals","Private"]]);
  if(id==="match")summaryCards=themes();
  if(id==="partners")summaryCards=cards([["Partner candidates",partners.length],["Preferred size",partners.filter(a=>a.preferred).length],["Markets",new Set(partners.map(a=>a.market)).size],["Company LinkedIn",partners.filter(a=>a.linkedin).length]]);
  filter=prefs.get(id)||{q:"",scope:id==="intelligence"?"top":"",sort:"",mode:id==="table"?"Table":id==="radar"?"Cards":"List",limit:30};
  prefs.set(id,filter);
  list={source,keys:fields[id],values};
  const controls=fields[id].map(k=>select("pd-"+k,labels[k],[["","All"],...new Set(source.flatMap(a=>values(a,k)).filter(Boolean).sort())],filter[k])).join("");
  return head(title,desc)+summaryCards+`<div id="filters" class="m-filter">
    <label>Search<input id="pd-q" type="search" value="${esc(filter.q)}" placeholder="Account, product or role"></label>
    ${lists[id]?select("pd-scope","Focus",[["","All"],...lists[id]],filter.scope):""}
    ${controls}${select("pd-sort","Sort",[["","Default"],["az","Company A–Z"],["cover","Coverage ↑"],["full","Coverage ↓"],["rank","News first"]],filter.sort)}
    ${btn("clear","1","Reset")}</div>
    <div class="pd-tabs">${id==="discovery"?btn("short","1",filter.scope==="short"?"Show all discovery":"Show demo shortlist ("+shortlist.length+")"):""}
    <div id="comparing"></div></div><div id="matches"></div>`;
}

function fits(a,scope){
  switch(scope){
    case "top":return ranked.indexOf(a)<20;
    case "short":return shortlistIds.has(a.id);
    case "missing":return a.missing.length>0;
    case "preferred":return a.preferred;
    case "low":return a.coverage<40;
    case "news":return a.newsUrl;
    case "nonews":return !a.newsUrl;
    case "signal":return a.trigger;
    case "workforce":return a.team;
    case "finance":return /finance|controller|CFO|FP&A/i.test(a.role);
    case "operations":return /COO|supply chain|operations/i.test(a.role);
    case "technology":return /CIO|CTO|technology|IT Director|applications/i.test(a.role);
    case "partner":return a.partner;
    default:return !scope||norm(a.trigger).includes(scope);
  }
}
function detailLine(a){
  switch(view){
    case "research":return a.coverage+"% coverage · "+(a.missing.length?"Research gaps — "+a.missing.join(", "):"All seven fields present");
    case "people":return a.role+" · "+question(a);
    case "linkedin":return [a.team,a.business||a.evidence,a.role].filter(Boolean).join(" · ");
    case "partners":case "match":return a.services.join(" · ")+" — "+a.entry;
    case "signals":case "radar":return [a.trigger,a.news,a.evidence].filter(Boolean).join(" · ");
    case "intelligence":return `${a.rank}/8 review priority · ${a.news||a.evidence} ${a.entry}`;
    case "discovery":return [a.trigger||"Platform adoption",a.services[0],a.role].join(" · ");
    default:return a.business||a.evidence||a.entry;
  }
}
function comparisonButtons(){
  if(!$("comparing"))return;
  $("comparing").innerHTML=compared.size?btn("comparison","1",`Compare (${compared.size}/3)`)+" "+btn("remove","all","Clear selection"):note("Select up to three companies to compare.");
  document.querySelectorAll("[data-pick]").forEach(el=>{el.checked=compared.has(el.dataset.pick);el.disabled=!el.checked&&compared.size>=3;});
}
const pick=a=>`<input type="checkbox" data-pick="${esc(a.id)}" aria-label="Compare ${esc(a.name)}">`;
function draw(){
  const {source,keys,values}=list;
  const q=norm(filter.q);
  const rows=source.filter(a=>fits(a,filter.scope)&&(!q||a.search.includes(q))&&keys.every(k=>!filter[k]||values(a,k).includes(filter[k])));
  const sort={az:(a,b)=>a.name.localeCompare(b.name),cover:(a,b)=>a.coverage-b.coverage,full:(a,b)=>b.coverage-a.coverage,rank:(a,b)=>Number(!!b.newsUrl)-Number(!!a.newsUrl)}[filter.sort];
  if(sort)rows.sort(sort);
  const page=rows.slice(0,filter.limit);
  const content=filter.mode==="Table"?table(["Compare","Account","Market","Product","Research","Source"],page.map(a=>[pick(a),name(a),esc(a.market||gap),esc(a.product),esc(detailLine(a)),link(a.source,"Evidence")])):
    filter.mode==="Cards"?`<div class="gr-account-grid">${page.map(a=>`<div class="pd-card"><label>${pick(a)} Compare</label>${opportunityCard(a)}</div>`).join("")}</div>`:
    page.map(a=>`<article class="m-item">${pick(a)}<div class="m-item-main">${name(a)}
      <div class="m-tags">${[a.route,a.product,a.market,a.industry,a.priority,a.grade&&"Grade "+a.grade].filter(Boolean).map(t=>`<span>${esc(t)}</span>`).join("")}</div>
      <p class="m-signal">${esc(detailLine(a))}</p>
      ${view==="intelligence"||view==="radar"?note("Next action · "+next(a)):""}<div class="pd-links">${links(a)}</div></div>
      ${btn("account",a.id,"Account 360°")}</article>`).join("");
  $("matches").innerHTML=`<div class="m-list-head"><b role="status">${count(rows.length)} matching records</b><div class="m-view-switch">${["List","Table","Cards"].map(m=>btn("mode",m,m,m===filter.mode?"gr-btn chosen":"gr-btn")).join("")}</div></div>
    ${!rows.length?`<p class="m-empty">No matching accounts. ${btn("clear","1","Reset filters")}</p>`:content}
    ${page.length<rows.length?btn("more","1",`Show more · ${count(rows.length-page.length)} remaining`):""}`;
  comparisonButtons();
}
function outreach(){
  const a=selected;
  const subject=`${a.name} · ${a.services[0]||a.product}`;
  const ask=question(a);
  const drafts={
    Email:`Subject — ${subject}\n\nHello,\n\nI’m reaching out from EmphoraSoft about ${a.name}’s ${a.product} ${a.partner?"delivery practice":"environment"}. ${ask}\n\nWould a short discussion with your ${a.role.split(" / ")[0]} help establish whether we can support ${a.services[0]||a.product} alongside your current team?\n\nRegards,\nEmphoraSoft`,
    LinkedIn:`Hello, I’m with EmphoraSoft. I’d like to compare notes on ${a.product} at ${a.name}. ${ask} Would you be open to a brief conversation?`,
    Phone:`Ask for the ${a.role}. Introduce EmphoraSoft and ask for permission to discuss ${a.product}.\n\n${ask}\n\nIf relevant, agree on the right owner and a time to review scope.`
  };
  return head("Outreach Studio","Preview a channel-specific message. No messages are sent or saved.")+
    `<div class="m-filter">${select("recipient","Account",all.map(x=>[x.id,x.name+" · "+x.route]),a.id)}${select("channel","Channel",Object.keys(drafts),channel)}</div>
    <div class="gr-account-grid"><article class="gr-account">${name(a)}${facts([["Suggested role",a.role],["Approach",a.entry],["Check first",gate(a)]])}<div class="pd-links">${links(a)}</div></article>
    <article class="gr-account"><h4>${esc(channel)} preview</h4><p class="pd-copy">${esc(drafts[channel])}</p></article></div>`+
    section("Objection handling","Choose a response to review the suggested follow-up.",[
      ["Already supported","Respect the current provider. Ask whether the team needs help with an uncovered work package."],
      ["No budget","Ask when the next planning cycle begins and whether a business case is useful."],
      ["No interest","Close the conversation. Do not pursue further contact."],
      ["No offshore access","Confirm local delivery constraints before discussing alternatives."]
    ].map(([k,v])=>`<details class="pd-audit"><summary>${k}</summary><p>${v}</p></details>`).join(""))+
    section("Response history and follow-ups","Fictional examples only.",table(["Example","Channel","Response","Next step"],samples.map(s=>[dealLink(s),s.channel,s.response,s.next])),go("actions"));
}

// This illustrative portfolio is isolated from company research. All dates are offsets
// in a rolling demonstration, never actual appointments, CRM values or commitments.
const samples=[
  {id:"Atlas",city:"Dubai",project:"Freight billing integration",route:"Direct",stage:"Negotiation",
   value:48000,cost:30000,probability:75,target:18,age:49,due:-2,next:"Confirm security review and revised decision date",
   role:"Finance director",owner:"Account lead",channel:"Email",response:"Commercial review requested",
   requirement:"Reconcile carrier charges against customer invoices in NetSuite.",visit:"Workshop held",day:-10,
   outcome:"Finance accepted the reconciliation workflow. Data access is pending.",risk:"Sandbox access remains unapproved.",
   milestone:"Security sign-off",delivery:"Integration architect and SuiteTalk developer",proposal:"Negotiating",versions:[[1,54000,"Build and support"],[2,48000,"Phased rollout"]]},
  {id:"Cedar",city:"Riyadh",project:"OneWorld consolidation",route:"Direct",stage:"Proposal",
   value:36000,cost:21000,probability:60,target:38,age:28,due:1,next:"Review the phased rollout with finance",
   role:"Group controller",owner:"Presales lead",channel:"Phone",response:"Scope agreed",
   requirement:"Consolidate three entities and trace intercompany adjustments.",visit:"Discovery held",day:-7,
   outcome:"Finance agreed on a monthly reporting pack. Local tax review is outside scope.",risk:"Subsidiary calendars differ.",
   milestone:"Approve entity mapping",delivery:"OneWorld consultant and finance analyst",proposal:"Submitted",versions:[[1,36000,"Three-entity rollout"]]},
  {id:"Harbour",city:"Toronto",project:"SuiteScript delivery team",route:"Partner",stage:"Qualified",
   value:24000,cost:15000,probability:40,target:72,age:16,due:3,next:"Confirm the partner onboarding checklist",
   role:"Practice director",owner:"Delivery lead",channel:"LinkedIn",response:"Technical session agreed",
   requirement:"Provide two developers for an eight-week customisation sprint.",visit:"Technical review confirmed",day:3,
   outcome:"Initial call confirmed the scope. Review environments and code ownership next.",risk:"End-client consent is outstanding.",
   milestone:"Obtain subcontracting approval",delivery:"Two SuiteScript developers",proposal:"In preparation",versions:[]},
  {id:"Birch",city:"Abu Dhabi",project:"Inventory workflow assessment",route:"Direct",stage:"Discovery",
   value:null,cost:null,probability:null,target:null,age:5,due:0,next:"Validate the inventory exception volume",
   role:"Operations head",owner:"Account lead",channel:"Email",response:"Introduction accepted",
   requirement:"Explore manual transfers between stores and warehouses.",visit:"First visit confirmed",day:0,
   outcome:"No confirmed requirement. Ask for a process walkthrough.",risk:"No budget owner identified.",
   milestone:"Confirm sponsor and scope",delivery:"Functional consultant to assess",proposal:"Awaiting qualification",versions:[]},
  {id:"Delta",city:"Dubai",project:"Managed ERP support",route:"Partner",stage:"Won",
   value:30000,cost:19500,probability:100,target:0,age:64,due:5,next:"Review support handover and remaining invoice",
   role:"Service director",owner:"Delivery lead",channel:"Phone",response:"Purchase order received",
   requirement:"Run a three-month managed service for a partner support queue.",visit:"Handover held",day:-1,
   outcome:"Support window and escalation roles agreed.",risk:"Monitor handover acceptance.",
   milestone:"Complete transition",delivery:"Support analyst and service manager",proposal:"Approved",versions:[[1,30000,"Three months of support"]],paid:12000,balanceDue:24},
  {id:"Elm",city:"London",project:"Reporting redesign",route:"Direct",stage:"Lost",
   value:18000,cost:11500,probability:0,target:-4,age:38,due:null,next:"Closed after incumbent renewal",
   role:"Finance lead",owner:"Account lead",channel:"Email",response:"Declined",
   requirement:"Replace spreadsheet-based month-end reporting.",visit:"Review held",day:-12,
   outcome:"Client retained the existing provider.",risk:"No further follow-up.",
   milestone:"Loss analysis",delivery:"Finance systems consultant",proposal:"Closed lost",versions:[[1,18000,"Reporting pack"]]}
];
const fictional="Illustrative sales records only. All accounts, activity and USD values in this portfolio are fictional.";
const usd=n=>n==null?"Unpriced":"$"+count(Math.round(n));
const dealLink=s=>btn("deal",s.id,"Example "+s.id,"gr-company");
const dateOrGap=n=>n==null?"Undated":niceDate(n);
const dueText=n=>n===null?"Closed":n<0?"Overdue · "+niceDate(n):n===0?"Today":niceDate(n);
const sum=(rows,fn)=>rows.reduce((n,s)=>n+fn(s),0);
function stats(days){
  const inWindow=s=>s.target!==null&&s.target>=0&&s.target<days;
  const open=samples.filter(s=>["Qualified","Proposal","Negotiation"].includes(s.stage)&&inWindow(s));
  const wins=samples.filter(s=>s.stage==="Won"&&inWindow(s));
  const expected=factor=>sum(open,s=>s.value*Math.min(1,s.probability*factor/100));
  return {open,wins,value:sum(open,s=>s.value),weighted:expected(1),low:expected(.5),high:expected(1.5),
    signed:sum(wins,s=>s.value),paid:sum(wins,s=>s.paid),due:sum(wins.filter(s=>s.balanceDue<days),s=>s.value-s.paid),
    margin:sum(wins,s=>s.value-s.cost)};
}
function metrics(x){
  return cards([["Qualified open",usd(x.value),"pipeline",x.open.length+" in window"],["Weighted pipeline",usd(x.weighted),"forecast","Probability adjusted"],
    ["Signed commitments",usd(x.signed),"commercial","Illustrative"],["Cash received",usd(x.paid),"commercial","Illustrative"]]);
}
function actionRows(limit,owner=""){
  const rows=samples.filter(s=>s.due!==null&&s.due<=limit&&(!owner||owner===s.owner)).sort((a,b)=>a.due-b.due);
  return rows.length?rows.map(s=>`<article class="gr-action"><div class="gr-action-date">${dueText(s.due)}</div><div>${dealLink(s)}<p>${esc(s.next)} · ${s.owner}</p></div>${btn("review",s.id,"Review")}</article>`).join(""):note("No scheduled examples in this selection.");
}
function deal(s){
  sampleId=s.id;
  openDialog("Example "+s.id+" · "+s.project,note(fictional)+facts([["Stage",s.stage],["Location",s.city],["Buyer",s.role],["Scope",s.requirement],
    ["Discussion",s.outcome],["Presales",s.delivery],["Commercial",s.proposal+" · "+usd(s.value)],["Risk",s.risk],["Next step",s.next+" · "+dueText(s.due)]])+
    `<div class="pd-tabs">${go("meetings","Meeting notes")}${go("opportunities","Presales")}${go("commercial","Proposal")}${go("forecast","Forecast")}</div>`);
}
function samplePicker(){
  return `<div class="m-filter">${select("sample","Illustrative account",samples.map(s=>[s.id,"Example "+s.id+" · "+s.project]),sampleId)}</div>`;
}
function sampleBook(id){
  const s=samples.find(r=>r.id===sampleId);
  const intro=head(titles.get(id),fictional);
  if(id==="actions")return intro+`<div class="m-filter">${select("horizon","Due",[[-1,"Overdue"],[0,"Through today"],[7,"Next seven days and overdue"]],7)}
    ${select("owner","Owner",[["","All"],...new Set(samples.map(x=>x.owner))],"")}</div><div id="due">${actionRows(7)}</div>`+
    section("Research actions","Public market research, separate from scheduled activity.",researchQueue(ranked.slice(0,8)),go("today"));
  if(id==="pipeline")return intro+metrics(stats(90))+section("Sales pipeline","Select an example to follow its meeting, scope and proposal.",
    `<div class="pd-board">${["Discovery","Qualified","Proposal","Negotiation","Won","Lost"].map(stage=>`<article class="gr-account"><h4>${stage}</h4>${samples.filter(r=>r.stage===stage).map(r=>`<div>${dealLink(r)}<p>${esc(r.project)}</p><strong>${usd(r.value)}</strong>${note(r.route+" · "+(r.probability===null?"Unqualified":r.probability+"%"))}${note(r.next)}</div>`).join("")}</article>`).join("")}</div>`,go("opportunities","Qualification"))+
    section("Pipeline ageing","Time in pursuit and next commercial milestone.",table(["Account","Age","Decision","Next action","Owner"],samples.map(r=>[dealLink(r),r.age+" days",dateOrGap(r.target),r.next,r.owner])));
  if(id==="field")return intro+`<div class="m-filter">${select("territory","Territory",[["","All cities"],...new Set(samples.map(r=>r.city))],"")}</div>
    <div id="visits">${visits("")}</div>`+section("Territory research","Group existing accounts by recorded city. Confirm office locations before planning a visit.",
    `<div class="m-filter">${select("city","Research city",[...new Set(companies.map(a=>a.city).filter(Boolean))].sort(),"Dubai")}</div><div id="nearby">${nearby("Dubai")}</div>`,go("direct","Companies"));
  const pick=samplePicker();
  if(id==="meetings")return intro+pick+`<div class="gr-account-grid"><article class="gr-account"><h4>Meeting brief</h4>${facts([["Visit",s.visit+" · "+niceDate(s.day)],["Territory",s.city],["Participant role",s.role],["Agenda",s.requirement],["Prior response",s.channel+" · "+s.response]])}</article>
    <article class="gr-account"><h4>Minutes and requirements</h4>${facts([["Outcome / preparation",s.outcome],["Decision needed",s.milestone],["Owner",s.owner],["Next step",s.next],["Due",dueText(s.due)]])}${go("opportunities","Review presales")}</article></div>`+
    section("Meeting history and action register","Select an account for the full brief.",visits(""),go("field","Field calendar"));
  if(id==="opportunities")return intro+pick+`<div class="gr-account-grid"><article class="gr-account"><h4>Scope and qualification</h4>${facts([["Stage",s.stage],["Requirement",s.requirement],["Commercial value",usd(s.value)],["Buying committee",s.role+" · procurement · security"],["Delivery resources",s.delivery]])}</article>
    <article class="gr-account"><h4>Commercial milestones</h4>${facts([["Next milestone",s.milestone],["Risk",s.risk],["Action",s.next],["Owner",s.owner],["Decision",dateOrGap(s.target)]])}${go("commercial","Proposal review")}</article></div>`+
    section("Presales portfolio","Review scope, stage and decision dates.",table(["Pursuit","Stage","Scope","Milestone","Target"],samples.map(r=>[dealLink(r),r.stage,r.project,r.milestone,dateOrGap(r.target)])),go("pipeline"));
  return intro+pick+section("Proposal versions",s.project+" · "+s.proposal,s.versions.length?
    table(["Version","Scope","Price","Delivery cost estimate","Contribution"],s.versions.map(([v,value,scope])=>["v"+v,scope,usd(value),usd(s.cost),usd(value-s.cost)])):note("No proposal version has been issued for this example."),go("opportunities","Review scope"))+
    section("Approval, negotiation and closure","Submitted prices remain separate from commitments.",table(["Example","Status","Next step","Review date"],samples.map(r=>[dealLink(r),r.proposal,r.next,dueText(r.due)])))+
    section("Commitments and collections","Balance is the signed amount less receipts.",table(["Example","Signed","Received","Outstanding","Due"],samples.filter(r=>r.stage==="Won").map(r=>[dealLink(r),usd(r.value),usd(r.paid),usd(r.value-r.paid),niceDate(r.balanceDue)])),go("forecast","Forecast"));
}
function visits(city){
  return table(["Date","Territory","Account","Visit","Follow-up"],samples.filter(s=>!city||s.city===city).sort((a,b)=>a.day-b.day).map(s=>[niceDate(s.day),s.city,dealLink(s),s.visit,s.next]));
}
function nearby(city){
  const rows=companies.filter(a=>a.city===city);
  return table(["Company","Route","Possible approach"],rows.map(a=>[name(a),esc(a.route),esc(a.entry)]));
}
function report(id){
  const x=stats(reportDays);
  const duration=`<div class="m-filter">${select("days","Forecast window",[30,60,90].map(n=>[n,n+" days"]),reportDays)}${btn("report","1","Download sample report")}</div>`;
  const intro=head(id==="executive"?"Commercial intelligence report":"Revenue Forecast & Analytics",fictional)+duration+
    note(`${niceDate(0)} – ${niceDate(reportDays-1)} · USD · Signed amounts and collections are shown separately.`)+metrics(x);
  const segment=table(["Sales route","Open","Weighted","Signed","Receipts"],["Direct","Partner"].map(k=>{
    const open=x.open.filter(s=>s.route===k),wins=x.wins.filter(s=>s.route===k);
    return [k,usd(sum(open,s=>s.value)),usd(sum(open,s=>s.value*s.probability/100)),usd(sum(wins,s=>s.value)),usd(sum(wins,s=>s.paid))];
  }));
  const risks=section("Risks and decisions","Review pending approvals and corrective actions.",table(["Example","Risk","Decision","Owner"],x.open.map(s=>[dealLink(s),s.risk,s.next,s.owner])),go("actions"));
  if(id==="executive")return intro+section("Commercial brief",`${x.open.length} open qualified pursuits in the selected period. The sample portfolio has ${usd(x.due)} outstanding for collection within the window.`,segment,go("forecast","Analytics"))+
    risks+section("Channel activity","Sample responses and meeting outcomes.",table(["Channel","Examples","Held visits","Wins"],["Email","LinkedIn","Phone"].map(k=>{
      const group=samples.filter(s=>s.channel===k);
      return [k,group.length,group.filter(s=>s.day<0).length,group.filter(s=>s.stage==="Won").length];
    })))+section("Public research coverage","These companies are excluded from all sample revenue figures.",cards([["Customers",direct.length,"direct"],["Partners",partners.length,"partners"],["Discovery",count(discovered.length),"discovery"],["Shortlist",shortlist.length,"discovery"]])+researchQueue(ranked.slice(0,4)),go("research"));
  const months=[...new Set(Array.from({length:reportDays},(_,i)=>date(i).slice(0,7)))];
  return intro+section("Forecast scenarios","Apply 0.5×, 1× or 1.5× to each open probability, capped at 100%.",
    cards([["Conservative",usd(x.low)],["Base",usd(x.weighted)],["Upside",usd(x.high)],["Collections due",usd(x.due)]]),go("executive","CEO / CGO report"))+
    section("Monthly forecast","Open value by target decision month.",table(["Month","Open value","Probability weighted","Signed","Collections due"],months.map(m=>{
      const inMonth=s=>date(s.target).startsWith(m);
      const rows=x.open.filter(inMonth);
      return [m,usd(sum(rows,s=>s.value)),usd(sum(rows,s=>s.value*s.probability/100)),usd(sum(x.wins.filter(inMonth),s=>s.value)),usd(sum(x.wins.filter(s=>s.balanceDue<reportDays&&date(s.balanceDue).startsWith(m)),s=>s.value-s.paid))];
    })))+section("Commercial contribution by segment","Estimated gross contribution on example wins is "+usd(x.margin)+".",segment)+risks;
}
function download(){
  const x=stats(reportDays);
  const rows=[["Fictional examples only","Window start",today,"Window end",date(reportDays-1),"USD"],
    ["Example","Stage","Route","Decision","Open USD","Probability %","Weighted USD","Signed USD","Received USD","Due USD"],
    ...[...x.open,...x.wins].map(s=>["Example "+s.id,s.stage,s.route,date(s.target),s.paid?0:s.value,s.probability,s.paid?0:s.value*s.probability/100,s.paid?s.value:0,s.paid||0,s.balanceDue<reportDays?s.value-s.paid:0]),
    ["Total","","","",x.value,"",x.weighted,x.signed,x.paid,x.due]];
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([rows.map(row=>row.join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
  a.download=`EmphoraSoft-fictional-${reportDays}days.csv`;
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

function menu(open){
  $("app").classList.toggle("m-sidebar-open",open);
  $("m-menu").setAttribute("aria-expanded",String(open));
}
function closeSearch(){
  results.hidden=true;results.replaceChildren();search.value="";search.setAttribute("aria-expanded","false");
}
function find(){
  const term=norm(search.value);
  if(!term){results.hidden=true;search.setAttribute("aria-expanded","false");return;}
  const found=all.filter(a=>a.search.includes(term)).sort((a,b)=>Number(norm(b.name).startsWith(term))-Number(norm(a.name).startsWith(term)));
  results.hidden=false;search.setAttribute("aria-expanded","true");
  results.innerHTML=`<div class="gs-head"><strong>${count(found.length)} matches</strong>${btn("dismiss","1","Close")}</div><div class="gs-list">${found.slice(0,20).map(a=>`<button class="gs-result" data-account="${esc(a.id)}">${esc(a.name)}<small>${esc([a.route,a.product,a.market].filter(Boolean).join(" · "))}</small></button>`).join("")}</div>${found.length>20?btn("allresults","1","View all matches"):""}`;
}
function render(reset=true){
  if(!data)return;
  const oldTop=root.scrollTop;
  view=titles.has(location.hash.slice(1))?location.hash.slice(1):"mission";
  for(const b of nav){
    const active=b.dataset.view===view;
    b.classList.toggle("active",active);
    if(active)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");
  }
  $("viewTitle").textContent=titles.get(view);
  $("topCounts").textContent="Research snapshot · "+companies[0].reviewed;
  const html=view==="mission"||view==="today"?dashboard(view==="today"):
    view==="outreach"?outreach():["forecast","executive"].includes(view)?report(view):
    ["pipeline","actions","field","meetings","opportunities","commercial"].includes(view)?sampleBook(view):catalogue(view);
  root.innerHTML=`<div class="gr-shell">${html}</div>`;
  if($("matches"))draw();
  root.scrollTop=reset?0:oldTop;
}
function navigate(id){
  if(!titles.has(id)||!data)return;
  menu(false);closeSearch();dialog.close();
  if(location.hash==="#"+id)render();else location.hash=id;
}
window.addEventListener("hashchange",()=>{dialog.close();closeSearch();menu(false);render();});
dialog.addEventListener("close",()=>{if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});comparisonButtons();});
dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
document.addEventListener("keydown",e=>{
  if(dialog.open)return;
  if(e.key==="Escape"){menu(false);if(!results.hidden){closeSearch();search.focus();}}
  if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.matches("input,select,textarea")){e.preventDefault();search.focus();}
  if(e.target===search&&["Enter","ArrowDown"].includes(e.key)&&!results.hidden){
    const first=results.querySelector("[data-account]");
    if(first){e.preventDefault();if(e.key==="Enter")first.click();else first.focus();}
  }
});
document.addEventListener("click",e=>{
  const b=e.target.closest("button");
  if(!e.target.closest("#sidebar,#m-menu"))menu(false);
  if(!e.target.closest("#globalSearchResults,.search-wrap")&&!results.hidden)closeSearch();
  if(!b)return;
  if(b.id==="m-menu")return menu(b.getAttribute("aria-expanded")!=="true");
  if(b.id==="retry")return load();
  if(!data)return;
  const d=b.dataset;
  if(d.view||d.go)return navigate(d.view||d.go);
  if(d.dismiss)return closeSearch();
  if(d.allresults){
    prefs.set("table",{q:search.value,scope:"",sort:"",mode:"Table",limit:30});
    return navigate("table");
  }
  if(d.account){closeSearch();return profile(byId.get(d.account));}
  if(d.profile)return profile(byId.get(dialog.dataset.account),d.profile);
  if(d.close)return dialog.close();
  if(d.deal)return deal(samples.find(s=>s.id===d.deal));
  if(d.review){
    const s=samples.find(r=>r.id===d.review);
    sampleId=s.id;
    return navigate(s.stage==="Discovery"?"meetings":s.proposal==="In preparation"?"opportunities":"commercial");
  }
  if(d.draft){selected=byId.get(d.draft);channel="Email";return navigate("outreach");}
  if(d.compare){
    if(compared.has(d.compare))compared.delete(d.compare);
    else if(compared.size===3){$("compare-note").textContent="Remove a company first. You can compare three at a time.";return;}
    else compared.add(d.compare);
    return profile(byId.get(d.compare));
  }
  if(d.comparison)return compare();
  if(d.remove){
    if(d.remove==="all")compared.clear();else compared.delete(d.remove);
    if(dialog.open){if(compared.size)compare();else dialog.close();}
    return comparisonButtons();
  }
  if(d.clear){prefs.delete(view);return render();}
  if(d.short){
    const scope=filter.scope==="short"?"":"short";
    prefs.set(view,{q:"",scope,sort:"",mode:filter.mode,limit:30});
    return render(false);
  }
  if(d.mode){filter.mode=d.mode;return draw();}
  if(d.more){filter.limit+=30;return draw();}
  if(d.report)return download();
});
document.addEventListener("input",e=>{
  if(!data)return;
  if(e.target===search)return find();
  if(e.target.id==="pd-q"){filter.q=e.target.value;filter.limit=30;draw();}
});
document.addEventListener("change",e=>{
  const {id,value,dataset}=e.target;
  if(dataset.pick){
    if(e.target.checked&&compared.size<3)compared.add(dataset.pick);else compared.delete(dataset.pick);
    return comparisonButtons();
  }
  if(id.startsWith("pd-")){
    filter[id.slice(3)]=value;filter.limit=30;
    if(document.querySelector("[data-short]"))document.querySelector("[data-short]").textContent=filter.scope==="short"?"Show all discovery":"Show demo shortlist ("+shortlist.length+")";
    return draw();
  }
  if(id==="territory"){$("visits").innerHTML=visits(value);return;}
  if(id==="city"){$("nearby").innerHTML=nearby(value);return;}
  if(id==="owner"||id==="horizon"){$("due").innerHTML=actionRows(Number($("horizon").value),$("owner").value);return;}
  if(id==="sample")sampleId=value;
  else if(id==="recipient")selected=byId.get(value);
  else if(id==="channel")channel=value;
  else if(id==="days")reportDays=Number(value);
  else return;
  render(false);$(id).focus({preventScroll:true});
});
async function load(){
  search.disabled=true;
  root.textContent="Loading market intelligence…";
  try{
    const r=await fetch("assets/pages-market.json?v=2",{credentials:"omit",referrerPolicy:"no-referrer"});
    if(!r.ok)throw Error("Dataset unavailable");
    const pack=await r.json();
    if(!pack.companies?.length||pack.rawCount!==pack.accounts.length+pack.quarantine.length)throw Error("Incomplete release");
    prepare(pack);render();search.disabled=false;
  }catch(error){
    data=null;root.innerHTML="<p>Market data could not be loaded.</p><button class='gr-btn' id='retry'>Retry</button>";
    console.error(error);
  }
}
load();
})();

/* GitHub Pages uses the normal Oracle CRM and its browser-backed state. */
"use strict";
window.OraclePages=(()=>{
  const candidates=new Map(), imported=new Map(), people=[];
  const seeds=window.SEED_COMPANIES;
  const known=val=>typeof val==="string"&&!/^not (publicly verified|applicable)|^enter the region and industry/i.test(val)?val.trim():"";
  const source=DFDiscovery.safeURL;
  let pack=null, pending=null;
  M90.titles.mission="Overview";
  M90.titles.match="EmphoraSoft Match";
  M90.titles.executive="CEO / CGO Reporting";
  INDUSTRIES.unclassified={label:"Industry to verify"};

  // Make the existing Oracle source evidence available to the same ranking, outreach,
  // profile and revenue-planning components used by the authenticated application.
  for(const c of seeds){
    const o=c.oracle,e=o?.evidence,t=e?.technology;
    if(!t||!source(t.source))continue;
    const partner=o.segment==="oracleIT",news=e.news,profile=e.professionalProfile;
    const services=oracleMappedServices(c).map(x=>x.name);
    const entry=c.note?.replace(/^Discovery hypothesis: /,"")||services[0]||"Verify Oracle scope";
    const role=partner?"Oracle practice director / Head of delivery":
      /retail|logistics|distribution|inventory|manufacturing/i.test(c.sub+" "+c.ind)?"Operations director / Finance systems owner":"CFO / Head of enterprise applications";
    const question=partner?"Which specialist work can be subcontracted, and who approves an additional delivery partner?":
      /inventory|warehouse|shipment|commerce/i.test(entry)?"Which inventory or order exceptions still need manual reconciliation with NetSuite?":
      /intercompany|consolidation|multi-entity/i.test(entry)?"Which intercompany adjustments delay group reporting?":
      "Which part of the current NetSuite workflow needs improvement, and how would you measure the result?";
    const gate=partner?"Confirm client consent, subcontractor onboarding, IP ownership and delivery restrictions.":"Confirm the support contract, sponsor, budget, vendor onboarding and offshore access.";
    const sources=[{label:"Technology evidence",url:t.source}];
    if(source(news?.source))sources.push({label:"Business update",url:news.source});
    const vendor=o.research?.implementationPartner?.value||"Current provider to verify";
    const stack=o.research?.oracleModules?.value||(o.relevance==="oracle-partner"?"Oracle and NetSuite":"NetSuite");
    const priority=news?4:oracleAssess(c).preferred?3:2;
    const fact=news?.value||t.value;
    if(!ORACLE_INTEL_INTELLIGENCE.events.some(x=>x.cid===c.id)){
      ORACLE_INTEL_INTELLIGENCE.events.push({cid:c.id,title:news?"Published business context":partner?"Oracle delivery capability":"NetSuite adoption",
        phase:"Current scope to confirm",priority,fact,role,stack,vendor,question,action:entry,sources,horizon:"Verify current status and timing"});
    }
    if(!ORACLE_INTEL_REVENUE_INTELLIGENCE.plans.some(x=>x.cid===c.id)){
      ORACLE_INTEL_REVENUE_INTELLIGENCE.plans.push({cid:c.id,role,question,gate,entry,trigger:fact,source:sources.at(-1).url,
        observed:news?.date||t.date,route:partner?"Partner delivery":"Direct discovery",priority:news?1:2,
        offer:services.slice(0,2).join(" and ")||entry,window:"Confirm decision date with the buyer",
        objection:partner?"Existing team or preferred subcontractors":"Existing support agreement"});
    }
    if(news&&source(news.source)){
      ORACLE_INTEL_RESEARCH.signals.push({cid:c.id,h:news.value,u:news.source,d:news.eventDate||"",
        type:/acquisition/i.test(news.value)?"m&a":"rebrand",s:"Public research · reviewed "+news.date,src:"curated"});
    }
    if(liURL(profile?.source)){
      ORACLE_INTEL_LINKEDIN.posts.push({cid:c.id,type:"Company profile",author:c.n,fact:e.headcount?.value||e.core?.value||t.value,
        url:profile.source,sourceKind:"Company research",observed:profile.date,verification:"Confirm current profile",priority,
        stakeholder:role,action:entry,timing:"Review before contact"});
    }
  }
  ORACLE_INTEL_LINKEDIN.coverageNote="Company profiles and public sources on file. Verify role and publication date.";
  function summary(){
    const counts=[["Company Universe",S.companies.length,"direct"],["Partner Intelligence",S.companies.filter(c=>c.seg==="STAFFING").length,"partners"],
      ["Discovery Intelligence",pack?.accounts.length,"discovery"],["Decision Makers",S.companies.reduce((n,c)=>n+exPeople(c).length,0)+people.filter(p=>!S.byId[p.id]).length,"people"]];
    return '<div id="oracle-overview" class="m-kpis">'+counts.map(([label,n,key])=>`<button class="m-kpi" data-mnav="${key}"><span>${label}</span><strong>${n==null?"…":n.toLocaleString("en-US")}</strong></button>`).join("")+'</div>';
  }
  function researchSummary(){
    return summary()+'<p class="m-muted">The discovery register is separate from active CRM accounts. Open a discovery record in CRM to start follow-up.</p>';
  }
  function industry(x){
    const pairs=[["gov",/government|public sector/i],["it",/technology & software|software|it services/i],["retail",/retail|commerce/i],
      ["health",/health|pharma/i],["logistics",/logistics|shipping|transport/i],["industrial",/manufactur|industrial|construction/i],
      ["bfsi",/bank|insurance|financial/i],["hospitality",/hotel|hospitality/i],["energy",/energy|utilities/i],["edu",/education/i]];
    return pairs.find(([,re])=>re.test(x))?.[0]||"unclassified";
  }
  function candidate(a){
    const id=a["Account ID"],website=source(a["Corporate Website"]),market=known(a.Country)||known(a["Operating Geography"]);
    const technology=known(a["Oracle Adoption Evidence"])||a["Oracle Product"];
    const url=source(a["Oracle Evidence URL"]),date=known(a["Research Date"]);
    const field=value=>({value,source:url,date,kind:"Imported discovery research"});
    const fields={technology:field(technology)};
    if(known(a["Business Description"]))fields.overview=field(a["Business Description"]);
    if(known(a["Implementation Partner"]))fields.vendors=field(a["Implementation Partner"]);
    const c={id,n:a["Account Name"],web:website?new URL(website).hostname:"",ind:industry(a.Industry),sub:known(a.Industry)||a["Oracle Product"],
      seg:"ICP",size:"unk",hq:known(a.Headquarters)||"Unknown",city:known(a.Headquarters)||market||"Location to verify",tech:1,
      note:[a["Oracle Product"],known(a["Commercial Entry Strategy"]),known(a["Recommended Service"])].filter(Boolean).join(" · "),
      src:"discovery",oracle:{evidence:{technology:fields.technology},research:{oracleProduct:fields.technology},services:[],offshore:"unknown"}};
    candidates.set(id,c);
    imported.set(id,{a,fields});
    const contact=known(a["Named Decision Maker"]);
    if(contact){
      const match=contact.match(/^(.+?)\s*\((.+)\)$/);
      const person={name:match?.[1]||contact,title:match?.[2]||known(a["Target Decision-Maker Role"]),src:url,reviewed:date};
      people.push({id,...person});
    }
  }
  function activeCompanies(state){
    const added=[];
    for(const id of Object.keys(state.companies)){
      const c=candidates.get(id);
      if(!c)continue;
      added.push(c);
      ORACLE_INTEL_RESEARCH.accounts[id]={fields:imported.get(id).fields};
      ORACLE_INTEL_EXECUTIVES[id]=people.filter(p=>p.id===id);
    }
    return seeds.concat(added);
  }
  function open(id){
    if(!candidates.has(id))return;
    if(S.drawerId&&workspaceEditsPending("drawer")&&!confirm("Discard unsaved account form changes?"))return;
    if(!S.byId[id]){
      const old=S.state.companies[id];
      if(!old)S.state.companies[id]={status:"New",people:[],activity:[],origin:"discovery"};
      saveState();
      if(!STORAGE_OK){if(!old)delete S.state.companies[id];return;}
      enrich();
      if(S.view!=="discovery")render();
    }
    clearGlobalSearch();openDrawer(id);
  }
  function action(a){
    const button=document.createElement("button");
    button.type="button";button.className="gr-btn";
    button.dataset.promote=a["Account ID"];
    button.textContent=S.byId[a["Account ID"]]?"Open CRM profile":"Add to CRM";
    return button;
  }
  function search(terms){
    const matches=[];
    for(const [id,c] of candidates){
      if(S.byId[id])continue;
      const r=imported.get(id);
      if(!r.key)r.key=globalNorm([id,c.n,c.web,c.sub,c.city,r.a["Oracle Product"],r.a["Named Decision Maker"]].join(" "));
      if(terms.every(t=>r.key.includes(t)))matches.push({c,score:globalNorm(c.n)===terms.join(" ")?99:50,discovery:true});
    }
    return matches;
  }
  function detail(c){
    const a=imported.get(c.id)?.a;
    if(!a)return "";
    return `<section class="iq"><h3>Discovery research</h3>${["Industry","Oracle Product","Oracle Adoption Evidence","Business Trigger","Commercial Opportunity","Recommended Service","Commercial Entry Strategy","Target Decision-Maker Role"].map(k=>`<p><b>${esc(k)}</b> · ${esc(a[k])}</p>`).join("")}
      <a target="_blank" rel="noopener noreferrer" href="${esc(source(a["Oracle Evidence URL"]))}">Source evidence ↗</a></section>`;
  }
  function contacts(){
    const rows=people.filter(p=>!S.byId[p.id]);
    return `<section class="os-box"><h3>People and accounts</h3><div class="m-filter">
      <label>Account<select id="m-person-company">${S.companies.map(c=>`<option value="${esc(c.id)}">${esc(c.n)}</option>`).join("")}</select></label>
      <button class="act" id="new-contact">Add decision maker</button></div>
      <details><summary>Published names from discovery (${rows.length})</summary>
      ${rows.map(p=>`<article class="m-item"><div class="m-item-main"><b>${esc(p.name)}</b> · ${esc(p.title)}<p>${esc(candidates.get(p.id).n)} · <a href="${esc(p.src)}" target="_blank" rel="noopener noreferrer">Source</a></p></div><button class="gr-btn" data-promote="${esc(p.id)}">Add to CRM</button></article>`).join("")}</details></section>`;
  }
  document.addEventListener("click",e=>{
    const b=e.target.closest("[data-promote],#new-contact");
    if(!b)return;
    if(b.dataset.promote){open(b.dataset.promote);b.textContent="Open CRM profile";return;}
    openDrawer(document.getElementById("m-person-company").value);
    document.getElementById("ppName")?.focus();
  });
  const contactFields={ppName:"name",ppTitle:"title",ppEmail:"email",ppPhone:"phone",ppProfile:"li",ppSource:"emailSource"};
  const field=id=>document.getElementById(id);
  let editing=null;
  function editContact(i){
    const p=S.state.companies[S.drawerId]?.people?.[i];
    if(!p)return;
    if(Object.keys(contactFields).some(id=>field(id).value)&&!confirm("Replace the current contact form?"))return;
    for(const [id,k] of Object.entries(contactFields))field(id).value=p[k]||"";
    editing={id:S.drawerId,person:p};
    field("ppEdit").value=String(i);
    field("addPerson").textContent="Save contact";
    field("ppName").focus();
  }
  function saveContact(id,record){
    const values=Object.fromEntries(Object.entries(contactFields).map(([id,k])=>[k,field(id).value.trim()]));
    if(!values.name)return toast("Enter a name.");
    if(!field("ppEmail").reportValidity())return;
    for(const key of ["li","emailSource"]){
      if(values[key]&&!source(values[key]))return toast("Enter a valid web address including https://");
    }
    const list=record.people||(record.people=[]);
    const index=field("ppEdit").value===""?-1:Number(field("ppEdit").value);
    if(index>=0&&(editing?.id!==id||list[index]!==editing.person))return toast("Contact changed. Reopen the profile.");
    if(list.some((p,i)=>i!==index&&osNorm(p.name)===osNorm(values.name)&&osNorm(p.title)===osNorm(values.title)))return toast("This decision maker is already recorded");
    const old=list[index];
    const contact={...old,...values};
    if(index<0)list.push(contact);else list[index]=contact;
    saveState();
    if(!STORAGE_OK){if(old)list[index]=old;else list.pop();return;}
    editing=null;
    openDrawer(id,Object.keys(contactFields));
    if(S.view==="people"||S.view==="mission")render();
    toast(index<0?"Decision maker added":"Contact saved");
  }
  document.addEventListener("click",e=>{
    const button=e.target.closest("[data-edit-person]");
    if(button)editContact(Number(button.dataset.editPerson));
  });
  function load(){
    if(pending)return pending;
    pending=Promise.all(["discovery-stage1","discovery-stage2"].map(async file=>{
      const r=await fetch("data/"+file+".json",{credentials:"omit"});
      if(!r.ok)throw Error("Discovery unavailable");
      return r.json();
    })).then(([a,b])=>{
      pack=DFDiscovery.consolidate(a,b,seeds);
      for(const row of pack.accounts)if(/^E14-\d+$/.test(row["Account ID"]))candidate(row);
      enrich();
      const target=document.getElementById("oracle-overview");
      if(target)target.outerHTML=summary();
      if(document.getElementById("search").value)showGlobalSearch();
      if(["people","direct","table","pipeline","partners","actions","mission","today"].includes(S.view)&&!S.drawerId&&!workspaceEditsPending("viewRoot"))render();
      return pack;
    }).catch(err=>{pending=null;throw err;});
    return pending;
  }
  window.addEventListener("DOMContentLoaded",()=>load().catch(()=>{
    document.getElementById("localStatus").textContent="Discovery unavailable · reopen Discovery to retry";
  }));
  return {open,saveContact,activeCompanies,summary,researchSummary,contacts,action,load,detail,search,candidates};
})();

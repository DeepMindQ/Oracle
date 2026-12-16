/* RI01–RI18: evidence-led entry plans, no automatic qualification or contact. */
"use strict";
function riPlans(){return (window.ORACLE_INTEL_REVENUE_INTELLIGENCE?.plans||[]).filter(p=>S.byId[p.cid]&&bsURL(p.source));}
function riPlan(c){return riPlans().find(p=>p.cid===c.id);}
function riEligible(c){return aiAllowed(c)&&c.ind!=="gov";}
function riNamed(c,p){if(!p.buyer)return null;return exPeople(c).find(x=>x.name===p.buyer&&bsURL(x.src)&&x.reviewed&&osAllowed(c,x.name))||null;}
function riOpen(c){return rfOpen().filter(o=>o.cid===c.id);}
function riConfirmed(c){return mtItems("requirements").map(r=>opReq(r.id)).filter(r=>r&&r.cid===c.id&&opConfirmed(r));}
function riAssessment(c,p){
 const q=mQ(c),qual=(S.state.companies[c.id]||{}).qualification||{},now=fsToday(),open=riOpen(c),confirmed=riConfirmed(c),named=riNamed(c,p),rel=osArr("relationships").filter(r=>r.cid===c.id&&osAllowed(c,r.person)),warm=rel.filter(r=>["Introduced","In discussion","Confirmed sponsor"].includes(r.stage)&&String(r.notes||"").trim()),responses=osArr("touches").filter(t=>t.cid===c.id&&osAllowed(c,t.person)).sort((a,b)=>String(b.responseAt||b.at).localeCompare(String(a.responseAt||a.at))),response=responses.find(t=>t.responseAt),due=open.filter(o=>osDate(o.nextDue)&&o.nextDue<now);
 const actualReady=open.filter(o=>["direct","partner"].includes(q.route)&&opQualified(o)&&opCheck(o,"offshore").status==="Confirmed"&&opCheck(o,"procurement").status==="Confirmed");
 const dateReady=actualReady.filter(o=>osDate(o.target)&&o.target>=now&&o.target<=rfDatePlus(now,29)&&opCheck(o,"budget").status==="Confirmed"&&String(opCheck(o,"budget").evidence||"").trim());
 const status=!riEligible(c)?"Excluded / suppressed":dateReady.length?"Qualified near-term pursuit":actualReady.length?"Qualified pursuit; timing/budget review":confirmed.length?"Customer-confirmed need; qualification pending":p.priority===1?"Priority discovery — verify now":"Discovery / research";
 const gaps=[...q.reasons];if(!named)gaps.push("Named buyer / current role not verified");if(!warm.length)gaps.push("No recorded warm introduction or sponsor");if(!confirmed.length)gaps.push("No confirmed customer requirement");if(!actualReady.length)gaps.push("No fully qualified pursuit");if(!dateReady.length)gaps.push("Near-term budget and close date unconfirmed");
 return {c,p,q,qual,named,warm,response,open,confirmed,actualReady,dateReady,status,gaps,due,rank:(dateReady.length?1000:actualReady.length?500:confirmed.length?250:0)+(p.priority===1?90:p.priority===2?60:20)+(named?10:0)+(warm.length?15:0)+(due.length?10:0)};
}
function riRows(){return riPlans().map(p=>riAssessment(S.byId[p.cid],p)).filter(x=>riEligible(x.c)&&mSearch(x.c)).sort((a,b)=>b.rank-a.rank||a.c.n.localeCompare(b.c.n));}
function riDraft(c,p,name){const buyer=name&&osAllowed(c,name)?osPerson(c,name):null,hello=buyer?"Hello "+buyer.name+",":"Hello,",role=p.role;return {subject:"Discovery discussion — "+c.n+" | "+p.entry,body:hello+"\n\nI represent EmphoraSoft. I came across public information relating to "+c.n+" ("+p.trigger.toLowerCase()+"). We would like to understand whether a focused "+p.offer.toLowerCase()+" would be relevant, subject to your priorities and our delivery validation.\n\n"+p.question+"\n\nWould a brief discussion with the relevant "+role+" be useful? We are not assuming any current procurement or replacing an existing partner.\n\nRegards,\nEmphoraSoft",source:p.source,recipient:osEmail(buyer),kind:"signal",channel:"Email"};}
function riDetails(x){const p=x.p,b=x.named;return '<article class="a360-field" data-ri-account="'+esc(x.c.id)+'"><div class="os-line"><button class="m-name" data-open="'+esc(x.c.id)+'">'+esc(x.c.n)+'</button><span>'+esc(x.status+" · "+p.route)+'</span></div><p><b>Why now:</b> '+esc(p.trigger)+' · <a href="'+esc(p.source)+'" target="_blank" rel="noopener">Evidence ↗</a> <span class="m-muted">Reviewed '+esc(p.observed)+'</span></p><p><b>Entry offer to validate:</b> '+esc(p.offer)+'</p><p><b>Buyer:</b> '+esc(b?b.name+" — "+b.title+" (published role; confirm authority)":p.role+" — named buyer requires verification")+'</p><p><b>Discovery:</b> '+esc(p.question)+'</p><p><b>Commercial gate / vendor onboarding:</b> '+esc(p.gate)+'</p><p><b>Likely objection (hypothesis):</b> '+esc(p.objection)+'</p><p><b>Planning window:</b> '+esc(p.window)+'</p><p><b>Relationship evidence:</b> '+esc(x.warm.length?x.warm.map(r=>r.person+" — "+r.stage).join(" · "):"No recorded warm introduction")+'</p>'+(x.response?'<p><b>Last logged response:</b> '+esc(x.response.outcome+" · "+(x.response.reason||"No reason recorded"))+'</p>':'')+(x.due.length?'<p><b>Recovery:</b> '+esc(x.due.map(o=>o.title+" — "+o.next+" overdue "+o.nextDue).join(" · "))+'</p>':'')+'<details><summary>Qualification gaps / no-bid checks</summary><p>'+esc(x.gaps.join(" · ")||"Review recorded evidence")+'</p></details><div class="os-actions"><button class="act" data-ri-prepare="'+esc(x.c.id)+'">Prepare tailored outreach</button><button class="act" data-open="'+esc(x.c.id)+'">Account profile</button>'+grBtn("opportunities","Review pursuits")+'</div></article>';}
function riSection(){const a=riRows(),qualified=a.filter(x=>x.dateReady.length),direct=a.filter(x=>x.p.route.startsWith("Direct discovery")),partner=a.filter(x=>x.p.route.startsWith("Partner"));return '<section class="gr-section" id="ri-hunt">'+grHeading("REVENUE HUNTING","Priority revenue investigations","Evidence-backed discovery, not a list of available contracts. Rank is action priority, never probability of winning.","intelligence","Full intelligence")+'<p class="gr-note">Showing '+Math.min(20,a.length)+' of '+a.length+' eligible entry plans · '+qualified.length+' accounts with a recorded qualified pursuit targeting the next 30 days and confirmed budget. '+direct.length+' direct discovery · '+partner.length+' partner investigations. Unverified vacancies are not outsourcing requests.</p>'+a.slice(0,20).map(riDetails).join("")+(!a.length?'<p>No eligible recorded plans.</p>':'')+'</section>'+p2QueueSection();}
function riPanel(c){const p=riPlan(c);return p2AccountPanel(c)+(p?'<section class="iq os-profile"><h3>Revenue hunting — next commercial action</h3>'+(riEligible(c)?riDetails(riAssessment(c,p)):'<p>Excluded or suppressed; research only.</p>')+'</section>':"");}
function riRecovery(){const now=fsToday(),a=rfOpen().filter(o=>S.byId[o.cid]&&riEligible(S.byId[o.cid])&&(!osDate(o.nextDue)||o.nextDue<now||osDate(o.target)&&o.target<now));return '<section class="gr-section">'+grHeading("DEAL RECOVERY","Stalled qualified pursuits","Review overdue next actions or target dates; confirm revised scope and timing rather than inflating forecasts.","opportunities","Opportunity Studio")+(a.length?a.map(o=>'<div class="os-line"><button class="m-name" data-open="'+esc(o.cid)+'">'+esc(S.byId[o.cid].n+" · "+o.title)+'</button><span>'+esc((o.next||"No next action")+" · "+(o.nextDue||"Undated"))+'</span><button class="act" data-op-edit="'+esc(o.id)+'">Review</button></div>').join(""):'<p class="gr-note">No stalled qualified pursuit recorded.</p>')+'</section>';}
document.addEventListener("click",e=>{const t=e.target.closest("[data-ri-prepare]");if(!t)return;const c=S.byId[t.dataset.riPrepare],p=c&&riPlan(c);if(!c||!p||!riEligible(c))return toast("Account excluded or suppressed");const named=riNamed(c,p),person=named?.name||"Unconfirmed contact";if(!osAllowed(c,person))return toast("Contact suppressed");const draft=riDraft(c,p,person);return mNav("outreach",()=>{OS.cid=c.id;OS.person=person;OS.kind="signal";OS.channel="Email";OS.draft=draft;});});

/* P2.09–P2.10: source-backed discovery beyond the curated entry plans. */
const P2_DISCOVERY=[
 ["Enterprise applications and integration",/\b(erp|sap|oracle|dynamics|integration|api|middleware)\b/i,"Explore application integration and engineering support","Which integrations or application changes have an approved scope?"],
 ["Operational automation",/\b(workflow|automation|reconciliation|invoice|inventory|warehouse|logistics)\w*\b/i,"Explore workflow automation and operational engineering","Where is manual effort measured, and who owns improvement?"],
 ["Data and AI engineering",/\b(analytics|reporting|data platform|ai|machine learning)\b/i,"Explore data engineering or AI feasibility","Which data outcomes have a sponsor, baseline and approved initiative?"],
 ["Application modernisation",/\b(legacy|migration|modernisation|modernization|cloud)\b/i,"Explore application modernisation assessment","What is the current roadmap and incumbent contract boundary?"]
];
function p2Evidence(c){
 const today=fsToday(),fields={};
 for(const [key,r] of Object.entries(window.ORACLE_INTEL_RESEARCH?.accounts?.[c.id]?.fields||{})){
  if(!r||typeof r.value!=="string"||!r.value.trim()||!osDate(r.date)||r.date>today)continue;
  try{const u=new URL(r.source);if(u.protocol!=="https:"||!u.hostname.includes(".")||u.username||u.password)continue;}catch(e){continue;}
  fields[key]=r;
 }
 return fields;
}
function p2Discovery(c){
 const fields=p2Evidence(c),eligible=riEligible(c),leads=[];
 const model=window.ORACLE_INTEL_P2_MODEL?.[c.id];
 if(c.oracle){const mapped=eligible?oracleDiscoveryLeads(c):[];return {c,eligible,fields,leads:mapped,score:mapped.length*3,model,status:mapped.length?"Oracle discovery hypothesis — demand unconfirmed":"Research only"};}
 if(model)return {c,eligible,fields,leads:eligible&&model.route!=="research-only"?model.discoveryLeads:[],score:eligible&&model.route!=="research-only"?model.discoveryScore:0,model,status:eligible&&model.route!=="research-only"?"Discovery hypothesis — demand unconfirmed":"Research only"};
 if(eligible)for(const [theme,pattern,offer,question] of P2_DISCOVERY){
  const entry=["process","technology","growth","business"].map(k=>[k,fields[k]]).find(([k,v])=>v&&pattern.test(v.value)&&!/^\s*(no |not |unknown)/i.test(v.value));
  if(entry)leads.push({theme,offer,question,field:entry[0],evidence:entry[1]});
 }
 return {c,eligible,fields,leads,score:leads.length*3+Number(!!fields.growth)+Number(!!fields.contracting),status:eligible?"Discovery hypothesis — demand unconfirmed":"Research only"};
}
function p2Queue(){
 return S.companies.filter(c=>riEligible(c)&&mSearch(c)&&!riPlan(c)).map(p2Discovery).filter(x=>x.leads.length).sort((a,b)=>b.score-a.score||a.c.id.localeCompare(b.c.id));
}
function p2EvidenceLink(r){return '<a href="'+esc(r.source)+'" target="_blank" rel="noopener noreferrer">Source ↗</a> · '+esc(r.date);}
function p2Lead(x,l){return '<p><b>'+esc(l.theme)+'</b> · '+esc(l.offer)+'</p><p>'+esc(l.evidence.value)+' · '+p2EvidenceLink(l.evidence)+'</p><p><b>Ask:</b> '+esc(l.question)+'</p>';}
function p2QueueSection(){const rows=p2Queue();return '<section class="gr-section" id="p2-discovery">'+grHeading("REVENUE DISCOVERY","Additional evidence-led investigations","Prioritised research hypotheses beyond curated plans; not confirmed opportunities.","research","Research Centre")+'<p class="gr-note">Showing '+Math.min(rows.length,10)+' of '+rows.length+' matching accounts. Budget, authority and procurement remain unconfirmed.</p>'+rows.slice(0,10).map(x=>'<article class="a360-field"><button class="m-name" data-open="'+esc(x.c.id)+'">'+esc(x.c.n)+'</button>'+p2Lead(x,x.leads[0])+'</article>').join("")+'</section>';}
function p2Structured(x){
 const m=x.model;if(!m)return "";
 const b=m.businessIntelligence,t=m.technologyIntelligence;
 const line=(v)=>'<p>'+esc(v)+'</p>';
 return '<details class="a360-field"><summary>Structured intelligence and research gaps</summary>'+
 line("Commercial readiness (desk research): "+m.commercialReadiness+" · Research priority: "+m.researchPriority)+
 Object.entries(b).map(([k,v])=>'<h4>'+esc(k)+'</h4>'+v.gaps.map(g=>line(g.question+" — "+g.reason)).join("")).join("")+
 b.financial.monetaryMentions.map(v=>line(v.text+" — "+v.classification)+p2EvidenceLink(v)).join("")+
 b.operations.discoveryHypotheses.map(v=>line(v.question)+p2EvidenceLink(v)).join("")+
 t.technologyMentions.map(v=>line(v.category+" — "+v.lifecycleContext.join(", "))+p2EvidenceLink(v.evidence)).join("")+
 (t.vendorEvidence?line(t.vendorEvidence.value)+p2EvidenceLink(t.vendorEvidence):line("Incumbent vendor not established"))+
 (t.procurementEvidence?line(t.procurementEvidence.value)+p2EvidenceLink(t.procurementEvidence):line("Procurement route not established"))+
 m.access.map(v=>line(v.name+" — "+v.publishedTitle+" · authority unconfirmed")+p2EvidenceLink({source:v.source,date:v.reviewed})).join("")+
 line(m.nextAction)+'</details>';
}
function p2AccountPanel(c){
 const x=p2Discovery(c),groups=[["Business",["overview","business","products","ownership","group","competitors"]],["Financial and growth",["financial","growth"]],["Operations",["locations","headcount","process"]],["Technology and procurement",["technology","vendors","contracting"]]];
 return '<section class="iq a360" id="p2-account"><h3>Commercial discovery intelligence</h3><p>'+esc(x.status)+' · '+Object.keys(x.fields).length+' recorded evidence fields. Source dates are not independent verification.</p>'+groups.map(([label,keys])=>'<details class="a360-field"><summary>'+label+'</summary>'+keys.map(k=>x.fields[k]?'<p><b>'+esc(k)+'</b> '+esc(x.fields[k].value)+' · '+p2EvidenceLink(x.fields[k])+'</p>':'<p class="m-muted">'+esc(k)+': evidence gap</p>').join("")+'</details>').join("")+p2Structured(x)+(x.leads.length?x.leads.map(l=>p2Lead(x,l)).join(""):'<p>No eligible evidence-led entry hypothesis recorded.</p>')+'<p class="m-muted">Confirm actual requirement, sponsor, procurement route, offshore eligibility and approved budget before qualification.</p></section>';
}

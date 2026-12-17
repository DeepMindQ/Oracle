/* R1 read-only evidence projection. No source or CRM writes. */
(function(g){
"use strict";
const fields=[["website","Corporate website"],["hq","Headquarters"],["employees","Employee range"],["businessModel","Business model"],["revenue","Financial capacity"],["oracleProduct","Oracle product / practice"],["oracleModules","Oracle modules"],["implementationPartner","Implementation partner"],["locations","Operating locations"],["hiring","Hiring evidence"]];
const groups={"North America":["USA","Canada"],"UK & Europe":["UK","Ireland","Denmark","Finland","Norway","Sweden","Iceland","Germany","Netherlands","Belgium","France","Switzerland","Austria","Spain","Italy","Portugal","Poland"],"Australia & NZ":["Australia","New Zealand"],"Middle East":["UAE","Saudi Arabia","Qatar","Oman","Kuwait","Bahrain"],"Southeast Asia":["Singapore","Malaysia"]};
const today=()=>new Date().toISOString().slice(0,10);
function valid(e,now=today()){
 if(!e||typeof e.value!=="string"||!e.value.trim()||typeof e.source!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(e.date||"")||e.date>now)return false;
 const d=new Date(e.date+"T00:00:00Z");if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==e.date)return false;
 try{const u=new URL(e.source);return u.protocol==="https:"&&u.hostname.includes(".")&&!u.username&&!u.password;}catch{return false;}
}
function model(c,profile={},local={},now=today()){
 const o=c.oracle||{},e=o.evidence||{},r=o.research||{},base={...profile.fields,...local.fields},facts={};
 const fallback={hq:e.market,employees:e.headcount,businessModel:e.core,oracleProduct:e.technology,revenue:e.revenue};
 const aliases={hq:"locations",employees:"headcount",businessModel:"business",revenue:"financial",locations:"locations"};
 for(const [k] of fields){const v=[r[k],fallback[k],aliases[k]?base[aliases[k]]:null].find(x=>valid(x,now));if(v)facts[k]=v;}
 const market=valid(e.market,now)&&typeof o.market==="string"?o.market:"Unverified",relation=valid(e.technology,now)?o.relevance:"Unverified";
 const relationship=c.ind!=="it"&&relation==="netsuite-existing"?"Documented customer":c.ind==="it"&&["netsuite-partner","oracle-partner","oracle-staffing"].includes(relation)?"Documented partner practice":"Research required";
 const text=facts.oracleProduct?.value||"",products=[];
 if(relationship==="Documented customer"){products.push("NetSuite");}
 else if(relationship==="Documented partner practice"){
 for(const [name,re] of [["NetSuite",/netsuite|suitecommerce|suitecloud|suitescript|oneworld/i],["Oracle Fusion",/\bfusion\b/i],["Oracle E-Business Suite",/e-business suite|oracle ebs/i],["PeopleSoft",/peoplesoft/i],["JD Edwards",/jd edwards/i],["OCI",/oracle cloud infrastructure|\bOCI\b/],["Oracle Database",/oracle database/i]])if(re.test(text))products.push(name);
 if(["netsuite-existing","netsuite-partner"].includes(relation)&&!products.includes("NetSuite"))products.unshift("NetSuite");
 }
 const missing=fields.filter(([k])=>!facts[k]).map(([key,label])=>({key,label})),dates=Object.values(facts).map(v=>v.date).sort(),oldest=dates[0]||"";
 const freshness=!oldest?"No dated evidence":(Date.parse(now)-Date.parse(oldest))/86400000>180?"Review older evidence":"Recorded within 180 days";
 return {id:c.id,name:c.n,industry:c.ind||"Unclassified",size:valid(e.headcount,now)&&Number.isInteger(o.headcountMin)&&Number.isInteger(o.headcountMax)?o.headcountMin+"–"+o.headcountMax:c.size||"Unknown",market,region:Object.keys(groups).find(k=>groups[k].includes(market))||"Unverified / other",relationship,products:products.length?products:["Product not specified"],facts,missing,oldest,freshness,covered:Object.keys(facts).length};
}
function filter(rows,f={}){return rows.filter(r=>["region","market","industry","size","relationship","freshness"].every(k=>!f[k]||r[k]===f[k])&&(!f.product||r.products.includes(f.product))&&(!f.gap||r.missing.some(m=>m.key===f.gap)));}
function summary(rows){return {total:rows.length,customers:rows.filter(r=>r.relationship==="Documented customer").length,partners:rows.filter(r=>r.relationship==="Documented partner practice").length,unknown:rows.filter(r=>r.relationship==="Research required").length,markets:new Set(rows.filter(r=>r.market!=="Unverified").map(r=>r.market)).size,withGaps:rows.filter(r=>r.missing.length).length,coverage:rows.length?Math.round(rows.reduce((n,r)=>n+r.covered,0)/(rows.length*fields.length)*100):0};}
const api={fields,valid,model,filter,summary};if(typeof module!=="undefined"&&module.exports)module.exports=api;g.OracleFoundation=api;
if(typeof document==="undefined")return;
const state={market:{limit:20},research:{limit:20}};
const records=()=>S.companies.map(c=>model(c,window.ORACLE_INTEL_RESEARCH?.accounts?.[c.id]||{},S.state.companies[c.id]?.account360||{}));
const value=e=>e?'<span>'+esc(e.value)+'</span> <span class="r1-source"><a href="'+esc(e.source)+'" target="_blank" rel="noopener noreferrer">Source ↗</a> <small>'+esc(e.date)+' · '+esc(e.dateType||"recorded evidence date")+'</small></span>':'<span class="m-muted">Not documented</span>';
const account=r=>'<button type="button" class="m-name" data-open="'+esc(r.id)+'">'+esc(r.name)+'</button>';
const options=(l,sel)=>'<option value="">All</option>'+l.map(([v,n])=>'<option value="'+esc(v)+'"'+(sel===v?" selected":"")+'>'+esc(n)+'</option>').join("");
const label=v=>typeof INDUSTRIES!=="undefined"&&INDUSTRIES[v]?.label||v;
const list=(rows,k)=>[...new Set(rows.flatMap(r=>k==="product"?r.products:[r[k]]))].filter(Boolean).sort().map(v=>[v,k==="industry"?label(v):v]);
const metric=(n,l)=>'<div><strong>'+esc(String(n))+'</strong><span>'+esc(l)+'</span></div>';
g.r1Executive=function(){const s=summary(records()),due=grActions().filter(a=>a.date<=fsToday()).length;
return '<section class="gr-section r1-executive" aria-label="Market and execution overview"><div class="gr-section-head"><div><h3>Market and execution overview</h3><p>Detailed CRM dossiers; qualification-pending identities are tracked in the canonical registry.</p></div></div><div class="gr-metrics">'+metric(s.customers,"Documented Oracle customers")+metric(s.partners,"Documented partner practices")+metric(s.markets,"Documented markets")+metric(due,"Due or overdue action records")+'</div><div class="gr-link-row">'+grBtn("direct","Explore installed base")+grBtn("discovery","Review imported discovery")+grBtn("research","Review evidence gaps")+'</div></section>';};
g.r1Account=function(c){const r=model(c,window.ORACLE_INTEL_RESEARCH?.accounts?.[c.id]||{},S.state.companies[c.id]?.account360||{});
return '<section class="r1-account iq" aria-label="Oracle installed-base evidence"><h3>Oracle installed-base intelligence</h3><p><strong>'+esc(r.relationship)+'</strong> · '+esc(r.products.join(" · "))+' · '+esc(r.market)+'</p><p class="m-muted">Partner capability is not evidence of internal Oracle adoption. Historical implementation does not establish current contract status.</p><dl class="r1-facts">'+fields.map(([k,l])=>'<div><dt>'+esc(l)+'</dt><dd>'+value(r.facts[k])+'</dd></div>').join("")+'</dl><p class="m-muted">'+r.covered+'/'+fields.length+' fields documented · '+esc(r.freshness)+'. Current deployment, version and buying intent require verification.</p></section>';};
g.r1Desk=function(mode){
 const all=records(),f=state[mode],rows=filter(all,f),s=summary(rows),research=mode==="research",order=[...rows].sort((a,b)=>(research?b.missing.length-a.missing.length:0)||a.name.localeCompare(b.name));
 const dims=[["region","Region"],["market","Country / market"],["industry","Industry"],["size","Employee range"],["relationship","Oracle relationship"],["product","Oracle product / practice"]];
 const controls=dims.map(([k,l])=>'<label>'+esc(l)+'<select data-r1-filter="'+k+'" aria-label="'+esc(l)+'">'+options(list(all,k),f[k])+'</select></label>').join("")+(research?'<label>Evidence recency<select data-r1-filter="freshness" aria-label="Evidence recency">'+options(list(all,"freshness"),f.freshness)+'</select></label><label>Missing field<select data-r1-filter="gap" aria-label="Missing field">'+options(fields,f.gap)+'</select></label>':"");
 return '<section class="chart-card r1-desk" data-r1-desk="'+mode+'"><div class="gr-section-head"><div><h3>'+(research?"Research quality and evidence gaps":"Global market and Oracle installed base")+'</h3><p>'+(research?"Review dated evidence and unresolved fields. Completeness is not independent verification.":"Segment detailed CRM dossiers by market, industry, size and Oracle relationship.")+'</p></div><button type="button" class="ghost-btn" data-r1-reset>Reset filters</button></div><div class="r1-filters">'+controls+'</div><div class="gr-metrics">'+metric(s.total,"Matching CRM dossiers")+metric(s.customers,"Documented customers")+metric(s.partners,"Partner practices")+metric(research?s.coverage+"%":s.markets,research?"Evidence coverage":"Documented markets")+'</div><p class="m-muted">'+s.withGaps+' accounts have unresolved evidence fields. Qualification-pending records are listed in the canonical account universe. <button type="button" class="ghost-btn" data-mnav="discovery">Review discovery</button></p><div class="r1-results">'+order.slice(0,f.limit).map(r=>'<article class="r1-result"><div>'+account(r)+'<small>'+esc(r.market+" · "+label(r.industry)+" · "+r.size)+'</small></div><div><strong>'+esc(r.relationship)+'</strong><small>'+esc(r.products.join(" · "))+'</small></div><div>'+(research?'<strong>'+r.covered+'/'+fields.length+' documented</strong><small>'+esc(r.freshness)+'</small><small>'+esc(r.missing.map(m=>m.label).join(" · ")||"No listed field gaps")+'</small>':value(r.facts.oracleProduct))+'</div></article>').join("")+(!rows.length?'<p class="m-empty">No matching CRM dossiers.</p>':"")+'</div><p class="m-muted">Showing '+Math.min(f.limit,rows.length)+' of '+rows.length+' accounts.</p>'+(rows.length>f.limit?'<button type="button" class="ghost-btn" data-r1-more>Show more</button>':"")+'</section>';
};
function refresh(el){const s=el.closest("[data-r1-desk]");if(s)s.outerHTML=g.r1Desk(s.dataset.r1Desk);}
document.addEventListener("change",e=>{const el=e.target.closest("[data-r1-filter]");if(!el)return;const s=el.closest("[data-r1-desk]"),f=state[s.dataset.r1Desk];f[el.dataset.r1Filter]=el.value;f.limit=20;refresh(el);});
document.addEventListener("click",e=>{const el=e.target.closest("[data-r1-reset],[data-r1-more]");if(!el)return;const s=el.closest("[data-r1-desk]");if(!s)return;const mode=s.dataset.r1Desk;if(el.hasAttribute("data-r1-reset"))state[mode]={limit:20};else state[mode].limit+=20;refresh(el);});
})(typeof window==="undefined"?globalThis:window);


/* R4: one commercial projection over saved opportunities, proposals and receipts. */
(function(g){
"use strict";
const terminal=new Set(["Won","Lost","Withdrawn"]);
const text=v=>String(v??"").trim();
const money=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
function valuation(o,p,versions,events,calculate){
 const sent=events.filter(e=>e.proposalId===p?.id&&e.type==="Submit").at(-1);
 const v=sent&&versions.find(v=>v.id===sent.versionId&&v.proposalId===p.id);
 const c=v&&calculate(v);
 if(c&&money(c.revenue)&&c.revenue>0)return {value:c.revenue,basis:"Submitted proposal v"+v.number,versionId:v.id,investment:c.investment};
 return {value:money(o.value)?o.value:null,basis:money(o.value)?"Opportunity estimate":"Not valued",versionId:null,investment:null};
}
function project(o,ctx,now){
 const p=ctx.proposals.find(x=>x.opId===o.id),closed=!!p&&terminal.has(p.status),q=ctx.qualified.includes(o.id),active=q&&!closed;
 const val=valuation(o,p,ctx.versions,ctx.events,ctx.calculate);
 const tasks=ctx.milestones.filter(x=>x.opId===o.id&&x.status==="Open"),overdue=tasks.filter(x=>x.due<=now);
 const missing=[];
 for(const [key,label] of [["owner","Pursuit owner"],["presales","Presales owner / handoff"],["technical","Technical discovery"],["scope","Solution scope"],["risks","Risks / mitigation"],["dependencies","Dependencies / assumptions"],["valueBasis","Valuation evidence"],["probabilityBasis","Probability rationale"]])if(!text(o[key]))missing.push(label);
 if(!val.versionId&&val.value===null)missing.push("Opportunity value");
 if(!money(o.probability)||o.probability>100)missing.push("Probability");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(o.target||""))missing.push("Target decision date");
 else if(o.target<now)missing.push("Refresh overdue decision date");
 if(!text(o.next)||!o.nextDue)missing.push("Dated next action");
 const status=closed?p.status:!q?"Qualification review":p?p.status:"Qualified / presales";
 const received=p?ctx.receipts.filter(r=>r.proposalId===p.id).reduce((n,r)=>n+(money(r.amount)?r.amount:0),0):0;
 const commitment=p?.status==="Won"&&money(p.commitment?.amount)?p.commitment.amount:null;
 const v=p&&ctx.versions.find(x=>x.id===p.versionId),calc=v&&ctx.calculate(v);
 const prior=ctx.events.filter(e=>e.proposalId===p?.id&&e.type==="Submit").map(e=>ctx.versions.find(x=>x.id===e.versionId)).filter(Boolean).filter((x,i,a)=>a.findIndex(y=>y.id===x.id)===i);
 const first=prior[0]&&ctx.calculate(prior[0]);
 const fee=commitment??(calc&&money(calc.revenue)?calc.revenue:null);
 const difference=first&&fee!==null?fee-first.revenue:null;
 return {id:o.id,cid:o.cid,title:o.title,proposalId:p?.id,status,active,closed,missing,overdue,tasks,...val,probability:money(o.probability)&&o.probability<=100?o.probability:null,target:o.target,next:o.next,nextDue:o.nextDue,commitment,received,remaining:commitment===null?null:Math.max(0,commitment-received),proposalFee:fee,initialSubmittedFee:first?first.revenue:null,difference,proposalFollowup:p?.nextFollowup||"",latestEvent:ctx.events.filter(e=>e.proposalId===p?.id).at(-1)||null};
}
const api={valuation,project};g.OracleDeals=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
if(typeof document==="undefined")return;
function context(){return {proposals:pcItems("records"),versions:pcItems("versions"),events:pcItems("events"),receipts:pcItems("collections"),milestones:opItems("milestones"),qualified:opItems("records").filter(opQualified).map(o=>o.id),calculate:pcCalc};}
g.r4Valuation=o=>valuation(o,pcItems("records").find(p=>p.opId===o.id),pcItems("versions"),pcItems("events"),pcCalc);
g.r4Deal=o=>project(o,context(),fsToday());
const amount=n=>n==null?"Unknown":opMoney(n);
const card=d=>'<article class="r2-card"><div class="r2-card-head"><b>'+esc((S.byId[d.cid]?.n||d.cid)+" · "+d.title)+'</b><strong>'+esc(d.status)+'</strong></div><p>'+esc(amount(d.value)+" · "+d.basis+(d.target?" · Target "+d.target:""))+'</p>'+(d.closed?'<p>'+esc(d.commitment===null?"Closed without recorded commitment":amount(d.commitment)+" committed · "+amount(d.received)+" collected · "+amount(d.remaining)+" outstanding")+'</p>':'<p>'+esc(d.missing.length?d.missing.join(" · "):"Commercial and presales information recorded")+'</p><p>'+esc(d.overdue.length+" due presales milestones"+(d.proposalFollowup?" · Proposal follow-up "+d.proposalFollowup:""))+'</p>')+(d.latestEvent?'<p>'+esc(d.latestEvent.date+" · "+d.latestEvent.type+" · "+d.latestEvent.evidence)+'</p>':"")+'<div class="os-actions"><button class="act" data-r4-review="'+esc(d.id)+'">Review pursuit</button>'+(d.proposalId?'<button class="act" data-r4-proposal="'+esc(d.proposalId)+'">Review proposal</button>':d.active?'<button class="act" data-r4-prepare="'+esc(d.id)+'">Prepare proposal</button>':"")+'</div></article>';
g.r4Portfolio=function(mode){
 const ctx=context(),all=opItems("records").filter(o=>S.byId[o.cid]&&mSearch(S.byId[o.cid])).map(o=>project(o,ctx,fsToday())),open=all.filter(d=>d.active),closed=all.filter(d=>d.closed),due=all.filter(d=>!d.closed&&(d.overdue.length||d.nextDue&&d.nextDue<=fsToday()||d.proposalFollowup&&d.proposalFollowup<=fsToday()));
 const metric=(n,l)=>'<div><strong>'+esc(n)+'</strong><span>'+esc(l)+'</span></div>';
 const totals='<div class="gr-metrics">'+metric(open.length,"Open qualified pursuits")+metric(open.filter(d=>d.missing.length).length,"Commercial readiness gaps")+metric(due.length,"Pursuits with due actions")+metric(closed.filter(d=>d.status==="Won").length,"Recorded wins")+'</div>';
 const link='<button class="act" data-mnav="commercial">Review commercial portfolio</button>';
 if(mode==="overview")return '<section class="gr-section"><div class="gr-section-head"><h3>Commercial execution</h3>'+link+'</div>'+totals+'</section>';
 const rows=mode==="presales"?all.filter(d=>!d.closed):all;
 return '<section class="os-box" aria-label="Commercial execution worklist"><h3>'+ (mode==="presales"?"Presales readiness & valuation":"Commercial execution worklist")+'</h3>'+totals+(!rows.length?'<p class="m-muted">No recorded pursuits yet. Create an opportunity from confirmed discovery to begin.</p>':'<div class="r2-results">'+rows.sort((a,b)=>Number(a.closed)-Number(b.closed)||b.overdue.length-a.overdue.length||b.missing.length-a.missing.length).map(card).join("")+'</div>')+'</section>';
};
g.r4ProposalReview=function(o,p){const d=g.r4Deal(o);return '<section class="os-box"><h3>Negotiation and deal economics</h3><div class="gr-metrics">'+[["First submitted fee",d.initialSubmittedFee],["Current fee / signed amount",d.proposalFee],["Change from initial submission",d.difference]].map(([l,n])=>'<div><strong>'+esc(amount(n))+'</strong><span>'+esc(l)+'</span></div>').join("")+'</div><p>'+esc(d.latestEvent?"Latest recorded event: "+d.latestEvent.type+" · "+d.latestEvent.date+" · "+d.latestEvent.evidence:"No commercial event recorded.")+'</p><p>'+esc(d.proposalFollowup?"Next proposal follow-up: "+d.proposalFollowup:"No proposal follow-up scheduled.")+'</p></section>';};
document.addEventListener("click",e=>{
 const t=e.target.closest("[data-r4-review],[data-r4-proposal],[data-r4-prepare]");if(!t)return;
 if(t.dataset.r4Review){const o=opItems("records").find(x=>x.id===t.dataset.r4Review);if(o)opOpen(S.byId[o.cid],"",o.id);}
 else if(t.dataset.r4Proposal)pcOpen("",t.dataset.r4Proposal);
 else if(t.dataset.r4Prepare)pcOpen(t.dataset.r4Prepare);
});
})(typeof window==="undefined"?globalThis:window);

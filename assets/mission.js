/* Growth Command Centre list-first workspace; legacy CRM remains available. */
"use strict";
const M90 = {version:"3.5.0 · R4", titles:{mission:"Growth Command Centre",today:"Today",radar:"Live Opportunity Radar",actions:"Action Centre",direct:"Company Universe",partners:"Partner Intelligence",research:"Research Centre",archive:"Archived Accounts",signals:"Buying Signals",people:"Decision Makers",table:"All Records",pipeline:"Sales Pipeline",outreach:"Outreach Studio",field:"Field Sales Studio",meetings:"Meeting Intelligence",opportunities:"Opportunity & Presales",commercial:"Proposal & Commercial",linkedin:"LinkedIn Intelligence",forecast:"Revenue Forecast & Analytics",intelligence:"EmphoraSoft Intelligence Engine",executive:"Commercial Reporting",match:"EmphoraSoft Match (legacy)"}, page:60};
const mDate=()=>new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Dubai"});
function mQ(c){return qualify(c,(S.state.companies[c.id]||{}).qualification,c.signals||[],new Date().toISOString().slice(0,10));}
function mActive(c){return ["direct","partner"].includes(mQ(c).route)&&statusOf(c)!=="Disqualified";}
function mRows(){return S.companies.map(c=>({c,q:mQ(c)}));}
function mProspect(c){return mQ(c).route!=="archive"&&statusOf(c)!=="Disqualified";}
function mPriority(c){const q=mQ(c);return mProspect(c)&&(q.route==="direct"||q.route==="research"&&q.segment==="Non-IT candidate"&&["100-500","500-1000","<100"].includes(c.size));}
function mProspectRank(a,b){const aq=mQ(a),bq=mQ(b);return Number(bq.oracle.admitted)-Number(aq.oracle.admitted)||bq.oracle.score-aq.oracle.score||Number(bq.route==="direct")-Number(aq.route==="direct")||bq.score-aq.score||bq.priority-aq.priority||b.mom.m-a.mom.m||a.n.localeCompare(b.n);}
function mSignals(c){return c.signals||[];}
function mBusiness(c){
  const s=(c.sub||"").toLowerCase();
  if(/freight|shipping|warehouse|logistics|courier/.test(s))return "Logistics & freight";
  if(/trading|distribution|wholesale/.test(s))return "Trading & distribution";
  if(/automotive|dealer|vehicle/.test(s))return "Automotive";
  if(/facilit|maintenance|cleaning/.test(s))return "Facilities management";
  if(/construction|contracting|engineering contractor/.test(s))return "Construction";
  if(/food|beverage|restaurant|catering/.test(s))return "Food & beverage";
  if(/manufactur|factory|industrial/.test(s))return "Manufacturing";
  return INDUSTRIES[c.ind].label;
}
function mSearch(c){const term=S.filters.q.toLowerCase();return !term||[c.n,c.sub,c.city,c.oracle?.market,c.oracle?.relevance,mBusiness(c),c.note,...c.signals.map(s=>s.h)].join(" ").toLowerCase().includes(term);}
function mLabel(q){return {direct:"Qualified direct",partner:"Qualified partner",research:"Research required",archive:"Excluded / archived"}[q.route];}
function mNav(v,prepare=null){const b=document.querySelector('.nav-btn[data-view="'+v+'"]');if(!b)return false;if(prepare)return workspaceNavigate(b,prepare);b.click();return true;}
function mPanel(c){
  const q=mQ(c), r=(S.state.companies[c.id]||{}).qualification||{};
  const options=(id,arr)=>'<select id="mq-'+id+'">'+arr.map(([v,l])=>'<option value="'+esc(v)+'" '+((r[id]||"unknown")===v?"selected":"")+'>'+esc(l)+'</option>').join("")+'</select>';
  const yn=[["unknown","Unknown / not verified"],["yes","Confirmed yes"],["no","Confirmed no"]];
  return oracleProfileHTML(c)+'<details class="iq mqual"><summary>Revenue accessibility · '+q.score+'/100 evidence-backed — expand qualification</summary><p>'+esc(mLabel(q))+' · '+esc(q.segment)+' · '+esc(q.band)+'</p><p class="m-muted">'+esc(q.reasons.join(" · ")||"Qualification gate passed; delivery still subject to validation.")+'</p><div class="m-form"><label>Core business'+options("core",[["unknown","Unknown"],["non-it","Non-IT business"],["it","IT / software supplier"]])+'</label><label>Ownership'+options("ownership",[["unknown","Unknown"],["private","Private sector"],["government","Government"],["government-owned","Government-owned"]])+'</label><label>Verified employee count<input id="mq-headcount" type="number" min="1" step="1" value="'+esc(r.headcount||"")+'" placeholder="Unknown"></label><label>Can contract offshore'+options("offshore",yn)+'</label>'+[["requirement","Confirmed requirement"],["growth","Growth / financial capacity"],["complexity","Operational complexity"],["buyer","Buyer accessible"],["procurement","Simple procurement"],["cycle","90-day feasibility"],["recurring","Recurring potential"]].map(([k,l])=>'<label>'+l+options(k,yn)+'</label>').join("")+'<label class="m-wide">Evidence / discovery notes (local only)<textarea id="mq-evidence" rows="3" placeholder="Source URL, date, or confirmed discovery evidence">'+esc(r.evidence||"")+'</textarea></label></div><button class="act primary" id="mq-save">Save qualification</button><p class="m-muted">Unknown evidence earns no points. No data is sent to GitHub. Existing CRM fields are preserved.</p></details>';
}
function mSave(){
  const id=S.drawerId;if(!id)return; const q={};
  for(const k of ["core","ownership","offshore","requirement","growth","complexity","buyer","procurement","cycle","recurring","evidence"])q[k]=document.getElementById("mq-"+k).value.trim();
  const raw=document.getElementById("mq-headcount").value;
  if(raw&&(!Number.isInteger(Number(raw))||Number(raw)<1)){toast("Enter a positive whole employee count");return;}
  q.headcount=raw?Number(raw):null;
  if((Object.values(q).includes("yes")||q.ownership==="private"||q.headcount!==null)&&!q.evidence){toast("Add supporting source or discovery evidence");return;}
  q.updatedAt=new Date().toISOString();crm(id).qualification=q;saveState();render();openDrawer(id);toast("Qualification saved");
}
function mList(rows,mode){
  const shown=rows.slice(0,S.tableLimit);
  return '<div class="m-list">'+shown.map(({c,q})=>{
    const sig=bsItems(c)[0], href=sig&&/^https?:\/\//i.test(sig.u||"")?sig.u:null, rec=S.state.companies[c.id]||{};
    const contacts=exPeople(c).length; const ac=a360Coverage(c);
    return '<article class="m-item"><div class="m-item-main"><div class="m-item-title"><input type="checkbox" class="cmp-pick" data-cmpsel="'+esc(c.id)+'" '+(S.sel.has(c.id)?"checked":"")+' aria-label="Select '+esc(c.n)+'"><button class="m-name" data-open="'+esc(c.id)+'">'+esc(c.n)+'</button><button class="star-btn '+(isStarred(c)?"on":"")+'" data-star="'+esc(c.id)+'" aria-label="Toggle watchlist">★</button></div><div class="m-muted">'+esc(mBusiness(c))+' · '+esc(c.city)+' · '+esc(q.band)+'</div><div class="m-tags"><span>'+esc(mLabel(q))+'</span><span>'+esc(q.segment)+'</span><span>Oracle fit '+q.oracle.score+'/100 · '+esc(q.oracle.tier)+'</span><span>Access '+q.score+'/100</span><span>Legacy fit '+c.fit.score+'</span><span>'+c.signals.length+' signals · '+contacts+' contacts</span><span title="Source and date recorded">Research '+ac.sourced+'/14 sourced</span>'+ (c.mom.hot?hotBadge():c.mom.warm?'<span>Warm research lead</span>':'')+statusPill(statusOf(c))+'</div>'+ (c.deep&&c.deep.brief?'<p class="m-brief">'+esc(c.deep.brief)+'</p>':c.note?'<p class="m-brief">'+esc(c.note)+'</p>':'')+(sig?'<p class="m-signal">'+(href?'<a target="_blank" rel="noopener" href="'+esc(href)+'">'+esc(sig.h)+'</a>':esc(sig.h))+' <small>'+esc(sig.d)+' · '+esc(sig.s||"Source on file")+' · research trigger, not confirmed demand</small></p>':'<p class="m-muted">No recorded signal. Research business need before outreach.</p>')+(rec.nextAction?'<p class="m-muted">Next: '+esc(rec.nextAction)+' '+(rec.due?duePill(rec.due):'')+'</p>':'')+'<p class="m-muted">'+esc(q.reasons.join(" · ")||"Eligibility recorded; verify current need and delivery feasibility.")+'</p></div><div class="m-row-actions"><button class="m-open" data-open="'+esc(c.id)+'">Full profile ›</button>'+(mProspect(c)?'<button class="m-open" data-log="'+esc(c.id)+'">Log outcome</button><button class="m-open" data-os-open="'+esc(c.id)+'">Outreach</button>':'')+'</div></article>';
  }).join("")+'</div>'+mMore(rows.length)+(!rows.length?'<div class="m-empty">No matching records. Change filters or review the Research Centre.</div>':'');
}
function mMore(n){return n>S.tableLimit?'<button class="ghost-btn m-more" data-mmore="1">Show '+Math.min(60,n-S.tableLimit)+' more · '+(n-S.tableLimit)+' remaining</button>':'';}
function mBulk(){return S.sel.size?'<div class="bulkbar"><b>'+S.sel.size+' selected</b><select id="bulkStatus">'+STATUSES.map(s=>'<option>'+esc(s)+'</option>').join("")+'</select><button class="act" data-bulk="status">Set status</button><button class="act" data-bulk="star">★ Star</button><button class="act" data-bulk="unstar">Unstar</button><button class="act" data-bulk="compare">Compare</button><button class="ghost-btn" data-bulk="clear">Clear</button></div>':'';}
function mDashboard(all){
  const active=all.filter(x=>mProspect(x.c)), cs=active.map(x=>x.c);
  const total=all.reduce((n,x)=>n+x.c.signals.length,0), contacts=all.reduce((n,x)=>n+seedPeopleOf(x.c.id).length,0);
  const hot=cs.filter(c=>c.mom.hot).length,warm=cs.filter(c=>c.mom.warm&&!c.mom.hot).length;
  const tracked=all.filter(x=>crmHas(x.c)&&!["New","Disqualified"].includes(statusOf(x.c)));
  const value=tracked.reduce((n,x)=>n+(+((S.state.companies[x.c.id]||{}).value)||0),0);
  const fresh=newSignalCount(), due=followupsDue();
  return '<div class="livewire" id="livewire"><span class="lw-tag dim">LIVE</span><span class="lw-src">connecting…</span></div><div class="deskstrip"><span class="ds-item"><b>'+hot+'</b> hot research leads</span><span class="ds-item"><b>'+warm+'</b> warm</span><span class="ds-item"><b>'+callsToday()+'</b> activities today</span><span class="ds-sweep">'+esc(sweptLabel())+'</span></div>'+(fresh?'<div class="alert-strip"><b>'+fresh+'</b> new signals since last visit <button class="act" data-mkseen="1">Mark all seen</button></div>':'')+'<div class="m-kpis">'+[["Companies on file",all.length,"table"],["Signals on file",total,"signals"],["Contact records",contacts,"people"],["Hot research leads",hot,"today"],["Follow-ups due",due.length,"actions"],["CRM pipeline value (AED)",value.toLocaleString("en-US"),"pipeline"]].map(([l,n,v])=>'<button class="m-kpi" data-mnav="'+v+'"><span>'+l+'</span><strong>'+n+'</strong><small>View records ›</small></button>').join("")+'</div><p class="m-muted">Pipeline value is recorded CRM value, not confirmed revenue. Signal and contact totals include preserved historical records.</p><div class="dash-grid"><div class="chart-card"><div class="chart-title">Signal flow — last 30 days <span class="val">all records</span></div>'+trendSVG(trendData())+'</div><div class="chart-card"><div class="chart-title">Signals by industry <span class="val">all records</span></div>'+barRows(industrySignalRows())+'</div></div>';
}
function mRender(){
  if(S.view==="discovery")return dfDiscoveryRender();
  if(S.view==="outreach")return osRender();
  if(S.view==="field")return fsRender();
  if(S.view==="meetings")return mtRender();
  if(S.view==="opportunities")return opRender();
  if(S.view==="commercial")return pcRender();
  if(S.view==="linkedin")return liRender();
  if(S.view==="forecast")return rfRender();
  if(S.view==="intelligence")return aiRender();
  if(S.view==="executive")return erRender();
  const all=mRows(), searched=all.filter(x=>mSearch(x.c)),v=S.view;
  const direct=all.filter(x=>x.q.route==="direct"&&mProspect(x.c)),partners=all.filter(x=>x.q.route==="partner"&&mProspect(x.c)),research=all.filter(x=>x.q.route==="research"),archive=all.filter(x=>x.q.route==="archive"),quick=direct.filter(x=>x.q.quick);
  const candidates=all.filter(x=>x.q.route==="research"&&x.q.segment==="Non-IT candidate"&&mProspect(x.c));
  const rank=(a,b)=>mProspectRank(a.c,b.c);
  let rows=[],intro="",html="";
  document.getElementById("viewTitle").textContent=M90.titles[v]||"Growth Command Centre";
  document.getElementById("topCounts").textContent=v==="mission"?"Global Oracle account intelligence and commercial entry strategy":v==="today"?"Daily execution and evidence-led discovery":all.length+" accounts · "+candidates.length+" non-IT research candidates · "+direct.length+" qualified direct";
  document.getElementById("viewFilters").innerHTML="";
  if(v==="mission"||v==="today"){
    intro="Global Oracle and NetSuite prospecting. Research candidates remain usable for discovery; eligibility and confirmed opportunities are tracked separately.";
    html=grWorkspace(v)+'<details class="gr-legacy" '+(S.filters.q||document.querySelector(".gr-legacy[open]")?"open":"")+'><summary>Advanced account worklist and filters</summary>';
    const due=followupsDue().filter(mProspect);
    if(due.length)html+='<h2>Follow-ups due</h2><div class="due-list">'+due.slice(0,8).map(c=>'<div class="duerow"><button class="m-name" data-open="'+esc(c.id)+'">'+esc(c.n)+'</button>'+duePill(S.state.companies[c.id].due)+'<span class="due-act">'+esc(S.state.companies[c.id].nextAction)+'</span></div>').join("")+'</div>';
    rows=searched.filter(x=>mPriority(x.c)).sort(rank);
    html+='<h2>Priority calling and discovery list</h2><p class="m-muted">Non-IT SME candidates first; hot/warm describe research momentum, not buying intent. Unknown eligibility is visible, not an obstacle to discovery.</p>';
  }else if(v==="direct"){const searching=!!S.filters.q.trim();intro=searching?"Search across all canonical accounts, including IT partners and archived history. Existing filters still apply; eligibility and outreach safeguards remain unchanged.":"Direct non-IT companies first. Search above to find any company in the complete universe, including partners and archived accounts.";rows=(searching?searched:searched.filter(x=>mProspect(x.c)&&(x.q.route==="direct"||x.q.route==="research"&&x.q.segment==="Non-IT candidate"))).sort(rank);}
  else if(v==="partners"){intro="Secondary route: staff augmentation, small outsourced projects and subcontracting.";rows=searched.filter(x=>mProspect(x.c)&&(x.q.route==="partner"||x.q.route==="research"&&x.q.segment==="IT partnership")).sort(rank);}
  else if(v==="research"){intro="All preserved research candidates, including ambiguous or larger accounts. Verify before commercial commitment.";rows=searched.filter(x=>x.q.route==="research").sort(rank);}
  else if(v==="archive"){intro="Outside active pursuit. Research and CRM history remain available.";rows=searched.filter(x=>x.q.route==="archive").sort(rank);}
  else if(v==="radar"){intro="Confirmed quick wins are separated from promising business signals that still need discovery.";html='<h2>Confirmed quick wins ('+quick.length+')</h2>'+ (quick.length?'<div class="due-list">'+quick.map(({c,q})=>'<div class="duerow"><button class="m-name" data-open="'+esc(c.id)+'">'+esc(c.n)+'</button><span>'+q.score+'/100</span></div>').join("")+'</div>':'<div class="m-empty">No confirmed quick wins yet. Research leads below remain actionable for discovery.</div>')+'<h2>Priority signal-led prospects</h2>';rows=searched.filter(x=>mPriority(x.c)&&!!bsLead(x.c)&&!x.q.quick).sort(rank);}
  else if(v==="actions"){intro="All existing follow-ups are visible, including research and historical accounts. Archived accounts are review-only.";const due=new Set(followupsDue().map(c=>c.id));rows=searched.filter(x=>due.has(x.c.id)).sort((a,b)=>String(S.state.companies[a.c.id].due).localeCompare(String(S.state.companies[b.c.id].due)));}
  else if(v==="signals"){intro="Recorded signals, dates and sources; news is not proof of demand.";rows=searched.filter(x=>mProspect(x.c)&&bsItems(x.c).length).sort(rank);}
  else if(v==="people"){intro="Accounts with existing contact research. Open full profiles to see names, roles and sources.";rows=searched.filter(x=>mProspect(x.c)&&exPeople(x.c).length).sort(rank);}
  if(typeof r2Desk==="function"&&["radar","signals","people","partners"].includes(v))html=r2Desk(v==="partners"?"partner":v)+html;
  if(v==="signals"||v==="radar")html+=bsRadar(all);
  if(v==="direct"&&typeof r3Universe==="function")html=r3Universe("directory")+html;
  if(v==="direct"&&typeof r1Desk==="function")html+=r1Desk("market");
  if(v==="actions"&&typeof r3SalesDesk==="function")html=r3SalesDesk("worklist")+html;
  if(v==="research"&&typeof r1Desk==="function")html+=r1Desk("research");
  if(v==="research"){html+='<h2>Research operations and historical statistics</h2>'+mDashboard(all);    if(v==="research"){
      html+='<div class="m-kpis">'+[["Direct candidates",candidates.length,"direct"],["Qualified direct",direct.length,"direct"],["Quick wins",quick.length,"radar"],["Research required",research.length,"research"],["Partner candidates",all.filter(x=>x.q.segment==="IT partnership"&&mProspect(x.c)).length,"partners"],["Archived",archive.length,"archive"]].map(([l,n,view])=>'<button class="m-kpi" data-mnav="'+view+'"><span>'+l+'</span><strong>'+n+'</strong><small>View list ›</small></button>').join("")+'</div>';
    }
html+='<h2>Research sweep queue — no recorded signals</h2>'+mList(searched.filter(x=>mPriority(x.c)&&!x.c.signals.length).sort(rank).slice(0,15),"research");}if(v==="people"||v==="research")html+=exDesk(all);if(v==="people"&&typeof cvDesk==="function")html=cvDesk()+html;
  const opt=(arr,val,allLabel)=>'<option value="">'+allLabel+'</option>'+arr.map(k=>'<option '+(k===val?"selected":"")+' value="'+esc(k)+'">'+esc(k)+'</option>').join("");
  const fields=[["ind","Industry", [...new Set(rows.map(x=>mBusiness(x.c)))].sort(),"All industries"],["city","City",[...new Set(rows.map(x=>x.c.city))].sort(),"All cities"],["market","Market",ORACLE_POLICY.markets,"All markets"],["size","Size",[...new Set(rows.map(x=>x.q.band))].sort(),"All sizes"],["status","CRM status",STATUSES,"Any status"],["tier","Legacy fit tier",["A","B","WATCH","ARCHIVE"],"Any tier"],["signal","Signals",["Hot","Warm","Any signal","No signal"],"Any signal state"],["focus","Watchlist",["Starred"],"All accounts"],["route","Qualification",["Qualified direct","Qualified partner","Research required","Excluded / archived"],"All qualification states"],["coverage","Legacy coverage categories",["Below 40%","40–69%","70% and above"],"Any coverage"],["ownership","Ownership",["Private","Family-owned","Publicly listed","Government-owned","Unknown"],"Any ownership"],["multi","Multiple locations",["Yes","No","Unknown"],"Any location status"],["growth","Growing business",["Yes","No","Unknown"],"Any growth status"],["executives","Executive coverage",["No names","Names on file","New source reviewed"],"Any executive coverage"]];
  const primary=["ind","city","market","size","status","route"],advanced=fields.filter(([k])=>!primary.includes(k)),filterRow=([k,l,a,p])=>'<label>'+l+'<select id="m-'+k+'">'+opt(a,M90[k],p)+'</select></label>';
  html+='<div class="m-filter-head"><span>Refine account list</span><small>Header search finds any company; these filters refine this worklist</small></div><div class="m-filter">'+fields.filter(([k])=>primary.includes(k)).map(filterRow).join("")+'<label>Sort<select id="m-sort">'+[["priority","Sales priority"],["name","Company A–Z"],["momentum","Legacy momentum"],["fit","Legacy fit"],["signal","Latest signal"],["score","Accessibility score"],["research","Source gaps first"]].map(([k,l])=>'<option value="'+k+'" '+((M90.sort||"priority")===k?"selected":"")+'>'+l+'</option>').join("")+'</select></label><button class="ghost-btn" id="m-reset">Reset filters</button></div><details class="m-advanced" '+(advanced.some(([k])=>M90[k])||document.querySelector(".m-advanced[open]")?"open":"")+'><summary>More filters · '+advanced.filter(([k])=>M90[k]).length+' active</summary><div class="m-filter">'+advanced.map(filterRow).join("")+'</div></details>';
  rows=rows.filter(({c,q})=>(!M90.ind||mBusiness(c)===M90.ind)&&(!M90.city||c.city===M90.city)&&(!M90.market||q.oracle.market===M90.market)&&(!M90.size||q.band===M90.size)&&(!M90.status||statusOf(c)===M90.status)&&(!M90.tier||c.fit.tier===M90.tier)&&(!M90.focus||isStarred(c))&&(!M90.route||mLabel(q)===M90.route)&&(!M90.signal||({"Hot":c.mom.hot,"Warm":c.mom.warm,"Any signal":!!c.signals.length,"No signal":!c.signals.length})[M90.signal]));
  rows=rows.filter(({c})=>{const cov=a360Coverage(c).percent,t=a360Flags(c);return (!M90.coverage||({"Below 40%":cov<40,"40–69%":cov>=40&&cov<70,"70% and above":cov>=70})[M90.coverage])&&(!M90.ownership||t.ownership===M90.ownership)&&(!M90.multi||t.multi===M90.multi)&&(!M90.growth||t.growth===M90.growth);});
  rows=rows.filter(({c})=>{const x=exCoverage(c);return !M90.executives||({"No names":!x.people.length,"Names on file":!!x.people.length,"New source reviewed":!!x.reviewed})[M90.executives];});
  const sorts={research:(a,b)=>a360Coverage(a.c).sourced-a360Coverage(b.c).sourced||rank(a,b),name:(a,b)=>a.c.n.localeCompare(b.c.n),momentum:(a,b)=>b.c.mom.m-a.c.mom.m,fit:(a,b)=>b.c.fit.score-a.c.fit.score,signal:(a,b)=>(b.c.signals[0]?.d||"").localeCompare(a.c.signals[0]?.d||""),score:(a,b)=>b.q.score-a.q.score};if(M90.headerSort){const k=S.sort.key,d=S.sort.dir;rows.sort((a,b)=>{const va=SORTABLE[k](a.c),vb=SORTABLE[k](b.c);return va<vb?-d:va>vb?d:0;});}else if(sorts[M90.sort])rows.sort(sorts[M90.sort]);
  const mode=M90.mode||"list";
  html+='<div class="m-list-head"><b>'+rows.length+' matching accounts</b><div class="m-view-switch">'+["list","table","card"].map(x=>'<button class="ghost-btn '+(mode===x?"m-selected":"")+'" data-mmode="'+x+'">'+x[0].toUpperCase()+x.slice(1)+'</button>').join("")+'</div></div>';
  const root=document.getElementById("viewRoot");
  const growth=v==="mission"||v==="today";const prefix='<div class="m-workspace">'+(growth?"":'<header class="m-heading"><h2>'+esc(M90.titles[v])+'</h2><p>'+esc(intro)+'</p></header>')+html;const suffix=(growth?"</details>":"")+"</div>";
  if(mode==="table"){
    renderTable(rows.map(x=>x.c),prefix,suffix,true);
  }else {
    const content=mode==="card"?'<div class="m-cards">'+rows.slice(0,S.tableLimit).map(({c,q},i)=>'<div class="m-card-shell"><div class="m-card-top"><input type="checkbox" class="cmp-pick" data-cmpsel="'+esc(c.id)+'" '+(S.sel.has(c.id)?"checked":"")+'><span>'+esc(mLabel(q))+' · '+q.score+'/100 accessibility</span><button class="star-btn '+(isStarred(c)?"on":"")+'" data-star="'+esc(c.id)+'">★</button></div>'+todayCard(c,i+1)+'</div>').join("")+'</div>'+mMore(rows.length)+(!rows.length?'<div class="m-empty">No matching records. Change filters or review the Research Centre.</div>':''):mList(rows,v);
    root.innerHTML=prefix+mBulk()+content+suffix;
  }
  if(v==="research")liveWire();
  document.getElementById("sideStats").innerHTML='<div class="m-side-summary">'+all.length+' preserved records<br>'+direct.length+' qualified direct · '+research.length+' research required<br>★ '+starCount()+' focus accounts<br>SME seed bands: '+all.filter(x=>["100-500","500-1000","<100"].includes(x.c.size)).length+' / 1400 research target<br>1,000–5,000: '+all.filter(x=>x.c.size==="1000-5000").length+' · 5,000+: '+all.filter(x=>x.c.size==="5000+").length+'</div>';
}
document.addEventListener("click",e=>{const t=e.target.closest("[data-mnav],[data-mmode],#m-reset,[data-mmore],#mq-save,#m-menu");if(!t)return;if(t.id==="mq-save")return mSave();if(t.dataset.mmode){M90.mode=t.dataset.mmode;S.tableLimit=60;return render();}if(t.id==="m-reset"){M90.headerSort=false;for(const k of ["ind","city","market","size","status","tier","signal","focus","route","sort","coverage","ownership","multi","growth","executives"])M90[k]="";clearGlobalSearch();S.tableLimit=60;return render();}if(t.dataset.mmore){S.tableLimit+=60;return render();}if(t.id==="m-menu"){const open=document.getElementById("app").classList.toggle("m-sidebar-open");t.setAttribute("aria-expanded",String(open));return;}if(t.dataset.mnav)mNav(t.dataset.mnav);});
document.addEventListener("change",e=>{const k={"m-ind":"ind","m-city":"city","m-market":"market","m-size":"size","m-status":"status","m-tier":"tier","m-signal":"signal","m-focus":"focus","m-route":"route","m-sort":"sort","m-coverage":"coverage","m-ownership":"ownership","m-multi":"multi","m-growth":"growth","m-executives":"executives"}[e.target.id];if(k){M90[k]=e.target.value;if(k==="sort")M90.headerSort=false;S.tableLimit=60;render();}});



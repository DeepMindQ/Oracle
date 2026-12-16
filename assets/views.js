/* UAE Signal Desk — views: Today, Table, Pipeline */
"use strict";

function tierBadge(t){ return `<span class="badge tier-${t}">TIER ${t}</span>`; }
function segBadge(s){ return `<span class="badge segtag">${s==="ICP"?"ICP · full-service":"STAFFING · manpower"}</span>`; }
function statusPill(st){ return `<span class="status-pill st-${esc(st)}">${esc(st)}</span>`; }
function hotBadge(){ return `<span class="badge hotdot">HOT</span>`; }

function sweepAgeLabel(c){
  if(!c.signals.length) return null;
  const age = c.mom.latestAge;
  if(age===null) return null;
  return age===0 ? "today" : age<30 ? `${age}d ago` : age<365 ? `${Math.round(age/30)}mo ago` : `${Math.round(age/365)}yr ago`;
}

/* ---------- EmphoraSoft flavour chips ---------- */
function flChips(fl, max, markLead){
  return fl.slice(0, max||3).map((f,i)=>
    `<span class="fl-chip ${f.key.toLowerCase()}${markLead&&i<2?" lead":""}" title="${esc(f.why)}">${esc(f.label)}</span>`
  ).join("");
}

/* ---------- filter bars ---------- */
function chipRow(options, cur){
  return options.map(o=>`<button class="chip ${o.k===cur?"on":""}" data-f="${o.f}" data-v="${o.k}">${o.label}${o.n!=null?`<span class="n">${o.n}</span>`:""}</button>`).join("");
}
function countFor(f,v){ return S.companies.filter(c=> f==="ind"?c.ind===v : f==="seg"?c.seg===v : f==="tier"?c.fit.tier===v : f==="status"?(v==="none"?!crmHas(c):statusOf(c)===v) : f==="city"?c.city===v : f==="signal"?(v==="hot"?c.mom.hot:v==="warm"?c.mom.warm:!!c.signals.length) : f==="focus"?isStarred(c):true).length; }

function renderFilters(){
  const root = document.getElementById("viewFilters");
  const f = S.filters;
  if(S.view==="pipeline"){
    root.innerHTML = `<div class="filter-bar">${chipRow([{k:"all",label:"All",f:"seg"},{k:"ICP",label:"ICP",f:"seg"},{k:"STAFFING",label:"Staffing",f:"seg"}], f.seg)}</div>`;
    return;
  }
  const focusChips = chipRow([{k:"all",label:"All",f:"focus"},{k:"focus",label:"★ Focus",f:"focus",n:starCount()}], f.focus);
  if(S.view==="match"){
    root.innerHTML = `<div class="filter-bar">
      ${chipRow([{k:"all",label:"All",f:"seg"},{k:"ICP",label:"ICP · full-service",f:"seg"},{k:"STAFFING",label:"Staffing",f:"seg"}], f.seg)}
      <div class="fdiv"></div>
      ${chipRow([{k:"all",label:"Any tier",f:"tier"},{k:"A",label:"A",f:"tier"},{k:"B",label:"B",f:"tier"},{k:"WATCH",label:"Watch",f:"tier"}], f.tier)}
      <div class="fdiv"></div>
      ${focusChips}
    </div>`;
    return;
  }
  if(S.view==="today"){
    root.innerHTML = `<div class="filter-bar">
      ${chipRow([{k:"all",label:"All",f:"seg"},{k:"ICP",label:"ICP · full-service",f:"seg"},{k:"STAFFING",label:"Staffing",f:"seg"}], f.seg)}
      <div class="fdiv"></div>
      ${chipRow([{k:"all",label:"Any tier",f:"tier"},{k:"A",label:"A",f:"tier"},{k:"B",label:"B",f:"tier"},{k:"WATCH",label:"Watch",f:"tier"}], f.tier)}
      <div class="fdiv"></div>
      ${focusChips}
    </div>`;
    return;
  }
  const inds = Object.entries(INDUSTRIES).map(([k,v])=>({k,label:v.label}));
  root.innerHTML = `<div class="filter-bar">
    ${chipRow([{k:"all",label:"All industries",f:"ind",n:S.companies.length}, ...inds.map(i=>({...i,f:"ind",n:countFor("ind",i.k)}))], f.ind)}
    <div class="fdiv"></div>
    ${chipRow([{k:"all",label:"Both segments",f:"seg"},{k:"ICP",label:"ICP",f:"seg"},{k:"STAFFING",label:"Staffing",f:"seg"}], f.seg)}
    <div class="fdiv"></div>
    ${chipRow([{k:"all",label:"Any tier",f:"tier"},{k:"A",label:"A",f:"tier"},{k:"B",label:"B",f:"tier"},{k:"WATCH",label:"Watch",f:"tier"},{k:"ARCHIVE",label:"Archive",f:"tier"}], f.tier)}
    <div class="fdiv"></div>
    ${focusChips}
    <select class="fsel" id="fsSize">
      ${[["all","Any size"],["sub1000","Under 1,000 staff"],["1000-5000","1,000–5,000"],["5000+","5,000+"]].map(([k,l])=>`<option value="${k}" ${f.sizeband===k?"selected":""}>${l}</option>`).join("")}
    </select>
    <select class="fsel" id="fsStatus">
      ${["all","New","Contacted","Replied","Meeting","Pilot","Client","Disqualified","none"].map(k=>`<option value="${k}" ${f.status===k?"selected":""}>${k==="all"?"Any status":k==="none"?"Untouched":"Status: "+k}</option>`).join("")}
    </select>
    <select class="fsel" id="fsSignal">
      ${[["all","Any signal"],["hot","Has hot signal"],["warm","Hot or warm"],["anysig","Has any signal"]].map(([k,l])=>`<option value="${k}" ${f.signal===k?"selected":""}>${l}</option>`).join("")}
    </select>
    <select class="fsel" id="fsCity">
      ${["all",...new Set(S.companies.map(c=>c.city))].map(k=>`<option value="${k}" ${f.city===k?"selected":""}>${k==="all"?"Any city":k}</option>`).join("")}
    </select>
  </div>`;
}

/* ---------- shared header stats ---------- */
function renderStats(){
  const total = S.companies.length;
  const hot = S.companies.filter(c=>c.mom.hot).length;
  const warm = S.companies.filter(c=>c.mom.warm && !c.mom.hot).length;
  const pipe = S.companies.filter(c=>statusOf(c)!=="New" && statusOf(c)!=="Disqualified").length;
  const val = Object.values(S.state.companies).reduce((a,x)=>a+(+x.value||0),0);
  const sizeCount = band => S.companies.filter(c=>band==="sub1000" ? ["<100","100-500","500-1000"].includes(c.size) : c.size===band).length;
  const pc = (n,tgt) => Math.min(100, Math.round(n/tgt*100));
  document.getElementById("sideStats").innerHTML = `
    <div class="stat"><span>Companies</span><b>${total}</b></div>
    <div class="stat hot"><span>Hot</span><b>${hot}</b></div>
    <div class="stat warm"><span>Warm</span><b>${warm}</b></div>
    <div class="stat"><span>★ Focus list</span><b>${starCount()}</b></div>
    <div class="stat"><span>In pipeline</span><b>${pipe}</b></div>
    <div class="stat"><span>Pipeline value</span><b>${val? "AED "+Intl.NumberFormat("en",{notation:"compact"}).format(val):"—"}</b></div>
    <div class="microlab" style="margin-top:6px">GROWTH TRACKER</div>
    <div class="growrow"><div class="gl"><span>Under 1,000 staff</span><b>${sizeCount("sub1000")} / 800</b></div><div class="gb"><div style="width:${pc(sizeCount("sub1000"),800)}%"></div></div></div>
    <div class="growrow"><div class="gl"><span>1,000–5,000</span><b>${sizeCount("1000-5000")} / 500</b></div><div class="gb"><div style="width:${pc(sizeCount("1000-5000"),500)}%"></div></div></div>
    <div class="growrow"><div class="gl"><span>5,000+ (nurture)</span><b>${sizeCount("5000+")}</b></div></div>`;
  const title = M90.titles[S.view];
  document.getElementById("viewTitle").textContent = title;
  document.getElementById("topCounts").textContent = `${total} companies · ${hot} hot · ${warm} warm · ${pipe} in pipeline`;
  const m = window.SEED_META||{};
  const bd = m.buildDate ? new Date(m.buildDate+"T00:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}) : "—";
  document.getElementById("seedLine").innerHTML = `Data v${m.version||"2"} · <b>${m.total||total} companies</b> · ${m.signals||0} signals · updated ${bd}`;
  const vp = document.getElementById("verPill");
  if(vp){ vp.textContent = "v" + M90.version; vp.title = `Release loaded · data pack updated ${bd}`; }
}

/* ---------- Today ---------- */
function todayCard(c, rank){
  const latest = c.signals[0];
  const offers = offersFor(c);
  const pitch = pitchAreas(c);
  const seg = personasFor(c);
  const age = sweepAgeLabel(c);
  const fresh = c.mom.latestAge!=null && c.mom.latestAge<=3;
  return `<article class="tcard ${c.mom.hot?"hotcard":""}" data-id="${c.id}">
    <div class="rank">${rank}</div>
    <div class="tmain">
      <div class="trow1">
        <span class="cname" data-open="${c.id}">${esc(c.n)}</span>
        ${tierBadge(c.fit.tier)} ${c.mom.hot?hotBadge():""} ${fresh?`<span class="badge newdot">NEW</span>`:""} ${segBadge(c.seg)}
        <span class="metatag">${esc(c.city)} · ${esc(SIZE_LABEL[c.size])}</span>
        ${statusOf(c)!=="New"?statusPill(statusOf(c)):""}
      </div>
      ${latest?`<div class="sig-row"><span class="whynow">WHY NOW</span><div><a href="${esc(latest.u)}" target="_blank" rel="noopener">${esc(latest.h)}</a></div><span class="sig-meta">${SIGNAL_LABEL[latest.type]||latest.type} · ${esc(latest.s)} · ${age}</span></div>`
        :`<div class="sig-row nosig"><span class="whynow dim">WHY NOW</span><div>No fresh signal yet — profile built from public data. Check their LinkedIn posts & job boards before calling.</div></div>`}
      <div class="offer-row">
        <span class="microlab">POSSIBLE ENTRY</span>
        ${offers.map(o=>`<span class="offer-chip">${esc(o.label)}</span>`).join("")}
        <span class="microlab">LEGACY IDEAS</span>
        ${flChips(flavoursFor(c), 3, true)}
        <span class="microlab">WHO</span>
        ${pitch.slice(0,2).map(p=>`<span class="persona-chip" data-open="${c.id}" title="${esc(p.w)}">${esc(p.t)}</span>`).join("")}
        <button class="persona-chip more" data-open="${c.id}">${seg.length} targets · ${pitch.length} pitches →</button>
      </div>
    </div>
    <div class="tactions">
      <button class="act primary" data-open="${c.id}">Open profile</button>
      <button class="act" data-log="${c.id}">Log outcome</button>
      <a class="act" href="${liPeople(c, personasFor(c)[0].titles)}" target="_blank" rel="noopener" style="text-decoration:none;display:block">Find ${esc(seg[0].role.split(" / ")[0])}</a>
    </div>
  </article>`;
}

function callsToday(){
  const d = todayStr();
  let n = 0;
  for(const rec of Object.values(S.state.companies))
    n += (rec.activity||[]).filter(a=>{const t=Date.parse(a.d);return Number.isFinite(t)&&new Date(t+4*3600000).toISOString().slice(0,10)===d;}).length;
  return n;
}

/* ---------- live wire (in-browser fetch, falls back to last sweep) ---------- */
let LW_ITEMS = null, LW_AT = 0;
function sweptLabel(){
  const m = window.SEED_META||{};
  if(!m.builtAt) return "data " + (m.buildDate||"");
  const mins = Math.max(0, Math.round((Date.now() - new Date(m.builtAt).getTime())/60000));
  return mins < 90 ? `swept ${mins}m ago` : mins < 2880 ? `swept ${Math.round(mins/60)}h ago` : `swept ${Math.round(mins/1440)}d ago`;
}
async function liveWire(){
  const el = document.getElementById("livewire"); if(!el) return;
  const render = items => {
    el.innerHTML = `<span class="lw-tag">LIVE</span>` +
      items.slice(0,8).map(i=>`<a href="${esc(i.u)}" target="_blank" rel="noopener">${esc(i.h)}</a>`).join("") +
      `<span class="lw-src">Google News · just now</span>`;
  };
  if(LW_ITEMS && Date.now()-LW_AT < 240000){ render(LW_ITEMS); return; }
  const qs = 'UAE (logistics OR manufacturing OR retail OR construction OR distribution OR hospitality OR warehouse OR expansion OR "digital transformation") when:2d';
  const feed = "https://news.google.com/rss/search?q=" + encodeURIComponent(qs) + "&hl=en&gl=AE&ceid=AE:en";
  const clean = s => (s||"").replace(/\s+-\s+[^-]{3,40}$/,"").trim().slice(0,64);
  const items = await rssViaProxies(feed, 10);
  if(items && items.length){
    const got = items.map(i=>({h:clean(i.h), u:i.u})).filter(x=>x.h && /^https?:\/\//i.test(x.u||""));
    if(got.length){ LW_ITEMS = got; LW_AT = Date.now(); render(got); return; }
  }
  el.innerHTML = `<span class="lw-tag dim">LIVE</span><span class="lw-src">wire unavailable — showing last sweep</span>`;
}

/* ---------- charts (item 4 — pure inline SVG/HTML, no external lib) ---------- */
function trendData(){
  const buckets = [];
  for(let i=29;i>=0;i--){ const dt = new Date(Date.now()-i*864e5); buckets.push({d:dt.toISOString().slice(0,10), n:0}); }
  const idx = Object.fromEntries(buckets.map((b,i)=>[b.d,i]));
  for(const c of S.companies) for(const s of c.signals){ const i = idx[s.d]; if(i!=null) buckets[i].n++; }
  return buckets;
}
function trendSVG(buckets){
  const W=560, H=120, P=8;
  const max = Math.max(1, ...buckets.map(b=>b.n));
  const x = i => P + i/(buckets.length-1)*(W-P*2);
  const y = n => H-18 - (n/max)*(H-40);
  const pts = buckets.map((b,i)=>`${x(i).toFixed(1)},${y(b.n).toFixed(1)}`).join(" ");
  const area = `${P},${H-18} ${pts} ${W-P},${H-18}`;
  const peak = buckets.reduce((a,b)=>b.n>a.n?b:a, buckets[0]);
  const peakI = buckets.indexOf(peak);
  const lbl = d => new Date(d+"T00:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short"});
  return `<svg class="trend-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <polygon points="${area}" fill="rgba(13,148,136,.12)"/>
    <polyline points="${pts}" fill="none" stroke="#0d9488" stroke-width="2" stroke-linejoin="round"/>
    ${buckets.map((b,i)=> b.n>0 ? `<circle cx="${x(i).toFixed(1)}" cy="${y(b.n).toFixed(1)}" r="2.4" fill="#0d9488"/>` : "").join("")}
    ${peak.n>0 ? `<circle cx="${x(peakI).toFixed(1)}" cy="${y(peak.n).toFixed(1)}" r="3.5" fill="#d20000"/><text x="${Math.min(x(peakI),W-60).toFixed(1)}" y="${Math.max(12,y(peak.n)-8).toFixed(1)}" font-size="10" font-weight="700" fill="#d20000">peak ${peak.n} · ${lbl(peak.d)}</text>` : ""}
    <text x="${P}" y="${H-4}" font-size="9" fill="#94a3b8">${lbl(buckets[0].d)}</text>
    <text x="${W-P}" y="${H-4}" font-size="9" fill="#94a3b8" text-anchor="end">${lbl(buckets[buckets.length-1].d)} · today</text>
  </svg>`;
}
function barRows(rows, max, hot){
  const top = max || Math.max(1, ...rows.map(r=>r.n));
  return rows.map(r=>`<div class="bar-row">
    <span class="bar-label" title="${esc(r.label)}">${esc(r.label)}</span>
    <div class="bar-track"><div class="bar-fill ${hot?"hot":""}" style="width:${Math.round(r.n/top*100)}%"></div></div>
    <span class="bar-n">${r.n}</span>
  </div>`).join("");
}
function industrySignalRows(){
  const cnt = {};
  for(const c of S.companies) for(const s of c.signals) cnt[c.ind]=(cnt[c.ind]||0)+1;
  return Object.entries(cnt).map(([k,n])=>({k,label:INDUSTRIES[k].label,n})).sort((a,b)=>b.n-a.n).slice(0,8);
}
function flavourCoverageRows(){
  const list = S.companies.filter(c=>mProspect(c)).sort((a,b)=>b.mom.m-a.mom.m).slice(0,30);
  const cnt = {};
  for(const c of list) for(const f of flavoursFor(c).slice(0,2)) cnt[f.key]=(cnt[f.key]||0)+1;
  return Object.keys(FLAVOURS).map(k=>({key:k,label:FLAVOURS[k].label,n:cnt[k]||0})).sort((a,b)=>b.n-a.n);
}
function funnelRows(){
  const stages = PIPE_STAGES.concat(["Disqualified"]);
  const visible=filtered();
  return stages.map(st=>({label:st, n:visible.filter(c=>statusOf(c)===st).length,
    val:visible.filter(c=>statusOf(c)===st).reduce((a,c)=>a+(+(S.state.companies[c.id]&&S.state.companies[c.id].value)||0),0)}));
}

function renderToday(){
  let list = filtered();
  const hot = list.filter(c=>statusOf(c)!=="Disqualified").sort((a,b)=>b.mom.m-a.mom.m).slice(0,25);
  const sweepQueue = list.filter(c=>!c.signals.length && c.fit.score>=50 && !["Client","Disqualified"].includes(statusOf(c)))
    .sort((a,b)=>b.fit.score-a.fit.score).slice(0,15);
  const new14 = S.companies.filter(c=>c.mom.latestAge!=null && c.mom.latestAge<=14).length;
  const hotAll = S.companies.filter(c=>c.mom.hot).length;
  const strip = `<div class="deskstrip">
    <span class="ds-date">${today().toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"}).toUpperCase()}</span>
    <span class="ds-item"><b>${hotAll}</b> hot</span>
    <span class="ds-item"><b>${new14}</b> signalled in 14d</span>
    <span class="ds-item"><b>${callsToday()}</b> logged today</span>
    <span class="ds-sweep">${sweptLabel()} · auto every 3h</span>
  </div>`;
  let html = `<div class="livewire" id="livewire"><span class="lw-tag dim">LIVE</span><span class="lw-src">connecting…</span></div>` + strip;
  const nNew = newSignalCount();
  if(nNew) html += `<div class="alert-strip"><b>${nNew}</b> new signal${nNew>1?"s":""} across ${newSignalCompanies().length} account${newSignalCompanies().length>1?"s":""} since your last visit <button class="act" data-mkseen="1">Mark all seen</button></div>`;
  const sigTot = S.companies.reduce((a,c)=>a+c.signals.length,0);
  html += `<div class="dash-grid">
    <div class="chart-card"><div class="chart-title">Signal flow — last 30 days <span class="val">${sigTot} signals on file</span></div>${trendSVG(trendData())}</div>
    <div class="chart-card"><div class="chart-title">Signals by industry <span class="val">top 8 of ${Object.keys(INDUSTRIES).length}</span></div>${barRows(industrySignalRows())}</div>
  </div>`;
  const due = followupsDue().filter(c=>!S.filters.seg||S.filters.seg==="all"?true:c.seg===S.filters.seg);
  if(due.length){
    html += `<div class="sec-head"><div class="sec-title">Follow-ups due <span class="badge due-pill today">${due.length}</span></div><div class="sec-hint">from your pipeline next-actions — set due dates in any profile</div></div>`;
    html += `<div class="due-list">${due.slice(0,8).map(c=>{
      const rec = S.state.companies[c.id]||{};
      return `<div class="duerow">
        <span class="cname" data-open="${c.id}">${esc(c.n)}</span>
        ${duePill(rec.due)}
        <span class="due-act">${esc(rec.nextAction||"")}</span>
        <button class="act" data-open="${c.id}">Open</button>
      </div>`;
    }).join("")}</div>`;
  }
  html += `<div class="sec-head"><div class="sec-title">Priority calls — ranked by momentum</div><div class="sec-hint">fit × signal recency · top 25 of ${list.length}</div></div>`;
  html += hot.map((c,i)=>todayCard(c,i+1)).join("") || `<div class="empty">No companies match the current filters.</div>`;
  if(sweepQueue.length){
    html += `<div class="sec-head"><div class="sec-title">Sweep queue — high fit, no fresh signal</div><div class="sec-hint">ask for a live sweep before calling these</div></div>`;
    html += sweepQueue.map((c,i)=>todayCard(c,i+1)).join("");
  }
  document.getElementById("viewRoot").innerHTML = html;
  liveWire();
}

/* ---------- Table ---------- */
const SORTABLE = {
  momentum: c=>c.mom.m, fit: c=>c.fit.score, name: c=>c.n.toLowerCase(),
  industry: c=>INDUSTRIES[c.ind].label, city: c=>c.city, size: c=>SIZES.indexOf(c.size),
  status: c=>statusOf(c), signal: c=>c.mom.latestAge==null?9999:c.mom.latestAge,
};
function renderTable(input=null,prefix="",suffix="",keepOrder=false){
  let list = (input||filtered()).slice().sort((a,b)=>{
    if(keepOrder)return 0;
    const k = S.sort.key, d = S.sort.dir;
    const va = SORTABLE[k](a), vb = SORTABLE[k](b);
    return va<vb?-d:va>vb?d:0;
  });
  const shown = list.slice(0, S.tableLimit);
  const arrow = k => S.sort.key===k ? `<span class="arrow">${S.sort.dir<0?"▼":"▲"}</span>` : "";
  let html = prefix;
  if(S.sel.size){
    html += `<div class="bulkbar"><b>${S.sel.size}</b> selected
      <select id="bulkStatus">${["New","Contacted","Replied","Meeting","Pilot","Client","Disqualified"].map(s=>`<option>${s}</option>`).join("")}</select>
      <button class="act" data-bulk="status">Set status</button>
      <button class="act" data-bulk="star">★ Star</button>
      <button class="act" data-bulk="unstar">Unstar</button>
      <button class="act" data-bulk="compare">Compare</button>
      <button class="ghost-btn" data-bulk="clear" style="border-color:#475569;color:#94a3b8">Clear</button>
    </div>`;
  }
  html += `<div class="account-table-scroll" role="region" aria-label="Company records" tabindex="0"><table class="ctable"><thead><tr>
    <th style="width:26px"></th>
    <th data-sort="momentum">Legacy rank${arrow("momentum")}</th>
    <th data-sort="name">Company${arrow("name")}</th>
    <th data-sort="industry">Industry${arrow("industry")}</th>
    <th data-sort="fit">Fit${arrow("fit")}</th>
    <th data-sort="size">Size${arrow("size")}</th>
    <th data-sort="city">City${arrow("city")}</th>
    <th>Research</th><th>Signal</th>
    <th data-sort="status">Status${arrow("status")}</th>
  </tr></thead><tbody>`;
  for(const c of shown){
    const latest = c.signals[0];
    const unseen = c.signals.some(isNewSignal);
    html += `<tr data-open="${c.id}">
      <td class="num"><input type="checkbox" class="cmp-pick" data-cmpsel="${c.id}" ${S.sel.has(c.id)?"checked":""} title="Select for compare/bulk"></td>
      <td class="num"><b>${c.mom.m}</b>${c.mom.hot?' <span class="badge hotdot">HOT</span>':c.mom.warm?' <span class="warm-dot" title="warm">●</span>':""}</td>
      <td><span class="cname">${esc(c.n)}</span>${unseen?' <span class="badge newdot">NEW</span>':""} <button class="star-btn ${isStarred(c)?"on":""}" data-star="${c.id}" title="Toggle watchlist (Focus list)">★</button><div class="metatag">${esc(c.sub)}</div></td>
      <td>${esc(mBusiness(c))}<div class="metatag">${esc(mLabel(mQ(c)))} · access ${mQ(c).score}/100</div></td>
      <td class="num">${c.fit.score} ${tierBadge(c.fit.tier)}</td>
      <td>${esc(SIZE_LABEL[c.size])}</td>
      <td>${esc(c.city)}</td>
      <td><span class="source-count">${a360Coverage(c).sourced}/14 sourced</span></td>
      <td>${latest?`<span style="color:var(--hot)">${esc(SIGNAL_LABEL[latest.type]||latest.type)}</span> <span class="metatag">· ${sweepAgeLabel(c)||""}</span>`:"—"}</td>
      <td>${statusPill(statusOf(c))}</td>
    </tr>`;
  }
  html += "</tbody></table></div>";
  html += `<p class="table-result-note">Showing ${shown.length} of ${list.length} matching accounts · source coverage is not commercial qualification.</p>`;
  if(list.length>S.tableLimit) html += `<button class="ghost-btn showmore" id="showMore">Show ${Math.min(60,list.length-S.tableLimit)} more (${list.length-S.tableLimit} left)</button>`;
  document.getElementById("viewRoot").innerHTML = html+suffix;
}

/* ---------- Pipeline ---------- */
function commercialNav(active){return '<nav class="commercial-nav" aria-label="Commercial workspaces">'+[["pipeline","Pipeline"],["opportunities","Opportunities & presales"],["commercial","Proposals & collections"],["forecast","Forecast & analytics"],["executive","Commercial reporting"]].map(([k,l])=>'<button type="button" class="act '+(k===active?'commercial-current':'')+'" data-mnav="'+k+'" '+(k===active?'aria-current="page"':'')+'>'+esc(l)+'</button>').join("")+'</nav>';}
function renderPipeline(){
  let list = filtered();
  const stages = PIPE_STAGES.concat(["Disqualified"]);
  const cols = stages.map(st=>{
    const cards = list.filter(c=>statusOf(c)===st);
    const nextIdx = PIPE_STAGES.indexOf(st);
    const next = PIPE_STAGES[nextIdx+1];
    const val = cards.reduce((a,c)=>a+(+(S.state.companies[c.id]&&S.state.companies[c.id].value)||0),0);
    return `<div class="kcol" data-stage="${st}">
      <div class="kcol-head"><span>${esc(st)}</span><span class="cnt">${cards.length}${val?" · AED "+Intl.NumberFormat("en",{notation:"compact"}).format(val):""}</span></div>
      <div class="kcol-body">
        ${cards.slice(0,40).map(c=>{
          const rec = S.state.companies[c.id] || {};
          const ageDays = rec.firstStageAt ? Math.floor((today()-new Date(rec.firstStageAt))/864e5) : null;
          return `<div class="kcard" data-id="${c.id}">
            <div class="kn" data-open="${c.id}">${esc(c.n)}</div>
            <div class="kmeta">${tierBadge(c.fit.tier)} <span style="margin-left:4px">${esc(offersFor(c)[0]?offersFor(c)[0].label:"")}</span></div>
            ${rec.value?`<div class="kmeta">Value <span class="kval">AED ${Intl.NumberFormat("en").format(rec.value)}</span></div>`:""}
            ${ageDays!=null?`<div class="kmeta">${ageDays}d in stage</div>`:""}
            ${rec.nextAction?`<div class="k-next"><b>Next:</b> ${esc(rec.nextAction)}${rec.due?` · ${duePill(rec.due)}`:""}</div>`:""}
            ${next&&mProspect(c)?`<button class="kbtn" data-advance="${c.id}" data-next="${next}">Move to ${next} →</button>`:""}
          </div>`;
        }).join("")}
        ${!cards.length?`<div class="kempty">No companies here yet</div>`:cards.length>40?`<div class="kempty">Showing 40 of ${cards.length} · use existing search and filters to narrow.</div>`:""}
      </div>
    </div>`;
  }).join("");
  document.getElementById("viewRoot").innerHTML = `${commercialNav("pipeline")}<div class="chart-card" style="margin-bottom:12px"><div class="chart-title">Pipeline funnel — companies per stage <span class="val">move deals with the buttons on each card</span></div>${barRows(funnelRows(), Math.max(1,...funnelRows().map(r=>r.n)))}</div><div class="khint">Research prospects and existing CRM history are shown. CRM stage records activity, not confirmed qualification. Archived accounts are review-only. Columns scroll horizontally if narrow.</div><div class="kanban">${cols}</div>`;
}

/* ---------- EmphoraSoft Match Board ---------- */
function renderMatch(){
  const list = filtered().filter(c=>statusOf(c)!=="Disqualified")
    .sort((a,b)=>b.mom.m-a.mom.m).slice(0,30);
  const legend = Object.entries(FLAVOURS).map(([k,f])=>
    `<div class="legend-item"><span class="fl-chip ${k.toLowerCase()}">${esc(f.label)}</span><span class="legend-txt">${esc(f.oracleIntel)}</span></div>`
  ).join("");
  let html = `<div class="match-legend">
    <div class="legend-title">EmphoraSoft's six flavours — what we sell</div>
    ${legend}
  </div>`;
  const cov = flavourCoverageRows();
  html += `<div class="chart-card cov" style="margin-bottom:12px"><div class="chart-title">Lead-flavour coverage — what we'd pitch first across the top 30 accounts <span class="val">solid chips = lead flavour</span></div>${barRows(cov, cov[0] ? cov[0].n : 1, true)}</div>`;
  html += `<table class="mboard"><thead><tr>
    <th class="num">#</th><th>Client</th><th>Why now</th><th>Matching flavours</th><th>First move</th><th class="num">Fit</th>
  </tr></thead><tbody>`;
  for(const c of list){
    const fl = flavoursFor(c);
    const offers = offersFor(c);
    const latest = c.signals[0];
    html += `<tr data-open="${c.id}">
      <td class="num"><b>${c.mom.m}</b>${c.mom.hot?' <span class="badge hotdot">HOT</span>':""}</td>
      <td><span class="cname">${esc(c.n)}</span><div class="metatag">${esc(INDUSTRIES[c.ind].label)} · ${esc(c.city)}</div></td>
      <td class="why-cell">${latest?`<a href="${esc(latest.u)}" target="_blank" rel="noopener">${esc(latest.h.length>86?latest.h.slice(0,84)+"…":latest.h)}</a><div class="metatag">${SIGNAL_LABEL[latest.type]||latest.type}</div>`:`<span class="dim-note">no fresh signal — profile-fit only</span>`}</td>
      <td>${flChips(fl, 5, true)}${fl.length>5?`<span class="fl-more">+${fl.length-5}</span>`:""}</td>
      <td><b>${esc(offers[0]?offers[0].label:"")}</b><div class="metatag">${esc(fl[0]?fl[0].pitch:"")}</div></td>
      <td class="num">${c.fit.score} ${tierBadge(c.fit.tier)}</td>
    </tr>`;
  }
  html += `</tbody></table>`;
  html += `<div class="match-hint">Top 30 by momentum (fit × signal recency)${filtered().filter(c=>statusOf(c)!=="Disqualified").length>30?` · ${filtered().filter(c=>statusOf(c)!=="Disqualified").length-30} more behind the filters — narrow with the chips above. `:" · "}Solid chips = lead with these two flavours. Click any row for the full client brief.</div>`;
  document.getElementById("viewRoot").innerHTML = html;
}

/* ---------- dispatcher ---------- */
function render(){
  if(!["table","pipeline","match"].includes(S.view)){ document.getElementById("verPill").textContent="v"+M90.version; return mRender(); }
  renderStats();
  renderFilters();
  if(S.view==="today") renderToday();
  else if(S.view==="match") renderMatch();
  else if(S.view==="table") renderTable();
  else renderPipeline();
}

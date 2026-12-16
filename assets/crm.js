/* UAE Signal Desk — CRM: drawer, logging, import/export, wiring */
"use strict";

/* global error surface: visible recovery instead of silent breakage */
window.addEventListener("error", ev => {
  const old = document.getElementById("jsErr"); if(old) old.remove();
  const d = document.createElement("div");
  d.id = "jsErr";
  d.style.cssText = "position:fixed;bottom:0;left:0;right:0;z-index:999;background:#7f1d1d;color:#fff;font:500 11px ui-monospace,monospace;padding:6px 10px;display:flex;gap:10px;align-items:center";
  d.innerHTML = `<span>UI error: ${String((ev&&ev.message)||"unknown").slice(0,140)}</span>` +
    `<button id="jsErrReset" style="font:inherit;color:#fff;background:#dc2626;border:0;border-radius:4px;padding:2px 8px;cursor:pointer">Reload application</button>`;
  document.body.appendChild(d);
  document.getElementById("jsErrReset").onclick = () => { if(!window.confirm("Reload application without clearing saved CRM or browser backup? Unsaved form text may be lost."))return;location.reload(); };
});

/* ---------- drawer ---------- */
/* Shared account working brief: existing evidence and recorded next actions only. */
/* Presentation-only shortcuts to the existing engagement workflows. */
function drEngagementActions(c){
 const eligible=fsEligible(c),plan=eligible&&riEligible(c)?riPlan(c):null,id=esc(c.id);
 return '<div class="dr-engage-actions" aria-label="Account engagement actions">'+(eligible?'<button class="act primary" type="button" '+(plan?'data-ri-prepare':'data-os-open')+'="'+id+'">Prepare outreach</button><button class="act" type="button" data-mt-open="'+id+'">Prepare meeting</button><button class="act" type="button" data-fs-open="'+id+'">Plan visit</button><button class="act" type="button" data-log="'+id+'">Log actual outcome</button>':'<span class="m-muted">Research / history only.</span>')+'<button class="act" type="button" data-dr-jump="followup">Follow-up</button><button class="act" type="button" data-dr-jump="activity">Activity</button></div>';
}
function engagementContext(c,active){
 if(!c)return "";
 const id=esc(c.id),rec=S.state.companies[c.id]||{},p=riEligible(c)?riPlan(c):null;
 return '<section class="eng-context" aria-label="Selected account context"><div><span class="dr-kicker">SELECTED ACCOUNT</span><h3>'+esc(c.n)+'</h3><p>'+esc(mLabel(mQ(c)))+' · '+esc(c.city||"UAE")+' · '+esc(statusOf(c))+'</p>'+(p?'<p><b>Discovery:</b> '+esc(p.entry)+' <a href="'+esc(bsURL(p.source))+'" target="_blank" rel="noopener">Evidence ↗</a></p>':'')+(rec.nextAction?'<p><b>Recorded next action:</b> '+esc(rec.nextAction)+(rec.due?' · '+esc(rec.due):'')+'</p>':'')+'</div><div class="eng-context-actions"><button class="act" data-open="'+id+'">Account profile</button><button class="act" data-dr-prep="'+id+'">Call prep</button>'+(fsEligible(c)?(active!=="outreach"?'<button class="act" data-os-open="'+id+'">Outreach</button>':'')+(active!=="meetings"?'<button class="act" data-mt-open="'+id+'">Meeting</button>':'')+(active!=="field"?'<button class="act" data-fs-open="'+id+'">Visit</button>':''):'')+'</div></section>';
}

function drBrief(c){
 const rec=S.state.companies[c.id]||{},cov=a360Coverage(c),q=mQ(c),plan=riPlan(c),eligible=riEligible(c),p=eligible?plan:null,buyer=p?riNamed(c,p):null;
 const overview=a360Entry(c,"overview"),business=a360Entry(c,"business"),field=overview&&a360URL(overview.source)?overview:business&&a360URL(business.source)?business:null;
 const display=(entry,empty)=>entry&&a360URL(entry.source)?'<p>'+esc(entry.value)+'</p><a class="dr-evidence" href="'+esc(a360URL(entry.source))+'" target="_blank" rel="noopener">Source ↗</a> <small>'+esc(entry.date||"Date not recorded")+'</small>':'<p class="m-muted">'+esc(empty)+'</p>';
 const tech=a360Entry(c,"technology"),vendor=a360Entry(c,"vendors"),names=exPeople(c).filter(x=>x.reviewed&&exLink(x.src||x.source)&&osAllowed(c,x.name));
 const next=rec.nextAction?'<p>'+esc(rec.nextAction)+'</p>'+(rec.due?'<small>Recorded follow-up · '+esc(rec.due)+'</small>':'<small>No follow-up date recorded</small>'):'<p class="m-muted">No next action recorded.</p>';
 return '<section class="iq dr-overview" aria-label="Account working brief"><div class="dr-overview-head"><div><span class="dr-kicker">ACCOUNT WORKING BRIEF</span><h3>Account at a glance</h3></div><span class="dr-qualification">'+esc(mLabel(q))+'</span></div><div class="dr-brief-metrics"><div><strong>'+cov.sourced+'/'+A360_FIELDS.length+'</strong><span>Source-recorded fields</span></div><div><strong>'+names.length+'</strong><span>Source-reviewed names</span></div><div><strong>'+esc(statusOf(c))+'</strong><span>Recorded CRM status</span></div></div><div class="dr-brief-block"><h4>Business context</h4>'+display(field,"No source-recorded overview or business description yet. Existing seed records remain in Research.")+'</div><div class="dr-brief-block"><h4>Commercial discovery</h4>'+(p?'<p><b>'+esc(p.entry)+'</b></p><p>'+esc(p.trigger)+'</p><p>'+esc(p.offer)+'</p><small>Discovery hypothesis · not a confirmed requirement</small> <a class="dr-evidence" href="'+esc(bsURL(p.source))+'" target="_blank" rel="noopener">Evidence ↗</a>':eligible?'<p class="m-muted">No account-specific commercial entry plan recorded. Review evidence before outreach.</p>':'<p class="m-muted">Excluded or suppressed; research only. Commercial outreach is not recommended.</p>')+'</div><div class="dr-brief-grid"><div class="dr-brief-block"><h4>Who to approach</h4>'+(p?'<p>'+esc(buyer?buyer.name+" — "+buyer.title:p.role+" — named buyer to verify")+'</p><small>Confirm current role and purchasing authority.</small>':'<p class="m-muted">Review named roles and confirm authority.</p>')+'<button type="button" class="dr-text-action" data-dr-jump="people">View people ›</button></div><div class="dr-brief-block"><h4>Recorded next action</h4>'+next+'<button type="button" class="dr-text-action" data-dr-jump="followup">Review follow-up ›</button></div></div><div class="dr-brief-block"><h4>Technology and vendors</h4>'+display(tech,"No source-recorded technology landscape.")+display(vendor,"No source-recorded incumbent vendor.")+'<button type="button" class="dr-text-action" data-dr-jump="technology">View technology evidence ›</button></div><p class="dr-brief-note">Source coverage is not confidence or commercial qualification. Published roles may be historical; private contacts remain in People.</p></section>';
}

function drawerHTML(c){
  const rec = S.state.companies[c.id] || {people:[], activity:[]};
  const offers = offersFor(c);
  const entryKey = offers[0] ? offers[0].key : "aug";
  const personas = personasFor(c);
  const people = rec.people || (rec.people = []);
  const confLabel = c.conf==="high" ? "high confidence" : "medium — verify before outreach";
  const fl = flavoursFor(c);
  const qname = c.n.replace(/\(.*?\)/g,"").trim().replace(/"/g,"");
  const allSigs = [...c.signals.map(s=>Object.assign({live:false}, s)), ...((rec.fetched)||[]).map(s=>Object.assign({live:true}, s))]
    .sort((a,b)=> a.d < b.d ? 1 : -1);
  return `
  <div class="dr-head">
    <div class="dr-top">
      <div class="dr-name">${esc(c.n)}</div>
      <div style="display:flex;gap:6px;align-items:center">
        <button class="act" id="prepBtn" title="60-second call prep">Call prep</button>
        <button class="act" id="printBtn" title="Print-ready one-pager">Print brief</button>
        <button class="star-btn big ${isStarred(c)?"on":""}" data-star="${c.id}" title="Toggle watchlist (Focus list)">★</button>
        <button class="dr-x" id="drClose" title="Close (Esc)">✕</button>
      </div>
    </div>
    <div class="dr-tags">
      ${tierBadge(c.fit.tier)} ${c.mom.hot?hotBadge():""} ${segBadge(c.seg)}
      <span class="metatag">${esc(INDUSTRIES[c.ind].label)} · ${esc(c.sub)}</span>
      <span class="metatag">${esc(c.city)} · ${esc(SIZE_LABEL[c.size])}</span>
      <select id="drStatus" class="fsel" style="margin-left:auto">
        ${STATUSES.map(s=>`<option ${statusOf(c)===s?"selected":""}>${s}</option>`).join("")}
      </select>
    </div>
  <nav class="dr-jump" aria-label="Account profile sections">
    ${[["brief","Brief"],["research","Research"],["technology","Technology"],["signals","Signals"],["strategy","Proposition"],["people","People"],["engagement","Engagement"],["commercial","Commercial"],["followup","Follow-up"],["activity","Activity"]].map(([k,l])=>`<button type="button" class="dr-jump-btn" data-dr-jump="${k}">${l}</button>`).join("")}
  </nav>
  </div>
  <div class="dr-body">
    <div id="dr-jump-brief" class="dr-section-anchor" tabindex="-1"></div>
    ${drEngagementActions(c)}
    ${drBrief(c)}
    ${c.deep?`
    <div class="iq deep-iq">
      <h3>Client brief <span class="val">researched ${(window.SEED_META&&window.SEED_META.buildDate)||""}</span></h3>
      ${c.deep.brief?`<div class="deep-brief">${esc(c.deep.brief)}</div>`:""}
      ${c.deep.tech&&c.deep.tech.length?`<div class="deep-row"><span class="microlab">TECH</span>${c.deep.tech.map(t=>`<span class="metatag">${esc(t)}</span>`).join("")}</div>`:""}
      ${c.deep.competitors&&c.deep.competitors.length?`<div class="deep-row"><span class="microlab">VENDORS IN ACCOUNT</span><span class="deep-txt">${esc(c.deep.competitors.join(" · "))}</span></div>`:""}
      ${(c.deep.projects||[]).map(p=>`<div class="deep-row"><span class="microlab">PROJECT</span><span class="deep-txt">${esc(p.what)}${p.when?" · "+esc(p.when):""}</span>${p.src?`<a href="${esc(p.src)}" target="_blank" rel="noopener">src</a>`:""}</div>`).join("")}
    </div>`:""}
    <div id="dr-jump-research" class="dr-section-anchor" tabindex="-1"></div>
    ${window.OraclePages?window.OraclePages.detail(c):""}
    ${a360Panel(c)}
    <div id="dr-jump-signals" class="dr-section-anchor" tabindex="-1"></div>
    ${bsPanel(c)}
    ${liPanel(c)}
    <div class="iq">
      <h3>Timing IQ — why now <span class="val">${allSigs.length} signal(s)</span></h3>
      <div class="livesweep">
        <div class="ls-head">
          <div>
            <b>Fetch Recent Signals</b>
            <div class="metatag">Live sweep across Google News + Bing News (last ~90 days), deduped against what's already on file, auto-classified — every item links to its source.</div>
          </div>
          <button class="act primary" id="fetchSigs">⟳ Fetch Recent Signals</button>
        </div>
        <div class="ls-status" id="lsStatus">${rec.fetchedTs ? "last live sweep " + new Date(rec.fetchedTs).toLocaleString() + " · " + ((rec.fetched||[]).length) + " live item(s) saved" : "never run on this client"}</div>
        <div id="lsResults"></div>
        <div class="quick-src">Also check manually: <a href="https://news.google.com/search?q=${encodeURIComponent('"'+qname+'" UAE')}" target="_blank" rel="noopener">Google News</a> · <a href="https://www.bing.com/news/search?q=${encodeURIComponent('"'+qname+'"')}" target="_blank" rel="noopener">Bing News</a> · <a href="https://www.linkedin.com/search/results/content/?keywords=${encodeURIComponent(qname)}" target="_blank" rel="noopener">LinkedIn posts</a> · <a href="https://www.linkedin.com/search/results/jobs/?keywords=${encodeURIComponent(qname+" UAE")}" target="_blank" rel="noopener">LinkedIn jobs</a> · <a href="https://www.google.com/search?q=${encodeURIComponent('"'+qname+'" (tender OR RFP OR RFQ OR solicitation) UAE')}" target="_blank" rel="noopener">Tenders / RFPs</a>${c.web?` · <a href="https://www.google.com/search?q=${encodeURIComponent("site:"+c.web+" (news OR press OR announcement)")}" target="_blank" rel="noopener">News on ${esc(c.web)}</a>`:""}</div>
      </div>
      ${allSigs.length ? allSigs.map(s=>`
        <div class="sigline">
          ${s.live?`<span class="live-badge">LIVE</span> `:""}<span class="sdate">${fmtDate(s.d)}</span>
          <a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.h)}</a>
          <div class="metatag" style="margin-top:3px">${esc(SIGNAL_LABEL[s.type]||s.type)} · source: ${esc(s.s)}</div>
        </div>`).join("")
      : `<div class="note">No fresh signal on file. Profile verified ${esc(c.swept)} from public sources. Use “Fetch Recent Signals” above before the call.</div>`}
    </div>

    <div id="dr-jump-strategy" class="dr-section-anchor" tabindex="-1"></div>
    ${aiPanel(c)}
    ${riPanel(c)}
    <div class="iq oracle-intel-iq">
      <h3>EmphoraSoft Match — flavours to sell here <span class="val">${fl.length} of 6 flavours fit</span></h3>
      ${fl.slice(0,3).map(f=>`
        <div class="flcard">
          <div class="fl-head">
            <span class="fl-chip ${f.key.toLowerCase()}">${esc(f.label)}</span>
            <span class="fl-tag${f.src==="signal"?" sig":""}">${f.src==="signal"?"signal-driven — pitch this now":"profile-driven"}</span>
          </div>
          <div class="fl-why">${esc(f.why)}</div>
          <div class="fl-pitch"><b>Pitch:</b> ${esc(f.pitch)} — <span class="fl-cap">${esc(f.oracleIntel)}</span></div>
          <div class="fl-proof">${esc(f.proof)}</div>
        </div>`).join("")}
      ${fl.length>3?`<div class="fl-rest">Also in range: ${fl.slice(3).map(f=>`<span class="fl-chip ${f.key.toLowerCase()}">${esc(f.label)}</span>`).join("")}</div>`:""}
    </div>

    <div class="iq">
      <h3>Fit IQ — who to sell to <span class="val">${c.fit.score}/100 · Tier ${c.fit.tier}</span></h3>
      <div class="scorebar"><div style="width:${c.fit.score}%"></div></div>
      <div class="reasons">${c.fit.reasons.map(r=>`<div class="reason">${esc(r)}</div>`).join("")}</div>
    </div>

    <div class="iq">
      <h3>Offer IQ — what to sell${offers[0]?`<span class="val">lead with: ${esc(offers[0].label)}</span>`:""}</h3>
      <div class="reasons">${offers.map(o=>`<div class="reason">${esc(o.label)} — ${esc(o.desc)}</div>`).join("")}</div>
      <div class="ladder">
        ${LADDER.map(l=>`<div class="lstep ${l.key===entryKey?"entry":""}">${esc(l.label)}<small>${esc(l.desc)}</small></div>`).join("")}
      </div>
      <div class="note" style="margin-top:10px">${esc(PROOF)}</div>
    </div>

    <div class="iq">
      <h3>Pitch IQ — 5 areas to pitch EmphoraSoft</h3>
      ${pitchAreas(c).map((p,i)=>`
        <div class="pitchrow">
          <div class="pnum">${i+1}</div>
          <div style="flex:1;min-width:0"><div class="ptit">${esc(p.t)}</div><div class="pwhy">${esc(p.w)}</div></div>
          <div class="pcap">${esc(p.cap)}</div>
        </div>`).join("")}
    </div>

    <div id="dr-jump-people" class="dr-section-anchor" tabindex="-1"></div>
    ${typeof cvPanel==="function"?cvPanel(c):""}
    ${exPanel(c)}
    <div class="iq">
      <h3>People IQ — key decision makers <span class="val">${personas.length} roles</span></h3>
      ${personas.map(p=>`
        <div class="prow">
          <div class="pwho">
            <div class="pname">${esc(p.role)}</div>
            <div class="prole">${esc(p.cares)}</div>
          </div>
          <div class="plink">
            <a class="icon-btn" title="Search on LinkedIn" href="${liPeople(c,p.titles)}" target="_blank" rel="noopener">in</a>
            <a class="icon-btn" title="Search on Google" href="${gPeople(c,p.titles)}" target="_blank" rel="noopener">G</a>
          </div>
        </div>`).join("")}
      ${seedPeopleOf(c.id).map(p=>`
        <div class="prow">
          <div class="pwho"><div class="pname">${esc(p.name)} <span class="vlead">historical lead · verify</span></div><div class="prole">${esc(p.title)} · ${esc(p.why||"")}</div></div>
          <div class="plink">
            <a class="icon-btn" title="LinkedIn" href="${p.li?"https://"+String(p.li).replace(/^https?:\/\//,""):liPeople(c,p.name)}" target="_blank" rel="noopener">in</a>
            ${p.src?`<a class="icon-btn src" title="Source of this lead" href="${esc(p.src)}" target="_blank" rel="noopener">src</a>`:""}
          </div>
        </div>`).join("")}
      ${people.map((p,i)=>`
        <div class="prow">
          <div class="pwho"><div class="pname">${esc(p.name)}${p.privateCandidate?' <span class="vlead">Private lead · unverified</span>':""}</div><div class="prole">${esc(p.title||"")}</div>${window.OraclePages?`<div class="prole">${esc([p.email,p.phone].filter(Boolean).join(" · "))}</div>`:""}${p.privateCandidate?`<div class="prole">${esc(p.privateEmail)} · ${esc(p.privateMatch)} · ${esc(p.privateRoleStatus)}</div><div class="prole">Source: ${esc(p.privateSource)}${exLink(p.privateRoleSource)?` · <a href="${esc(exLink(p.privateRoleSource))}" target="_blank" rel="noopener">Published role</a>`:""}. Email ownership, deliverability and permission unverified.</div>`:""}</div>
          <div class="plink">
            ${p.li?`<a class="icon-btn" href="${esc(bsURL(p.li)||liPeople(c,p.name))}" target="_blank" rel="noopener">in</a>`:""}
            ${window.OraclePages?`<button type="button" class="ghost-btn" data-edit-person="${i}">Edit</button>`:""}
            <button class="icon-btn" data-delperson="${c.id}" data-i="${i}" title="Remove">✕</button>
          </div>
        </div>`).join("")}
      <div class="two" style="margin-top:10px">
        <div class="field"><input id="ppName" placeholder="Add decision maker name"></div>
        <div class="field"><input id="ppTitle" placeholder="Title"></div>
      </div>
      ${window.OraclePages?`<div class="two"><div class="field"><input id="ppEmail" type="email" placeholder="Work email"></div><div class="field"><input id="ppPhone" type="tel" placeholder="Phone"></div></div>
      <div class="field"><input type="url" id="ppProfile" placeholder="LinkedIn profile URL"></div>
      <div class="field"><input type="url" id="ppSource" placeholder="Contact source URL"></div><input type="hidden" id="ppEdit" value="">`:""}
      <button class="act" id="addPerson" data-id="${c.id}">Add to profile</button>
      <div class="note" style="margin-top:8px">Names are not pre-filled — one click on “in” opens a targeted LinkedIn search with the right titles for this company. Verify every contact before outreach.</div>
      ${c.web?`<div class="emailpat">
        <div class="microlab">EMAIL PATTERN GUESS — ${esc(c.web)}</div>
        <div class="field" style="margin-top:6px"><input id="epName" placeholder="Type a contact's full name — e.g. Ahmed Khan"></div>
        <div id="epOut" class="ep-rows"><div class="note">Type a name above — the desk guesses the likely email formats on this domain so you can verify them before sending.</div></div>
      </div>`:""}
    </div>

    <div id="dr-jump-engagement" class="dr-section-anchor" tabindex="-1"></div>
    ${osProfile(c)}
    ${fsProfile(c)}
    ${mtProfile(c)}
    <div id="dr-jump-commercial" class="dr-section-anchor" tabindex="-1"></div>
    ${opProfile(c)}
    ${pcProfile(c)}
    ${mPanel(c)}
    <div id="dr-jump-followup" class="dr-section-anchor" tabindex="-1"></div>
    <div class="iq">
      <h3>Pipeline and follow-up</h3>
      <div class="two">
        <div class="field"><label>Offer on the table</label>
          <select id="drOffer">${LADDER.map(l=>`<option value="${l.key}" ${rec.offer===l.key?"selected":""}>${l.label}</option>`).join("")}<option value="">—</option></select>
        </div>
        <div class="field"><label>Deal value (AED)</label><input id="drValue" type="number" min="0" value="${rec.value||""}" placeholder="e.g. 250000"></div>
      </div>
      <div class="field"><label>Next action</label><input id="drNext" value="${esc(rec.nextAction||"")}" placeholder="e.g. Follow up CIO intro — send pod pricing"></div>
      <div class="field"><label>Follow-up due (drives the “Due today” queue)</label><input id="drDue" type="date" value="${esc(rec.due||"")}"></div>
      <div class="field"><label>Notes</label><textarea id="drNotes" placeholder="Gatekeepers, procurement quirks, Emiratisation angle, tech stack…">${esc(rec.notes||"")}</textarea></div>
      <button class="act primary" id="saveCrm" data-id="${c.id}">Save pipeline & notes</button>
    </div>

    <div class="iq">
      <div id="dr-jump-activity" class="dr-section-anchor" tabindex="-1"></div>
      <h3>Activity</h3>
      <div class="field"><input id="actNote" placeholder="Log a note — e.g. called CFO office, PA asked for email"></div>
      <button class="act" id="addAct" data-id="${c.id}">Add note to activity</button>
      <div class="act-log" style="margin-top:10px">
        ${(rec.activity||[]).slice().reverse().map(a=>`<div class="act-item"><span class="ad">${esc(a.d.slice(0,10))}</span><span>${esc(a.note)}</span></div>`).join("") || `<div class="note">Nothing logged yet.</div>`}
      </div>
    </div>

    <div class="note">
      Data confidence: ${confLabel}. ${c.web?`Website: <a href="https://${esc(c.web)}" target="_blank" rel="noopener">${esc(c.web)}</a> · `:""}<a href="${liCompany(c)}" target="_blank" rel="noopener">Find company on LinkedIn</a>
      ${c.note?"<br>"+esc(c.note):""}
      <br>Entries are target accounts built from public sources — not existing clients.
    </div>
  </div>`;
}

function openDrawer(id,cleared=[]){
  const c = S.byId[id]; if(!c) return;
  const dr = document.getElementById("drawer");
  const scroll=S.drawerId===id&&dr.classList.contains("open")?dr.scrollTop:0;
  const draft=S.drawerId===id&&dr.classList.contains("open")?workspaceFormChanges("drawer").filter(x=>!cleared.includes(x.id)):[];
  const edit=window.OraclePages&&S.drawerId===id&&dr.classList.contains("open")&&!cleared.includes("ppName")?document.getElementById("ppEdit")?.value:"";
  S.drawerId = id;
  dr.innerHTML = drawerHTML(c);
  for(const x of draft){const e=document.getElementById(x.id);if(e){if(x.checked!==undefined)e.checked=x.checked;else e.value=x.value;}}
  if(edit){document.getElementById("ppEdit").value=edit;document.getElementById("addPerson").textContent="Save contact";}
  dr.classList.add("open");
  dr.scrollTop=scroll;
  document.getElementById("drawerScrim").classList.add("open");
}
function requestCloseDrawer(){if(S.drawerId&&workspaceEditsPending("drawer")&&!window.confirm("Discard unsaved account form changes?"))return false;closeDrawer();return true;}
function closeDrawer(){
  S.drawerId = null;
  const dr=document.getElementById("drawer");dr.classList.remove("open");dr.replaceChildren();
  document.getElementById("drawerScrim").classList.remove("open");
}

/* ---------- quick log ---------- */
function quickLogModal(id){
  const c = S.byId[id]; if(!c) return;
  const root = document.getElementById("modalRoot");
  root.innerHTML = `<div class="modal" style="max-width:380px">
    <h2>Log outcome — ${esc(c.n)} <button class="ghost-btn close-x" id="mClose">✕</button></h2>
    <p style="margin-bottom:12px">This updates the pipeline stage and activity trail.</p>
    ${OUTCOMES.map(o=>`<button class="act" style="display:block;width:100%;margin-bottom:7px;text-align:left;padding:10px 12px" data-outcome="${o.k}" data-next="${o.next}" data-id="${id}">${o.k} → ${o.next}</button>`).join("")}
  </div>`;
}
function applyOutcome(id, outcome, next){
  if(!S.byId[id]||!mProspect(S.byId[id]))return toast("Archived accounts are review-only");
  const rec = crm(id);
  rec.status = next;
  if(!rec.firstStageAt || rec._lastStage!==next){ rec.firstStageAt = new Date().toISOString(); rec._lastStage = next; }
  rec.activity = rec.activity||[];
  rec.activity.push({d:new Date().toISOString(), note:`${outcome} → moved to ${next}`});
  saveState(); closeModal(); drRefreshRecorded(id); render();
  toast(`${S.byId[id].n}: ${outcome} — stage moved to ${next}`);
}

/* ---------- help modal ---------- */
function helpModal(){
  const root = document.getElementById("modalRoot");
  root.innerHTML = `<div class="modal">
    <h2>How UAE Signal Desk works <button class="ghost-btn close-x" id="mClose">✕</button></h2>
    <p>A private, browser-based signal desk: a scored target list of UAE companies, fresh signals swept nightly from the news, and a lightweight pipeline CRM that lives in this browser only.</p>
    <h3>The intelligence blocks</h3>
    <ul>
      <li><b>EmphoraSoft Match</b> — every client profile opens with the EmphoraSoft capability flavours (AI, Data, Cloud, Cyber, Apps, Staffing) that fit that account — why it fits, the exact pitch, and the EmphoraSoft proof point to quote. Signal-driven matches mean the client's own news triggered the flavour.</li>
      <li><b>Fit IQ</b> — every company is auto-scored by segment. ICP companies (banks, hospitals, gov entities, enterprises) are scored as full-service buyers; tech employers are scored as staffing targets (manpower from India). Live budget evidence — recent funding, hiring or contract signals — adds to the score.</li>
      <li><b>Offer IQ</b> — the latest signal decides the recommended entry offer from the ladder: staff augmentation → offshore pod → project delivery → consulting.</li>
      <li><b>People IQ</b> — one-click LinkedIn/Google searches pre-built with the right titles per persona, plus verified leads where research confirmed a named executive.</li>
      <li><b>Timing IQ</b> — momentum = fit score weighted with signal recency, so “Today” always ranks who to call first.</li>
    </ul>
    <h3>How signals stay fresh</h3>
    <ul>
      <li><b>Nightly auto-sweep:</b> every company is checked against Google News each night; business-relevant headlines (funding, hiring, contracts, leadership, AI programs, cyber) are classified and added automatically. The desk also refreshes every 3 hours.</li>
      <li><b>Fetch Recent Signals:</b> inside any client profile, this button runs a live sweep for that one client across Google News + Bing News right now, dedupes against what's on file, and lets you save new items to the profile.</li>
      <li><b>Curated drops:</b> periodically verified research signals are layered on top and always take precedence.</li>
      <li>Every signal links to its source — read before you pitch.</li>
    </ul>
    <h3>The daily tools</h3>
    <ul>
      <li><b>Briefing</b> (top bar) — what moved since your last visit; opens once a day automatically. <b>CSV</b> exports the full target list with your CRM state.</li>
      <li><b>★ Focus list</b> — star any account (table or profile) and filter every view to just those with the ★ Focus chip.</li>
      <li><b>Follow-up due</b> — set a date on a profile's next action; due items queue up on Today.</li>
      <li><b>Call prep / Print brief</b> — one generated prep card and a print-ready one-pager per client.</li>
      <li><b>Email patterns</b> — type a contact's name in People IQ to guess likely addresses on their domain (verify before sending).</li>
      <li><b>Compare & bulk</b> — tick 2–3 rows in All Companies to compare side-by-side or set status in bulk.</li>
    </ul>
    <h3>Your data & privacy</h3>
    <ul>
      <li>Pipeline stages, notes, people and activity are stored <b>only in this browser</b> (localStorage) — nothing is sent anywhere. Use Export / Import to move between laptops.</li>
      <li>The company list and signals are public data files updated with the site.</li>
    </ul>
    <h3>Honest data notes</h3>
    <ul>
      <li>All target entries come from public sources and should be verified during outreach. They are <b>prospects, not existing clients</b>.</li>
      <li>Size bands and confidence tags are approximate — treat “medium confidence” as “check before you pitch”.</li>
      <li>Auto-swept headlines can occasionally misclassify — if a headline looks off, trust the source link, not the label.</li>
    </ul>
  </div>`;
}
function closeModal(){ document.getElementById("modalRoot").innerHTML = ""; }

/* ---------- v2.3.0: call prep (item 14) ---------- */
function callPrepModal(id){
 const c=S.byId[id];if(!c)return;
 const eligible=fsEligible(c),p=eligible&&riEligible(c)?riPlan(c):null,buyer=p?riNamed(c,p):null,rec=S.state.companies[c.id]||{};
 const reviewed=exPeople(c).filter(x=>x.reviewed&&exLink(x.src||x.source)&&osAllowed(c,x.name)),fallback=eligible?reviewed[0]:null,lead=buyer||fallback;
 const source=p?bsURL(p.source):"",q=p?p.question:null;
 const field=k=>{const x=a360Entry(c,k);return x&&a360URL(x.source)?esc(x.value)+' <a href="'+esc(a360URL(x.source))+'" target="_blank" rel="noopener">Source ↗</a>':"Not source-recorded.";};
 const rows=[
 ["Account",esc(c.n+" · "+(c.city||"UAE")+" · "+mLabel(mQ(c)))],
 ["Who to approach",!eligible?"Research / history only.":lead?esc(lead.name+" — "+(lead.title||lead.role||"Role unknown"))+' <small>Published role; confirm current employment and authority.</small>':esc(p?p.role+" — named buyer to verify":"Named buyer to verify")],
 ["Why now",p?esc(p.trigger)+(source?' <a href="'+esc(source)+'" target="_blank" rel="noopener">Evidence ↗</a>':""):"No account-specific entry plan recorded. Review existing signals and their dates."],
 ["Proposed scope",p?esc(p.offer)+" <small>Hypothesis; no confirmed demand.</small>":"No account-specific paid engagement established."],
 ["Technology and incumbent",field("technology")+"<br>"+field("vendors")],
 ["Recorded next action",rec.nextAction?esc(rec.nextAction+(rec.due?" · "+rec.due:"")):"No next action recorded."]
 ];
 const qs=[q||"Which operational or technology issue, if any, merits a discovery conversation?","Who owns the current delivery, and what remains outside the incumbent's scope?","What would justify an approved, bounded paid engagement, and how is it purchased?"];
 const root=document.getElementById("modalRoot");
 root.innerHTML='<div class="modal eng-prep" style="max-width:640px"><h2>Call preparation — '+esc(c.n)+' <button class="ghost-btn close-x" id="mClose">✕</button></h2><p class="m-muted">Use existing evidence to prepare; no inferred purchasing authority or requirement.</p>'+rows.map(([k,v])=>'<div class="prep-row"><div class="prep-k">'+esc(k)+'</div><div class="prep-v">'+v+'</div></div>').join("")+'<h3>Three discovery questions</h3><ol>'+qs.map(q=>'<li>'+esc(q)+'</li>').join("")+'</ol><h3>Likely objection / commercial gate</h3><p>'+esc(p?p.objection:"Existing delivery arrangements and procurement permissions need confirmation.")+'</p>'+(p?'<p>'+esc(p.gate)+'</p>':"")+'<div class="eng-context-actions"><button class="act" data-prep-back="'+esc(c.id)+'">Account profile</button>'+(eligible?'<button class="act primary" '+(p?'data-ri-prepare':'data-os-open')+'="'+esc(c.id)+'">Prepare outreach</button><button class="act" data-mt-open="'+esc(c.id)+'">Prepare meeting</button><button class="act" data-log="'+esc(c.id)+'">Log actual outcome</button>':"")+'</div></div>';
}

/* ---------- v2.3.0: daily briefing (item 8) + alerts (item 10) ---------- */
function briefingData(){
  const news = [];
  for(const c of newSignalCompanies()) for(const s of c.signals.filter(isNewSignal).slice(0,3)) news.push({c, s});
  news.sort((a,b)=> a.s.d < b.s.d ? 1 : -1);
  return {
    news: news.slice(0,14), newsTotal: news.length,
    hot: S.companies.filter(c=>mPriority(c)&&c.mom.hot).sort((a,b)=>b.mom.m-a.mom.m).slice(0,8),
    due: followupsDue(),
    loggedToday: callsToday(),
  };
}
function briefingModal(auto){
  const d = briefingData();
  const root = document.getElementById("modalRoot");
  root.innerHTML = `<div class="modal" style="max-width:640px">
    <h2>${auto?"Your daily briefing":"Briefing"} — ${fmtDate(todayStr())} <button class="ghost-btn close-x" id="mClose">✕</button></h2>
    <p style="margin-bottom:10px">${auto?"Auto-opened once a day — what moved since your last visit.":"What moved since your last visit."} ${d.loggedToday} outcome${d.loggedToday===1?"":"s"} logged today · review new signals and mark them seen when ready.</p>
    <h3>New signals (${d.newsTotal})</h3>
    ${d.news.length ? d.news.map(({c,s})=>`<div class="act-item" style="display:flex;gap:8px;align-items:baseline">
        <span class="ad">${fmtDate(s.d)}</span>
        <span style="flex:1;min-width:0"><a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.h)}</a></span>
        <span class="cname" data-open="${c.id}" style="white-space:nowrap">${esc(c.n)}</span>
      </div>`).join("") : `<div class="note">Nothing new since your last visit — the desk is quiet.</div>`}
    <h3 style="margin-top:12px">Hot right now</h3>
    <div>${d.hot.map((c,i)=>`<span class="persona-chip" data-open="${c.id}">${i+1}. ${esc(c.n)} · ${c.mom.m}</span>`).join(" ") || `<div class="note">No hot accounts.</div>`}</div>
    <h3 style="margin-top:12px">Follow-ups due (${d.due.length})</h3>
    ${d.due.length ? d.due.slice(0,6).map(c=>{const r=S.state.companies[c.id]||{};return `<div class="act-item"><b>${esc(c.n)}</b> ${duePill(r.due)} <span class="metatag">${esc(r.nextAction||"")}</span></div>`;}).join("") : `<div class="note">Nothing due — set “Follow-up due” dates in profiles to build a queue.</div>`}
    <button class="act primary" data-mkseen="1" style="margin-top:14px">Mark seen</button> <button class="act" id="mClose">Close</button> <button class="act" id="autoBriefToggle">${S.state.settings.autoBrief===false?"Enable":"Disable"} automatic briefing</button>
  </div>`;
}
function maybeAutoBriefing(){
  if(S.state.settings.lastBrief !== todayStr()){
    S.state.settings.lastBrief = todayStr();
    saveState();
    briefingModal(true);
  }
}

/* ---------- v2.3.0: account compare (item 15) ---------- */
function compareModal(ids){
  const cs = ids.map(i=>S.byId[i]).filter(Boolean).slice(0,3);
  if(cs.length < 2) return toast("Select 2–3 accounts to compare");
  const rows = [
    ["Qualification", c=>esc(mLabel(mQ(c)))+" · "+mQ(c).score+"/100"],
    ["Segment", c=>c.seg==="ICP"?"ICP · full-service":"Staffing"],
    ["Industry", c=>esc(INDUSTRIES[c.ind].label)],
    ["City / size", c=>`${esc(c.city)} · ${esc(SIZE_LABEL[c.size])}`],
    ["Fit", c=>`${c.fit.score}/100 · Tier ${c.fit.tier}`],
    ["Momentum", c=>`${c.mom.m}${c.mom.hot?" · HOT":""}`],
    ["Status", c=>esc(statusOf(c))],
    ["Latest signal", c=>c.signals[0]?`${esc(SIGNAL_LABEL[c.signals[0].type]||c.signals[0].type)} · ${esc(sweepAgeLabel(c)||"")}`:"none on file"],
    ["Lead flavours", c=>esc(flavoursFor(c).slice(0,3).map(f=>f.label).join(" · "))],
    ["Lead offer", c=>esc((offersFor(c)[0]||{}).label||"—")],
    ["Source-recorded fields", c=>a360Coverage(c).sourced+"/14"],
    ["Published names on file", c=>String(exPeople(c).length)],
    ["Signals on file", c=>String(c.signals.length)],
  ];
  const root = document.getElementById("modalRoot");
  root.innerHTML = `<div class="modal" style="max-width:760px">
    <h2>Account compare <button class="ghost-btn close-x" id="mClose">✕</button></h2>
    <div class="compare-grid"><table><thead><tr><th></th>${cs.map(c=>`<th><span class="cname" data-open="${c.id}">${esc(c.n)}</span></th>`).join("")}</tr></thead>
    <tbody>${rows.map(([label,fn])=>`<tr><td style="color:var(--dim);white-space:nowrap">${label}</td>${cs.map(c=>`<td>${fn(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
    <div class="note" style="margin-top:10px">Click a name to open its full profile.</div>
  </div>`;
}

/* ---------- v2.3.0: CSV export (item 3) ---------- */
function doExportCSV(){
  const q = v => {let s=String(v==null?"":v);if(typeof v!=="number"&&/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  const head = ["Company","Industry","Segment","City","Size","Tier","Fit","Momentum","Hot","Status","Starred","Value (AED)","Next action","Follow-up due","Signals (90d)","Signals (total)","Latest signal date","Latest signal type","Latest signal headline","Latest signal URL","Website","Notes"];
  const lines = [head.map(q).join(",")];
  for(const c of S.companies.slice().sort((a,b)=>b.mom.m-a.mom.m)){
    const rec = S.state.companies[c.id]||{};
    const latest = c.signals[0]||{};
    const s90 = c.signals.filter(s=>daysSince(s.d)<=90).length;
    lines.push([c.n, INDUSTRIES[c.ind].label, c.seg, c.city, SIZE_LABEL[c.size], c.fit.tier, c.fit.score, c.mom.m, c.mom.hot?"yes":"", statusOf(c), rec.star?"yes":"", rec.value??"", rec.nextAction||"", rec.due||"", s90, c.signals.length, latest.d||"", SIGNAL_LABEL[latest.type]||latest.type||"", latest.h||"", latest.u||"", c.web||"", rec.notes||""].map(q).join(","));
  }
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {type:"text/csv;charset=utf-8"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `oracle-intel-signaldesk-${todayStr()}.csv`;
  a.click(); URL.revokeObjectURL(a.href);
  toast(`CSV exported — ${S.companies.length} companies`);
}

/* ---------- v2.3.0: print one-pager (item 2) ---------- */
function printBrief(c){
  if(!c) return;
  const offers = offersFor(c);
  const fl = flavoursFor(c);
  const personas = personasFor(c);
  const seeds = seedPeopleOf(c.id);
  let root = document.getElementById("printRoot");
  if(!root){ root = document.createElement("div"); root.id = "printRoot"; document.body.appendChild(root); }
  const sigs = (allSigsOf(c)).map(s=>`<li><b>${fmtDate(s.d)}</b> — ${esc(s.h)} <i>(${esc(SIGNAL_LABEL[s.type]||s.type)} · ${esc(s.s)})</i></li>`).join("");
  root.innerHTML = `
    <div style="font-family:Inter,Arial,sans-serif;color:#0f172a;max-width:720px">
      <div style="border-bottom:3px solid #d20000;padding-bottom:10px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:flex-end">
        <div>
          <div style="font-size:22px;font-weight:800">${esc(c.n)}</div>
          <div style="font-size:11px;color:#64748b;margin-top:3px">${esc(INDUSTRIES[c.ind].label)} · ${esc(c.city)} · ${esc(SIZE_LABEL[c.size])} · ${c.seg==="ICP"?"ICP full-service":"staffing target"}</div>
        </div>
        <div style="text-align:right">
          <div style="font-weight:800;color:#d20000">EmphoraSoft Signal Desk</div>
          <div style="font-size:10px;color:#898989;letter-spacing:.08em">MAKING IT POSSIBLE</div>
          <div style="font-size:10px;color:#64748b">Fit ${c.fit.score}/100 · Tier ${c.fit.tier} · Momentum ${c.mom.m}${c.mom.hot?" · HOT":""}</div>
        </div>
      </div>
      ${c.deep&&c.deep.brief?`<p style="font-size:11.5px;line-height:1.55;background:#f8fafc;border-left:3px solid #d20000;padding:8px 10px">${esc(c.deep.brief)}</p>`:""}
      <h3 style="font-size:12px;margin:12px 0 6px;text-transform:uppercase;letter-spacing:.06em;color:#d20000">Why now</h3>
      ${sigs?`<ul style="font-size:11px;line-height:1.6;padding-left:16px">${sigs}</ul>`:`<p style="font-size:11px;color:#64748b">No fresh signal on file — check LinkedIn posts and job boards before the call.</p>`}
      <h3 style="font-size:12px;margin:12px 0 6px;text-transform:uppercase;letter-spacing:.06em;color:#d20000">What to sell</h3>
      <p style="font-size:11px;line-height:1.6"><b>Lead with:</b> ${esc(offers.map(o=>o.label).join(" → "))}<br>
      <b>Flavours:</b> ${fl.map(f=>`<b>${esc(f.label)}</b> — ${esc(f.pitch)}`).join(" · ")}</p>
      <p style="font-size:10.5px;color:#334155;line-height:1.5">${esc(fl[0]?fl[0].proof:PROOF)}</p>
      <h3 style="font-size:12px;margin:12px 0 6px;text-transform:uppercase;letter-spacing:.06em;color:#d20000">Who to call</h3>
      <ul style="font-size:11px;line-height:1.6;padding-left:16px">
        ${personas.slice(0,4).map(p=>`<li><b>${esc(p.role)}</b> — ${esc(p.cares)}</li>`).join("")}
        ${seeds.map(p=>`<li><b>${esc(p.name)}</b> (${esc(p.title)}) — verified lead</li>`).join("")}
      </ul>
      <h3 style="font-size:12px;margin:12px 0 6px;text-transform:uppercase;letter-spacing:.06em;color:#d20000">Pitch areas</h3>
      <ol style="font-size:11px;line-height:1.6;padding-left:16px">${pitchAreas(c).map(p=>`<li><b>${esc(p.t)}</b> — ${esc(p.w)}</li>`).join("")}</ol>
      <div style="margin-top:14px;padding-top:8px;border-top:1px solid #e2e8f0;font-size:9.5px;color:#94a3b8">
        Prepared ${fmtDate(todayStr())} from public sources — EmphoraSoft Signal Desk. Prospects, not existing clients — verify contacts before outreach.
      </div>
    </div>`;
  window.print();
}

/* ---------- v2.3.0: live client sweep wiring (item 11) ---------- */
function allSigsOf(c){
  const rec = S.state.companies[c.id]||{};
  return [...c.signals.map(s=>Object.assign({live:false}, s)), ...((rec.fetched)||[]).map(s=>Object.assign({live:true}, s))].sort((a,b)=> a.d < b.d ? 1 : -1);
}
async function runFetchSigs(){
  const id = S.drawerId; const c = S.byId[id]; if(!c) return;
  const btn = document.getElementById("fetchSigs");
  const st = document.getElementById("lsStatus");
  const res = document.getElementById("lsResults");
  if(!btn || btn.dataset.busy) return;
  btn.dataset.busy = "1"; btn.textContent = "Sweeping…"; btn.disabled = true;
  try{
    const r = await fetchClientSignals(c, msg => { if(st) st.textContent = msg; });
    window._lastFetch = Object.assign({id}, r);
    if(st) st.textContent = r.items.length
      ? `checked ${r.checked} fresh headlines · ${r.items.length} new after dedupe — click “Save new to profile” to keep them`
      : `checked ${r.checked} fresh headlines — nothing new beyond what's on file`;
    if(res) res.innerHTML = r.items.length ? r.items.map(s=>`
      <div class="ls-item">
        <span class="live-badge">LIVE</span>
        <span class="sdate">${fmtDate(s.d)}</span>
        <a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.h)}</a>
        <span class="metatag">${esc(SIGNAL_LABEL[s.type]||s.type)} · ${esc(s.s)}</span>
      </div>`).join("") + `<button class="act primary" id="saveFetched" style="margin-top:8px">Save ${r.items.length} new to profile</button>` : "";
  }catch(e){
    if(st) st.textContent = "live sweep failed (network or proxy blocked) — try again, or use the manual source links below";
  }
  if(btn){ btn.dataset.busy = ""; btn.textContent = "⟳ Fetch Recent Signals"; btn.disabled = false; }
}
function saveFetchedSigs(){
  const lf = window._lastFetch; const id = S.drawerId;
  if(!lf || lf.id !== id || !lf.items || !lf.items.length) return toast("Nothing to save — run the sweep first");
  const rec = crm(id);
  const have = new Set([...signalsOf(id).map(s=>s.u), ...((rec.fetched)||[]).map(s=>s.u)]);
  const add = lf.items.filter(s=>!have.has(s.u));
  if(!add.length) return toast("Already saved — nothing new");
  rec.fetched = [...(rec.fetched||[]), ...add];
  rec.fetchedTs = new Date().toISOString();
  saveState(); openDrawer(id); render();
  toast(`${add.length} live signal${add.length>1?"s":""} saved to ${S.byId[id].n}`);
}
function renderEpOut(){
  const out = document.getElementById("epOut"); if(!out) return;
  const c = S.byId[S.drawerId]; if(!c) return;
  const el = document.getElementById("epName");
  const pats = emailPatterns(c, el ? el.value : "");
  out.innerHTML = pats.length ? pats.map(p=>`<div class="ep-row">
      <code>${esc(p)}</code>
      <button class="icon-btn" data-cpmail="${esc(p)}" title="Copy address">copy</button>
      <a class="icon-btn src" title="Verify on Google" href="https://www.google.com/search?q=${encodeURIComponent('"'+p+'"')}" target="_blank" rel="noopener">verify</a>
    </div>`).join("") : `<div class="note">Type a name above — the desk guesses the likely email formats on this domain so you can verify them before sending.</div>`;
}

/* ---------- export / import ---------- */
function doExport(){
  const payload = {app:"oracleIntelligence", exportedAt:new Date().toISOString(), state:S.state};
  const blob = new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `signaldesk-backup-${new Date().toISOString().slice(0,10)}.json`;
  a.click(); URL.revokeObjectURL(a.href);
  toast("Backup downloaded — keep it somewhere safe");
}
function backupObject(x){return !!x&&typeof x==="object"&&!Array.isArray(x);}
function validateBackup(p){
 if(!backupObject(p)||!backupObject(p.state))throw Error("Invalid backup envelope");
 const errors=EmphoraSoftIntegrity.errors(p.state,new Set([...Object.keys(S.byId),...(window.OraclePages?.candidates.keys()||[])]));
 if(errors.length)throw Error(errors.join("; "));
 if(window.location?.hostname==="oracle-intelligence.growth360.workers.dev"&&EmphoraSoftIntegrity.newPrivate(p.state,S.state))throw Error("Private contact import cannot enter shared CRM.");
 return p.state;
}
function restoreBackup(p){
 const next=validateBackup(p),previous=S.state;
 try{S.state=next;S.state.settings=S.state.settings||{hotN:120};for(const r of Object.values(S.state.companies)){if(!Array.isArray(r.people))r.people=[];if(!Array.isArray(r.activity))r.activity=[];if(typeof r.status!=="string")r.status="New";}RF.loaded=false;ER.loaded=false;for(const x of [OS,MT,OP,PC])x.draft=null;MT.edit="";MT.visit="";OP.edit="";OP.rid="";PC.edit="";enrich();render();}
 catch(e){S.state=previous;RF.loaded=false;ER.loaded=false;enrich();render();throw e;}
 saveState();closeDrawer();return STORAGE_OK;
}
/* Private UAE contacts: explicit local merge; never a CRM restore or network upload. */
function mergePrivateContacts(p){
 if(window.location?.hostname==="oracle-intelligence.growth360.workers.dev")throw Error("Raw contact import disabled for shared CRM; use the encrypted contact vault.");
 if(!backupObject(p)||p.format!=="oracle-intel-private-contacts-v1"||p.country!=="United Arab Emirates"||!Array.isArray(p.contacts)||p.contacts.length>10000)throw Error("Invalid private UAE contact file");
 const validEmail=/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
 const routes=["Priority non-IT research","Further research","Partner research"];
 const validText=(x,n)=>typeof x==="string"&&x.length<=n;
 for(const x of p.contacts){if(!backupObject(x)||x.country!==p.country||!validText(x.cid,200)||!validText(x.name,300)||!x.name.trim()||!validText(x.email,320)||!validEmail.test(x.email)||!validText(x.title,500)||!validText(x.source,300)||!validText(x.match,100)||!routes.includes(x.route)||!validText(x.roleSource,1500)||!validText(x.roleStatus,300))throw Error("Invalid contact row");}
 const previous=S.state;const next=JSON.parse(JSON.stringify(previous));let added=0,skipped=0,held=0;
 const normalize=x=>String(x||"").trim().toLowerCase();
 const seen=new Set(Object.values(next.companies).flatMap(r=>(r.people||[]).map(x=>normalize(x.privateEmail||x.email))).filter(Boolean));
 for(const x of p.contacts){
  const company=S.byId[x.cid];
  if(!company||!mProspect(company)||!osAllowed(company,x.name)){held++;continue;}
  if(seen.has(normalize(x.email))){skipped++;continue;}
  const rec=next.companies[x.cid]||(next.companies[x.cid]={status:"New",activity:[]});
  rec.people=rec.people||[];
  rec.people.push({name:x.name,title:x.title,li:"",why:"Private user-supplied UAE contact candidate; verify identity, email ownership, permission and buyer authority.",privateEmail:x.email,privateSource:x.source,privateMatch:x.match,privateRoute:x.route,privateRoleStatus:x.roleStatus,privateRoleSource:exLink(x.roleSource),privateCandidate:true});
  seen.add(normalize(x.email));added++;
 }
 // Save first; do not leave a partial merge in memory if storage fails.
 S.state=next;saveState();if(!STORAGE_OK){S.state=previous;throw Error("Local storage unavailable; no contacts merged");}
 enrich();render();closeDrawer();return {added,skipped,held};
}
function doImport(file){
 const r=new FileReader();r.onload=()=>{try{const p=JSON.parse(r.result);if(p&&p.format==="oracle-intel-private-contacts-v1"){if(window.location?.hostname==="oracle-intelligence.growth360.workers.dev")return toast("Raw contact import disabled for shared CRM; use the encrypted contact vault.");if(!window.confirm("Merge private UAE contact candidates into this browser only? Existing CRM activity stays intact. Candidate emails are unverified; never bulk-send. Export a backup first."))return;const n=mergePrivateContacts(p);toast(n.added+" candidates added; "+n.skipped+" duplicates; "+n.held+" excluded or suppressed");return;}validateBackup(p);const shared=window.location?.hostname==="oracle-intelligence.growth360.workers.dev";if(!window.confirm(shared?"Restore this backup? It replaces this browser’s CRM and may change or remove records in the shared cloud workspace after synchronization. Download and verify a current backup first.":"Restore this backup and replace the local workspace? Export the current workspace first if needed."))return;if(shared)doExport();if(shared&&typeof SharedCRM!=="undefined")SharedCRM.authorizeRestore();let ok;try{ok=restoreBackup(p);}catch(e){if(shared&&typeof SharedCRM!=="undefined")SharedCRM.cancelRestore();throw e;}toast(ok?(shared?"Backup restored locally · shared synchronization pending":"CRM data restored"):"Restored in memory only — storage unavailable; export backup");}catch(e){toast("Import failed — not a valid backup file");}};r.readAsText(file);
}

/* ---------- wiring ---------- */
document.addEventListener("click", e => {
  const t = e.target.closest("[data-open],[data-log],[data-advance],[data-outcome],[data-f],[data-sort],[data-delperson],[data-star],[data-cmpsel],[data-bulk],[data-mkseen],[data-cpmail],#showMore,#helpBtn,#exportBtn,#importBtn,#csvBtn,#briefBtn,#drClose,#mClose,#saveCrm,#addAct,#addPerson,#fetchSigs,#saveFetched,#prepBtn,#printBtn,#autoBriefToggle");
  if(!t) return;
  if(t.id==="helpBtn") return helpModal();
  if(t.id==="exportBtn") return doExport();
  if(t.id==="csvBtn") return doExportCSV();
  if(t.id==="briefBtn") return briefingModal(false);
  if(t.id==="autoBriefToggle"){S.state.settings.autoBrief=S.state.settings.autoBrief===false;saveState();return briefingModal(false);}
  if(t.id==="importBtn") return document.getElementById("importFile").click();
  if(t.id==="drClose") return requestCloseDrawer();
  if(t.id==="mClose") return closeModal();
  if(t.id==="showMore"){ S.tableLimit += 60; return render(); }
  if(t.id==="fetchSigs") return runFetchSigs();
  if(t.id==="saveFetched") return saveFetchedSigs();
  if(t.id==="prepBtn") return callPrepModal(S.drawerId);
  if(t.id==="printBtn") return printBrief(S.byId[S.drawerId]);
  if(t.hasAttribute("data-cpmail")){
    const v = t.dataset.cpmail;
    (navigator.clipboard && navigator.clipboard.writeText(v) ? navigator.clipboard.writeText(v) : Promise.reject())
      .then(()=>toast("Copied " + v)).catch(()=>toast("Copy failed — select it manually"));
    return;
  }
  if(t.hasAttribute("data-mkseen")){ markSeen(); closeModal(); render(); return toast("Marked as seen"); }
  if(t.hasAttribute("data-star")){
    const id = t.dataset.star; const rec = crm(id); rec.star = !rec.star; saveState();
    if(S.drawerId === id) openDrawer(id); render();
    return toast(rec.star ? "Added to Focus list" : "Removed from Focus list");
  }
  if(t.hasAttribute("data-cmpsel")){
    const id = t.dataset.cmpsel;
    if(S.sel.has(id)) S.sel.delete(id);
    else { if(S.sel.size >= 3) return toast("Compare takes 2–3 accounts — unselect one first"); S.sel.add(id); }
    return render();
  }
  if(t.hasAttribute("data-bulk")){
    const act = t.dataset.bulk;
    if(act==="clear"){ S.sel.clear(); return render(); }
    if(act==="compare"){ if(S.sel.size < 2 || S.sel.size > 3) return toast("Select 2–3 accounts to compare"); return compareModal([...S.sel]); }
    if(act==="star" || act==="unstar"){
      for(const id of S.sel) crm(id).star = act === "star";
      saveState(); S.sel.clear(); render();
      return toast(act === "star" ? "Added to Focus list" : "Removed from Focus list");
    }
    if(act==="status"){
      const v = document.getElementById("bulkStatus").value;
      const ids=[...S.sel].filter(id=>S.byId[id]&&mProspect(S.byId[id]));
      const skipped=S.sel.size-ids.length;
      if(!ids.length)return toast("Archived / disqualified accounts are review-only");
      for(const id of ids){
        const rec = crm(id); rec.status = v; rec.firstStageAt = new Date().toISOString();
        rec.activity = rec.activity||[]; rec.activity.push({d:new Date().toISOString(), note:`Bulk: status set to ${v}`});
      }
      saveState(); S.sel.clear(); render(); return toast(`Status set to ${v}${skipped?"; "+skipped+" excluded account(s) unchanged":""}`);
    }
  }
  if(t.hasAttribute("data-outcome")) return applyOutcome(t.dataset.id, t.dataset.outcome, t.dataset.next);
  if(t.hasAttribute("data-log")) return quickLogModal(t.dataset.log);
  if(t.hasAttribute("data-advance")){
    if(!S.byId[t.dataset.advance]||!mProspect(S.byId[t.dataset.advance]))return toast("Archived accounts are review-only");
    const rec = crm(t.dataset.advance);
    rec.status = t.dataset.next; rec.firstStageAt = new Date().toISOString();
    rec.activity = rec.activity||[]; rec.activity.push({d:new Date().toISOString(), note:`Advanced to ${t.dataset.next}`});
    saveState(); render(); return toast(`Moved to ${t.dataset.next}`);
  }
  if(t.hasAttribute("data-open")){if(S.drawerId&&S.drawerId!==t.dataset.open&&workspaceEditsPending("drawer")&&!window.confirm("Open another account and discard unsaved profile changes?"))return;return openDrawer(t.dataset.open);}
  if(t.hasAttribute("data-sort")){
    const k = t.dataset.sort;
    if(S.sort.key===k) S.sort.dir*=-1; else {S.sort.key=k; S.sort.dir=-1;}
    if(!["table","pipeline","match"].includes(S.view)){ M90.headerSort=true; }
    return render();
  }
  if(t.hasAttribute("data-f")){
    const f = t.dataset.f, v = t.dataset.v;
    S.filters[f] = (S.filters[f]===v && f!=="q") ? "all" : v;
    S.tableLimit = 60;
    return render();
  }
  if(t.id==="saveCrm" || t.id==="addAct" || t.id==="addPerson" || t.hasAttribute("data-delperson")){
    return drawerAction(t);
  }
});

function drRefreshRecorded(id){
 const c=S.byId[id],root=document.getElementById("drawer");if(!c||S.drawerId!==id||!root)return;
 const brief=root.querySelector(".dr-overview");if(brief)brief.outerHTML=drBrief(c);
 const status=root.querySelector("#drStatus");if(status)status.value=statusOf(c);
 const log=root.querySelector(".act-log"),rec=S.state.companies[id]||{};
 if(log)log.innerHTML=(rec.activity||[]).slice().reverse().map(a=>'<div class="act-item"><span class="ad">'+esc(String(a.d||"").slice(0,10))+'</span><span>'+esc(a.note||"")+'</span></div>').join("")||'<div class="note">Nothing logged yet.</div>';
}
function drawerAction(t){
  const id = S.drawerId; if(!id) return;
  const rec = crm(id);
  if(t.id==="saveCrm"){
    const rawValue=document.getElementById("drValue").value.trim(),value=rawValue===""?0:Number(rawValue);
    if(!Number.isFinite(value)||value<0||!Number.isSafeInteger(Math.round(value*100)))return toast("Enter a valid non-negative AED value.");
    rec.offer = document.getElementById("drOffer").value;
    rec.value = value;
    rec.nextAction = document.getElementById("drNext").value;
    const dueEl = document.getElementById("drDue");
    if(dueEl) rec.due = dueEl.value;
    rec.notes = document.getElementById("drNotes").value;
    saveState(); for(const k of ["drOffer","drValue","drNext","drDue","drNotes"]){const e=document.getElementById(k);if(e)e.defaultValue=e.value;}drRefreshRecorded(id); render(); return toast("Pipeline & notes saved");
  }
  if(t.id==="addAct"){
    const v = document.getElementById("actNote").value.trim();
    if(!v) return;
    rec.activity = rec.activity||[]; rec.activity.push({d:new Date().toISOString(), note:v});
    saveState(); openDrawer(id,["actNote"]); render(); return toast("Note logged");
  }
  if(t.id==="addPerson"){
    if(window.OraclePages)return window.OraclePages.saveContact(id,rec);
    const name = document.getElementById("ppName").value.trim();
    if(!name) return;
    rec.people = rec.people||[];const title=document.getElementById("ppTitle").value.trim();
    if(rec.people.some(p=>String(p.name||"").trim().toLowerCase()===name.toLowerCase()&&String(p.title||"").trim().toLowerCase()===title.toLowerCase()))return toast("This decision maker is already recorded");
    rec.people.push({name,title,li:""});
    saveState(); openDrawer(id,["ppName","ppTitle"]); return toast("Decision maker added");
  }
  if(t.id==="drStatus"){
    rec.status = t.value;
    rec.firstStageAt = new Date().toISOString();
    rec.activity = rec.activity||[]; rec.activity.push({d:new Date().toISOString(), note:`Status set to ${t.value}`});
    saveState(); render(); return;
  }
  if(t.hasAttribute("data-delperson")){
    const index=Number(t.dataset.i);
    if(t.dataset.delperson!==id||!Number.isInteger(index)||index<0||index>=rec.people.length)return toast("Contact changed or not found; reopen the profile");
    if(!window.confirm("Remove this locally recorded decision maker?"))return;
    rec.people.splice(index,1); saveState(); openDrawer(id); return;
  }
}

/* selects (change events don't bubble as click) */
document.addEventListener("change", e => {
  if(e.target.id==="importFile" && e.target.files[0]){const file=e.target.files[0];e.target.value="";return doImport(file);}
  if(e.target.id==="drStatus"){
    if(!S.byId[S.drawerId]||!mProspect(S.byId[S.drawerId])){if(S.drawerId)openDrawer(S.drawerId);return toast("Archived accounts are review-only");}
    const rec = crm(S.drawerId); rec.status = e.target.value;
    rec.firstStageAt = new Date().toISOString();
    rec.activity = rec.activity||[]; rec.activity.push({d:new Date().toISOString(), note:`Status set to ${e.target.value}`});
    saveState(); drRefreshRecorded(S.drawerId); render(); return;
  }
  if(e.target.id==="fsSize"){ S.filters.sizeband = e.target.value; S.tableLimit=60; return render(); }
  if(e.target.id==="fsStatus"){ S.filters.status = e.target.value; S.tableLimit=60; return render(); }
  if(e.target.id==="fsSignal"){ S.filters.signal = e.target.value; S.tableLimit=60; return render(); }
  if(e.target.id==="fsCity"){ S.filters.city = e.target.value; S.tableLimit=60; return render(); }
});

/* search + keys */
/* Global discovery is independent of the current commercial worklist. No vault access. */
let _qT,globalLimit=30;
function globalNorm(v){return String(v??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();}
function globalAccountResults(query){
 const q=globalNorm(query);if(!q)return [];
 const terms=q.split(" "),matches=[];
 for(const c of S.companies){
  const name=globalNorm(c.n),identity=globalNorm([c.id,c.web].join(" ")),profile=window.ORACLE_INTEL_RESEARCH?.accounts?.[c.id]?.fields||{};
  const roles=(window.OraclePages?exPeople(c):window.ORACLE_INTEL_EXECUTIVES?.[c.id]||[]).flatMap(p=>[p.name,p.title]);
  const evidence=globalNorm([c.sub,c.city,INDUSTRIES[c.ind]?.label,c.note,...Object.values(profile).map(x=>x?.value),...roles,...(c.signals||[]).map(x=>x.h)].join(" "));
  const corpus=name+" "+identity+" "+evidence;
  if(!terms.every(t=>corpus.includes(t)))continue;
  const score=name===q?100:name.startsWith(q)?90:name.includes(q)?80:identity.includes(q)?70:terms.every(t=>name.includes(t))?60:terms.every(t=>identity.includes(t))?50:20;
  matches.push({c,score});
 }
 if(window.OraclePages)matches.push(...window.OraclePages.search(terms));
 return matches.sort((a,b)=>b.score-a.score||a.c.n.localeCompare(b.c.n)||a.c.id.localeCompare(b.c.id));
}
function showGlobalSearch(){
 const input=document.getElementById("search"),root=document.getElementById("globalSearchResults");if(!root||!input)return;
 const q=input.value.trim();root.hidden=!q;input.setAttribute("aria-expanded",String(!!q));if(!q){root.innerHTML="";return;}
 const results=globalAccountResults(q);
 root.innerHTML='<div class="gs-head"><strong>All-account search · '+results.length+' match'+(results.length===1?"":"es")+'</strong><button type="button" class="ghost-btn" id="globalSearchClose">Clear search</button></div><p class="gs-note">Across the entire company universe; current workspace filters and qualification rules are unchanged.</p>'+(!results.length?'<p class="gs-note">No matching company or recorded public intelligence. Try another name, website or keyword.</p>':'<div class="gs-list">'+results.slice(0,globalLimit).map(({c,discovery})=>'<button type="button" class="gs-result" '+(discovery?'data-promote':'data-global-open')+'="'+esc(c.id)+'"><strong>'+esc(c.n)+'</strong><small>'+(discovery?'Add to CRM · ':'')+esc(c.city||"UAE")+' · '+esc(mLabel(mQ(c)))+' · '+esc(c.web||c.sub||"")+'</small></button>').join("")+'</div>')+(results.length>globalLimit?'<button type="button" class="ghost-btn" id="globalSearchMore">Show '+Math.min(30,results.length-globalLimit)+' more</button>':"");
}
function clearGlobalSearch(){clearTimeout(_qT);const input=document.getElementById("search"),root=document.getElementById("globalSearchResults");if(input){input.value="";input.setAttribute("aria-expanded","false");}if(root){root.hidden=true;root.innerHTML="";}globalLimit=30;S.filters.q="";}
document.getElementById("search").addEventListener("input",()=>{clearTimeout(_qT);globalLimit=30;_qT=setTimeout(showGlobalSearch,120);});
document.getElementById("search").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();clearTimeout(_qT);showGlobalSearch();document.getElementById("globalSearchResults")?.querySelector("[data-global-open],[data-promote]")?.focus();}});
document.addEventListener("click",e=>{const t=e.target.closest("[data-global-open],#globalSearchClose,#globalSearchMore");if(!t)return;if(t.id==="globalSearchClose")return clearGlobalSearch();if(t.id==="globalSearchMore"){globalLimit+=30;return showGlobalSearch();}const id=t.dataset.globalOpen;if(S.drawerId&&workspaceEditsPending("drawer")&&!window.confirm("Discard unsaved account form changes?"))return;clearGlobalSearch();openDrawer(id);});
document.addEventListener("input", e => { if(e.target.id==="epName") renderEpOut(); });
document.addEventListener("keydown", e => {
  if(e.key==="Escape"){if(document.getElementById("search").value){clearGlobalSearch();return;}if(document.getElementById("modalRoot").firstElementChild){closeModal();return;}requestCloseDrawer();return;}
  if(e.key==="/" && document.activeElement.tagName!=="INPUT" && document.activeElement.tagName!=="TEXTAREA"){
    e.preventDefault(); document.getElementById("search").focus();
  }
});

/* nav */
const workspaceHistoryAvailable=typeof history!=="undefined"&&typeof history.pushState==="function"&&typeof history.replaceState==="function";
let workspaceHistoryIndex=workspaceHistoryAvailable&&Number.isSafeInteger(history.state?.oracleIntelWorkspaceIndex)?history.state.oracleIntelWorkspaceIndex:0,workspaceHistoryRestoring=false;
function workspaceNavigate(b,prepare=null,fromHistory=false){
 if(!b)return false;
 const editing=workspaceEditsPending("viewRoot")||S.drawerId&&workspaceEditsPending("drawer");
 if(editing&&!window.confirm("Switch workspace or account and discard unsaved form changes?"))return false;
 if(editing&&typeof workspaceDiscardActiveDraft==="function")workspaceDiscardActiveDraft();
 if(prepare){prepare();closeDrawer();if(b.dataset.view===S.view){clearGlobalSearch();render();return true;}}
  clearGlobalSearch();
  for(const k of Object.keys(S.filters))if(k!=="q")S.filters[k]="all";
  document.querySelectorAll(".nav-btn").forEach(x=>x.classList.toggle("active", x===b));
  if(workspaceHistoryAvailable&&!fromHistory&&S.view!==b.dataset.view){workspaceHistoryIndex++;history.pushState({oracleIntelWorkspaceIndex:workspaceHistoryIndex,oracleIntelWorkspace:b.dataset.view},"");}
  S.view = b.dataset.view; S.tableLimit = 60; M90.headerSort=false; for(const k of ["ind","city","size","status","tier","signal","focus","route","sort","coverage","ownership","multi","growth","executives"])M90[k]=""; S.sel.clear(); document.getElementById("app").classList.remove("m-sidebar-open"); document.getElementById("m-menu").setAttribute("aria-expanded","false");
  render();
  if(S.view==="research"&&S.state.settings.autoBrief!==false)maybeAutoBriefing();
  return true;
}
function handleWorkspaceNavigation(e){return workspaceNavigate(e.target.closest(".nav-btn"));}
document.getElementById("nav").addEventListener("click",handleWorkspaceNavigation);
document.getElementById("managementNav").addEventListener("click",handleWorkspaceNavigation);
document.getElementById("drawerScrim").addEventListener("click", requestCloseDrawer);

/* ---------- init ---------- */
loadState();
enrich();
render();
if(workspaceHistoryAvailable){history.replaceState({...history.state,oracleIntelWorkspaceIndex:workspaceHistoryIndex,oracleIntelWorkspace:S.view},"");
window.addEventListener("popstate",e=>{
 const index=e.state?.oracleIntelWorkspaceIndex,view=e.state?.oracleIntelWorkspace;
 if(workspaceHistoryRestoring){workspaceHistoryRestoring=false;return;}
 if(!Number.isSafeInteger(index)||typeof view!=="string")return;
 const button=[...document.querySelectorAll(".nav-btn")].find(b=>b.dataset.view===view);
 if(!button)return;
 if(workspaceNavigate(button,null,true)){workspaceHistoryIndex=index;return;}
 const delta=workspaceHistoryIndex-index;if(delta){workspaceHistoryRestoring=true;history.go(delta);}
});}
// Daily historical briefing remains accessible and auto-opens on Research Centre, not the executive landing screen.


/* Shared account navigation: scroll only, leaving all existing fields and actions mounted. */
document.addEventListener("click",e=>{const t=e.target.closest("[data-dr-jump]");if(!t)return;const root=document.getElementById("drawer"),anchor=document.getElementById("dr-jump-"+t.dataset.drJump);if(!root||!anchor||!root.contains(anchor))return;const top=root.querySelector(".dr-head");const offset=(top?.offsetHeight||0)+12;root.scrollTop+=anchor.getBoundingClientRect().top-root.getBoundingClientRect().top-offset;anchor.focus({preventScroll:true});});

/* Close preparation overlay before existing navigation handlers run. */
document.getElementById("modalRoot").addEventListener("click",e=>{const t=e.target.closest(".eng-prep [data-ri-prepare],.eng-prep [data-os-open],.eng-prep [data-mt-open],.eng-prep [data-log],.eng-prep [data-prep-back]");if(!t)return;const back=t.dataset.prepBack;closeModal();if(back)openDrawer(back);});
document.addEventListener("click",e=>{const t=e.target.closest("[data-dr-prep]");if(t)callPrepModal(t.dataset.drPrep);});

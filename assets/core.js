/* UAE Signal Desk — core: state + intelligence engine */
"use strict";

/* ---------- constants ---------- */
const LS_KEY = "oracleIntelligence.v1";
const INDUSTRIES = {
  bfsi:{label:"Banking & Insurance"}, fintech:{label:"Fintech & Payments"}, energy:{label:"Energy & Utilities"},
  health:{label:"Healthcare & Life Sciences"}, retail:{label:"Retail & E-commerce"}, realestate:{label:"Real Estate & Construction"},
  logistics:{label:"Logistics & Supply Chain"}, aviation:{label:"Aviation & Travel"}, telecom:{label:"Telecom & Media"},
  it:{label:"IT Services & Software"}, gov:{label:"Government & Public Sector"}, edu:{label:"Education & EdTech"},
  hospitality:{label:"Hospitality & Entertainment"}, industrial:{label:"Manufacturing, FMCG & Diversified"},
};
const STATUSES = ["New","Contacted","Replied","Meeting","Pilot","Client","Disqualified"];
const PIPE_STAGES = ["New","Contacted","Replied","Meeting","Pilot","Client"];
const OUTCOMES = [
  {k:"Talked", next:"Contacted"}, {k:"Callback", next:"Contacted"}, {k:"No answer", next:"Contacted"},
  {k:"Meeting set", next:"Meeting"}, {k:"Not a fit", next:"Disqualified"},
];
const SIZES = ["5000+","1000-5000","500-1000","100-500","<100","unk"];
const SIZE_LABEL = {"5000+":"5,000+ staff","1000-5000":"1,000–5,000","500-1000":"500–1,000","100-500":"100–500","<100":"< 100","unk":"size unverified"};

/* EmphoraSoft offer ladder */
const LADDER = [
  {key:"aug", label:"Staff augmentation", desc:"Dedicated Oracle specialists; availability to confirm"},
  {key:"pod", label:"Offshore pod", desc:"Offshore Oracle delivery team; scope to confirm"},
  {key:"project", label:"Project delivery", desc:"Oracle / NetSuite project delivery"},
  {key:"consult", label:"Consulting", desc:"advisory & architecture"},
];
const PROOF = "Client-approved capability evidence required before outreach.";

/* signal -> recommended entry offer */
const SIGNAL_OFFER = {
  jobposting:["aug","pod"], funding:["pod","project"], expansion:["aug","pod"], partnership:["project"],
  award:["aug"], cost:["pod","consult"], leadership:["project","consult"], regulatory:["project"],
  product:["project"], "m&a":["project","consult"], rebrand:["project"], dt:["project","consult"],
  contract:["aug","pod"], cyber:["project"], default:["aug"],
};
const SIGNAL_LABEL = {
  jobposting:"Hiring surge", funding:"Funding", expansion:"Expansion", partnership:"Partnership",
  award:"Award / recognition", cost:"Cost pressure", leadership:"New leadership",
  regulatory:"Regulatory", product:"Product / launch", "m&a":"M&A / investment", rebrand:"Rebrand",
  dt:"Digital / AI program", contract:"Contract win", cyber:"Cyber event",
};

/* persona templates by segment */
const PERSONAS = {
  ICP: [
    {role:"CIO / CTO", titles:"CIO OR CTO OR \"Chief Technology Officer\" OR \"IT Director\"", cares:"Delivery speed, architecture risk, security and data ownership."},
    {role:"CFO", titles:"CFO OR \"Finance Director\" OR \"Head of Finance\"", cares:"Cost takeout, capex to opex, audit-ready commercials."},
    {role:"Chief Digital / Transformation Officer", titles:"\"Chief Digital Officer\" OR \"Chief Transformation Officer\" OR \"Head of Digital\"", cares:"Roadmap velocity, proof-of-value to scale, platform choices."},
    {role:"COO / BU Head", titles:"COO OR \"Chief Operating Officer\" OR \"General Manager\"", cares:"Throughput, SLAs, automation of manual operations."},
    {role:"HR Director", titles:"\"CHRO\" OR \"HR Director\" OR \"Head of HR\"", cares:"Emiratisation quotas, hiring speed, contractor compliance."},
    {role:"Head of Procurement", titles:"\"Head of Procurement\" OR \"Procurement Director\"", cares:"Vendor onboarding, certifications, SLAs."},
  ],
  STAFFING: [
    {role:"CEO / MD", titles:"CEO OR MD OR \"Managing Director\"", cares:"Margin protection, winning bids, bench costs."},
    {role:"CTO / Head of Engineering", titles:"CTO OR \"Head of Engineering\" OR \"VP Engineering\"", cares:"Delivery commitments, code quality, capacity elasticity."},
    {role:"Delivery / Resource Manager", titles:"\"Delivery Manager\" OR \"Resource Manager\" OR \"Head of Delivery\"", cares:"Bench coverage, skill availability, start dates."},
    {role:"Talent Acquisition Lead", titles:"\"Talent Acquisition\" OR \"Head of Recruitment\"", cares:"Time-to-fill, offer drop-offs, contractor compliance."},
    {role:"COO / Operations Director", titles:"COO OR \"Operations Director\"", cares:"Utilization rates, delivery margin, delivery risk."},
    {role:"CFO", titles:"CFO OR \"Finance Director\"", cares:"Run-rate cost, contractor vs hire economics."},
  ],
};

/* ---------- state ---------- */
const S = {
  companies: [], byId: {},
  state: {companies:{}, settings:{hotN:120}},
  view: "mission", drawerId: null,
  filters: {q:"", ind:"all", seg:"all", tier:"all", status:"all", city:"all", signal:"all", sizeband:"all", focus:"all"},
  sort: {key:"momentum", dir:-1}, tableLimit: 60,
  sel: new Set(),
};

let STORAGE_OK = true, STORAGE_ERR = "";
function loadState(){
  try{
    const raw = localStorage.getItem(LS_KEY);
    if(raw) S.state = JSON.parse(raw);
  }catch(e){ console.warn("bad local state, starting fresh", e); S.state = null; }
  if(!S.state || typeof S.state !== "object" || !S.state.companies || typeof S.state.companies !== "object")
    S.state = {companies:{}, settings:{hotN:120}};
  S.state.companies = S.state.companies || {};
  for(const k of Object.keys(S.state.companies)){
    const v = S.state.companies[k];
    if(!v || typeof v !== "object"){ delete S.state.companies[k]; continue; }
    if(!Array.isArray(v.activity)) v.activity = [];
    if(!Array.isArray(v.people)) v.people = [];
    v.status = typeof v.status === "string" ? v.status : "New";
  }
  S.state.settings = S.state.settings || {hotN:120};
}
function saveState(){
  try{
    localStorage.setItem(LS_KEY, JSON.stringify(S.state));
    STORAGE_OK = true;
    const w = document.getElementById("storageWarn"); if(w) w.remove();
  }catch(e){
    STORAGE_OK = false; STORAGE_ERR = String((e && e.message) || e);
    showStorageWarn();
  }
  if(typeof window!=="undefined"&&window.OraclePages){
    const status=document.getElementById("localStatus");
    if(status)status.textContent=STORAGE_OK?"Saved in this browser":"Storage full · export your records";
  }
  if(typeof SharedCRM!=="undefined")SharedCRM.changed();
}
function showStorageWarn(){
  if(document.getElementById("storageWarn")) return;
  const d = document.createElement("div");
  d.id = "storageWarn";
  d.style.cssText = "position:fixed;top:0;left:0;right:0;z-index:999;background:#dc2626;color:#fff;font:600 12px Inter,sans-serif;padding:8px 12px;display:flex;gap:10px;align-items:center;flex-wrap:wrap";
  d.innerHTML = `<span><b>Workspace can't save</b> — browser storage is blocked or full. Changes live only in this tab. Export your data now, then fix storage (try non-private window / free up space).</span>` +
    `<button id="stDiag" style="font:inherit;background:#7f1d1d;color:#fff;border:0;border-radius:4px;padding:3px 9px;cursor:pointer">Copy diagnostics</button>` +
    `<button id="stReset" style="font:inherit;background:#7f1d1d;color:#fff;border:0;border-radius:4px;padding:3px 9px;cursor:pointer">Reset workspace</button>`;
  document.body.appendChild(d);
  document.getElementById("stDiag").onclick = () => {
    let t = "unknown";
    try{ localStorage.setItem("__t","1"); localStorage.removeItem("__t"); t = "writable"; }catch(e){ t = "BLOCKED: " + e; }
    const txt = `EmphoraSoft Signal Desk diagnostics\nversion: ${(window.SEED_META&&window.SEED_META.version)||"?"}\nstorage: ${t}\nerror: ${STORAGE_ERR}\nagent: ${navigator.userAgent}`;
    (navigator.clipboard && navigator.clipboard.writeText(txt) ? navigator.clipboard.writeText(txt) : Promise.reject())
      .then(()=>toast("Diagnostics copied — paste them in chat"))
      .catch(()=>toast("Copy failed — screenshot this strip"));
  };
  document.getElementById("stReset").onclick = () => { if(!window.confirm("Reset this browser only? Unsynced changes may be lost. Export a backup first. Shared cloud records will not be deleted."))return;try{ localStorage.removeItem("oracleIntelligence.shared.v1"); localStorage.removeItem(LS_KEY); }catch(e){return toast("Reset unavailable — browser storage could not be cleared");} location.reload(); };
}
function crm(id){ if(!S.state.companies[id]) S.state.companies[id] = {status:"New", activity:[]}; return S.state.companies[id]; }

/* ---------- utils ---------- */
const esc = s => String(s==null?"":s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today = () => new Date();
function daysSince(dstr){
  const d = new Date(dstr + "T00:00:00");
  if(isNaN(d)) return 9999;
  return Math.floor((today() - d) / 864e5);
}
function fmtDate(dstr){
  const d = new Date(dstr + "T00:00:00");
  if(isNaN(d)) return dstr;
  return d.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"2-digit"});
}
function toast(msg){
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(t._t); t._t = setTimeout(()=>t.classList.remove("show"), 2200);
}

/* ---------- Fit IQ (segment-aware scoring) ---------- */
const IND_W_ICP = {bfsi:18, health:15, energy:15, gov:13, telecom:13, logistics:12, realestate:11, aviation:11, retail:11, edu:10, industrial:10, hospitality:9, fintech:8, it:8};
const IND_W_STAFF = {it:15, fintech:12, telecom:10, health:9, retail:8, logistics:8, realestate:7, aviation:7, edu:6, bfsi:6, gov:4, hospitality:4, industrial:5, energy:5};
const SIZE_W = {"5000+":{ICP:8,STAFFING:9}, "1000-5000":{ICP:14,STAFFING:16}, "500-1000":{ICP:18,STAFFING:20}, "100-500":{ICP:16,STAFFING:18}, "<100":{ICP:9,STAFFING:12}, unk:{ICP:10,STAFFING:12}};
const SIZE_REASON = {
  "5000+":"Mega-enterprise: 6–12 month cycles, entrenched incumbents — Phase 2 nurture, don't lead with them (realistic for a new entrant)",
  "1000-5000":"Mid-to-large enterprise: real budgets, faster cycles — prime target for a new entrant",
  "500-1000":"Sweet spot for a new entrant: real IT needs, fast decisions, fewer procurement gates",
  "100-500":"Smaller team — sell pod/staffing first; projects when they trust you",
  "<100":"Micro company — founders decide fast; small pods and project work",
};
const TECH_W = {3:{ICP:10,STAFFING:30}, 2:{ICP:7,STAFFING:22}, 1:{ICP:3,STAFFING:10}};
const REGULATED = {bfsi:true, gov:true, health:true, fintech:true};

function fitIQ(c, sig){
  const seg = c.seg, reasons = [];
  const iw = seg==="ICP" ? IND_W_ICP : IND_W_STAFF;
  const iwMax = seg==="ICP" ? 18 : 15;
  const w = {ind: iw[c.ind]||6, size: SIZE_W[c.size][seg], tech: (TECH_W[c.tech]||TECH_W[1])[seg], hq: c.hq==="UAE"?8:5};
  let raw = w.ind + w.size + w.tech + w.hq, max = iwMax + 22 + 30 + 8;
  reasons.push(`${INDUSTRIES[c.ind].label} — industry weight for ${seg==="ICP"?"full-service":"staffing"} play (${w.ind}/${iwMax})`);
  reasons.push(SIZE_REASON[c.size] || SIZE_REASON.unk || "Capacity to buy");
  if(c.tech===3) reasons.push("Tech-first employer — engineering is core, fast decisions");
  else if(c.tech===2) reasons.push("Digitally mature — in-house IT team, buys specialist capacity");
  else reasons.push("Traditional enterprise — needs full-service delivery, longer cycles");
  if(seg==="ICP" && REGULATED[c.ind]) { raw += 6; max += 6; reasons.push("Regulated sector — certifications (ISO 27001/TISAX) are a door-opener"); }
  if(seg==="STAFFING" && c.hq==="UAE") reasons.push("UAE-HQ — no offshore team in place yet per our data (verify)");
  /* Budget-evidence criterion (from the playbook matrix): money actually moving in the last 90 days */
  if(sig){
    const recent = signalsOf(c.id).filter(s => daysSince(s.d) <= 90);
    if(recent.length){
      const moneyTypes = ["funding","contract","jobposting","expansion"];
      const money = recent.some(s => moneyTypes.includes(s.type));
      raw += money ? 7 : 4; max += 7;
      reasons.push(`Budget evidence: ${recent.length} signal${recent.length>1?"s":""} in last 90 days${money?" incl. funding/hiring/contract — money is moving":""}`);
    }
  }
  const score = Math.round(raw / max * 100);
  const tier = score>=68 ? "A" : score>=48 ? "B" : score>=30 ? "WATCH" : "ARCHIVE";
  return {score, tier, reasons};
}

/* ---------- Timing IQ (momentum) ---------- */
function signalsOf(id){ return (window.SEED_SIGNALS && window.SEED_SIGNALS[id]) || []; }

function signalScore(id){
  let best = 0, count = 0, latest = null;
  for(const s of signalsOf(id)){
    count++;
    const d = daysSince(s.d);
    const v = d<=14 ? 100 : d<=30 ? 72 : d<=60 ? 46 : d<=90 ? 26 : d<=365 ? 12 : 6;
    if(v>best) best = v;
    if(!latest || s.d>latest) latest = s.d;
  }
  return {best, count, bonus: Math.min(count-1,3)*4, latest};
}
function momentum(c, fit, sig){
  const sv = Math.min(100, sig.best + sig.bonus);
  const m = Math.round(fit.score*0.58 + sv*0.42);
  const latestAge = sig.latest ? daysSince(sig.latest) : null;
  const hot = fit.score>=48 && latestAge!=null && latestAge<=30;
  const warm = (fit.score>=48 && latestAge!=null && latestAge<=90) || (fit.score>=60);
  return {m, hot, warm, latestAge};
}

/* ---------- Offer IQ ---------- */
function offersFor(c, sig){
  if(typeof oracleMappedServices==='function'&&c.oracle){return oracleMappedServices(c).map(s=>({key:s.practice==='Partner delivery'?'aug':'project',label:s.name,desc:'Discovery hypothesis; delivery capability and requirement unconfirmed'}));}
  const types = signalsOf(c.id).map(s=>s.type);
  let keys = [];
  for(const t of types){ (SIGNAL_OFFER[t]||[]).forEach(k=>{ if(!keys.includes(k)) keys.push(k); }); }
  if(!keys.length) keys = SIGNAL_OFFER.default.slice();
  if(c.seg==="ICP" && !signalsOf(c.id).length && ["project","consult"].some(k=>!keys.includes(k)) && ["bfsi","health","gov","telecom","energy"].includes(c.ind)){
    keys = ["project","aug"]; // regulated majors with no fresh signal: lead with a pilot project
  }
  return keys.map(k => LADDER.find(l=>l.key===k)).filter(Boolean);
}

/* ---------- People IQ ---------- */
function liPeople(c, titles){ return "https://www.linkedin.com/search/results/people/?keywords=" + encodeURIComponent(`"${c.n.replace(/\(.*?\)/g,"").trim()}" ${titles}`); }
function gPeople(c, titles){ return "https://www.google.com/search?q=" + encodeURIComponent(`site:linkedin.com/in "${c.n.replace(/\(.*?\)/g,"").trim()}" ${titles}`); }
function liCompany(c){ return "https://www.linkedin.com/search/results/companies/?keywords=" + encodeURIComponent(c.n.replace(/\(.*?\)/g,"").trim()); }
function personasFor(c){ return PERSONAS[c.seg]; }

/* ---------- enrich + index ---------- */
function enrich(){
  S.companies = (window.OraclePages?window.OraclePages.activeCompanies(S.state):window.SEED_COMPANIES||[])
    .filter(c => c && c.id && c.n && INDUSTRIES[c.ind] && SIZE_W[c.size] && (c.seg==="ICP"||c.seg==="STAFFING"))
    .map(c => {
    const e = Object.assign({}, c);
    const sig = signalScore(e.id);
    e.fit = fitIQ(e, sig);
    e.mom = momentum(e, e.fit, sig);
    e.signals = signalsOf(e.id);
    e.crm = S.state.companies[e.id] || null;
    return e;
  });
  S.byId = Object.fromEntries(S.companies.map(c=>[c.id,c]));
}
function statusOf(c){ return (S.state.companies[c.id] && S.state.companies[c.id].status) || "New"; }
function crmHas(c){ return !!S.state.companies[c.id]; }

/* ---------- filtering ---------- */
function passFilters(c){
  const f = S.filters;
  if(f.ind!=="all" && c.ind!==f.ind) return false;
  if(f.seg!=="all" && c.seg!==f.seg) return false;
  if(f.tier!=="all" && c.fit.tier!==f.tier) return false;
  if(f.status!=="all"){
    if(f.status==="none" ? crmHas(c) : statusOf(c)!==f.status) return false;
  }
  if(f.city!=="all" && c.city!==f.city) return false;
  if(f.signal!=="all"){
    if(f.signal==="hot" ? !c.mom.hot : f.signal==="warm" ? !c.mom.warm : !c.signals.length) return false;
  }
  if(f.sizeband!=="all" && f.sizeband!==undefined){
    if(f.sizeband==="sub1000" ? !["<100","100-500","500-1000"].includes(c.size) : c.size!==f.sizeband) return false;
  }
  if(f.focus!=='all' && !isStarred(c)) return false;
  if(f.q){
    const q = f.q.toLowerCase();
    const hay = `${c.n} ${c.sub} ${c.city} ${INDUSTRIES[c.ind].label} ${c.note||""} ${c.signals.map(s=>s.h).join(" ")}`.toLowerCase();
    if(!hay.includes(q)) return false;
  }
  return true;
}
function filtered(){
  return S.companies.filter(c=>passFilters(c) && (S.view==="table" || S.view==="pipeline" && (mProspect(c)||crmHas(c)) || mProspect(c)));
}

/* ---------- Pitch IQ: 5 EmphoraSoft pitch areas per company ---------- */
const PITCH_ICP = {
  bfsi: [
    {t:"AI fraud & risk analytics", cap:"AI", w:"Real-time fraud scoring layer — our reference: 38% fraud-loss cut at a bank."},
    {t:"Instant onboarding & KYC automation", cap:"Data", w:"Automate AML/KYC checks — reference: loan approvals 3 days to 2 hours."},
    {t:"Digital banking & channel apps", cap:"Apps", w:"Next-gen mobile/web experiences under CBUAE open-finance rules."},
    {t:"Cloud & data platform modernization", cap:"Cloud", w:"Regulator-aligned data platform and sovereign-cloud migration."},
    {t:"Cybersecurity & compliance ops", cap:"Cyber", w:"ISO 27001-certified team: SOC monitoring, VAPT, audit readiness."},
  ],
  health: [
    {t:"Patient app & portal build", cap:"Apps", w:"Omni-channel patient experience wired into EMR/HIS."},
    {t:"Claims & RPA automation", cap:"Data", w:"Automate claims/TPA workflows — validate operational requirements."},
    {t:"EMR/HIS integration & interoperability", cap:"Data", w:"FHIR-based exchange, health information exchange/Riayati-ready."},
    {t:"AI triage & clinical analytics", cap:"AI", w:"Readmission, no-show and capacity prediction models."},
    {t:"Health-data security", cap:"Cyber", w:"DHA/HIPAA-aligned security program and audit support."},
  ],
  energy: [
    {t:"OT/IT security & compliance", cap:"Cyber", w:"Segmented, monitored OT networks to ADNOC/EWEC standards."},
    {t:"Predictive maintenance analytics", cap:"AI", w:"Sensor-data platforms to cut unplanned downtime."},
    {t:"Digital field-workforce apps", cap:"Apps", w:"Offline-first mobile tools for field crews."},
    {t:"Data historian & cloud lift", cap:"Cloud", w:"SCADA/historian data to a governed cloud platform."},
    {t:"AI demand forecasting", cap:"AI", w:"Load and production forecasting models."},
  ],
  retail: [
    {t:"Customer data platform & personalization", cap:"Data", w:"360-degree customer views plus recommendation engine."},
    {t:"Omnichannel e-commerce build", cap:"Apps", w:"Web/app storefronts with POS integration."},
    {t:"Supply chain & inventory AI", cap:"AI", w:"Demand forecasting and stock optimization."},
    {t:"Loyalty & Martech modernization", cap:"Apps", w:"Real-time loyalty engines and campaign tools."},
    {t:"Store & workforce digitization", cap:"Apps", w:"Tablet ops and workforce scheduling automation."},
  ],
  realestate: [
    {t:"PropTech platform build", cap:"Apps", w:"Portals, CRM and broker tools for a fast-moving market."},
    {t:"Smart building & IoT integration", cap:"Cloud", w:"BMS/IoT dashboards for portfolio owners."},
    {t:"Sales & CRM automation", cap:"Data", w:"Lead scoring for brokerage teams."},
    {t:"Project ERP & site analytics", cap:"Data", w:"Cost and schedule digitization for contractors."},
    {t:"Data-driven valuation models", cap:"AI", w:"AVM analytics on transaction data."},
  ],
  logistics: [
    {t:"Track & trace visibility platform", cap:"Apps", w:"End-to-end shipment visibility APIs."},
    {t:"Route optimization & fleet AI", cap:"AI", w:"Fuel and slot optimization models."},
    {t:"Warehouse automation", cap:"Data", w:"WMS buildout and robotics-ready integration."},
    {t:"Customs & document automation", cap:"Data", w:"RPA for clearance paperwork."},
    {t:"Secure messaging hubs", cap:"Cyber", w:"Port-community systems on hardened infrastructure."},
  ],
  aviation: [
    {t:"Crew & passenger apps", cap:"Apps", w:"Mobile tools for crew and ground ops."},
    {t:"MRO analytics", cap:"AI", w:"Maintenance prediction and parts optimization."},
    {t:"Booking & NDC API modernization", cap:"Data", w:"Offer/order APIs for retailing."},
    {t:"Cargo platform digitization", cap:"Apps", w:"Digital cargo booking and tracking."},
    {t:"OT/IoT security at airports", cap:"Cyber", w:"Hardened operational tech per GCAA guidance."},
  ],
  telecom: [
    {t:"Network analytics & assurance", cap:"AI", w:"Anomaly detection on network telemetry."},
    {t:"BSS/OSS modernization", cap:"Data", w:"Billing and order-management integration programs."},
    {t:"AI care assistants", cap:"AI", w:"Arabic/English support automation."},
    {t:"Content & media platforms", cap:"Apps", w:"Streaming and engagement products."},
    {t:"Cloud-native transformation", cap:"Cloud", w:"Containerization and platform engineering."},
  ],
  gov: [
    {t:"Digital services UX rebuild", cap:"Apps", w:"Citizen journeys redesigned, mobile-first."},
    {t:"Arabic-first AI assistants", cap:"AI", w:"Bilingual government service chat."},
    {t:"Identity & access platforms", cap:"Cyber", w:"Zero-trust, national ID integration."},
    {t:"Open-data & analytics portals", cap:"Data", w:"Published datasets with governance."},
    {t:"Case-management systems", cap:"Apps", w:"Permit, licensing and grievance workflows."},
  ],
  edu: [
    {t:"LMS & campus platform", cap:"Apps", w:"Modern LMS with parent/teacher apps."},
    {t:"Admissions CRM", cap:"Data", w:"Enquiry-to-enrolment funnel automation."},
    {t:"Learning analytics", cap:"AI", w:"Early-warning models for at-risk students."},
    {t:"Campus security & IoT", cap:"Cyber", w:"Child-safety-aligned CCTV, access, safeguarding logs."},
    {t:"Back-office automation", cap:"Data", w:"Fees, HR and transport ops automation."},
  ],
  hospitality: [
    {t:"Direct booking engine & channel manager", cap:"Apps", w:"Cut OTA commission with owned channels."},
    {t:"Guest-experience app", cap:"Apps", w:"Check-in, requests, upsells in one app."},
    {t:"Revenue-management AI", cap:"AI", w:"Dynamic pricing models."},
    {t:"F&B ops automation", cap:"Data", w:"Kitchen/POS analytics and inventory."},
    {t:"PMS & systems integration", cap:"Data", w:"Middleware across property systems."},
  ],
  industrial: [
    {t:"MES & IoT rollout", cap:"Cloud", w:"Production telemetry dashboards."},
    {t:"Predictive quality AI", cap:"AI", w:"Defect prediction from process data."},
    {t:"ERP integration", cap:"Data", w:"SAP/Oracle-era systems opened via APIs."},
    {t:"Energy analytics", cap:"AI", w:"Consumption monitoring and savings models."},
    {t:"Digital twin pilots", cap:"Cloud", w:"Twinverse-style simulation for plants."},
  ],
  fintech: [
    {t:"Payments platform scaling", cap:"Cloud", w:"Throughput and resilience engineering."},
    {t:"Risk & credit models", cap:"AI", w:"Underwriting and fraud model buildout."},
    {t:"Core ledger modernization", cap:"Data", w:"Event-ledger redesign for scale."},
    {t:"Regtech automation", cap:"Data", w:"Reporting and compliance pipelines."},
    {t:"Fraud & chargeback AI", cap:"AI", w:"Real-time transaction scoring."},
  ],
  it: [
    {t:"Platform & product engineering", cap:"Apps", w:"Scale their build with senior pods."},
    {t:"AI feature acceleration", cap:"AI", w:"Ship AI capabilities without hiring an ML team."},
    {t:"Cloud cost & reliability", cap:"Cloud", w:"SRE and FinOps practices."},
    {t:"Security engineering", cap:"Cyber", w:"AppSec and compliance hardening."},
    {t:"Data platform buildout", cap:"Data", w:"Pipelines and governance done right."},
  ],
};
const PITCH_STAFF = [
  {t:"Offshore delivery pod", cap:"Staffing", w:"5-15 FTE pod at 30-50% cost takeout; they keep client ownership and brand."},
  {t:"Bench capacity for new wins", cap:"Staffing", w:"Start engineers in 2-4 weeks when contracts land - no bench cost between deals."},
  {t:"Niche skills on demand", cap:"Staffing", w:"AI/ML, cloud and cybersecurity specialists without hiring risk or notice periods."},
  {t:"Follow-the-sun delivery", cap:"Staffing", w:"UAE hours plus India overnight equals near 24/7 velocity for their clients."},
  {t:"White-label overflow", cap:"Staffing", w:"We deliver under their brand when their team is over capacity."},
];
const SIGNAL_PITCH = {
  jobposting: {t:"Offshore the current hiring wave", cap:"Staffing", w:"They are hiring tech roles now - place the same capability offshore in 2-4 weeks at 30-50% less."},
  funding: {t:"Post-raise product velocity", cap:"Apps", w:"New capital means roadmap pressure - a dedicated pod ships faster than local hiring."},
  expansion: {t:"Build support for the expansion", cap:"Apps", w:"Growth plans need tech capacity without local hiring bottlenecks."},
  partnership: {t:"Deliver the announced partnership", cap:"Data", w:"Integration and delivery muscle behind the headline."},
  cost: {t:"Cost-takeout swap", cap:"Staffing", w:"Same output, 30-50% lower run rate - swap senior local roles for offshore."},
  leadership: {t:"First-100-days delivery win", cap:"Apps", w:"New leaders need a visible quick win - a 6-8 week proof-of-value project."},
  rebrand: {t:"Rebrand & platform revamp", cap:"Apps", w:"Web/app refresh sprint across all customer touchpoints."},
  "m&a": {t:"Post-merger integration", cap:"Data", w:"Systems and data consolidation after the deal."},
  regulatory: {t:"Compliance automation", cap:"Data", w:"Meet the new rule with automated reporting and controls."},
  product: {t:"Launch delivery partner", cap:"Apps", w:"Behind every launch is an integration and engineering push."},
  award: {t:"Scale on the momentum", cap:"Staffing", w:"Recognition brings inbound demand - flex capacity to catch it."},
  dt: {t:"Delivery partner for the program", cap:"Apps", w:"Announced AI/cloud/digital programs need delivery muscle - pods onboard in 2-4 weeks while their hiring lags."},
  contract: {t:"Staff the new contract", cap:"Staffing", w:"New wins need bench capacity fast - engineers start in 2-4 weeks, no bench cost between deals."},
  cyber: {t:"Security response & hardening", cap:"Cyber", w:"Incident or pressure opens the door to a 6-8 week security assessment and hardening sprint."},
};
function pitchAreas(c){
  if(typeof oracleMappedServices==='function'&&c.oracle){return oracleMappedServices(c).slice(0,5).map(s=>({t:s.name,cap:s.practice==='Partner delivery'?'Staffing':'Apps',w:'Verify customer requirement, sponsor, scope and offshore feasibility.'}));}
  let list = [];
  for(const s of (c.signals||[])){
    const p = SIGNAL_PITCH[s.type];
    if(p && !list.find(x=>x.t===p.t)) list.push(p);
  }
  const base = c.seg==="STAFFING" ? PITCH_STAFF : (PITCH_ICP[c.ind] || PITCH_ICP.industrial);
  for(const p of base){ if(list.length>=5) break; if(!list.find(x=>x.t===p.t)) list.push(p); }
  return list.slice(0,5);
}
/* ---------- EmphoraSoft Match: capability flavours × client ---------- */
const FLAVOURS = {
  AI:       {label:"AI",        oracleIntel:"Oracle Analytics and reporting; delivery capability to confirm",
             proof:"Client-approved reference required."},
  Data:     {label:"Data",      oracleIntel:"Oracle integrations, migration and financial reporting; scope to confirm",
             proof:"Client-approved reference required."},
  Cloud:    {label:"Cloud",     oracleIntel:"Oracle Cloud Infrastructure; scope to confirm",
             proof:"Client-approved reference required."},
  Cyber:    {label:"Cyber",     oracleIntel:"Legacy category; not a confirmed Oracle service offering",
             proof:"Client-approved reference required."},
  Apps:     {label:"Apps",      oracleIntel:"Oracle and NetSuite implementation, support and customisation",
             proof:"Client-approved reference required."},
  Staffing: {label:"Staffing", oracleIntel:"Offshore Oracle delivery from India; staffing and timing to confirm",
             proof:"Client-approved reference required."},
};
function flavoursFor(c){
  if(typeof oracleMappedServices==='function'&&c.oracle){return oracleMappedServices(c).slice(0,5).map(s=>({key:s.practice==='Partner delivery'?'Staffing':'Apps',label:s.practice,why:'Source-recorded Oracle relevance; requirement unconfirmed',pitch:s.name,src:'oracle',oracleIntel:s.name,proof:'Client-approved delivery capability required.'}));}
  const out = {}, order = [];
  const add = (key, why, pitch, src) => {
    if(!FLAVOURS[key] || out[key]) return;
    out[key] = {key, why, pitch, src}; order.push(key);
  };
  /* strongest evidence first: live signals decide which flavour is hot for THIS client */
  for(const s of (c.signals||[])){ const p = SIGNAL_PITCH[s.type]; if(p) add(p.cap, s.h, p.t, "signal"); }
  if(c.seg==="STAFFING"){
    add("Staffing", "IT-service seller — offshore pods protect their delivery margin and stretch capacity between wins", "Offshore delivery pod", "segment");
    add("Apps", "Senior pods extend their product-engineering capacity under their own brand", "White-label engineering capacity", "segment");
    add("AI", "AI/ML is the skill their clients demand most — place it offshore with no hiring risk", "AI/ML specialists on demand", "segment");
    add("Cloud", "Cloud, SRE and FinOps specialists with no bench cost between their deals", "Cloud specialists on demand", "segment");
    add("Cyber", "Security engineers on demand for their project pipeline", "Security engineers on demand", "segment");
  } else {
    const base = PITCH_ICP[c.ind] || PITCH_ICP.industrial;
    for(const p of base) add(p.cap, p.w, p.t, "industry");
  }
  return order.map(k => Object.assign(out[k], FLAVOURS[k]));
}

function seedPeopleOf(id){ return (window.SEED_PEOPLE && window.SEED_PEOPLE[id]) || []; }

/* ============================================================================
   v2.3.0 — watchlist, alerts, follow-ups, live client sweep, email patterns
   ========================================================================= */
const todayStr = () => new Date(Date.now()+4*3600000).toISOString().slice(0,10);

/* ---------- watchlist (item 6) ---------- */
function isStarred(c){ const r = S.state.companies[c.id]; return !!(r && r.star); }
function starCount(){ return Object.values(S.state.companies).filter(r=>r.star).length; }

/* ---------- follow-ups (item 12) ---------- */
function followupsDue(){
  const t = todayStr();
  return S.companies.filter(c=>{
    const r = S.state.companies[c.id];
    if(!r || !r.due || !r.nextAction) return false;
    if(["Client","Disqualified"].includes(r.status||"New")) return false;
    return r.due <= t;
  }).sort((a,b)=>(S.state.companies[a.id].due||"") < (S.state.companies[b.id].due||"") ? -1 : 1);
}
function duePill(due){
  const t = todayStr();
  const cls = due < t ? "overdue" : due === t ? "today" : "later";
  const lbl = due < t ? "OVERDUE " : due === t ? "DUE " : "DUE ";
  return `<span class="due-pill ${cls}">${lbl}${fmtDate(due)}</span>`;
}

/* ---------- alerts: new since last visit (item 10) ---------- */
function lastSeenDay(){ return S.state.settings.lastSeen ? String(S.state.settings.lastSeen).slice(0,10) : null; }
function isNewSignal(s){
  const ls = lastSeenDay(); if(!ls) return false;
  return s.d >= ls && daysSince(s.d) <= 30;
}
function newSignalCompanies(){ return S.companies.filter(c=>mProspect(c)&&c.signals.some(isNewSignal)); }
function newSignalCount(){ let n=0; for(const c of newSignalCompanies()) n += c.signals.filter(isNewSignal).length; return n; }
function markSeen(){ S.state.settings.lastSeen = new Date().toISOString(); saveState(); }

/* ---------- shared RSS-over-CORS-proxy fetcher (used by live wire + client sweep) ---------- */
async function rssViaProxies(feed, limit){
  limit = limit || 12;
  const parseXML = txt => {
    const doc = new DOMParser().parseFromString(txt, "text/xml");
    return [...doc.querySelectorAll("item")].slice(0,limit).map(it=>{
      const g = t => { const e = it.querySelector(t); return e ? e.textContent.trim() : ""; };
      const srcEl = it.querySelector("source");
      return { h: g("title"), u: g("link"), d: g("pubDate"), s: srcEl && srcEl.textContent ? srcEl.textContent.trim() : "" };
    }).filter(x=>x.h && x.u);
  };
  const xmlProxies = [
    "https://api.allorigins.win/raw?url=" + encodeURIComponent(feed),
    "https://api.codetabs.com/v1/proxy?quest=" + encodeURIComponent(feed),
  ];
  for(const px of xmlProxies){
    try{
      const ctl = new AbortController(); const t = setTimeout(()=>ctl.abort(), 9000);
      const r = await fetch(px, {signal: ctl.signal}); clearTimeout(t);
      if(!r.ok) continue;
      const items = parseXML(await r.text());
      if(items.length) return items;
    }catch(e){}
  }
  try{
    const ctl = new AbortController(); const t = setTimeout(()=>ctl.abort(), 9000);
    const r = await fetch("https://api.rss2json.com/v1/api.json?rss_url=" + encodeURIComponent(feed), {signal: ctl.signal});
    clearTimeout(t);
    const j = await r.json();
    if(j.status === "ok" && Array.isArray(j.items))
      return j.items.slice(0,limit).map(it=>({h:(it.title||"").trim(), u:(it.link||"").trim(), d:it.pubDate||"", s:it.author||""})).filter(x=>x.h && x.u);
  }catch(e){}
  return null;
}
function rssDate(dstr){ if(!dstr) return null; const d = new Date(dstr); return d && !isNaN(d) ? d.toISOString().slice(0,10) : null; }

/* ---------- headline classifier (client-side port of tools/fetch_signals.py) ---------- */
const LIVE_LEX = [
  ["cost",        "layoffs|job cuts|restructur\\w+|cost-?cut|downsiz|shut(s|ter|ting)? (plant|office|store)s?"],
  ["cyber",       "cyberattack|data breach|ransomware|hacked|phishing|cyber ?attack|data leak|information leak"],
  ["m\u0026a",         "acquir\\w+|merger|takeover|buyout|stake (in|sale|purchase)|ipo|listing on"],
  ["funding",     "rais\\w+ (us)?\\$|\\$?\\d[\\d.,]*\\s*(m|bn|million|billion).{0,30}(round|funding|invest)|series [abc]\\+?|seed round|valuation"],
  ["contract",    "wins? (a )?contract|award\\w* contract|selected as|preferred bidder|secures? (a )?(deal|contract)|awarded"],
  ["leadership",  "appoints?|appointed|named (ceo|cto|cio|cfo|chairman|md|managing director)|steps down|resign|joins as (ceo|cto|cio|cfo)|new (ceo|cto|cio|cfo)"],
  ["jobposting",  "hiring|job (openings|vacancies|fair)|careers (day|week|drive)|walk-?in (interview|day)|100\\+ (jobs|roles)|openings"],
  ["dt",          "digital transformation|ai-?powered|artificial intelligence|machine learning|cloud (migration|platform|computing)|data cent\\w+|smart (city|platform|services)|automation|digitis|digitiz|robotics|blockchain"],
  ["regulatory",  "licen[cs]e|regulator\\w*|approval|compliance|penalty|fined|regulation|framework|directive"],
  ["expansion",   "expansion|expands?|opens? (its |a |new )?(office|branch|facility|store|centre|center|hub)|enters? (the )?(market|region)|new (market|branch|facility|campus)"],
  ["partnership", "partners? (with|up)|partnership|signs? (an? )?(mou|agreement|deal)|joint venture|\\bjv\\b|collaborat\\w+|tie-?up"],
  ["product",     "launch(es|ed|ing)?|unveils?|debuts?|introduces?|rolls? out|new (app|platform|service|product|solution|feature)"],
  ["award",       "wins? (award|title|prize|honou?r)|recogni\\w+|ranked|named among|top \\d+"],
  ["rebrand",     "rebrand\\w*|renamed|new (brand )?identity"],
].map(([k,p])=>[k,new RegExp(p,"i")]);
const LIVE_NOISE = new RegExp("cricket|\\bipl\\b|t20|football (match|cup|league)|horse ?rac|lottery|weather forecast|box office|bollywood","i");
const COMMON_TOKENS = new Set(["enhance","impact","vision","focus","create","save","sav","stake","now","one","noon","mal","first","prime","palm","core","care","life","rise","peak","link","fuse","next","open"]);
function classifyLive(title){
  const t = title.toLowerCase();
  if(LIVE_NOISE.test(t)) return null;
  for(const [k,re] of LIVE_LEX) if(re.test(t)) return k;
  return null;
}
function liveMatch(c, title){
  const t = title.toLowerCase();
  const base = c.n.replace(/\(.*?\)/g,"").toLowerCase().trim();
  if(base && t.includes(base)) return true;
  const toks = base.split(/[^a-z0-9]+/).filter(x=>x.length>=3);
  const good = toks.filter(x=>x.length>=4 && !COMMON_TOKENS.has(x) && !/^\d+$/.test(x));
  if(good.length > 1) return good.every(g=>t.includes(g));
  if(good.length === 1) return t.includes(good[0]);
  return toks.length ? toks.every(x=>t.includes(x)) : false;
}

/* ---------- per-client live sweep (item 11 — "Fetch Recent Signals") ---------- */
async function fetchClientSignals(c, onStep){
  const name = c.n.replace(/\(.*?\)/g,"").trim().replace(/"/g,"");
  const feeds = [
    {label:"Google News", url:"https://news.google.com/rss/search?q=" + encodeURIComponent('"'+name+'" when:90d') + "&hl=en&gl=AE&ceid=AE:en"},
    {label:"Bing News",   url:"https://www.bing.com/news/search?q=" + encodeURIComponent('"'+name+'"') + "&format=rss"},
  ];
  const rec = S.state.companies[c.id] || {};
  const known = new Set([
    ...c.signals.map(s=>s.u),
    ...((rec.fetched)||[]).map(s=>s.u),
  ]);
  let checked = 0;
  const out = [];
  for(const f of feeds){
    if(onStep) onStep(`sweeping ${f.label}\u2026`);
    const items = await rssViaProxies(f.url, 15);
    if(!items) continue;
    for(const it of items){
      checked++;
      const d = rssDate(it.d); if(!d) continue;
      if(daysSince(d) > 120) continue;
      const h = it.h.replace(/\s+-\s+[^-]{3,40}$/, "").trim();
      if(!h || known.has(it.u)) continue;
      if(LIVE_NOISE.test(h.toLowerCase())) continue;
      if(!liveMatch(c, h)) continue;
      if(out.some(x=>x.u === it.u)) continue;
      known.add(it.u);
      out.push({d, type: classifyLive(h) || "news", h: h.slice(0,140), s: (it.s || f.label).slice(0,40), u: it.u, src: "live"});
    }
  }
  out.sort((a,b)=> a.d < b.d ? 1 : -1);
  return {items: out.slice(0,12), checked, fetchedAt: new Date().toISOString()};
}

/* ---------- email pattern guesser (item 13) ---------- */
function emailPatterns(c, fullName){
  const dom = (c.web||"").replace(/^https?:\/\//,"").replace(/^www\./,"").split("/")[0];
  if(!dom) return [];
  const parts = (fullName||"").trim().toLowerCase().split(/\s+/).filter(Boolean);
  if(parts.length < 1) return [];
  const first = parts[0].replace(/[^a-z]/g,""), last = (parts[parts.length-1]||"").replace(/[^a-z]/g,"");
  if(!first) return [];
  const pats = [];
  if(last){
    pats.push(`${first}.${last}@${dom}`);
    pats.push(`${first[0]}${last ? "."+last : ""}@${dom}`);
    pats.push(`${first}${last}@${dom}`);
    pats.push(`${first}_${last}@${dom}`);
  } else {
    pats.push(`${first}@${dom}`);
  }
  return [...new Set(pats)];
}

/* Detect changes in mounted form controls; exclude navigation/filter inputs. */
function workspaceFormChanges(rootId="viewRoot"){
 const root=document.getElementById(rootId);if(!root?.querySelectorAll)return [];
 const excluded=/^(?:m-|ai-|li-|fs-city$|fs-district$|fs-industry$|fs-date$|os-filter$|mt-filter$|op-filter$|pc-filter$|bulkStatus$|cvSearch$|fsCity$|fsSize$|fsStatus$|fsSignal$)/;
 return Array.from(root.querySelectorAll("input[id],textarea[id],select[id]")).flatMap(e=>{
  if(e.disabled||e.readOnly||excluded.test(e.id)||["hidden","button","submit","file","password"].includes(e.type))return [];
  if(e.type==="checkbox"||e.type==="radio")return e.checked!==e.defaultChecked?[{id:e.id,checked:e.checked}]:[];
  if(e.tagName==="SELECT"){const opts=Array.from(e.options),defaults=opts.filter(o=>o.defaultSelected);return e.multiple?[]:e.value!==(defaults.at(-1)||opts[0])?.value?[{id:e.id,value:e.value}]:[];}
  return e.value!==e.defaultValue?[{id:e.id,value:e.value}]:[];
 });
}
function workspaceEditsPending(rootId="viewRoot"){return workspaceFormChanges(rootId).length>0||rootId==="viewRoot"&&workspaceHasRememberedDraft();}

/* IDs created by independent clients must not depend on clock or array length. */
function workspaceRecordId(prefix){
 if(typeof crypto!=="undefined"&&typeof crypto.randomUUID==="function")return prefix+"-"+crypto.randomUUID();
 if(typeof crypto!=="undefined"&&typeof crypto.getRandomValues==="function"){const b=new Uint8Array(16);crypto.getRandomValues(b);return prefix+"-"+Array.from(b,x=>x.toString(16).padStart(2,"0")).join("");}
 return prefix+"-"+Date.now()+"-"+Math.random().toString(36).slice(2)+"-"+Math.random().toString(36).slice(2);
}

/* Only dirty-state metadata is retained here, never a copy of draft content. */
const workspaceDraftFlags=new Set();
function workspaceHasRememberedDraft(){return typeof S!=="undefined"&&workspaceDraftFlags.has(S.view);}
function workspaceRememberDraft(view,ignoreId=""){if(workspaceFormChanges("viewRoot").some(x=>x.id!==ignoreId))workspaceDraftFlags.add(view);}
function workspaceForgetDraft(view){workspaceDraftFlags.delete(view);}
function workspaceDiscardActiveDraft(){
 const editors={outreach:typeof OS==="undefined"?null:OS,meetings:typeof MT==="undefined"?null:MT,opportunities:typeof OP==="undefined"?null:OP,commercial:typeof PC==="undefined"?null:PC};
 if(editors[S.view])editors[S.view].draft=null;
 workspaceForgetDraft(S.view);
}
/* Explicitly guard destructive in-place controls, not only cross-workspace links. */
function workspaceConfirmDiscard(ignoreId="",message="Replace the current draft? Unsaved changes will be discarded."){
 return !(workspaceFormChanges("viewRoot").some(x=>x.id!==ignoreId)||(typeof workspaceHasRememberedDraft==="function"&&workspaceHasRememberedDraft()))||window.confirm(message);
}

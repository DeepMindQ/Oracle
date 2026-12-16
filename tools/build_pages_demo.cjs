// Regenerate after reviewing changes to the source research. Only this projection is loaded by Pages.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const {oracleAssess, ORACLE_POLICY: policy} = require("../assets/qualification.js");
require("../assets/discovery.js");
require("../assets/pages-demo.js");
const {safeURL} = DFDiscovery;
const file = path.resolve(__dirname, "../assets/pages-market.json");
const source = name => JSON.parse(fs.readFileSync(path.resolve(__dirname, "../data",name+".json")));
const labels = {health:"Healthcare",it:"IT services",industrial:"Industrial",logistics:"Logistics",
  retail:"Retail",bfsi:"Financial services",energy:"Energy",telecom:"Telecommunications",
  hospitality:"Hospitality",realestate:"Real estate",edu:"Education"};

function company(c) {
  const o = c.oracle, e = o.evidence, r = o.research || {};
  const fit = oracleAssess(c,c.swept);
  const proof = {};
  for (const [key,item] of Object.entries({
    business:e.core, location:e.market, team:e.headcount, technology:e.technology,
    news:e.news, revenue:e.revenue || r.revenue, vendor:r.implementationPartner,
    modules:r.oracleModules, hiring:r.hiring, offices:r.locations
  })) {
    if (item && safeURL(item.source) && item.value)
      proof[key] = {text:item.value, url:item.source, date:item.date, kind:item.dateType};
  }
  const profile = e.professionalProfile?.source;
  return {
    id:c.id, name:c.n, industry:labels[c.ind], market:o.market, city:c.city,
    web:safeURL(r.website?.source), linkedin:/^https:\/\/(?:[a-z]+\.)?linkedin\.com\/company\//i.test(profile)?profile:"",
    partner:o.segment==="oracleIT", product:o.relevance==="oracle-partner"?"Oracle & NetSuite":"NetSuite",
    services:fit.services.map(id=>policy.services.find(s=>s.id===id).name),
    entry:c.note?.match(/^Discovery hypothesis: (.+)$/)?.[1], proof, reviewed:c.swept,
    admitted:fit.admitted, blocked:fit.blocked, score:fit.score, factors:fit.factors,
    preferred:fit.preferred, gaps:fit.reasons
  };
}

function build() {
  const first=source("discovery-stage1"), second=source("discovery-stage2"), approved=source("companies");
  const pack=OraclePagesDemo.packForDemo(first,second,approved);
  // Quarantine is an audit list, never included in ranking or sales workflows.
  pack.quarantine=pack.quarantine.map(a=>({id:a["Account ID"],name:a["Account Name"],
    reasons:a.foundation.reasons,url:safeURL(a["Oracle Evidence URL"])}));
  const json=JSON.stringify({companies:approved.map(company),...pack,target:policy.target,segments:policy.segments});
  const names=[...first.accounts,...second].map(a=>a["Named Decision Maker"]||a["Named Decision Maker (verified in source)"])
    .filter(n=>n&&!/^not (publicly verified|applicable)/i.test(n)).map(n=>n.split(" (")[0]);
  if(names.some(n=>json.toLowerCase().includes(n.toLowerCase())) ||
     /[\w.%+-]+@[\w.-]+\.[a-z]{2,}|linkedin\.com\/(in|pub)\/|mailto:|tel:|\bCRM Notes\b|Named Decision Maker/i.test(json))
    throw new Error("Review the demo projection for personal data before publishing.");
  return json.replace(/\},\{\"Account ID\"/g,'},\n{"Account ID"')+"\n";
}
module.exports={build,company,file};
if(require.main===module)fs.writeFileSync(file,build());

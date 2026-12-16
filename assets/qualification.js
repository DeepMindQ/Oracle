/* Mission 90 eligibility — no assumptions about private ownership or contracting. */
"use strict";
function qualify(c, q={}, signals=[], now="2026-12-15"){
  q=q&&typeof q==="object"?q:{};
  const n=Number.isInteger(q.headcount)&&q.headcount>0?q.headcount:null;
  const privateProof=q.ownership==="private"&&typeof q.evidence==="string"&&q.evidence.trim().length>0;
  const explicitPublic=["government","government-owned"].includes(q.ownership);
  const govt=c.ind==="gov"||/\.gov\.ae$/i.test(c.web||"")||/\bgovernment[- ]owned\b|\bstate[- ]owned\b|\bgovernment department\b/i.test((c.note||"")+" "+(c.sub||""));
  const coreKnown=["non-it","it"].includes(q.core);
  const tech=q.core==="it"||(!coreKnown&&c.ind==="it");
  const ambiguous=!coreKnown&&["fintech","telecom","edu"].includes(c.ind)&&/\b(?:software|platform|edtech|fintech|technology|tech company|digital agency|saas)\b/i.test(c.sub||"");
  const reasons=[];
  let route=tech?"partner":"direct";
  if(govt||explicitPublic||n>=10000||q.offshore==="no"){route="archive";reasons.push(govt||explicitPublic?"Public-sector exclusion":n>=10000?"10,000+ employees":"Offshore contracting not possible");}
  else if(ambiguous){route="research";reasons.push("Core business needs verification");}
  else if(!privateProof||n===null||q.offshore!=="yes"||!["non-it","it"].includes(q.core)||n>3000&&(q.requirement!=="yes"||q.buyer!=="yes")||n<50&&q.requirement!=="yes"){
    route="research";if(!privateProof)reasons.push("Private ownership unverified");if(n===null)reasons.push("Exact employee count unverified");if(q.offshore!=="yes")reasons.push("Offshore contracting unverified");if(!["non-it","it"].includes(q.core))reasons.push("Core business unverified");if(n!==null&&((n>3000&&(q.requirement!=="yes"||q.buyer!=="yes"))||(n<50&&q.requirement!=="yes")))reasons.push("Exception requires confirmed need and, for larger accounts, an accessible buyer");
  }
  const recent=signals.filter(s=>s.d&&s.d<=now&&(Date.parse(now)-Date.parse(s.d))/86400000<=90);
  const factors=[["Confirmed requirement",20,q.requirement==="yes"],["Growth / financial capacity",15,q.growth==="yes"],["Operational complexity",15,q.complexity==="yes"],["Buyer accessibility",15,q.buyer==="yes"],["Simple procurement",10,q.procurement==="yes"],["Offshore eligibility",10,q.offshore==="yes"],["90-day feasibility",10,q.cycle==="yes"],["Recurring potential",5,q.recurring==="yes"]];
  const score=privateProof?factors.reduce((v,[,w,y])=>v+(y?w:0),0):0;
  const quick=route==="direct"&&score>=65&&q.requirement==="yes"&&q.buyer==="yes"&&q.cycle==="yes"&&q.procurement==="yes";
  const band=n!==null?(n<50?"10–49 / smaller":n<=100?"50–100":n<=300?"101–300":n<=500?"301–500":n<=1000?"501–1,000":n<=3000?"1,001–3,000":n<10000?"3,001–9,999":"10,000+"):(c.size||"Unknown");
  const segment=tech?"IT partnership":ambiguous?"Core business unclear":"Non-IT candidate";
  const priority=n!==null?(n>=100&&n<=500?3:n>=50&&n<=1000?2:1):c.size==="100-500"?3:c.size==="500-1000"?2:1;
  return {route,segment,score,quick,band,priority,reasons,factors,recent:recent.length};
}
if(typeof module!=="undefined")module.exports={qualify};

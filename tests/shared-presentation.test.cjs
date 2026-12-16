const fs=require("node:fs"),assert=require("node:assert/strict"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const f=read("assets/forecast.js"),e=read("assets/executive-report.js"),g=read("assets/growth.js"),c=read("assets/crm.js");
assert(!f.includes('id="rf-target"'));assert(!f.includes('Agreed target'));assert(!g.includes('Commitment objective'));assert(!e.includes('Commitment target:'));assert(!e.includes('Target gap'));assert(!/500[,. ]?000|500\s?[kK]/.test(f+e+g));
for(const k of ["prepBtn","printBtn","drStatus","actNote","addAct","saveCrm","drDue","drNext","a360Panel(c)","cvPanel(c)","riPanel(c)","mtProfile(c)","pcProfile(c)"])assert(c.includes(k),k);
for(const k of ["brief","research","signals","strategy","people","engagement","commercial","activity"])assert(c.includes("dr-jump-"+k),k);
console.log("PASS shared view, no unagreed financial target presentation, existing account actions retained");

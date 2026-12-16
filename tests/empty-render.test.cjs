const fs=require("node:fs");const assert=require("node:assert/strict");
const nodes={};const el=id=>nodes[id]||(nodes[id]={id,innerHTML:"",textContent:"",value:"",classList:{add(){},remove(){},toggle(){}},addEventListener(){},setAttribute(){},style:{},querySelector(){return null},remove(){}});
const document={getElementById:el,addEventListener(){},querySelectorAll(){return[]},querySelector(){return null},body:{appendChild(){}},activeElement:{tagName:"BODY"}};
const window={addEventListener(){}};const localStorage={getItem(){return JSON.stringify({companies:{},settings:{lastBrief:new Date().toISOString().slice(0,10)}})},setItem(){},removeItem(){}};
// Verify UAE midnight boundary independently of runner timezone.
{
 const vm=require("node:vm");
 const context={document:{addEventListener(){}},Date:class extends Date{static now(){return Date.parse("2026-12-15T20:01:00Z");}}};
 vm.createContext(context);
 vm.runInContext(fs.readFileSync("assets/outreach.js","utf8"),context);
 assert.equal(vm.runInContext("osDay()",context),"2026-12-16");
 assert.equal(vm.runInContext("osDatePlus(3)",context),"2026-12-19");
 const clock=fs.readFileSync("assets/core.js","utf8").match(/^const todayStr = .*;$/m)[0];
 vm.runInContext(clock,context);
 assert.equal(vm.runInContext("todayStr()",context),"2026-12-16");
}
const src=["data/companies.js","data/signals.js","assets/core.js","assets/views.js","assets/qualification.js","assets/mission.js","data/account-research.js","data/sweep-health.js","assets/business-signals.js","assets/account360.js","data/executive-research.js","assets/executives.js","assets/outreach.js","data/field-intelligence.js","assets/field-sales.js","assets/meetings.js","assets/opportunities.js","assets/commercial.js","data/linkedin-intelligence.js","assets/linkedin-intelligence.js","assets/forecast.js","data/oracle-intel-intelligence.js","assets/intelligence.js","assets/executive-report.js","assets/growth.js","data/revenue-intelligence.js","data/p2-model.js","assets/revenue-intelligence.js","assets/state-integrity.js","assets/crm.js"].map(p=>fs.readFileSync(p,"utf8")).join("\n");
const result=new Function("window","document","localStorage","fetch",src+`
liveWire=()=>{};
if(S.companies.length!==0)throw Error("Expected empty universe");
const views=["mission","today","radar","actions","direct","partners","research","archive","signals","people","table","pipeline","match","outreach","field","meetings","opportunities","commercial","forecast","linkedin","intelligence","executive"];
for(const view of views){S.view=view;render();if(!document.getElementById("viewRoot").innerHTML.trim())throw Error("Empty rendering: "+view);}
return views.length;`)(window,document,localStorage,async()=>{throw Error("offline smoke")});
console.log("PASS empty workspace: "+result+" views render without seeded records in VM harness");

// D1 workspace snapshot, compare-and-swap revision. No unauthenticated caller.
import Integrity from "./assets/state-integrity.js";
import companies from "./data/companies.json" with {type:"json"};
const canonicalIds=new Set(companies.map(c=>c.id));
const MAX=Integrity.MAX,initial='{"companies":{}}';
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Vary":"Cookie"}});
const object=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
const safeKey=k=>!["__proto__","constructor","prototype"].includes(k);
function safe(x,depth=0){
 if(depth>40)return false;
 if(x===null||typeof x==="boolean"||typeof x==="string")return true;
 if(typeof x==="number")return Number.isFinite(x);
 if(Array.isArray(x))return x.every(v=>safe(v,depth+1));
 return object(x)&&Object.keys(x).every(k=>safeKey(k)&&safe(x[k],depth+1));
}
export function validState(s){return !!s&&typeof s==="object"&&!Array.isArray(s)&&!Object.hasOwn(s,"settings")&&Integrity.errors(s,canonicalIds).length===0;}
async function initialize(db){
 await db.batch([db.prepare("CREATE TABLE IF NOT EXISTS crm_workspace (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, state_json TEXT NOT NULL, updated_at TEXT NOT NULL)"),db.prepare("INSERT OR IGNORE INTO crm_workspace(id,revision,state_json,updated_at) VALUES(1,0,?,?)").bind(initial,new Date().toISOString())]);
}
async function read(db){
 const row=await db.prepare("SELECT revision,state_json,updated_at FROM crm_workspace WHERE id=1").first();
 if(!row)throw Error("Missing workspace");
 return {revision:row.revision,state:JSON.parse(row.state_json),updatedAt:row.updated_at};
}
async function payload(req){
 if(Number(req.headers.get("Content-Length")||0)>MAX+1024)throw Error("size");
 const reader=req.body?.getReader();if(!reader)throw Error("body");
 let n=0,parts=[];for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>MAX+1024){await reader.cancel();throw Error("size");}parts.push(value);}
 return JSON.parse(await new Blob(parts).text());
}
export async function sharedState(req,env){
 const db=env.CRM_DB;if(!db)return json({error:"Shared database not configured"},503);
 if(req.method!=="GET"&&req.method!=="PUT")return json({error:"Method not allowed"},405);
 if(req.method==="PUT"&&(req.headers.get("Origin")!==new URL(req.url).origin||!/^application\/json(?:;|$)/i.test(req.headers.get("Content-Type")||"")))return json({error:"Forbidden"},403);
 let p,serialized;
 if(req.method==="PUT"){
  try{p=await payload(req);if(!Number.isSafeInteger(p?.revision)||p.revision<0||!validState(p.state))return json({error:"Invalid CRM state"},400);serialized=JSON.stringify(p.state);if(new TextEncoder().encode(serialized).length>MAX)return json({error:"Workspace exceeds current 1.5 MB save limit"},413);}
  catch(e){return json({error:e.message==="size"?"Workspace exceeds current save limit":"Invalid CRM request"},e.message==="size"?413:400);}
 }
 try{
  await initialize(db);
  if(req.method==="GET")return json(await read(db));
  const prior=await read(db);
  if(prior.revision!==p.revision)return json({error:"Revision conflict",...prior},409);
  if(p.restore!==true&&Integrity.historyLoss(prior.state,p.state))return json({error:"Ordinary save cannot remove acknowledged business history. Recover cloud records or explicitly confirm a backup restore."},422);
  if(p.restore!==true&&Integrity.duplicateOutreach(prior.state,p.state))return json({error:"Duplicate outreach detected in concurrent updates. Reconcile local records before saving."},422);
  if(Integrity.newPrivate(p.state,prior.state))return json({error:"Private contact imports cannot be saved to shared CRM; use the encrypted contact vault."},422);
  const updatedAt=new Date().toISOString(),result=await db.prepare("UPDATE crm_workspace SET state_json=?, revision=revision+1, updated_at=? WHERE id=1 AND revision=?").bind(serialized,updatedAt,p.revision).run();
  if(result.meta?.changes!==1)return json({error:"Revision conflict",...await read(db)},409);
  return json({revision:p.revision+1,state:p.state,updatedAt});
 }catch{return json({error:"Shared database unavailable; keep local changes and retry"},503);}
}

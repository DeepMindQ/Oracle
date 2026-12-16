import {sharedState} from './shared-state.mjs';
// EmphoraSoft production access boundary. No credentials in source.
const enc=new TextEncoder(), cookie="__Host-oracle-intel_session", ttl=8*60*60;
const vaultCookie="__Host-oracle-intel_vault";
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
const un64=s=>Uint8Array.from(atob(s.replaceAll("-","+").replaceAll("_","/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY"};
const reply=(body,status=200,extra={})=>new Response(body,{status,headers:{...headers,...extra}});
const json=(obj,status=200,extra={})=>reply(JSON.stringify(obj),status,{"Content-Type":"application/json; charset=utf-8",...extra});
const setCookie=(name,value,max)=>name+"="+value+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age="+max;
const cookieValue=(token,max)=>setCookie(cookie,token,max);
const readCookie=(req,name)=>(req.headers.get("Cookie")||"").split(";").map(x=>x.trim()).find(x=>x.startsWith(name+"="))?.slice(name.length+1)||"";
async function vaultWrapKey(env){return crypto.subtle.importKey("raw",await crypto.subtle.digest("SHA-256",enc.encode("oracle-intel-vault-wrap-v1:"+env.SESSION_SECRET)),{name:"AES-GCM"},false,["encrypt","decrypt"]);}
async function sealVault(raw,session,env){const iv=crypto.getRandomValues(new Uint8Array(12));return b64(iv)+"."+b64(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode("oracle-intel-vault-v1:"+session)},await vaultWrapKey(env),raw));}
async function openVault(value,session,env){
 if(!/^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{64}$/.test(value))return null;
 try{const [iv,cipher]=value.split(".");const raw=new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv:un64(iv),additionalData:enc.encode("oracle-intel-vault-v1:"+session)},await vaultWrapKey(env),un64(cipher)));if(raw.length!==32)return null;const result=b64(raw);raw.fill(0);return result;}catch{return null;}
}
async function readVaultKey(req){
 if(!/^text\/plain(?:;|$)/i.test(req.headers.get("Content-Type")||"")||!req.body)return null;
 const reader=req.body.getReader();let n=0,parts=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>43){await reader.cancel();return null;}parts.push(value);}const k=await new Blob(parts).text();if(!/^[A-Za-z0-9_-]{43}$/.test(k))return null;const raw=un64(k);if(raw.length!==32||b64(raw)!==k)return null;return raw;}catch{return null;}
}
async function key(env){return crypto.subtle.importKey("raw",enc.encode(env.SESSION_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);}
function message(payload,env){return enc.encode("oracle-intel-session-v1:"+payload+":"+env.APP_PASSWORD);}
async function token(env){const p=Math.floor(Date.now()/1000+ttl)+"."+b64(crypto.getRandomValues(new Uint8Array(24)));return p+"."+b64(await crypto.subtle.sign("HMAC",await key(env),message(p,env)));}
// Signed cookies remain compatible with existing sessions. Persist only token hashes,
// never passwords or vault keys. Revocation survives Worker restarts and isolates.
async function verifiedSession(req,env){
 const t=readCookie(req,cookie);if(!/^\d{10,12}\.[A-Za-z0-9_-]{32}\.[A-Za-z0-9_-]{43}$/.test(t))return null;
 const [e,n,s]=t.split("."),now=Math.floor(Date.now()/1000);if(+e<=now||+e>now+ttl)return null;
 try{if(await crypto.subtle.verify("HMAC",await key(env),un64(s),message(e+"."+n,env)))return {token:t,expires:Number(e)};}catch{}
 return null;
}
async function sessionHash(session){return b64(await crypto.subtle.digest("SHA-256",enc.encode(session.token)));}
async function ensureSessionStore(db){await db.prepare("CREATE TABLE IF NOT EXISTS auth_revocations (token_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL)").run();}
async function sessionAccess(req,env){
 const session=await verifiedSession(req,env);if(!session)return 401;
 try{
  const db=env.CRM_DB,hash=await sessionHash(session);
  let row;const lookup=()=>db.prepare("SELECT token_hash FROM auth_revocations WHERE token_hash=? AND expires>?").bind(hash,Math.floor(Date.now()/1000)).first();
  try{row=await lookup();}catch{await ensureSessionStore(db);row=await lookup();}
  return row?401:200;
 }catch{return 503;}
}
async function revokeSession(req,env){
 const session=await verifiedSession(req,env);if(!session)return;
 const db=env.CRM_DB;await ensureSessionStore(db);
 await db.batch([db.prepare("INSERT OR IGNORE INTO auth_revocations(token_hash,expires) VALUES(?,?)").bind(await sessionHash(session),session.expires),db.prepare("DELETE FROM auth_revocations WHERE expires<=?").bind(Math.floor(Date.now()/1000))]);
}
async function equal(a,b){const [x,y]=await Promise.all([crypto.subtle.digest("SHA-256",enc.encode(a)),crypto.subtle.digest("SHA-256",enc.encode(b))]);const u=new Uint8Array(x),v=new Uint8Array(y);let d=0;for(let i=0;i<u.length;i++)d|=u[i]^v[i];return d===0;}
function page(){
 const nonce=b64(crypto.getRandomValues(new Uint8Array(18)));
 const script='const f=document.querySelector("form"),p=document.querySelector("input"),m=document.querySelector("#msg"),b=document.querySelector("button");f.addEventListener("submit",async e=>{e.preventDefault();if(b.disabled)return;b.disabled=true;m.textContent="Signing in…";try{const r=await fetch("/__auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password:p.value}),credentials:"same-origin"});if(!r.ok){m.textContent=r.status===429?"Too many attempts. Try again later.":r.status===503?"Workspace setup is incomplete.":"Incorrect password or sign-in unavailable.";return;}const s=await r.json(),raw=new TextEncoder().encode(p.value),material=await crypto.subtle.importKey("raw",raw,"PBKDF2",false,["deriveBits"]);raw.fill(0);const salt=Uint8Array.from(atob(s.salt.replaceAll("-","+").replaceAll("_","/").padEnd(Math.ceil(s.salt.length/4)*4,"=")),c=>c.charCodeAt(0));const k=new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt,iterations:1000000},material,256));const code=btoa(String.fromCharCode(...k)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");k.fill(0);const saved=await fetch("/__auth/vault",{method:"POST",headers:{"Content-Type":"text/plain"},body:code,credentials:"same-origin",cache:"no-store"});if(!saved.ok)throw Error("Session setup failed");p.value="";location.replace("/");}catch{m.textContent="Sign-in failed. Check your browser and connection.";}finally{p.value="";b.disabled=false;}});';
 return reply('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EmphoraSoft Growth Intelligence | Sign in</title><style nonce="'+nonce+'">*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f5f7;color:#18202d;font:16px system-ui,sans-serif;padding:24px}form{width:min(100%,400px);padding:32px;background:white;border:1px solid #cbd5e1;border-radius:16px}h1{font-size:24px}.release{font-size:12px;color:#64748b}label,input,button{display:block;width:100%}input,button{font:inherit;padding:12px;margin:8px 0 16px;border-radius:8px;border:1px solid #94a3b8}button{background:#24677b;color:white;border:0;font-weight:600}#msg{color:#a32222;min-height:24px}</style><form><h1>EmphoraSoft Growth Intelligence</h1><p>Mission 1400 · Global Oracle intelligence · Private workspace</p><p class="release">Release v3.1.20 · P1</p><label for="pw">Application password</label><input id="pw" type="password" required maxlength="256" autocomplete="off"><button>Sign in</button><p id="msg" role="status"></p></form><script nonce="'+nonce+'">'+script+'</script></html>',200,{"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"});
}
export default {async fetch(req,env){
 const url=new URL(req.url),path=url.pathname;
 if(typeof env.APP_PASSWORD!=="string"||!env.APP_PASSWORD||typeof env.SESSION_SECRET!=="string"||env.SESSION_SECRET.length<43||!env.ASSETS||!env.LOGIN_LIMIT)return reply("Private workspace: server configuration incomplete.",503);
 if(path==="/__auth/login"||path==="/__auth/logout"){
  if(req.method!=="POST")return reply("Method not allowed",405,{"Allow":"POST"});
  if(req.headers.get("Origin")!==url.origin)return reply("Forbidden",403);
  if(path.endsWith("/logout")){try{await revokeSession(req,env);}catch{return json({error:"Secure sign-out unavailable; retry."},503);}const r=json({ok:true},200,{"Set-Cookie":cookieValue("",0)});r.headers.append("Set-Cookie",setCookie(vaultCookie,"",0));return r;}
  const {success}=await env.LOGIN_LIMIT.limit({key:req.headers.get("CF-Connecting-IP")||"unknown"});
  if(!success)return json({error:"Too many attempts"},429,{"Retry-After":"60"});
  if(!/^application\/json(?:;|$)/i.test(req.headers.get("Content-Type")||""))return json({error:"Unsupported content type"},415);
  if(Number(req.headers.get("Content-Length")||0)>4096)return json({error:"Request too large"},413);
  let p;try{const reader=req.body.getReader();let n=0,parts=[];for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>4096){await reader.cancel();return json({error:"Request too large"},413);}parts.push(value);}p=JSON.parse(await new Blob(parts).text());}catch{return json({error:"Invalid request"},400);}
  if(typeof p?.password!=="string"||p.password.length>256||!(await equal(p.password,env.APP_PASSWORD)))return json({error:"Invalid password"},401);
  const v=await env.ASSETS.fetch(new Request(new URL("/data/oracle-intel-contact-vault.json",url)));
  if(!v.ok)return json({error:"Vault unavailable"},503);
  const {salt,format}=await v.json();if(format!=="oracle-intel-contact-vault-v2"||!/^[A-Za-z0-9_-]{22}$/.test(salt))return json({error:"Vault unavailable"},503);
  try{await ensureSessionStore(env.CRM_DB);}catch{return json({error:"Secure session service unavailable"},503);}
  return json({ok:true,salt},200,{"Set-Cookie":cookieValue(await token(env),ttl)});
 }
 if(path==="/__auth/vault"||path==="/__auth/resume"){
  if(req.method!=="POST")return reply("Method not allowed",405,{"Allow":"POST"});
  if(req.headers.get("Origin")!==url.origin)return reply("Forbidden",403);
  const access=await sessionAccess(req,env);if(access!==200)return json({error:access===503?"Secure session service unavailable":"Authentication required"},access);
  const session=readCookie(req,cookie),remaining=Number(session.split(".")[0])-Math.floor(Date.now()/1000);
  if(remaining<=0)return json({error:"Session expired"},401);
  if(path.endsWith("/resume")){const key=await openVault(readCookie(req,vaultCookie),session,env);return key?json({key}):json({error:"Unlock required"},409);}
  const raw=await readVaultKey(req);if(!raw)return json({error:"Invalid vault key"},400);
  try{return json({ok:true},200,{"Set-Cookie":setCookie(vaultCookie,await sealVault(raw,session,env),remaining)});}finally{raw.fill(0);}
 }
 const access=await sessionAccess(req,env);if(access===503)return reply("Secure session service unavailable. Retry without resetting browser storage.",503);
 if(access!==200){
  if(req.method==="GET"&&(path==="/"||path==="/index.html"||(req.headers.get("Accept")||"").includes("text/html")))return page();
  return reply("Authentication required",401);
 }
 if(path.startsWith("/__auth/"))return reply("Not found",404);
 if(path==="/api/state")return sharedState(req,env);
 if(path==="/api"||path.startsWith("/api/"))return json({error:"Not found"},404);
 if(req.method!=="GET"&&req.method!=="HEAD")return reply("Method not allowed",405);
 const a=await env.ASSETS.fetch(req),h=new Headers(a.headers);for(const [k,v] of Object.entries(headers))h.set(k,v);h.set("Vary","Cookie");return new Response(a.body,{status:a.status,statusText:a.statusText,headers:h});
}};

import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
import {gzipSync} from "node:zlib";
import {pbkdf2Sync} from "node:crypto";
import worker from "../worker.mjs";
import {fixtureDB} from "./p1-db-fixture.mjs";
const origin="https://oracle-intelligence.growth360.workers.dev";
const salt=Buffer.alloc(16,7).toString("base64url");
const env={CRM_DB:fixtureDB(),APP_PASSWORD:"synthetic-test-password",SESSION_SECRET:"synthetic-test-secret-".repeat(4),LOGIN_LIMIT:{limit:async()=>({success:true})},ASSETS:{fetch:async req=>new URL(req.url).pathname.endsWith("oracle-intel-contact-vault.json")?Response.json({format:"oracle-intel-contact-vault-v2",salt}):new Response("workspace asset")}};
const session="__Host-oracle-intel_session",vault="__Host-oracle-intel_vault";
const keyA=Buffer.alloc(32,5).toString("base64url"),keyB=Buffer.alloc(32,6).toString("base64url");
const cookie=(r,name)=>{const v=r.headers.getSetCookie().find(x=>x.startsWith(name+"="));assert.ok(v);return v.split(";")[0];};
function call(path,{method="POST",cookies=[],body,contentType,from=origin}={}){
 const headers={Origin:from,Accept:"application/json"};
 if(cookies.length)headers.Cookie=cookies.join("; ");
 if(contentType)headers["Content-Type"]=contentType;
 return worker.fetch(new Request(origin+path,{method,headers,body}),env);
}
async function login(){const r=await call("/__auth/login",{body:JSON.stringify({password:env.APP_PASSWORD}),contentType:"application/json"});assert.equal(r.status,200);assert.equal((await r.json()).salt,salt);return cookie(r,session);}
async function store(s,key){const r=await call("/__auth/vault",{cookies:[s],body:key,contentType:"text/plain"});assert.equal(r.status,200);const raw=r.headers.getSetCookie()[0];assert.match(raw,/Secure; HttpOnly; SameSite=Strict/);assert.ok(!raw.includes(key));return cookie(r,vault);}
test("three independent browser sessions restore only their own vault key and keep server authentication",async()=>{
 const sessions=await Promise.all([login(),login(),login()]);
 assert.equal(new Set(sessions).size,3);
 const keys=[keyA,keyB,Buffer.alloc(32,9).toString("base64url")];
 const wrapped=await Promise.all(sessions.map((s,i)=>store(s,keys[i])));
 for(let i=0;i<3;i++){
  for(let reload=0;reload<2;reload++){
   const r=await call("/__auth/resume",{cookies:[sessions[i],wrapped[i]]});
   assert.equal(r.status,200);assert.equal((await r.json()).key,keys[i]);assert.match(r.headers.get("Cache-Control"),/no-store/);
   assert.equal((await call("/data/oracle-intel-contact-vault.json",{method:"GET",cookies:[sessions[i]]})).status,200);
  }
 }
 assert.equal((await call("/__auth/resume",{cookies:[sessions[0],wrapped[1]]})).status,409);
 assert.equal((await call("/__auth/resume",{cookies:[sessions[0]]})).status,409);
 assert.equal((await call("/__auth/resume",{cookies:[wrapped[0]]})).status,401);
 assert.equal((await call("/__auth/resume",{cookies:[sessions[0],wrapped[0]],from:"https://untrusted.example"})).status,403);
 assert.equal((await call("/__auth/vault",{body:keyA,contentType:"text/plain"})).status,401);
 assert.equal((await call("/__auth/vault",{cookies:[sessions[0]],body:"x".repeat(44),contentType:"text/plain"})).status,400);
 assert.equal((await call("/api/state",{method:"GET"})).status,401);
 const tampered=wrapped[0].slice(0,-2)+(wrapped[0].endsWith("AA")?"BB":"AA");
 assert.equal((await call("/__auth/resume",{cookies:[sessions[0],tampered]})).status,409);
 const out=await call("/__auth/logout",{cookies:[sessions[0],wrapped[0]]});
 assert.equal(out.status,200);for(const name of [session,vault])assert.match(out.headers.getSetCookie().find(x=>x.startsWith(name+"=")),/Max-Age=0/);
 assert.equal((await call("/__auth/resume")).status,401);
 assert.equal((await call("/__auth/resume",{cookies:[sessions[0],wrapped[0]]})).status,401,"revoked session replay");
 for(let i=1;i<3;i++)assert.equal((await call("/__auth/resume",{cookies:[sessions[i],wrapped[i]]})).status,200,"unrelated session unaffected");
});
test("expired server session cannot restore a wrapped vault key",async t=>{
 const s=await login(),v=await store(s,keyA),now=Date.now();
 t.mock.method(Date,"now",()=>now+9*60*60*1000);
 assert.equal((await call("/__auth/resume",{cookies:[s,v]})).status,401);
});
test("real client vault restores on load, wipes memory on pagehide, reloads BFCache and preserves CRM host",async()=>{
 const code=await readFile(new URL("../assets/contact-vault.js",import.meta.url),"utf8");
 const syncCode=await readFile(new URL("../assets/shared-crm.js",import.meta.url),"utf8");
 assert.match(syncCode,/hostname==="oracle-intelligence\.growth360\.workers\.dev"/);
 assert.doesNotMatch(syncCode,/shanker001/);
 const password="synthetic-recovery-password",raw=pbkdf2Sync(password,Buffer.from(salt,"base64url"),1000000,32,"sha256"),fixtureKey=raw.toString("base64url"),iv=crypto.getRandomValues(new Uint8Array(12)),format="oracle-intel-contact-vault-v2";
 const k=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["encrypt"]);
 const ciphertext=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode(format)},k,gzipSync(JSON.stringify({format:"oracle-intel-private-contacts-v1",country:"United Arab Emirates",contacts:[]})));
 const envelope={format,algorithm:"AES-256-GCM",encoding:"gzip+base64url",kdf:"PBKDF2-HMAC-SHA256",iterations:1000000,salt,iv:Buffer.from(iv).toString("base64url"),ciphertext:Buffer.from(ciphertext).toString("base64url")};
 let locked=true,started=0,rendered=0,reloads=0,logouts=0,logins=0,suspends=0,resumes=0;
 const handlers={},events={},nodes=new Map();
 function el(id){if(!nodes.has(id))nodes.set(id,{value:"",textContent:"",hidden:false,disabled:false,inert:true,focus(){},setAttribute(){},removeAttribute(){}});return nodes.get(id);}
 const context=vm.createContext({crypto,TextEncoder,Uint8Array,Blob,DecompressionStream,atob,btoa,console,setTimeout:()=>1,clearTimeout:()=>{},S:{byId:{}},SharedCRM:{start:async()=>{started++;},suspend:()=>{suspends++;},resume:()=>{resumes++;},sync:async()=>{}},render:()=>{rendered++;},
 document:{body:{toggleAttribute:(name,value)=>{locked=value;}},getElementById:el,querySelectorAll:()=>[],addEventListener:(name,fn)=>{handlers[name]=fn;}},
 window:{isSecureContext:true,location:{hostname:"oracle-intelligence.growth360.workers.dev",reload:()=>{reloads++;},replace:()=>{}},addEventListener:(name,fn)=>{events[name]=fn;}},
 sessionStorage:{getItem:()=>null,removeItem:()=>{}},
 fetch:async (path,options)=>{if(path==="/__auth/login"){logins++;return JSON.parse(options.body).password===password?Response.json({ok:true}):Response.json({error:"wrong password"},{status:401});}if(path==="/__auth/vault"){assert.equal(options.body,fixtureKey);return Response.json({ok:true});}if(path==="/__auth/resume")return Response.json({key:fixtureKey});if(path.startsWith("/data/"))return Response.json(envelope);if(path==="/__auth/logout"){logouts++;return Response.json({ok:true});}throw Error("Unexpected path "+path);}
 });
 vm.runInContext(code,context);
 await handlers.DOMContentLoaded();
 assert.equal(locked,false);assert.equal(started,1);assert.equal(rendered,1);
 events.pagehide();assert.equal(locked,true);assert.equal(logouts,0);
 events.pageshow({persisted:true});assert.equal(reloads,1);assert.equal(logouts,0);
 await handlers.DOMContentLoaded();assert.equal(locked,false);
 vm.runInContext("CV.expire()",context);assert.equal(locked,true);assert.ok(suspends>0);assert.match(el("cvMessage").textContent,/Do not refresh/);assert.equal(reloads,1);
 handlers.click({target:{closest:()=>({id:"cvSide"})}});assert.equal(logouts,0,"locked workspace cannot process logout click");
 const submit=async password=>{el("cvCode").value=password;await handlers.submit({target:{id:"cvForm"},preventDefault(){}});};
 const oldRender=rendered;await submit("wrong-password");assert.equal(locked,true);assert.match(el("cvMessage").textContent,/open forms remain/);
 await submit(password);assert.equal(locked,false);assert.equal(resumes,1);assert.equal(logins,2);assert.equal(rendered,oldRender,"same-tab reauthentication must not rerender existing form");
 handlers.click({target:{closest:()=>({id:"cvSide"})}});assert.equal(locked,true);assert.equal(logouts,1);
});

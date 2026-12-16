/* Conservative three-way merge for independent CRM changes. Never silently pick a conflicting edit. */
const SharedMerge=(()=>{
 const object=x=>!!x&&typeof x==="object"&&!Array.isArray(x);
 const equal=(a,b)=>{
  if(a===b)return true;
  if(Array.isArray(a)&&Array.isArray(b))return a.length===b.length&&a.every((v,i)=>equal(v,b[i]));
  if(object(a)&&object(b)){const ak=Object.keys(a),bk=Object.keys(b);return ak.length===bk.length&&ak.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));}
  return false;
 };
 const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
 const safeKey=k=>!["__proto__","constructor","prototype"].includes(k);
 function identity(x){if(!object(x))return null;if(typeof x.id==="string"&&x.id)return "id:"+x.id;if(typeof x.key==="string"&&x.key)return "key:"+x.key+(x.kind&&x.channel?"|"+x.kind+"|"+x.channel:"");if(x.cid&&x.person&&x.reason&&!x.body)return "suppression:"+x.cid+"|"+String(x.person).trim().toLowerCase();return null;}
 function combine(base,remote,local,path,conflicts,prepend){
  const additions=[],seen=new Map();for(const x of base){const k=identity(x);if(k)seen.set(k,x);}
  for(const x of [...remote,...local]){const k=identity(x);if(k&&seen.has(k)){if(!equal(seen.get(k),x))conflicts.push(path+"."+k);continue;}if(!k&&additions.some(y=>equal(x,y)))continue;if(k)seen.set(k,x);additions.push(x);}
  return clone(prepend?[...additions,...base]:[...base,...additions]);
 }
 function merge(base,local,remote){
  const conflicts=[];
  const walk=(b,l,r,path)=>{
   if(equal(l,r))return clone(l);
   if(equal(l,b))return clone(r);
   if(equal(r,b))return clone(l);
   if((b===undefined||object(b))&&object(l)&&object(r)){
    const out={};for(const k of new Set([...Object.keys(b||{}),...Object.keys(l),...Object.keys(r)])){if(!safeKey(k)){conflicts.push(path+".invalid-key");continue;}const v=walk(b?.[k],l[k],r[k],path?path+"."+k:k);if(v!==undefined)out[k]=v;}return out;
   }
   if((b===undefined||Array.isArray(b))&&Array.isArray(l)&&Array.isArray(r)){
    const a=b||[],prefix=x=>x.length>=a.length&&a.every((v,i)=>equal(v,x[i])),suffix=x=>x.length>=a.length&&a.every((v,i)=>equal(v,x[x.length-a.length+i]));
    // Initial browser migration: if one side includes the other's full list, keep the longer list.
    if(b===undefined||a.length===0){
     const contains=(x,y)=>x.length>=y.length&&y.every((v,i)=>equal(v,x[i]));
     if(contains(l,r))return clone(l);if(contains(r,l))return clone(r);
     if(l.some(x=>!identity(x)&&r.some(y=>equal(x,y)))){conflicts.push(path||"workspace");return clone(l);}
    }
    if(prefix(l)&&prefix(r))return combine(a,r.slice(a.length),l.slice(a.length),path,conflicts,false);
    if(suffix(l)&&suffix(r))return combine(a,r.slice(0,r.length-a.length),l.slice(0,l.length-a.length),path,conflicts,true);
   }
   conflicts.push(path||"workspace");return clone(l);
  };
  return {state:walk(base,local,remote,""),conflicts};
 }
 return Object.freeze({equal,clone,merge});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=SharedMerge;

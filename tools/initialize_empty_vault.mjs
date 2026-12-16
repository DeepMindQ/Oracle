/* One-time independent workspace provisioning. No credentials are written to disk. */
import fs from 'node:fs';
import {createHash,randomBytes,pbkdf2Sync,createCipheriv} from 'node:crypto';
import {gzipSync} from 'node:zlib';
const root=new URL('../',import.meta.url), file=new URL('data/oracle-intel-contact-vault.json',root);
const placeholder='9a16ba39e714bce2783247018f722ba392887e113d1608da2daa095b13b4e1b1';
if(process.argv[2]!=='--initialize-new-workspace')throw Error('Explicit initialization flag required.');
if(createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==placeholder)throw Error('Not the original empty placeholder. Refusing to overwrite an initialized vault.');
if(JSON.parse(fs.readFileSync(new URL('data/companies.json',root),'utf8')).length!==0)throw Error('Workspace is not empty.');
const password=process.env.APP_PASSWORD;
if(typeof password!=='string'||password.length<12||password.length>256)throw Error('Set the independent APP_PASSWORD securely in the environment.');
const salt=randomBytes(16),iv=randomBytes(12),iterations=1000000,format='oracle-intel-contact-vault-v2';
const key=pbkdf2Sync(password,salt,iterations,32,'sha256');
try{
 const cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(format));
 const ciphertext=Buffer.concat([cipher.update(gzipSync(JSON.stringify({format:'oracle-intel-private-contacts-v1',country:'United Arab Emirates',contacts:[]}))),cipher.final(),cipher.getAuthTag()]);
 const result={format,algorithm:'AES-256-GCM',encoding:'gzip+base64url',kdf:'PBKDF2-HMAC-SHA256',iterations,salt:salt.toString('base64url'),iv:iv.toString('base64url'),ciphertext:ciphertext.toString('base64url')};
 fs.writeFileSync(file,JSON.stringify(result,null,2)+'\n',{mode:0o600});
 console.log('Initialized a new empty encrypted vault. No password or contact records written.');
}finally{key.fill(0);}

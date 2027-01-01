import worker from './worker.mjs';
import {generateKeyPairSync,sign,randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
test('consultant demo downloads',async t=>{
 const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
 t.mock.method(globalThis,'fetch',async()=>Response.json({keys:[{...publicKey.export({format:'jwk'}),kid:'test'}]}));
 const start=Date.now(),iat=Math.floor(start/1000);
 const project='dada-sleep-staging', origin='https://'+project+'.web.app';
 const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const jwt=(sub='U83GxhykLVgRpwcLoz9WkU8ovr43')=>{
 const data=encode({alg:'RS256',kid:'test'})+'.'+encode({sub,iat,exp:iat+3600,aud:project,iss:'https://securetoken.google.com/'+project});
 return data+'.'+sign('sha256',Buffer.from(data),privateKey).toString('base64url');
 };
 const env={DOWNLOAD_SECRET:randomBytes(32).toString('base64'),BOOKS:{get:name=>({body:readFileSync('assets/'+name),size:1,httpMetadata:{contentType:'application/pdf'}})}};
 const call=(url,opts)=>worker.fetch(new Request(url,opts),env);
 const issue=(id,token)=>call('https://dada-delivery-staging.dadasleep-support.workers.dev/issue/'+id,{method:'POST',headers:{origin,authorization:'Bearer '+token}});
 for(const token of ['',jwt('wrong'),jwt()+'bad'])assert.equal((await issue('weaning',token)).status,403);
 let url;
 for(const id of ['weaning','sijil']){
 ({url}=await (await issue(id,jwt())).json());
 assert.deepEqual(Buffer.from(await (await call(url)).arrayBuffer()),readFileSync('assets/demo-'+id+'.pdf'));
 assert.equal((await call(url.split('?')[0])).status,403);
 }
 assert.equal((await call(url.replace('sijil','weaning'))).status,403);
 t.mock.method(Date,'now',()=>start+901000);
 assert.equal((await call(url)).status,403);
});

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
 const jwt=(sub='U83GxhykLVgRpwcLoz9WkU8ovr43',aud=project)=>{
 const data=encode({alg:'RS256',kid:'test'})+'.'+encode({sub,iat,exp:iat+3600,aud,iss:'https://securetoken.google.com/'+aud});
 return data+'.'+sign('sha256',Buffer.from(data),privateKey).toString('base64url');
 };
 const env={DOWNLOAD_SECRET:randomBytes(32).toString('base64'),BOOKS:{get:name=>({body:readFileSync('assets/'+name),size:1,httpMetadata:{contentType:'application/pdf'}})}};
 const call=(url,opts)=>worker.fetch(new Request(url,opts),env);
 const issue=(id,token)=>call('https://dada-delivery-staging.dadasleep-support.workers.dev/issue/'+id,{method:'POST',headers:{origin,authorization:'Bearer '+token}});
 for(const token of ['',jwt('wrong'),jwt()+'bad'])assert.equal((await issue('weaning',token)).status,403);
 let url;
 const host='https://dada-delivery-staging.dadasleep-support.workers.dev/oauth/';
 env.GOOGLE_CLIENT_ID='app';env.GOOGLE_CLIENT_SECRET='fake';
 const opts={method:'POST',headers:{origin,authorization:'Bearer '+jwt()}};
 assert.equal((await call(host+'test',{...opts,headers:{origin}})).status,403);
 const begun=await call(host+'start',{method:'POST',headers:{origin},body:new URLSearchParams({token:jwt()})});
 assert.equal(begun.status,303);
 const state=new URL(begun.headers.get('location')).searchParams.get('state');
 const cb=host+'callback?code=fake&state='+state;
 assert.equal((await call(cb)).status,400);
 const headers={cookie:begun.headers.get('set-cookie').split(';')[0]};
 let stored,raw,email='other@example.org';
 const originalGet=env.BOOKS.get;
 const real=globalThis.fetch;
 env.BOOKS.put=async(k,v)=>{stored=v};
 env.BOOKS.get=async()=>({json:()=>JSON.parse(stored)});
 globalThis.fetch=async(u,o)=>{
  if(u.includes('oauth2.googleapis.com'))return Response.json({access_token:'access',refresh_token:'test-refresh',
   scope:'https://www.googleapis.com/auth/gmail.send',id_token:'a.'+encode({email,email_verified:true,aud:'app',iss:'https://accounts.google.com',exp:iat+3600})+'.c'});
  if(u.includes('gmail.googleapis.com')){raw=JSON.parse(o.body).raw;return Response.json({})}
  return real(u,o);
 };
 assert.equal((await call(cb,{headers})).status,400);
 assert.equal(stored,undefined);
 email='dadasleep.support@gmail.com';
 assert.equal((await call(cb,{headers})).status,200);
 assert.ok(!stored.includes('test-refresh'));
 assert.equal(raw,undefined);
 assert.equal((await call(host+'test',opts)).status,200);
 assert.ok(Buffer.from(raw,'base64url').toString().startsWith('To: '+email+'\r\n'));
 const live='https://dadasleep.github.io';
 const prod={method:'POST',headers:{origin:live,authorization:'Bearer '+jwt('6YKV92lZuKWGAMZPMppMwPaupuS2','dada-sleep')}};
 assert.equal((await call(host+'test',{method:'POST',headers:{...opts.headers,origin:live}})).status,403);
 assert.equal((await call(host+'start',prod)).status,403);
 const sent=await call(host+'test?product=sijil',prod);
 assert.equal(sent.status,200);
 assert.equal(sent.headers.get('Access-Control-Allow-Origin'),live);
 assert.match(Buffer.from(Buffer.from(raw,'base64url').toString().split('\r\n\r\n')[1],'base64').toString(),/سجل صغيري/);
 assert.equal((await call(host.replace('/oauth/','/issue/weaning'),prod)).status,200);
 globalThis.fetch=real;
 env.BOOKS.get=originalGet;
 for(const id of ['weaning','sijil']){
 ({url}=await (await issue(id,jwt())).json());
 assert.deepEqual(Buffer.from(await (await call(url)).arrayBuffer()),readFileSync('assets/demo-'+id+'.pdf'));
 assert.equal((await call(url.split('?')[0])).status,403);
 }
 assert.equal((await call(url.replace('sijil','weaning'))).status,403);
 t.mock.method(Date,'now',()=>start+901000);
 assert.equal((await call(url)).status,403);
});

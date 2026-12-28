const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const c={name:'Test',archived:true,code:'TEST01',ownerUid:'one',createdAt:'1'};
const rows=new Map([['clients/TEST01',c]]);
const other=['clients/TEST010','sleepData/TEST010_day1','followup/TEST010_fu21','journeyInvites/second','journeySessions/other','journeyFeedback/y','journeyStories/y','productFeedback/x'];
for(const id of other)rows.set(id,{code:'TEST010'});
for(const id of ['surveys/TEST01','consultantNotes/TEST01','planDrafts/TEST01','sleepData/TEST01_day7','weekNotes/TEST01_w32','journeyKeys/one','journeyRequests/TEST01','journeyStories/x'])rows.set(id,{});
for(let i=1;i<=245;i++)rows.set('followup/TEST01_fu'+i,{});
rows.set('journeyFeedback/x',{code:c.code});
for(const key of ['old','recent']){
 rows.set('journeyInvites/'+key,{code:c.code,claimant:key});
 rows.set('journeySessions/'+key,{key});
}
let answer='',fail=true,admin=true;
const snapshot=ref=>({ref,id:ref.split('/')[1],data:()=>rows.get(ref)});
const ctx={db:{},navigator:{onLine:true},adminOK:()=>admin,doc:(_,g,id)=>g+'/'+id,
 collection:(_,g)=>g,query:(g,...args)=>({g,n:args.pop(),args}),documentId:()=>'$id',limit:n=>n,
 where:(k,op,v)=>r=>{const a=k==='$id'?r.id:r.data()[k];return op==='=='?a===v:op==='>='?a>=v:a<v},
 getDocsFromServer:async({g,n,args})=>({docs:[...rows.keys()].filter(k=>k.startsWith(g+'/')).map(snapshot).filter(r=>args.every(f=>f(r))).slice(0,n)}),
 runTransaction:async(_,fn)=>{
  const deletes=[];
  await fn({get:async r=>snapshot(r),update:(r,d)=>rows.set(r,{...rows.get(r),...d}),delete:r=>deletes.push(r)});
  if(fail&&deletes.includes('followup/TEST01_fu101'))throw Error('offline');
  for(const r of deletes){assert(!other.includes(r));rows.delete(r)}
 },prompt:()=>answer,alert:()=>{},renderClients:async()=>{},viewingClient:null};
vm.runInNewContext(part('async function deleteClient','// UI')+part('async function confirmDeleteAsync','// EXPORT CSV'),ctx);
(async()=>{
 const count=rows.size;
 await ctx.confirmDeleteAsync(c,{});
 await assert.rejects(ctx.deleteClient({...c,ownerUid:'wrong'}));
 await assert.rejects(ctx.deleteClient({...c,archived:false}));
 admin=false;await assert.rejects(ctx.deleteClient(c));admin=true;
 assert.equal(rows.size,count);
 answer=c.code;
 await ctx.confirmDeleteAsync(c,{});
 assert(rows.get('clients/TEST01').deleting);
 assert(rows.has('followup/TEST01_fu101'));
 assert(!rows.has('followup/TEST01_fu1'));
 fail=false;
 await ctx.confirmDeleteAsync(rows.get('clients/TEST01'),{});
 assert.deepEqual([...rows.keys()],other);
 console.log('Archive deletion and recovery passed');
 const guest={uid:'guest',isAnonymous:true};
 let cleaned=false;
 Object.assign(ctx,{
  crypto:require('node:crypto').webcrypto,firebaseConfig:{projectId:'dada-sleep-staging'},
  initializeApp:()=>({}),getAuth:()=>({}),getFirestore:()=>({}),setPersistence:async()=>{},inMemoryPersistence:{},
  signInAnonymously:async()=>({user:guest}),deleteUser:async u=>{assert.equal(u,guest);cleaned=true},deleteApp:async()=>{},
  serverTimestamp:()=>1,getDocFromServer:async r=>({...snapshot(r),exists:()=>rows.has(r)}),
  setDoc:async(r,d)=>rows.set(r,d),updateDoc:async(r,d)=>rows.set(r,{...rows.get(r),...d}),
  writeBatch:()=>({set:(r,d)=>rows.set(r,d),commit:async()=>{}}),
  runTransaction:async(_,fn)=>fn({get:ctx.getDocFromServer,set:(r,d)=>rows.set(r,d),update:ctx.updateDoc,delete:r=>rows.delete(r)})
 });
 vm.runInNewContext(part('async function quickCheck',"$('checkJourney').onclick"),ctx);
 await ctx.quickCheck(()=>{});
 assert(cleaned);assert.deepEqual([...rows.keys()],other);
 ctx.setDoc=async()=>{throw Error('failure')};
 await assert.rejects(ctx.quickCheck(()=>{}),/failure/);
 assert.deepEqual([...rows.keys()],other);
 ctx.firebaseConfig.projectId='production';
 await assert.rejects(ctx.quickCheck(()=>{}),/unavailable/);
 console.log('Isolated staging check passed');
})();

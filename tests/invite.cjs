const assert=require('node:assert/strict'), vm=require('node:vm');
const html=require('node:fs').readFileSync('index.html','utf8');
const source=html.slice(html.indexOf('async function issueJourney'),html.indexOf('// Staging only. No existing'));
const auth={currentUser:{uid:'admin'},authStateReady:async()=>{}};
let message, attempts=0, visitor=0;
const docs={};
const ctx={auth,consultantUid:'admin',confirm:()=>true,alert:()=>{},crypto:require('node:crypto').webcrypto,
 db:{},serverTimestamp:()=>1,doc:(_,c,k)=>c+'/'+k,location:{origin:'https://example.org'},
 navigator:{clipboard:{writeText:async s=>message=s}},
 writeBatch:()=>{
  const writes={};
  return {set:(r,d)=>writes[r]=d,commit:async()=>Object.assign(docs,writes)};
 },
 updateDoc:async(r,d)=>{
   attempts++;
   if(docs[r].claimant)throw Error('used');
   if(docs['journeyKeys/'+docs[r].owner].key!==r.split('/')[1])throw Error('expired');
   Object.assign(docs[r],d);
 },
 setDoc:async(r,d)=>{
   assert.equal(r,'journeySessions/'+auth.currentUser.uid);
   assert.equal(docs['journeyInvites/'+d.key].claimant,auth.currentUser.uid);
   assert(!docs[r]);
   docs[r]=d;
 },
 signInAnonymously:async a=>({user:a.currentUser={uid:'guest'+(++visitor),isAnonymous:true}}),
 signOut:async a=>{a.currentUser=null},
 getDocFromServer:async r=>({data:()=>docs[r]}),showHome:()=>{ctx.home=true},claimingJourney:false};
vm.runInNewContext(source+html.slice(html.indexOf('async function restoreMother'),html.indexOf('// SURVEY',html.indexOf('async function restoreMother'))),ctx);
(async()=>{
 const c={ownerUid:'client',name:'Test',code:'TEST01'};
 docs['clients/TEST01']=c;
 await ctx.issueJourney(c,{});
 assert(!message.includes(c.code));
 const key=message.split('#journey=')[1];
 assert.match(key,/^[a-f0-9]{64}$/);
 await ctx.redeemJourney(key);assert.equal(attempts,0);
 await ctx.issueJourney(c,{});assert.notEqual(docs['journeyKeys/client'].key,key);
 const latest=message.split('#journey=')[1];
 auth.currentUser=null;
 await assert.rejects(ctx.redeemJourney('bad'));
 await assert.rejects(ctx.redeemJourney(key),/expired/);
 const steps=[];
 await ctx.redeemJourney(latest,s=>steps.push(s));
 assert.deepEqual(steps,['التحقق من الجهاز','التحقق من الدعوة','ربط الجهاز بالدعوة','قراءة الجلسة','قراءة الدعوة','فتح ملف الأم']);
 assert.equal(ctx.home,true);assert.equal(ctx.user.code,'TEST01');auth.currentUser=null;
 await assert.rejects(ctx.redeemJourney(latest),/used/);
 const first='guest2';
 auth.currentUser={uid:'admin'};
 const other=docs['clients/TEST02']={ownerUid:'other',code:'TEST02',name:'Second'};
 await ctx.issueJourney(other,{});
 auth.currentUser=null;
 await ctx.redeemJourney(message.split('#journey=')[1]);
 assert.equal(ctx.user.code,'TEST02');
 const second=auth.currentUser;
 docs['journeySessions/'+second.uid]=docs['journeySessions/'+first];
 await assert.rejects(ctx.restoreMother(second),/owner/);
 auth.currentUser={uid:first};
 await ctx.restoreMother(auth.currentUser);
 assert.equal(ctx.user.code,'TEST01');
 console.log('Invitation UI mock passed');
})();

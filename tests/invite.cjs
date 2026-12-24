const assert=require('node:assert/strict'), vm=require('node:vm');
const html=require('node:fs').readFileSync('index.html','utf8');
const source=html.slice(html.indexOf('async function issueJourney'),html.indexOf('async function renderClients'));
const auth={currentUser:{uid:'admin'},authStateReady:async()=>{}};
let message, attempts=0, visitor=0;
const docs={};
const ctx={auth,consultantUid:'admin',confirm:()=>true,alert:()=>{},crypto:require('node:crypto').webcrypto,
 db:{},serverTimestamp:()=>1,doc:(_,c,k)=>c+'/'+k,location:{origin:'https://example.org',pathname:'/Dadasleep/'},
 writeBatch:()=>({set:(r,d)=>docs[r]=d,commit:async()=>{}}),navigator:{clipboard:{writeText:async s=>message=s}},
 initializeApp:()=>({}),firebaseConfig:{},getAuth:()=>({}),setPersistence:async()=>{},inMemoryPersistence:{},
 signInAnonymously:async()=>({user:{uid:++visitor}}),getFirestore:()=>({}),
 updateDoc:async(r,d)=>{attempts++;if(docs[r].claimant)throw Error('used'); Object.assign(docs[r],d)},
 getDocFromServer:async r=>({data:()=>docs[r]}),showScreen:()=>assert.fail("unexpected login screen"),showHome:()=>{ctx.home=true},getDoc:async()=>({data:()=>({ownerUid:"client"})}),codeToEmail:c=>c,codeToPassword:c=>c,
 signInWithEmailAndPassword:async(a,email)=>{assert.equal(a,auth);assert.equal(email,'TEST01');a.currentUser={uid:'client'};return {user:a.currentUser}},deleteApp:async()=>{}};
vm.runInNewContext(source+html.slice(html.indexOf('async function restoreMother'),html.indexOf('async function issueJourney')),ctx);
(async()=>{
 const c={ownerUid:'client',name:'Test',code:'TEST01'};
 await ctx.issueJourney(c,{});
 assert(!message.includes(c.code));assert(message.includes('https://example.org/Dadasleep/?invite=2#journey='));
 const key=message.split('#journey=')[1];
 assert.match(key,/^[a-f0-9]{64}$/);
 await ctx.redeemJourney(key);assert.equal(attempts,0);
 await ctx.issueJourney(c,{});assert.notEqual(docs['journeyKeys/client'].key,key);
 const latest=message.split('#journey=')[1];
 auth.currentUser=null;
 await assert.rejects(ctx.redeemJourney('bad'));
 await ctx.redeemJourney(latest);
 assert.equal(ctx.home,true);assert.equal(ctx.user.code,'TEST01');auth.currentUser=null;
 await assert.rejects(ctx.redeemJourney(latest),/used/);
 console.log('Invitation UI mock passed');
})();

{
 const session={isConsultant:true}, buttons=[{},{}], issued=[];
 const el={querySelectorAll:q=>q==='.journey-link'?buttons:[]};
 const scope={linkJourneyAccount:c=>assert.equal(c.code,'OLD'),el,session,user:session,clients:[{code:'OLD'},{code:'NEW',ownerUid:'fake'}],
   auth:{currentUser:{uid:'admin'}},consultantUid:'admin',alert:()=>{},issueJourney:c=>issued.push(c.code)};
 assert(!html.includes('style="display:none" class="compare-btn journey-link"'));
 vm.runInNewContext(html.slice(html.indexOf("  el.querySelectorAll('.journey-link')"),html.indexOf("  el.querySelectorAll('.dates-link')")),scope);
 buttons.forEach(b=>b.onclick());
 scope.user=null;
 buttons[1].onclick();
 assert.deepEqual(issued,['NEW']);
}

(async()=>{
 const client={name:'Demo',code:'ABC123',createdAt:'test'};
 let current={...client},writes=[],refresh=0;
 const scope={auth:{currentUser:{uid:'admin'}},user:{isConsultant:true},consultantUid:'admin',
   crypto:require('node:crypto').webcrypto,confirm:()=>true,alert:()=>{},initializeApp:()=>({}),firebaseConfig:{},
   getAuth:()=>({}),setPersistence:async()=>{},inMemoryPersistence:{},codeToEmail:()=> 'fake@example.org',codeToPassword:()=> 'mock',
   signInWithEmailAndPassword:async(_,email)=>({user:{uid:'testuid',email}}),signOut:async()=>{},deleteApp:async()=>{},
   doc:()=>({}),db:{},renderClients:async()=>refresh++,runTransaction:async (_,fn)=>fn({get:async()=>({data:()=>current}),update:(_,d)=>writes.push({...d})})};
 vm.runInNewContext(html.slice(html.indexOf('async function linkJourneyAccount'),html.indexOf('async function issueJourney')),scope);
 await scope.linkJourneyAccount(client,{});
 assert.deepEqual(writes,[{ownerUid:'testuid'}]);
 for(current of [undefined,{...client,ownerUid:'other'},{...client,createdAt:'changed'}])await scope.linkJourneyAccount(client,{});
 current=client;scope.user.isConsultant=false;await scope.linkJourneyAccount(client,{});
 assert.equal(writes.length,1);assert.equal(refresh,1);
 console.log('Link checks passed');
})();

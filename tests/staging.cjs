const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync("index.html","utf8").replaceAll("\r","");
assert(!/dada-sleep(?!-staging)|PAYHIP_LINK|dadasleep-1009c/.test(html));
const config=html.slice(html.indexOf('async function stagingConfig'),html.indexOf('const firebaseConfig ='));
const valid={projectId:'dada-sleep-staging',apiKey:'fake',authDomain:'dada-sleep-staging.firebaseapp.com',appId:'1:281513357838:web:6685194623c36617ac025f'};
function run(overrides={},origin='https://dada-sleep-staging.web.app'){
 return vm.runInNewContext(config+'stagingConfig()',{location:{origin},fetch:async()=>({ok:true,json:()=>({...valid,...overrides})})});
}
(async()=>{
 await run();
 await assert.rejects(run({},'https://example.org'));
 for(const key of Object.keys(valid)) await assert.rejects(run({[key]:''}));
 const src=html.slice(html.indexOf('onAuthStateChanged(auth,'),html.indexOf('// SURVEY\nlet surveyLoadedCode'));
 const consultantUid=html.match(/const consultantUid = '([^']+)'/)[1];
 async function login(uid,email,ownerUid){
  let callback,result='denied';
  const context={claimingJourney:false,alert:()=>{},consultantUid,auth:{currentUser:{uid}},onAuthStateChanged:(_,cb)=>callback=cb,
   getDocFromServer:async c=>({data:()=>({journeySessions:{key:'k'},journeyInvites:{claimant:uid,owner:'one',code:'A'},clients:{ownerUid}}[c])}),db:{},doc:(_,c)=>c,signOut:()=>{},user:null,$:()=>({classList:{contains:()=>true}}),goHome(){result='dashboard'}}; vm.runInNewContext(src,context);
  await callback({uid,email,isAnonymous:!email});if(result==='dashboard') assert.equal(context.user.isConsultant,uid===consultantUid);return result;
 }
 assert.equal(await login(consultantUid,'admin@example.org'),'dashboard');
 assert.equal(await login('other','other@example.org'),'denied');
 const email='fake@clients.dadasleep.internal';
 assert.equal(await login('one',email,'two'),'denied');
 assert.equal(await login('one',email,'one'),'denied');
 assert.equal(await login('one',null,'one'),'dashboard');
 assert.equal(await login('one',null,'two'),'denied');
 console.log('Staging configuration and mocked role checks passed');
})();

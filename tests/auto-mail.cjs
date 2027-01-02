const {chromium}=require('playwright'),assert=require('node:assert/strict');
const html=require('fs').readFileSync('index.html','utf8').replace(/^import .*$/gm,'').replace(/const firebaseConfig = await stagingConfig[\s\S]*?const fb = initializeApp/, `
const firebaseConfig={},initializeApp=()=>({}),getAuth=()=>({}),getFirestore=()=>({}),browserLocalPersistence={},setPersistence=async()=>{},onAuthStateChanged=()=>{};
const fake={code:'FAKE',name:'اختبار طويل لاسم الأم',childName:'اسم الطفل للتجربة',callDate:'2032-01-01'},doc=()=>({}),collection=(_,name)=>name,getDocs=async()=>({docs:[{data:()=>fake}]}),updateDoc=async(_,d)=>Object.assign(fake,d);
const draft={model:{child:'private'}};
const getDocFromServer=async()=>({data:()=>({birthDate:'2031-04-02'})});
const getDocsFromServer=async name=>name==='planDrafts'?{docs:[{id:'FAKE',data:()=>draft}]}:getDocs(),runTransaction=async(db,fn)=>fn({set:(_,d)=>Object.assign(draft,d),get:async()=>({data:()=>fake}),update:(_,d)=>Object.assign(fake,d)});
const fb = initializeApp`).replace('</script>',`
window.enter=async()=>{auth.currentUser={uid:consultantUid,getIdToken:async()=>"mock"};user={isConsultant:true};await enterConsultantApp()};
window.deny=async()=>{auth.currentUser=null;await openDesk(1)};
</script>`);
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{
 for(const [product,status] of [['weaning',200],['sijil',200],['sijil',409],['weaning',502],['sijil',0]]){
 const p=await b.newPage({viewport:{width:360,height:800}}),calls=[];
 p.setDefaultTimeout(3200);p.on('pageerror',console.error);
 await p.route('**/*',r=>{
 const url=r.request().url();
 if(url==='https://dada-sleep-staging.web.app/')return r.fulfill({contentType:'text/html',body:html});
 if(url.includes('/oauth/test')){
 calls.push(url);return r.fulfill({status,headers:{'access-control-allow-origin':'*'},body:'OK'})}
 return r.abort()});
 await p.goto('https://dada-sleep-staging.web.app/');
 await p.evaluate(()=>enter());
 await p.evaluate(id=>{goToStore();openProduct(id)},product);
 await p.click('#detailBuyBtn');
 await p.fill('#orderName','تجربة');await p.fill('#checkout input[type=email]','demo@example.org');
 await p.check('#orderConsent');if(status)await p.check('#autoMail');
 await p.check('#simulateFailure');await p.click('#orderPay');await p.click('#retryCheckout');
 assert.equal(calls.length,0);
 await p.evaluate(()=>{const f=document.querySelector('#checkout');f.requestSubmit();f.requestSubmit()});
 const expected=status===200?'قبل Gmail':status===409?'جددي':status?'تعذّر تأكيد':'معاينة فقط';
 await p.locator('#receiptMessage').filter({hasText:expected}).waitFor();
 assert.deepEqual(calls,status?['https://dada-delivery-staging.dadasleep-support.workers.dev/oauth/test?product='+product]:[]);
 await p.click('#viewTrialOrder');
 await p.locator('#tab-desk summary').filter({hasText:'#1025'}).filter({hasText:status===200?'قبل Gmail':status===409?'تجديد':status?'غير مؤكد':'معاينة'}).waitFor();
 console.log(product,status,'passed');await p.close()
 }
 }finally{await b.close()}
})();

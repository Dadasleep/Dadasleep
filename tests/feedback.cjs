const {chromium}=require('playwright'),assert=require('node:assert/strict');
const html=require('fs').readFileSync('index.html','utf8').replace(/^import .*$/gm,'').replace('<script type="module">',`<script type="module">
const data=window.data={clients:{TEST:{code:'TEST',name:'تجربة'}},journeyRequests:{},journeyFeedback:{},journeyStories:{},productFeedback:{},productStories:{}};
const initializeApp=()=>({}),getAuth=()=>({}),getFirestore=()=>({}),browserLocalPersistence={},setPersistence=async()=>{},onAuthStateChanged=()=>{};
const addDoc=async(k,d)=>data[k][Object.keys(data[k]).length]=d,doc=(_,key,id='sample')=>({key,id}),collection=(_,k)=>k,serverTimestamp=()=>({seconds:1}),
getDoc=async r=>({exists:()=>!!data[r.key][r.id],data:()=>data[r.key][r.id]}),
getDocs=async k=>({docs:Object.entries(data[k]).map(([id,d])=>({id,data:()=>d}))}),
getDocsFromServer=getDocs,
set=(r,d)=>data[r.key][r.id]=d,runTransaction=(_,fn)=>fn({get:getDoc,set}),
writeBatch=()=>({set,update:(r,d)=>Object.assign(data[r.key][r.id],d),delete:r=>delete data[r.key][r.id],commit:async()=>{}});
`).replace('</script>',`
window.admin=async()=>{auth.currentUser={uid:consultantUid};user={isConsultant:true};showScreen('appScreen');await showTab('clients')};
window.rate=async consent=>{currentProductId='weaning';openReviewForm();rfSetStar(5);document.getElementById('rfName').value='test';document.getElementById('rfComment').value='<b>safe</b>';document.getElementById('rfConsent').checked=consent;await submitReviewForm()};window.mom=()=>{auth.currentUser={uid:'mother'};user={code:'TEST',name:'تجربة'};showHome()};
</script>`);
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{for(const mode of ['stars','private','anon','named']){
 const p=await b.newPage({viewport:{width:mode==='named'?1280:360,height:800}});
 p.setDefaultTimeout(2500);p.on('dialog',d=>d.accept());p.on('pageerror',console.error);
 await p.route('**/*',r=>r.abort());await p.setContent(html);
 await p.evaluate(()=>mom());assert.equal(await p.locator('#ratingSlot button').count(),0);
 if(mode==='named'){
   await p.evaluate(async()=>{await rate(false);await rate(true);await admin()});
   await p.click('#ratingAdmin button:has-text("تقييمات المنتجات")');
   const cards=p.locator('#journeyPanel article');
   assert.equal(await cards.count(),2);
   assert.equal(await cards.first().locator('button').count(),0);
   assert.equal(await cards.locator('b').count(),0);
   for(const title of ['رفض','نشر','إخفاء']){
     await cards.last().getByText(title,{exact:true}).click();
     const stories=await p.evaluate(()=>data.productStories);
     if(title==='نشر')assert.deepEqual(Object.keys(stories[1]).sort(),['name','product','rating','text']);
     else assert.deepEqual(stories,{});
   }
   await p.click('.ratingClose');await p.evaluate(()=>mom());
 }
 await p.evaluate(()=>admin());await p.click('.file-toggle');await p.click('.request-rating');await p.evaluate(()=>mom());
 await p.click('#ratingSlot button');await p.click('.ratingStars button:nth-child(4)');
 assert(!await p.isVisible('.sharing'));
 if(mode!=='stars'){
 await p.fill('#journeyPanel [name=note]','SECRET');await p.fill('#journeyPanel [name=story]','<example>');
 await p.selectOption('#journeyPanel [name=mode]',mode==='private'?'anon':mode);
 if(mode==='named')await p.fill('#journeyPanel [name=nickname]','نور');
 if(mode!=='private')await p.check('#journeyPanel [name=consent]');
 }
 await p.click('#journeyPanel .btn-primary');await p.click('.ratingClose');
 await p.evaluate(()=>admin());await p.click('#ratingAdmin button:has-text("تقييمات الاستشارات")');
 const share=['anon','named'].includes(mode);
 assert.equal(await p.locator('#journeyPanel article button').count(),share?2:0);
 if(share){
 await p.click('#journeyPanel article button:first-of-type');
 const pub=await p.evaluate(()=>data.journeyStories.sample);
 assert.deepEqual(pub,{story:'<example>',alias:mode==='anon'?'إحدى أمهات دادا':'ماما نور'});
 assert(!(await p.locator('#stories').textContent()).includes('SECRET'));
 await p.click('#journeyPanel article button');assert.deepEqual(await p.evaluate(()=>data.journeyStories),{});
 }
 await p.close();console.log('Passed',mode);
 }}finally{await b.close()}
})();

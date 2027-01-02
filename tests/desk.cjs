const {chromium}=require('playwright'),assert=require('node:assert/strict');
const html=require('fs').readFileSync('index.html','utf8').replace(/^import .*$/gm,'').replace(/const firebaseConfig = [\s\S]*?const fb = initializeApp/, `
const firebaseConfig={},initializeApp=()=>({}),getAuth=()=>({}),getFirestore=()=>({}),browserLocalPersistence={},setPersistence=async()=>{},onAuthStateChanged=()=>{};
const fake={code:'FAKE',name:'اختبار طويل لاسم الأم',childName:'اسم الطفل للتجربة',callDate:'2032-01-01'},doc=()=>({}),collection=(_,k)=>k,orderBy=()=>{},limit=()=>{},query=k=>k,where=()=>{},getDocs=async k=>({docs:k==='clients'?[{data:()=>fake}]:[]}),updateDoc=async(_,d)=>Object.assign(fake,d);
const draft={model:{child:'private'}};
const getDocFromServer=async()=>({data:()=>({birthDate:'2031-04-02'})});
const getDocsFromServer=async name=>name==='storeOrders'?{docs:window.orders.map(([id,payment,delivery])=>({id,data:()=>({email:'test@example.com',product:'sijil',payment,delivery,amountHalalas:3600,createdAt:{toDate:()=>new Date()}})}))}:name==='planDrafts'?{docs:[{id:'FAKE',data:()=>draft}]}:getDocs(name),runTransaction=async(db,fn)=>fn({set:(_,d)=>Object.assign(draft,d),get:async()=>({data:()=>fake}),update:(_,d)=>Object.assign(fake,d)});
const fb = initializeApp`).replace('</script>',`
window.enter=async()=>{auth.currentUser={uid:consultantUid};user={isConsultant:true};await enterConsultantApp()};
window.deny=async()=>{auth.currentUser=null;await openDesk(1)};
</script>`);
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{for(const width of [360,430,1280]){
 const p=await b.newPage({viewport:{width,height:800}});
 p.setDefaultTimeout(1800);p.on('dialog',d=>d.accept());p.on('pageerror',console.error);
 await p.route('**/*',r=>r.abort());await p.setContent(html);
 await p.waitForFunction(()=>window.enter!==undefined);await p.locator('.landing-card[onclick*=goToStore]').click();
 for(const [i,name,price] of [[0,'دليل الفطام المتكامل','179'],[1,'سجل صغيري','36']]){
   const card=p.locator('.store-card').nth(i);
   assert.match(await card.innerText(),new RegExp(price));
   await card.click();
   const url=new URL(await p.locator('#detailInquiry').getAttribute('href'));
   assert.equal(url.origin+url.pathname,'https://wa.me/966559159424');
   assert(url.searchParams.get('text').includes(name));
   assert(await p.locator('#productDetailScreen').evaluate(e=>e.scrollWidth<=e.clientWidth));
   await p.click('#productDetailScreen .store-back-btn');
 }
 await p.evaluate(()=>enter());
 const size=selector=>p.locator(selector).first().evaluate(el=>getComputedStyle(el).fontSize);
 assert.equal(await size('.workspace h2'),width<=640?'17px':'21px');
 assert.equal(await size('.doors button'),width<=640?'13px':'16px');
 assert.equal(await size('.metrics strong'),width<=640?'17px':'22px');
 const click=i=>p.locator('.doors button').nth(i).click();
 assert.equal(await p.locator('.doors button').count(),5);
 assert(!await p.locator('#tab-clients').isVisible());
 await click(1);
 assert.equal(await p.locator('#previewOrders,#orderPay,#openLibrary,#receiptScreen').count(),0);
 await p.evaluate(()=>window.orders=[]);
 await p.click('#orders button');
 await p.getByText('لا توجد طلبات مسجلة بعد.').waitFor();
 await p.evaluate(()=>window.orders=[['1024','paid','sent'],['1025','pending'],['1026','paid','failed'],['1027','refunded']]);
 await p.click('#orders button');
 const cards=p.locator('#orders details');
 assert.equal(await cards.count(),4);
 assert.match(await p.locator('#orders .metrics strong').last().textContent(),/٧٢/);
 await p.fill('#orders input','١٠٢٤');
 assert.equal(await cards.count(),1);
 assert.match(await cards.first().textContent(),/أُرسل الرابط/);
 await p.fill('#orders input','');await p.selectOption('#orders select',{index:3});
 assert.equal(await cards.count(),1);assert.match(await cards.first().textContent(),/1026/);
 await p.evaluate(()=>window.orders=null);
 await p.click('#orders button');assert.equal(await cards.count(),0);
 await p.getByText('تعذّر تحميل الطلبات. حاولي مجددًا.').waitFor();
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.click('.return');await click(3);await p.waitForSelector('.workspace article');await p.click('.return');
 await click(2);await p.click('.workspace .doors button:first-child');await p.click('.ratingClose');await p.click('.return');
 await click(4);await p.click('.return');await click(0);
 await p.waitForSelector('.file-toggle');
 assert.equal(await size('.file-toggle'),width<=640?'12px':'13px');
 assert.equal(await p.locator('.file-actions').isVisible(),false);
 await p.click('.file-toggle');
 assert.equal(await p.locator('.file-actions button:visible').count(),12);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.click('.analysis-link');
 await p.fill('#caseAnalysis [name=primary]','تجربة');
 await p.fill('#caseAnalysis [name=methods]','أول');
 await p.press('#caseAnalysis [name=methods]','Enter');
 await p.fill('#caseAnalysis [name=methods]','ثاني');
 await p.fill('#caseAnalysis [name=result]','=1+1');
 await p.fill('#caseAnalysis textarea','سري');
 await p.click('#caseAnalysis .btn-primary');
 await p.waitForSelector('#caseAnalysis p:has-text("تم حفظ")');
 await p.click('#caseAnalysis > button');
 await p.click('.analysis-link');
 assert.equal(await p.inputValue('#caseAnalysis [name=primary]'),'تجربة');
 assert.equal(await p.locator('#caseTerms2 option').count(),2);
 await p.click('#caseAnalysis > button');
 await p.click('.file-toggle');assert.equal(await p.locator('.file-actions').isVisible(),false);
 await p.click('.file-toggle');await p.click('.archive-link');await p.waitForSelector('.archive-link',{state:'hidden'});
 await p.click('#archiveSwitch');await p.click('.file-toggle');await p.waitForSelector('.archive-link');
 await p.click('#appScreen .header-back');await p.waitForSelector('.doors');
 await click(4);
 await p.fill('.case-analysis input','9');
 assert.match(await p.innerText('.case-analysis p'),/0 من 1/);
 await p.fill('.case-analysis input','8');
 await p.locator('.case-analysis select').nth(1).selectOption('ثاني');
 assert.match(await p.innerText('.case-analysis p'),/1 من 1/);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 if(width===360){
  await p.addScriptTag({path:'assets/exceljs.min.js'});
  const done=p.waitForEvent('download',{timeout:10000});
  await p.click('.case-analysis .btn-primary');
  const file=await (await done).path();
  const values=await p.evaluate(async bytes=>{
   const wb=new ExcelJS.Workbook();
   await wb.xlsx.load(Uint8Array.from(bytes));
   return wb.worksheets[0].getRow(2).values;
  },Array.from(require('fs').readFileSync(file)));
  assert.equal(values[2],8);assert.equal(values[7],'=1+1');
  assert(!JSON.stringify(values).includes('سري'));
 }
 await p.click('.return');
 await p.evaluate(()=>deny());assert.equal(await p.locator('.tools').count(),0);
 console.log('Passed',width);
 }}finally{await b.close()}
})();

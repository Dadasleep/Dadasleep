const {chromium}=require('playwright'),assert=require('node:assert/strict');
const html=require('fs').readFileSync('index.html','utf8').replace(/^import .*$/gm,'').replace(/const firebaseConfig = await stagingConfig[\s\S]*?const fb = initializeApp/, `
const firebaseConfig={},initializeApp=()=>({}),getAuth=()=>({}),getFirestore=()=>({}),browserLocalPersistence={},setPersistence=async()=>{},onAuthStateChanged=()=>{};
const fake={code:'FAKE',name:'اختبار طويل لاسم الأم',childName:'اسم الطفل للتجربة',callDate:'2032-01-01'},doc=()=>({}),collection=(_,name)=>name,getDocs=async()=>({docs:[{data:()=>fake}]}),updateDoc=async(_,d)=>Object.assign(fake,d);
const draft={model:{child:'private'}};
const getDocFromServer=async()=>({data:()=>({birthDate:'2031-04-02'})});
const getDocsFromServer=async name=>name==='planDrafts'?{docs:[{id:'FAKE',data:()=>draft}]}:getDocs(),runTransaction=async(db,fn)=>fn({set:(_,d)=>Object.assign(draft,d),get:async()=>({data:()=>fake}),update:(_,d)=>Object.assign(fake,d)});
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
 await p.waitForFunction(()=>window.enter!==undefined);await p.evaluate(()=>enter());
 const size=selector=>p.locator(selector).first().evaluate(el=>getComputedStyle(el).fontSize);
 assert.equal(await size('.workspace h2'),width<=640?'17px':'21px');
 assert.equal(await size('.doors button'),width<=640?'13px':'16px');
 assert.equal(await size('.metrics strong'),width<=640?'17px':'22px');
 const click=i=>p.locator('.doors button').nth(i).click();
 assert.equal(await p.locator('.doors button').count(),5);
 assert(!await p.locator('#tab-clients').isVisible());
 await click(1);
 assert.equal(await p.locator('.workspace section details').count(),8);await p.click('.workspace > details summary');await p.locator('.prices input').nth(1).fill('25');assert.match(await p.locator('.workspace output').first().textContent(),/200.00/);
 assert.equal(await p.locator('.metrics strong').first().textContent(),'645');
 await p.fill('input[type=search]','١٠٢٤');await p.click('.workspace section details summary');await p.click('.workspace section details button');
 assert.match(await p.locator('.workspace section details').textContent(),/تم التسليم/);
 await p.fill('input[type=search]','1022');assert.equal(await p.locator('.workspace section details button').count(),0);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.click('.return');await click(3);await p.waitForSelector('.workspace article');await p.click('.return');
 await click(2);await p.click('.workspace article button');await p.click('.return');
 await click(4);await p.click('.return');await click(0);
 await p.waitForSelector('.file-toggle');
 await p.fill("#clientSearch","unknown");assert.equal(await p.locator(".file-toggle").isVisible(),false);await p.fill("#clientSearch","fake");assert(await p.locator(".file-toggle").isVisible());
 assert.equal(await size('.file-toggle'),width<=640?'12px':'13px');
 assert.equal(await p.locator('.file-actions').isVisible(),false);
 await p.click('.file-toggle');
 assert.equal(await p.locator('.file-actions button:visible').count(),10);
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
 assert.equal(await p.locator(".delete-link").innerText(),"حذف نهائي"); await p.click(".archive-link");await p.waitForSelector(".archive-link",{state:"hidden"});await p.click("#archiveSwitch");await p.waitForSelector(".file-toggle");assert.equal(await p.locator(".delete-link").count(),0);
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

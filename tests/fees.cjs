const {chromium}=require('playwright'),assert=require('node:assert/strict');
const html=require('fs').readFileSync('index.html','utf8').replace(/^import .*$/gm,'').replace(/const firebaseConfig = [\s\S]*?const fb = initializeApp/, `
const firebaseConfig={},initializeApp=()=>({}),getAuth=()=>({}),getFirestore=()=>({}),browserLocalPersistence={},setPersistence=async()=>{},onAuthStateChanged=()=>{};
const rows={A:{name:'أمل',code:'A',ownerUid:'abc'},B:{name:'نور',code:'B',ownerUid:'xyz'}};
const doc=(_,k,id)=>id,collection=()=>0,getDocsFromServer=async()=>({docs:Object.values(rows).map(r=>({data:()=>structuredClone(r)}))}),getDocFromServer=async id=>({data:()=>rows[id]}),runTransaction=async(db,fn)=>fn({get:getDocFromServer,update:(id,d)=>Object.assign(rows[id],d)});
const fb = initializeApp`).replace('</script>',`
window.admin=async()=>{auth.currentUser={uid:consultantUid};user={isConsultant:true};await enterConsultantApp();await openDesk(0)};
window.family=async code=>{auth.currentUser={uid:code};user={code,name:rows[code].name};showScreen('homeScreen');await loadFee()};
window.rows=rows;
</script>`);
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
 try{for(const width of [320,1280]){
 const p=await b.newPage({viewport:{width,height:760}});p.setDefaultTimeout(2600);
 p.on('dialog',d=>d.accept());p.on('pageerror',e=>console.log(e.message));
 await p.route('**/*',r=>r.request().url()==='https://demo.test/'?r.fulfill({contentType:'text/html',body:html}):r.abort());await p.goto('https://demo.test/');
 const open=async()=>{
 await p.evaluate(()=>admin());
 const card=p.locator('.client-card').filter({hasText:'أمل'});
 await card.locator('.file-toggle').click();await card.locator('.fee-link').click()};
 const family=code=>p.evaluate(id=>family(id),code);
 await family('A');assert(await p.isHidden('#familyFee'));
 await open();
 const field=n=>p.locator('#feePanel [name='+n+']');
 await field('kind').selectOption({index:1});assert.equal(await field('base').inputValue(),'169');
 await field('discount').fill('١٩');await p.click('.fee-primary');await p.waitForSelector('#feePanel',{state:'hidden'});
 assert.equal(await p.evaluate(()=>rows.A.consultationFee.total),15000);
 await family('B');assert(await p.isHidden('#familyFee'));
 await family('A');assert.match(await p.innerText('#familyFee'),/١٥٠/);
 await open();await p.click('.fee-cancel');await family('A');assert(await p.isHidden('#familyFee'));
 await open();await field('kind').selectOption({index:2});assert.equal(await field('base').inputValue(),'500');
 await field('mode').selectOption('percent');await field('discount').fill('100');await p.click('.fee-primary');assert(await p.isVisible('#feePanel'));
 await field('discount').fill('12.5');assert(await p.locator('#feePanel').evaluate(e=>e.scrollWidth<=e.clientWidth));
 await p.click('.fee-primary');await open();await p.click('.fee-paid');
 assert.equal(await p.evaluate(()=>rows.A.consultationFee.total),43750);
 await family('A');assert.match(await p.innerText('#familyFee'),/تم سداد/);assert(await p.isHidden('#familyFee a'));
 console.log(width,'passed');await p.close();
 }}finally{await b.close()}
})();

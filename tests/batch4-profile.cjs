// Run with: node tests/batch4-profile.cjs (requires Playwright and Chromium).
// Firebase imports are replaced only in this browser fixture; no remote requests are allowed.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const mocks = `
const collection=()=>({}),getDocs=async()=>({docs:[{data:()=>({name:'تجربة',code:'SLEEP',days:5,followupWeeks:3,...__fixture.docs['clients/SLEEP']})}]});
const getDocsFromServer=getDocs;
window.__fixture={docs:{},writes:[],failRead:false,failWrite:false,readDelay:0,readGates:{},writeGate:null,writeAttempts:0};
const initializeApp=()=>({}),getFirestore=()=>({}),getAuth=()=>({currentUser:{uid:'fixture'},authStateReady:async()=>{}}),browserLocalPersistence={};
const setPersistence=async()=>{},onAuthStateChanged=()=>{};
const doc=(_db,collection,id)=>({collection,id});
const getDoc=async ref=>{__fixture.planReads?.push(ref.collection+"/"+ref.id);const key=ref.collection+'/'+ref.id,data=structuredClone(__fixture.docs[key]);if(__fixture.readGates[key])await __fixture.readGates[key].promise;if(__fixture.readDelay)await new Promise(r=>setTimeout(r,__fixture.readDelay));if(__fixture.failRead)throw Error('isolated read failure');return {exists:()=>data!==undefined,data:()=>structuredClone(data)};};
const setDoc=async(ref,data,options)=>{__fixture.writeAttempts++;if(__fixture.writeGate)await __fixture.writeGate.promise;if(__fixture.failWrite)throw Error('isolated write failure');const key=ref.collection+'/'+ref.id;__fixture.writes.push({key,data:structuredClone(data),options});__fixture.docs[key]=options?.merge?{...__fixture.docs[key],...structuredClone(data)}:structuredClone(data);};
const updateDoc=(ref,data)=>setDoc(ref,data,{merge:true});
`;
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html=html.replace(/const firebaseConfig = await stagingConfig[\s\S]*?const fb = initializeApp/,'const firebaseConfig={}; const fb = initializeApp');
html = html.replace(/^import .*;\r?$/gm, '').replace('<script type="module">', '<script type="module">'+mocks)
  .replace('</script>', `window.__sleep={wakeWindows,sleepDay,averages,periods,compareSleep,consultant:()=>{auth.currentUser={uid:consultantUid};user={isConsultant:true};}};window.__batch4={asMother:(code='BATCH4')=>{auth.currentUser={uid:code};user={...__fixture.docs['clients/'+code],code,name:'أم اختبار',isConsultant:false};viewingClient=null;},open:goToProfile,save:submitSurvey,review:viewSurveyAsync,log:buildLogHTML,home:showHome};</script>`);
(async () => {
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try {
  for(const width of [390,1440]) {
   const page=await browser.newPage({viewport:{width,height:900}}), errors=[];
   page.setDefaultTimeout(4000);page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.dismiss());
   await page.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.origin!=='http://127.0.0.1:9999')return route.abort();
    if(u.pathname==='/Dadasleep/')return route.fulfill({contentType:'text/html',body:html});
    if(u.pathname.startsWith('/Dadasleep/assets/images/'))return route.fulfill({contentType:'image/webp',body:fs.readFileSync(path.join(root,u.pathname.slice('/Dadasleep/'.length)))});
    return route.abort();
   });
   await page.goto('http://127.0.0.1:9999/Dadasleep/');await page.waitForFunction(()=>!!window.__batch4);
   // Dirty records remain separate even if the form is replaced before the debounce.
   await page.evaluate(()=>{__batch4.asMother('AUTO');goToDiary()});
   const ready=day=>page.waitForFunction(day=>{
     const el=document.querySelector('#tab-log .sleep-entry');
     return el?.ready&&el.record==='AUTO/'+day+'/false';
   },day);
   await ready(1);
   const note=page.locator('#tab-log #extraNotes');
   const selectDay=async n=>{await page.locator('#daySelector button').nth(n-1).click();await ready(n)};
   await page.context().setOffline(true);
   await note.fill('يوم أول');
   await selectDay(2);
   await note.fill('يوم ثان');
   await selectDay(1);
   assert.equal(await note.inputValue(),'يوم أول');
   assert(await page.isVisible('#sleepWarning'));
   assert(await page.evaluate(()=>!dispatchEvent(new Event('beforeunload',{cancelable:true}))));
   assert(!await page.evaluate(()=>__fixture.docs['sleepData/AUTO_day1']));
   await page.context().setOffline(false);
   await page.waitForFunction(()=>__fixture.docs['sleepData/AUTO_day2']?.extraNotes==='يوم ثان'&&__fixture.docs['sleepData/AUTO_day1']?.extraNotes==='يوم أول');
   await page.evaluate(()=>{__fixture.failWrite=true});
   await note.fill('محاولة أخرى');
   await page.waitForFunction(()=>document.querySelector('#tab-log .save-status').textContent.includes('تعذّر'));
   await page.evaluate(()=>{__fixture.failWrite=false});
   await page.click('#tab-log .btn-primary');
   await page.waitForFunction(()=>__fixture.docs['sleepData/AUTO_day1'].extraNotes==='محاولة أخرى');
   await page.evaluate(()=>{__fixture.writeGate=Promise.withResolvers()});
   await note.fill('قبل');
   await page.click('#tab-log .btn-primary');
   await note.fill('بعد');
   await page.evaluate(()=>{__fixture.writeGate.resolve();__fixture.writeGate=null});
   await page.waitForFunction(()=>__fixture.docs['sleepData/AUTO_day1'].extraNotes==='بعد');
   await page.locator('#tab-log #wakeTime ~ select').first().selectOption('07');
   await selectDay(2);await selectDay(1);
   assert.equal(await page.locator('#tab-log #wakeTime ~ select').first().inputValue(),'07');
   await page.click('#tab-log #wakeTime ~ button');
   await page.evaluate(()=>saveDay());
   await page.evaluate(()=>goToFollowup());
   await page.locator('#fuLogW1 #extraNotes').fill('متابعة فقط');
   await page.waitForFunction(()=>__fixture.docs['followup/AUTO_fu1']?.extraNotes==='متابعة فقط');
   assert.equal(await page.evaluate(()=>__fixture.docs['sleepData/AUTO_day1'].extraNotes),'بعد');
   await page.reload();await page.waitForFunction(()=>!!window.__batch4);
   await page.evaluate(()=>{__batch4.asMother();__batch4.home();});
   assert.deepEqual(await page.locator('#homeScreen .home-card-icon').allTextContents(),['👶🏻','🌙','📋','🌱']);
   // Existing profile, including unrepresented historical fields, must survive editing.
   await page.evaluate(()=>{__fixture.docs['surveys/BATCH4']={momName:'أم قديمة',babyName:'طفل تجريبي',phone:'000',birth:'وصف الولادة',otherKids:'نعم',otherKidsDetail:'طفل آخر',health:'نعم',healthDetail:'حساسية',routine:'نعم',routineDetail:'قصة',sleepPlace:'مكان قديم مخصص',sleepHow:'حمل ثم تربيت',backToSleep:'صوت خاص',personality:'طباع محفوظة خاصة',personalityDesc:'وصف محفوظ',sleepOnset:'17',bedtimeStart:'20:00',unknownLegacy:{keep:true}};window.originalProfile=structuredClone(__fixture.docs['surveys/BATCH4']);});
   await page.evaluate(()=>__batch4.open());
   assert.equal(await page.locator('#s_momName').inputValue(),'أم قديمة');
   assert.equal(await page.locator('#s_sleepPlaceOther').inputValue(),'مكان قديم مخصص');
   assert.equal(await page.locator('#s_backToSleepOther').inputValue(),'صوت خاص');
   assert.equal(await page.locator('#s_sleepHowOther').inputValue(),'حمل ثم تربيت');
   assert.equal(await page.locator('#rg_personality').count(),0);
   assert.equal(await page.locator('#s_pregnancyIron').inputValue(),'');
   assert.equal(await page.locator('#surveyScreen [required]').count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   await page.locator('#surveyScreen').screenshot({path:`/tmp/batch4-profile-${width}.png`});
   for(const choice of ['نعم','لا','لا أتذكر']){await page.locator('#s_pregnancyIron').selectOption(choice);assert.equal(await page.locator('#s_pregnancyIron').inputValue(),choice);}
   await page.locator('#s_pregnancyIron').selectOption('لا أتذكر');
   for(const val of ['الأم','الأب','أخرى'])await page.locator(`#s_dayCaregivers input[value="${val}"]`).check();
   await page.locator('#s_dayCaregiverOther').fill('خالة <آمنة>');
   for(const val of ['المربية','الجد أو الجدة','أخرى'])await page.locator(`#s_nightCaregivers input[value="${val}"]`).check();
   await page.locator('#s_nightCaregiverOther').fill('رعاية ليلية اختيارية');
   await page.evaluate(()=>nextSection());
   for(const [id,text]of [['dayActivities','لعب وخروج\nوقصة قبل النوم'],['napEnvironment','إضاءة هادئة'],['nightEnvironment','غرفة مظلمة']])await page.locator('#s_'+id).fill(text);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   const next=()=>page.locator('.survey-section.active .btn-next').click();
   await next();
   assert.equal(await page.locator('#surveyProgress .progress-dot').count(),6);
   assert.equal(await page.locator('#sensoryQuestions > *').count(),7);
   await page.locator('#soundReaction input').first().check();
   await page.locator('#textures input').first().check();
   await page.locator('#textures input[type=checkbox]').last().check();
   assert.equal(await page.locator('#textures input:checked').count(),1);
   await page.locator('#textures input').first().check();
   await page.locator('#textures input[value="أخرى"]').check();
   await page.locator('#texturesOther').fill('قماش <تجربة>');
   await page.locator('#sensoryNotes').fill('ملاحظة حسية');
   await next();
   assert.equal(await page.locator('#temperamentQuestions > *').count(),10);
   await page.locator('#newPeople input').first().check();
   await page.locator('#tiredSigns input').first().check();
   await page.locator('#temperamentChallenge').fill('تغيير المكان');
   await page.locator('#temperament .btn-prev').click();
   assert.equal(await page.locator('#textures input:checked').count(),2);
   for(const id of ['sensory','temperament','sec3','sec4']){
    assert(await page.locator('#'+id).isVisible());
    assert(await page.locator('#'+id).evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await next();
   }
   await page.waitForSelector('#homeScreen.active');
   const saved=await page.evaluate(()=>__fixture.docs['surveys/BATCH4']);
   assert.deepEqual(saved.textures,['ملابس أو أقمشة معيّنة','أخرى']);
   assert.equal(saved.soundReaction,'يفزع ويبكي');
   assert.equal(saved.newPeople,'يتفاعل معهم مباشرة');
   assert.deepEqual(saved.tiredSigns,['يصبح أكثر هدوءًا']);
   assert.deepEqual(saved.dayCaregivers,['الأم','الأب','أخرى']);assert.deepEqual(saved.nightCaregivers,['المربية','الجد أو الجدة','أخرى']);
   assert.equal(saved.momName,'أم قديمة');assert.equal(saved.personalityDesc,'وصف محفوظ');assert.equal(saved.sleepPlace,'مكان قديم مخصص');assert.equal(saved.backToSleep,'صوت خاص');assert.equal(saved.sleepHow,'حمل ثم تربيت');assert.equal(saved.personality,'طباع محفوظة خاصة');assert.equal(saved.sleepOnset,'17');assert.deepEqual(saved.unknownLegacy,{keep:true});
   for(const [key,value]of Object.entries(await page.evaluate(()=>window.originalProfile)))assert.deepEqual(saved[key],value,'preserve '+key);
   assert.equal((await page.evaluate(()=>__fixture.writes.at(-1))).options.merge,true);
   await page.evaluate(()=>__batch4.open());
   assert.equal(await page.locator('#texturesOther').inputValue(),'قماش <تجربة>');
   assert.equal(await page.locator('#newPeople input:checked').count(),1);
   assert.equal(await page.locator('#s_dayCaregivers input:checked').count(),3);assert.equal(await page.locator('#s_nightCaregivers input:checked').count(),3);
   assert.equal(await page.locator('#s_dayCaregiverOther').inputValue(),'خالة <آمنة>');
   assert.equal(await page.locator('#s_pregnancyIron').inputValue(),'لا أتذكر');
   assert.equal(await page.locator('#s_nightCaregiverOther').inputValue(),'رعاية ليلية اختيارية');
   for(const [id,text]of [['dayActivities','لعب وخروج\nوقصة قبل النوم'],['napEnvironment','إضاءة هادئة'],['nightEnvironment','غرفة مظلمة']])assert.equal(await page.locator('#s_'+id).inputValue(),text);
   await page.locator('#s_dayCaregivers input[value="أخرى"]').uncheck();assert.equal(await page.locator('#dayCaregiverOtherGroup').isVisible(),false);
   await page.locator('#s_dayCaregivers input[value="أخرى"]').check();assert.equal(await page.locator('#s_dayCaregiverOther').inputValue(),'خالة <آمنة>');
   await page.evaluate(()=>{showScreen('appScreen');return __batch4.review('BATCH4','طفل تجريبي');});
   const review=await page.locator('#tab-log').innerText();for(const value of ['قماش <تجربة>','ملاحظة حسية','تغيير المكان','يتفاعل معهم مباشرة','لا أتذكر','الأم، الأب، أخرى','المربية، الجد أو الجدة، أخرى','خالة <آمنة>','لعب وخروج','إضاءة هادئة','غرفة مظلمة'])assert.ok(review.includes(value),value);
   assert.equal(await page.locator('#tab-log آمنة').count(),0);
   // Legacy consultant review tolerates missing optional fields.
   await page.evaluate(()=>{__fixture.docs['surveys/LEGACY']={momName:'أم سابقة',babyName:'طفل سابق'};return __batch4.review('LEGACY','طفل سابق');});
   const legacyReview=await page.locator('#tab-log').innerText();assert.ok(legacyReview.includes('أم سابقة'));assert.ok(!legacyReview.includes('undefined'));assert.ok(!legacyReview.includes('نقص الحديد'));
   // Unedited known fields changed elsewhere after loading must not be rewritten.
   await page.evaluate(()=>{__batch4.asMother();return __batch4.open();});
   await page.evaluate(()=>{__fixture.docs['surveys/BATCH4'].phone='concurrent-update';});
   await page.locator('#s_pregnancyIron').selectOption('لا');await page.evaluate(()=>__batch4.save());
   assert.equal(await page.evaluate(()=>__fixture.docs['surveys/BATCH4'].phone),'concurrent-update');
   assert.deepEqual(Object.keys(await page.evaluate(()=>__fixture.writes.at(-1).data)).sort(),['code','pregnancyIron','profileDone','profilePending','profileStep','savedAt']);
   // Deliberately clearing optional fields must persist and remain cleared on reload.
   await page.evaluate(()=>__batch4.open());await page.locator('#s_pregnancyIron').selectOption('');
   await page.locator('#s_dayCaregivers input[value="أخرى"]').uncheck();
   await page.evaluate(()=>{document.getElementById('s_dayCaregiverOther').value='';document.getElementById('s_dayActivities').value='';return __batch4.save();});
   await page.evaluate(()=>__batch4.open());assert.equal(await page.locator('#s_pregnancyIron').inputValue(),'');assert.equal(await page.locator('#s_dayCaregiverOther').inputValue(),'');assert.equal(await page.locator('#s_dayActivities').inputValue(),'');assert.equal(await page.locator('#dayCaregiverOtherGroup').isVisible(),false);
   assert.deepEqual(await page.evaluate(()=>__fixture.docs['surveys/BATCH4'].dayCaregivers),['الأم','الأب']);
   // Empty new questions must not block submission or leak previous profile answers.
   await page.evaluate(()=>{__batch4.asMother('EMPTY');return __batch4.open();});
   assert.equal(await page.locator('#s_momName').inputValue(),'');assert.equal(await page.locator('#s_dayCaregivers input:checked').count(),0);
   await page.evaluate(()=>__batch4.save());assert.deepEqual(await page.evaluate(()=>__fixture.docs['surveys/EMPTY'].dayCaregivers),[]);
   // Submission is blocked while a profile read is still pending.
   await page.evaluate(()=>{let release;const promise=new Promise(r=>release=r);__fixture.readGates['surveys/EMPTY']={promise,release};window.pendingProfile=__batch4.open();});
   const pendingWrites=await page.evaluate(()=>__fixture.writes.length);await page.evaluate(()=>__batch4.save());assert.equal(await page.evaluate(()=>__fixture.writes.length),pendingWrites);
   await page.evaluate(()=>{__fixture.readGates['surveys/EMPTY'].release();return window.pendingProfile;});await page.evaluate(()=>{delete __fixture.readGates['surveys/EMPTY'];});
   // A failed load must never permit overwriting a document with a blank form.
   await page.evaluate(()=>{__fixture.failRead=true;return __batch4.open();});
   assert.equal(await page.locator('#sec4 .btn-next').isDisabled(),true);
   const writes=await page.evaluate(()=>__fixture.writes.length);await page.evaluate(()=>__batch4.save());assert.equal(await page.evaluate(()=>__fixture.writes.length),writes);
   await page.evaluate(()=>{__fixture.failRead=false;return __batch4.open();});
   // Save errors leave answers available for retry.
   await page.locator('#s_pregnancyIron').selectOption('نعم');await page.evaluate(()=>{__fixture.failWrite=true;return __batch4.save();});assert.equal(await page.locator('#s_pregnancyIron').inputValue(),'نعم');
   await page.evaluate(()=>{__fixture.failWrite=false;return __batch4.save();});
   // A newer profile read wins even if the earlier request resolves last.
   await page.evaluate(()=>{
    __fixture.docs['surveys/SLOW']={momName:'أم بطيئة',sleepHow:'طريقة قديمة'};__fixture.docs['surveys/FAST']={momName:'أم سريعة',dayCaregivers:['الأب'],dayCaregiverOther:'نص اختياري محفوظ'};
    let release;const promise=new Promise(r=>release=r);__fixture.readGates['surveys/SLOW']={promise,release};
    __batch4.asMother('SLOW');window.slowRead=__batch4.open();__batch4.asMother('FAST');window.fastRead=__batch4.open();
   });
   await page.evaluate(()=>window.fastRead);assert.equal(await page.locator('#s_momName').inputValue(),'أم سريعة');
   await page.evaluate(()=>{__fixture.readGates['surveys/SLOW'].release();return window.slowRead;});
   assert.equal(await page.locator('#s_momName').inputValue(),'أم سريعة');assert.equal(await page.locator('#s_dayCaregivers input[value="الأب"]').isChecked(),true);assert.equal(await page.locator('#s_dayCaregiverOther').inputValue(),'نص اختياري محفوظ');assert.equal(await page.locator('#sec4 .btn-next').isDisabled(),false);
   // Request versions also protect overlapping reads in the very same session.
   for(const firstFinishesLast of [true,false]){
    await page.evaluate(()=>{
     __batch4.asMother('REPEAT');__fixture.docs['surveys/REPEAT']={momName:'إجابة قديمة'};
     let release;const promise=new Promise(r=>release=r);window.firstGate={promise,release};__fixture.readGates['surveys/REPEAT']=window.firstGate;window.firstRead=__batch4.open();
     __fixture.docs['surveys/REPEAT']={momName:'إجابة أحدث'};
     let release2;const promise2=new Promise(r=>release2=r);window.secondGate={promise:promise2,release:release2};__fixture.readGates['surveys/REPEAT']=window.secondGate;window.secondRead=__batch4.open();
    });
    if(firstFinishesLast){
     await page.evaluate(()=>{window.secondGate.release();return window.secondRead;});
     await page.evaluate(()=>{window.firstGate.release();return window.firstRead;});
    }else{
     await page.evaluate(()=>{window.firstGate.release();return window.firstRead;});
     assert.equal(await page.locator('#sec4 .btn-next').isDisabled(),true);assert.equal(await page.locator('#s_momName').isDisabled(),true);
     await page.evaluate(()=>{window.secondGate.release();return window.secondRead;});
    }
    assert.equal(await page.locator('#s_momName').inputValue(),'إجابة أحدث');assert.equal(await page.locator('#sec4 .btn-next').isDisabled(),false);
   }
   await page.evaluate(()=>__batch4.asMother('FAST'));
   // An outstanding read cannot hydrate a new session, even for the same account code.
   await page.evaluate(()=>{let release;const promise=new Promise(r=>release=r);__fixture.readGates['surveys/FAST']={promise,release};window.oldSessionRead=__batch4.open();__batch4.asMother('FAST');__fixture.readGates['surveys/FAST'].release();});
   await page.evaluate(()=>window.oldSessionRead);assert.equal(await page.locator('#s_momName').inputValue(),'');assert.equal(await page.locator('#sec4 .btn-next').isDisabled(),true);
   // Save snapshots are single-flight; reopening is blocked until the write completes.
   await page.evaluate(()=>{__batch4.asMother('SAVE');return __batch4.open();});
   await page.locator('#s_momName').fill('أم محفوظة');
   const attempts=await page.evaluate(()=>__fixture.writeAttempts);
   await page.evaluate(()=>{let release;const promise=new Promise(r=>release=r);__fixture.writeGate={promise,release};window.pendingSave=__batch4.save();});
   assert.equal(await page.locator('#sec4 .btn-next').isDisabled(),true);assert.equal(await page.locator('#s_momName').isDisabled(),true);assert.equal(await page.locator('#sec4 .btn-next').innerText(),'جاري الحفظ...');
   await page.evaluate(()=>__batch4.save());await page.evaluate(()=>__batch4.open());assert.equal(await page.evaluate(()=>__fixture.writeAttempts),attempts+1);assert.equal(await page.locator('#s_momName').inputValue(),'أم محفوظة');
   // Completing a save after navigation must not take over the current screen.
   await page.evaluate(()=>{showScreen('landingScreen');__fixture.writeGate.release();return window.pendingSave;});
   assert.equal(await page.locator('#landingScreen').evaluate(e=>e.classList.contains('active')),true);assert.equal(await page.locator('#sec4 .btn-next').isDisabled(),false);
   assert.equal(await page.evaluate(()=>__fixture.docs['surveys/SAVE'].momName),'أم محفوظة');
   await page.evaluate(()=>{__fixture.writeGate=null;return __batch4.open();});
   // Completing an old session save cannot enable submission after same-account re-login.
   await page.locator('#s_momName').fill('تعديل محفوظ');
   await page.evaluate(()=>{let release;const promise=new Promise(r=>release=r);__fixture.writeGate={promise,release};window.sessionSave=__batch4.save();__batch4.asMother('SAVE');showScreen('loginScreen');__fixture.writeGate.release();});
   await page.evaluate(()=>window.sessionSave);assert.equal(await page.locator('#loginScreen').evaluate(e=>e.classList.contains('active')),true);assert.equal(await page.locator('#sec4 .btn-next').isDisabled(),true);
   await page.evaluate(()=>{__fixture.writeGate=null;return __batch4.open();});assert.equal(await page.locator('#s_momName').inputValue(),'تعديل محفوظ');
   await page.evaluate(()=>{__batch4.asMother('RESUME');return __batch4.open()});
   await page.context().setOffline(true);
   await page.locator('#s_momName').fill('مسودة');
   await page.locator('#profileExit').click();
   assert(await page.locator('#surveyScreen').isVisible());
   assert.match(await page.locator('#profileState').innerText(),/الاتصال مقطوع/);
   await page.context().setOffline(false);
   await page.waitForFunction(()=>__fixture.docs['surveys/RESUME']?.momName==='مسودة');
   await page.locator('#s_momName').fill('اختبار الحفظ');
   await page.locator('#sec1 .btn-next').click();
   await page.waitForFunction(()=>__fixture.docs['surveys/RESUME']?.profileStep===1);
   assert.match(await page.locator('#surveyPercent').innerText(),/17٪/);
   await page.evaluate(()=>__fixture.failWrite=true);
   await page.locator('#s_dayActivities').fill('نشاط');
   await page.locator('#profileExit').click();
   await page.waitForFunction(()=>document.querySelector('#profileState').textContent.includes('تعذّر'));
   assert(await page.locator('#surveyScreen').isVisible());
   await page.evaluate(()=>__fixture.failWrite=false);
   await page.locator('#profileExit').click();
   await page.waitForSelector('#homeScreen.active');
   await page.evaluate(()=>__batch4.open());
   assert(await page.locator('#sec2').isVisible());
   assert.equal(await page.locator('#s_dayActivities').inputValue(),'نشاط');
   await page.evaluate(()=>__batch4.save());
   assert.equal(await page.evaluate(()=>__fixture.docs['surveys/RESUME'].profilePending),false);
   await page.evaluate(()=>showTab('case'));
   assert.equal(await page.locator('#tab-case.active').count(),0);
   // Follow-up and diary share nap and nighttime question builders; IDs and limits stay intact.
   for(const mode of ['diary','followup']){
    await page.evaluate(mode=>{showScreen('appScreen');document.getElementById('tab-log').innerHTML=__batch4.log(mode);showTab('log');},mode);
    assert.equal(await page.locator('#tab-log label').filter({hasText:'كم استغرق حتى نام طفلك؟ (بالدقائق)'}).count(),4);
    assert.equal(await page.locator('#sleepDuration').getAttribute('max'),'180');assert.equal(await page.locator('#nap1Onset').getAttribute('max'),'120');
   }
   // Sleep calculations, scoped clocks and comparison using isolated mock data.
   await page.evaluate(()=>{
    __batch4.asMother('SLEEP');
    Object.assign(__fixture.docs,{
      'sleepData/SLEEP_day1':{nap1Start:'11:30',nap1End:'12:30',nap1Duration:'999',bedtime:'20:00',awakeMinutes:'45',nightWakings:'2'},
      'sleepData/SLEEP_day2':{wakeTime:'07:00'},
      'followup/SLEEP_fu7':{bedtime:'23:30',nightWakings:'0',noNaps:true},
      'followup/SLEEP_fu8':{wakeTime:'06:30',bedtime:'00:15',nextMorning:'07:45',nightWakings:'0'}
    });
   });
   const values=await page.evaluate(()=>{
     const {sleepDay,averages,periods}=__sleep;
     const docs=__fixture.docs;
     const rows=periods([docs['sleepData/SLEEP_day1'],docs['sleepData/SLEEP_day2']],false)[0].rows;
     const stats=averages(rows);
     const follow=periods(Array.from({length:14},(_,i)=>docs['followup/SLEEP_fu'+(i+1)]),true);
     return [stats.day.mean,stats.day.count,stats.net.mean,stats.span.mean,stats.total.mean,stats.wakes.mean,
       averages(follow[0].rows).net.mean,averages(follow[1].rows).net.mean,averages(follow[0].rows).day.mean,
       sleepDay({bedtime:'08:00',nextMorning:'08:00'}).span,
       sleepDay({bedtime:'20:00',nextMorning:'07:00'}).net,
       sleepDay({bedtime:'20:00',nextMorning:'06:00'},{wakeTime:'07:00'}).span,
       sleepDay({nap1Start:'09:00',nap1End:'10:00',nap2Start:'09:30',nap2End:'11:00'}).day,
       sleepDay({nap1Start:'11:00',nap1Duration:'90'}).day,
       sleepDay({nap1Duration:'45'}).day];
   });
   assert.deepEqual(values,[60,1,615,660,675,2,420,450,0,null,null,null,null,null,45]);
   await page.evaluate(()=>goToDiary());
   await page.waitForFunction(()=>document.querySelector('#tab-log .sleep-entry')?.ready);
   assert.equal(await page.locator('#tab-log #nap1Duration').inputValue(),'60');
   await page.evaluate(()=>showTab('summary'));
   assert.match(await page.locator('#summaryStats').innerText(),/10 س 15 د/);
   await page.evaluate(()=>goToFollowup());
   const setTime=async(id,h,m,p)=>{
     const sel=page.locator('#fuLogW1 #'+id+' ~ select');
     for(const [i,v] of [h,m,p].entries())await sel.nth(i).selectOption(v);
   };
   await setTime('nap1Start','11','45','am');
   await setTime('nap1End','12','15','pm');
   await setTime('bedtime','12','30','am');
   assert.equal(await page.locator('#fuLogW1 #nap1Duration').inputValue(),'30');
   assert.equal(await page.locator('#tab-log #nap1Duration').inputValue(),'60');
   assert(await page.locator('#fuLogW1').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await page.evaluate(()=>showFollowupTab('week2'));
   await page.evaluate(()=>showFollowupTab('week1'));
   await page.locator('#fuLogW1 .wake-buttons button').nth(3).click();
   await page.evaluate(()=>saveFuDay());
   const day=await page.evaluate(()=>__fixture.docs['followup/SLEEP_fu1']);
   assert.equal(day.nightWakings,'3');assert.equal(day.wakingTimes,'');
   assert.equal(day.bedtime,'00:30');assert.equal(day.nap1End,'12:15');assert.equal(day.nap1Duration,'30');
   await page.evaluate(()=>showFollowupTab('fusummary'));
   assert.equal(await page.locator('#fuSummaryDays').count(),0);
   assert.equal(await page.locator('#consultantNotes').evaluate(el=>el.readOnly),true);
   assert.equal(await page.locator('#fu-notes button').count(),0);
   await page.evaluate(()=>__sleep.compareSleep({code:'SLEEP'}));
   assert.equal(await page.locator('.sleep-table').count(),0);
   assert.equal(await page.locator('.wake-comparison').count(),0);
   const windows=await page.evaluate(()=>{
     const day={wakeTime:'07:00',nap1Start:'09:00',nap1End:'10:00',nap2Start:'13:00',nap2End:'14:00',bedtime:'19:00'};
     const three={...day,nap3Start:'17:30',nap3End:'18:00',bedtime:'00:15'};
     Object.assign(__fixture.docs,{'sleepData/SLEEP_day3':day,'followup/SLEEP_fu2':{...day,wakeTime:'06:30'},'followup/SLEEP_fu10':three});
     return [day,three,{...day,wakeTime:''},{...day,nap2Start:'09:30'},{noNaps:true,wakeTime:'07:00',bedtime:'20:00'}].map(__sleep.wakeWindows);
   });
   assert.deepEqual(windows[0].values,{first:120,gap1:180,last:300});
   assert.deepEqual(windows[1].values,{first:120,gap1:180,gap2:210,last:375});
   assert.deepEqual(windows[2].values,{first:null,gap1:180,last:300});
   assert.equal(windows[3],null);
   assert.deepEqual(windows[4].values,{whole:780});
   await page.evaluate(async()=>{__sleep.consultant();showScreen('appScreen');await showTab('clients');});
   if(!await page.locator('.dates-link').isVisible())await page.locator('.file-toggle').click();
   await page.locator('.dates-link').click();
   await page.locator('#datePanel [name=diaryStart]').fill('2026-12-27');
   assert.equal(await page.locator('#datePanel [name=callDate]').inputValue(),'2027-01-02');
   assert.equal(await page.locator('#datePanel [name=followStart]').inputValue(),'2027-01-03');
   await page.locator('#datePanel [name=callTime]').fill('15:15');
   await page.locator('#datePanel .btn-primary').click();
   await page.waitForFunction(()=>__fixture.docs['clients/SLEEP']?.callTime==='15:15');
   await page.evaluate(()=>Object.assign(__fixture.docs['sleepData/SLEEP_day3'],{nap1Mood:'مبسوط',nap1Onset:'15'}));
   if(!await page.locator('.case-link').isVisible())await page.locator('.file-toggle').click();
   await page.locator('.case-link').click();
   await page.waitForSelector('#caseQuestions');
   assert.match(await page.locator('#tab-case').innerText(),/مبسوط/);
   assert.match(await page.locator('#tab-case').innerText(),/الخميس/);
   assert(await page.locator('#tab-case').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   await page.locator('#caseQuestions').fill('سؤال خاص');
   await page.locator('#tab-case .btn-primary').click();
   await page.waitForFunction(()=>__fixture.docs['planDrafts/SLEEP']?.caseNotes.questions==='سؤال خاص');
   await page.locator('#tab-case .store-back-btn').click();
   if(!await page.locator('.compare-link').isVisible())await page.locator('.file-toggle').click();
   await page.locator('.compare-link').click();
   await page.waitForSelector('.sleep-table');
   assert.match(await page.locator('#tab-comparison').textContent(),/عن الأسبوع السابق/);
   assert.equal(await page.locator('.sleep-table').first().evaluate(e=>getComputedStyle(e).fontSize),'13px');
   const panel=page.locator('.wake-comparison');
   await panel.getByText('قيلولتان',{exact:true}).click();
   assert.equal(await panel.locator('tbody tr').count(),3);
   assert.match(await panel.locator('tbody tr').first().innerText(),/2 س 30 د/);
   await panel.getByText('٣ قيلولات',{exact:true}).click();
   assert.match(await panel.innerText(),/6 س 15 د/);
   assert.equal(await panel.locator('tbody tr').count(),4);
   await panel.getByText('كل الأيام',{exact:true}).click();
   assert.match(await page.locator('#tab-comparison').textContent(),/زاد 30 د/);
   assert(await page.locator('#tab-comparison').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   assert.equal(await page.locator('.sleep-table').first().locator('thead th').count(),5);
   await page.evaluate(()=>{window.confirm=()=>true;__fixture.docs['consultantNotes/SLEEP']={notes:'ملاحظة محفوظة'};});
   await page.locator('.final-editor select').selectOption('2');
   await page.locator('.final-editor .btn-primary').click();
   await page.waitForFunction(()=>__fixture.docs['consultantNotes/SLEEP'].finalResult);
   await page.evaluate(()=>showTab('clients'));
   await page.evaluate(()=>{__fixture.docs['surveys/SLEEP']={momName:'نورة',babyName:'سالم'};});
   if(!await page.locator('.plan-link').isVisible())await page.locator('.file-toggle').click();
   await page.locator('.plan-link').click();
   const editor=page.locator('.plan-editor'),paper=page.locator('#planScreen .plan-paper');
   const section=title=>editor.locator('details').filter({has:page.locator('summary',{hasText:title})});
   const openSection=async title=>{const el=section(title);await el.locator('summary').click();return el;};
   const intro=await openSection('إلى ماما نورة');
   await intro.locator('textarea').fill('أهلًا ماما {الأم}');
   const schedule=await openSection('يومنا المقترح');
   await schedule.getByText('＋ إضافة فترة').click();
   await schedule.locator('input[type=time]').fill('12:30');
   assert.equal(await paper.locator('svg').count(),1);
   await schedule.getByText('حذف',{exact:true}).last().click();
   assert.equal(await paper.locator('svg').count(),0);
   await editor.getByText('＋ استرجاع يومنا المقترح').click();
   assert.equal(await paper.locator('svg').count(),1);
   await schedule.getByText('حذف',{exact:true}).last().click();
   const topics=await openSection('خطة نوم سالم');
   const names=await topics.locator('select option').allTextContents();
   assert(names.includes('الساعة البيولوجية وضغط النوم')&&names.includes('أسلوب التنويم'));
   assert(!names.includes('ضغط النوم')&&!names.includes('الساعة البيولوجية'));
   await topics.locator('select').selectOption({label:'تقليل الرضعات الليلية'});
   await topics.getByText('＋ إضافة محور').click();
   assert.equal(await topics.locator('.plan-item textarea').count(),1);
   await topics.locator('.plan-item textarea').fill('حسب استجابة {الطفل}');
   await topics.locator('input').first().fill('خطة تقليل الرضعات');
   const strategy=await openSection('استراتيجيتنا الحالية');
   await strategy.locator('[name=strategy]').fill('بنركز على تمديد فترات الاستيقاظ');
   const addPoint=strategy.getByText('＋ إضافة نقطة');
   const steps=strategy.locator('.strategy-point');
   const points=paper.locator('.strategy-points li');
   await addPoint.click();
   await steps.last().locator('textarea').fill('نراقب استجابة {الطفل}');
   await addPoint.click();
   await steps.last().locator('textarea').fill('تثبيت موعد الاستيقاظ');
   await steps.last().getByText('↑ للأعلى').click();
   await steps.last().getByText('حذف').click();
   assert.equal(await points.count(),1);
   await strategy.getByText(/استرجاع نقطة/).click();
   await addPoint.click();
   assert.deepEqual(await points.allTextContents(),['تثبيت موعد الاستيقاظ','نراقب استجابة سالم']);
   await openSection('تحليل نوم سالم');
   await page.locator('.plan-editor [name=analysis]').fill('مراجعة <طفلي>');
   assert.equal(await page.evaluate(()=>__fixture.docs['consultantNotes/SLEEP'].plan),undefined);
   await page.waitForFunction(()=>__fixture.docs['planDrafts/SLEEP']?.model?.blocks.some(b=>b.text==='مراجعة <طفلي>'));
   assert.equal(await page.evaluate(()=>__fixture.docs['consultantNotes/SLEEP'].plan),undefined);
   await page.locator('#planScreen .store-back-btn').click();
   await page.locator('.doors button').first().click();
   if(!await page.locator('.plan-link').isVisible())await page.locator('.file-toggle').click();
   await page.locator('.plan-link').click();
   await openSection('تحليل نوم سالم');
   assert.equal(await editor.locator('[name=analysis]').inputValue(),'مراجعة <طفلي>');
   await page.evaluate(()=>__fixture.failWrite=true);
   await editor.locator('[name=analysis]').fill('تعديل مؤقت');
   await editor.locator('.share-plan').click();
   await page.waitForFunction(()=>document.querySelector('.draft-info').innerText.includes('لم تُحفظ'));
   assert.equal(await page.evaluate(()=>__fixture.docs['consultantNotes/SLEEP'].plan),undefined);
   await page.evaluate(()=>__fixture.failWrite=false);
   await editor.locator('[name=analysis]').fill('مراجعة <طفلي>');
   await page.locator('.share-plan').click();
   await page.waitForFunction(()=>__fixture.docs['consultantNotes/SLEEP'].plan);
   assert.equal(await page.evaluate(()=>__fixture.docs['consultantNotes/SLEEP'].notes),'ملاحظة محفوظة');
   await page.context().setOffline(true);
   await editor.locator('[name=analysis]').fill('تعديل خاص بالمستشارة');
   assert.match(await editor.locator('[role=status]').innerText(),/النسخة السابقة/);
   await editor.locator('.share-plan').click();
   assert.match(await editor.locator('[role=status]').innerText(),/بالإنترنت/);
   await page.context().setOffline(false);
   await page.waitForFunction(()=>__fixture.docs['planDrafts/SLEEP'].model.blocks.some(b=>b.text==='تعديل خاص بالمستشارة'));
   await page.evaluate(async()=>{await viewClientFollowup('SLEEP','تجربة');await showFollowupTab('fusummary');});
   assert.match(await page.locator('#fuSummaryDays').innerText(),/الأسبوع 2/);
   await page.evaluate(()=>{__fixture.planReads=[];__batch4.asMother('SLEEP');__batch4.home();});
   assert.equal(await page.locator("#homeDates").count(),0);
   await page.locator('#myPlan').click();
   await page.waitForSelector('#planScreen .plan-paper');
   assert.equal(await page.locator('#planScreen textarea').count(),0);
   assert.match(await page.locator('#planScreen .plan-paper').innerText(),/مراجعة <طفلي>/);
   assert.match(await page.locator('#planScreen .plan-paper').innerText(),/مرات الاستيقاظ الليلي/);
   assert(await page.locator('#planScreen').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
   assert.match(await paper.innerText(),/إلى ماما نورة/);
   assert.match(await paper.innerText(),/تحليل نوم سالم/);
   assert.match(await paper.innerText(),/بنركز على تمديد فترات الاستيقاظ/);
   assert.deepEqual(await points.allTextContents(),['تثبيت موعد الاستيقاظ','نراقب استجابة سالم']);
   assert.match(await paper.innerText(),/حسب استجابة سالم/);
   assert.equal(await paper.locator('.topic-entry h4').innerText(),'تقليل الرضعات الليلية');
   assert.doesNotMatch(await paper.innerText(),/سؤال خاص/);
   assert.equal(await page.evaluate(()=>__fixture.docs['planDrafts/SLEEP'].caseNotes.questions),'سؤال خاص');
   assert.equal(await paper.locator('.topic-note').innerText(),'حسب استجابة سالم');
   assert.notEqual(await paper.locator('.topic-note').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)');
   assert.doesNotMatch(await paper.innerText(),/ليش هذا مهم|نوافذ الاستيقاظ|عن الأسبوع السابق/);
   assert.doesNotMatch(await paper.innerText(),/يومنا المقترح|الأسبوع الأول|الأسبوع الثاني|أهدافنا/);
   assert.equal(await paper.locator('svg').count(),0);
   const pdf=await page.pdf({format:'A4'});
   assert(pdf.length>5000);
   assert.doesNotMatch(await paper.innerText(),/تعديل خاص بالمستشارة/);
   assert.deepEqual(await page.evaluate(()=>__fixture.planReads),['consultantNotes/SLEEP']);
   await page.evaluate(()=>{__batch4.asMother('SECOND');__batch4.home();});
   await page.locator('#myPlan').click();
   await paper.waitFor();
   assert.match(await paper.innerText(),/ستظهر خطتك هنا/);
   assert.doesNotMatch(await paper.innerText(),/سالم|نورة|تعديل خاص بالمستشارة/);
   assert.deepEqual(await page.evaluate(()=>__fixture.planReads),['consultantNotes/SLEEP','consultantNotes/SECOND']);
   console.log('PASS role visibility, plan, final result and PDF',width);
   console.log('PASS sleep comparison, Arabic clocks, follow-up isolation and weekly boundaries',width);
   await page.evaluate(()=>showScreen('landingScreen'));
   for(const id of ['privacyScreen','termsScreen','refundScreen']){await page.locator(`[onclick="openPolicy('${id}')"]`).click();await page.locator('#'+id+' button').click();}
   await page.locator('[onclick="goToStore()"]:visible').click();for(const product of ['weaning','sijil']){await page.locator(`[onclick="openProduct('${product}')"]:visible`).click();await page.locator('#productDetailScreen [onclick="showScreen(\'storeScreen\')"]').click();}
   const loaded=await page.evaluate(async()=>Promise.all([...new Set(Array.from(document.querySelectorAll('img[src]'),el=>el.src))].map(src=>new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(true);img.onerror=()=>resolve(false);img.src=src;}))));assert.equal(loaded.length,8);assert.ok(loaded.every(Boolean));
   assert.deepEqual(errors,[]);console.log(`PASS ${width}px: icons, optional answers, multiselect/other, legacy preservation, merge save/reload, consultant display, read/write failures, both onset forms, policy/store navigation`);
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

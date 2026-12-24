"""Offline UI smoke test. Firebase is stubbed, no credentials or remote data."""
import re
from pathlib import Path
from playwright.sync_api import sync_playwright
html = Path('index.html').read_text()
html = re.sub('^import .*$', '', html, flags=re.M)
html = html[:html.index('async function stagingConfig')] + """
const auth={},db={},authSecondary={},firebaseConfig={},browserLocalPersistence={};
const initializeApp=(_,name)=>name, getAuth=name=>({name,authStateReady:async()=>{}});
function onAuthStateChanged(a,cb){setTimeout(()=>cb(null),1)}
async function setPersistence(a,p){if(a.name!=='store'||p!==browserLocalPersistence)throw Error()}
async function signOut(a){if(a.name!=='store')throw Error()}
async function signInWithEmailAndPassword(a,email,p){
 if(a.name!=='store')throw Error();
 if(p==='incorrect')throw Object.assign(Error(),{code:'auth/invalid-credential'});
 return {user:{uid:email==='admin@example.org'?consultantUid:'demo',email}};
}
const createUserWithEmailAndPassword=signInWithEmailAndPassword;
async function updateProfile(u,data){Object.assign(u,data)}
async function sendPasswordResetEmail(a,email){window.resetTest=[a.name,email]}
""" + html[html.index('const codeToEmail'):]
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    errors=[]
    for width in (320,1280):
        p=browser.new_page(viewport={'width':width,'height':800})
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.route('**/*',lambda r:r.abort())
        p.set_default_timeout(2500)
        p.set_content(html)
        p.locator('.landing-card').nth(2).click()
        p.click('#openLibrary')
        p.fill('#shopEmail','test@example.org')
        p.click('#shopForgot')
        p.click('#shopSubmit')
        assert p.evaluate('window.resetTest')==['store','test@example.org']
        for email,password in [('admin@example.org','fake-password'),('test@example.org','incorrect')]:
            p.fill('#shopEmail',email)
            p.fill('#shopPass',password)
            p.click('#shopSubmit')
            assert p.is_visible('#shopForm') and not p.is_visible('#shopMember')
            expected='رحلة النوم' if email.startswith('admin') else 'auth/invalid-credential'
            assert expected in p.inner_text('#shopNotice')
        p.click('#leaveLibrary')
        p.locator('.store-card').first.click()
        p.click('#detailBuyBtn')
        p.fill('#orderName','سارة')
        p.fill('#checkout input[type=email]','test@example.org')
        p.check('#orderConsent')
        p.click('#orderPay')
        p.click('#previewAccount')
        assert p.input_value('#shopName')=='سارة'
        assert p.input_value('#shopEmail')=='test@example.org'
        p.fill('#shopPass','fake-password')
        p.click('#shopReveal')
        assert p.get_attribute('#shopPass','type')=='text'
        p.click('#shopSubmit')
        p.wait_for_selector('#shopMember')
        assert 'سارة' in p.inner_text('#shelfTitle')
        assert p.eval_on_selector('#libraryScreen','e=>e.scrollWidth<=e.clientWidth')
        assert not p.is_visible('#shelfItems')
        p.click('#shopExamples summary')
        p.wait_for_selector('#shelfItems article')
        p.click('#leaveLibrary')
        p.click('#openLibrary')
        p.click('#shopLogout')
        p.click('#leaveLibrary')
        p.locator('.store-card').last.click()
        p.click('#detailBuyBtn')
        p.check('[value=login]')
        p.click('#orderSignIn')
        p.fill('#shopEmail','test@example.org')
        p.fill('#shopPass','fake-password')
        p.click('#shopSubmit')
        p.check('#orderConsent')
        p.click('#orderPay')
        p.wait_for_selector('#receiptSuccess')
        assert not p.is_visible('#previewAccount')
        p.close()
        print(width,'passed')
    assert not errors,errors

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
""" + html[html.index('let claimingJourney'):]
html=html.replace('</script>', 'window.testMail=()=>simulatedMail([currentDemo]);</script>',1)
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    errors=[]
    for width in (320,1280):
        p=browser.new_page(viewport={'width':width,'height':800})
        p.on('pageerror',lambda e:errors.append(str(e)))
        def route(r):
            url=r.request.url
            if url=='https://demo.test/':return r.fulfill(content_type='text/html',body=html)
            if url.startswith('https://demo.test/assets/demo-'):return r.fulfill(path=url.split('demo.test/')[1],content_type='application/pdf')
            r.abort()
        p.route('**/*',route)
        p.set_default_timeout(2500)
        p.goto('https://demo.test/')
        p.locator('.landing-card').nth(2).click()
        p.click('#openLibrary')
        assert p.is_visible('#recoverEmail') and not p.is_visible('#shopPass')
        p.click('#loginChoice')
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
        p.check('#simulateFailure')
        p.click('#orderPay')
        assert not p.is_visible('#previewDownload')
        assert not p.evaluate('localStorage.getItem("dada.staging.delivery.v1")')
        p.click('#retryCheckout')
        p.uncheck('#simulateFailure')
        p.click('#orderPay')
        with p.expect_download() as dl:p.click('#previewDownload')
        assert dl.value.path().read_bytes().startswith(b'%PDF')
        assert p.locator('#mailPreview').count()==0
        p.evaluate('window.testMail()')
        p.evaluate("window.oldNow=Date.now;Date.now=()=>oldNow()+1000000")
        p.click('#mailLink')
        assert 'انتهت' in p.inner_text('#deliveryMail section')
        p.evaluate("Date.now=oldNow")
        p.click('#deliveryMail form button')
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
        assert p.is_visible('#shelfItems')
        p.wait_for_selector('#shelfItems article')
        p.click('#leaveLibrary')
        p.click('#openLibrary')
        with p.expect_download() as dl:p.click('#shelfItems button')
        p.click('#shopLogout')
        p.wait_for_selector('#shopForm')
        p.reload()
        p.locator('.landing-card').nth(2).click()
        p.click('#openLibrary')
        assert p.is_visible('#recoverEmail') and not p.is_visible('#shopPass')
        p.fill('#recoverEmail','other@example.org')
        p.click('#recoverDemo button')
        p.wait_for_selector('#recoverStatus:not(:empty)')
        assert not p.is_visible('#deliveryMail')
        p.fill('#recoverEmail','test@example.org')
        p.click('#recoverDemo button')
        p.click('#mailLink')
        with p.expect_download() as dl:p.click('#deliveryMail section button')
        p.click('#deliveryMail form button')
        p.click('#leaveLibrary')
        p.locator('.store-card').last.click()
        p.click('#detailBuyBtn')
        p.fill('#orderName','ريم')
        p.fill('#checkout input[type=email]','guest@example.org')
        p.check('#orderConsent')
        p.click('#orderPay')
        p.click('#receiptLibrary')
        assert not p.is_visible('#shopPass') and p.input_value('#recoverEmail')=='guest@example.org'
        p.click('#recoverDemo button')
        p.click('#mailLink')
        p.wait_for_selector('#deliveryMail section button')
        p.click('#deliveryMail form button')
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
        p.click('#receiptLibrary')
        assert p.locator('#shelfItems article').count()==2
        with p.expect_download() as dl:p.locator('#shelfItems button').first.click()
        assert dl.value.path().read_bytes()==Path('assets/demo-sijil.pdf').read_bytes()
        p.close()
        print(width,'passed')
    assert not errors,errors

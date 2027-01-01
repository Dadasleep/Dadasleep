const site = 'https://dada-sleep-staging.web.app';
const liveSite = 'https://dadasleep.github.io';
const host = 'https://dada-delivery-staging.dadasleep-support.workers.dev';
const encoder = new TextEncoder();
const bytes = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
const decode = s => JSON.parse(new TextDecoder().decode(bytes(s)));
const now = () => Math.floor(Date.now()/1000);
async function consultant(header,origin) {
  if(origin!==site && origin!==liveSite)return false;
  const project=origin===site?'dada-sleep-staging':'dada-sleep';
  const uid=origin===site?'U83GxhykLVgRpwcLoz9WkU8ovr43':'6YKV92lZuKWGAMZPMppMwPaupuS2';
  const match = /^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(header);
  if (!match || header.length > 8192) return false;
  const [,h,p,s] = match, token = decode(p), meta = decode(h);
  if (meta.alg !== 'RS256' || !meta.kid || token.aud !== project ||
      token.iss !== 'https://securetoken.google.com/'+project ||
      token.sub !== uid ||
      !Number.isInteger(token.exp) || token.exp <= now() ||
      !Number.isInteger(token.iat) || token.iat > now()+30) return false;
  const response = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  if (!response.ok) return false;
  const jwk = (await response.json()).keys.find(k => k.kid === meta.kid);
  if (!jwk) return false;
  const alg = {name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
  const key = await crypto.subtle.importKey('jwk',jwk,alg,false,['verify']);
  return crypto.subtle.verify(alg,key,bytes(s),encoder.encode(h+'.'+p));
}
export default {
 async fetch(req,env) {
  const url = new URL(req.url);
  const origin=req.headers.get('Origin');
  const headers = {'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
    'Access-Control-Allow-Origin':origin===liveSite?liveSite:site,'Vary':'Origin','Access-Control-Allow-Methods':'POST',
    'Access-Control-Allow-Headers':'Authorization','X-Content-Type-Options':'nosniff'};
  const fail = (status=403) => new Response(null,{status,headers});
  if(url.origin===host && ["/oauth/start","/oauth/callback","/oauth/test"].includes(url.pathname)){
    try{return await mail(req,env,url,headers)}catch{return fail(503)}
  }
  const route = /^\/(issue|download|receive)\/(weaning|sijil)$/.exec(url.pathname);
  if (!route || url.origin !== host) return fail(404);
  const [,action,product] = route;
  try {
    const raw = bytes(env.DOWNLOAD_SECRET.trim());
    if (raw.length !== 32) return fail(503);
    const key = await crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
    const message = exp => encoder.encode('staging:'+product+':'+exp);
    const download=async exp=>{
      const sig = await crypto.subtle.sign('HMAC',key,message(exp));
      const query = new URLSearchParams({exp,s:btoa(String.fromCharCode(...new Uint8Array(sig)))});
      return host+'/download/'+product+'?'+query;
    };
    if(action==='receive'){
      const order=url.searchParams.get('order'), until=Number(url.searchParams.get('until'));
      if(req.method!=='GET'||!/^TEST-[A-F0-9]{10}$/.test(order)||!Number.isInteger(until)||
         until<=now()||until>now()+week||
         !await crypto.subtle.verify('HMAC',key,bytes(url.searchParams.get('proof')||''),receiptData(product,order,until)))
        return new Response('رابط الاستلام غير صالح أو انتهت مدته. أرسلي تجربة جديدة من إدارة المتجر.',{status:403,headers});
      const link=await download(Math.min(now()+900,until));
      return new Response(`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>استلام كتابي | دادا</title>
<body style="background:#eaf2e8;color:#365440;text-align:center;font:16px/1.9 Tahoma,Arial,sans-serif;padding:5vh 10px">
<main style="margin:auto;max-width:420px;background:#fffefa;border-radius:24px;padding:28px 16px">
<img width="110" src="${art}logo.png" alt="دادا">
<h1 style="font-size:21px">كتابك جاهز 💛</h1>
<img width="175" style="border-radius:14px" src="${art}book${product==='sijil'?2:1}.jpg" alt="">
<h2 style="font-size:18px">${product==='sijil'?'سجل صغيري':'دليل الفطام المتكامل'}</h2>
<p>طلب تجريبي <bdi>${order}</bdi></p>
<a style="${buttonStyle}" href="${link.replaceAll('&','&amp;')}">تحميل النسخة التجريبية PDF</a>
<p style="font-size:14px">إذا انتهت مهلة التحميل، افتحي رابط الاستلام من الإيميل مرة ثانية خلال أسبوع من الإرسال.</p></main></body></html>`,
       {headers:{...headers,'Content-Type':'text/html; charset=utf-8','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src https://raw.githubusercontent.com; frame-ancestors 'none'; base-uri 'none'"}});
    }
    if (action === 'issue') {
      if (![site,liveSite].includes(origin)) return fail();
      if (req.method === 'OPTIONS') return fail(204);
      if (req.method !== 'POST' || !await consultant(req.headers.get('Authorization'),origin)) return fail();
      return Response.json({url:await download(now()+900)},{headers});
    }
    const exp = Number(url.searchParams.get('exp'));
    if (req.method !== 'GET' || !Number.isInteger(exp) || exp <= now() || exp > now()+900 ||
        !await crypto.subtle.verify('HMAC',key,bytes(url.searchParams.get('s')||''),message(exp))) return fail();
    const name = 'demo-'+product+'.pdf';
    const file = await env.BOOKS.get(name);
    if (!file?.size || file.httpMetadata?.contentType !== 'application/pdf') return fail(404);
    return new Response(file.body,{headers:{...headers,'Content-Type':'application/pdf',
      'Content-Disposition':'attachment; filename="'+name+'"'}});
  } catch { return fail(); }
 }
};

const mailbox='dadasleep.support@gmail.com';
const scope='https://www.googleapis.com/auth/gmail.send';
const callback=host+'/oauth/callback';
const vault='_private/gmail-v1';
const base64=data=>btoa(String.fromCharCode(...new Uint8Array(data)));
const compact=data=>base64(data).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
async function mail(req,env,url,headers) {
 const reply=(msg,status=400)=>new Response(msg,{status,headers:{...headers,'Content-Type':'text/plain; charset=utf-8'}});
 const id=env.GOOGLE_CLIENT_ID.trim(), secret=env.GOOGLE_CLIENT_SECRET.trim();
 const start=url.pathname==='/oauth/start', test=url.pathname==='/oauth/test';
 if(start||test){
   const origin=req.headers.get('Origin');
   if(origin!==site && !(test && origin===liveSite))return reply('Forbidden',403);
   if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
   if(req.method!=='POST')return reply('Forbidden',403);
   const auth=start?'Bearer '+(await req.formData()).get('token'):req.headers.get('Authorization');
   if(!await consultant(auth,origin))return reply('سجلي دخولك بحساب المستشارة',403);
 }
 const cookie=(value,age)=>'__Host-dada='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
 if(start){
   const random=()=>compact(crypto.getRandomValues(new Uint8Array(32)));
   const state=random(), verifier=random();
   const challenge=compact(await crypto.subtle.digest('SHA-256',encoder.encode(verifier)));
   const params=new URLSearchParams({client_id:id,redirect_uri:callback,response_type:'code',
    scope:'openid email '+scope,access_type:'offline',prompt:'consent',login_hint:mailbox,
    state,code_challenge:challenge,code_challenge_method:'S256'});
   return new Response(null,{status:303,headers:{...headers,'Set-Cookie':cookie(state+'.'+verifier,600),
    Location:'https://accounts.google.com/o/oauth2/v2/auth?'+params}});
 }
 const exchange=async fields=>{
   const res=await fetch('https://oauth2.googleapis.com/token',{method:'POST',redirect:'error',
     body:new URLSearchParams({client_id:id,client_secret:secret,...fields})});
   return res.ok?res.json():null;
 };
 const material=await crypto.subtle.importKey('raw',bytes(env.DOWNLOAD_SECRET.trim()),'HKDF',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:encoder.encode(id),info:encoder.encode(vault)},
   material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
 if(!test){
   const pair=/(?:^|; *)__Host-dada=([\w-]{43})\.([\w-]{43})(?:;|$)/.exec(req.headers.get('Cookie')||'');
   const code=url.searchParams.get('code');
   if(req.method!=='GET'||!pair||!code||pair[1]!==url.searchParams.get('state'))return reply('تعذر التفويض. ابدئي من حساب المستشارة مجددًا.');
   headers['Set-Cookie']=cookie('',0);
   const data=await exchange({code,code_verifier:pair[2],grant_type:'authorization_code',redirect_uri:callback});
   if(!data?.refresh_token||!data.scope?.split(' ').includes(scope))return reply('تعذر الربط. تأكدي من صلاحية الإرسال.');
   // Identity comes directly from Google's TLS token endpoint after PKCE exchange.
   const claims=decode(data.id_token.split('.')[1]);
   if(claims.aud!==id||!['https://accounts.google.com','accounts.google.com'].includes(claims.iss)||
      !(claims.exp>now())||claims.email_verified!==true||claims.email!==mailbox)return reply('اختاري بريد دادا فقط.');
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoder.encode(data.refresh_token));
   await env.BOOKS.put(vault,JSON.stringify([base64(iv),base64(cipher)]));
   return reply('تم ربط بريد دادا 💛 أغلقي هذه الصفحة وارجعي للكواليس لتجربة الإرسال.',200);
 }
 const stored=await env.BOOKS.get(vault);
 if(!stored)return reply('Reconnect',409);
 const [iv,cipher]=await stored.json();
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv)},key,bytes(cipher));
 const data=await exchange({grant_type:'refresh_token',refresh_token:new TextDecoder().decode(plain)});
 if(!data?.access_token)return reply('Reconnect',409);
 const subject=base64(encoder.encode('رسالة تجريبية من دادا 💛'));
 const product=url.searchParams.get('product')||'weaning';
 if(!['weaning','sijil'].includes(product))return reply('Invalid product');
 const order='TEST-'+crypto.randomUUID().replaceAll('-','').slice(0,10).toUpperCase();
 const until=now()+week;
 const signing=await crypto.subtle.importKey('raw',bytes(env.DOWNLOAD_SECRET.trim()),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const proof=compact(await crypto.subtle.sign('HMAC',signing,receiptData(product,order,until)));
 const link=host+'/receive/'+product+'?'+new URLSearchParams({order,until,proof});
 const html=receiptEmail(product,order,link);
 const raw=compact(encoder.encode(['To: '+mailbox,'Subject: =?UTF-8?B?'+subject+'?=','MIME-Version: 1.0',
   'Content-Type: text/html; charset=UTF-8','Content-Transfer-Encoding: base64','',base64(encoder.encode(html)).match(/.{1,76}/g).join('\r\n')].join('\r\n')));
 const sent=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{method:'POST',
   redirect:'error',headers:{Authorization:'Bearer '+data.access_token,'Content-Type':'application/json'},body:JSON.stringify({raw})});
 return reply(sent.ok?'OK':'Failed',sent.ok?200:502);
}

const week=7*86400;
const receiptData=(product,order,until)=>encoder.encode(['demo-receipt-v1',product,order,until].join(':'));
const buttonStyle='display:inline-block;background:#486c50;color:white;text-decoration:none;border-radius:14px;padding:13px 30px;font-weight:bold';
const art='https://raw.githubusercontent.com/Dadasleep/Dadasleep/edfd9f42c4078ec3694f83a184cbdcfd80bffa47/delivery/mail/';
function receiptEmail(product,order,link){
 const assets=art;
 const book=product==='sijil'?2:1;
 const title=book===1?'دليل الفطام المتكامل':'سجل صغيري';
 const icon=(name,label,link)=>`<a href="${link}" style="display:inline-block;margin:18px 6px 0;color:#365440;text-decoration:none"><img width="44" height="44" alt="${label}" style="border:0;border-radius:50%;vertical-align:middle" src="${assets}${name}.png"></a>`;
 return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#eaf2e8">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#eaf2e8" dir="rtl"><tr><td align="center" style="padding:25px 14px;font-family:Tajawal,'Geeza Pro','Segoe UI',Tahoma,'Noto Sans Arabic',Arial,sans-serif;color:#365440;text-align:center">
<img src="${assets}logo.png" width="112" alt="دادا" style="display:block;margin:0 auto 20px">
<table role="presentation" cellspacing="0" cellpadding="0" width="100%" bgcolor="#fffefa" style="max-width:490px;border-radius:26px;margin:auto"><tr><td align="center" style="padding:26px 18px 22px;color:#365440;text-align:center">
<h1 style="font-size:20px;line-height:1.6;margin:0 0 9px">شكرًا لثقتك بدادا 💛</h1>
<p style="font-size:15px;line-height:1.85;color:#645d52;margin:0 0 19px">يارب يكون ${book===1?'الدليل':'السجل'} رفيق وعون لك<br>في رحلتك مع صغيرك</p>
<img src="${assets}book${book}.jpg" width="226" alt="${title}" style="display:block;width:100%;max-width:226px;border-radius:16px;margin:auto">
<h2 style="font-size:16px;margin:16px 0 6px;line-height:1.6">${title}</h2>
<p style="font-size:14px">رقم الطلب التجريبي <bdi>${order}</bdi></p>
<a href="${link.replaceAll('&','&amp;')}" style="${buttonStyle}">استلام كتابي</a>
<p style="font-size:13px">رابطك خاص فيك وصالح لمدة ٧ أيام. لا تشاركينه مع أحد.</p>
<div style="color:#726b5e;font-size:12px;line-height:1.8">رسالة تجريبية فقط، ما تم إنشاء طلب أو خصم أي مبلغ.</div>
</td></tr></table>
${icon('whatsapp','واتساب','https://wa.me/966559159424')}${icon('tiktok','تيك توك','https://www.tiktok.com/@dada.sleep')}
</td></tr></table></body></html>`;
}

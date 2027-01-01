const site = 'https://dada-sleep-staging.web.app';
const project = 'dada-sleep-staging';
const host = 'https://dada-delivery-staging.dadasleep-support.workers.dev';
const encoder = new TextEncoder();
const bytes = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
const decode = s => JSON.parse(new TextDecoder().decode(bytes(s)));
const now = () => Math.floor(Date.now()/1000);
async function consultant(header) {
  const match = /^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(header);
  if (!match || header.length > 8192) return false;
  const [,h,p,s] = match, token = decode(p), meta = decode(h);
  if (meta.alg !== 'RS256' || !meta.kid || token.aud !== project ||
      token.iss !== 'https://securetoken.google.com/'+project ||
      token.sub !== 'U83GxhykLVgRpwcLoz9WkU8ovr43' ||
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
  const headers = {'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
    'Access-Control-Allow-Origin':site,'Access-Control-Allow-Methods':'POST',
    'Access-Control-Allow-Headers':'Authorization','X-Content-Type-Options':'nosniff'};
  const fail = (status=403) => new Response(null,{status,headers});
  const route = /^\/(issue|download)\/(weaning|sijil)$/.exec(url.pathname);
  if (!route || url.origin !== host) return fail(404);
  const [,action,product] = route;
  try {
    const raw = bytes(env.DOWNLOAD_SECRET.trim());
    if (raw.length !== 32) return fail(503);
    const key = await crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
    const message = exp => encoder.encode('staging:'+product+':'+exp);
    if (action === 'issue') {
      if (req.headers.get('Origin') !== site) return fail();
      if (req.method === 'OPTIONS') return fail(204);
      if (req.method !== 'POST' || !await consultant(req.headers.get('Authorization'))) return fail();
      const exp = now()+900;
      const sig = await crypto.subtle.sign('HMAC',key,message(exp));
      const query = new URLSearchParams({exp,s:btoa(String.fromCharCode(...new Uint8Array(sig)))});
      return Response.json({url:host+'/download/'+product+'?'+query},{headers});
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

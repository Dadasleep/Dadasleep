// Local integration harness only. No public route can grant payment or choose a file.
const {createServer}=require('node:http');
const {randomBytes,createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const digest=value=>createHash('sha256').update(value).digest('hex');
const token=()=>randomBytes(32).toString('base64url');
const normalize=value=>String(value).trim().toLowerCase();
const ttl=15*60*1000;
const catalog=new Map([['weaning',17900],['sijil',3600]]);

function createDelivery({directory,now=Date.now}){
  const orders=new Map(), payments=new Set(), links=new Map();
  function newOrder(product,email){
    const buyer=normalize(email);
    if(!catalog.has(product)||!/^\S+@example\.org$/.test(buyer))throw Error('Test orders only');
    const id=token();
    orders.set(id,{buyer,product,amount:catalog.get(product),state:'pending'});
    return id;
  }
  // Invoke only with a trusted server-side payment lookup, never a browser/webhook payload.
  function confirm(id,receipt){
    const order=orders.get(id);
    if(!order||order.state!=='pending'||!receipt?.id||payments.has(receipt.id)||
       receipt.order!==id||receipt.status!=='paid'||receipt.amount!==order.amount||
       receipt.currency!=='SAR'||receipt.product!==order.product)return false;
    payments.add(receipt.id);
    order.state='paid';
    return true;
  }
  function revoke(id){
    const order=orders.get(id);
    if(order){order.state='revoked';links.delete(id)}
  }
  function issue(id){
    const order=orders.get(id);
    if(order?.state!=='paid')return null;
    const secret=token();
    links.set(id,{hash:digest(secret),expires:now()+ttl});
    return '/download/'+id+'/'+secret;
  }
  // Test outbox is injected by the caller and never served over HTTP.
  function recover(email,outbox){
    const buyer=normalize(email);
    for(const [id,o] of orders){
      if(o.buyer===buyer&&o.state==='paid')outbox({to:o.buyer,product:o.product,path:issue(id)});
    }
  }
  function library(id,identity){
    const o=orders.get(id);
    if(!o||identity?.email_verified!==true||o.buyer!==normalize(identity.email))return null;
    return issue(id);
  }
  const server=createServer((req,res)=>{
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    const deny=()=>{res.writeHead(404);res.end()};
    const match=/^\/download\/([\w-]{43})\/([\w-]{43})$/.exec(req.url);
    if(req.method!=='GET'||!match)return deny();
    const [,id,secret]=match;
    const order=orders.get(id),link=links.get(id);
    if(order?.state!=='paid'||!link||now()>=link.expires||digest(secret)!==link.hash)return deny();
    let file;
    try{file=readFileSync(join(directory,order.product+'.pdf'))}catch{return deny()}
    if(file.subarray(0,5).toString()!=='%PDF-')return deny();
    links.delete(id);
    res.writeHead(200,{'Content-Type':'application/pdf',
      'Content-Disposition':'attachment; filename="Dada-'+order.product+'.pdf"'});
    res.end(file);
  });
  return {server,newOrder,confirm,revoke,recover,library};
}
module.exports={createDelivery};

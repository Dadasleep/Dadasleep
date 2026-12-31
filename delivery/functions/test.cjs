const test=require('node:test'),assert=require('node:assert/strict');
const {S3Client,HeadObjectCommand}=require('@aws-sdk/client-s3');
const {previewDelivery}=require('./index');
const call=(product,uid='U83GxhykLVgRpwcLoz9WkU8ovr43')=>previewDelivery.run({auth:{uid},data:{product}});
test('isolated consultant preview, known files only, real SDK signing with dummy credentials',async t=>{
 process.env.DADA_R2_PREVIEW=JSON.stringify({account:'a'.repeat(32),accessKeyId:'dummy',secretAccessKey:'dummy'});
 const head=t.mock.method(S3Client.prototype,'send',async cmd=>{
  assert(cmd instanceof HeadObjectCommand);
  return {ContentLength:100,ContentType:'application/pdf'};
 });
 process.env.GCLOUD_PROJECT='other';
 await assert.rejects(call('sijil'),{code:'permission-denied'});
 process.env.GCLOUD_PROJECT='dada-sleep-staging';
 await assert.rejects(call('sijil','mother'),{code:'permission-denied'});
 await assert.rejects(call('other'),{code:'invalid-argument'});
 assert.equal(head.mock.callCount(),0);
 for(const id of ['sijil','weaning']){
  const url=new URL((await call(id)).url);
  assert.equal(url.pathname,'/dada-delivery-staging/demo-'+id+'.pdf');
  assert.equal(url.searchParams.get('X-Amz-Expires'),'900');
  assert(url.searchParams.has('X-Amz-Signature'));
 }
 head.mock.mockImplementation(async()=>{throw Error('private')});
 await assert.rejects(call('sijil'),{code:'unavailable',message:'Sample unavailable'});
});

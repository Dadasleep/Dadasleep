const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {defineSecret}=require('firebase-functions/params');
const {S3Client,HeadObjectCommand,GetObjectCommand}=require('@aws-sdk/client-s3');
const {getSignedUrl}=require('@aws-sdk/s3-request-presigner');

const credentials=defineSecret('DADA_R2_PREVIEW');
const project='dada-sleep-staging';
const consultant='U83GxhykLVgRpwcLoz9WkU8ovr43';
const bucket='dada-delivery-staging';
const keys=new Map([['weaning','demo-weaning.pdf'],['sijil','demo-sijil.pdf']]);

exports.previewDelivery=onCall({
  region:'us-central1',maxInstances:1,timeoutSeconds:20,secrets:[credentials],
  cors:['https://dada-sleep-staging.web.app','https://dada-sleep-staging.firebaseapp.com']
},async request=>{
  if(process.env.GCLOUD_PROJECT!==project||request.auth?.uid!==consultant)
    throw new HttpsError('permission-denied','Consultant only');
  const Key=keys.get(request.data?.product);
  if(!Key)throw new HttpsError('invalid-argument','Unknown sample');
  try{
    const {account,accessKeyId,secretAccessKey}=JSON.parse(credentials.value());
    if(!/^[a-f0-9]{32}$/.test(account)||!accessKeyId||!secretAccessKey)throw Error();
    const client=new S3Client({region:'auto',endpoint:'https://'+account+'.r2.cloudflarestorage.com',
      forcePathStyle:true,credentials:{accessKeyId,secretAccessKey}});
    const object={Bucket:bucket,Key};
    const info=await client.send(new HeadObjectCommand(object));
    if(!info.ContentLength||info.ContentType!=='application/pdf')throw Error();
    const url=await getSignedUrl(client,new GetObjectCommand({...object,
      ResponseContentDisposition:'attachment; filename="'+Key+'"'}),{expiresIn:900});
    return {url};
  }catch{
    throw new HttpsError('unavailable','Sample unavailable');
  }
});

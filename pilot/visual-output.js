/* FLUX output validation for a future bounded, independently verified delivery transport.
 * No URL fetch, public link, billing transition or file write.
 * JPEG marker validation is structural, not a decoder or malware scan.
 */
(function(root){'use strict';
const F=typeof module==='object'&&module.exports?require('./flux-response'):root.GBFluxResponse;
const need=(v,c='OUTPUT_INVALID')=>{if(!v)throw Error(c)},MAX=8*1024*1024,dimensions=Object.freeze({'1:1':[1024,1024],'4:5':[1024,1280],'16:9':[1536,864],'9:16':[864,1536]});
function jpeg(bytes){
 need(Array.isArray(bytes)&&bytes.length>=32&&bytes.length<=MAX&&bytes.every(b=>Number.isInteger(b)&&b>=-128&&b<=255));
 const n=bytes.length,u=i=>bytes[i]&255,u16=i=>u(i)*256+u(i+1);need(u(0)===255&&u(1)===216&&u(n-2)===255&&u(n-1)===217);
 let i=2,shape=null,scan=false,segments=0;
 while(i<n){
  need(++segments<=4096&&u(i++)===255);while(i<n&&u(i)===255)i++;need(i<n);const marker=u(i++);
  if(marker===217){need(scan&&shape&&i===n);return shape}
  need(marker!==216&&marker!==0&&marker!==1&&!(marker>=208&&marker<=215)&&i+2<=n);
  const len=u16(i),end=i+len;need(len>=2&&end<=n);
  if(marker===192||marker===194){need(!shape&&!scan&&len>=11&&u(i+2)===8);const h=u16(i+3),w=u16(i+5),components=u(i+7);need([1,3].includes(components)&&len===8+3*components&&w>=64&&h>=64&&w*h<=3000000);shape={width:w,height:h}}
  else if(marker>=192&&marker<=207&&![196,200,204].includes(marker))throw Error('OUTPUT_INVALID');
  if(marker===218){need(shape&&len>=6&&u(i+2)>=1&&u(i+2)<=3&&len===6+2*u(i+2));scan=true;i=end;let count=0;while(i<n){if(u(i)!==255){i++;count++;continue}let j=i+1;while(j<n&&u(j)===255)j++;need(j<n);const b=u(j);if(b===0||b>=208&&b<=215){i=j+1;count++;continue}break}need(count>0);continue}
  i=end
 }
 throw Error('OUTPUT_INVALID')
}
function verify(job,receipt,response,delivery,ctx){
 need(job?.connector==='FLUX_IMAGE'&&job.model==='flux-2-pro'&&job.capability==='IMAGE'&&job.status==='ACCEPTED'&&job.providerJobId===receipt?.providerJobId&&Object.hasOwn(dimensions,job.aspect),'OUTPUT_INVALID');
 need(response&&F.result(receipt,response.status,response.body).status==='OUTPUT_AVAILABLE','OUTPUT_INVALID');
 // Delivery must be bound by a trusted future transport to the exact response, not a client assertion.
 need(delivery?.trusted===true&&delivery.providerJobId===job.providerJobId&&delivery.responseDigest===ctx.digest(response.body)&&delivery.status===200&&delivery.mime==='image/jpeg','OUTPUT_UNVERIFIED');
 const shape=jpeg(delivery.bytes),[w,h]=dimensions[job.aspect];need(shape.width===w&&shape.height===h,'OUTPUT_DIMENSIONS');
 const digest=ctx.sha256Bytes(delivery.bytes);need(typeof digest==='string'&&/^[a-f0-9]{64}$/.test(digest),'OUTPUT_INVALID');
 return {jobId:job.id,clubId:job.clubId,account:job.account,providerJobId:job.providerJobId,mime:'image/jpeg',bytes:delivery.bytes.length,digest,width:w,height:h,responseDigest:delivery.responseDigest,reviewRequired:true,executionEnabled:false}
}
const api=Object.freeze({jpeg,verify});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBVisualOutput=api;
})(globalThis);

/* FLUX.2 Pro response contract, server-only, no network call.
 * Deliberately supports the documented global polling endpoint only.
 * Download delivery hosts are not verified: no download descriptor is produced.
 */
(function(root){'use strict';
const need=(v,c='PROVIDER_INCOMPLETE')=>{if(!v)throw Error(c)},id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,160}$/.test(x),obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
function json(status,body){need(Number.isInteger(status)&&status>=200&&status<300&&typeof body==='string'&&body.length<=65536);let v;try{v=JSON.parse(body)}catch{throw Error('PROVIDER_INCOMPLETE')}need(obj(v));return v}
function pollUrl(url,jobId){need(id(jobId)&&typeof url==='string'&&url==='https://api.bfl.ai/v1/get_result?id='+jobId,'PROVIDER_ENDPOINT_DENIED');return url}
function accepted(status,body){const v=json(status,body);need(id(v.id));return {providerJobId:v.id,pollingUrl:pollUrl(v.polling_url,v.id),status:'ACCEPTED',actualBillingVerified:false}}
function pollRequest(receipt,key){need(receipt?.status==='ACCEPTED'&&typeof key==='string'&&key.trim().length>0&&key.length<=512,'CONNECTOR_NOT_READY');return {url:pollUrl(receipt.pollingUrl,receipt.providerJobId),options:{method:'get',headers:{accept:'application/json','x-key':key},muteHttpExceptions:true,followRedirects:false,validateHttpsCertificates:true}}}
function result(receipt,status,body){need(receipt?.status==='ACCEPTED'&&id(receipt.providerJobId));pollUrl(receipt.pollingUrl,receipt.providerJobId);const v=json(status,body);
 if(v.id!==undefined)need(v.id===receipt.providerJobId,'PROVIDER_RESPONSE_MISMATCH');
 if(['Pending','Reasoning','Generating'].includes(v.status))return {status:'PENDING',actualBillingVerified:false};
 if(['Error','Failed','Request Moderated','Content Moderated'].includes(v.status))return {status:'PROVIDER_FAILED',reconciliationRequired:true,actualBillingVerified:false};
 if(v.status==='Ready'){
  need(obj(v.result)&&typeof v.result.sample==='string'&&v.result.sample.length>8&&v.result.sample.length<=4096&&/^https:\/\/[A-Za-z0-9.-]+\/[^\s\\]+$/.test(v.result.sample));
  // Never expose or persist signed result URLs, and never follow them here.
  // A future verified delivery adapter must consume the original response in server memory.
  return {status:'OUTPUT_AVAILABLE',downloadEnabled:false,reviewRequired:true,actualBillingVerified:false};
 }
 throw Error('PROVIDER_INCOMPLETE')
}
const api=Object.freeze({accepted,pollRequest,result});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBFluxResponse=api;
})(globalThis);

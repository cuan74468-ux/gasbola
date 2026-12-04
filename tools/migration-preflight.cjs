'use strict';
// Offline only. Never upload snapshots or reports containing private identifiers to Git.
// Core integrity is checked with the existing domain validator; extension and account/media
// reconciliation remain explicit migration gates. This is not an importer or authorization layer.
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const {inspect}=require('../pilot/integrity.js');
const CORE=['profiles','clubs','members','requests','seasons','days','attendance','comps','cycles','dues','cash','audit','receipts','sparring','guests'];
const EXT=['content','businessRecords','documentRecords','aiQuoteReceipts','aiCreditAccounts','aiJobOutputs','aiDispatchAdmissions','privateImages','privateImageLifecycle','privateMediaIntents','referenceRights','visualJobs'];
function hash(s){return createHash('sha256').update(s,'utf8').digest('hex')}
function preflight(raw){
  let state;
  try{state=JSON.parse(raw)}catch{return {ok:false,reason:'INVALID_JSON'}}
  if(!state||typeof state!=='object'||Array.isArray(state)||!Number.isSafeInteger(state.rev)||state.rev<0)return {ok:false,reason:'INVALID_STATE'};
  const unknown=Object.keys(state).filter(k=>k!=='rev'&&!CORE.includes(k)&&!EXT.includes(k));
  if(unknown.length)return {ok:false,reason:'UNMAPPED_TOP_LEVEL_FIELDS',unknownFieldCount:unknown.length};
  let result;
  try{result=inspect(state)}catch{return {ok:false,reason:'CORE_VALIDATOR_ERROR'}}
  if(!result.ok)return {ok:false,reason:'CORE_INTEGRITY_FAILED',issueCount:result.issues.length};
  const collections={};
  for(const k of [...CORE,...EXT])if(Object.hasOwn(state,k)){
    const v=state[k]; const encoded=JSON.stringify(v);
    collections[k]={type:Array.isArray(v)?'array':v===null?'null':typeof v,count:Array.isArray(v)?v.length:null,utf8Bytes:Buffer.byteLength(encoded)};
  }
  return {ok:true,scope:'CORE_INTEGRITY_AND_INVENTORY_ONLY',revision:state.rev,utf16Characters:raw.length,utf8Bytes:Buffer.byteLength(raw),sourceSha256:hash(raw),collections,importReady:false,remainingGates:['extension integrity','account and identity mapping','media and CMS assets','legacy ID reconciliation','tenant isolation','backup and restore','transaction and cutover verification']};
}
module.exports={preflight};
if(require.main===module){
  try{
    if(process.argv.length!==3)throw new Error('INPUT_REQUIRED');
    const report=preflight(fs.readFileSync(process.argv[2],'utf8'));
    process.stdout.write(JSON.stringify(report,null,2)+'\n');
    if(!report.ok)process.exitCode=1;
  }catch{process.stderr.write('Migration preflight failed: provide a readable private JSON snapshot file.\n');process.exitCode=1}
}

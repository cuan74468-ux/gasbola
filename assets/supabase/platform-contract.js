/* Canonical platform domain: transport-independent request and response contract.
 * The database remains the authorization boundary. No network, DOM, storage or secrets here. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GBPlatformContract=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const sections=Object.freeze(['overview','clubs','accounts','audit','content']);
const kinds=Object.freeze({HERO:'Hero',ANNOUNCEMENT:'Pengumuman',FAQ:'FAQ',CLOSING:'Penutup',OTHER:'Lainnya'});
const actions=Object.freeze(['SAVE','ARCHIVE','RESTORE','PUBLISH','UNPUBLISH']);
const pageSize=20;
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
function request(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('INVALID_INPUT');
 if(input.op==='read'){
  if(!sections.includes(input.section)||!Number.isInteger(input.offset)||input.offset<0||input.offset>1000000)throw Error('INVALID_INPUT');
  return {name:'get_platform_control',args:{p_section:input.section,p_offset:input.offset,p_limit:pageSize}};
 }
 if(input.op==='write'){
  if(!actions.includes(input.action)||!uuid(input.id)||!uuid(input.request)||!Number.isSafeInteger(input.revision)||input.revision< -1||typeof input.title!=='string'||input.title.length>120||typeof input.body!=='string'||input.body.length>1200||!Object.hasOwn(kinds,input.kind))throw Error('INVALID_INPUT');
  return {name:'save_platform_content',args:{p_action:input.action,p_id:input.id,p_request:input.request,p_revision:input.revision,p_kind:input.kind,p_title:input.title,p_body:input.body}};
 }
 throw Error('INVALID_INPUT');
}
function response(input,result,userId){
 if(!result||result.userId!==userId)throw Error('INVALID_RESPONSE');
 if(input.op==='read'){
  if(result.contract!=='GASBOLA_PLATFORM_CONTROL_V1'||result.section!==input.section||result.offset!==input.offset||!Number.isSafeInteger(result.total)||result.total<0||!Array.isArray(result.rows)||result.rows.length>pageSize||!result.counts||typeof result.counts!=='object'||Array.isArray(result.counts))throw Error('INVALID_RESPONSE');
  if(input.section==='accounts'&&result.rows.some(row=>Object.hasOwn(row,'service_record')&&(!['NONE','ACTIVE','EXPIRED','REVOKED'].includes(row.service_record)||(row.service_valid_until!==null&&(typeof row.service_valid_until!=='string'||!Number.isFinite(Date.parse(row.service_valid_until))))||(['ACTIVE','EXPIRED'].includes(row.service_record)!==(row.service_valid_until!==null)))))throw Error('INVALID_RESPONSE');
 }else if(input.op==='write'){
  if(result.contract!=='GASBOLA_PLATFORM_CONTENT_V1'||result.id!==input.id||result.revision!==input.revision+1||result.status!==(input.action==='ARCHIVE'?'ARCHIVED':'DRAFT'))throw Error('INVALID_RESPONSE');
 }else throw Error('INVALID_INPUT');
 return result;
}
function contentState(item){return item.status==='ARCHIVED'?'ARCHIVED':item.published_revision==null?'UNPUBLISHED':item.published_revision===item.revision?'PUBLISHED':'CHANGED'}
function status(section,item){return section==='content'?contentState(item):section==='accounts'?(item.platform_admin?'ADMIN':'REGULAR'):item.status}
return Object.freeze({sections,kinds,actions,pageSize,request,response,contentState,status});
});

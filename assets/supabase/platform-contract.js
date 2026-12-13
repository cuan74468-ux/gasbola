/* Canonical platform domain: transport-independent request and response contract.
 * The database remains the authorization boundary. No network, DOM, storage or secrets here. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.GBPlatformContract=api;})(typeof globalThis==='object'?globalThis:this,function(){
'use strict';
const sections=Object.freeze(['overview','clubs','accounts','audit','content']);
const kinds=Object.freeze({HERO:'Hero',ANNOUNCEMENT:'Pengumuman',FAQ:'FAQ',CLOSING:'Penutup',OTHER:'Lainnya'});
const actions=Object.freeze(['SAVE','ARCHIVE','RESTORE','PUBLISH','UNPUBLISH']);
const pageSize=20;
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const clubText=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max;
function clubEditAvailable(row){return !!row&&uuid(row.id)&&['PENDING','APPROVED'].includes(row.status)&&Number.isSafeInteger(row.revision)&&row.revision>=0&&typeof row.name==='string'&&typeof row.city==='string'&&typeof row.venue==='string'}
function clubEditIntent(input,previous,newRequest){const key=JSON.stringify([input.clubId,input.revision,input.name.trim(),input.city.trim(),input.venue.trim(),input.reason.trim()]);if(previous?.key===key)return previous;return {key,request:newRequest()}}
const obligationKeys=Object.freeze(["approvedOwners","pendingMemberships","pendingRoleRequests","unfinishedFixtures","openAgendas","openRegistrations","activeGuests","pendingRecovery","pendingUnscopedClubRecovery","openPaidOffers","ordersToReview","activeProofIntents","unpaidDues","unresolvedAiText","unresolvedAiMedia"]);
const commerceObligationKeys=Object.freeze(['commercePendingRequests','commerceOpenOrders','commerceUnlinkedReceipts']);
function clubLifecycleAvailable(row){return !!row&&uuid(row.id)&&['APPROVED','SUSPENDED'].includes(row.status)&&Number.isSafeInteger(row.revision)&&row.revision>=0}
function clubLifecycleIntent(input,previous,newRequest){const key=JSON.stringify([input.clubId,input.revision,input.action,input.reason.trim()]);if(previous?.key===key)return previous;return {key,request:newRequest()}}
function request(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('INVALID_INPUT');
 if(input.op==='read'){
  if(!sections.includes(input.section)||!Number.isInteger(input.offset)||input.offset<0||input.offset>1000000)throw Error('INVALID_INPUT');
  return {name:'get_platform_control',args:{p_section:input.section,p_offset:input.offset,p_limit:pageSize}};
 }
 if(input.op==='commerceCleanup'){
  if(!uuid(input.clubId)||!clubText(input.reason,3,180))throw Error('INVALID_INPUT');
  return {name:'abandon_ineligible_club_commerce',args:{p_club:input.clubId,p_reason:input.reason.trim()}};
 }
 if(input.op==='clubPreflight'){
  if(!uuid(input.clubId))throw Error('INVALID_INPUT');
  return {name:'get_platform_club_suspension_preflight',args:{p_club:input.clubId}};
 }
 if(input.op==='transitionClub'){
  if(!uuid(input.clubId)||!uuid(input.request)||!Number.isSafeInteger(input.revision)||input.revision<0||!['SUSPEND','REACTIVATE'].includes(input.action)||!clubText(input.reason,3,180))throw Error('INVALID_INPUT');
  return {name:'transition_platform_club',args:{p_club:input.clubId,p_request:input.request,p_revision:input.revision,p_action:input.action,p_reason:input.reason.trim()}};
 }
 if(input.op==='editClub'){
  if(!uuid(input.clubId)||!uuid(input.request)||!Number.isSafeInteger(input.revision)||input.revision<0||!clubText(input.name,2,80)||!clubText(input.city,2,80)||!clubText(input.venue,2,80)||!clubText(input.reason,3,180))throw Error('INVALID_INPUT');
  return {name:'edit_platform_club_identity',args:{p_club:input.clubId,p_request:input.request,p_revision:input.revision,p_name:input.name.trim(),p_city:input.city.trim(),p_venue:input.venue.trim(),p_reason:input.reason.trim()}};
 }
 if(input.op==='write'){
  if(!actions.includes(input.action)||!uuid(input.id)||!uuid(input.request)||!Number.isSafeInteger(input.revision)||input.revision< -1||(input.action!=='SAVE'&&input.revision<0)||typeof input.title!=='string'||input.title.trim().length<2||input.title.trim().length>120||typeof input.body!=='string'||input.body.length>1200||!Object.hasOwn(kinds,input.kind))throw Error('INVALID_INPUT');
  return {name:'save_platform_content',args:{p_action:input.action,p_id:input.id,p_request:input.request,p_revision:input.revision,p_kind:input.kind,p_title:input.title.trim(),p_body:input.body}};
 }
 throw Error('INVALID_INPUT');
}
function validContentRow(row){return !!row&&uuid(row.id)&&Object.hasOwn(kinds,row.kind)&&typeof row.title==='string'&&row.title.trim().length>=2&&row.title.length<=120&&typeof row.body==='string'&&row.body.length<=1200&&['DRAFT','ARCHIVED'].includes(row.status)&&Number.isSafeInteger(row.revision)&&row.revision>=0&&(row.published_revision===null||row.status==='DRAFT'&&Number.isSafeInteger(row.published_revision)&&row.published_revision>=0&&row.published_revision<=row.revision)}
function contentIntent(input,previous,newRequest){const key=JSON.stringify([input.action,input.id,input.revision,input.kind,input.title,input.body]);if(previous?.key===key)return previous;return {key,request:newRequest()}}
function response(input,result,userId){
 if(!result||result.userId!==userId)throw Error('INVALID_RESPONSE');
 if(input.op==='read'){
  if(result.contract!=='GASBOLA_PLATFORM_CONTROL_V1'||result.section!==input.section||result.offset!==input.offset||!Number.isSafeInteger(result.total)||result.total<0||!Array.isArray(result.rows)||result.rows.length>pageSize||!result.counts||typeof result.counts!=='object'||Array.isArray(result.counts))throw Error('INVALID_RESPONSE');
  if(input.section==='content'&&(result.rows.some(row=>!validContentRow(row))||new Set(result.rows.map(row=>row.id)).size!==result.rows.length))throw Error('INVALID_RESPONSE');
  if(input.section==='accounts'&&result.rows.some(row=>Object.hasOwn(row,'service_record')&&(!['NONE','ACTIVE','EXPIRED','REVOKED'].includes(row.service_record)||(row.service_valid_until!==null&&(typeof row.service_valid_until!=='string'||!Number.isFinite(Date.parse(row.service_valid_until))))||(['ACTIVE','EXPIRED'].includes(row.service_record)!==(row.service_valid_until!==null)))))throw Error('INVALID_RESPONSE');
 }else if(input.op==='commerceCleanup'){
  if(result.contract!=='GASBOLA_COMMERCE_ADMIN_RECOVERY_V1'||result.clubId!==input.clubId||result.paymentEnabled!==false||!Number.isSafeInteger(result.cleared)||result.cleared<0)throw Error('INVALID_RESPONSE');
 }else if(input.op==='clubPreflight'){
  const o=result.obligations;
  const keys=o&&commerceObligationKeys.some(k=>Object.hasOwn(o,k))?[...obligationKeys,...commerceObligationKeys]:obligationKeys;
  if(result.contract!=='GASBOLA_PLATFORM_SUSPENSION_PREFLIGHT_V1'||result.clubId!==input.clubId||!['APPROVED','SUSPENDED'].includes(result.status)||!Number.isSafeInteger(result.revision)||result.revision<0||!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)||!Number.isSafeInteger(o[k])||o[k]<0)||typeof result.hasDetectedObligations!=='boolean'||result.hasDetectedObligations!==(o.approvedOwners!==1||keys.some(k=>k!=='approvedOwners'&&o[k]>0))||typeof result.publicShowcase!=='boolean'||typeof result.inviteExists!=='boolean'||!['OPEN','INVITE','CLOSED'].includes(result.admissionMode)||typeof result.transitionEnabled!=='boolean')throw Error('INVALID_RESPONSE');
 }else if(input.op==='transitionClub'){
  const prior=input.action==='SUSPEND'?'APPROVED':'SUSPENDED',next=input.action==='SUSPEND'?'SUSPENDED':'APPROVED';
  if(result.contract!=='GASBOLA_PLATFORM_CLUB_LIFECYCLE_V1'||result.clubId!==input.clubId||result.requestId!==input.request||result.action!==input.action||result.revision!==input.revision+1||result.status!==next||result.publicShowcase!==false||result.admissionMode!=='CLOSED'||!Number.isSafeInteger(result.invitesRevoked)||result.invitesRevoked<0||!result.previous||result.previous.status!==prior||result.previous.revision!==input.revision)throw Error('INVALID_RESPONSE');
 }else if(input.op==='editClub'){
  if(result.contract!=='GASBOLA_PLATFORM_CLUB_EDIT_V1'||result.clubId!==input.clubId||result.requestId!==input.request||result.revision!==input.revision+1||result.name!==input.name.trim()||result.city!==input.city.trim()||result.venue!==input.venue.trim()||!['PENDING','APPROVED'].includes(result.status)||!result.previous||result.previous.revision!==input.revision||['name','city','venue'].some(k=>typeof result.previous[k]!=='string'))throw Error('INVALID_RESPONSE');
 }else if(input.op==='write'){
  if(result.contract!=='GASBOLA_PLATFORM_CONTENT_V1'||result.id!==input.id||result.revision!==input.revision+1||result.status!==(input.action==='ARCHIVE'?'ARCHIVED':'DRAFT'))throw Error('INVALID_RESPONSE');
 }else throw Error('INVALID_INPUT');
 return result;
}
const historySections=Object.freeze(['overview','fixtures','external','dues','cash','commerce']);
function historyRequest(input){
 if(!input||typeof input!=='object'||!Number.isSafeInteger(input.offset)||input.offset<0||input.offset>100000)throw Error('INVALID_INPUT');
 if(input.op==='list')return {name:'list_my_suspended_clubs',args:{p_limit:pageSize,p_offset:input.offset}};
 if(input.op==='history'&&uuid(input.clubId)&&historySections.includes(input.section))return {name:'get_suspended_club_history',args:{p_club:input.clubId,p_section:input.section,p_limit:pageSize,p_offset:input.offset}};
 throw Error('INVALID_INPUT');
}
function historyResponse(input,d,userId){
 const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v)),num=v=>Number.isSafeInteger(v)&&v>=0;
 const base=d&&d.userId===userId&&d.readOnly===true&&d.limit===pageSize&&d.offset===input.offset&&num(d.total)&&Array.isArray(d.rows)&&d.rows.length<=Math.min(pageSize,Math.max(0,d.total-d.offset));
 if(!base)throw Error('INVALID_RESPONSE');
 if(input.op==='list'){
  if(d.contract!=='GASBOLA_SUSPENDED_CLUB_LIST_V1'||d.rows.some(r=>!r||!uuid(r.id)||!clubText(r.name,1,100)||r.status!=='SUSPENDED'||!num(r.revision)||typeof r.sport!=='string'||typeof r.role!=='string')||new Set(d.rows.map(r=>r.id)).size!==d.rows.length)throw Error('INVALID_RESPONSE');
 }else if(input.op==='history'){
  if(d.contract!=='GASBOLA_SUSPENDED_CLUB_HISTORY_V1'||d.clubId!==input.clubId||d.section!==input.section||d.status!=='SUSPENDED'||!clubText(d.name,1,100)||!num(d.revision)||typeof d.role!=='string'||d.financeScope!==(['OWNER','TREASURER'].includes(d.role)?'CLUB':'SELF'))throw Error('INVALID_RESPONSE');
  const valid=r=>r&&({overview:()=>false,fixtures:()=>uuid(r.id)&&date(r.starts_at)&&date(r.finalized_at)&&num(r.home_score)&&num(r.away_score)&&typeof r.home_label==='string'&&!!r.home_label.trim()&&typeof r.away_label==='string'&&!!r.away_label.trim(),external:()=>uuid(r.agenda_id)&&date(r.recorded_at)&&num(r.score_for)&&num(r.score_against)&&typeof r.opponent_name==='string'&&!!r.opponent_name.trim()&&(r.starts_at===null||date(r.starts_at)),dues:()=>uuid(r.id)&&date(r.created_at)&&num(r.amount_idr),cash:()=>uuid(r.id)&&date(r.recorded_at)&&num(r.amount_idr)&&typeof r.title==='string'&&['IN','OUT'].includes(r.direction),commerce:()=>uuid(r.id)&&clubText(r.offer_title,2,80)&&['MERCHANDISE','ACADEMY','VENUE'].includes(r.category)&&num(r.quantity)&&r.quantity>=1&&r.quantity<=10000&&num(r.unit_price)&&num(r.amount)&&r.amount===r.unit_price*r.quantity&&r.amount<=10000000&&date(r.created_at)&&['UNPAID','NO_PAYMENT_REQUIRED','CANCELLED'].includes(r.status)&&['NONE','RECORDED','REVERSED'].includes(r.settlement_state)&&(r.status==='CANCELLED'?date(r.cancelled_at):r.cancelled_at===null)&&(r.fulfilled_at===null||date(r.fulfilled_at))&&!Object.hasOwn(r,'buyer_membership_id')&&!Object.hasOwn(r,'entry_id')})[input.section]();
  if(d.rows.some(r=>!valid(r)))throw Error('INVALID_RESPONSE');
 }else throw Error('INVALID_INPUT');
 return d;
}
function contentState(item){return item.status==='ARCHIVED'?'ARCHIVED':item.published_revision==null?'UNPUBLISHED':item.published_revision===item.revision?'PUBLISHED':'CHANGED'}
function status(section,item){return section==='content'?contentState(item):section==='accounts'?(item.platform_admin?'ADMIN':'REGULAR'):item.status}
return Object.freeze({sections,kinds,actions,pageSize,request,response,contentState,status,contentIntent,clubEditAvailable,clubEditIntent,clubLifecycleAvailable,clubLifecycleIntent,obligationKeys,historySections,historyRequest,historyResponse});
});

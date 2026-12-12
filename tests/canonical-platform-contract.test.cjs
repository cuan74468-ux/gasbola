'use strict';
const test=require('node:test'),a=require('node:assert/strict'),P=require('../assets/supabase/platform-contract.js');
const id='11111111-1111-4111-8111-111111111111',request='22222222-2222-4222-8222-222222222222',user='actor';
const save={op:'write',action:'SAVE',id,request,revision:-1,kind:'FAQ',title:'Pertanyaan',body:'Jawaban'};
test('platform domain maps only known administrative RPCs and validates pagination',()=>{
 a.deepEqual(P.request({op:'read',section:'clubs',offset:20}),{name:'get_platform_control',args:{p_section:'clubs',p_offset:20,p_limit:20}});
 for(const v of [{op:'read',section:'unknown',offset:0},{op:'read',section:'clubs',offset:-1},{op:'read',section:'clubs',offset:1.5},{op:'delete'},{...save,action:'DELETE'},{...save,id:'invalid'},{...save,kind:'constructor'},{...save,body:'x'.repeat(1201)}])a.throws(()=>P.request(v),/INVALID_INPUT/);
 a.deepEqual(P.request(save),{name:'save_platform_content',args:{p_action:'SAVE',p_id:id,p_request:request,p_revision:-1,p_kind:'FAQ',p_title:'Pertanyaan',p_body:'Jawaban'}});
});
test('rejects wrong actor, section, offset and stale revision; no success without server receipt',()=>{
 const read={op:'read',section:'clubs',offset:0},data={contract:'GASBOLA_PLATFORM_CONTROL_V1',userId:user,section:'clubs',offset:0,total:0,rows:[],counts:{}};
 a.equal(P.response(read,data,user),data);
 for(const change of [{userId:'other'},{section:'accounts'},{offset:20},{total:-1},{rows:Array(21).fill({})},{counts:[]}])a.throws(()=>P.response(read,{...data,...change},user),/INVALID_RESPONSE/);
 const receipt={contract:'GASBOLA_PLATFORM_CONTENT_V1',userId:user,id,revision:0,status:'DRAFT'};
 a.equal(P.response(save,receipt,user),receipt);
 for(const change of [{userId:'other'},{revision:1},{status:'ARCHIVED'},{id:request}])a.throws(()=>P.response(save,{...receipt,...change},user),/INVALID_RESPONSE/);
});
test('draft and public version are separate lifecycle states',()=>{
 for(const [row,state] of [[{status:'DRAFT',revision:0,published_revision:null},'UNPUBLISHED'],[{status:'DRAFT',revision:1,published_revision:1},'PUBLISHED'],[{status:'DRAFT',revision:2,published_revision:1},'CHANGED'],[{status:'ARCHIVED',revision:3,published_revision:null},'ARCHIVED']])a.equal(P.status('content',row),state);
 a.equal(P.status('accounts',{platform_admin:true}),'ADMIN');a.equal(P.status('clubs',{status:'APPROVED'}),'APPROVED');
});

test('optional account service record is validated, backward compatible and distinct from access enforcement',()=>{
 const input={op:'read',section:'accounts',offset:0},data={contract:'GASBOLA_PLATFORM_CONTROL_V1',userId:user,section:'accounts',offset:0,total:1,counts:{}};
 for(const row of [{id},{id,service_record:'NONE',service_valid_until:null},{id,service_record:'ACTIVE',service_valid_until:'2027-01-01T00:00:00Z'},{id,service_record:'REVOKED',service_valid_until:null}])a.equal(P.response(input,{...data,rows:[row]},user).rows[0],row);
 for(const row of [{id,service_record:'PAID',service_valid_until:null},{id,service_record:'ACTIVE',service_valid_until:null},{id,service_record:'NONE',service_valid_until:'2027-01-01T00:00:00Z'}])a.throws(()=>P.response(input,{...data,rows:[row]},user),/INVALID_RESPONSE/);
});

test('CMS validates trimmed titles, lifecycle revisions and authoritative content rows',()=>{a.equal(P.request({...save,title:'  Judul  '}).args.p_title,'Judul');for(const change of [{title:' '},{title:'a'},{action:'ARCHIVE',revision:-1},{action:'PUBLISH',revision:-1}])a.throws(()=>P.request({...save,...change}),/INVALID_INPUT/);const input={op:'read',section:'content',offset:0},row={id,kind:'FAQ',title:'Judul',body:'Isi',status:'DRAFT',revision:2,published_revision:1},data={contract:'GASBOLA_PLATFORM_CONTROL_V1',userId:user,section:'content',offset:0,total:1,rows:[row],counts:{}};a.equal(P.response(input,data,user),data);for(const bad of [{...row,published_revision:3},{...row,status:'ARCHIVED'},{...row,kind:'constructor'},{...row,id:'bad'},{...row,body:null}])a.throws(()=>P.response(input,{...data,rows:[bad]},user),/INVALID_RESPONSE/);a.throws(()=>P.response(input,{...data,total:2,rows:[row,row]},user),/INVALID_RESPONSE/)});
test('CMS exact retry retains request identity and changed intent is distinguishable',()=>{let calls=0;const next=()=>`request-${++calls}`;const first=P.contentIntent(save,null,next);a.equal(P.contentIntent({...save},first,next),first);a.equal(calls,1);const changed=P.contentIntent({...save,title:'New title'},first,next);a.notEqual(changed.request,first.request);a.equal(calls,2);const lifecycle={...save,action:'ARCHIVE',revision:2};const prior={...P.contentIntent(lifecycle,null,next),revision:2};a.equal(P.contentIntent(lifecycle,prior,next),prior);a.notEqual(P.contentIntent({...lifecycle,revision:3},prior,next).request,prior.request)});

test('platform club edit maps only identity and requires exact revision, target and reason',()=>{const input={op:'editClub',clubId:id,request,revision:3,name:' Klub Baru ',city:' Kota ',venue:' Lapangan ',reason:'Koreksi identitas'};a.deepEqual(P.request(input),{name:'edit_platform_club_identity',args:{p_club:id,p_request:request,p_revision:3,p_name:'Klub Baru',p_city:'Kota',p_venue:'Lapangan',p_reason:'Koreksi identitas'}});for(const invalid of [{clubId:'bad'},{request:'bad'},{revision:-1},{revision:1.5},{name:' '},{city:'a'},{venue:'x'.repeat(81)},{reason:'  '},{reason:'x'.repeat(181)}])a.throws(()=>P.request({...input,...invalid}),/INVALID_INPUT/);a.throws(()=>P.request({...input,op:'suspendClub'}),/INVALID_INPUT/);const receipt={contract:'GASBOLA_PLATFORM_CLUB_EDIT_V1',userId:user,clubId:id,requestId:request,revision:4,name:'Klub Baru',city:'Kota',venue:'Lapangan',status:'APPROVED',previous:{name:'Klub lama',city:'Kota lama',venue:'Lokasi lama',revision:3}};a.equal(P.response(input,receipt,user),receipt);for(const bad of [{clubId:request},{requestId:id},{userId:'other'},{revision:3},{name:'other'},{status:'ARCHIVED'},{previous:{revision:2}}])a.throws(()=>P.response(input,{...receipt,...bad},user),/INVALID_RESPONSE/);a.equal(P.clubEditAvailable({id,revision:3,status:'APPROVED',name:'Club',city:'City',venue:'Venue'}),true);for(const status of ['ARCHIVED','REJECTED','SUSPENDED'])a.equal(P.clubEditAvailable({id,revision:3,status,name:'Club',city:'City',venue:'Venue'}),false);a.equal(P.clubEditAvailable({id,status:'APPROVED',name:'Club',city:'City'}),false);let calls=0;const next=()=>String(++calls);const intent=P.clubEditIntent(input,null,next);a.equal(P.clubEditIntent({...input,name:'Klub Baru'},intent,next),intent);a.notEqual(P.clubEditIntent({...input,reason:'Alasan lain'},intent,next).request,intent.request)});

test('club lifecycle preflight and receipt validate identity, revision, obligations and private reactivation',()=>{
 const input={op:'clubPreflight',clubId:id}, obligations=Object.fromEntries(P.obligationKeys.map(k=>[k,k==='approvedOwners'?1:0])),pre={contract:'GASBOLA_PLATFORM_SUSPENSION_PREFLIGHT_V1',userId:user,clubId:id,status:'APPROVED',revision:3,obligations,hasDetectedObligations:false,publicShowcase:true,admissionMode:'OPEN',inviteExists:true,transitionEnabled:false};
 a.deepEqual(P.request(input),{name:'get_platform_club_suspension_preflight',args:{p_club:id}});a.equal(P.response(input,pre,user),pre);
 for(const bad of [{clubId:request},{revision:-1},{userId:'other'},{obligations:{}},{obligations:{...obligations,pendingRecovery:1}},{transitionEnabled:'false'},{admissionMode:'INVALID'}])a.throws(()=>P.response(input,{...pre,...bad},user),/INVALID_RESPONSE/);
 const change={op:'transitionClub',clubId:id,request,revision:3,action:'SUSPEND',reason:' Tinjauan operasional '};
 a.deepEqual(P.request(change),{name:'transition_platform_club',args:{p_club:id,p_request:request,p_revision:3,p_action:'SUSPEND',p_reason:'Tinjauan operasional'}});
 const receipt={contract:'GASBOLA_PLATFORM_CLUB_LIFECYCLE_V1',userId:user,clubId:id,requestId:request,action:'SUSPEND',revision:4,status:'SUSPENDED',publicShowcase:false,admissionMode:'CLOSED',invitesRevoked:1,previous:{status:'APPROVED',revision:3}};
 a.equal(P.response(change,receipt,user),receipt);for(const bad of [{revision:3},{publicShowcase:true},{admissionMode:'OPEN'},{action:'REACTIVATE'},{requestId:id},{previous:{status:'SUSPENDED',revision:3}}])a.throws(()=>P.response(change,{...receipt,...bad},user),/INVALID_RESPONSE/);
 for(const bad of [{action:'DELETE'},{reason:' '},{clubId:'bad'},{request:'bad'},{revision:-1}])a.throws(()=>P.request({...change,...bad}),/INVALID_INPUT/);
 const reactivate={...change,action:'REACTIVATE'},reReceipt={...receipt,action:'REACTIVATE',status:'APPROVED',previous:{status:'SUSPENDED',revision:3},invitesRevoked:0};a.equal(P.response(reactivate,reReceipt,user),reReceipt);a.equal(P.clubLifecycleAvailable({id,revision:3,status:'SUSPENDED'}),true);a.equal(P.clubLifecycleAvailable({id,revision:3,status:'ARCHIVED'}),false);let n=0;const next=()=>String(++n),first=P.clubLifecycleIntent(change,null,next);a.equal(P.clubLifecycleIntent(change,first,next),first);a.notEqual(P.clubLifecycleIntent(reactivate,first,next).request,first.request);
});

test('suspended history is read-only and rejects other actors, invalid pages and mismatched scopes',()=>{
 const list={op:'list',offset:0},row={id,name:'Klub',sport:'FOOTBALL',status:'SUSPENDED',revision:1,role:'OWNER'},base={userId:user,readOnly:true,total:1,limit:20,offset:0};
 const result={...base,contract:'GASBOLA_SUSPENDED_CLUB_LIST_V1',rows:[row]};
 a.deepEqual(P.historyRequest(list),{name:'list_my_suspended_clubs',args:{p_limit:20,p_offset:0}});a.equal(P.historyResponse(list,result,user),result);
 for(const bad of [{userId:'other'},{readOnly:false},{rows:[{...row,status:'APPROVED'}]},{offset:20},{rows:[row,row]}])a.throws(()=>P.historyResponse(list,{...result,...bad},user),/INVALID_RESPONSE/);
 const input={op:'history',clubId:id,section:'fixtures',offset:0},history={...base,contract:'GASBOLA_SUSPENDED_CLUB_HISTORY_V1',clubId:id,name:'Klub',status:'SUSPENDED',revision:1,role:'OWNER',financeScope:'CLUB',section:'fixtures',rows:[{id:request,starts_at:'2026-12-01T00:00:00Z',finalized_at:'2026-12-01T01:00:00Z',home_score:2,away_score:1,home_label:'Tim A',away_label:'Tim B'}]};
 a.deepEqual(P.historyRequest(input),{name:'get_suspended_club_history',args:{p_club:id,p_section:'fixtures',p_limit:20,p_offset:0}});a.equal(P.historyResponse(input,history,user),history);
 for(const bad of [{clubId:request},{section:'dues'},{role:'MEMBER'},{status:'APPROVED'},{userId:'other'},{rows:[{...history.rows[0],home_score:-1}]}])a.throws(()=>P.historyResponse(input,{...history,...bad},user),/INVALID_RESPONSE/);
 const extInput={...input,section:'external'},ext={...history,section:'external',rows:[{agenda_id:request,recorded_at:'2026-12-01T00:00:00Z',starts_at:'2026-11-30T00:00:00Z',score_for:3,score_against:0,opponent_name:'Klub lawan'}]};
 a.equal(P.historyResponse(extInput,ext,user),ext);
 for(const row of [{...ext.rows[0],opponent_name:''},{...ext.rows[0],starts_at:'invalid'},{...ext.rows[0],score_for:-1}])a.throws(()=>P.historyResponse(extInput,{...ext,rows:[row]},user),/INVALID_RESPONSE/);
 a.throws(()=>P.historyResponse(input,{...history,rows:[{...history.rows[0],home_label:''}]},user),/INVALID_RESPONSE/);
 for(const bad of [{offset:-1},{op:'write'},{clubId:'bad'},{section:'private'}])a.throws(()=>P.historyRequest({...input,...bad}),/INVALID_INPUT/);
});

test('Commerce preflight extension accepts complete counts but never partial or inconsistent obligations',()=>{
 const input={op:'clubPreflight',clubId:id},obligations=Object.fromEntries(P.obligationKeys.map(k=>[k,k==='approvedOwners'?1:0]));
 const pre={contract:'GASBOLA_PLATFORM_SUSPENSION_PREFLIGHT_V1',userId:user,clubId:id,status:'APPROVED',revision:3,obligations:{...obligations,commercePendingRequests:0,commerceOpenOrders:1,commerceUnlinkedReceipts:0},hasDetectedObligations:true,publicShowcase:false,admissionMode:'CLOSED',inviteExists:false,transitionEnabled:false};
 a.equal(P.response(input,pre,user),pre);
 a.throws(()=>P.response(input,{...pre,hasDetectedObligations:false},user),/INVALID_RESPONSE/);
 a.throws(()=>P.response(input,{...pre,obligations:{...obligations,commerceOpenOrders:1}},user),/INVALID_RESPONSE/);
 a.throws(()=>P.response(input,{...pre,obligations:{...pre.obligations,commerceOpenOrders:-1}},user),/INVALID_RESPONSE/);
});
test('suspended commerce order history validates amounts and excludes private identities',()=>{
 const input={op:'history',clubId:id,section:'commerce',offset:0};
 const row={id:request,offer_title:'Jersey',category:'MERCHANDISE',quantity:2,unit_price:5000,amount:10000,status:'CANCELLED',created_at:'2026-12-12T00:00:00Z',cancelled_at:'2026-12-12T01:00:00Z',fulfilled_at:null,settlement_state:'NONE'};
 const d={contract:'GASBOLA_SUSPENDED_CLUB_HISTORY_V1',userId:user,clubId:id,name:'Klub',status:'SUSPENDED',revision:1,role:'OWNER',financeScope:'CLUB',section:'commerce',readOnly:true,total:1,limit:20,offset:0,rows:[row]};
 a.deepEqual(P.historyRequest(input),{name:'get_suspended_club_history',args:{p_club:id,p_section:'commerce',p_limit:20,p_offset:0}});
 a.equal(P.historyResponse(input,d,user),d);
 for(const patch of [{amount:1},{buyer_membership_id:id},{entry_id:id},{cancelled_at:null},{quantity:0},{settlement_state:'UNKNOWN'}])a.throws(()=>P.historyResponse(input,{...d,rows:[{...row,...patch}]},user),/INVALID_RESPONSE/);
});

test('administrative Commerce recovery binds actor, club and reason without enabling payment',()=>{
 const input={op:'commerceCleanup',clubId:id,reason:' Access revoked '};
 const result={contract:'GASBOLA_COMMERCE_ADMIN_RECOVERY_V1',userId:user,clubId:id,cleared:1,paymentEnabled:false};
 a.deepEqual(P.request(input),{name:'abandon_ineligible_club_commerce',args:{p_club:id,p_reason:'Access revoked'}});
 a.equal(P.response(input,result,user),result);
 for(const v of [{...result,clubId:request},{...result,userId:request},{...result,cleared:-1},{...result,cleared:1.5},{...result,paymentEnabled:true}])a.throws(()=>P.response(input,v,user),/INVALID_RESPONSE/);
 a.throws(()=>P.request({...input,reason:' '}),/INVALID_INPUT/);
});

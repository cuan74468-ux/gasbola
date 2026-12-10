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

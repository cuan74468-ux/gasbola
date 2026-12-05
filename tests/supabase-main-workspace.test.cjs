'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {create,PROJECT}=require('../assets/supabase/client.js');
const url='http://127.0.0.1/app.html',club='35100000-0000-4000-8000-000000000001';
const config={enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:url,migrationReadOnly:true,workspaceReadOnly:true};
const snapshot={contract:'GASBOLA_WORKSPACE_READ_V1',userId:'owner',profile:{user_id:'owner'},clubs:[{id:club}],selectedClubId:club,players:[],agendas:[],seasons:[],competitions:[],teams:[],fixtures:[],writeEnabled:false,demoEnabled:false,paymentEnabled:false};
function harness(cfg=config,result=snapshot){const calls=[];const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:'owner',is_anonymous:false}}})},rpc:async(n,a)=>{calls.push([n,a]);return {data:result}}}}},config:cfg,url,storage:{}});return {api,calls}}
test('main candidate allows only scoped read with exact RPC',async()=>{const h=harness();assert.equal(await h.api.readWorkspace(club),snapshot);assert.deepEqual(h.calls,[['get_workspace_read_snapshot',{p_club:club}]]);await assert.rejects(h.api.mutate('save_my_profile',{}),/MIGRATION_READ_ONLY/);await assert.rejects(h.api.rpc('get_club_merchant_workspace'),/MIGRATION_READ_ONLY/);await assert.rejects(h.api.readWorkspace('other'),/INVALID_INPUT/);assert.equal(h.calls.length,1)});
test('identity-only preflight cannot read workspace and invalid response fails closed',async()=>{await assert.rejects(harness({...config,workspaceReadOnly:false}).api.readWorkspace(),/WORKSPACE_READ_NOT_ENABLED/);for(const bad of [{...snapshot,userId:'other'},{...snapshot,writeEnabled:true},{...snapshot,selectedClubId:null}])await assert.rejects(harness(config,bad).api.readWorkspace(club),/INVALID_WORKSPACE_RESPONSE/)});

test('candidate writes are opt-in, role scoped and use canonical new entity/request ids',async()=>{
 const calls=[];let fail=true,n=0;
 const data={...snapshot,clubs:[{id:club,status:'APPROVED',role:'OWNER',member_status:'APPROVED'}]};
 const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:'owner'}}})},rpc:async(name,args)=>{calls.push([name,args]);if(name==='get_workspace_read_snapshot')return {data};if(fail){fail=false;return {error:{code:'NETWORK'}}}return {data:{ok:true}}}}}},config:{...config,workspaceWriteCandidate:true},url,storage:{},randomUUID:()=>String(++n)});
 await assert.rejects(api.createWorkspaceItem('player',{name:'Pemain',position:'FW'}),/FORBIDDEN/);
 await api.readWorkspace(club);
 await assert.rejects(api.createWorkspaceItem('player',{name:'Pemain',position:'FW'}),/NETWORK/);
 await assert.rejects(api.createWorkspaceItem('player',{name:'Lain',position:'FW'}),/UNRESOLVED_REQUEST/);
 await api.createWorkspaceItem('player',{name:'Pemain',position:'FW'});
 assert.deepEqual(calls[1],calls[2]);assert.equal(calls[2][0],'manage_club_manual_roster');assert.equal(calls[2][1].p_club,club);
 await api.createWorkspaceItem('agenda',{kind:'TRAINING',starts:'2027-01-02T18:30',venue:'Lapangan',capacity:14});
 assert.equal(calls[3][0],'save_club_agenda');assert.equal(calls[3][1].p_starts_at,'2027-01-02T18:30:00+07:00');assert.equal(calls[3][1].p_player_fee,0);
 await assert.rejects(api.mutate('save_my_profile',{}),/MIGRATION_READ_ONLY/);
 await assert.rejects(api.createWorkspaceItem('payment',{}),/RPC_NOT_ALLOWED/);
 api.clear();await assert.rejects(api.createWorkspaceItem('player',{name:'Pemain',position:'FW'}),/FORBIDDEN/);
 await assert.rejects(harness().api.createWorkspaceItem('player',{}),/WORKSPACE_WRITE_NOT_ENABLED/);
 const m=harness({...config,workspaceWriteCandidate:true},{...snapshot,clubs:[{id:club,status:'APPROVED',role:'MEMBER',member_status:'APPROVED'}]});await m.api.readWorkspace(club);await assert.rejects(m.api.createWorkspaceItem('player',{name:'Pemain',position:'FW'}),/FORBIDDEN/);assert.equal(m.calls.length,1);
});

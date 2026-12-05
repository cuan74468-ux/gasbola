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

test('attendance and agenda state use scoped row revisions, never a global revision',async()=>{
 const player='35100000-0000-4000-8000-000000000002',agenda='35100000-0000-4000-8000-000000000003',calls=[];let agendaRevision=4,attendanceRevision=2,agendaStatus='OPEN',attendanceStatus='ABSENT';
 const data=()=>({...snapshot,clubs:[{id:club,status:'APPROVED',role:'OWNER',member_status:'APPROVED'}],players:[{id:player,status:'APPROVED',revision:7}],agendas:[{id:agenda,status:agendaStatus,revision:agendaRevision,archived_at:null}]});
 const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from(table){assert.equal(table,'agenda_attendance');const filters={};return {select(){return this},eq(k,v){filters[k]=v;return this},order(){return this},limit(){assert.deepEqual(filters,{club_id:club,agenda_id:agenda});return Promise.resolve({data:[{agenda_id:agenda,player_id:player,status:attendanceStatus,revision:attendanceRevision}]})}}},rpc:async(name,args)=>{calls.push([name,args]);if(name==='get_workspace_read_snapshot')return {data:data()};if(name==='set_agenda_attendance'){attendanceRevision++;attendanceStatus=args.p_status;agendaRevision++}if(name==='set_agenda_state'){agendaStatus=args.p_action==='CLOSE'?'CLOSED':'OPEN';agendaRevision++}return {data:{ok:true}}}}}},config:{...config,workspaceWriteCandidate:true},url,storage:{},randomUUID:()=> 'test-request'});
 await api.readWorkspace(club);
 await assert.rejects(api.createWorkspaceItem('attendance',{agenda,player,status:'PRESENT'}),/INVALID_INPUT/);
 await api.readAgendaAttendance(agenda);
 await assert.rejects(api.createWorkspaceItem('attendance',{agenda,player:'35100000-0000-4000-8000-000000000099',status:'PRESENT'}),/INVALID_INPUT/);
 await api.createWorkspaceItem('attendance',{agenda,player,status:'PRESENT'});
 assert.equal(calls[1][0],'set_agenda_attendance');assert.equal(calls[1][1].p_expected_revision,2);
 await assert.rejects(api.createWorkspaceItem('agenda-state',{agenda,action:'CLOSE'}),/FORBIDDEN/);
 await api.readWorkspace(club);await api.createWorkspaceItem('agenda-state',{agenda,action:'CLOSE'});assert.equal(calls[3][1].p_expected_revision,5);
 await api.readWorkspace(club);await api.readAgendaAttendance(agenda);
 await assert.rejects(api.createWorkspaceItem('attendance',{agenda,player,status:'ABSENT'}),/INVALID_INPUT/);
 await api.createWorkspaceItem('agenda-state',{agenda,action:'REOPEN'});assert.equal(calls[5][1].p_expected_revision,6);
});

test('manual roster eligibility and retirement plus agenda archival require scoped identity and reason',async()=>{
 const player='35100000-0000-4000-8000-000000000002',linked='35100000-0000-4000-8000-000000000004',agenda='35100000-0000-4000-8000-000000000003',calls=[];
 let status='APPROVED',rev=2,agendaStatus='OPEN',archive=null,ar=3;
 const data=()=>({...snapshot,clubs:[{id:club,status:'APPROVED',role:'OWNER',member_status:'APPROVED'}],players:[{id:player,status,revision:rev},{id:linked,status:'APPROVED',revision:0}],agendas:[{id:agenda,status:agendaStatus,revision:ar,archived_at:archive}]});
 const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from(table){assert.equal(table,'club_players');const filters={};return {select(cols){assert.equal(cols,'id,revision');return this},eq(k,v){filters[k]=v;return this},is(k,v){filters[k]=v;return this},order(){return this},limit(){assert.deepEqual(filters,{club_id:club,membership_id:null});return Promise.resolve({data:[{id:player,revision:rev}]})}}},rpc:async(name,args)=>{calls.push([name,args]);if(name==='get_workspace_read_snapshot')return {data:data()};if(name==='manage_club_manual_roster'){rev++;if(args.p_action==='RETIRE')status='INACTIVE';if(args.p_action==='REACTIVATE')status='APPROVED'}if(name==='set_agenda_state'){ar++;agendaStatus='CANCELLED';archive=args.p_action==='ARCHIVE'?'2026-12-05':null}return {data:{ok:true}}}}}},config:{...config,workspaceWriteCandidate:true},url,storage:{},randomUUID:()=> 'request'});
 await api.readWorkspace(club);await assert.rejects(api.createWorkspaceItem('player-manage',{player,action:'RENAME',name:'New'}),/FORBIDDEN/);
 assert.deepEqual(await api.readManualPlayers(),[player]);await assert.rejects(api.createWorkspaceItem('player-manage',{player:linked,action:'RENAME',name:'New'}),/FORBIDDEN/);
 await api.createWorkspaceItem('player-manage',{player,action:'RENAME',name:'New'});assert.equal(calls.at(-1)[1].p_expected_revision,2);
 await api.readWorkspace(club);await api.readManualPlayers();await api.createWorkspaceItem('player-manage',{player,action:'IDENTITY',position:'FW',jersey:9});assert.equal(calls.at(-1)[1].p_jersey,9);
 await api.readWorkspace(club);await api.readManualPlayers();await assert.rejects(api.createWorkspaceItem('player-manage',{player,action:'RETIRE',reason:'x'}),/INVALID_INPUT/);await api.createWorkspaceItem('player-manage',{player,action:'RETIRE',reason:'Tidak aktif'});
 await api.readWorkspace(club);await api.readManualPlayers();await api.createWorkspaceItem('player-manage',{player,action:'REACTIVATE',reason:'Kembali aktif'});
 await api.readWorkspace(club);await assert.rejects(api.createWorkspaceItem('agenda-state',{agenda,action:'ARCHIVE'}),/INVALID_INPUT/);await api.createWorkspaceItem('agenda-state',{agenda,action:'CANCEL',reason:'Cuaca buruk'});
 await api.readWorkspace(club);await api.createWorkspaceItem('agenda-state',{agenda,action:'ARCHIVE',reason:'Simpan histori'});await api.readWorkspace(club);await api.createWorkspaceItem('agenda-state',{agenda,action:'RESTORE',reason:'Periksa histori'});assert.equal(calls.at(-1)[1].p_action,'RESTORE');
});

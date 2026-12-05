'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {create,PROJECT}=require('../assets/supabase/client.js');
test('fixture schedule uses competition revision and rejects invalid or cross-competition swaps',async()=>{
 const [club,comp,otherComp,f1,f2,f3]=Array.from({length:6},(_,i)=>'35100000-0000-4000-8000-00000000000'+(i+1));const url='http://127.0.0.1/app.html',calls=[];
 const data={contract:'GASBOLA_WORKSPACE_READ_V1',userId:'owner',profile:null,clubs:[{id:club,status:'APPROVED',role:'OWNER',member_status:'APPROVED'}],selectedClubId:club,players:[],agendas:[],seasons:[],competitions:[{id:comp,revision:8},{id:otherComp,revision:2}],teams:[],fixtures:[{id:f1,competition_id:comp,revision:3,status:'SCHEDULED'},{id:f2,competition_id:comp,revision:5,status:'SCHEDULED'},{id:f3,competition_id:otherComp,revision:1,status:'SCHEDULED'}],writeEnabled:false,demoEnabled:false,paymentEnabled:false};
 const mock={auth:{getUser:async()=>({data:{user:{id:'owner'}}})},rpc:async(name,args)=>{calls.push([name,args]);return {data:name==='get_workspace_read_snapshot'?data:{ok:true}}}};
 const api=create({sdk:{createClient:()=>mock},config:{enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:url,migrationReadOnly:true,workspaceReadOnly:true,workspaceWriteCandidate:true},url,storage:{},randomUUID:()=>f1});
 await api.readWorkspace(club);
 await assert.rejects(api.createWorkspaceItem('fixture-schedule',{fixture:f1,action:'SWAP',other:f3,reason:'Ubah jadwal'}),/INVALID_INPUT/);
 await assert.rejects(api.createWorkspaceItem('fixture-schedule',{fixture:f1,action:'RESCHEDULE',starts:'2027-02-30T18:00',reason:'Ubah jadwal'}),/INVALID_INPUT/);
 await api.createWorkspaceItem('fixture-schedule',{fixture:f1,action:'RESCHEDULE',starts:'2027-02-02T18:00',reason:'Ubah jadwal'});assert.equal(calls.at(-1)[0],'edit_club_fixture_schedule');assert.equal(calls.at(-1)[1].p_revision,8);assert.equal(calls.at(-1)[1].p_start,'2027-02-02T18:00:00+07:00');
 await api.readWorkspace(club);await api.createWorkspaceItem('fixture-schedule',{fixture:f1,action:'SWAP',other:f2,reason:'Tukar jadwal'});assert.equal(calls.at(-1)[1].p_other,f2);
});

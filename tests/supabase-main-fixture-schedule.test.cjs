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

test('fixture replacement uses original participant and approved same-position class player',async()=>{
 const [club,comp,season,fixture,home,away,original,opponent,basePlayer,spare,keeper,repId]=Array.from({length:12},(_,i)=>'35100000-0000-4000-8000-'+String(i+1).padStart(12,'0'));
 const url='http://127.0.0.1/app.html',calls=[];let rev=3,replaced=false;
 const row=()=>({id:fixture,competition_id:comp,revision:rev,status:'SCHEDULED',home_team_id:home,away_team_id:away,home_score:0,away_score:0,clock_remaining_ms:1200000,clock_end_at:null});
 const pool=()=>[{id:original,team_id:home,player_id:basePlayer,display_name:'Original',position:'FW',is_replacement:false},{id:opponent,team_id:away,player_id:null,display_name:'Opponent',position:'FW',is_replacement:false},...(replaced?[{id:repId,team_id:home,player_id:spare,display_name:'Spare',position:'MF',is_replacement:true}]:[])];
 const data=()=>({contract:'GASBOLA_WORKSPACE_READ_V1',userId:'owner',profile:null,clubs:[{id:club,status:'APPROVED',role:'OWNER',member_status:'APPROVED'}],selectedClubId:club,players:[{id:basePlayer,status:'APPROVED',position:'FW'},{id:spare,status:'APPROVED',position:'MF'},{id:keeper,status:'APPROVED',position:'GK'}],agendas:[],seasons:[],competitions:[{id:comp,season_id:season,revision:rev}],teams:[],fixtures:[row()],writeEnabled:false,demoEnabled:false,paymentEnabled:false});
 const mock={auth:{getUser:async()=>({data:{user:{id:'owner'}}})}};
 mock.from=table=>{const filters={};const q={select:()=>q,eq(k,v){filters[k]=v;return q},order:()=>q,single(){assert.equal(filters.club_id,club);assert.equal(filters.competition_id,comp);assert.equal(filters.id,fixture);return Promise.resolve({data:row()})},limit(){assert.equal(filters.club_id,club);assert.equal(filters.competition_id,comp);let rows;if(table==='competition_participants')rows=pool();else{assert.equal(filters.fixture_id,fixture);rows=table==='fixture_participants'?[{fixture_id:fixture,participant_id:replaced?repId:original},{fixture_id:fixture,participant_id:opponent}]:table==='fixture_replacements'&&replaced?[{fixture_id:fixture,original_participant_id:original,replacement_participant_id:repId}]:[]}return Promise.resolve({data:rows})}};return q};
 mock.rpc=async(name,args)=>{calls.push([name,args]);if(name==='get_workspace_read_snapshot')return {data:data()};assert.equal(name,'manage_club_fixture_replacement');assert.equal(args.p_revision,rev);replaced=args.p_action==='REPLACE';rev++;return {data:{ok:true}}};
 const api=create({sdk:{createClient:()=>mock},config:{enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:url,migrationReadOnly:true,workspaceReadOnly:true,workspaceWriteCandidate:true},url,storage:{},randomUUID:()=>repId});
 await api.readWorkspace(club);await api.readMatch(fixture);
 const input={fixture,action:'REPLACE',original,player:spare,reason:'Pemain berhalangan'};
 await assert.rejects(api.createWorkspaceItem('fixture-replacement',input),/INVALID_INPUT/);
 await api.readReplacementOptions(fixture);
 await assert.rejects(api.createWorkspaceItem('fixture-replacement',{...input,player:keeper}),/INVALID_INPUT/);
 await assert.rejects(api.createWorkspaceItem('fixture-replacement',{...input,player:basePlayer}),/INVALID_INPUT/);
 await api.createWorkspaceItem('fixture-replacement',input);assert.equal(calls.at(-1)[1].p_original,original);assert.equal(calls.at(-1)[1].p_player,spare);
 await api.readWorkspace(club);await api.readMatch(fixture);const options=await api.readReplacementOptions(fixture);assert.equal(options.originals[0].replacement,repId);
 await api.createWorkspaceItem('fixture-replacement',{fixture,action:'UNDO',original,reason:'Pemain kembali'});assert.equal(calls.at(-1)[1].p_player,null);assert.equal(calls.at(-1)[1].p_revision,4);
});

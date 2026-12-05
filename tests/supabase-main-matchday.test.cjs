'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {create,PROJECT}=require('../assets/supabase/client.js');
test('matchday candidate uses exact fixture revision, participant scope and official result RPCs',async()=>{
 const ids=Array.from({length:8},(_,i)=>'35100000-0000-4000-8000-00000000000'+(i+1));
 const [club,comp,fixture,home,away,p1,p2,ev]=ids,url='http://127.0.0.1/app.html',calls=[];let revision=0,status='SCHEDULED',events=[],lostAdd=null,loseOnce=true;
 const mock={auth:{getUser:async()=>({data:{user:{id:'owner'}}})}};
 const row=()=>({id:fixture,competition_id:comp,revision,status,home_team_id:home,away_team_id:away,home_score:0,away_score:0,clock_remaining_ms:1200000,clock_end_at:null});
 mock.from=table=>{const filters={};const q={select:()=>q,eq(k,v){filters[k]=v;return q},order:()=>q,single(){if(table==='club_competitions'){assert.deepEqual(filters,{club_id:club,id:comp});return Promise.resolve({data:{id:comp,revision}})}assert.deepEqual(filters,{club_id:club,competition_id:comp,id:fixture});return Promise.resolve({data:row()})},limit(){assert.equal(filters.club_id,club);assert.equal(filters.competition_id,comp);if(table==='competition_participants')return Promise.resolve({data:[{id:p1,team_id:home,display_name:'A',position:'FW'},{id:p2,team_id:away,display_name:'B',position:'GK'}]});assert.equal(filters.fixture_id,fixture);return Promise.resolve({data:table==='fixture_participants'?[{fixture_id:fixture,participant_id:p1},{fixture_id:fixture,participant_id:p2}]:events})}};return q};
 mock.rpc=async(name,args)=>{calls.push([name,args]);if(name==='get_workspace_read_snapshot')return {data:{contract:'GASBOLA_WORKSPACE_READ_V1',userId:'owner',profile:null,clubs:[{id:club,status:'APPROVED',role:'OWNER',member_status:'APPROVED'}],selectedClubId:club,players:[],agendas:[],seasons:[],competitions:[{id:comp,revision}],teams:[],fixtures:[row()],writeEnabled:false,demoEnabled:false,paymentEnabled:false}};if(name==='club_competition_standings'||name==='club_player_statistics')return {data:[]};if(name==='manage_club_matchday'){if(args.p_action==='ADD'&&lostAdd){assert.deepEqual(args,lostAdd);return {data:{ok:true}}}assert.equal(args.p_revision,revision);revision++;if(args.p_action==='ADD'){events=[{id:ev,fixture_id:fixture,participant_id:p1,event_type:'GOAL',note:'Catatan awal'}];if(loseOnce){loseOnce=false;lostAdd=structuredClone(args);throw Error('NETWORK')}}}if(name==='finalize_club_match'){assert.equal(args.p_revision,revision);revision++;status=args.p_action==='FINISH'?'FINISHED':'SCHEDULED'}return {data:{ok:true}}};
 const saved=new Map(),storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)};
 const makeApi=()=>create({sdk:{createClient:()=>mock},config:{enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:url,migrationReadOnly:true,workspaceReadOnly:true,workspaceWriteCandidate:true},url,storage,randomUUID:()=>ev});let api=makeApi();
 async function load(){await api.readWorkspace(club);await api.readMatch(fixture)}
 await api.readWorkspace(club);await assert.rejects(api.createWorkspaceItem('match-clock',{fixture,action:'START'}),/INVALID_INPUT/);
 await api.readMatch(fixture);await api.createWorkspaceItem('match-clock',{fixture,action:'START'});
 await load();await assert.rejects(api.createWorkspaceItem('match-event',{fixture,action:'ADD',kind:'GOAL',participant:p1,assist:p2,minute:1}),/INVALID_INPUT/);
 await assert.rejects(api.createWorkspaceItem('match-event',{fixture,action:'ADD',kind:'GOAL',participant:p1,assist:null,minute:1}),/NETWORK/);assert.equal(calls.at(-1)[1].p_revision,1);assert.equal(revision,2);assert.equal(saved.size,1);
 // New adapter instance simulates a reload in the same tab, with server already committed.
 api=makeApi();await load();assert.equal(api.getMatchRecovery().request,ev);
 await assert.rejects(api.createWorkspaceItem('match-event',{fixture,action:'ADD',kind:'GOAL',participant:p1,assist:null,minute:1}),/MATCH_RECOVERY_REQUIRED/);
 await api.retryMatchRecovery();assert.deepEqual(calls.at(-1)[1],lostAdd);assert.equal(revision,2);assert.equal(events.length,1);assert.equal(saved.size,0);
 // A second lost response is recovered without re-instantiating the adapter.
 lostAdd=null;loseOnce=true;await load();
 await assert.rejects(api.createWorkspaceItem('match-event',{fixture,action:'ADD',kind:'SAVE',participant:p2,assist:null,minute:2}),/NETWORK/);
 await api.retryMatchRecovery();assert.equal(saved.size,0);
 // A new match action must not be blocked by the in-memory pending slot.
 lostAdd=null;await load();
 await api.createWorkspaceItem('match-event',{fixture,action:'ADD',kind:'GOAL',participant:p1,assist:null,minute:3});
 await load();
 const correction={fixture,action:'EDIT',event:ev,reason:'Koreksi pencetak',kind:'GOAL',participant:p2,assist:null,minute:1};
 await assert.rejects(api.createWorkspaceItem('match-event',{...correction,event:fixture}),/INVALID_INPUT/);
 await assert.rejects(api.createWorkspaceItem('match-event',{...correction,reason:''}),/INVALID_INPUT/);
 await api.createWorkspaceItem('match-event',correction);
 assert.equal(calls.at(-1)[1].p_event,ev);assert.equal(calls.at(-1)[1].p_action,'EDIT');assert.equal(calls.at(-1)[1].p_note,'Catatan awal');
 await load();await assert.rejects(api.createWorkspaceItem('match-finish',{fixture,played:[p2],motm:null,keepers:[]}),/INVALID_INPUT/);
 await api.createWorkspaceItem('match-finish',{fixture,played:[p1,p2],motm:p1,keepers:[]});assert.equal(calls.at(-1)[0],'finalize_club_match');
 await load();await api.readCompetitionResults(comp);assert.equal(calls.at(-1)[0],'club_player_statistics');await api.createWorkspaceItem('match-reopen',{fixture,reason:'Koreksi hasil'});assert.equal(calls.at(-1)[1].p_action,'REOPEN');
});

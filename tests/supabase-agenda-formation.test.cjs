'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {create,PROJECT}=require('../assets/supabase/client.js');
test('agenda formation scopes draft read and exact write to existing agenda',async()=>{
 const [club,agenda,request]=Array.from({length:3},(_,i)=>'35100000-0000-4000-8000-00000000000'+(i+1)),url='http://127.0.0.1/app.html',calls=[];
 let invalid=false,linked=false;
 const points=Array.from({length:5},(_,i)=>({x:30+i*10,y:50}));
 const plan={id:agenda,revision:4,kind:'INTERNAL_MATCH',status:'OPEN',archived_at:null,capacity:20,starts_at:'2027-01-01T18:00:00+07:00',plan_teams:2,plan_match_count:1,plan_format:'FRIENDLY',plan_legs:1,plan_duration_minutes:20,team_preparation:{playersPerTeam:5,teams:[{label:'A',color:'#ff0000'},{label:'B',color:'#0000ff'}]}};
 const mock={auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from(table){const filters={};const q={select(){return q},eq(k,v){filters[k]=v;return q},order(){return q},limit(){assert.equal(filters.club_id,club);assert.equal(filters.agenda_id,agenda);return Promise.resolve({data:table==='formation_drafts'?[{agenda_id:agenda,team_slot:1,points:invalid?[{x:0,y:50}]:points,revision:0}]:[]})},single(){assert.equal(filters.club_id,club);assert.equal(filters.id,agenda);return Promise.resolve({data:plan})}};return q},
 rpc:async(n,args)=>{calls.push([n,args]);if(n==='get_workspace_read_snapshot')return {data:{contract:'GASBOLA_WORKSPACE_READ_V1',userId:'owner',profile:null,clubs:[{id:club,status:'APPROVED',role:'OWNER',member_status:'APPROVED'}],selectedClubId:club,players:[],agendas:[plan],seasons:[],competitions:linked?[{id:request,agenda_id:agenda,revision:0}]:[],teams:[],fixtures:[],writeEnabled:false,demoEnabled:false,paymentEnabled:false}};assert.equal(n,'manage_club_formation_draft');return {data:{parent_revision:5}}}};
 const api=create({sdk:{createClient:()=>mock},config:{enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:url,migrationReadOnly:true,workspaceReadOnly:true,workspaceWriteCandidate:true},url,storage:{},randomUUID:()=>request});
 await api.readWorkspace(club);await assert.rejects(api.readAgendaFormationDrafts(agenda),/FORBIDDEN/);await api.readAgendaPlan(agenda);
 invalid=true;await assert.rejects(api.readAgendaFormationDrafts(agenda),/INVALID_WORKSPACE_RESPONSE/);invalid=false;
 assert.equal((await api.readAgendaFormationDrafts(agenda)).length,1);
 await assert.rejects(api.createWorkspaceItem('agenda-formation',{agenda,slot:1,action:'SAVE',points:[{x:0,y:1}]}),/INVALID_INPUT/);
 await api.createWorkspaceItem('agenda-formation',{agenda,slot:1,action:'SAVE',points});assert.deepEqual(calls.at(-1),['manage_club_formation_draft',{p_club:club,p_season:null,p_agenda:agenda,p_revision:4,p_slot:1,p_action:'SAVE',p_points:points,p_reason:'',p_request:request}]);
 linked=true;await api.readWorkspace(club);await api.readAgendaPlan(agenda);await assert.rejects(api.readAgendaFormationDrafts(agenda),/FORBIDDEN/);
});
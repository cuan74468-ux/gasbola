'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {create,PROJECT}=require('../assets/supabase/client.js');
test('league plan validates format and generation requires saved plan and closed registration',async()=>{
 const club='35100000-0000-4000-8000-000000000001',season='35100000-0000-4000-8000-000000000005',url='http://127.0.0.1/app.html',calls=[];
 let rev=0,open=true,plan={plan_teams:null,plan_match_count:null};
 const mock={auth:{getUser:async()=>({data:{user:{id:'owner'}}})}};
 mock.from=table=>{assert.equal(table,'club_seasons');const filters={};const q={select:()=>q,eq(k,v){filters[k]=v;return q},single(){assert.deepEqual(filters,{club_id:club,id:season});return Promise.resolve({data:{id:season,revision:rev,...plan}})}};return q};
 mock.rpc=async(name,args)=>{calls.push([name,args]);if(name==='get_workspace_read_snapshot')return {data:{contract:'GASBOLA_WORKSPACE_READ_V1',userId:'owner',profile:null,clubs:[{id:club,status:'APPROVED',role:'OWNER',member_status:'APPROVED'}],selectedClubId:club,players:[],agendas:[],seasons:[{id:season,revision:rev,registration_open:open,capacity:20,starts_on:'2027-01-01',ends_on:'2027-01-31'}],competitions:[],teams:[],fixtures:[],writeEnabled:false,demoEnabled:false,paymentEnabled:false}};if(name==='save_club_season_plan'){rev++;plan={plan_teams:args.p_teams,plan_match_count:args.p_count,plan_format:args.p_format,team_preparation:args.p_preparation}}return {data:{ok:true}}};
 const api=create({sdk:{createClient:()=>mock},config:{enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:url,migrationReadOnly:true,workspaceReadOnly:true,workspaceWriteCandidate:true},url,storage:{},randomUUID:()=>season});
 const input={season,teams:3,duration:20,legs:2,playersPerTeam:5,venue:'Arena',labels:['Merah','Biru','Putih'],days:[{date:'2027-01-03',time:'18:00'},{date:'2027-01-02',time:'18:00'}]};
 await api.readWorkspace(club);await assert.rejects(api.createWorkspaceItem('league-plan',input),/INVALID_INPUT/);
 await api.readLeaguePlan(season);await assert.rejects(api.createWorkspaceItem('league-plan',{...input,labels:['Merah','merah','Putih']}),/INVALID_INPUT/);
 await assert.rejects(api.createWorkspaceItem('league-plan',{...input,days:[{date:'2027-01-02',time:'23:30'}]}),/INVALID_INPUT/);
 await api.createWorkspaceItem('league-plan',input);const a=calls.at(-1)[1];assert.equal(a.p_count,6);assert.equal(a.p_format,'LEAGUE_TABLE');assert.equal(a.p_days[0].date,'2027-01-02');
 await api.readWorkspace(club);await api.readLeaguePlan(season);await assert.rejects(api.createWorkspaceItem('league-generate',{season}),/INVALID_INPUT/);
 open=false;await api.readWorkspace(club);await api.readLeaguePlan(season);await api.createWorkspaceItem('league-generate',{season});assert.equal(calls.at(-1)[0],'generate_club_competition');assert.equal(calls.at(-1)[1].p_revision,1);assert.equal(calls.at(-1)[1].p_agenda,null);
 plan={...plan,plan_format:'CUSTOM'};await api.readWorkspace(club);await api.readLeaguePlan(season);await assert.rejects(api.createWorkspaceItem('league-plan',input),/PLAN_FORMAT_NOT_SUPPORTED/);
});

'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {create,PROJECT}=require('../assets/supabase/client.js');
const club='35100000-0000-4000-8000-000000000001',season='35100000-0000-4000-8000-000000000005',player='35100000-0000-4000-8000-000000000006';
const url='http://127.0.0.1/app.html';
test('season creation, scoped enrollment and lifecycle',async()=>{
 const calls=[];let exists=false,rev=0,open=true,entry=false;
 function data(){return {contract:'GASBOLA_WORKSPACE_READ_V1',userId:'owner',profile:null,clubs:[{id:club,status:'APPROVED',role:'OWNER',member_status:'APPROVED'}],selectedClubId:club,players:[{id:player,status:'APPROVED',revision:0}],agendas:[],seasons:exists?[{id:season,revision:rev,registration_open:open,capacity:14,archived_at:null,cancelled_at:null}]:[],competitions:[],teams:[],fixtures:[],writeEnabled:false,demoEnabled:false,paymentEnabled:false}}
 const mock={};
 mock.auth={getUser:async()=>({data:{user:{id:'owner'}}})};
 mock.from=table=>{
  assert.equal(table,'season_entries');const filters={};
  const q={select:()=>q,eq(k,v){filters[k]=v;return q},order:()=>q,limit(){assert.deepEqual(filters,{club_id:club,season_id:season});return Promise.resolve({data:entry?[{season_id:season,player_id:player,position:'FW',entry_order:1,status:'ACTIVE'}]:[]})}};
  return q;
 };
 mock.rpc=async(name,args)=>{
  calls.push([name,args]);
  if(name==='get_workspace_read_snapshot')return {data:data()};
  if(name==='save_club_season')exists=true;
  if(name==='manage_club_season_entry'){rev++;entry=true}
  if(name==='set_club_season_state'){rev++;open=false}
  return {data:{ok:true}};
 };
 const api=create({sdk:{createClient:()=>mock},config:{enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:url,migrationReadOnly:true,workspaceReadOnly:true,workspaceWriteCandidate:true},url,storage:{},randomUUID:()=>season});
 await api.readWorkspace(club);
 const input={name:'Liga',start:'2027-01-01',end:'2027-01-31',capacity:14,open:true,gk:2};
 await assert.rejects(api.createWorkspaceItem('season',{...input,start:'2027-02-30'}),/INVALID_INPUT/);
 await api.createWorkspaceItem('season',input);assert.equal(calls.at(-1)[0],'save_club_season');assert.equal(calls.at(-1)[1].p_revision,-1);assert.equal(calls.at(-1)[1].p_gk,2);
 await api.readWorkspace(club);await assert.rejects(api.createWorkspaceItem('season-entry',{season,player,reason:'Peserta klub'}),/INVALID_INPUT/);
 await api.readSeasonEntries(season);await api.createWorkspaceItem('season-entry',{season,player,reason:'Peserta klub'});assert.equal(calls.at(-1)[1].p_revision,0);
 await api.readWorkspace(club);await api.readSeasonEntries(season);await assert.rejects(api.createWorkspaceItem('season-entry',{season,player,reason:'Duplikat'}),/INVALID_INPUT/);
 await api.createWorkspaceItem('season-state',{season,action:'CLOSE'});assert.equal(calls.at(-1)[1].p_revision,1);
});

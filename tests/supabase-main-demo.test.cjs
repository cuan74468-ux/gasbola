'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {create,PROJECT}=require('../assets/supabase/client.js');
test('demo snapshot is separate from regular mutation context and rejects unsafe flags',async()=>{
 const club='35310000-0000-4000-8000-000000000001',url='http://127.0.0.1/app.html';let available=true,writeEnabled=false,userId='owner';
 const mock={auth:{getUser:async()=>({data:{user:{id:'owner'}}})},rpc:async(n,args)=>{
 if(n==='get_workspace_read_snapshot')return {data:{contract:'GASBOLA_WORKSPACE_READ_V1',userId:'owner',profile:null,clubs:[],selectedClubId:null,players:[],agendas:[],seasons:[],competitions:[],teams:[],fixtures:[],writeEnabled:false,demoEnabled:false,paymentEnabled:false}};
 assert.equal(n,'get_migrated_demo_snapshot');assert.deepEqual(args,{});return {data:{contract:'GASBOLA_DEMO_READ_V1',userId,available,writeEnabled,paymentEnabled:false,club:{id:club,status:'APPROVED',name:'Demo'},profile:null,players:[],agendas:[],seasons:[],competitions:[],teams:[],fixtures:[],paymentChoice:'DANA'}}}};
 const api=create({sdk:{createClient:()=>mock},config:{enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:url,migrationReadOnly:true,workspaceReadOnly:true,workspaceWriteCandidate:true},url,storage:{}});
 await assert.rejects(api.readMigratedDemo(),/FORBIDDEN/);await api.readWorkspace(null);
 assert.equal((await api.readMigratedDemo()).club.id,club);
 await assert.rejects(api.createWorkspaceItem('player',{name:'X',position:'FW'}),/FORBIDDEN|WORKSPACE/);
 available=false;assert.deepEqual(await api.readMigratedDemo(),{available:false});
 available=true;writeEnabled=true;await assert.rejects(api.readMigratedDemo(),/INVALID_WORKSPACE_RESPONSE/);
 writeEnabled=false;userId='other';await assert.rejects(api.readMigratedDemo(),/INVALID_WORKSPACE_RESPONSE/);
});

'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {create,PROJECT}=require('../assets/supabase/client.js');
test('migrated setup read-only pending owner scope rejects activated draft',async()=>{
 const club='35110000-0000-4000-8000-000000000001',url='http://127.0.0.1/app.html',calls=[];
 let role='OWNER',enabled=false;
 const mock={auth:{getUser:async()=>({data:{user:{id:'owner'}}})},rpc:async(name,args)=>{
 calls.push([name,args]);if(name==='get_workspace_read_snapshot')return {data:{contract:'GASBOLA_WORKSPACE_READ_V1',userId:'owner',profile:null,clubs:[{id:club,status:'PENDING',role,member_status:'PENDING'}],selectedClubId:club,players:[],agendas:[],seasons:[],competitions:[],teams:[],fixtures:[],writeEnabled:false,demoEnabled:false,paymentEnabled:false}};
 return {data:{clubId:club,hasDraft:true,privateSetup:true,sourceRevision:46,paymentChoice:'DANA',offers:[{category:'MABAR',title:'Draft',price:10000}],readOnly:true,paymentEnabled:enabled}};
 }};
 const api=create({sdk:{createClient:()=>mock},config:{enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:url,migrationReadOnly:true,workspaceReadOnly:true,workspaceWriteCandidate:false},url,storage:{}});
 await assert.rejects(api.readMigratedSetup(),/FORBIDDEN/);
 await api.readWorkspace(club);const r=await api.readMigratedSetup();assert.equal(r.offers[0].price,10000);assert.equal(r.privateSetup,true);assert.equal(r.paymentEnabled,false);assert.deepEqual(calls.at(-1),['get_migrated_club_setup',{p_club:club}]);
 enabled=true;await assert.rejects(api.readMigratedSetup(),/INVALID_WORKSPACE_RESPONSE/);
 role='MEMBER';await api.readWorkspace(club);await assert.rejects(api.readMigratedSetup(),/FORBIDDEN/);
});

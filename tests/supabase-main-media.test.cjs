'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {create,PROJECT}=require('../assets/supabase/client.js');
test('migrated media only downloads exact server-authorized objects in current workspace',async()=>{
 const club='35210000-0000-4000-8000-000000000001',url='http://127.0.0.1/app.html',name='legacy-regular-'+'a'.repeat(64)+'.jpg';let exposed=true,downloaded=0,other=false;
 const mock={auth:{getUser:async()=>({data:{user:{id:'owner'}}})},rpc:async(n,args)=>{if(n==='get_workspace_read_snapshot')return {data:{contract:'GASBOLA_WORKSPACE_READ_V1',userId:'owner',profile:null,clubs:[{id:club,status:'APPROVED',role:'OWNER',member_status:'APPROVED'}],selectedClubId:club,players:[],agendas:[],seasons:[],competitions:[],teams:[],fixtures:[],writeEnabled:false,demoEnabled:false,paymentEnabled:false}};
 assert.equal(n,'get_migrated_media');assert.equal(args.p_club,club);return {data:exposed?[{kind:'CLUB',objectName:name,clubId:other?'35210000-0000-4000-8000-000000000002':club,seasonId:null,teamSlot:null}]:[]}},storage:{from(bucket){assert.equal(bucket,'gasbola-media');return {download:async(path)=>{assert.equal(path,name);downloaded++;return {data:{type:'image/jpeg',size:100}}}}}}};
 const api=create({sdk:{createClient:()=>mock},config:{enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:url,migrationReadOnly:true,workspaceReadOnly:true},url,storage:{}});
 await assert.rejects(api.readMigratedMedia(),/FORBIDDEN/);await api.readWorkspace(club);
 assert.equal((await api.readMigratedMedia()).length,1);await api.downloadMigratedMedia(name);assert.equal(downloaded,1);
 await assert.rejects(api.downloadMigratedMedia('brand-app-icon.jpg'),/INVALID_INPUT/);
 exposed=false;await assert.rejects(api.downloadMigratedMedia(name),/FORBIDDEN/);
 exposed=true;other=true;await assert.rejects(api.readMigratedMedia(),/INVALID_WORKSPACE_RESPONSE/);assert.equal(downloaded,1);
});
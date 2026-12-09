'use strict';
const test=require('node:test'),a=require('node:assert/strict'),{create,PROJECT}=require('../assets/supabase/client.js');
const uuid=n=>'35800000-0000-4000-8000-'+String(n).padStart(12,'0'),user=uuid(1),club=uuid(2),other=uuid(3);
const initial={payment:'UNDECIDED',offers:[]},draft={payment:'DANA',offers:[{category:'MABAR',title:'Main bersama',price:25000}]};
function harness({enabled=true,writable=true,demo=false,role='OWNER',status='APPROVED'}={}){
 let actor=user,row={revision:0,draft:initial},bad=false,offline=false,commercial={revision:0,records:{}};const calls=[];
 const snap={contract:'GASBOLA_ORIGINAL_ROWS_V1',userId:user,readOnly:true,demo,clubs:[{id:club,role,status,member_status:status,membership_id:uuid(4),demo}],profile:null,players:[],agendas:[],seasons:[],attendance:[]};
 const reply=()=>({contract:'GASBOLA_BUSINESS_DRAFT_V1',clubId:club,revision:row.revision,draft:row.draft,paymentEnabled:false});
 const commercialReply=()=>({contract:'GASBOLA_COMMERCIAL_DETAILS_V1',clubId:club,baseRevision:row.revision,revision:commercial.revision,records:structuredClone(commercial.records),draftOnly:true,paymentEnabled:false});
 const api=create({sdk:{createClient(){return {auth:{getUser:async()=>({data:{user:{id:actor,is_anonymous:false}}})},rpc:async(name,args)=>{calls.push([name,args]);if(name==='get_original_workspace_rows')return {data:structuredClone(snap)};if(name==='get_club_business_draft')return {data:reply()};if(name==='get_club_commercial_details')return {data:commercialReply()};if(name==='save_club_commercial_details'){if(args.p_base_revision!==row.revision||args.p_revision!==commercial.revision)return {error:{code:'40001'}};const o=row.draft.offers.find(o=>o.category===args.p_category);commercial.records[args.p_category]={baseRevision:row.revision,offerTitle:o.title,offerPrice:o.price,details:args.p_details,provenance:'OWNER_RECORDED_DRAFT',recordedAt:'2026-12-09T06:00:00Z'};commercial.revision++;if(offline)throw Error('offline');return {data:bad?{...commercialReply(),paymentEnabled:true}:commercialReply()}}if(name==='save_club_business_draft'){if(args.p_revision!==row.revision)return {error:{code:'40001'}};row={revision:row.revision+1,draft:args.p_draft};if(offline)throw Error('offline');return {data:bad?{...reply(),paymentEnabled:true}:reply()}}throw Error('unexpected RPC '+name)}}}},config:{enabled:true,projectUrl:PROJECT,publishableKey:'sb_publishable_TEST_ONLY',redirectTo:'http://127.0.0.1/app.html',migrationReadOnly:true,workspaceReadOnly:true,originalReadOnly:true,originalWriteCandidate:writable,originalBusinessDraftCandidate:enabled},url:'http://127.0.0.1/app.html',storage:{}});
 return {api,calls,actor:x=>actor=x,bad:()=>bad=true,offline:()=>offline=true,external:()=>row={revision:row.revision+1,draft:initial}};
}
test('canonical business draft owner saves by revision and readback without financial RPC',async()=>{
 const h=harness(),v=await h.api.readOriginalWorkspace();a.equal(v.rows.businessDrafts[0].revision,0);
 const saved=await h.api.businessDraftWrite({clubId:club,rev:v.epoch,draft});
 a.equal(saved.revision,1);a.deepEqual(saved.draft,draft);a.deepEqual(h.calls.slice(-2).map(x=>x[0]),['save_club_business_draft','get_club_business_draft']);
 const next=await h.api.readOriginalWorkspace();a.deepEqual(next.rows.businessDrafts[0].draft,draft);a.equal(next.rows.businessDrafts[0].revision,1);
 a.ok(h.calls.every(x=>['get_original_workspace_rows','get_club_business_draft','save_club_business_draft'].includes(x[0])));
 h.external();await a.rejects(h.api.businessDraftWrite({clubId:club,rev:next.epoch,draft}),/STALE/);
});
test('canonical business draft rejects demo, read-only, unapproved, other club and non-owner without save',async()=>{
 for(const cfg of [{enabled:false},{writable:false},{demo:true},{role:'MEMBER'},{status:'PENDING'}]){
  const h=harness(cfg),v=await h.api.readOriginalWorkspace();await a.rejects(h.api.businessDraftWrite({clubId:club,rev:v.epoch,draft}),/FORBIDDEN/);a.equal(h.calls.filter(x=>x[0]==='save_club_business_draft').length,0);
 }
 const h=harness(),v=await h.api.readOriginalWorkspace();
 await a.rejects(h.api.businessDraftWrite({clubId:other,rev:v.epoch,draft}),/FORBIDDEN/);
 await a.rejects(h.api.businessDraftWrite({clubId:club,rev:v.epoch,draft:{...draft,offers:[{...draft.offers[0],price:-1}]}}),/INVALID_INPUT/);
 h.actor(other);await a.rejects(h.api.businessDraftWrite({clubId:club,rev:v.epoch,draft}),/BUSINESS_DRAFT_REFRESH_REQUIRED|WORKSPACE_CHANGED|SESSION_CHANGED/);a.equal(h.calls.filter(x=>x[0]==='save_club_business_draft').length,0);
});
test('uncertain draft write requires a fresh authoritative read, never blind replay',async()=>{
 for(const mode of ['offline','bad']){
 const h=harness(),v=await h.api.readOriginalWorkspace();h[mode]();
 await a.rejects(h.api.businessDraftWrite({clubId:club,rev:v.epoch,draft}),/BUSINESS_DRAFT_REFRESH_REQUIRED/);
 await a.rejects(h.api.businessDraftWrite({clubId:club,rev:v.epoch,draft}),/FORBIDDEN/);
 const next=await h.api.readOriginalWorkspace();a.equal(next.rows.businessDrafts[0].revision,1);a.deepEqual(next.rows.businessDrafts[0].draft,draft);a.equal(h.calls.filter(x=>x[0]==='save_club_business_draft').length,1);
 }
});

test('commercial details use existing owner scope, revision, readback and draft-only receipt',async()=>{
 const h=harness(),v=await h.api.readOriginalWorkspace();await h.api.businessDraftWrite({clubId:club,rev:v.epoch,draft:{payment:'UNDECIDED',offers:[{category:'MERCHANDISE',title:'Jersey klub',price:90000}]}});
 await h.api.readOriginalWorkspace();const d=await h.api.commercialDetails({op:'READ',clubId:club});a.equal(d.baseRevision,1);a.equal(d.revision,0);
 const input={op:'SAVE',clubId:club,baseRevision:1,revision:0,category:'MERCHANDISE',details:{specs:'Jersey',stockRecorded:0,orderMethod:'Hubungi pengurus'}};
 const saved=await h.api.commercialDetails(input);a.equal(saved.revision,1);a.equal(saved.records.MERCHANDISE.details.stockRecorded,0);a.equal(saved.paymentEnabled,false);a.equal(saved.draftOnly,true);
 a.deepEqual(h.calls.slice(-3).map(x=>x[0]),['get_club_commercial_details','save_club_commercial_details','get_club_commercial_details']);
 await a.rejects(h.api.commercialDetails(input),/STALE/);
 await a.rejects(h.api.commercialDetails({...input,revision:1,details:{...input.details,stockRecorded:-1}}),/INVALID_INPUT/);
 await a.rejects(h.api.commercialDetails({...input,revision:1,details:{...input.details,verified:true}}),/INVALID_INPUT/);
 await a.rejects(h.api.commercialDetails({...input,clubId:other}),/FORBIDDEN/);
 h.offline();await a.rejects(h.api.commercialDetails({...input,revision:1}),/COMMERCIAL_REFRESH_REQUIRED/);
 const recovered=await h.api.commercialDetails({op:'READ',clubId:club});a.equal(recovered.revision,2);
 for(const cfg of [{demo:true},{role:'MEMBER'},{status:'PENDING'},{writable:false}]){const x=harness(cfg);await x.api.readOriginalWorkspace();await a.rejects(x.api.commercialDetails({op:'READ',clubId:club}),/FORBIDDEN/)}
});

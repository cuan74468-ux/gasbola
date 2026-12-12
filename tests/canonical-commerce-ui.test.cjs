'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('assets/v043b/pilot.js','utf8');
const code=source.slice(source.indexOf('function canonicalCommerceAvailable'),source.indexOf('async function canonicalCommercePanel'));
test('canonical commerce link is gated by real membership and explicit opt-in',()=>{
 const run=(flag,demo=false,status='APPROVED',originalMode=true)=>vm.runInNewContext(code+'\ncanonicalCommerceAvailable()',{
 originalMode,state:{demo},dashboardWritable:()=>true,cid:'club',club:()=>({status:'APPROVED'}),mine:()=>({status}),window:{GASBOLA_SUPABASE_PREVIEW:{originalCommerceCandidate:flag},GasbolaOriginalEntry:{commerce(){}}}});
 a.equal(run(false),false);a.equal(run(true),true);a.equal(run(true,true),false);a.equal(run(true,false,'INACTIVE'),false);a.equal(run(true,false,'APPROVED',false),false);
});
test('commerce commands persist exact request before sending and only clear after verified receipt',()=>{
 const s=fs.readFileSync('assets/supabase/client.js','utf8'),part=s.slice(s.indexOf(' async function commerce(input)'),s.indexOf(' async function commercialDetails(input)'));
 a.match(part,/if\(retry\)\{if\(!previous\).*input=previous\}/);
 a.match(part,/else if\(previous\)throw Error\('COMMERCE_RECOVERY_REQUIRED'\)/);
 a.ok(part.indexOf('if(!retry)putMarker(input)')<part.indexOf("await call('manage_club_commerce'"));
 a.ok(part.indexOf('commerceCommandReceipt(d,club,input)')<part.indexOf('clearMarker(input)'));
 a.match(source,/case 'canonicalCommerceOpen':canonicalCommercePanel/);
});

test('recovery inquiry and abandonment validate terminal receipt before removing browser marker',()=>{
 const s=fs.readFileSync('assets/supabase/client.js','utf8');
 const code=s.slice(s.indexOf(' function commerceRecoveryReceipt('),s.indexOf(' async function commerce(input)'));
 const m={requestId:'request'};
 const d={contract:'GASBOLA_COMMERCE_RECOVERY_V1',clubId:'club',requestId:'request',paymentEnabled:false,state:'ABSENT',receipt:null};
 const run=(value,abandon=false)=>vm.runInNewContext(code+'\ncommerceRecoveryReceipt(d,"club",m,abandon)',{d:value,m,abandon,commerceCommandReceipt:(r)=>{if(r?.valid!==true)throw Error('INVALID_COMMERCE_RESPONSE')}});
 a.equal(run(d).state,'ABSENT');a.throws(()=>run(d,true),/INVALID_COMMERCE_RESPONSE/);
 a.equal(run({...d,state:'ABANDONED'},true).state,'ABANDONED');
 a.equal(run({...d,state:'COMMITTED',receipt:{valid:true}},true).state,'COMMITTED');
 for(const x of [{...d,requestId:'wrong'},{...d,paymentEnabled:true},{...d,state:'COMMITTED',receipt:{}},{...d,state:'ABANDONED',receipt:{}}])a.throws(()=>run(x),/INVALID_COMMERCE_RESPONSE/);
 a.match(s,/if\(result.state!=='ABSENT'\)clearMarker\(m\)/);
});

test('settlement controls respect role, payment, fulfillment and cancellation',()=>{
 const code=source.slice(source.indexOf('function canonicalCommerceSettlementActions'),source.indexOf('async function canonicalCommercePanel'));
 const q={id:'order',amount:25000,status:'UNPAID',settlement_state:'NONE',fulfilled_at:null,created_at:'2026-12-12T00:00:00Z'};
 const run=(order,role,manage)=>JSON.parse(JSON.stringify(vm.runInNewContext(code+'\ncanonicalCommerceSettlementActions(q,role,manage)',{q:order,role,manage})));
 a.deepEqual(run(q,'OWNER',true),{link:true,fulfill:false});
 a.deepEqual(run({...q,settlement_state:'RECORDED'},'TREASURER',true),{link:false,fulfill:true});
 a.deepEqual(run({...q,amount:0,status:'NO_PAYMENT_REQUIRED'},'OWNER',true),{link:false,fulfill:true});
 a.deepEqual(run({...q,settlement_state:'REVERSED',fulfilled_at:'2026-12-12'},'OWNER',true),{link:true,fulfill:false});
 for(const [x,role,manage] of [[q,'MEMBER',true],[q,'OWNER',false],[{...q,status:'CANCELLED'},'OWNER',true]])a.deepEqual(run(x,role,manage),{link:false,fulfill:false});
 const entry={id:'entry',title:'Commerce order',type:'IN',entryKind:'MANUAL_INCOME',amount:25000,at:'2026-12-12T01:00:00Z'};
 const candidates=cash=>Array.from(vm.runInNewContext(code+'\ncanonicalCommerceReceiptCandidates(q,cash)',{q,cash}),e=>e.id);
 a.deepEqual(candidates([entry]),['entry']);
 for(const cash of [[{...entry,amount:1}],[{...entry,at:'2026-12-11'}],[{...entry,dueId:'due'}],[entry,{...entry,id:'second'}],[entry,{id:'reverse',reversalOf:'entry'}],[{...entry,title:'Commerce other'}]])a.deepEqual(candidates(cash),[]);
 a.match(source,/command\('LINK_RECEIPT',q.id,q.revision,\{entryId:entry.id\}\)/);
 a.match(source,/command\('FULFILL',q.id,q.revision,\{note:p.note.trim\(\)\}\)/);
});

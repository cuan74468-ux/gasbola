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
 a.equal(run(d).state,'ABSENT');a.equal(run({...d,state:'PENDING'}).state,'PENDING');a.throws(()=>run({...d,state:'PENDING'},true),/INVALID_COMMERCE_RESPONSE/);a.throws(()=>run(d,true),/INVALID_COMMERCE_RESPONSE/);
 a.equal(run({...d,state:'ABANDONED'},true).state,'ABANDONED');
 a.equal(run({...d,state:'COMMITTED',receipt:{valid:true}},true).state,'COMMITTED');
 for(const x of [{...d,requestId:'wrong'},{...d,paymentEnabled:true},{...d,state:'COMMITTED',receipt:{}},{...d,state:'ABANDONED',receipt:{}}])a.throws(()=>run(x),/INVALID_COMMERCE_RESPONSE/);
 a.match(s,/if\(!\['ABSENT','PENDING'\]\.includes\(result.state\)\)clearMarker\(m\)/);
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
 const panel=source.slice(source.indexOf('async function canonicalCommercePanel'),source.indexOf('function revenueCatalog()'));
 a.doesNotMatch(panel,/scoped\('cash'\)/);
 a.match(panel,/q.receipt_state!=='ELIGIBLE'/);
 a.match(panel,/q.receipt_state==='REVIEW'/);
 a.match(panel,/command\('LINK_RECEIPT',q.id,q.revision,\{entryId:q.receipt_entry_id\}\)/);
 a.match(panel,/if\(!q.cancel_blocked\)button/);
 a.match(panel,/for\(const x of view.summary\)/);
 a.match(source,/command\('FULFILL',q.id,q.revision,\{note:p.note.trim\(\)\}\)/);
});

test('suspended history renders orders through existing read-only navigation, with feature gate and stale-response guard',async()=>{
 const code=source.slice(source.indexOf('function suspendedHistoryAvailable()'),source.indexOf('function profile(){'));
 const nodes=[];
 const make=(tag)=>({tag,children:[],textContent:'',isConnected:true,append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},setAttribute(k,v){this[k]=v},get childElementCount(){return this.children.length}});
 const root=make('div'),dialog={open:true},calls=[],state={demo:false};
 const record={id:'order',offer_title:'Jersey klub',category:'MERCHANDISE',quantity:2,unit_price:5000,amount:10000,status:'CANCELLED',settlement_state:'NONE',created_at:'2026-12-12T00:00:00Z',cancelled_at:'2026-12-12T01:00:00Z',fulfilled_at:null};
 const flatten=n=>[n,...n.children.flatMap(flatten)];
 const flush=()=>new Promise(resolve=>setImmediate(resolve));
 const context=vm.createContext({originalMode:true,state,leaving:false,window:{GASBOLA_SUPABASE_PREVIEW:{originalSuspendedHistoryCandidate:true,originalCommerceCandidate:true},GasbolaOriginalEntry:{async suspendedHistory(input){calls.push(input);return {clubId:'club',name:'Klub',financeScope:'CLUB',rows:input.op==='list'?[{id:'club',name:'Klub',role:'OWNER'}]:input.section==='commerce'?[record]:[],limit:20,total:input.op==='list'||input.section==='commerce'?1:0}}}},document:{createElement:make},openPanel(){},$:id=>id==='dialog'?dialog:root,roles:{OWNER:'Pemilik'}});
 vm.runInContext(code+'\nsuspendedHistoryPanel()',context);await flush();
 flatten(root).find(n=>n.textContent==='Lihat histori').onclick();await flush();
 flatten(root).find(n=>n.textContent==='Pesanan & layanan').onclick();await flush();
 const labels=flatten(root).map(n=>n.textContent);
 a.ok(labels.includes('Jersey klub'));a.ok(labels.some(x=>x.includes('Dibatalkan')));a.ok(labels.some(x=>x.includes('Pesanan ditutup')));
 a.equal(calls.at(-1).section,'commerce');
 a.ok(!flatten(root).some(n=>n.tag==='button'&&/bayar|hapus|edit|simpan|ubah/i.test(n.textContent)));
 context.window.GASBOLA_SUPABASE_PREVIEW.originalCommerceCandidate=false;
 vm.runInContext('suspendedHistoryPanel()',context);await flush();flatten(root).find(n=>n.textContent==='Lihat histori').onclick();await flush();
 a.ok(!flatten(root).some(n=>n.textContent==='Pesanan & layanan'));
});

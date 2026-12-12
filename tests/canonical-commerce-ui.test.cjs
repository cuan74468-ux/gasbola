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

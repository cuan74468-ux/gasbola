'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
test('commerce remains off; cleanup and suspended history require independent flags',()=>{
 const window={};vm.runInNewContext(read('assets/supabase/preview-config.js'),{window});const c=window.GASBOLA_SUPABASE_PREVIEW;
 for(const k of ['originalCommerceCandidate','originalPlatformClubLifecycleCandidate','originalSuspendedHistoryCandidate','originalClubGalleryCandidate','originalPublicClubCandidate','originalAICustomerTextCandidate','originalAICustomerMediaCandidate','originalAIPlayerPhotoCandidate','originalAIJerseyPilotCandidate'])a.equal(c[k],false,k);
 const cl=read('assets/supabase/client.js');a.match(cl,/input\.op==='commerceCleanup'&&\(config\.originalPlatformClubLifecycleCandidate!==true\|\|config\.originalCommerceCandidate!==true\)/);a.match(cl,/input\?\.section==='commerce'&&config\.originalCommerceCandidate!==true/);
 const platform=read('assets/brand/platform-control.js');a.match(platform,/p\.status==='APPROVED'&&p\.obligations\.commercePendingRequests>0/);a.match(platform,/Pesanan dan kas yang sudah tercatat tidak berubah/);
});
test('commerce transport denies off flag before network or receipt storage',async()=>{
 const s=read('assets/supabase/client.js'),i=s.indexOf(' async function commerce(input)'),j=s.indexOf(' async function commercialDetails(input)',i);
 const actor='11111111-1111-4111-8111-111111111111',club='22222222-2222-4222-8222-222222222222',member='33333333-3333-4333-8333-333333333333';
 let calls=0;const config={originalReadOnly:true,originalWriteCandidate:true,originalCommerceCandidate:false};
 const ctx=vm.createContext({identityOnly:true,config,originalScope:{userId:actor,demo:false,rows:{clubs:[{id:club,demo:false,status:'APPROVED',member_status:'APPROVED',membership_id:member,role:'OWNER'}]}},uuid:v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v),guarded:async()=>{calls++;throw Error('UNEXPECTED_NETWORK')},recoveryStorage:{getItem(){calls++;throw Error('UNEXPECTED_STORAGE')}}});
 vm.runInContext(s.slice(i,j)+'\nthis.call=commerce;',ctx);
 for(const op of ['READ','REPORT','RECEIPTS','PENDING','COMMAND','RETRY','CHECK','ABANDON'])await a.rejects(()=>ctx.call({op,clubId:club}),/FORBIDDEN/);a.equal(calls,0);
});

'use strict';
const a=require('node:assert/strict');
// Reuse the isolated platform fixture. No connection to Supabase, provider, or user accounts.
module.exports=async function verifyCustomerCredit(page){
 const actor='19600000-0000-4000-8000-000000000001',target='19600000-0000-4000-8000-000000000002';
 const btn=name=>page.locator('#dialog').getByRole('button',{name,exact:true});
 a.equal(await btn('Hak akses AI pelanggan').count(),0);
 await page.evaluate(({actor,target})=>{
  const original=window.GasbolaOriginalEntry.aiProduction,config=window.GASBOLA_SUPABASE_PREVIEW;
  window.restoreCreditFixture=()=>{window.GASBOLA_SUPABASE_PREVIEW=config;window.GasbolaOriginalEntry.aiProduction=original};
  window.GASBOLA_SUPABASE_PREVIEW={...config,originalAIEntitlementAdminCandidate:true,originalAICustomerCreditAdminCandidate:true};
  window.creditWrites=0;
  let receipt=null;
  const account={id:target,name:'Pelanggan uji'};
  const skills=['identity.bio','identity.playerBio','identity.brandGuide','recruitment.onboarding','agenda.training','sponsor.proposal','sponsor.outreach','media.caption','development.plan']
    .map(task=>({task,enabled:false,creditUnits:null,revision:0}));
  const base={actor,policyEnabled:false,paymentsEnabled:false};
  window.GasbolaOriginalEntry.aiProduction=async body=>{
   if(body.op==='creditRead')return original(body);
   if(body.op==='entitlementAdminRead'&&body.search==='uji')return {...base,contract:'GASBOLA_AI_ENTITLEMENT_SEARCH_V1',accounts:[account]};
   if(body.target!==target)throw Error('Unexpected credit target');
   const balance={available:receipt?25:0,held:0,spent:0};
   if(body.op==='entitlementAdminRead')return {...base,...balance,account,skills,contract:'GASBOLA_AI_ENTITLEMENT_ADMIN_V1'};
   if(body.op==='customerCreditAdminRead')return {...base,target,contract:'GASBOLA_CUSTOMER_CREDIT_ADMIN_V1',
    cashValue:false,enabled:true,balance,history:[],receipt:receipt?.requestId===body.requestId?receipt:null};
   if(body.op==='customerCreditAdminGrant'){
    window.creditWrites++;
    if(body.units!==25||body.reason!=='program pemain'||body.confirmed!==true||body.balance.available!==0)throw Error('Invalid grant');
    receipt={...base,target,contract:'GASBOLA_CUSTOMER_CREDIT_GRANT_V1',requestId:body.requestId,units:25,
     cashValue:false,available:25,held:0,spent:0};
    throw Error('Lost response after commit');
   }
   throw Error('Unexpected operation');
  };
 },{actor,target});
 const open=async()=>{await page.getByRole('button',{name:'Kredit promosi',exact:true}).click();await btn('Hak akses AI pelanggan').click()};
 await open();
 const panel=page.locator('#gbEntitlementAdmin'),credit=panel.locator('.gb-customer-credit');
 await panel.getByLabel(/Cari nama profil/).fill('uji');await btn('Cari akun').click();
 await btn('Pelanggan uji · 00000002').click();await btn('Tinjau kredit promosi').click();
 await credit.getByText('Tambah kredit promosi',{exact:true}).click();
 const units=credit.getByLabel(/Jumlah kredit/),reason=credit.getByLabel(/Alasan alokasi/),check=credit.getByRole('checkbox');
 await units.fill('1001');await reason.fill('program');a.ok(await check.isDisabled());
 await units.fill('25');await check.check();await reason.fill('program pemain');
 a.ok(await btn('Konfirmasi alokasi').isDisabled());await check.check();
 for(const width of [320,390,768,1280]){
  await page.setViewportSize({width,height:850});
  a.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1));
 }
 await btn('Konfirmasi alokasi').click();await btn('Periksa jurnal kredit').click();
 await credit.getByText(/25 kredit promosi tercatat/).waitFor();
 a.match(await panel.innerText(),/Kredit tersedia 25/);
 a.equal(await page.evaluate(()=>window.creditWrites),1);
 await page.evaluate(()=>window.restoreCreditFixture());
 await page.getByRole('button',{name:'Kredit promosi',exact:true}).click();
 await page.locator('#dialog').getByRole('heading',{name:'Kredit promosi AI',exact:true}).waitFor();
 console.log('CUSTOMER_CREDIT_BROWSER_RECOVERY_PASS');
};

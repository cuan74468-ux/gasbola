'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
// Explicit historical transport fixture: production never enables these routes.
// Keep its positive regression independent of the canonical journal feature flags.
const legacyPreviewConfig=JSON.stringify({enabled:true,projectUrl:'https://vtguqdxzexxztocspakr.supabase.co',publishableKey:'sb_publishable_TEST_ONLY',migrationReadOnly:true,workspaceEntry:true,authEntry:true,originalServerRecoveryCandidate:false});

// Real app shell and adapter. Only the upstream service and club data are simulated.
function installSportsService(role){
 const id=n=>'10100000-0000-4000-8000-'+String(n).padStart(12,'0');
 const club={id:id(1),name:'Klub uji',status:'APPROVED',member_status:'APPROVED',role,sport:'FUTSAL'};
 const plan={id:id(2),kind:'INTERNAL_MATCH',status:'OPEN',venue:'Latihan taktik',capacity:12,revision:1,plan_teams:2,plan_match_count:1,plan_duration_minutes:20,plan_format:'FRIENDLY',plan_legs:1,team_preparation:{playersPerTeam:5,teams:[{label:'Merah',color:'#a90000'},{label:'Putih',color:'#eeeeee'}]}};
 const agenda={id:id(3),kind:'INTERNAL_MATCH',status:'CLOSED',revision:5,venue:'Lapangan final'};
 const comp={id:id(4),name:'Liga uji',agenda_id:agenda.id,revision:1};
 const teams=['Merah','Putih'].map((label,i)=>({id:id(5+i),label,competition_id:comp.id}));
 const pool=['Satu','Dua','Tiga'].map((name,i)=>({id:id(8+i),display_name:name,position:'FW',team_id:teams[i===2?1:0].id}));
 const match={id:id(7),competition_id:comp.id,revision:0,status:role==='MEMBER'?'FINISHED':'SCHEDULED',home_team_id:teams[0].id,away_team_id:teams[1].id,starts_at:'2027-01-01T10:00:00Z',home_score:0,away_score:0,clock_end_at:null,clock_remaining_ms:1200000};
 const events=[],drafts=[],writes=[];window.sportsWrites=writes;
 const snapshot=()=>({contract:'GASBOLA_WORKSPACE_READ_V1',userId:'test',profile:null,clubs:[club],selectedClubId:club.id,agendas:[plan,agenda],players:[],seasons:[],competitions:[comp],teams,fixtures:[match],writeEnabled:false,demoEnabled:false,paymentEnabled:false});
 const sdk={
  auth:{getUser:async()=>({data:{user:{id:'test'}}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},
  from(table){
   const filters={},rows={club_agendas:[plan,agenda],formation_drafts:drafts,agenda_attendance:[],agenda_guests:[],match_fixtures:[match],club_competitions:[comp],match_events:events,competition_participants:pool,fixture_participants:pool.map(p=>({participant_id:p.id,fixture_id:match.id}))};
   const get=()=>{if(filters.club_id!==club.id||!rows[table])throw Error('Unexpected read');return rows[table].filter(x=>Object.entries(filters).every(([k,v])=>k==='club_id'||(k==='competition_id'&&['competition_participants','match_events','fixture_participants'].includes(table)?v===comp.id:x[k]===v)))};
   return {select(){return this},eq(k,v){filters[k]=v;return this},order(){return this},single:async()=>({data:structuredClone(get()[0])}),limit:async n=>({data:structuredClone(get().slice(0,n))})};
  },
  async rpc(name,args){
   if(name==='get_workspace_read_snapshot')return {data:structuredClone(snapshot())};
   if(args.p_club!==club.id)throw Error('Unexpected club');
   if(name==='club_competition_standings'){
    const scores=[match.home_score,match.away_score];
    const standings=teams.map((t,i)=>{
     const gf=scores[i],ga=scores[1-i];
     return {team_id:t.id,team_label:t.label,played:1,won:Number(gf>ga),drawn:Number(gf===ga),lost:Number(gf<ga),points:gf>ga?3:Number(gf===ga),goals_for:gf,goals_against:ga,goal_difference:gf-ga};
    }).sort((a,b)=>b.points-a.points);
    return {data:standings.map((team,i)=>({...team,ranking:i+1}))};
   }
   if(name==='club_player_statistics')return {data:pool.map(p=>({identity_id:p.id,display_name:p.display_name,played:1,wins:Number(match.away_score>0&&p.team_id===teams[1].id),draws:Number(match.home_score===match.away_score),losses:Number(match.away_score>0&&p.team_id===teams[0].id),goals:events.filter(e=>e.participant_id===p.id).length,assists:events.filter(e=>e.assist_participant_id===p.id).length,saves:0,own_goals:0,clean_sheets:0,motm:0}))};
   if(role==='MEMBER')throw Error('Member write');
   writes.push([name,args]);
   if(name==='manage_club_formation_draft'){
    drafts.splice(0,drafts.length,{agenda_id:plan.id,team_slot:args.p_slot,revision:0,points:args.p_points});plan.revision++;
   }else if(name==='manage_club_matchday'){
    if(args.p_revision!==match.revision)return {error:{code:'40001'}};
    let e=events.find(x=>x.id===args.p_event);
    if(args.p_action==='ADD'){if(e)throw Error('Duplicate event');e={id:args.p_event,fixture_id:match.id,event_order:1};events.push(e)}
    if(!e||!['ADD','EDIT'].includes(args.p_action))throw Error('Wrong event');
    Object.assign(e,{participant_id:args.p_participant,assist_participant_id:args.p_assist,event_type:args.p_kind,minute:args.p_minute??0});
    match.home_score=events.filter(x=>x.participant_id!==pool[2].id).length;match.away_score=events.length-match.home_score;match.revision++;comp.revision++;
   }else if(name==='finalize_club_match'){match.status='FINISHED';match.revision++;comp.revision++}
   else throw Error('Unexpected operation '+name);
   return {data:{ok:true}};
  }
 };
 window.supabase={createClient:()=>sdk};
}
module.exports=async function checkAgendaMatch(browser,base){
 for(const role of ['OWNER','MEMBER']){
  const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(7000);const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.route('https://script.google.com/**',r=>{errors.push('Unexpected GAS');return r.abort()});
  await page.route('**/assets/supabase/preview-config.js*',r=>r.fulfill({contentType:'application/javascript',body:'window.GASBOLA_SUPABASE_PREVIEW='+legacyPreviewConfig}));
  await page.route('**/assets/supabase/app-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.GASBOLA_APP_BACKEND={mode:'supabase-uat'}"}));
  await page.addInitScript(installSportsService,role);
  await page.goto(base+'/app.html#schedule');const screen=page.locator('#screen');
  if(role==='OWNER'){
   await screen.getByRole('button',{name:'Bagi tim dan atur laga'}).click();
   await screen.getByText('Papan formasi',{exact:true}).click();
   await screen.getByRole('button',{name:'Muat papan formasi'}).click();
   const pitch=screen.locator('.gb-supa-pitch'),dot=pitch.getByRole('button',{name:/^Posisi 1,/});
   await pitch.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));const p=await pitch.boundingBox(),d=await dot.boundingBox();
   assert.ok(p.width>=200,'formation board must be large enough to drag on a phone');
   const cdp=await page.context().newCDPSession(page);
   for(const [type,points] of [['touchStart',[{x:d.x+d.width/2,y:d.y+d.height/2}]],['touchMove',[{x:p.x+p.width*.4,y:p.y+p.height*.6}]],['touchEnd',[]]]){
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
   }
   assert.match(await dot.getAttribute('aria-label'),/X 40, Y 60/);await dot.press('ArrowRight');
   await screen.getByRole('button',{name:'Simpan formasi'}).click();
   await screen.getByText('Kontrol pertandingan',{exact:true}).click();
   await screen.getByRole('button',{name:'Muat pertandingan',exact:true}).click();
   await screen.getByRole('button',{name:'+ Aktivitas Merah',exact:true}).click();
   const form=screen.locator('form').filter({has:page.getByRole('button',{name:'Catat kejadian'})});
   await form.waitFor();
   assert.deepEqual(await form.getByLabel('Pemain',{exact:true}).locator('option').allTextContents(),['Pilih pemain','Satu · Merah','Dua · Merah']);
   await form.getByLabel('Pemain',{exact:true}).selectOption({label:'Satu · Merah'});
   await form.getByLabel('Assist',{exact:true}).selectOption({label:'Dua · Merah'});
   await form.getByRole('button',{name:'Catat kejadian'}).click();
   await screen.getByRole('heading',{name:'Merah 1 – 0 Putih'}).waitFor();
   await screen.locator('summary').filter({hasText:'Koreksi kejadian'}).click();
   const edit=screen.locator('form').filter({has:page.getByRole('button',{name:'Simpan koreksi'})});
   await edit.getByLabel('Tim pemain').selectOption({label:'Putih'});
   await edit.getByLabel('Pemain',{exact:true}).selectOption({label:'Tiga · Putih'});assert.equal(await edit.getByLabel('Assist').inputValue(),'');
   await edit.getByLabel('Alasan koreksi').fill('Koreksi tim pencetak');
   await edit.getByRole('button',{name:'Simpan koreksi'}).click();
   await screen.getByRole('heading',{name:'Merah 0 – 1 Putih'}).waitFor();
   await screen.locator('summary').filter({hasText:'Finalisasi hasil'}).click();
   await screen.getByLabel('Satu · Merah',{exact:true}).check();await screen.getByLabel('Tiga · Putih',{exact:true}).check();
   page.once('dialog',dialog=>dialog.accept());await screen.getByRole('button',{name:'Finalisasi skor'}).click();
   const writes=await page.evaluate(()=>window.sportsWrites);
   assert.deepEqual(writes[0][1].p_points[0],{x:41,y:60});
   const commands=writes.filter(([name])=>name==='manage_club_matchday').map(([,args])=>args);
   assert.deepEqual(commands.map(a=>a.p_action),['ADD','EDIT']);assert.equal(commands[0].p_event,commands[1].p_event);assert.equal(commands[1].p_assist,null);
  }
  await screen.getByRole('button',{name:'Klasemen dan statistik · Liga uji'}).click();await screen.getByText(role==='OWNER'?/1 gol masuk · 0 kebobolan/:/0 gol masuk · 0 kebobolan/).first().waitFor();
  await screen.getByText(/0 penyelamatan · 0 gol bunuh diri/).first().waitFor();
  await screen.getByRole('button',{name:'Pratinjau rekap hasil'}).click();
  const preview=await screen.locator('.gb-supa-recap').innerText();assert.ok(preview.includes(role==='OWNER'?'Merah 0 – 1 Putih':'Merah 0 – 0 Putih'));
  const downloaded=page.waitForEvent('download');await screen.getByRole('link',{name:'Unduh rekap (.txt)'}).click();
  const file=await downloaded;assert.equal((await fs.readFile(await file.path(),'utf8')).trimEnd(),preview);
  if(role==='MEMBER'){assert.equal(await screen.getByText('Kontrol pertandingan',{exact:true}).count(),0);assert.deepEqual(await page.evaluate(()=>window.sportsWrites),[])}
  assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.close();
 }
 console.log('PASS: touch formation, team event, correction, final score, member standings and recap download');
};

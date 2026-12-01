/* Test-only normalized Sheet projection. Every identifier is run-scoped; no live phone or credential data. */
(function(root){'use strict';
const H={
v3_clubs:["club_id","club_name","owner_uid","monthly_fee","gk_is_free","active_cycle_id","qris_asset_id","club_code","short_code","logo_asset_id","leader_caption","home_venue","jersey_primary","jersey_secondary","moderation_mode","owner_member_id","member_sequence"],
v3_members:["member_id","club_id","full_name","wa_number","position","active","created_at","display_id","auth_subject","role_permission","approval_status","jersey_number","verified_wa_at"],
v3_cycles:["cycle_id","club_id","start_date","end_date_exclusive","fee_amount","gk_is_free","status","closed_at"],
v3_dues:["cycle_id","member_id","club_id","fee_amount","payment_status","paid_at","actor_uid","due_id","revision"],
v3_spins:["spin_id","club_id","cycle_id","team_count","status","created_at"],
v3_spin_members:["spin_id","member_id","team_label","position","spin_order"],
v3_sparring:["sparring_id","host_club_id","challenger_club_id","sport_type","match_datetime","venue_name","cost_split_type","skill_level","status","approved_by_owner_uid","approved_at","approved_by_owner_member_id"],
v3_leagues:["league_id","club_id","cycle_id","spin_id","name","legs","status","play_dates_json","created_at"],
v3_league_teams:["league_id","team_id","team_label","member_id","position","member_name"],
v3_fixtures:["fixture_id","league_id","round_no","day_no","match_date","kickoff_time","home_team_id","away_team_id","home_score","away_score","status"],
v3_events:["event_id","league_id","fixture_id","team_id","scorer_id","assist_id","event_type","created_at","voided_at","request_id"],
v3_audit:["log_id","club_id","actor_uid","action_type","entity_id","detail","created_at"],
v3_cash_transactions:["tx_id","club_id","cycle_id","tx_type","source_type","source_ref","revision","title","amount","actor_member_id","created_at"],
v3_matchdays:["matchday_id","club_id","match_date","kickoff_time","venue","status","created_at"],
v3_attendance:["matchday_id","club_id","member_id","status","updated_at"],
v3_test_runs:["run_id","started_at","finished_at","status","checks_passed","detail"]};
const ok=(v,m)=>{if(!v)throw Error(m)},string=v=>v===null||v===undefined?'':v;
function project(s,started,finished,checks){ok(s&&/^V3-[A-F0-9-]{36}$/.test(s.namespace),'Run ID invalid');const ns=s.namespace,c=s.community,d=s.sport,scope=v=>v?ns+'-'+v:'',team=(l,t)=>scope(l+'-'+t),short=ns.replace(/-/g,'').slice(-8),data=Object.fromEntries(Object.keys(H).map(k=>[k,[]])),row=(k,v)=>{ok(v.length===H[k].length,'Header count mismatch '+k);data[k].push(v.map(string))};
for(const x of c.clubs){const owner=c.members.find(m=>m.id===x.ownerMemberId),cy=c.cycles.find(y=>y.id===x.cycleId);row('v3_clubs',[scope(x.id),'[TEST] '+x.name,scope(owner?.authUid),cy?.fee??0,cy?.gkFree??false,scope(x.cycleId),'',x.code+short,x.shortCode,'',x.caption,x.homeVenue,x.jerseyPrimary,x.jerseySecondary,x.moderation,scope(x.ownerMemberId),x.memberSeq])}
for(const x of c.members)row('v3_members',[scope(x.id),scope(x.clubId),x.name,'',x.position,x.active,x.createdAt,x.displayId+'-'+short,scope(x.authUid),x.role,x.status,x.jersey,'']);
for(const x of c.cycles)row('v3_cycles',[scope(x.id),scope(x.clubId),x.start,x.end,x.fee,x.gkFree,x.status,x.closedAt]);
for(const x of c.dues)row('v3_dues',[scope(x.cycleId),scope(x.memberId),scope(x.clubId),x.amount,x.status,x.paidAt,'',scope(x.id),x.revision]);
for(const x of d.spins){row('v3_spins',[scope(x.id),scope(x.clubId),scope(x.cycleId),x.teamCount,x.status,x.createdAt]);x.order.forEach((m,i)=>row('v3_spin_members',[scope(x.id),scope(m.memberId),x.teams.find(t=>t.id===m.teamId)?.label,m.position,i+1]))}
for(const x of c.sparring){const m=c.members.find(m=>m.id===x.approvedBy);row('v3_sparring',[scope(x.id),scope(x.host),scope(x.challenger),x.sport,x.date+'T'+x.time+':00+07:00',x.venue,x.costScheme,'',x.status,scope(m?.authUid),x.approvedAt,scope(x.approvedBy)])}
for(const x of d.leagues){row('v3_leagues',[scope(x.id),scope(x.clubId),scope(x.cycleId),scope(x.spinId),x.name,x.legs,x.status,JSON.stringify([...new Set(x.fixtures.map(f=>f.date))]),x.createdAt]);for(const t of x.teams)for(const m of t.players)row('v3_league_teams',[scope(x.id),team(x.id,t.id),t.label,scope(m.id),m.position,m.name]);for(const f of x.fixtures)row('v3_fixtures',[scope(f.id),scope(x.id),f.round,f.dayNo,f.date,f.kickoff,team(x.id,f.home),team(x.id,f.away),f.homeScore,f.awayScore,f.status])}
for(const x of d.events)row('v3_events',[scope(x.id),scope(x.leagueId),scope(x.fixtureId),team(x.leagueId,x.teamId),scope(x.scorer),scope(x.assist),'GOAL',started,x.voided?finished:'',scope(x.requestId)]);
for(const x of c.cash)row('v3_cash_transactions',[scope(x.id),scope(x.clubId),scope(x.cycleId),x.type,x.source,scope(x.ref),x.revision,x.title,x.amount,scope(x.actorId),x.at]);
for(const x of c.matchdays)row('v3_matchdays',[scope(x.id),scope(x.clubId),x.date,x.time,x.venue,x.status,started]);
for(const x of c.attendance)row('v3_attendance',[scope(x.matchId),scope(x.clubId),scope(x.memberId),x.status,x.at]);
for(const x of s.audit)row('v3_audit',[scope(x.id),scope(x.clubId),scope(x.actorUid),x.action,scope(x.ref),JSON.stringify({testRun:ns}),x.at]);
const counts=Object.fromEntries(Object.entries(data).map(([k,v])=>[k,v.length]));const detail=JSON.stringify({mode:'NORMALIZED_TEST_ONLY',checks,counts,approvalCount:s.requests.length,invoiceCount:s.intents.length,receiptCount:s.receipts.length,outboxCount:s.outbox.length,timerCount:Object.keys(s.timers).length,unmapped:['approval_requests','payment_intents','payment_receipts','notification_outbox','timers','spin.matchday_id']});row('v3_test_runs',[ns,started,finished,'COMMITTED',checks.length,detail]);return data}
function cell(v){if(typeof v==='number'){ok(Number.isFinite(v),'Invalid number');return {userEnteredValue:{numberValue:v}}}if(typeof v==='boolean')return {userEnteredValue:{boolValue:v}};return {userEnteredValue:{stringValue:String(v??'')}}}
function batch(data,meta){return Object.entries(data).filter(([,rows])=>rows.length).map(([name,rows])=>{const m=meta[name];ok(m&&Number.isInteger(m.sheetId)&&JSON.stringify(m.headers)===JSON.stringify(H[name]),'Schema mismatch '+name);return {appendCells:{sheetId:m.sheetId,rows:rows.map(r=>({values:r.map(cell)})),fields:'userEnteredValue'}}})}
function verify(data,actual){for(const [name,expected] of Object.entries(data)){if(!expected.length)continue;const got=actual[name]||[];ok(JSON.stringify(got[0])===JSON.stringify(H[name]),'Header berubah '+name);const ids=new Set(expected.map(r=>r[0]));const rows=got.slice(1).filter(r=>ids.has(r[0])).map(r=>H[name].map((_,i)=>r[i]??''));ok(JSON.stringify(rows)===JSON.stringify(expected),'Read-back mismatch '+name)}return true}
const api={headers:H,project,batch,verify};if(typeof module==='object'&&module.exports)module.exports=api;else root.GBProjection=api})(globalThis);
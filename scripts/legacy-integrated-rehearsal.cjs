'use strict';
// Integrated ROLLBACK-only rehearsal. Never commit private inputs or generated SQL.
// Not an importer, never activates links, demo permissions or commercial operations.
const {parseChunks}=require('./legacy-migration-preflight.cjs');
const core=require('./legacy-core-rehearsal.cjs');
const demo=require('./demo-sports-rehearsal.cjs');
const finance=require('./legacy-finance-rehearsal.cjs');
const need=(v,e)=>{if(!v)throw Error(e)};
function literal(s){need(typeof s==='string'&&!s.includes('\0'),'INVALID_SOURCE_TEXT');return "'"+s.replaceAll("'","''")+"'"}
function build({accountRows,demoRows,regularChunks,demoChunks,identities},{requireCompleteIdentity=false,deferredOwnerUids=[]}={}){
 need(JSON.stringify(accountRows[0])===JSON.stringify(['user_id','google_subject','email','display_name','status','created_at','last_login_at'])&&JSON.stringify(demoRows[0])===JSON.stringify(['user_id','enabled','label']),'HEADERS');
 const active=accountRows.slice(1).filter(r=>r.some(x=>x!==''&&x!=null));
 const valid=s=>typeof s==='string'&&s.length>0&&s.length<=256&&s===s.trim()&&!s.includes('\0');
 need(active.every(r=>valid(r[0])&&valid(r[1])&&r[4]==='ACTIVE')&&new Set(active.map(r=>r[0])).size===active.length&&new Set(active.map(r=>r[1])).size===active.length,'ACCOUNT_REVIEW');
 const ent=demoRows.slice(1).filter(r=>r.some(x=>x!==''&&x!=null));
 need(ent.every(r=>valid(r[0])&&typeof r[1]==='boolean'&&active.some(a=>a[0]===r[0]))&&new Set(ent.map(r=>r[0])).size===ent.length,'DEMO_ENTITLEMENT_REVIEW');
 const eligible=new Set(ent.filter(r=>r[1]).map(r=>r[0]));
 const regular=parseChunks(regularChunks),dm=parseChunks(demoChunks);
 const accounts=active.map(r=>({uid:r[0],subject:r[1],status:r[4]}));
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 need(Array.isArray(identities),'IDENTITY_INPUT');
 const links=new Map();
 for(const a of accounts){
  const candidates=identities.filter(i=>i.subject===a.subject);
  if(candidates.length!==1)continue;
  const i=candidates[0];
  if(i.provider==='google'&&i.verified===true&&uuid.test(i.uid)&&identities.filter(x=>x.uid===i.uid).length===1)links.set(a.uid,i);
 }
 // Narrow exception: one explicitly reviewed missing sole owner, no profile or demo entitlement.
 need(Array.isArray(deferredOwnerUids)&&deferredOwnerUids.length<=1,'DEFERRED_OWNER_REVIEW');
 const deferred=new Set(deferredOwnerUids);
 for(const uid of deferred){
  const clubs=regular.state.clubs.filter(x=>x.requestedBy===uid),members=regular.state.members.filter(x=>x.uid===uid);
  need(accounts.some(x=>x.uid===uid)&&!links.has(uid)&&!identities.some(x=>x.subject===accounts.find(a=>a.uid===uid).subject)&&!eligible.has(uid)&&!regular.state.profiles.some(x=>x.uid===uid)&&!dm.state.members.some(x=>x.uid===uid)&&!dm.state.clubs.some(x=>x.requestedBy===uid)&&!dm.state.profiles.some(x=>x.uid===uid),'DEFERRED_OWNER_REVIEW');
  need(clubs.length===1&&clubs[0].status==='APPROVED'&&members.length===1&&members[0].clubId===clubs[0].id&&members[0].role==='OWNER'&&members[0].status==='APPROVED'&&members[0].playerOnly!==true&&regular.state.members.filter(x=>x.clubId===clubs[0].id).length===1,'DEFERRED_OWNER_REVIEW');
 }
 need(!requireCompleteIdentity||links.size+deferred.size===accounts.length,'IDENTITY_GATE_INCOMPLETE');
 const verified=[...links.values()];
 const a=core.build({accounts,state:regular.state,identities:verified},{shapeOnly:!requireCompleteIdentity||deferred.size>0});
 need(!requireCompleteIdentity||a.report.unresolvedMemberships===deferred.size,'DEFERRED_MEMBERSHIP_MISMATCH');
 const b=demo.build({chunks:demoChunks,accountRows,demoRows});
 const fa=finance.build(regular.state,'regular'),fb=finance.build(dm.state,'demo');
 const financeRows=x=>x.statements.filter(s=>!s.startsWith('insert into public.clubs (')&&!s.startsWith('insert into public.club_players ('));
 const tables=[...new Set([...Object.keys(a.report.counts),...Object.keys(b.report.counts),'club_dues_cycles','club_dues','club_cash_entries'])];
 const privateTables=['migration_batches','legacy_identity_map','legacy_account_reservations','legacy_history_archive','legacy_source_snapshots','demo_workspace_bindings','paid_mabar_offers','paid_mabar_orders','paid_mabar_payment_events'];
 const qualified=[...tables.map(t=>'public.'+t),...privateTables.map(t=>'gasbola_private.'+t)];
 const counts=Object.fromEntries(tables.map(t=>[t,(a.report.counts[t]||0)+(b.report.counts[t]||0)]));
 counts.club_dues_cycles=fa.report.cycles+fb.report.cycles;counts.club_dues=fa.report.dues+fb.report.dues;counts.club_cash_entries=fa.report.cash+fb.report.cash;
 const auditCount=regular.state.audit.length+dm.state.audit.length,receiptCount=regular.state.receipts.length+dm.state.receipts.length;
 const out=['begin;','set local standard_conforming_strings=on;', "set local statement_timeout='60s';",
 'lock table '+qualified.join(', ')+' in share row exclusive mode;',
 "do $$ begin if "+qualified.map(t=>'exists(select 1 from '+t+')').join(' or ')+" then raise exception 'TARGET_NOT_EMPTY';end if;end $$;",
 ];
 // Recheck verified provider identities in the same transaction, not by email.
 for(const i of verified)out.push("do $$ begin if (select count(*) from auth.identities j where j.user_id="+literal(i.uid)+"::uuid and j.provider='google')<>1 or not exists(select 1 from auth.identities j join auth.users u on u.id=j.user_id where j.user_id="+literal(i.uid)+"::uuid and j.provider='google' and j.provider_id="+literal(i.subject)+" and j.identity_data->>'sub'=j.provider_id and j.identity_data->>'email_verified'='true' and u.email_confirmed_at is not null and not coalesce(u.is_anonymous,false)) then raise exception 'AUTH_IDENTITY_CHANGED';end if;end $$;");
 out.push(...a.statements,...b.statements,...financeRows(fa),...financeRows(fb),fa.check,fb.check);
 // Do not expose or admit members to a club whose owner has not yet authenticated.
 for(const uid of deferred){
  const account=accounts.find(x=>x.uid===uid),club=regular.state.clubs.find(x=>x.requestedBy===uid);
  out.push("do $$ begin if exists(select 1 from auth.identities where provider='google' and provider_id="+literal(account.subject)+") then raise exception 'DEFERRED_IDENTITY_CHANGED';end if;end $$;");
  out.push("update public.clubs set public_showcase=false where id=md5("+literal('gasbola:regular:club:'+club.id)+")::uuid and admission_mode='CLOSED';");
 }
 for(const [namespace,v] of [['regular',regular],['demo',dm]]){
  const digest="encode(sha256(convert_to("+literal(v.raw)+",'UTF8')),'hex')";
  out.push("insert into gasbola_private.migration_batches(source_namespace,source_revision,source_sha256,status) values("+literal(namespace)+","+v.state.rev+","+digest+",'PLANNED');");
  out.push("select gasbola_private.preserve_legacy_source((select id from gasbola_private.migration_batches where source_namespace="+literal(namespace)+"),"+literal(v.raw)+");");
  out.push("select gasbola_private.archive_legacy_history((select id from gasbola_private.migration_batches where source_namespace="+literal(namespace)+"),"+literal(v.raw)+");");
 }
 for(const r of active)out.push("insert into gasbola_private.legacy_account_reservations(legacy_uid,google_subject_sha256,source_batch_id,link_enabled,demo_eligible) values("+literal(r[0])+",sha256(convert_to("+literal(r[1])+",'UTF8')),(select id from gasbola_private.migration_batches where source_namespace='regular'),false,"+eligible.has(r[0])+");");
 // Stable source-to-target mappings for actual inserted rows, never unmatched accounts.
 const sid=(ns,kind,id)=>{need(valid(id),'INVALID_ID');return 'md5('+literal('gasbola:'+ns+':'+kind+':'+id)+')::uuid'};
 let mappingCount=0;
 const map=(ns,kind,legacyId,target)=>{
  out.push("insert into gasbola_private.legacy_identity_map(source_namespace,entity_type,legacy_id,target_id) values("+literal(ns)+","+literal(kind)+","+literal(legacyId)+","+target+");");mappingCount++;
 };
 for(const [uid,i] of links)map('regular','account',uid,literal(i.uid)+'::uuid');
 for(const [ns,v] of [['regular',regular.state],['demo',dm.state]]){
  for(const c of v.clubs)map(ns,'club',c.id,sid(ns,'club',c.id));
  for(const m of v.members){
   map(ns,'player',m.id,sid(ns,'player',m.id));
   if(ns==='regular'&&m.playerOnly!==true&&links.has(m.uid))map(ns,'membership',m.id,sid(ns,'membership',m.id));
  }
 }
 // Preserve demo entitlement as binding only; access guards remain active.
 const demoClub=dm.state.clubs[0];
 need(eligible.has(demoClub.requestedBy),'DEMO_BINDING_INVALID');
 out.push("insert into gasbola_private.demo_workspace_bindings(club_id,legacy_uid,source_batch_id) values("+sid('demo','club',demoClub.id)+","+literal(demoClub.requestedBy)+",(select id from gasbola_private.migration_batches where source_namespace='demo'));");
 const checks=Object.entries(counts).map(([t,n])=>'(select count(*) from public.'+t+')<>'+n);
 checks.push("(select count(*) from public.clubs where workspace_kind='REGULAR')<>"+regular.state.clubs.length,
 "(select count(*) from public.clubs where workspace_kind='DEMO')<>"+dm.state.clubs.length,
 "exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where c.workspace_kind='DEMO')",
 "(select count(*) from gasbola_private.legacy_history_archive where record_kind='AUDIT')<>"+auditCount,
 "(select count(*) from gasbola_private.legacy_history_archive where record_kind='RECEIPT')<>"+receiptCount,
 "(select count(*) from gasbola_private.legacy_account_reservations)<>"+active.length,
 "(select count(*) from gasbola_private.legacy_account_reservations where demo_eligible)<>"+eligible.size,
 "exists(select 1 from gasbola_private.legacy_account_reservations where link_enabled)",
 "(select count(*) from gasbola_private.legacy_identity_map)<>"+mappingCount,
 "(select count(*) from gasbola_private.legacy_identity_map where entity_type='account')<>"+links.size,
 "exists(select 1 from gasbola_private.legacy_identity_map m where (m.entity_type='account' and not exists(select 1 from auth.users x where x.id=m.target_id)) or (m.entity_type='club' and not exists(select 1 from public.clubs x where x.id=m.target_id and lower(x.workspace_kind)=m.source_namespace)) or (m.entity_type='player' and not exists(select 1 from public.club_players x join public.clubs c on c.id=x.club_id where x.id=m.target_id and lower(c.workspace_kind)=m.source_namespace)) or (m.entity_type='membership' and not exists(select 1 from public.club_memberships x join public.clubs c on c.id=x.club_id where x.id=m.target_id and lower(c.workspace_kind)=m.source_namespace)))",
 "(select count(*) from gasbola_private.legacy_source_snapshots)<>2",
 "exists(select 1 from gasbola_private.legacy_source_snapshots s join gasbola_private.migration_batches b on b.id=s.batch_id where encode(sha256(convert_to(s.raw_snapshot,'UTF8')),'hex')<>b.source_sha256)",
 "(select count(*) from gasbola_private.demo_workspace_bindings)<>1",
 "exists(select 1 from gasbola_private.paid_mabar_payment_events)");
 out.push("do $$ begin if "+checks.join(' or ')+" then raise exception 'INTEGRATED_RECONCILIATION';end if;end $$;");
 out.push("select 'PASS: integrated legacy exact source stable mappings demo binding rehearsal' as result;","rollback;");
 return {sql:out.join('\n'),report:{counts,accounts:active.length,verifiedAccounts:links.size,unmatchedAccounts:active.length-links.size,identityGate:links.size===active.length?'COMPLETE':requireCompleteIdentity&&deferred.size?'DEFERRED_REVIEWED':'INCOMPLETE',deferredOwnerCount:deferred.size,mappingCount,sourceSnapshots:2,demoBindings:1,demoEligible:eligible.size,unresolvedMemberships:a.report.unresolvedMemberships,auditCount,receiptCount,regularRevision:regular.state.rev,demoRevision:dm.state.rev,finance:[fa.report,fb.report],regularReview:a.report.reconciliation,demoReview:b.report.unmapped,importAuthorized:false}};
}
module.exports={build};

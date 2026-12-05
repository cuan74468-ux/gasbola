'use strict';
// Integrated ROLLBACK-only rehearsal. Never commit private inputs or generated SQL.
// Not an importer, never activates links, demo permissions or commercial operations.
const {parseChunks}=require('./legacy-migration-preflight.cjs');
const core=require('./legacy-core-rehearsal.cjs');
const demo=require('./demo-sports-rehearsal.cjs');
const finance=require('./legacy-finance-rehearsal.cjs');
const need=(v,e)=>{if(!v)throw Error(e)};
function literal(s){need(typeof s==='string'&&!s.includes('\0'),'INVALID_SOURCE_TEXT');return "'"+s.replaceAll("'","''")+"'"}
function build({accountRows,demoRows,regularChunks,demoChunks,identities}){
 need(JSON.stringify(accountRows[0])===JSON.stringify(['user_id','google_subject','email','display_name','status','created_at','last_login_at'])&&JSON.stringify(demoRows[0])===JSON.stringify(['user_id','enabled','label']),'HEADERS');
 const active=accountRows.slice(1).filter(r=>r.some(x=>x!==''&&x!=null));
 const valid=s=>typeof s==='string'&&s.length>0&&s.length<=256&&s===s.trim()&&!s.includes('\0');
 need(active.every(r=>valid(r[0])&&valid(r[1])&&r[4]==='ACTIVE')&&new Set(active.map(r=>r[0])).size===active.length&&new Set(active.map(r=>r[1])).size===active.length,'ACCOUNT_REVIEW');
 const ent=demoRows.slice(1).filter(r=>r.some(x=>x!==''&&x!=null));
 need(ent.every(r=>valid(r[0])&&typeof r[1]==='boolean'&&active.some(a=>a[0]===r[0]))&&new Set(ent.map(r=>r[0])).size===ent.length,'DEMO_ENTITLEMENT_REVIEW');
 const eligible=new Set(ent.filter(r=>r[1]).map(r=>r[0]));
 const regular=parseChunks(regularChunks),dm=parseChunks(demoChunks);
 const accounts=active.map(r=>({uid:r[0],subject:r[1],status:r[4]}));
 const a=core.build({accounts,state:regular.state,identities},{shapeOnly:true});
 const b=demo.build({chunks:demoChunks,accountRows,demoRows});
 const fa=finance.build(regular.state,'regular'),fb=finance.build(dm.state,'demo');
 const financeRows=x=>x.statements.filter(s=>!s.startsWith('insert into public.clubs (')&&!s.startsWith('insert into public.club_players ('));
 const tables=[...new Set([...Object.keys(a.report.counts),...Object.keys(b.report.counts),'club_dues_cycles','club_dues','club_cash_entries'])];
 const privateTables=['migration_batches','legacy_identity_map','legacy_account_reservations','legacy_history_archive','paid_mabar_offers','paid_mabar_orders','paid_mabar_payment_events'];
 const qualified=[...tables.map(t=>'public.'+t),...privateTables.map(t=>'gasbola_private.'+t)];
 const counts=Object.fromEntries(tables.map(t=>[t,(a.report.counts[t]||0)+(b.report.counts[t]||0)]));
 counts.club_dues_cycles=fa.report.cycles+fb.report.cycles;counts.club_dues=fa.report.dues+fb.report.dues;counts.club_cash_entries=fa.report.cash+fb.report.cash;
 const auditCount=regular.state.audit.length+dm.state.audit.length,receiptCount=regular.state.receipts.length+dm.state.receipts.length;
 const out=['begin;','set local standard_conforming_strings=on;', "set local statement_timeout='60s';",
 'lock table '+qualified.join(', ')+' in share row exclusive mode;',
 "do $$ begin if "+qualified.map(t=>'exists(select 1 from '+t+')').join(' or ')+" then raise exception 'TARGET_NOT_EMPTY';end if;end $$;",
 ...a.statements,...b.statements,...financeRows(fa),...financeRows(fb),fa.check,fb.check];
 for(const [namespace,v] of [['regular',regular],['demo',dm]]){
  const digest="encode(sha256(convert_to("+literal(v.raw)+",'UTF8')),'hex')";
  out.push("insert into gasbola_private.migration_batches(source_namespace,source_revision,source_sha256,status) values("+literal(namespace)+","+v.state.rev+","+digest+",'PLANNED');");
  out.push("select gasbola_private.archive_legacy_history((select id from gasbola_private.migration_batches where source_namespace="+literal(namespace)+"),"+literal(v.raw)+");");
 }
 for(const r of active)out.push("insert into gasbola_private.legacy_account_reservations(legacy_uid,google_subject_sha256,source_batch_id,link_enabled,demo_eligible) values("+literal(r[0])+",sha256(convert_to("+literal(r[1])+",'UTF8')),(select id from gasbola_private.migration_batches where source_namespace='regular'),false,"+eligible.has(r[0])+");");
 const checks=Object.entries(counts).map(([t,n])=>'(select count(*) from public.'+t+')<>'+n);
 checks.push("(select count(*) from public.clubs where workspace_kind='REGULAR')<>"+regular.state.clubs.length,
 "(select count(*) from public.clubs where workspace_kind='DEMO')<>"+dm.state.clubs.length,
 "exists(select 1 from public.club_memberships m join public.clubs c on c.id=m.club_id where c.workspace_kind='DEMO')",
 "(select count(*) from gasbola_private.legacy_history_archive where record_kind='AUDIT')<>"+auditCount,
 "(select count(*) from gasbola_private.legacy_history_archive where record_kind='RECEIPT')<>"+receiptCount,
 "(select count(*) from gasbola_private.legacy_account_reservations)<>"+active.length,
 "(select count(*) from gasbola_private.legacy_account_reservations where demo_eligible)<>"+eligible.size,
 "exists(select 1 from gasbola_private.legacy_account_reservations where link_enabled)",
 "exists(select 1 from gasbola_private.legacy_identity_map)",
 "exists(select 1 from gasbola_private.paid_mabar_payment_events)");
 out.push("do $$ begin if "+checks.join(' or ')+" then raise exception 'INTEGRATED_RECONCILIATION';end if;end $$;");
 out.push("select 'PASS: integrated regular demo sport finance identity reservation history rehearsal' as result;","rollback;");
 return {sql:out.join('\n'),report:{counts,accounts:active.length,demoEligible:eligible.size,unresolvedMemberships:a.report.unresolvedMemberships,auditCount,receiptCount,regularRevision:regular.state.rev,demoRevision:dm.state.rev,finance:[fa.report,fb.report],regularReview:a.report.reconciliation,demoReview:b.report.unmapped,importAuthorized:false}};
}
module.exports={build};

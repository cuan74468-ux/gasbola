'use strict';
// Private source data, rollback only. No plaintext emails, passwords, or legacy sessions are needed.
const {parseChunks}=require('./legacy-migration-preflight.cjs');
const literal=s=>{if(typeof s!=='string'||s.includes('\u0000'))throw Error('INVALID_STRING');return "'"+s.replaceAll("'","''")+"'"};
function build({chunks,accountRows,demoRows,sourceSha256}){
 const {state}=parseChunks(chunks);
 if(!/^[a-f0-9]{64}$/.test(sourceSha256))throw Error('INVALID_FINGERPRINT');
 if(JSON.stringify(accountRows[0])!==JSON.stringify(['user_id','google_subject','email','display_name','status','created_at','last_login_at'])||JSON.stringify(demoRows[0])!==JSON.stringify(['user_id','enabled','label']))throw Error('INVALID_HEADERS');
 const accounts=accountRows.slice(1).filter(r=>r.some(v=>v!==''&&v!=null));
 const demos=demoRows.slice(1).filter(r=>r.some(v=>v!==''&&v!=null));
 const valid=s=>typeof s==='string'&&s.length>=1&&s.length<=256&&s===s.trim()&&!s.includes('\u0000');
 if(accounts.some(r=>!valid(r[0])||!valid(r[1])||r[4]!=='ACTIVE')||new Set(accounts.map(r=>r[0])).size!==accounts.length||new Set(accounts.map(r=>r[1])).size!==accounts.length)throw Error('ACCOUNT_REVIEW_REQUIRED');
 if(demos.some(r=>!valid(r[0])||typeof r[1]!=='boolean'||!accounts.some(a=>a[0]===r[0]))||new Set(demos.map(r=>r[0])).size!==demos.length)throw Error('DEMO_ACCESS_REVIEW_REQUIRED');
 const eligible=new Set(demos.filter(r=>r[1]).map(r=>r[0]));
 const batch="(select id from gasbola_private.migration_batches where source_namespace='regular' and source_sha256="+literal(sourceSha256)+")";
 const out=['begin;','set local standard_conforming_strings=on;',"set local statement_timeout='30s';",'lock table gasbola_private.migration_batches, gasbola_private.legacy_account_reservations, gasbola_private.legacy_identity_map in share row exclusive mode;', "do $$ begin if exists(select 1 from gasbola_private.migration_batches) or exists(select 1 from gasbola_private.legacy_account_reservations) or exists(select 1 from gasbola_private.legacy_identity_map) then raise exception 'TARGET_NOT_EMPTY';end if;end $$;", "insert into gasbola_private.migration_batches(id,source_namespace,source_revision,source_sha256,status) values(gen_random_uuid(),'regular',"+state.rev+","+literal(sourceSha256)+",'PLANNED');"];
 for(const a of accounts)out.push("insert into gasbola_private.legacy_account_reservations(legacy_uid,google_subject_sha256,source_batch_id,link_enabled,demo_eligible) values("+literal(a[0])+",sha256(convert_to("+literal(a[1])+",'UTF8')),"+batch+",false,"+eligible.has(a[0])+");");
 out.push("do $$ begin if (select count(*) from gasbola_private.legacy_account_reservations)<>"+accounts.length+" or (select count(*) from gasbola_private.legacy_account_reservations where demo_eligible)<>"+eligible.size+" or exists(select 1 from gasbola_private.legacy_account_reservations where link_enabled) then raise exception 'RESERVATION_RECONCILIATION';end if;end $$;", "select 'PASS: disabled real-account reservation rehearsal' as result;",'rollback;');
 return {sql:out.join('\n'),report:{sourceRevision:state.rev,accounts:accounts.length,demoEligible:eligible.size,enabledReservations:0,importAuthorized:false}};
}
module.exports={build};

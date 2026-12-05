'use strict';
// Offline, operator-only cutover planner. Never commit private input, SQL or approval evidence.
// No network, database execution, credential creation or automatic deployment.
const crypto=require('node:crypto');
const TARGET_PROJECT='vtguqdxzexxztocspakr';
const {parseChunks}=require('./legacy-migration-preflight.cjs');
const integrated=require('./legacy-integrated-rehearsal.cjs');
const {inventory}=require('./legacy-media-preflight.cjs');
const {dispositions}=require('./legacy-mapping-dispositions.cjs');
const need=(ok,code)=>{if(!ok)throw Error(code)};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const sha=x=>crypto.createHash('sha256').update(x,'utf8').digest('hex');
const hash=x=>sha(JSON.stringify(x));
const HEADERS={
 accountRows:['user_id','google_subject','email','display_name','status','created_at','last_login_at'],
 demoRows:['user_id','enabled','label'],
 regularMedia:['key','part1','part2','updated_at'],
 demoMedia:['key','part1','part2','updated_at'],
 assetRows:['asset_id','club_id','asset_type','drive_file_id','mime_type','byte_count','width','height','created_by_member_id','created_at']
};
function rows(input,header){
 need(Array.isArray(input)&&JSON.stringify(input[0])===JSON.stringify(header),'SOURCE_HEADER');
 const out=input.map(row=>{need(Array.isArray(row)&&row.length<=header.length,'SOURCE_WIDTH');return Array.from({length:header.length},(_,i)=>{const v=row[i]??'';need(typeof v==='string'&&!v.includes('\0')||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v),'SOURCE_CELL');return v})});
 while(out.length>1&&out.at(-1).every(v=>v===''))out.pop();
 need(out.slice(1).every(r=>typeof r[0]==='string'&&r[0].length>0),'SOURCE_KEY');
 return out;
}
function chunks(input){
 need(Array.isArray(input)&&input.slice(21).every(r=>Array.isArray(r)&&r.every(v=>v==null||v==='')),'SOURCE_CHUNK_OVERFLOW');
 return parseChunks(input.slice(0,21));
}
function sourceManifest(input){
 const reg=chunks(input.regularChunks),demo=chunks(input.demoChunks);
 const tables=Object.fromEntries(Object.entries(HEADERS).map(([k,h])=>[k,rows(input[k],h)]));
 const accountIds=tables.accountRows.slice(1).map(r=>r[0]);
 // Actual legacy Google subject values are digits. Unrecognized formats require reviewed adapter change.
 need(tables.accountRows.slice(1).every(r=>typeof r[1]==='string'&&/^[0-9]{1,128}$/.test(r[1])),'GOOGLE_SUBJECT_REVIEW');
 const rm=inventory({namespace:'regular',state:reg.state,rows:tables.regularMedia,accountIds});
 const dm=inventory({namespace:'demo',state:demo.state,rows:tables.demoMedia,accountIds});
 need(rm.status==='STRUCTURE_PASS'&&dm.status==='STRUCTURE_PASS','MEDIA_STRUCTURE_REVIEW');
 const assets=tables.assetRows.slice(1);
 need(new Set(assets.map(r=>r[0])).size===assets.length&&assets.every(r=>typeof r[3]==='string'&&r[3]&&typeof r[4]==='string'&&r[4].startsWith('image/')&&Number.isSafeInteger(r[5])&&r[5]>0),'ASSET_REFERENCE_REVIEW');
 const hashes={regular:sha(reg.raw),demo:sha(demo.raw),...Object.fromEntries(Object.entries(tables).map(([k,v])=>[k,hash(v)]))};
 return {fingerprint:hash(hashes),hashes,revisions:{regular:reg.state.rev,demo:demo.state.rev},media:{regular:rm.active,demo:dm.active,driveAssets:assets.length},normalized:{...tables,regularChunks:input.regularChunks.slice(0,21),demoChunks:input.demoChunks.slice(0,21),identities:input.identities}};
}
function mediaBindingsSql(s){
 const rows=s.normalized.regularMedia.slice(1).filter(r=>r[1]||r[2]).map(r=>({key:r[0],base64:r[1]+r[2]}));
 need(rows.length===s.media.regular,'MEDIA_COUNT_CHANGED');
 const payload="'"+JSON.stringify(rows).replaceAll("'","''")+"'::jsonb";
 return "lock table gasbola_private.legacy_media_bindings in share row exclusive mode;\n"+"do $$ begin if exists(select 1 from gasbola_private.legacy_media_bindings) then raise exception 'MEDIA_TARGET_NOT_EMPTY';end if;end $$;\n"+"do $$ declare n integer; begin n:=gasbola_private.bind_regular_legacy_media((select id from gasbola_private.migration_batches where source_namespace='regular'),"+payload+"); if n<>"+rows.length+" then raise exception 'MEDIA_BINDING_COUNT';end if;end $$;\n";
}
function exactHashes(a,b){return !!a&&Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>a[k]===b[k])}
function permanentSql(rehearsal,binding,versions){
 const begin='begin;\n',rollback='rollback;';
 need(rehearsal.startsWith(begin)&&rehearsal.endsWith(rollback),'REHEARSAL_CHANGED');
 const list=versions.map(version=>"'"+version+"'").join(',');
 const guard="do $$ begin if (select count(*) from supabase_migrations.schema_migrations)<>"+versions.length+
  " or exists(select 1 from supabase_migrations.schema_migrations where version not in ("+list+
  ")) then raise exception 'SCHEMA_VERSION_CHANGED';end if;end $$;";
 return begin+guard+'\n'+rehearsal.slice(begin.length,-rollback.length)+binding+
  "update gasbola_private.migration_batches set status='RECONCILED' where status='PLANNED';\ncommit;";
}
function assess(input,evidence={}){
 const s=sourceManifest(input);
 const rehearsal=integrated.build(s.normalized);
 const deferred=evidence.deferredOwnerUids??[];
 need(Array.isArray(deferred)&&deferred.length<=1,'DEFERRED_OWNER_REVIEW');
 // The exception is private and explicitly included in the approval digest. No email or name matching.
 const deferredValid=deferred.length===1&&evidence.deferredOwnerRecoveryVerified===true&&
  !s.normalized.regularMedia.slice(1).some(r=>r[0]==='PROFILE:'+deferred[0]);
 let deferredStrict=null;
 if(deferredValid){try{deferredStrict=integrated.build(s.normalized,{requireCompleteIdentity:true,deferredOwnerUids:deferred})}catch{deferredStrict=null}}
 const r=rehearsal.report,blockers=[];
 const check=(ok,code)=>{if(!ok)blockers.push(code)};
 const complete=r.verifiedAccounts===r.accounts&&r.unresolvedMemberships===0;
 check(s.media.demo===0,'DEMO_ACTIVE_MEDIA_REVIEW');
 check(complete||!!deferredStrict,'IDENTITY_GATE_INCOMPLETE');
 check(deferred.length===0||!!deferredStrict,'DEFERRED_OWNER_RECOVERY_NOT_VERIFIED');
 let strict=deferredStrict;if(complete)strict=integrated.build(s.normalized,{requireCompleteIdentity:true});
 const backup=evidence.backup??{};
 const stableAccountHash=hash(s.normalized.accountRows.map(r=>r.slice(0,6)));
 const uatImport=evidence.stage==='IMPORT_FOR_UAT';
 // Only volatile legacy last_login_at may differ; all six identity columns and other hashes must match.
 const backupVariance=uatImport&&backup.lastLoginVarianceReviewed===true&&backup.stableAccountHash===stableAccountHash&&
  hex(backup.hashes?.accountRows)&&exactHashes({...backup.hashes,accountRows:s.hashes.accountRows},s.hashes);
 check(hex(backup.fileSha256)&&(exactHashes(backup.hashes,s.hashes)||backupVariance)&&backup.restoreVerified===true,'BACKUP_RESTORE_NOT_VERIFIED');
 check(evidence.frozenSourceFingerprint===s.fingerprint&&evidence.sourceWritesDisabled===true,'SOURCE_FREEZE_NOT_VERIFIED');
 const media=evidence.media??{};
 check(media.sourceFingerprint===s.fingerprint&&media.verified===true&&media.regular===s.media.regular&&media.demo===s.media.demo&&media.driveAssets===s.media.driveAssets&&hex(media.destinationManifestSha256),'MEDIA_DESTINATION_NOT_VERIFIED');
 const reviewKeys=[...r.regularReview.map(x=>'regular:'+x.path),...r.demoReview.map(x=>'demo:'+x)].sort();
 const mappingFindings=dispositions(reviewKeys);
 const reviews=evidence.reviews??{};
 check(Object.keys(reviews).length===reviewKeys.length&&reviewKeys.every(k=>Object.hasOwn(reviews,k)&&typeof reviews[k]==='string'&&reviews[k].trim().length>=12&&reviews[k].length<=1000),'MAPPING_REVIEW_INCOMPLETE');
 const target=evidence.target??{},versions=target.versions;
 check(target.projectRef===TARGET_PROJECT&&target.emptyVerified===true&&Array.isArray(versions)&&versions.length>0&&new Set(versions).size===versions.length&&versions.every(v=>typeof v==='string'&&/^\d{14}$/.test(v)),'TARGET_NOT_VERIFIED');
 if(uatImport){
  check(typeof evidence.uatCommit==='string'&&/^[a-f0-9]{40}$/.test(evidence.uatCommit)&&evidence.preImportSqlPassed===true&&evidence.preImportCiPassed===true&&evidence.postImportBrowserUatRequired===true,'PRE_IMPORT_VERIFICATION_INCOMPLETE');
 }else check(typeof evidence.uatCommit==='string'&&/^[a-f0-9]{40}$/.test(evidence.uatCommit)&&evidence.uatPassed===true,'UAT_NOT_VERIFIED');
 const plan={stage:uatImport?'IMPORT_FOR_UAT':'STRICT_IMPORT',postImportBrowserUatRequired:uatImport,backupHashes:backup.hashes??null,backupStableAccountHash:backupVariance?stableAccountHash:null,backupLastLoginVarianceReviewed:!!backupVariance,deferredOwnerHashes:deferred.map(sha),deferredOwnerRecoveryVerified:deferredValid&&!!deferredStrict,sourceFingerprint:s.fingerprint,revisions:s.revisions,hashes:s.hashes,media:s.media,backupSha256:backup.fileSha256??null,targetProject:target.projectRef??null,versions:Array.isArray(versions)?[...versions].sort():[],uatCommit:evidence.uatCommit??null,mediaDestinationSha256:media.destinationManifestSha256??null,reviewKeys,mappingFindings,reviews:Object.fromEntries(reviewKeys.filter(k=>Object.hasOwn(reviews,k)).map(k=>[k,reviews[k]])),sqlSha256:strict?sha(strict.sql):null,mediaBindingSqlSha256:sha(mediaBindingsSql(s))};
 plan.permanentSqlSha256=blockers.length===0?sha(permanentSql(strict.sql,mediaBindingsSql(s),plan.versions)):null;
 return {plan,planSha256:hash(plan),blockers,report:{...r,deferredOwnerCount:deferredStrict?.report.deferredOwnerCount??0,importAuthorized:false},rollbackSql:rehearsal.sql};
}
function buildPermanent(input,evidence,approval){
 const p=assess(input,evidence);
 need(p.blockers.length===0,'CUTOVER_BLOCKED:'+p.blockers.join(','));
 // Approval must be recorded by operator after review of this exact private plan.
 // Boolean attestations do NOT verify external systems by themselves.
 need(approval?.action===(p.plan.stage==='IMPORT_FOR_UAT'?'AUTHORIZE_IMPORT_FOR_UAT':'AUTHORIZE_PERMANENT_IMPORT')&&approval.planSha256===p.planSha256,'OWNER_APPROVAL_REQUIRED');
 const source=sourceManifest(input),strict=integrated.build(source.normalized,{requireCompleteIdentity:true,deferredOwnerUids:evidence.deferredOwnerUids??[]});
 const binding=mediaBindingsSql(source);need(sha(binding)===p.plan.mediaBindingSqlSha256,'MEDIA_BINDINGS_CHANGED');
 need(sha(strict.sql)===p.plan.sqlSha256&&strict.sql.endsWith('rollback;'),'REHEARSAL_CHANGED');
 const sql=permanentSql(strict.sql,binding,p.plan.versions);
 need(sha(sql)===p.plan.permanentSqlSha256,'APPROVED_SQL_CHANGED');
 return {sql,planSha256:p.planSha256,projectRef:p.plan.targetProject,stage:p.plan.stage,productionCutoverAuthorized:false,importAuthorized:true,executed:false};
}
module.exports={sourceManifest,assess,buildPermanent};

'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {sourceManifest,assess,buildPermanent}=require('../scripts/legacy-cutover-preflight.cjs');
function fixture(){
 const empty={rev:1,profiles:[],clubs:[],members:[],requests:[],seasons:[],days:[],attendance:[],comps:[],cycles:[],dues:[],cash:[],audit:[],receipts:[],sparring:[],guests:[]};
 const demo={...empty,profiles:[{uid:'u'}],clubs:[{id:'d',name:'Demo',requestedBy:'u',status:'APPROVED',sport:'FUTSAL'}],members:[{id:'m',uid:'u',clubId:'d',name:'Owner',role:'OWNER',position:'FW',status:'APPROVED'}]};
 const chunks=s=>[['chunk','json'],...Array.from({length:20},(_,i)=>[i+1,i?'':JSON.stringify(s)])];
 const media=[['key','part1','part2','updated_at']];
 return {accountRows:[['user_id','google_subject','email','display_name','status','created_at','last_login_at'],['u','123','test@example.invalid','Owner','ACTIVE','','']],demoRows:[['user_id','enabled','label'],['u',true,'Demo']],regularChunks:chunks(empty),demoChunks:chunks(demo),regularMedia:media.map(row=>[...row]),demoMedia:media.map(row=>[...row]),assetRows:[['asset_id','club_id','asset_type','drive_file_id','mime_type','byte_count','width','height','created_by_member_id','created_at']],identities:[{uid:'12000000-0000-4000-8000-000000000001',subject:'123',provider:'google',verified:true}]};
}
function evidence(input){
 const p=assess(input),s=sourceManifest(input),h='a'.repeat(64);
 return {backup:{fileSha256:h,hashes:s.hashes,restoreVerified:true},frozenSourceFingerprint:s.fingerprint,sourceWritesDisabled:true,media:{sourceFingerprint:s.fingerprint,verified:true,regular:0,demo:0,driveAssets:0,destinationManifestSha256:h},reviews:Object.fromEntries(p.plan.reviewKeys.map(k=>[k,'Reviewed synthetic disposition only'])),target:{projectRef:'vtguqdxzexxztocspakr',emptyVerified:true,versions:['20261205000000']},uatCommit:'b'.repeat(40),uatPassed:true};
}
test('cutover defaults to rollback and refuses missing gates',()=>{const x=fixture(),r=assess(x);assert.ok(r.rollbackSql.endsWith('rollback;'));assert.ok(r.blockers.includes('BACKUP_RESTORE_NOT_VERIFIED'));assert.throws(()=>buildPermanent(x,{},{}),/CUTOVER_BLOCKED/)});
test('all exact evidence and owner approval required before producing commit plan',()=>{const x=fixture(),e=evidence(x),p=assess(x,e);assert.deepEqual(p.blockers,[]);assert.throws(()=>buildPermanent(x,e,{}),/OWNER_APPROVAL_REQUIRED/);const approval={action:'AUTHORIZE_PERMANENT_IMPORT',planSha256:p.planSha256};const r=buildPermanent(x,e,approval);assert.ok(r.sql.endsWith('commit;'));assert.ok(r.sql.includes('SCHEMA_VERSION_CHANGED'));assert.ok(r.sql.includes('AUTH_IDENTITY_CHANGED'));assert.ok(r.sql.includes("status='RECONCILED'"));assert.ok(r.sql.includes('bind_regular_legacy_media'));assert.ok(r.sql.indexOf('bind_regular_legacy_media')<r.sql.indexOf("set status='RECONCILED'"));assert.equal(r.executed,false);e.uatCommit='c'.repeat(40);assert.throws(()=>buildPermanent(x,e,approval),/OWNER_APPROVAL_REQUIRED/)});
test('source changes and incomplete verified identity block permanent import',()=>{const x=fixture(),e=evidence(x);x.accountRows[1][3]='Changed';assert.ok(assess(x,e).blockers.includes('BACKUP_RESTORE_NOT_VERIFIED'));x.identities=[];assert.ok(assess(x,e).blockers.includes('IDENTITY_GATE_INCOMPLETE'))});
test('reject overflow and unexpected source headers',()=>{const x=fixture();x.regularChunks.push([21,'extra']);assert.throws(()=>sourceManifest(x),/SOURCE_CHUNK_OVERFLOW/);x.regularChunks.pop();x.assetRows[0][0]='wrong';assert.throws(()=>sourceManifest(x),/SOURCE_HEADER/)});

test('approval binds the exact target and executable SQL bytes, preserving PostgreSQL dollar quotes',()=>{
 const input=fixture(),e=evidence(input);
 const accepted=assess(input,e);
 const approval={action:'AUTHORIZE_PERMANENT_IMPORT',planSha256:accepted.planSha256};
 const sql=buildPermanent(input,e,approval).sql;
 assert.ok(sql.startsWith('begin;\ndo $$ begin if '));
 assert.ok(sql.split('\n')[1].endsWith('end $$;'));
 assert.equal(accepted.plan.permanentSqlSha256,require('node:crypto').createHash('sha256').update(sql).digest('hex'));
 e.target.projectRef='abcdefghijklmnopqrst';
 assert.ok(assess(input,e).blockers.includes('TARGET_NOT_VERIFIED'));
 assert.equal(assess(input,e).plan.permanentSqlSha256,null);
 assert.throws(()=>buildPermanent(input,e,approval),/CUTOVER_BLOCKED/);
});


test('one missing sole owner can be deferred only after explicit recovery evidence, never demo or profile',()=>{
 const x=fixture(),s=JSON.parse(x.regularChunks[1][1]);
 x.accountRows.push(['deferred','456','deferred@example.invalid','Deferred owner','ACTIVE','','']);
 s.clubs.push({id:'r',name:'Regular',requestedBy:'deferred',status:'APPROVED',sport:'FUTSAL',publicShowcase:true});
 s.members.push({id:'r-owner',uid:'deferred',clubId:'r',name:'Owner',role:'OWNER',position:'FW',status:'APPROVED'});
 x.regularChunks[1][1]=JSON.stringify(s);
 const e=evidence(x);e.deferredOwnerUids=['deferred'];
 assert.ok(assess(x,e).blockers.includes('IDENTITY_GATE_INCOMPLETE'));
 e.deferredOwnerRecoveryVerified=true;
 const p=assess(x,e);assert.deepEqual(p.blockers,[]);assert.equal(p.report.deferredOwnerCount,1);
 const sql=buildPermanent(x,e,{action:'AUTHORIZE_PERMANENT_IMPORT',planSha256:p.planSha256}).sql;
 assert.match(sql,/do \$\$ begin if exists\(select 1 from auth.identities[^\n]+DEFERRED_IDENTITY_CHANGED[^\n]+end \$\$;/);assert.match(sql,/public_showcase=false/);
 x.regularMedia.push(['PROFILE:deferred','','','2026-01-01T00:00:00Z']);
 assert.ok(assess(x,e).blockers.includes('DEFERRED_OWNER_RECOVERY_NOT_VERIFIED'));
 x.regularMedia.pop();
 e.deferredOwnerUids=['u'];assert.ok(assess(x,e).blockers.includes('DEFERRED_OWNER_RECOVERY_NOT_VERIFIED'));
 e.deferredOwnerUids=['deferred'];s.profiles.push({uid:'deferred',name:'Owner',position:'FW'});x.regularChunks[1][1]=JSON.stringify(s);
 assert.ok(assess(x,e).blockers.includes('IDENTITY_GATE_INCOMPLETE'));
});

test('UAT import is explicit, does not fabricate browser UAT, and binds reviewed last-login-only variance',()=>{
 const x=fixture(),e=evidence(x),old=sourceManifest(x);
 e.stage='IMPORT_FOR_UAT';e.preImportSqlPassed=true;e.preImportCiPassed=true;e.postImportBrowserUatRequired=true;delete e.uatPassed;
 e.backup.stableAccountHash=require('node:crypto').createHash('sha256').update(JSON.stringify(x.accountRows.map(r=>r.slice(0,6))),'utf8').digest('hex');
 e.backup.lastLoginVarianceReviewed=true;
 x.accountRows[1][6]='2026-12-05T00:00:00Z';
 e.frozenSourceFingerprint=sourceManifest(x).fingerprint;e.media.sourceFingerprint=e.frozenSourceFingerprint;
 let p=assess(x,e);assert.deepEqual(p.blockers,[]);assert.equal(p.plan.stage,'IMPORT_FOR_UAT');assert.equal(p.plan.backupLastLoginVarianceReviewed,true);
 assert.throws(()=>buildPermanent(x,e,{action:'AUTHORIZE_PERMANENT_IMPORT',planSha256:p.planSha256}),/OWNER_APPROVAL_REQUIRED/);
 assert.equal(buildPermanent(x,e,{action:'AUTHORIZE_IMPORT_FOR_UAT',planSha256:p.planSha256}).productionCutoverAuthorized,false);
 e.postImportBrowserUatRequired=false;assert.ok(assess(x,e).blockers.includes('PRE_IMPORT_VERIFICATION_INCOMPLETE'));
 e.postImportBrowserUatRequired=true;x.accountRows[1][3]='Changed';assert.ok(assess(x,e).blockers.includes('BACKUP_RESTORE_NOT_VERIFIED'));
});

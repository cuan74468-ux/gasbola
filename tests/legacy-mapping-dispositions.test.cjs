'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {dispositions}=require('../scripts/legacy-mapping-dispositions.cjs');
test('reconciliation findings classify known mapped and archive-only fields without approving open items',()=>{
 const r=dispositions(['regular:module.dues','regular:clubs.inviteCode','regular:clubs.businessDraft','new:field']);
 assert.deepEqual(r.map(x=>x.status),['MAPPED','ARCHIVE_ONLY','OPEN','OPEN']);
 assert.throws(()=>dispositions(['a','a']),/INVALID_REVIEW_KEYS/);
 assert.ok(r.every(x=>typeof x.finding==='string'&&x.finding.length>12));
});

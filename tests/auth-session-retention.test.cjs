'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('gas/pilot/Pilot.gs','utf8');
const helper=src.slice(src.indexOf('function gbaSessionPrunePlan_('),src.indexOf('function gbaIssue_('));
const issue=src.slice(src.indexOf('function gbaIssue_('),src.indexOf('function gbaSession_('));
const now=Date.UTC(2026,11,4),day=86400000;
const row=(status,expires,revoked='')=>['hash','UID',status,now-2*day,expires,revoked];
const plain=v=>JSON.parse(JSON.stringify(v));
function execute(rows,pressure=false){
 const context=vm.createContext({});vm.runInContext(helper,context);
 const p=plain(context.gbaSessionPrunePlan_(rows,now,12));
 const remaining=[['header'],...rows];let prior=Infinity;
 for(const q of p.requests){const r=q.deleteDimension.range;a.equal(r.sheetId,12);a.equal(r.dimension,'ROWS');a.ok(r.startIndex>=1&&r.endIndex<=prior);prior=r.startIndex;remaining.splice(r.startIndex,r.endIndex-r.startIndex)}
 a.equal(p.removed,rows.length-remaining.length+1);a.deepEqual(remaining[0],['header']);return {p,remaining:remaining.slice(1)};
}
test('session retention preserves active, recent expired, recent revoked and malformed rows',()=>{
 const live=row('ACTIVE',now+1),recent=row('ACTIVE',now-100),old=row('ACTIVE',now-day),revoked=row('REVOKED',now+1,now-day),recentRevoked=row('REVOKED',now+1,now-1),malformed=row('ACTIVE','not a time'),unknown=row('UNKNOWN',now-2*day);
 const rows=[old,revoked,live,old,recent,recentRevoked,malformed,unknown,old];
 const r=execute(rows);a.equal(r.p.removed,4);a.equal(r.p.requests.length,3);a.deepEqual(r.remaining,[live,recent,recentRevoked,malformed,unknown]);
});
test('session pressure prunes recent expired and revoked, never unexpired ACTIVE',()=>{
 const active=row('ACTIVE',now+1),expired=row('ACTIVE',now),revoked=row('REVOKED',now+1,now-1);
 const rows=[...Array.from({length:8998},()=>active),expired,revoked];
 const r=execute(rows);a.equal(r.p.removed,2);a.equal(r.remaining.length,8998);a.ok(r.remaining.every(x=>x[2]==='ACTIVE'&&x[4]>now));
});
test('actual issue function compacts and appends in one atomic batch, preserves existing account and live session',()=>{
 const live=row('ACTIVE',now+1),expired=row('ACTIVE',now-day),sessions=[expired,live,expired],accounts=[['UID','subject','old@example.invalid','Name','ACTIVE','','']];
 let writes=0,requests;const accountSheet={getSheetId:()=>1},sessionSheet={getSheetId:()=>2};
 const scope={Date:class extends Date{static now(){return now}},gbaNeed_:(x,m)=>{if(!x)throw Error(m)},gbaLock_:f=>f(),gbaDb_:()=>({}),gbaSheet_:(_,name)=>name==='auth_accounts'?accountSheet:sessionSheet,gbaRows_:sh=>sh===accountSheet?accounts:sessions,gbpAdmission_:()=>{},gbaRandom_:()=> 'token',gbaHash_:()=> 'hash-new',gbaUpdate_:(sh,row,col,values)=>({update:{sheet:sh.getSheetId(),row,col,values}}),gbaAppend_:(sh,values)=>({append:{sheet:sh.getSheetId(),values}}),gbaBatch_:(_,r)=>{writes++;requests=plain(r)},Utilities:{getUuid:()=> 'uuid'}};
 vm.createContext(scope);vm.runInContext(helper+'\n'+issue,scope);
 const result=scope.gbaIssue_({db:'isolated',key:'not-real'},{subject:'subject',email:'new@example.invalid',name:'Name'});
 a.equal(result.account.userId,'UID');a.equal(writes,1);a.equal(requests.filter(q=>q.deleteDimension).length,2);a.equal(requests.at(-1).append.sheet,2);a.equal(requests.at(-1).append.values[2],'ACTIVE');
 const grid=[['header'],...sessions];for(const q of requests.filter(x=>x.deleteDimension)){const r=q.deleteDimension.range;grid.splice(r.startIndex,r.endIndex-r.startIndex)}a.deepEqual(grid,[['header'],live]);
});
test('session issuance refuses append beyond cap if all sessions are live',()=>{
 const accounts=[['UID','subject','x@example.invalid','Name','ACTIVE','','']],sessions=Array.from({length:10000},()=>row('ACTIVE',now+day));let writes=0;
 const scope={Date:class extends Date{static now(){return now}},gbaNeed_:(x,m)=>{if(!x)throw Error(m)},gbaLock_:f=>f(),gbaDb_:()=>({}),gbaSheet_:(_,name)=>({name,getSheetId:()=>2}),gbaRows_:sh=>sh.name==='auth_accounts'?accounts:sessions,gbpAdmission_:()=>{},gbaBatch_:()=>{writes++}};
 vm.createContext(scope);vm.runInContext(helper+'\n'+issue,scope);a.throws(()=>scope.gbaIssue_({db:'isolated'},{subject:'subject'}),/AUTH_CAPACITY_REVIEW/);a.equal(writes,0);
});

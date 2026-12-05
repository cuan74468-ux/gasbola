'use strict';
// Rollback-only private rehearsal. Never commit source data or generated SQL.
function build(s,namespace){
 const need=(b,c)=>{if(!b)throw Error(c)};
 need(['regular','demo'].includes(namespace),'NAMESPACE');
 need(Number.isInteger(s.rev)&&['clubs','members','cycles','dues','cash'].every(k=>Array.isArray(s[k])),'SOURCE_SHAPE');
 const lit=v=>{if(v==null)return 'null';if(typeof v==='number'){need(Number.isSafeInteger(v),'NUMBER');return String(v)}if(typeof v==='boolean')return String(v);need(typeof v==='string'&&!v.includes('\0'),'TEXT');return "'"+v.replaceAll("'","''")+"'"};
 const sid=(kind,id)=>{need(typeof id==='string'&&id.length>0&&id.length<=256,'ID');return 'md5('+lit('gasbola:'+namespace+':'+kind+':'+id)+')::uuid'};
 const map=(rows)=>{const m=new Map;for(const r of rows){sid('check',r.id);need(!m.has(r.id),'DUPLICATE_ID');m.set(r.id,r)}return m};
 const money=(x,min=0)=>Number.isInteger(x)&&x>=min&&x<=10000000;
 const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
 const timestamp=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(x)&&Number.isFinite(Date.parse(x));
 const clubs=map(s.clubs),players=map(s.members),cycles=map(s.cycles),dues=map(s.dues);map(s.cash);
 const allowed={cycles:['id','clubId','start','end','fee','gkFree'],dues:['id','clubId','cycleId','memberId','amount','paid'],cash:['id','clubId','cycleId','type','amount','title','memberId','dueId','at']};
 for(const [k,ks] of Object.entries(allowed))for(const r of s[k])need(Object.keys(r).every(x=>ks.includes(x)),'UNMAPPED_FINANCE_FIELD');
 const out=[],totals={cycles:cycles.size,dues:dues.size,cash:s.cash.length,invoiceIdr:0,unpaidIdr:0,paidIdr:0,freeDues:0,inIdr:0,outIdr:0,balanceIdr:0};
 const insert=(table,columns,values)=>out.push('insert into public.'+table+' ('+columns.join(',')+') values ('+values.join(',')+');');
 const used=new Set(s.cycles.map(c=>c.clubId)),pUsed=new Set(s.dues.map(d=>d.memberId));
 need(namespace!=='demo'||clubs.size===1,'DEMO_SHAPE');
 for(const c of clubs.values()){if(!used.has(c.id))continue;insert('clubs',['id','name','sport','status','city','workspace_kind','admission_mode','public_showcase'],[sid('club',c.id),...[c.name,c.sport,c.status,c.city??'',namespace==='demo'?'DEMO':'REGULAR','CLOSED',false].map(lit)])}
 const numbers=new Map;
 for(const p of players.values()){if(!pUsed.has(p.id))continue;need(used.has(p.clubId)&&clubs.has(p.clubId),'PLAYER_CLUB');const n=(numbers.get(p.clubId)||0)+1;numbers.set(p.clubId,n);insert('club_players',['id','club_id','display_name','player_number','position','status'],[sid('player',p.id),sid('club',p.clubId),...[p.name,n,p.position,p.status].map(lit)])}
 for(const c of cycles.values()){need(clubs.has(c.clubId)&&date(c.start)&&date(c.end)&&c.start<=c.end&&money(c.fee)&&typeof c.gkFree==='boolean','CYCLE_INVALID');need(!s.cycles.some(x=>x.id!==c.id&&x.clubId===c.clubId&&x.start<=c.end&&c.start<=x.end),'CYCLE_OVERLAP');insert('club_dues_cycles',['id','club_id','starts_on','ends_on','fee_idr','goalkeeper_free'],[sid('cycle',c.id),sid('club',c.clubId),...[c.start,c.end,c.fee,c.gkFree].map(lit)])}
 const pairs=new Set,payments=new Map;
 for(const d of dues.values()){const c=cycles.get(d.cycleId),p=players.get(d.memberId),key=JSON.stringify([d.cycleId,d.memberId]);need(c&&p&&c.clubId===d.clubId&&p.clubId===d.clubId&&money(d.amount)&&typeof d.paid==='boolean'&&!pairs.has(key),'DUE_INVALID');pairs.add(key);totals.invoiceIdr+=d.amount;if(d.amount===0)totals.freeDues++;else if(d.paid)totals.paidIdr+=d.amount;else totals.unpaidIdr+=d.amount;insert('club_dues',['id','club_id','cycle_id','player_id','amount_idr'],[sid('due',d.id),sid('club',d.clubId),sid('cycle',d.cycleId),sid('player',d.memberId),lit(d.amount)])}
 for(const x of s.cash){const c=cycles.get(x.cycleId);need(c&&c.clubId===x.clubId&&['IN','OUT'].includes(x.type)&&money(x.amount,1)&&typeof x.title==='string'&&x.title.trim().length>0&&x.title.length<=180&&timestamp(x.at),'CASH_INVALID');const d=x.dueId?dues.get(x.dueId):null;let kind;if(x.dueId){need(d&&x.type==='IN'&&d.clubId===x.clubId&&d.cycleId===x.cycleId&&d.memberId===x.memberId&&d.paid&&d.amount===x.amount&&!payments.has(d.id),'PAYMENT_MISMATCH');payments.set(d.id,x.id);kind='DUES_PAYMENT'}else{need(!x.memberId,'UNMAPPED_CASH_MEMBER');kind=x.type==='IN'?'MANUAL_INCOME':'EXPENSE'} totals[x.type==='IN'?'inIdr':'outIdr']+=x.amount;insert('club_cash_entries',['id','club_id','cycle_id','due_id','direction','entry_kind','amount_idr','title','recorded_at'],[sid('cash',x.id),sid('club',x.clubId),sid('cycle',x.cycleId),d?sid('due',d.id):'null',...[x.type,kind,x.amount,x.title,x.at].map(lit)])}
 for(const d of dues.values())need(d.amount===0?!payments.has(d.id):payments.has(d.id)===d.paid,'PAID_FLAG_MISMATCH');
 totals.balanceIdr=totals.inIdr-totals.outIdr;
 need(Object.values(totals).every(Number.isSafeInteger),'TOTAL_OVERFLOW');
 const filter="club_id in (select id from public.clubs where workspace_kind="+lit(namespace==='demo'?'DEMO':'REGULAR')+")";
 const count=(t)=>'(select count(*) from public.'+t+' where '+filter+')';
 const sum=(t,col,extra='')=>'(select coalesce(sum('+col+'::bigint),0) from public.'+t+' where '+filter+extra+')';
 const check=[count('club_dues_cycles')+'<>'+totals.cycles,count('club_dues')+'<>'+totals.dues,count('club_cash_entries')+'<>'+totals.cash,sum('club_dues','amount_idr')+'<>'+totals.invoiceIdr,sum('club_cash_entries','amount_idr'," and direction='IN'")+'<>'+totals.inIdr,sum('club_cash_entries','amount_idr'," and direction='OUT'")+'<>'+totals.outIdr,sum('club_cash_entries','amount_idr'," and entry_kind='DUES_PAYMENT'")+'<>'+totals.paidIdr];
 return {statements:out,check:"do $$ begin if "+check.join(' or ')+" then raise exception 'FINANCE_RECONCILIATION'; end if; end $$;",report:{namespace,sourceRevision:s.rev,...totals,unmapped:['cycle/due creation time absent in source; default used for rehearsal only','original actor absent; NULL retained','source cash member reference represented by linked due; no unsupported reversal inferred'],importAuthorized:false}};
}
function rehearsal(regular,demo){
 const a=build(regular,'regular'),b=build(demo,'demo');
 const tables=['clubs','club_players','club_memberships','profiles','club_dues_cycles','club_dues','club_cash_entries'];
 return {sql:["begin;","set local standard_conforming_strings=on;","set local statement_timeout='30s';","lock table "+tables.map(t=>'public.'+t).join(',')+' in share row exclusive mode;', "do $$ begin if "+tables.map(t=>'exists(select 1 from public.'+t+')').join(' or ')+" then raise exception 'TARGET_NOT_EMPTY'; end if; end $$;",...a.statements,...b.statements,a.check,b.check,"select 'PASS: isolated legacy finance reconciliation' as result;","rollback;"].join('\n'),report:[a.report,b.report]};
}
module.exports={rehearsal,build};

/* OFFLINE prototype only. Not an authorization layer, datastore, or migration.
 * Partition/reassemble authoritative JSON without discarding or duplicating history.
 * Global profiles, sparring, receipts and CMS content intentionally remain shared.
 */
'use strict';
const scoped=['members','requests','seasons','days','attendance','comps','cycles','dues','cash','guests'];
const shared=['profiles','receipts','sparring'];
const collections=['clubs',...scoped,...shared,'audit'];
const allowed=new Set(['rev',...collections,'content']);
const ok=(v,m)=>{if(!v)throw Error(m)};
const clone=v=>JSON.parse(JSON.stringify(v));
const scope=(key,value,ids)=>{
 if(key==='clubs'){ok(ids.has(value.id),'CLUB_REFERENCE');return 'club:'+value.id}
 if(scoped.includes(key)){ok(ids.has(value.clubId),'CLUB_REFERENCE');return 'club:'+value.clubId}
 if(key==='audit'&&ids.has(value.clubId))return 'club:'+value.clubId;
 return 'global';
};
function partition(state){
 ok(state&&typeof state==='object'&&!Array.isArray(state)&&Number.isInteger(state.rev)&&state.rev>=0,'STATE_SCHEMA');
 const keys=Object.keys(state);ok(keys.every(k=>allowed.has(k))&&collections.every(k=>Array.isArray(state[k])),'STATE_SCHEMA');
 const ids=new Set(state.clubs.map(c=>c.id));ok(ids.size===state.clubs.length&&[...ids].every(id=>typeof id==='string'&&id.length>0),'CLUB_IDS');
 const manifest={format:1,revision:state.rev,keys,counts:Object.fromEntries(collections.map(k=>[k,state[k].length]))};
 const buckets=new Map([['global',{scope:'global',records:[]}]]);
 for(const id of ids)buckets.set('club:'+id,{scope:'club:'+id,records:[]});
 for(const key of keys){
  if(key==='rev')continue;
  if(key==='content'){buckets.get('global').records.push({key,index:0,value:clone(state.content)});manifest.counts.content=1;continue}
  state[key].forEach((value,index)=>{ok(value&&typeof value==='object'&&!Array.isArray(value),'RECORD_SCHEMA');buckets.get(scope(key,value,ids)).records.push({key,index,value:clone(value)})});
 }
 return {manifest,shards:[...buckets.values()]};
}
function reassemble(bundle){
 const m=bundle?.manifest,shards=bundle?.shards;
 ok(m?.format===1&&Number.isInteger(m.revision)&&m.revision>=0&&Array.isArray(m.keys)&&new Set(m.keys).size===m.keys.length&&m.keys.includes('rev')&&m.keys.every(k=>allowed.has(k))&&collections.every(k=>m.keys.includes(k))&&Array.isArray(shards),'MANIFEST_SCHEMA');
 ok(m.counts&&Object.keys(m.counts).length===collections.length+Number(m.keys.includes('content'))&&collections.every(k=>Number.isSafeInteger(m.counts[k])&&m.counts[k]>=0)&&(!m.keys.includes('content')||m.counts.content===1),'MANIFEST_COUNTS');
 const records=new Map(m.keys.filter(k=>k!=='rev').map(k=>[k,new Map()]));
 const seen=new Set();
 for(const shard of shards){
  ok(shard&&typeof shard.scope==='string'&&!seen.has(shard.scope)&&Array.isArray(shard.records),'SHARD_SCHEMA');seen.add(shard.scope);
  for(const record of shard.records){
   const k=record?.key,i=record?.index,bag=records.get(k);
   ok(bag&&Number.isSafeInteger(i)&&i>=0&&i<m.counts[k]&&!bag.has(i)&&record.value!==undefined,'RECORD_INDEX');
   bag.set(i,{scope:shard.scope,value:record.value});
  }
 }
 const state={};
 for(const k of m.keys){
  if(k==='rev'){state.rev=m.revision;continue}
  const bag=records.get(k);ok(bag.size===m.counts[k],'MISSING_RECORD');
  const values=[...bag.entries()].sort((a,b)=>a[0]-b[0]).map(([,r])=>clone(r.value));
  state[k]=k==='content'?values[0]:values;
 }
 // Validate storage ownership after reassembly. Do not treat this as access control.
 const expected=partition(state);
 const validScopes=new Set(expected.shards.map(x=>x.scope));ok(seen.size===validScopes.size&&[...seen].every(x=>validScopes.has(x)),'SHARD_SCOPE');
 for(const shard of expected.shards)for(const r of shard.records)ok(records.get(r.key).get(r.index).scope===shard.scope,'RECORD_SCOPE');
 return state;
}
function measure(bundle){
 return {manifestChars:JSON.stringify(bundle.manifest).length,shards:bundle.shards.map(s=>({scope:s.scope,chars:JSON.stringify(s).length,records:s.records.length})),totalChars:JSON.stringify(bundle).length};
}
module.exports={partition,reassemble,measure};

/* Offline proof of bounded cell pages with checksum validation.
 * Does NOT implement persistence, authorization, atomic commit or concurrent writes.
 */
'use strict';
const {createHash}=require('node:crypto'),S=require('./storage-prototype.cjs');
const ok=(v,m)=>{if(!v)throw Error(m)},hash=s=>createHash('sha256').update(s,'utf8').digest('hex');
function split(text,max){
 const out=[];let start=0;
 while(start<text.length){let end=Math.min(start+max,text.length);if(end<text.length&&/[\uD800-\uDBFF]/.test(text[end-1])&&/[\uDC00-\uDFFF]/.test(text[end]))end--;out.push(text.slice(start,end));start=end}
 return out;
}
function paginate(bundle,maxChars=24000){
 ok(Number.isInteger(maxChars)&&maxChars>=2&&maxChars<=30000,'PAGE_LIMIT');S.reassemble(bundle);
 const groups=[],pages=[],scopes=bundle.shards.map(s=>s.scope);
 for(const shard of bundle.shards){
  const by=new Map();
  for(const r of shard.records){if(!by.has(r.key))by.set(r.key,[]);by.get(r.key).push(r)}
  for(const [key,records] of by){const raw=JSON.stringify(records),parts=split(raw,maxChars);groups.push({scope:shard.scope,key,parts:parts.length,chars:raw.length,sha256:hash(raw)});parts.forEach((payload,index)=>pages.push({scope:shard.scope,key,index,payload}))}
 }
 return {format:1,maxChars,manifest:JSON.parse(JSON.stringify(bundle.manifest)),scopes,groups,pages};
}
function restore(p){
 ok(p?.format===1&&Number.isInteger(p.maxChars)&&p.maxChars>=2&&p.maxChars<=30000&&Array.isArray(p.scopes)&&new Set(p.scopes).size===p.scopes.length&&Array.isArray(p.groups)&&Array.isArray(p.pages),'PAGE_SCHEMA');
 const shards=new Map(p.scopes.map(scope=>[scope,{scope,records:[]}]));
 const key=x=>JSON.stringify([x.scope,x.key]),groups=new Map();
 for(const g of p.groups){ok(shards.has(g.scope)&&typeof g.key==='string'&&!groups.has(key(g))&&Number.isSafeInteger(g.parts)&&g.parts>0&&Number.isSafeInteger(g.chars)&&g.chars>0&&typeof g.sha256==='string','GROUP_SCHEMA');groups.set(key(g),{g,parts:new Map()})}
 for(const page of p.pages){const group=groups.get(key(page));ok(group&&Number.isSafeInteger(page.index)&&page.index>=0&&page.index<group.g.parts&&!group.parts.has(page.index)&&typeof page.payload==='string'&&page.payload.length>0&&page.payload.length<=p.maxChars,'PAGE_INDEX');group.parts.set(page.index,page.payload)}
 for(const {g,parts} of groups.values()){
  ok(parts.size===g.parts,'MISSING_PAGE');const raw=[...parts].sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('');ok(raw.length===g.chars&&hash(raw)===g.sha256,'PAGE_CHECKSUM');
  const records=JSON.parse(raw);ok(Array.isArray(records)&&records.every(r=>r.key===g.key),'GROUP_RECORD');shards.get(g.scope).records.push(...records);
 }
 return S.reassemble({manifest:p.manifest,shards:[...shards.values()]});
}
module.exports={paginate,restore};

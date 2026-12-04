'use strict';
// Offline reference protocol only. No Sheets, GAS, authorization or live writes.
// Backend adapter must provide immutable putIfAbsent and truly atomic compareAndSwap.
const {createHash}=require('node:crypto'), P=require('./storage-prototype.cjs'), G=require('./storage-pages.cjs');
const need=(v,c)=>{if(!v)throw Error(c)};
const hash=x=>createHash('sha256').update(JSON.stringify(x),'utf8').digest('hex');
const clone=x=>JSON.parse(JSON.stringify(x));
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
function prepare(namespace,generation,state,expected=null){
 need(validId(namespace)&&validId(generation),'GENERATION_ID');
 need(expected===null||expected.namespace===namespace&&validId(expected.generation)&&Number.isSafeInteger(expected.rev)&&expected.rev>=0&&typeof expected.digest==='string','POINTER_SCHEMA');
 need(expected===null||generation!==expected.generation&&state.rev>expected.rev,'STALE_REVISION');
 const data=G.paginate(P.partition(state));
 const header={namespace,generation,rev:state.rev,parent:expected===null?null:clone(expected)};
 return {header,data,digest:hash({header,data})};
}
function validate(value,namespace,generation){
 need(value&&value.header?.namespace===namespace&&value.header?.generation===generation&&value.digest===hash({header:value.header,data:value.data}),'GENERATION_CHECKSUM');
 const state=G.restore(value.data);
 need(state.rev===value.header.rev,'GENERATION_REVISION');
 return state;
}
function read(store,namespace){
 need(validId(namespace),'GENERATION_ID');
 const pointer=store.getPointer(namespace);
 if(pointer===null)return null;
 need(pointer&&pointer.namespace===namespace&&validId(pointer.generation),'POINTER_SCHEMA');
 const value=store.getGeneration(namespace,pointer.generation);
 const state=validate(value,namespace,pointer.generation);
 need(pointer.digest===value.digest&&pointer.rev===state.rev,'POINTER_MISMATCH');
 return {pointer:clone(pointer),state};
}
function publish(store,candidate,expected=null){
 const h=candidate?.header;
 need(h&&validId(h.namespace)&&validId(h.generation),'GENERATION_ID');
 validate(candidate,h.namespace,h.generation);
 need(JSON.stringify(h.parent)===JSON.stringify(expected),'PARENT_MISMATCH');
 const current=read(store,h.namespace),actual=current?.pointer??null;
 const next={namespace:h.namespace,generation:h.generation,rev:h.rev,digest:candidate.digest};
 if(actual&&JSON.stringify(actual)===JSON.stringify(next))return {pointer:next,replayed:true};
 need(JSON.stringify(actual)===JSON.stringify(expected),'STALE_POINTER');
 need(!actual||h.rev>actual.rev,'STALE_REVISION');
 store.putIfAbsent(h.namespace,h.generation,clone(candidate));
 const stored=store.getGeneration(h.namespace,h.generation);
 validate(stored,h.namespace,h.generation);
 need(stored.digest===candidate.digest,'GENERATION_CONFLICT');
 need(store.compareAndSwap(h.namespace,expected,next)===true,'STALE_POINTER');
 return {pointer:next,replayed:false};
}
module.exports={prepare,validate,read,publish};

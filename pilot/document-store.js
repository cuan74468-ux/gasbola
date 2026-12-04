/* Bounded sponsor documents in the existing snapshot. No external storage or publication. */
(function(root){'use strict';
const P=typeof module==='object'&&module.exports?require('./sponsor-proposal'):root.GBSponsorProposal;
const need=(v,c='INVALID_INPUT')=>{if(!v)throw Error(c)},clone=x=>JSON.parse(JSON.stringify(x)),id=x=>typeof x==='string'&&/^[A-Za-z0-9-]{16,80}$/.test(x),rows=s=>s.documentRecords===undefined?[]:s.documentRecords;
function inspect(s){
 try{const list=rows(s);need(Array.isArray(list)&&list.length<=20&&JSON.stringify(list).length<=100000,'DOCUMENT_CAPACITY');need(new Set(list.map(r=>r.id)).size===list.length,'DOCUMENT_INTEGRITY');const receipts=new Set();
 for(const r of list){need(id(r.id)&&s.clubs.some(c=>c.id===r.clubId)&&Array.isArray(r.versions)&&r.versions.length>=1&&r.versions.length<=8&&r.rev===r.versions.length,'DOCUMENT_INTEGRITY');
 for(const [i,v] of r.versions.entries()){need(v.rev===i+1&&id(v.requestId)&&typeof v.actor==='string'&&v.actor.length>0&&typeof v.at==='string'&&v.at.length<=40&&!receipts.has(v.requestId)&&JSON.stringify(P.validate(v.data))===JSON.stringify(v.data),'DOCUMENT_INTEGRITY');receipts.add(v.requestId)}
 }
 return true}catch{return false}
}
function allowed(s,a,clubId,cfg){return cfg?.enabled===true&&cfg.clubs.includes(clubId)&&s.clubs.some(c=>c.id===clubId&&c.status==='APPROVED')&&s.members.some(m=>m.uid===a.uid&&m.clubId===clubId&&m.status==='APPROVED'&&m.role==='OWNER'&&m.playerOnly!==true)}
function list(s,a,clubId,cfg){need(allowed(s,a,clubId,cfg),'FORBIDDEN');need(inspect(s),'DOCUMENT_INTEGRITY');return clone(rows(s).filter(r=>r.clubId===clubId).map(r=>({id:r.id,rev:r.rev,versions:r.versions.map(v=>({rev:v.rev,at:v.at,data:v.data}))})))}
function apply(s,a,req,cfg,ctx){
 need(req&&id(req.id)&&id(req.requestId)&&Number.isSafeInteger(req.expectedRev)&&req.expectedRev>=0,'INVALID_INPUT');need(allowed(s,a,req.clubId,cfg),'FORBIDDEN');need(inspect(s),'DOCUMENT_INTEGRITY');
 const data=P.validate(req.data),all=rows(s),prior=all.flatMap(r=>r.versions.map(v=>({r,v}))).find(x=>x.v.requestId===req.requestId);
 if(prior){need(prior.r.clubId===req.clubId&&prior.r.id===req.id&&prior.v.actor===a.uid&&prior.v.rev===req.expectedRev+1&&JSON.stringify(prior.v.data)===JSON.stringify(data),'REQUEST_CONFLICT');return {replayed:true,id:req.id,rev:prior.v.rev}}
 const next=clone(all),existing=next.find(r=>r.id===req.id);
 if(existing){need(existing.clubId===req.clubId,'FORBIDDEN');need(existing.rev===req.expectedRev,'STALE');need(existing.versions.length<8,'DOCUMENT_CAPACITY')}
 else{need(req.expectedRev===0,'STALE');need(next.length<20&&next.filter(r=>r.clubId===req.clubId).length<4,'DOCUMENT_CAPACITY');next.push({id:req.id,clubId:req.clubId,rev:0,versions:[]})}
 const r=next.find(r=>r.id===req.id);r.rev++;r.versions.push({rev:r.rev,requestId:req.requestId,actor:a.uid,at:ctx.now,data});
 need(inspect({...s,documentRecords:next}),'DOCUMENT_CAPACITY');s.documentRecords=next;
 return {replayed:false,id:r.id,rev:r.rev}
}
const api=Object.freeze({inspect,allowed,list,apply});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBDocumentStore=api;
})(globalThis);

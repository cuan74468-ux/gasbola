/* Isolate one explicitly configured authenticated demo account. No public account ID. */
(function(root){'use strict';
 const arr=x=>Array.isArray(x)?x:[];
 function select(config,actor,real,demo){
  if(!config||config.enabled!==true||config.uid!==actor.uid)return false;
  const uid=actor.uid,legacy=arr(real.profiles).filter(p=>p.uid===uid);
  if(actor.admin===true||arr(real.members).some(m=>m.uid===uid)||arr(real.clubs).some(c=>c.requestedBy===uid)||arr(real.guests).some(g=>g.uid===uid)||arr(real.requests).some(r=>r.requestedBy===uid||r.uid===uid))throw Error('DEMO_ACCOUNT_CONFLICT');
  if(legacy.length){const dp=arr(demo?.profiles).filter(p=>p.uid===uid);
   if(legacy.length!==1||dp.length!==1||config.label!=='CUAN HOKI — PRIVATE DEMO'||legacy[0].name!=='Cuan Hoki'||arr(real.audit).some(r=>r.uid===uid&&r.action!=='profile.save'))throw Error('DEMO_ACCOUNT_CONFLICT');
  }
  return true;
 }
 function validate(s,uid,inspect){
  const valid=x=>x===uid||typeof x==='string'&&/^DEMO-CUAN-PLAYER-\d{2}$/.test(x);
  if(!s.profiles.some(p=>p.uid===uid)||s.profiles.some(p=>p.uid!==uid)||s.members.some(m=>m.playerOnly!==true&&!valid(m.uid))||s.clubs.some(c=>c.requestedBy!==uid)||s.guests.some(g=>!valid(g.uid))||!inspect(s).ok)throw Error('DEMO_INTEGRITY');
  return s;
 }
 const api={select,validate};if(typeof module==='object'&&module.exports)module.exports=api;else root.GBDemo=api;
})(globalThis);

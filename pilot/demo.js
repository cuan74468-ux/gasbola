/* Isolate one explicitly configured authenticated demo account. No public account ID. */
(function(root){'use strict';
 const arr=x=>Array.isArray(x)?x:[];
 function select(config,actor,real){
  if(!config||config.enabled!==true||config.uid!==actor.uid)return false;
  if(arr(real.profiles).some(p=>p.uid===actor.uid)||arr(real.members).some(m=>m.uid===actor.uid)||arr(real.clubs).some(c=>c.requestedBy===actor.uid)||arr(real.guests).some(g=>g.uid===actor.uid))throw Error('DEMO_ACCOUNT_CONFLICT');
  return true;
 }
 function validate(s,uid,inspect){
  const valid=x=>x===uid||typeof x==='string'&&/^DEMO-CUAN-PLAYER-\d{2}$/.test(x);
  if(!s.profiles.some(p=>p.uid===uid)||s.profiles.some(p=>p.uid!==uid)||s.members.some(m=>!valid(m.uid))||s.clubs.some(c=>c.requestedBy!==uid)||s.guests.some(g=>!valid(g.uid))||!inspect(s).ok)throw Error('DEMO_INTEGRITY');
  return s;
 }
 const api={select,validate};if(typeof module==='object'&&module.exports)module.exports=api;else root.GBDemo=api;
})(globalThis);

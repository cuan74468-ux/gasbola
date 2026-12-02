/* Platform administrator identity is derived from verified account email and private config. */
(function(root){'use strict';const norm=v=>typeof v==='string'?v.trim().toLowerCase():'';
function allowed(email,owner,secondary){const e=norm(email),valid=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;return valid.test(e)&&(e===norm(owner)||valid.test(norm(secondary))&&e===norm(secondary))}
function protection(s,a,row,cfg){
 if(row[0]===a.uid||allowed(row[2],cfg.owner,cfg.secondaryAdmin)||row[0]===cfg.demoUid)return 'PROTECTED_ACCOUNT';
 if(s.clubs.some(c=>c.requestedBy===row[0]&&['PENDING','APPROVED','SUSPENDED'].includes(c.status)))return 'CLUB_OWNER';
 return '';
}
function moderation(s,a,accounts,sessions,p,cfg,now){
 if(a.admin!==true)throw Error('FORBIDDEN');
 if(!p||!['platform.account.status','platform.account.revoke'].includes(p.action)||typeof p.accountId!=='string'||typeof p.reason!=='string'||p.reason.trim().length<3||p.reason.trim().length>180||!Number.isFinite(now))throw Error('INVALID_INPUT');
 const found=accounts.map((row,i)=>({row,i})).filter(x=>x.row[0]===p.accountId);
 if(found.length!==1)throw Error('NOT_FOUND');const {row,i}=found[0],blocked=protection(s,a,row,cfg);
 if(blocked==='PROTECTED_ACCOUNT'||blocked==='CLUB_OWNER'&&p.action==='platform.account.status')throw Error(blocked);
 if(!['ACTIVE','INACTIVE'].includes(row[4]))throw Error('INVALID_STATE');
 let status=row[4];if(p.action==='platform.account.status'){if(typeof p.active!=='boolean')throw Error('INVALID_INPUT');status=p.active?'ACTIVE':'INACTIVE';if(status===row[4])throw Error('INVALID_STATE')}
 // Also revoke expired ACTIVE rows and revoke on reactivation, preventing old tokens from reviving.
 const revoke=sessions.map((r,index)=>({r,index})).filter(x=>x.r[1]===row[0]&&x.r[2]==='ACTIVE').map(x=>x.index);
 return {index:i,uid:row[0],status,changeStatus:status!==row[4],revoke,reason:p.reason.trim(),at:now};
}
function project(s,a,accounts,cfg){if(a.admin!==true)throw Error('FORBIDDEN');const names=new Map(accounts.map(r=>[r[0],r[3]])),clubs=new Map(s.clubs.map(c=>[c.id,c.name]));return {rev:s.rev,actor:a.name,...(cfg?{features:{accountGovernance:true}}:{}),accounts:accounts.map(r=>({name:r[3],email:r[2],status:r[4],joinedAt:r[5],...(cfg?{id:r[0],protection:protection(s,a,r,cfg),lastLogin:r[6]}:{})})),clubs:s.clubs.map(c=>({id:c.id,name:c.name,city:c.city,venue:c.venue,sport:c.sport,status:c.status,ownerName:names.get(c.requestedBy)||'',count:s.members.filter(m=>m.clubId===c.id&&m.status==='APPROVED').length,reason:c.platformReason||''})),roles:s.requests.filter(r=>r.status==='PENDING').map(r=>({id:r.id,clubId:r.clubId,clubName:clubs.get(r.clubId),name:r.memberName,role:r.role})),audit:s.audit.slice(-100).reverse().map(r=>({at:r.at,actor:names.get(r.uid)||'Akun',action:r.action,club:clubs.get(r.clubId)||'',reason:r.reason||'',...(r.targetUid?{target:names.get(r.targetUid)||'Akun',revoked:r.revoked??0}:{})}))}}
function workspaceActor(a,adminMode){if(adminMode&&a.admin!==true)throw Error('FORBIDDEN');return {...a,admin:adminMode===true&&a.admin===true}}
function playerView(s,a,domain){const v=domain.view(s,workspaceActor(a,false));return {...v,platformAccess:a.admin===true}}
function workspaceAction(actor,adminMode,action){const privileged=['club.review','role.review','platform.club.edit','platform.club.status','platform.account.status','platform.account.revoke'].includes(action)||typeof action==='string'&&action.startsWith('platform.cms.');if(adminMode){if(actor.admin!==true)throw Error('FORBIDDEN');if(!privileged)throw Error('ACTION_DENIED')}else if(privileged)throw Error('FORBIDDEN')}
const api={allowed,project,workspaceActor,playerView,workspaceAction,moderation};if(typeof module==='object'&&module.exports)module.exports=api;else root.GBPlatform=api})(globalThis);

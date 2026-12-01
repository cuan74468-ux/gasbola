/* Google OIDC identity contract. validateClaims is only for a JWT received directly
 from Google's token endpoint over verified TLS after authorization-code exchange.
 Never use this function on a browser-submitted ID token. */
(function(root){'use strict';
const need=(v,m)=>{if(!v)throw Error(m)},base64url=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x);
function validateClaims(c,clientId,nonce,seconds){
 need(c&&typeof c==='object','Identity invalid');
 need(['https://accounts.google.com','accounts.google.com'].includes(c.iss),'Issuer invalid');
 need(c.aud===clientId&&(!c.azp||c.azp===clientId),'Audience invalid');
 need(typeof c.exp==='number'&&c.exp>seconds&&c.exp<=seconds+7200,'Identity expired');
 need(typeof c.iat==='number'&&c.iat<=seconds+60&&c.iat>=seconds-7200,'Identity issue time invalid');
 need(base64url(nonce)&&c.nonce===nonce,'Nonce invalid');
 need(typeof c.sub==='string'&&/^[A-Za-z0-9_-]{1,255}$/.test(c.sub),'Subject invalid');
 need(c.email_verified===true&&typeof c.email==='string'&&c.email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email),'Email not verified');
 const name=typeof c.name==='string'?c.name.trim().slice(0,100):'';
 return {subject:c.sub,email:c.email,name:name||'Member GASBOLA'};
}
function challengeValid(v){return typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v)}
function verifierValid(v){return typeof v==='string'&&/^[A-Za-z0-9._~-]{43,128}$/.test(v)}
function activeSession(row,now){return !!(row&&row.status==='ACTIVE'&&typeof row.expiresAt==='number'&&row.expiresAt>now)}
function stagingOwnerAllowed(email,owner){return typeof email==='string'&&typeof owner==='string'&&owner.trim().length>0&&email.trim().toLowerCase()===owner.trim().toLowerCase()}
const api={validateClaims,challengeValid,verifierValid,activeSession,stagingOwnerAllowed};if(typeof module==='object'&&module.exports)module.exports=api;else root.GBAuthCore=api
})(globalThis);
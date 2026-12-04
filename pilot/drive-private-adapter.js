/* Private My Drive adapter. Fixed folder, owner-only ACL, no sharing or automatic retry.
 * Advanced Drive v3 metadata + DriveApp blob read; injected gateway for deterministic tests.
 */
(function(root){'use strict';
const need=(v,c='STORAGE_UNVERIFIED')=>{if(!v)throw Error(c)},id=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{16,160}$/.test(x),key=x=>typeof x==='string'&&/^gb-media-v1-[A-Za-z0-9-]{16,100}$/.test(x),mime=x=>['image/jpeg','image/png','image/webp','video/mp4'].includes(x),size=x=>Number.isSafeInteger(x)&&x>=20&&x<=8*1024*1024;
const FOLDER='application/vnd.google-apps.folder';
function create(g,cfg){
 need(g&&['rootId','get','permissions','find','read','create'].every(k=>typeof g[k]==='function')&&id(cfg?.folderId)&&id(cfg?.ownerPermissionId));
 function acl(file){const p=g.permissions(file.id);need(p&&Array.isArray(p.permissions)&&!p.nextPageToken&&p.permissions.length===1);const a=p.permissions[0];need(a.id===cfg.ownerPermissionId&&a.type==='user'&&a.role==='owner'&&a.deleted!==true&&a.pendingOwner!==true&&!a.expirationTime);}
 function owned(f){need(f&&id(f.id)&&f.trashed===false&&f.ownedByMe===true&&!f.driveId&&Array.isArray(f.owners)&&f.owners.length===1&&f.owners[0].permissionId===cfg.ownerPermissionId);acl(f);return f}
 function folder(){let f=owned(g.get(cfg.folderId)),depth=0;need(f.id===cfg.folderId&&f.mimeType===FOLDER);const seen=new Set();while(true){need(++depth<=16&&!seen.has(f.id));seen.add(f.id);need(f.mimeType===FOLDER);if(!f.parents||f.parents.length===0){need(f.id===g.rootId());break}need(Array.isArray(f.parents)&&f.parents.length===1&&id(f.parents[0]));const parent=f.parents[0];f=owned(g.get(parent));need(f.id===parent)}return true}
 function matches(objectKey){need(key(objectKey));const found=g.find(cfg.folderId,objectKey);need(found&&Array.isArray(found.files)&&!found.nextPageToken&&found.incompleteSearch!==true&&found.files.length<=1);return found.files}
 function check(f,q){need(f.name===q.objectKey&&f.appProperties?.gbMediaKey===q.objectKey&&f.mimeType===q.mime&&String(f.size)===String(q.expectedBytes)&&Array.isArray(f.parents)&&f.parents.length===1&&f.parents[0]===cfg.folderId);return f}
 function readPrivate(q){need(q&&key(q.objectKey)&&mime(q.mime)&&size(q.expectedBytes)&&(q.storageRef===null||id(q.storageRef)));folder();const list=matches(q.objectKey);need(list.length===1&&id(list[0].id)&&(!q.storageRef||q.storageRef===list[0].id));const f=check(owned(g.get(list[0].id)),q);need(f.id===list[0].id);const bytes=g.read(f.id);need(Array.isArray(bytes)&&bytes.length===q.expectedBytes);folder();check(owned(g.get(f.id)),q);return {objectKey:q.objectKey,storageRef:f.id,mime:q.mime,bytes,privacyVerified:true}}
 function createOnce(q,bytes){need(q&&key(q.objectKey)&&mime(q.mime)&&size(q.expectedBytes)&&Array.isArray(bytes)&&bytes.length===q.expectedBytes&&q.storageRef===null);folder();need(matches(q.objectKey).length===0,'STORAGE_ALREADY_EXISTS');g.create({name:q.objectKey,mimeType:q.mime,parents:[cfg.folderId],appProperties:{gbMediaKey:q.objectKey}},bytes);return readPrivate(q)}
 return Object.freeze({provider:'DRIVE_PRIVATE',readPrivate,createOnce,checkFolder:folder})
}
const api=Object.freeze({create});if(typeof module==='object'&&module.exports)module.exports=api;else root.GBDrivePrivateAdapter=api;
})(globalThis);

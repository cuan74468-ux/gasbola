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

/* GASBOLA AUTH STAGING — isolated Apps Script project only.
 Do not paste into the V2/V3 test project. Enable advanced Sheets v4.
 No business mutations, no WhatsApp verification, no payment operations. */
const GBA_HEADERS={auth_accounts:['user_id','google_subject','email','display_name','status','created_at','last_login_at'],auth_sessions:['session_hash','user_id','status','created_at_ms','expires_at_ms','revoked_at_ms']};
const GBA_REDIRECT='https://cuan74468-ux.github.io/gasbola/auth.html';
const GBA_DB_NAME='GASBOLA — STAGING (Data Uji)';
function gbaNeed_(v,m){if(!v)throw Error(m)}
function gbaProps_(){return PropertiesService.getScriptProperties()}
function gbaConfig_(enabled){
 const p=gbaProps_(),c={db:p.getProperty('GB_AUTH_DB_ID'),client:p.getProperty('GB_AUTH_CLIENT_ID'),secret:p.getProperty('GB_AUTH_CLIENT_SECRET'),key:p.getProperty('GB_AUTH_SESSION_KEY'),owner:p.getProperty('GB_AUTH_OWNER_EMAIL'),enabled:p.getProperty('GB_AUTH_ENABLED')==='true'};
 gbaNeed_(c.owner&&c.db&&c.client&&/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(c.client)&&c.secret&&c.secret.length>=16&&c.key&&/^[A-Za-z0-9_-]{43}$/.test(c.key),'AUTH_NOT_CONFIGURED');
 if(enabled)gbaNeed_(c.enabled,'AUTH_DISABLED');return c
}
function gbaB64_(bytes){return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/,'')}
function gbaHash_(value){return gbaB64_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value,Utilities.Charset.UTF_8))}
function gbaRandom_(key,label){return gbaB64_(Utilities.computeHmacSha256Signature(label+':'+Utilities.getUuid()+':'+Utilities.getUuid()+':'+Date.now(),key,Utilities.Charset.UTF_8))}
function gbaLock_(fn){const l=LockService.getScriptLock();gbaNeed_(l.tryLock(15000),'BUSY');try{return fn()}finally{l.releaseLock()}}
function gbaDb_(id){const ss=SpreadsheetApp.openById(id);gbaNeed_(ss.getName()===GBA_DB_NAME,'DB_MISMATCH');return ss}
function gbaSheet_(ss,name){const sh=ss.getSheetByName(name),h=GBA_HEADERS[name];gbaNeed_(sh&&JSON.stringify(sh.getRange(1,1,1,h.length).getValues()[0])===JSON.stringify(h),'SCHEMA_MISMATCH');return sh}
function gbaRows_(sh,width){const n=sh.getLastRow();gbaNeed_(n<=10001,'AUTH_CAPACITY_REVIEW');return n>1?sh.getRange(2,1,n-1,width).getValues():[]}
function gbaCell_(v){return {userEnteredValue:typeof v==='number'?{numberValue:v}:{stringValue:String(v??'')}}}
function gbaAppend_(sh,row){return {appendCells:{sheetId:sh.getSheetId(),rows:[{values:row.map(gbaCell_)}],fields:'userEnteredValue'}}}
function gbaUpdate_(sh,row,col,values){return {updateCells:{start:{sheetId:sh.getSheetId(),rowIndex:row,columnIndex:col},rows:[{values:values.map(gbaCell_)}],fields:'userEnteredValue'}}}
function gbaBatch_(db,requests){gbaNeed_(typeof Sheets!=='undefined','SHEETS_SERVICE_MISSING');Sheets.Spreadsheets.batchUpdate({requests:requests},db)}
// Owner-only manual setup; not a dispatched HTTP action.
function setupAuthStaging(){
 const p=gbaProps_(),owner=p.getProperty('GB_AUTH_OWNER_EMAIL'),active=Session.getActiveUser().getEmail(),db=p.getProperty('GB_AUTH_DB_ID'),secret=p.getProperty('GB_AUTH_CLIENT_SECRET');
 gbaNeed_(owner&&active&&active.toLowerCase()===owner.toLowerCase(),'OWNER_REQUIRED');
 gbaNeed_(db&&secret&&secret.length>=16&&typeof Sheets!=='undefined','CONFIG_REQUIRED');
 return gbaLock_(()=>{const ss=gbaDb_(db);
 if(!p.getProperty('GB_AUTH_SESSION_KEY'))p.setProperty('GB_AUTH_SESSION_KEY',gbaRandom_(secret,'GASBOLA-AUTH-KEY'));
 gbaConfig_(false);
 for(const [name,h] of Object.entries(GBA_HEADERS)){let sh=ss.getSheetByName(name);if(!sh){sh=ss.insertSheet(name);sh.getRange(1,1,1,h.length).setValues([h]);sh.setFrozenRows(1);sh.getRange(1,1,1,h.length).setFontWeight('bold')}else gbaSheet_(ss,name)}
 SpreadsheetApp.flush();if(p.getProperty('GB_AUTH_ENABLED')===null)p.setProperty('GB_AUTH_ENABLED','false');
 console.log('GASBOLA_AUTH_SCHEMA_READY');return {status:'READY',enabled:p.getProperty('GB_AUTH_ENABLED')==='true'} })
}
function gbaRate_(cache,key,max){const bucket='rate:'+key+':'+Math.floor(Date.now()/60000),n=Number(cache.get(bucket)||'0');gbaNeed_(n<max,'RATE_LIMIT');cache.put(bucket,String(n+1),90)}
function gbaBegin_(c,p){gbaNeed_(GBAuthCore.challengeValid(p.challenge),'INVALID_CHALLENGE');
 return gbaLock_(()=>{const cache=CacheService.getScriptCache();gbaRate_(cache,'begin',30);const state=gbaRandom_(c.key,'state'),nonce=gbaRandom_(c.key,'nonce');
 cache.put('oauth:'+gbaHash_(state),JSON.stringify({challenge:p.challenge,nonce,expires:Date.now()+300000}),300);
 const query={client_id:c.client,redirect_uri:GBA_REDIRECT,response_type:'code',scope:'openid email profile',state,nonce,code_challenge:p.challenge,code_challenge_method:'S256',access_type:'online',prompt:'select_account'};
 return {state,url:'https://accounts.google.com/o/oauth2/v2/auth?'+Object.keys(query).map(k=>encodeURIComponent(k)+'='+encodeURIComponent(query[k])).join('&')} })
}
function gbaConsume_(p){gbaNeed_(GBAuthCore.challengeValid(p.state)&&GBAuthCore.verifierValid(p.verifier)&&typeof p.code==='string'&&p.code.length>10&&p.code.length<4096,'INVALID_CALLBACK');
 return gbaLock_(()=>{const cache=CacheService.getScriptCache();gbaRate_(cache,'exchange',30);const key='oauth:'+gbaHash_(p.state),raw=cache.get(key);gbaNeed_(raw,'STATE_EXPIRED');const x=JSON.parse(raw);gbaNeed_(x.expires>Date.now()&&x.challenge===gbaHash_(p.verifier),'STATE_MISMATCH');cache.remove(key);return x})}
function gbaExchange_(c,p){const ch=gbaConsume_(p);
 // Fixed Google endpoint, TLS certificate validation, no redirects. No browser ID token accepted.
 const response=UrlFetchApp.fetch('https://oauth2.googleapis.com/token',{method:'post',payload:{code:p.code,client_id:c.client,client_secret:c.secret,redirect_uri:GBA_REDIRECT,grant_type:'authorization_code',code_verifier:p.verifier},muteHttpExceptions:true,followRedirects:false,validateHttpsCertificates:true});
 gbaNeed_(response.getResponseCode()===200,'GOOGLE_EXCHANGE_FAILED');const tokens=JSON.parse(response.getContentText()),jwt=tokens.id_token;
 gbaNeed_(typeof jwt==='string'&&jwt.length<20000&&jwt.split('.').length===3,'IDENTITY_INVALID');
 const claims=JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(jwt.split('.')[1])).getDataAsString('UTF-8'));
 const identity=GBAuthCore.validateClaims(claims,c.client,ch.nonce,Math.floor(Date.now()/1000));return gbaIssue_(c,identity)
}
function gbaIssue_(c,identity){gbaNeed_(GBAuthCore.stagingOwnerAllowed(identity.email,c.owner),'TEST_USER_DENIED');return gbaLock_(()=>{const ss=gbaDb_(c.db),a=gbaSheet_(ss,'auth_accounts'),s=gbaSheet_(ss,'auth_sessions'),accounts=gbaRows_(a,7);gbaRows_(s,6);
 const found=accounts.map((r,i)=>({r,i})).filter(x=>x.r[1]===identity.subject);gbaNeed_(found.length<=1,'ACCOUNT_CONFLICT');const existing=found[0],now=Date.now(),iso=new Date(now).toISOString(),uid=existing?existing.r[0]:'USR-'+Utilities.getUuid();
 if(existing)gbaNeed_(existing.r[4]==='ACTIVE','ACCOUNT_DISABLED');
 const token=gbaRandom_(c.key,'session'),hash=gbaHash_(token),expiresAt=now+30*60000,requests=[];
 if(existing){requests.push(gbaUpdate_(a,existing.i+1,2,[identity.email,identity.name]),gbaUpdate_(a,existing.i+1,6,[iso]))}else requests.push(gbaAppend_(a,[uid,identity.subject,identity.email,identity.name,'ACTIVE',iso,iso]));
 requests.push(gbaAppend_(s,[hash,uid,'ACTIVE',now,expiresAt,'']));gbaBatch_(c.db,requests);
 return {token,expiresAt,account:{userId:uid,name:identity.name,email:identity.email,accountType:'MEMBER',waVerified:false}}
 })}
function gbaSession_(c,p,revoke){gbaNeed_(GBAuthCore.challengeValid(p.token),'SESSION_INVALID');return gbaLock_(()=>{const cache=CacheService.getScriptCache();gbaRate_(cache,'session',120);
 const ss=gbaDb_(c.db),s=gbaSheet_(ss,'auth_sessions'),a=gbaSheet_(ss,'auth_accounts'),hash=gbaHash_(p.token),rows=gbaRows_(s,6),found=rows.map((r,i)=>({r,i})).filter(x=>x.r[0]===hash);
 gbaNeed_(found.length===1,'SESSION_INVALID');const {r,i}=found[0];gbaNeed_(GBAuthCore.activeSession({status:r[2],expiresAt:r[4]},Date.now()),'SESSION_EXPIRED');
 const users=gbaRows_(a,7).filter(x=>x[0]===r[1]&&x[4]==='ACTIVE');gbaNeed_(users.length===1,'ACCOUNT_DISABLED');
 if(revoke){gbaBatch_(c.db,[gbaUpdate_(s,i+1,2,['REVOKED']),gbaUpdate_(s,i+1,5,[Date.now()])]);return {revoked:true}}
 const u=users[0];gbaNeed_(GBAuthCore.stagingOwnerAllowed(u[2],c.owner),'TEST_USER_DENIED');return {expiresAt:r[4],account:{userId:u[0],name:u[3],email:u[2],accountType:'MEMBER',waVerified:false}}
 })}
function gbaJson_(x){return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON)}
function doGet(){return gbaJson_({service:'GASBOLA_AUTH_STAGING',version:'1.0.1',enabled:gbaProps_().getProperty('GB_AUTH_ENABLED')==='true'})}
function doPost(e){try{const raw=e&&e.postData&&e.postData.contents;gbaNeed_(typeof raw==='string'&&raw.length>0&&raw.length<=10000,'INVALID_REQUEST');const p=JSON.parse(raw);gbaNeed_(p&&typeof p.action==='string','INVALID_REQUEST');const c=gbaConfig_(true);let data;
 switch(p.action){case 'auth.begin':data=gbaBegin_(c,p);break;case 'auth.exchange':data=gbaExchange_(c,p);break;case 'session.me':data=gbaSession_(c,p,false);break;case 'session.logout':data=gbaSession_(c,p,true);break;default:throw Error('ACTION_DENIED')}
 return gbaJson_({ok:true,data})
 }catch(err){const m=String(err.message||'');const allowed=['AUTH_NOT_CONFIGURED','AUTH_DISABLED','TEST_USER_DENIED','BUSY','RATE_LIMIT','INVALID_CHALLENGE','INVALID_CALLBACK','STATE_EXPIRED','STATE_MISMATCH','GOOGLE_EXCHANGE_FAILED','SESSION_INVALID','SESSION_EXPIRED','ACCOUNT_DISABLED','ACTION_DENIED','INVALID_REQUEST'];return gbaJson_({ok:false,error:allowed.includes(m)?m:'AUTH_ERROR'})}}

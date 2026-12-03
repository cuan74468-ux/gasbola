'use strict';
(()=>{
 const root=document.querySelector('.gb-loading-account'),help=document.getElementById('gbLoadingHelp'),retry=document.getElementById('gbLoadingRetry');
 if(!root||!help||!retry)return;
 let finished=false;
 retry.addEventListener('click',()=>location.reload());
 const timer=setTimeout(()=>{if(!finished&&root.isConnected){help.hidden=false;document.getElementById('gbLoadingMessage').textContent='Data belum selesai dimuat.'}},6000);
 window.GBAccountLoading={finish(){finished=true;clearTimeout(timer)}};
})();

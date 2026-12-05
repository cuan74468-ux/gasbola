'use strict';
(()=>{const root=document.querySelector('.gb-loading-account'),help=document.getElementById('gbLoadingHelp'),retry=document.getElementById('gbLoadingRetry'),message=document.getElementById('gbLoadingMessage'),progress=document.getElementById('gbBootProgress');if(!root||!help||!retry||!message||!progress)return;
const labels=['Memuat ruang kerja…','Memeriksa akun…','Memuat data klub…','Menyiapkan dashboard…'];let finished=false,completed=0;
function advance(step){if(finished||!root.isConnected||!Number.isInteger(step)||step<1||step>3||step<=completed)return;completed=step;progress.value=completed;message.textContent=labels[completed]}
retry.addEventListener('click',()=>location.reload());
const timer=setTimeout(()=>{if(!finished&&root.isConnected){help.hidden=false;message.textContent='Pemuatan lebih lama dari biasanya.'}},6000);
window.GBAccountLoading=Object.freeze({advance,finish(){finished=true;clearTimeout(timer)}});
})();
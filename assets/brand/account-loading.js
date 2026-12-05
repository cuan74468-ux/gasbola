'use strict';
(()=>{const root=document.querySelector('.gb-loading-account'),help=document.getElementById('gbLoadingHelp'),retry=document.getElementById('gbLoadingRetry'),message=document.getElementById('gbLoadingMessage'),progress=document.getElementById('gbBootProgress'),count=document.getElementById('gbBootCount');if(!root||!help||!retry||!message||!progress||!count)return;
const rows=[...root.querySelectorAll('[data-boot-step]')],labels=['Menghubungkan aplikasi…','Memeriksa akun Google…','Memuat skuad, agenda, pertandingan dan kas sesuai akses…','Menyusun tampilan ruang kerja…'];
let finished=false,completed=0,slow=false;
function paint(){if(finished||!root.isConnected)return;rows.forEach((row,i)=>{const status=i<completed?'ok':i===completed?'busy':'wait';row.dataset.state=status;row.querySelector('.gb-boot-mark').textContent=status==='ok'?'[  OK  ]':status==='busy'?'[ BUSY ]':'[ WAIT ]'});progress.value=completed;count.textContent=completed+' / 4';message.textContent=slow?'Pemuatan lebih lama dari biasanya.':labels[completed]||'Ruang kerja siap.'}
function advance(step){if(finished||!root.isConnected||!Number.isInteger(step)||step<1||step>3||step<=completed)return;completed=step;paint()}
retry.addEventListener('click',()=>location.reload());
const timer=setTimeout(()=>{if(!finished&&root.isConnected){slow=true;help.hidden=false;paint()}},6000);
window.GBAccountLoading=Object.freeze({advance,finish(){finished=true;clearTimeout(timer)}});
paint();
})();
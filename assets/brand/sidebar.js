'use strict';
(()=>{
 const app=document.querySelector('.brand-app .app'),nav=document.getElementById('nav'),button=document.getElementById('gbSidebarToggle');
 if(!app||!nav||!button)return;
 const desktop=matchMedia('(min-width:1024px)'),tablet=matchMedia('(min-width:768px)');
 const key='gb.sidebar.v1';let choice=null;
 try{const value=localStorage.getItem(key);if(value==='compact'||value==='expanded')choice=value}catch{}
 function apply(){
   const active=tablet.matches&&!nav.hidden;
   const compact=active&&(choice?choice==='compact':!desktop.matches);
   app.dataset.sidebar=compact?'compact':'expanded';
   button.hidden=!active;
   button.setAttribute('aria-expanded',String(!compact));
   button.setAttribute('aria-label',compact?'Perluas sidebar':'Ringkas sidebar');
   button.title=button.getAttribute('aria-label');
 }
 button.addEventListener('click',()=>{choice=app.dataset.sidebar==='compact'?'expanded':'compact';try{localStorage.setItem(key,choice)}catch{}apply()});
 desktop.addEventListener('change',apply);tablet.addEventListener('change',apply);
 new MutationObserver(apply).observe(nav,{attributes:true,attributeFilter:['hidden']});apply();
})();

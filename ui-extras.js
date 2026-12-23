// Shared by every page: (1) date/time pickers are readable on dark pages, (2) a button that starts a server call shows a spinner and cannot be tapped again until the call ends.
(function(){
  try{
    var st=document.createElement('style');
    st.textContent='.kbusy{opacity:.7;pointer-events:none;cursor:progress}.kbusy::after{content:"";display:inline-block;width:.9em;height:.9em;margin-left:.55em;vertical-align:-.12em;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:kspin .7s linear infinite}@keyframes kspin{to{transform:rotate(360deg)}}input::-webkit-calendar-picker-indicator{cursor:pointer;opacity:1}';
    (document.head||document.documentElement).appendChild(st);
    var dark=function(){
      var c=getComputedStyle(document.body||document.documentElement).backgroundColor||'',m=c.match(/[\d.]+/g);
      if(!m||m.length<3)return true; if(m.length>3&&Number(m[3])===0)return true;
      return (0.299*m[0]+0.587*m[1]+0.114*m[2])<140;
    };
    var theme=function(){var s=document.getElementById('kx-scheme');if(!s){s=document.createElement('style');s.id='kx-scheme';document.head.appendChild(s);}
      s.textContent=dark()?'input,select,textarea{color-scheme:dark}':'input,select,textarea{color-scheme:light}';};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',theme);else theme();
  }catch(e){}
  var SEL='button,.btn,[role=button],input[type=button],input[type=submit]',last=null,lastT=0;
  document.addEventListener('click',function(e){
    var b=e.target&&e.target.closest?e.target.closest(SEL):null;
    if(b&&!b.disabled&&!b.classList.contains('kbusy')){last=b;lastT=Date.now();}
  },true);
  var mark=function(b,on){
    if(!b)return; b.classList.toggle('kbusy',on);
    if(on){ if(!b.disabled&&(b.tagName==='BUTTON'||b.tagName==='INPUT')){b.disabled=true;b.setAttribute('data-kbusy','1');} }
    else if(b.getAttribute&&b.getAttribute('data-kbusy')){b.disabled=false;b.removeAttribute('data-kbusy');}
  };
  var of=window.fetch; if(!of)return;
  window.fetch=function(input){
    var url='';try{url=String((input&&input.url)||input||'');}catch(e){}
    var b=null;
    if(last&&Date.now()-lastT<1500&&url.indexOf('script.google')>=0&&last.isConnected){b=last;last=null;mark(b,true);}
    var p=of.apply(this,arguments);
    if(b){var done=function(){mark(b,false);};p.then(done,done);}
    return p;
  };
})();

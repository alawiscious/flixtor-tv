/* Display-only playback position for the remote: the site's own bar needs a mouse to appear.
   One source of truth: the <video> element. FlixTor still owns saved progress and sync. */
var FTV_PLAYER_PROGRESS=(function(){
  function clock(seconds){
    seconds=Math.max(0,Math.floor(seconds));var h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;
    return (h?h+':'+(m<10?'0':''):'')+m+':'+(s<10?'0':'')+s;
  }
  function state(video){
    if(!video)return null;var total=Number(video.duration),at=Number(video.currentTime);
    if(!isFinite(total)||total<=0||!isFinite(at))return null;
    at=Math.max(0,Math.min(total,at));
    return {percent:Math.round(at/total*1000)/10,elapsed:clock(at),remaining:'-'+clock(total-at),total:clock(total),paused:!!video.paused};
  }
  function attach(parent,getVideo){
    var old=document.getElementById('ftv-player-progress');if(old)old.remove();
    var root=document.createElement('div');root.id='ftv-player-progress';root.setAttribute('aria-hidden','true');
    var style=document.createElement('style');style.textContent='#ftv-player-progress{position:absolute;left:5vw;right:5vw;bottom:5vh;z-index:2147483200;display:flex;align-items:center;gap:1.2em;padding:.7em 1.1em;border-radius:14px;background:#101820e0;color:#fff;font:24px Arial;font-size:clamp(22px,1.5vw,44px);font-variant-numeric:tabular-nums;opacity:1;transition:opacity .18s ease;pointer-events:none}#ftv-player-progress.ftv-idle{opacity:0;visibility:hidden}#ftv-player-progress .ftv-track{flex:1;height:.45em;border-radius:1em;background:#ffffff38;overflow:hidden}#ftv-player-progress .ftv-fill{display:block;height:100%;width:0;background:#b9ef83}@media(prefers-reduced-motion:reduce){#ftv-player-progress{transition:none}}';root.appendChild(style);
    var elapsed=document.createElement('span'),track=document.createElement('div'),fill=document.createElement('span'),remaining=document.createElement('span');
    track.className='ftv-track';fill.className='ftv-fill';track.appendChild(fill);root.appendChild(elapsed);root.appendChild(track);root.appendChild(remaining);
    root.classList.add('ftv-idle');parent.appendChild(root);
    var idleTimer=null,paintTimer=null,bound=null,destroyed=false,visible=false;
    function video(){try{return getVideo();}catch(_){return null;}}
    function paint(){
      var s=state(video());if(!s)return false;
      elapsed.textContent=(s.paused?'❚❚ ':'')+s.elapsed;remaining.textContent=s.remaining;fill.style.width=s.percent+'%';return true;
    }
    function hide(){
      if(destroyed)return;var v=video();
      // A paused picture keeps its position on screen until playback resumes.
      if(v&&v.paused&&state(v)){idleTimer=setTimeout(hide,4000);paint();return;}
      visible=false;clearInterval(paintTimer);paintTimer=null;root.classList.add('ftv-idle');
    }
    function show(){
      if(destroyed)return false;bind();clearTimeout(idleTimer);
      if(!paint()){hide();return false;}
      root.classList.remove('ftv-idle');
      if(!visible){visible=true;paintTimer=setInterval(paint,500);}
      idleTimer=setTimeout(hide,4000);return true;
    }
    var EVENTS=['pause','play','seeking','seeked'];
    function unbind(){if(bound){EVENTS.forEach(function(n){bound.removeEventListener(n,show);});bound=null;}}
    function bind(){var v=video();if(v===bound)return;unbind();if(v&&v.addEventListener){bound=v;EVENTS.forEach(function(n){v.addEventListener(n,show);});}}
    return {show:show,isVisible:function(){return visible;},destroy:function(){destroyed=true;clearTimeout(idleTimer);clearInterval(paintTimer);unbind();root.remove();}};
  }
  return {clock:clock,state:state,attach:attach};
}());

(function () {
  'use strict';
  if(window.top!==window.self)return;
  if (document.getElementById('ftv') || window.FTV_STARTED) return;
  window.FTV_STARTED=true;
  if(FTV_PLOTS.collector())return;
  var localShell=location.hostname==='127.0.0.1'&&((location.pathname==='/tv')||(location.port==='8765'&&location.pathname==='/FlixTor_TV_Live.html'));
  var shellSnapshot=null;
  if(localShell){try{shellSnapshot=JSON.parse(decodeURIComponent(location.hash.slice(1)));}catch(_){}if(!shellSnapshot)shellSnapshot={path:'/home',items:[]};}
  var incomingPlots=localShell&&shellSnapshot.plotBatch,collectMore=localShell&&shellSnapshot.collectMore;
  if(incomingPlots){try{var priorSnapshot=JSON.parse(sessionStorage.getItem('ftv.beforePlots')||'null');if(priorSnapshot)shellSnapshot=priorSnapshot;}catch(_){} }
  if(localShell){
    if(typeof shellSnapshot.path!=='string'||!/^\/(home$|show\/(movies|tvshows|episodes)$|mylists\/(favorites|watched|recommendations)$|search\/)/.test(shellSnapshot.path))shellSnapshot.path='/home';
    try{var snapshotURL=new URL(shellSnapshot.href);if(snapshotURL.origin!=='https://flixtor.to'||snapshotURL.pathname!==shellSnapshot.path)throw new Error();shellSnapshot.href=snapshotURL.href.split('#')[0];}catch(_){shellSnapshot.href='https://flixtor.to'+shellSnapshot.path;}
    shellSnapshot.watching=(Array.isArray(shellSnapshot.watching)?shellSnapshot.watching:[]).slice(0,100).filter(function(i){return i&&typeof i.title==='string'&&typeof i.url==='string'&&watchURL(i.url)&&typeof i.image==='string';});
    shellSnapshot.pages=Array.isArray(shellSnapshot.pages)?shellSnapshot.pages:[];
    shellSnapshot.items=(Array.isArray(shellSnapshot.items)?shellSnapshot.items:[]).slice(0,400).filter(function(i){return i&&typeof i.title==='string'&&typeof i.url==='string'&&watchURL(i.url)&&typeof i.image==='string';});
  }
  var similarMode=/^#ftv-similar(?:=|$)/.test(location.hash);
  var detailsMode=similarMode||/^#ftv-details(?:=|$)/.test(location.hash);
  // After-watching ratings; same values as backend feedback.RATINGS.
  var RATING_OPTIONS=[['love','Loved it'],['like','Liked it'],['dislike','Didn\u2019t like it'],['hate','Hated it']],RATING_VALUES=RATING_OPTIONS.map(function(o){return o[0];});
  var episodeContext={profileId:'',titles:{}};
  try{var contextHash=/^#ftv-(?:details|play|similar)=(.+)$/.exec(location.hash),contextData=contextHash?JSON.parse(decodeURIComponent(contextHash[1])):null;
    if(contextData&&/^ftv-netflix-[a-f0-9]{16}$|^household$/.test(contextData.profileId)&&contextData.titles&&typeof contextData.titles==='object'){
      episodeContext=contextData;var storedContext=Object.assign({},contextData);delete storedContext.rated;sessionStorage.setItem('ftv.episodeContext.v1',JSON.stringify(storedContext));
    }else if(location.hostname==='flixtor.to'){episodeContext=JSON.parse(sessionStorage.getItem('ftv.episodeContext.v1')||'null')||episodeContext;}
  }catch(_){}
  // Every reader of a title's watched state goes through here (see FTV_HISTORY.titleState).
  function watchedState(item){return FTV_HISTORY.titleState(item,episodeContext.watched,episodeContext.watchedNames);}
  function titleNavigation(item,mode){var url=watchURL(item.url).split('#')[0],ident='flixtor:'+(tv(item)?'tv':'movie')+':'+pid(item),titles={},context;
    // The series' episode facts travel under its id, including an import layer the service only had by name.
    var facts=FTV_HISTORY.episodeFacts(item,episodeContext.titles,episodeContext.episodeNames);if(facts)titles[ident]=facts;
    context={profileId:selectedProfile||episodeContext.profileId||'household',titles:titles};
    // A known rating travels with the title (keyed by id, so it never applies to another title).
    if(item.feedback&&RATING_VALUES.indexOf(item.feedback.rating)!==-1){context.ratings={};context.ratings[ident]=item.feedback.rating;}
    // The resolved watched entry travels the same way: FlixTor pages cannot ask the service.
    var seen=watchedState(item);if(seen.source!=='native'&&seen.source!=='none'){context.watched={};context.watched[ident]={watched:seen.watched,source:seen.source};}
    return url+'#ftv-'+mode+'='+encodeURIComponent(JSON.stringify(context));
  }
  function episodeFacts(){var id=(location.pathname.match(/\/watch\/tv\/(\d+)/)||[])[1];return episodeContext.titles&&episodeContext.titles['flixtor:tv:'+id]||null;}
  var explicitOriginal=!localShell&&/^#ftv-(original|search)$/.test(location.hash);
  // Install this before DOMContentLoaded; never conceal sign-in or explicit native mode.
  var transitionStyle=null,coverTimer=null,coverError='';
  // The cover must always come off: a failure while building the screen, or a stalled load, shows the
  // reason instead of an endless dark screen.
  function coverFailed(reason){
    if(!transitionStyle)return;uncoverSource();
    if(host&&host.isConnected){toast('FlixTor TV could not open this screen: '+reason+' Press Back to return.');return;}
    var banner=document.createElement('div');banner.id='ftv-load-error';banner.setAttribute('role','alert');banner.textContent='FlixTor TV could not open this screen: '+reason+' Press Back to return.';
    banner.setAttribute('style','position:fixed;left:5vw;right:5vw;top:5vh;z-index:2147483647;background:#101820;color:#fff;font:24px Arial;padding:24px;border:2px solid #b9ef83;border-radius:14px');(document.body||document.documentElement).appendChild(banner);
  }
  function coverSource(){
    if(preview||localShell||explicitOriginal||location.hostname!=='flixtor.to'||/^\/(vipsignin|faq|dmca)/.test(location.pathname))return;
    if(!coverTimer){window.addEventListener('error',function(e){if(transitionStyle&&!coverError)coverError=String(e&&e.message||'Script error')+'.';});coverTimer=setTimeout(function(){coverFailed(coverError||'the page took too long to load.');},12000);}
    if(!transitionStyle){transitionStyle=document.createElement('style');transitionStyle.textContent='html{background:#090d12!important}body{visibility:hidden!important}#ftv,#ftv *{visibility:visible!important}';(document.head||document.documentElement).appendChild(transitionStyle);}
  }
  function uncoverSource(){clearTimeout(coverTimer);if(transitionStyle){transitionStyle.remove();transitionStyle=null;}}
  function sourcePath(){return localShell?shellSnapshot.path:location.pathname;}
  function sourceHref(){return localShell?shellSnapshot.href:location.href;}
  function siteRoute(path){return 'https://flixtor.to'+path;}
  function sourceHandoff(){
    if(location.pathname==='/home'&&!window.FTV_WATCHING_LOADED){window.FTV_WATCHING_LOADED=true;FTV_HISTORY.loadWatching(function(root){window.FTV_WATCHING=root?readCards(root):[];refreshCards();sourceHandoff();});return;}
    var pages=[];list(document,'.pagination a[data-p]').filter(function(a){return /Next|Prev/.test(a.textContent);}).slice(0,2).forEach(function(a){var u=new URL(location.href);u.hash='';u.searchParams.set('page',a.getAttribute('data-p'));var sort=a.getAttribute('data-s');if(sort)u.searchParams.set('sort',sort);pages.push({label:a.textContent.trim(),url:u.href});});
    var data={path:location.pathname,href:location.href.split('#')[0],items:all,watching:location.pathname==='/mylists/watched'?all:window.FTV_WATCHING||[],pages:pages,nativeFilters:!!document.querySelector('#yrf-btn,#yrt-btn,#rating-btn'),filterYears:list(document,'a[data-filter="yrf"]').map(function(e){return Number(e.getAttribute('data-val'));}).filter(function(y){return y>=1900&&y<=2100;})};
    location.replace((window.FTV_BRIDGE_ORIGIN||'http://127.0.0.1:8773')+'/tv#'+encodeURIComponent(JSON.stringify(data)));
  }
  var preview = Array.isArray(window.FTV_PREVIEW);
  var all = [], tab = 'Home', query = '', sort = 'Featured',similarSeed=null;
  var filterState=FTV_FILTERS.read(sourceHref());
  function nativeFilters(){return !preview&&(localShell?!!shellSnapshot.nativeFilters:!!document.querySelector('#yrf-btn,#yrt-btn,#rating-btn'));}
  var host, main, stage, nav, footer, dialog = null, returnFocus = null, detailItem = null;
  var demoFavorites = {}, activeSeason = 1, lastMain = null, sourceObserver, busy = false;
  var motion = !window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pendingClose = false;
  // Last control the viewer had on our screen; native page scripts (e.g. the player loading) must not take it.
  var lastHostFocus=null;
  var plotContinueTimer=null;
  var searchKey=null;
  var profilePacks=[],selectedProfile='',profileRequest=null,profilePrompted=false;
  // Last /connection answer from the TV service (0.4.0+). {supported:false} for older services. Read via connectionView().
  var remoteConnection=null,PAIR_ALPHABET='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  try{selectedProfile=sessionStorage.getItem('ftv.recommendationProfile.v1')||'';}catch(_){}
  var recommendationOffline=false,lastRecommendationBundle=null,recommendationRetryTimer=null;
  var recommendations = [], recommendationState = 'idle', recommendationInfo = null, rowPositions = {},recommendationsDirty=false;
  var bridgeOrigin=localShell&&location.port!=='8765'?location.origin:'http://127.0.0.1:8771';
  var connectRecommendations = localShell || /[?&]recommendations=live(?:&|$)/.test(location.search);
  if(localShell&&typeof FTV_RECOMMEND_CACHE!=='undefined'){var cachedPicks=FTV_RECOMMEND_CACHE.load();if(cachedPicks){lastRecommendationBundle=cachedPicks.data;profilePacks=cachedPicks.data.profiles||[];useRecommendationPack(profilePacks.filter(function(p){return p.id===selectedProfile;})[0]||cachedPicks.data);recommendationState='ready';recommendationOffline=true;}}
  var routes = {Home:'/home',Movies:'/show/movies',Series:'/show/tvshows','For You':'/mylists/recommendations','My List':'/mylists/favorites',Watching:'/mylists/watched'};
  var icons = {Home:'⌂',Movies:'▣',Series:'▤','For You':'✧','My List':'♡',Watching:'◷',Search:'⌕'};
  function node(tag, cls, text) {var e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
  function button(text,fn,cls){var e=node('button',cls,text);e.type='button';e.addEventListener('click',fn);return e;}
  function append(parent){for(var i=1;i<arguments.length;i++)if(arguments[i])parent.appendChild(arguments[i]);return parent;}
  function textAt(root,selector){var e=root.querySelector(selector);return e?e.textContent.trim():'';}
  function list(root,selector){return Array.prototype.slice.call(root.querySelectorAll(selector));}
  function watchURL(value){try{var u=new URL(value,'https://flixtor.to');return u.origin==='https://flixtor.to'&&/^\/watch\/(tv|movie)\//.test(u.pathname)?u.href:null;}catch(_){return null;}}
  function pid(item){var m=(item.url||'').match(/\/watch\/(?:tv|movie)\/(\d+)/);return m?m[1]:'';}
  function itemKey(item){return (tv(item)?'tv-':'movie-')+pid(item);}
  function tv(item){return item.url.indexOf('/watch/tv/')!==-1;}
  function episode(item){return /\/season\/\d+\/episode\/\d+/.test(item.url);}
  function typeLabel(item){var m=item.url.match(/\/season\/(\d+)\/episode\/(\d+)/);return m?'S'+m[1]+' · E'+m[2]:(tv(item)?'Series':'Movie');}
  // Session storage holds navigation coordinates only. Lists/progress stay with FlixTor.
  function rememberView(item){try{sessionStorage.setItem('ftv.view.v2',JSON.stringify({path:sourcePath(),tab:tab,item:itemKey(item),sort:sort,query:query,top:stage?stage.scrollTop:0,rails:main?list(main,'.rail').map(function(r){return r.scrollLeft;}):[]}));}catch(_){}}
  function savedView(){try{var state=JSON.parse(sessionStorage.getItem('ftv.view.v2')||'null');return state&&typeof state.path==='string'?state:null;}catch(_){return null;}}
  function tokens(item){return (item.meta||'').split(',').map(function(g){return g.trim();}).filter(Boolean);}
  function shortItem(item){return {id:pid(item),title:item.title,year:item.year,meta:item.meta,image:item.image,url:item.url};}
  function nativeFavorite(item){return list(document,'.favorite[data-pid="'+pid(item)+'"]').filter(function(e){return (!host||!host.contains(e))&&(!e.getAttribute('data-typ')||e.getAttribute('data-typ')===(tv(item)?'t':'m'));})[0];}
  function favorite(item){if(preview)return !!demoFavorites[item.url];var e=nativeFavorite(item);return e?e.classList.contains('fa-heart'):!!item.favorite;}
  function toast(message){var old=host.querySelector('.toast');if(old)old.remove();var e=node('div','toast',message);e.setAttribute('role','status');host.appendChild(e);setTimeout(function(){e.remove();},4200);}
  function focus(e,scroll){if(!e||!e.isConnected)return;try{e.focus({preventScroll:true});}catch(_){e.focus();}if(!host.contains(e))return;if(e.closest('main'))lastMain=e;
    if(scroll!==false){try{e.scrollIntoView({behavior:motion?'smooth':'auto',block:'nearest',inline:'nearest'});}catch(_){e.scrollIntoView(false);}}
  }
  function isVisible(e){return e.getBoundingClientRect().width>0&&!e.disabled;}
  function hostOwnsFocus(){return !!host&&host.isConnected&&!playbackActive&&host.style.display!=='none';}
  function focusFallback(scope){scope=scope||dialog||host;return lastHostFocus&&lastHostFocus.isConnected&&scope.contains(lastHostFocus)&&isVisible(lastHostFocus)?lastHostFocus:scope.querySelector('.actions .primary')||list(scope,'button').filter(isVisible)[0]||null;}
  function reclaimFocus(){if(!hostOwnsFocus())return;var a=document.activeElement;if(a&&a!==document.body&&host.contains(a))return;var target=focusFallback();if(target)focus(target,false);}
  function row(parent,cls){var e=node('div',cls);e.dataset.ftvRow='1';parent.appendChild(e);return e;}
  function readCards(root){var seen={};return FTV_HISTORY.decorateAll(list(root||document,'.flip').map(function(e){var a=e.querySelector('a[href*="/watch/"]'),im=e.querySelector('.front img');if(!a||!im)return null;var u=watchURL(a.getAttribute('href'));if(!u||seen[u])return null;seen[u]=true;var rate=e.querySelector('[title^="Rated:"]'),f=e.querySelector('.favorite'),progress=e.querySelector('.progressInner');var r=rate?(rate.getAttribute('title').match(/Rated:\s*([\d.]+)/)||[])[1]:'';return {title:textAt(e,'.front .card-footer')||im.alt,image:im.getAttribute('src')||im.getAttribute('data-src'),year:textAt(e,'.t12'),meta:textAt(e,'.genres'),rating:r||'',url:u,favorite:f&&f.classList.contains('fa-heart'),progress:progress?Math.min(100,Math.max(0,parseFloat(progress.style.width)||0)):0};}).filter(Boolean));}
  function refreshCards(){all=preview?window.FTV_PREVIEW:localShell?shellSnapshot.items:readCards();}
  function navigateCatalogue(url){
    var target;try{target=new URL(url,'https://flixtor.to');if(target.origin!=='https://flixtor.to'||!/^\/(?:home$|show\/(?:movies|tvshows|episodes)$|mylists\/(?:favorites|watched|recommendations)$|search\/)/.test(target.pathname))throw Error();}catch(_){toast('That catalogue address is unavailable.');return;}
    try{sessionStorage.removeItem('ftv.original.v1');}catch(_){}
    target.hash='ftv-return';
    if(!localShell){location.assign(target.href);return;}
    var req=new XMLHttpRequest(),done=false;req.open('GET',location.origin+'/updates/runtime');req.timeout=2000;
    function go(envelope){if(done)return;done=true;if(envelope&&envelope.manifest&&typeof envelope.payload==='string')target.hash='ftv-runtime='+encodeURIComponent(JSON.stringify({envelope:envelope,hash:'#ftv-return'}));location.assign(target.href);}
    req.onload=function(){try{if(req.status!==200)throw Error();go(JSON.parse(req.responseText));}catch(_){go(null);}};req.onerror=req.ontimeout=function(){go(null);};req.send();
  }
  function gotoRoute(name){
    similarSeed=null;
    try{sessionStorage.removeItem('ftv.original.v1');}catch(_){}
    if(preview){tab=name;filterState.genre='';sort='Featured';render();focus(main.querySelector('button,input')||nav.querySelector('.active'));return;}
    if(name==='Search'||name==='For You'){tab=name;render();focus(main.querySelector('input,button')||nav.querySelector('.active'));if(name==='For You'&&recommendationState==='idle')loadRecommendations();return;}
    var target=routes[name];if(!target)return;
    if(sourcePath()===target){tab=name;render();focus(main.querySelector('button,input')||nav.querySelector('.active'));return;}
    main.classList.add('leaving');navigateCatalogue(siteRoute(target));
  }
  function saveFavorite(item,b){
    if(preview){demoFavorites[item.url]=!demoFavorites[item.url];b.textContent=favorite(item)?'✓ In My List':'+ My List';b.setAttribute('aria-pressed',String(favorite(item)));toast('Preview list updated · live mode uses FlixTor Favorites');return;}
    var native=nativeFavorite(item);if(!native){var u=watchURL(item.url);if(u)location.assign(u+'#ftv-original');return;}
    var before=favorite(item);b.disabled=true;native.click();
    var attempts=0,timer=setInterval(function(){var after=favorite(item);if(after!==before||++attempts===15){clearInterval(timer);b.disabled=false;if(dialog&&!dialog.contains(document.activeElement))focus(b,false);b.textContent=after?'✓ In My List':'+ My List';b.setAttribute('aria-pressed',String(after));toast(after!==before?'FlixTor Favorites updated.':'FlixTor did not confirm the change. Check Sync settings.');}},150);
  }
  function card(item){var b=button('',function(){if(item.reason)showRecommendation(item,b);else showDetail(item,b);},'card');b.setAttribute('aria-label',item.title);b.dataset.item=itemKey(item);b.addEventListener('focus',function(){var section=b.closest('.section');if(section){var note=section.querySelector('.focus-preview');if(!note){note=node('p','focus-preview');section.insertBefore(note,section.querySelector('.rail'));}note.textContent=item.title+' · '+(item.reason||[item.year,typeLabel(item),item.meta].filter(Boolean).join(' · '));}});var art=node('div','poster'),im=node('img');im.src=item.image;im.alt='';im.loading='lazy';im.onerror=function(){im.style.visibility='hidden';};append(art,node('div','poster-fallback',item.title),im);if(favorite(item))art.appendChild(node('span','poster-badge','IN MY LIST'));var watchedLabel=FTV_HISTORY.titleLabel(watchedState(item));if(watchedLabel){art.appendChild(node('span','poster-badge watched-badge','\u2713 WATCHED'));b.setAttribute('aria-label',item.title+', '+watchedLabel);}var body=node('div','card-copy');if(item.reason)b.setAttribute('aria-description',item.reason);append(body,node('span','card-title',item.title),node('span','card-meta',[item.year,typeLabel(item),item.rating?'★ '+item.rating:''].filter(Boolean).join(' · ')));if(item.resume)body.appendChild(node('span','card-meta',FTV_HISTORY.label(item.resume)));append(b,art,body);if(item.progress>0){var p=node('div','progress'),fill=node('span');fill.style.width=item.progress+'%';p.appendChild(fill);b.appendChild(p);}return b;}
  function rail(title,items,note){if(!items.length)return;var sec=node('section','section'),head=node('div','section-head');append(head,node('h2','',title),node('span','muted',note||items.length+' titles'));sec.appendChild(head);sec.appendChild(node('p','focus-preview','Use arrows to explore'));var r=row(sec,'rail');items.forEach(function(i){r.appendChild(card(i));});main.appendChild(sec);}
  function grid(items){var g=node('div','grid');items.forEach(function(i,index){var c=card(i);c.dataset.gridIndex=String(index);g.appendChild(c);});main.appendChild(g);}
  function heading(title,description){var e=node('div','page-heading');append(e,node('p','eyebrow','YOUR TV, SIMPLIFIED'),node('h1','',title));if(description)e.appendChild(node('p','muted',description));main.appendChild(e);}
  function empty(title,description,action){var e=node('div','empty');append(e,node('h2','',title),node('p','',description));if(action){var a=row(e,'actions');a.appendChild(button(action.label,action.fn,'primary'));}main.appendChild(e);}
  function hero(item){var e=node('section','hero');var im=node('img','hero-art');im.src=item.image;im.alt='';im.onerror=function(){im.style.display='none';};var copy=node('div','hero-copy');append(copy,node('p','eyebrow','IN THE SPOTLIGHT'),node('h1','',item.title));copy.appendChild(meta(item));copy.appendChild(node('p','synopsis',item.description||'Make tonight a good story. Explore this '+(tv(item)?'series':'movie')+', save it for later, or find something similar.'));var a=row(copy,'actions');a.appendChild(button(tv(item)?'▶ Explore series':'▶ Movie details',function(){showDetail(item,a.firstChild);},'primary'));a.appendChild(button('More like this',function(){showSimilar(item);},''));append(e,im,copy,node('span','hero-count',preview?'DESIGN PREVIEW':'FLIXTOR CATALOGUE'));main.appendChild(e);}
  function meta(item){var e=node('div','meta');[item.year,tv(item)?'Series':'Movie',item.meta].filter(Boolean).forEach(function(t){e.appendChild(node('span','',t));});if(item.rating)e.appendChild(node('span','rating','★ '+item.rating+' / 10'));else e.appendChild(node('span','muted','Not yet rated'));if(item.certification)e.appendChild(node('span','',item.certification));return e;}
  function changeCatalogueFilter(key,value){
    var target;
    try{var base=new URL(nativeFilters()?sourceHref():siteRoute(sourcePath()));if(!nativeFilters()){[['yrf',filterState.from],['yrt',filterState.to],['rating',filterState.rating],['genre',filterState.genre],['sort',filterState.sort]].forEach(function(pair){if(pair[1])base.searchParams.set(pair[0],String(pair[1]));});}target=FTV_FILTERS.target(base.href,key,value);}catch(error){toast(error.message);return;}
    if(key==='reset')sort='Featured';
    if(nativeFilters()){
      rememberView({url:''});
      try{sessionStorage.setItem('ftv.filterFocus.v1',JSON.stringify({path:sourcePath(),key:key}));sessionStorage.removeItem('ftv.original.v1');}catch(_){}
      main.classList.add('leaving');navigateCatalogue(target);return;
    }
    filterState=FTV_FILTERS.read(target);render();focus(main.querySelector('[data-filter-key="'+key+'"]')||main.querySelector('.filters button'));
  }
  function chooseFilterYear(key,label,value){
    var origin=document.activeElement,years=localShell&&Array.isArray(shellSnapshot.filterYears)?shellSnapshot.filterYears.slice():[];
    if(!years.length)for(var y=new Date().getFullYear()+1;y>=1900;y--)years.push(y);
    years=years.filter(function(y,i,a){return y>=1900&&y<=2100&&a.indexOf(y)===i;}).sort(function(a,b){return b-a;});
    function pick(title,options,selected,fn){choice(title,options,selected,fn);returnFocus=origin;}
    pick(label,['Any year'].concat(years.slice(0,12).map(String),['Older years…']),value?String(value):'Any year',function(v){
      if(v==='Older years…'){
        var decades=[];years.forEach(function(y){var d=Math.floor(y/10)*10;if(decades.indexOf(d)<0)decades.push(d);});
        pick('Choose a decade',decades.map(function(d){return d+'–'+(d+9);}),'',function(d){
          var first=Number(d.slice(0,4));pick(label,years.filter(function(y){return y>=first&&y<=first+9;}).map(String),String(value),function(year){changeCatalogueFilter(key,year);});
        });
      }else changeCatalogueFilter(key,v==='Any year'?0:Number(v));
    });
  }
  function filters(){
    var f=row(main,'filters'),genres=FTV_FILTERS.genres(),selectedGenre=filterState.genre||'All genres';
    var g=button('Genre: '+selectedGenre,function(){choice('Choose a genre',genres,selectedGenre,function(v){changeCatalogueFilter('genre',v);});},'chip');g.dataset.filterKey='genre';
    var sortNames={'':'Featured',latest:'Newest',name:'Title A–Z',best:'Top rated'},selectedSort=nativeFilters()?sortNames[filterState.sort||'']:sort;
    var s=button('Sort: '+selectedSort,function(){choice('Sort titles',['Featured','Newest','Title A–Z','Top rated'],selectedSort,function(v){if(nativeFilters())changeCatalogueFilter('sort',{'Featured':'','Newest':'latest','Title A–Z':'name','Top rated':'best'}[v]);else{sort=v;render();focus(main.querySelector('.filters button'));}});},'chip');s.dataset.filterKey='sort';
    var from=button('From year: '+(filterState.from||'Any'),function(){chooseFilterYear('yrf','Released from',filterState.from);},'chip');from.dataset.filterKey='yrf';
    var to=button('To year: '+(filterState.to||'Any'),function(){chooseFilterYear('yrt','Released through',filterState.to);},'chip');to.dataset.filterKey='yrt';
    var minimum=button('Rating: '+(filterState.rating?filterState.rating+'+':'Any'),function(){choice('Minimum rating',['Any rating','9+','8+','7+','6+','5+','4+','3+','2+','1+'],filterState.rating?filterState.rating+'+':'Any rating',function(v){changeCatalogueFilter('rating',v==='Any rating'?0:parseInt(v,10));});},'chip');minimum.dataset.filterKey='rating';
    append(f,g,s,from,to,minimum);
    if(filterState.genre||filterState.from||filterState.to||filterState.rating||filterState.sort){var reset=button('Reset filters',function(){changeCatalogueFilter('reset',0);},'chip');reset.dataset.filterKey='reset';f.appendChild(reset);}
    main.appendChild(node('p','hint',nativeFilters()?'Genre, release year and rating apply across '+(sourcePath().indexOf('/mylists/')===0?'your FlixTor list.':'the FlixTor catalogue.'):'Genre, release year and rating filter this collection.'));
  }
  function filtered(items){var out=items.filter(function(i){return nativeFilters()||FTV_FILTERS.matches(i,filterState);});if(sort==='Newest')out.sort(function(a,b){return Number(b.year)-Number(a.year);});if(sort==='Title A–Z')out.sort(function(a,b){return a.title.localeCompare(b.title);});if(sort==='Top rated')out.sort(function(a,b){return Number(b.rating||0)-Number(a.rating||0);});return out;}
  function render(){
    if(!main)return;main.classList.remove('leaving');main.textContent='';main.classList.remove('page-enter');void main.offsetWidth;main.classList.add('page-enter');stage.scrollTop=0;
    list(nav,'button').forEach(function(b){var yes=b.dataset.tab===tab;b.classList.toggle('active',yes);b.setAttribute('aria-current',yes?'page':'false');});
    if(similarSeed){renderSimilar();return;}
    if(tab==='Home'){
      rail('Continue watching',(localShell?shellSnapshot.watching||[]:all).filter(function(i){return i.resume&&!i.resume.complete;}).sort(function(a,b){return b.resume.timestamp-a.resume.timestamp;}),'Your FlixTor progress');
      if(all.length)hero(all[0]);else heading('Your evening, simplified.');
      if(recommendations.length)rail('Picked for you',recommendations.slice(0,12),recommendationInfo?recommendationInfo.scope:'Imported history · Gorse');
      rail('Featured tonight',all.slice(0,12),'Explore with ← →');rail('New episodes',all.filter(episode));rail('Series to settle into',all.filter(function(i){return tv(i)&&!episode(i);}));rail('Movie night',all.filter(function(i){return !tv(i);}));
    }else if(tab==='Movies'||tab==='Series'){
      heading(tab,preview?'Explore the sample collection.':'Titles from the current FlixTor catalogue page.');filters();var collection=filtered(all.filter(function(i){return tab==='Series'?(tv(i)&&!episode(i)):!tv(i);}));if(collection.length)grid(collection);else empty('Nothing matches these filters','Try a wider release-year range, a lower minimum rating, or reset your filters.');if(!preview)sourcePagination();
    }else if(tab==='My List'){
      heading('My List',preview?'Preview your list interactions.':'Your existing FlixTor Favorites.');var favorites=preview?all.filter(favorite):all;if(favorites.length||filterState.from||filterState.to||filterState.rating){filters();var selectedFavorites=filtered(favorites);if(selectedFavorites.length)grid(selectedFavorites);else empty('Nothing matches these filters','Try a wider release-year range or a lower minimum rating.',{label:'Reset filters',fn:function(){changeCatalogueFilter('reset',0);}});}else empty('Save something for a good night in',preview?'Select a title and choose + My List. This preview resets when reloaded.':'Your FlixTor Favorites are empty on this device. Use your existing Sync Code to bring in your list.',{label:preview?'Browse titles':'Open Sync settings',fn:preview?function(){gotoRoute('Home');}:syncSettings});
    }else if(tab==='Watching'){
      heading('Watching','Your FlixTor history · open a title to resume the last episode or choose another.');if(!preview&&(all.length||filterState.from||filterState.to||filterState.rating)){filters();var watching=filtered(all);if(watching.length)grid(watching);else empty('Nothing matches these filters','Try a wider release-year range or a lower minimum rating.');}else empty('Your next episode belongs here',preview?'Your real FlixTor history will appear in live mode. No viewing progress has been invented.':'No viewing history is available on this device. Check your existing FlixTor Sync Code.',{label:'Sync settings',fn:syncSettings});
    }else if(tab==='For You'){
      heading('For You',recommendationInfo?recommendationInfo.scope+' · '+recommendationInfo.seedCount+' matched interests':'Recommendations shaped by your imported history.');
      if(recommendationOffline||recommendationInfo&&recommendationInfo.stale)main.appendChild(node('p','notice',(recommendationOffline?connectionView().offline:'Saved picks · refreshing recommendations.')+(recommendationInfo&&recommendationInfo.generatedAt?' Generated '+new Date(recommendationInfo.generatedAt).toLocaleDateString()+'.':'')+' Feedback needs the recommendation server.'));
      var profileTools=row(main,'actions');profileTools.appendChild(button('Recommendations for: '+(recommendationInfo&&recommendationInfo.profileName||'Choose profile'),profileChooser,'solid'));
      if(recommendations.length){
        rail('Your next watch',recommendations.slice(0,12),'History + your feedback');
        rail('More to explore',recommendations.slice(12),'From the matched catalogue');
        var tools=row(main,'actions');tools.appendChild(button('Refresh recommendations',loadRecommendations,'solid'));tools.appendChild(button('How picks work',recommendationHelp,'solid'));
      }else if(recommendationState==='loading'||recommendationInfo&&recommendationInfo.cacheStatus==='updating')empty('Finding your next watch…','Connecting to your recommendation server. This takes a few seconds.');
      else if(!connectRecommendations)empty('Your taste belongs here','The live TV app connects to Gorse on your Mac.',{label:'Browse titles',fn:function(){gotoRoute('Home');}});
      else{var cv=connectionView();empty('Recommendations are unavailable',cv.failure,{label:cv.retry,fn:cv.retry==='Pair again'&&cv.pairable?connectionDialog:loadRecommendations});}
    }else if(tab==='Search'){renderSearch();}
    if(!all.length&&tab==='Home')empty('The catalogue is still loading','Open the original site to sign in, then return to TV view.',{label:'Original site',fn:showOriginal});
    footer.lastChild.textContent=tab==='For You'&&recommendations.length?recommendations.length+' suggestions · Gorse':preview?'Sample catalogue · preview only':all.length+' titles · FlixTor storage';
  }
  function preserveRender(){
    var current=document.activeElement,id=current&&current.dataset.item,navTab=current&&current.dataset.tab;
    var label=current&&current.getAttribute('aria-label'),top=stage.scrollTop;
    var rails=list(main,'.rail').map(function(r){return r.scrollLeft;});
    render();list(main,'.rail').forEach(function(r,i){r.scrollLeft=rails[i]||0;});stage.scrollTop=top;
    if(id)focus(main.querySelector('[data-item="'+id+'"]'),false);
    else if(navTab)focus(nav.querySelector('[data-tab="'+navTab+'"]'),false);
    else if(label)focus(list(main,'button,input').filter(function(e){return e.getAttribute('aria-label')===label;})[0],false);
    if(!host.contains(document.activeElement))focus(main.querySelector('button,input')||nav.querySelector('.active'),false);
  }
  function updateRequest(action,value,done){
    var req=new XMLHttpRequest();req.open('POST',bridgeOrigin+'/updates/'+action);req.setRequestHeader('Content-Type','application/json');req.setRequestHeader('X-FTV-Update-Token',window.FTV_UPDATE_TOKEN||'');req.timeout=12000;
    req.onload=function(){try{if(req.status!==200)throw new Error();done(null,JSON.parse(req.responseText));}catch(_){done(new Error('Update service unavailable'));}};
    req.onerror=req.ontimeout=function(){done(new Error('Update service unavailable'));};req.send(JSON.stringify(value));
  }
  function appUpdates(){
    var wrap=startDialog('App updates',document.activeElement),status=node('p','synopsis','Checking the installed version…'),tools=row(wrap,'actions');wrap.insertBefore(status,tools);
    wrap.appendChild(node('p','hint','Updates apply when you reopen FlixTor. Playback is never reloaded. The saved version works if the update server is unavailable.'));
    function draw(data){
      status.textContent='Running '+FTV_VERSION+'. Saved on TV: '+data.current+'.'+(data.pending?' Update '+data.pending+' is ready.':'')+(data.error?' '+data.error+'.':'');tools.textContent='';
      var check=button('Check for updates',function(){check.disabled=true;status.textContent='Checking for a signed update…';updateRequest('check',{},function(err,data){if(err){status.textContent='Update check failed. Your saved version remains available.';check.disabled=false;}else draw(data);});},'solid');tools.appendChild(check);
      if(data.pending)tools.appendChild(button('Apply update',function(){location.assign('https://flixtor.to/home');},'primary'));
      if(data.previous)tools.appendChild(button('Use previous version',function(){updateRequest('rollback',{},function(err,data){if(err||!data.rolledBack){status.textContent='Could not restore the previous version.';return;}location.assign('https://flixtor.to/home');});},'solid'));
      focus(check);
    }
    var req=new XMLHttpRequest();req.open('GET',bridgeOrigin+'/updates/status');req.timeout=5000;req.onload=function(){try{if(req.status!==200)throw new Error();draw(JSON.parse(req.responseText));}catch(_){status.textContent='The updater needs its matching TizenBrew service. Reopen TizenBrew and try again.';}};req.onerror=req.ontimeout=function(){status.textContent='The updater service is unavailable.';};req.send();
  }
  function startPlotCollection(){
    var wrap=startDialog('Story descriptions',document.activeElement),status=node('p','synopsis','Checking description coverage…');wrap.appendChild(status);
    var req=new XMLHttpRequest();req.open('GET',bridgeOrigin+'/plots');req.timeout=12000;
    req.onload=function(){try{var data=JSON.parse(req.responseText);if(req.status!==200||!Array.isArray(data.items))throw new Error();status.textContent=data.collected+' of '+data.total+' descriptions saved. '+data.remaining+' remaining.';
      if(data.items.length){var go=button('Collect next batch',function(){try{sessionStorage.setItem('ftv.beforePlots',JSON.stringify(shellSnapshot));}catch(_){}FTV_PLOTS.launch(data.items);},'primary');wrap.appendChild(go);focus(go);}
      else status.textContent+=data.deferred?' Some titles could not be read; they will retry after an hour.':' Collection is complete. The local model can now index these stories.';
    }catch(_){status.textContent='Cannot reach the Mac. Keep the recommendation relay running and try again.';}};
    req.onerror=req.ontimeout=function(){status.textContent='Cannot reach the Mac. Try again shortly.';};req.send();
  }
  function savePlotBatch(batch,more){
    tab='For You';render();var wrap=startDialog('Saving story descriptions',nav.querySelector('.active')),status=node('p','synopsis','Saving this batch to your Mac…');wrap.appendChild(status);
    try{sessionStorage.setItem('ftv.pendingPlots',JSON.stringify({batch:batch,more:more}));}catch(_){}
    var req=new XMLHttpRequest();req.open('POST',bridgeOrigin+'/plots');req.setRequestHeader('Content-Type','application/json');req.timeout=12000;
    function failed(){status.textContent='This batch is waiting to save. Keep the Mac running, then retry.';var retry=button('Retry saving',function(){savePlotBatch(batch,more);},'primary');wrap.appendChild(retry);focus(retry);}
    req.onload=function(){try{var data=JSON.parse(req.responseText);if(req.status!==200||!data.coverage)throw new Error();sessionStorage.removeItem('ftv.pendingPlots');history.replaceState(null,'','#'+encodeURIComponent(JSON.stringify(shellSnapshot)));status.textContent=data.coverage.collected+' of '+data.coverage.total+' descriptions saved on your Mac.';
      if(more&&data.coverage.items.length){status.textContent+=' Continuing in a moment…';plotContinueTimer=setTimeout(function(){FTV_PLOTS.launch(data.coverage.items);},2500);var stop=button('Stop collection',function(){clearTimeout(plotContinueTimer);status.textContent='Progress saved. You can resume collection here anytime.';stop.disabled=true;},'solid');wrap.appendChild(stop);focus(stop);}
      else status.textContent+=data.coverage.deferred?' Unavailable descriptions can retry later.':' Progress saved. You can resume collection anytime.';
    }catch(_){failed();}};req.onerror=req.ontimeout=failed;req.send(JSON.stringify(batch));
  }
  var catalogueFingerprint='';
  function sharePublicCatalogue(){
    if(preview||!localShell)return;
    var seen={},cards=all.filter(function(i){var id=itemKey(i);if(episode(i)||!i.meta||seen[id])return false;seen[id]=true;return true;});
    var fingerprint=cards.map(function(i){return i.url;}).join('|');if(!cards.length||fingerprint===catalogueFingerprint)return;catalogueFingerprint=fingerprint;
    var payload=cards.slice(0,160).map(function(i){return [new URL(i.url).pathname,i.title,String(i.year),i.meta,i.image];});
    var req=new XMLHttpRequest();req.open('POST',bridgeOrigin+'/catalogue');req.setRequestHeader('Content-Type','application/json');req.timeout=10000;
    req.onload=function(){if(req.status===202){setTimeout(function(){if(recommendationState!=='loading')loadRecommendations();},8000);}};
    req.send(JSON.stringify(payload));
  }
  function useRecommendationPack(data){
    var chosen=data||{};episodeContext={profileId:chosen.id||selectedProfile||'household',titles:chosen.episodeProgress||{},watched:chosen.watched&&typeof chosen.watched==='object'?chosen.watched:{},watchedNames:chosen.watchedNames&&typeof chosen.watchedNames==='object'?chosen.watchedNames:{},episodeNames:chosen.importedEpisodeNames&&typeof chosen.importedEpisodeNames==='object'?chosen.importedEpisodeNames:{}};
    recommendations=(chosen.items||[]).slice(0,24).filter(function(i){return typeof i.title==='string'&&typeof i.url==='string'&&watchURL(i.url)&&typeof i.image==='string'&&/^https:\/\/img\.xcdn\.to\//.test(i.image);}).map(function(i){return {title:i.title,year:String(i.year||''),meta:String(i.meta||''),image:i.image,url:watchURL(i.url),reason:String(i.reason||'From your imported history'),rating:String(i.rating||''),feedback:i.feedback||{},profileId:chosen.id||'household'};});
    recommendationInfo={seedCount:Number(chosen.seedCount)||0,model:String(chosen.model||'Genre similarity'),scope:String(chosen.scope||'Imported history'),profileName:String(chosen.name||'Household · Amazon unassigned'),stale:!!chosen.stale,cacheStatus:chosen.cacheStatus||'fresh',generatedAt:chosen.generatedAt||null};
  }
  // The one place that turns the service's connection state into wording and actions.
  function connectionView(){
    var c=remoteConnection||{supported:false},pairable=!!(c.supported&&localShell&&window.FTV_UPDATE_TOKEN);
    if(c.supported&&c.paired){
      if(c.error==='remote-403')return {kind:'removed',pairable:pairable,status:'Connection removed on the server.',failure:'This TV\u2019s recommendation connection was removed. Ask for a new pairing code.',offline:'Saved picks \u00b7 connection removed.',hint:'Pair this TV again to load profiles.',retry:'Pair again'};
      if(c.error==='remote-401')return {kind:'invalid',pairable:pairable,status:'This connection is no longer valid.',failure:'This TV needs to be paired again. Ask for a new pairing code.',offline:'Saved picks \u00b7 pair this TV again.',hint:'Pair this TV again to load profiles.',retry:'Pair again'};
      return {kind:'remote',pairable:pairable,status:'Connected as '+c.label+'.',failure:'Cannot reach the recommendation server. Check this TV\u2019s internet connection, then retry. Your lists and browsing still work.',offline:'Saved picks \u00b7 recommendation server unavailable.',hint:'Profiles load from your recommendation server.',retry:'Try again'};
    }
    return {kind:c.supported?'lan':'unsupported',pairable:pairable,status:c.supported?'Using the recommendation server on your home network.':'',failure:'Keep the Mac and Gorse running, then retry. Your lists and browsing still work.'+(pairable?' Not on the home network? Connect this TV with a pairing code.':''),offline:'Saved picks \u00b7 Mac unavailable.',hint:'Profiles load from your recommendation server. Keep the Mac running.'+(pairable?' Away from home? Use Connect to recommendations.':''),retry:'Try again'};
  }
  function refreshConnection(done){
    if(preview||!localShell){if(done)done();return;}
    var req=new XMLHttpRequest();req.open('GET',bridgeOrigin+'/connection');req.timeout=5000;
    function settle(v){remoteConnection=v&&typeof v.paired==='boolean'?{supported:true,paired:v.paired,label:String(v.label||'').slice(0,40),profiles:(Array.isArray(v.profiles)?v.profiles:[]).filter(function(p){return p&&typeof p.id==='string'&&typeof p.name==='string';}),error:String(v.error||'')}:{supported:false};if(done)done();}
    req.onload=function(){var v=null;try{if(req.status===200)v=JSON.parse(req.responseText);}catch(_){v=null;}settle(v);};
    req.onerror=req.ontimeout=function(){settle(null);};req.send();
  }
  function connectionRequest(route,value,done){
    var req=new XMLHttpRequest();req.open('POST',bridgeOrigin+route);req.setRequestHeader('Content-Type','application/json');req.setRequestHeader('X-FTV-Update-Token',window.FTV_UPDATE_TOKEN||'');req.timeout=20000;
    req.onload=function(){var v={};try{v=JSON.parse(req.responseText)||{};}catch(_){}done(req.status,v);};
    req.onerror=req.ontimeout=function(){done(0,{});};req.send(JSON.stringify(value));
  }
  // Switching between home relay and paired server: drop picks from the other source before reloading.
  function switchRecommendationSource(profileId){
    clearTimeout(recommendationRetryTimer);profilePacks=[];recommendations=[];recommendationInfo=null;lastRecommendationBundle=null;recommendationOffline=false;recommendationState='idle';
    selectedProfile=profileId||'';try{if(profileId)sessionStorage.setItem('ftv.recommendationProfile.v1',profileId);else sessionStorage.removeItem('ftv.recommendationProfile.v1');}catch(_){}
    var old=dialog;dialog=null;detailItem=null;if(old)old.remove();tab='For You';render();loadRecommendations();focus(main.querySelector('button'));
  }
  function connectionDialog(){
    var wrap=startDialog('Recommendation connection',document.activeElement);wrap.appendChild(node('h1','','Connect to recommendations'));
    var status=node('p','synopsis','Checking this TV\u2026');status.setAttribute('role','status');wrap.appendChild(status);var body=node('div','pair-body');wrap.appendChild(body);
    function draw(){
      body.textContent='';var c=remoteConnection||{supported:false},view=connectionView();
      if(!view.pairable){status.textContent=c.supported?'Open this from the FlixTor TV home screen to pair.':'Pairing needs the newer FlixTor TV service. Re-add the module in TizenBrew, then try again.';focus(wrap.querySelector('button'));return;}
      if(!c.paired){codeEntry();return;}
      status.textContent=view.status+' Profile: '+(c.profiles.map(function(p){return p.name;}).join(', ')||'none')+'.';
      var tools=row(body,'actions');
      tools.appendChild(button('Pair with a new code',codeEntry,'solid primary'));
      tools.appendChild(button('Remove connection',function(){choice('Remove this TV\u2019s connection?',['Keep connection','Remove connection'],'Keep connection',function(v){if(v!=='Remove connection')return;connectionRequest('/connection/forget',{},function(code){if(code!==200){toast('Could not remove the connection. Reopen FlixTor and try again.');return;}refreshConnection(function(){toast('This TV uses the home network again.');switchRecommendationSource('');});});});},'solid'));
      focus(tools.querySelector('button'));
    }
    function codeEntry(){
      body.textContent='';var code='';status.textContent='Enter the 8-character pairing code. A code works once and expires after 15 minutes.';
      var display=node('p','pair-code');display.setAttribute('aria-live','polite');body.appendChild(display);
      function show(){var padded=(code+'\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022').slice(0,8);display.textContent=padded.slice(0,4)+'-'+padded.slice(4);display.setAttribute('aria-label','Code: '+(code.split('').join(' ')||'empty'));}
      var keys=node('div','keyboard pair-keyboard');PAIR_ALPHABET.split('').forEach(function(ch,i){if(i%8===0)row(keys,'keyboard-line');keys.lastChild.appendChild(button(ch,function(){if(code.length<8){code+=ch;show();}if(code.length===8)focus(connect);}));});
      var tools=row(keys,'keyboard-line'),connect=button('Connect',submit,'wide solid primary');append(tools,connect,button('Delete',function(){code=code.slice(0,-1);show();},'wide'),button('Clear',function(){code='';show();},'wide'));body.appendChild(keys);
      function submit(){
        if(code.length!==8){status.textContent='Enter all 8 characters, then select Connect.';return;}
        connect.disabled=true;status.textContent='Connecting\u2026';
        connectionRequest('/pair',{code:code},function(result,v){
          connect.disabled=false;
          if(result===200&&v&&v.paired){remoteConnection={supported:true,paired:true,label:String(v.label||''),profiles:(v.profiles||[]).filter(function(p){return p&&typeof p.id==='string'&&typeof p.name==='string';}),error:''};toast('Connected. Loading recommendations\u2026');switchRecommendationSource(remoteConnection.profiles[0]&&remoteConnection.profiles[0].id);return;}
          status.textContent=result===401?'That code is wrong or has expired. Ask for a new code.':result===429?'Too many attempts. Wait a minute, then try again.':result===403?'Reopen FlixTor from TizenBrew, then try again.':result===400?'Enter all 8 characters, then select Connect.':'Cannot reach the recommendation server. Check this TV\u2019s internet connection, then try again.';
          code='';show();focus(keys.querySelector('button'));
        });
      }
      show();focus(keys.querySelector('button'));
    }
    refreshConnection(function(){if(wrap.isConnected!==false&&dialog&&dialog.contains(wrap))draw();});
  }
  function profileChooser(){
    profilePrompted=true;
    if(!preview&&!localShell){location.assign(siteRoute('/home'));return;}
    var wrap=startDialog('Recommendation profiles',document.activeElement);append(wrap,node('h1','','Who are recommendations for?'),node('p','notice','Each profile has separate recommendations and feedback. FlixTor My List and playback progress still use the current FlixTor Sync Code.'));
    var view=connectionView();
    if(!profilePacks.length){wrap.appendChild(node('p','muted',view.hint));wrap.appendChild(button('Load profiles',function(){profileRequest=dialog;loadRecommendations();},'primary'));}
    if(view.pairable)wrap.appendChild(button(remoteConnection.paired?'Recommendation connection':'Connect to recommendations',connectionDialog,'solid'));
    profilePacks.forEach(function(p){var line=row(wrap,'choice-row');line.appendChild(button((p.id===selectedProfile?'✓ ':'')+p.name,function(){selectedProfile=p.id;try{sessionStorage.setItem('ftv.recommendationProfile.v1',p.id);}catch(_){}useRecommendationPack(p);var old=dialog;dialog=null;detailItem=null;if(old)old.remove();tab='For You';render();focus(main.querySelector('button'));},'solid'));});
    focus(wrap.querySelector('.choice-row button')||wrap.querySelector('button'));
  }
  function loadRecommendations(){
    if(!connectRecommendations||recommendationState==='loading')return;
    recommendationState='loading';if(tab==='For You')preserveRender();
    var requestTab=tab,request=new XMLHttpRequest();request.open('GET',bridgeOrigin+'/recommendations');request.timeout=12000;
    var finished=false;
    function finish(ok){
      if(finished)return;finished=true;recommendationState=ok||recommendations.length?'ready':'error';if(!ok){profileRequest=null;recommendationOffline=!!lastRecommendationBundle;}
      function rerender(){if(!dialog&&(tab==='For You'||tab==='Home'))preserveRender();}
      if(ok)rerender();else refreshConnection(rerender);
    }
    request.onload=function(){
      try{if(request.status!==200)throw new Error();var data=JSON.parse(request.responseText);
        if(data.engine!=='gorse'||!Array.isArray(data.items))throw new Error();
        if(lastRecommendationBundle&&Array.isArray(data.profiles))data.profiles=data.profiles.map(function(pack){if(pack.cacheStatus!=='updating'||pack.items&&pack.items.length)return pack;var old=(lastRecommendationBundle.profiles||[]).filter(function(p){return p.id===pack.id;})[0];return old&&old.items&&old.items.length?Object.assign({},pack,{items:old.items,generatedAt:old.generatedAt,stale:true}):pack;});
        profilePacks=(Array.isArray(data.profiles)?data.profiles:[]).filter(function(p){return p&&typeof p.id==='string'&&typeof p.name==='string'&&Array.isArray(p.items);});
        var chosen=profilePacks.filter(function(p){return p.id===selectedProfile;})[0]||data;
        lastRecommendationBundle=data;recommendationOffline=false;if(typeof FTV_RECOMMEND_CACHE!=='undefined')FTV_RECOMMEND_CACHE.save(data);useRecommendationPack(chosen);if(chosen.cacheStatus==='updating'){clearTimeout(recommendationRetryTimer);recommendationRetryTimer=setTimeout(loadRecommendations,2500);}var requestedDialog=profileRequest;profileRequest=null;finish(true);
        if(profilePacks.length&&!pendingClose&&((requestedDialog&&dialog===requestedDialog)||(!requestedDialog&&!selectedProfile&&!profilePrompted&&!dialog&&tab===requestTab&&(tab==='Home'||tab==='For You')))){profileChooser();}
      }catch(_){finish(false);}
    };request.onerror=request.ontimeout=function(){finish(false);};request.send();
  }
  function sourcePagination(){if(localShell){if((shellSnapshot.pages||[]).length){var paging=row(main,'actions');shellSnapshot.pages.forEach(function(p){if(watchURL(p.url))return;try{var u=new URL(p.url);if(u.origin!=='https://flixtor.to'||u.pathname!==shellSnapshot.path)return;}catch(_){return;}paging.appendChild(button(p.label,function(){navigateCatalogue(p.url);}));});}return;}var existing=list(document,'a').filter(function(e){return !host.contains(e)&&(/Next/.test(e.textContent)||/Prev/.test(e.textContent))&&e.closest('.pagination');});if(!existing.length)return;var r=row(main,'actions');existing.slice(0,2).forEach(function(a){r.appendChild(button(a.textContent.trim(),function(){a.click();toast('Loading FlixTor catalogue page…');}));});}
  function fullSearchPage(){return !preview&&/^\/search\//.test(sourcePath());}
  function searchedQuery(){try{return decodeURIComponent(sourcePath().slice('/search/'.length));}catch(_){return '';}}
  function runCatalogueSearch(){
    var term=query.trim().slice(0,64);if(!term){toast('Enter a movie or series title first.');return;}
    if(preview){toast('Preview searches the sample collection. Live mode searches all FlixTor.');return;}
    rememberView({url:''});try{sessionStorage.removeItem('ftv.original.v1');}catch(_){}
    navigateCatalogue(siteRoute('/search/'+encodeURIComponent(term)));
  }
  function renderSearch(){
    heading('Find your next watch',preview?'Search the sample collection.':'Search the full FlixTor catalogue. Select Search after entering a title.');
    var r=row(main,'search-row'),input=node('input','search-input');input.type='search';input.maxLength=64;input.value=query;input.placeholder='Movie or series title';input.setAttribute('aria-label','Search titles');r.appendChild(input);r.appendChild(button('Search',runCatalogueSearch,'solid primary'));
    input.addEventListener('input',function(){query=input.value;renderResults();});
    var keys=node('div','keyboard');'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('').forEach(function(ch,i){if(i%9===0)row(keys,'keyboard-line');keys.lastChild.appendChild(button(ch,function(){if(query.length<64)query+=ch;input.value=query;renderResults();}));});
    var tools=row(keys,'keyboard-line');append(tools,button('Search',runCatalogueSearch,'wide solid primary'),button('Space',function(){if(query.length<64)query+=' ';input.value=query;renderResults();},'wide'),button('Delete',function(){query=query.slice(0,-1);input.value=query;renderResults();},'wide'),button('Clear',function(){query='';input.value='';renderResults();},'wide'));var workspace=node('div','search-workspace'),keyPanel=node('div','search-key-panel');keyPanel.appendChild(keys);workspace.appendChild(keyPanel);main.appendChild(workspace);searchKey=null;list(keys,'button').forEach(function(b){b.addEventListener('focus',function(){searchKey=b;});});
    if(!preview){var a=row(keyPanel,'actions');a.appendChild(button('Open original search',nativeSearch,'solid'));}
    workspace.appendChild(node('div','search-results'));renderResults();
  }
  function renderResults(){
    var box=main.querySelector('.search-results');if(!box)return;box.textContent='';
    var full=fullSearchPage(),matches=full?all:all.filter(function(i){return i.title.toLowerCase().indexOf(query.trim().toLowerCase())!==-1;});
    box.appendChild(node('p','muted small',full?'FlixTor results for “'+searchedQuery()+'” · '+matches.length+' titles':preview?matches.length+' sample matches':'Loaded-page matches · select Search for the full catalogue'));
    if(matches.length){var g=node('div','grid');(full?matches:matches.slice(0,12)).forEach(function(i,n){var c=card(i);c.dataset.gridIndex=String(n);g.appendChild(c);});box.appendChild(g);}else box.appendChild(node('div','empty',full?'No titles found for this search.':'Select Search to look across all FlixTor.'));
  }
  // Detail pages already contain FlixTor's related-title cards. They are authoritative
  // even when the selected title has no genre metadata; catalogue-page overlap is not.
  function similar(seed){
    var nativeTitle=!preview&&!localShell?sourceTitle():null;
    if(nativeTitle&&itemKey(nativeTitle)===itemKey(seed))return all.filter(function(i){return itemKey(i)!==itemKey(seed);});
    var tags=tokens(seed);return all.filter(function(i){return itemKey(i)!==itemKey(seed)&&tokens(i).some(function(g){return tags.indexOf(g)!==-1;});}).sort(function(a,b){function score(i){return tokens(i).filter(function(g){return tags.indexOf(g)!==-1;}).length;}return score(b)-score(a);});
  }
  function showSimilar(seed){
    if(!preview&&(localShell||!sourceTitle()||itemKey(sourceTitle())!==itemKey(seed))){rememberView(seed);location.assign(titleNavigation(seed,'similar'));return;}
    // Same page: record the list in this history entry so Back from a related title returns to it.
    if(!preview&&!localShell){try{history.replaceState(history.state,'',titleNavigation(seed,'similar'));}catch(_){}}
    similarSeed=seed;tab=tv(seed)?'Series':'Movies';render();focus(main.querySelector('.card')||main.querySelector('button')||nav.querySelector('.active'));
  }
  function leaveSimilar(){var seed=similarSeed;similarSeed=null;if(!seed)return;if(!preview&&!localShell){try{history.replaceState(history.state,'',titleNavigation(seed,'details'));}catch(_){}}render();showDetail(seed,main.querySelector('button')||nav.querySelector('.active'));}
  function renderSimilar(){
    heading('More like '+similarSeed.title,preview?'Similar genres in the sample collection.':'Related titles from FlixTor.');
    main.appendChild(button('← Back to details',leaveSimilar,'solid'));
    var candidates=similar(similarSeed);if(candidates.length)grid(candidates);else empty('No related titles supplied',preview?'Try another title from the sample collection.':'FlixTor did not provide related titles for this title.',{label:'Browse '+(tv(similarSeed)?'series':'movies'),fn:function(){gotoRoute(tv(similarSeed)?'Series':'Movies');}});
  }
  function startDialog(title,from){if(dialog)dialog.remove();returnFocus=from||document.activeElement;dialog=node('div','overlay');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label',title);var wrap=node('div','detail-wrap');dialog.appendChild(wrap);host.appendChild(dialog);var r=row(wrap,'detail-top');r.appendChild(button('← Back',closeDialog));return wrap;}
  function closeDialog(){clearTimeout(plotContinueTimer);if(!preview&&!localShell&&detailsMode){history.back();return;}if(!dialog||pendingClose)return;pendingClose=true;var d=dialog;d.classList.add('closing');setTimeout(function(){d.remove();dialog=null;detailItem=null;pendingClose=false;if(tab==='My List'){var oldId=returnFocus&&returnFocus.dataset.item;render();focus(main.querySelector('[data-item="'+oldId+'"]')||nav.querySelector('.active'));}else if(tab==='For You'||(tab==='Home'&&recommendationsDirty)){recommendationsDirty=false;render();focus(main.querySelector('[data-item="'+(returnFocus&&returnFocus.dataset.item)+'"]')||main.querySelector('button'));}else focus(returnFocus);},motion?170:0);}
  function choice(title,values,selected,fn){var wrap=startDialog(title);wrap.appendChild(node('h1','',title));var choices=node('div','filters choice-grid');choices.style.marginTop='40px';values.forEach(function(v){var r=row(choices,'choice-row');r.appendChild(button((v===selected?'✓ ':'')+v,function(){var old=returnFocus;dialog.remove();dialog=null;detailItem=null;fn(v);if(!document.activeElement||!host.contains(document.activeElement))focus(old);},'solid'));});wrap.appendChild(choices);focus(list(choices,'button').filter(function(b){return b.textContent.indexOf('✓ ')===0;})[0]||choices.querySelector('button'));}
  function showDetail(item,from){
    if(!preview&&(localShell||!sourceTitle()||itemKey(sourceTitle())!==itemKey(item))){rememberView(item);location.assign(titleNavigation(item,'details'));return;}
    if(!preview&&!localShell)FTV_HISTORY.decorate(item);detailItem=item;var wrap=startDialog(item.title,from);detailItem=item;var top=node('div','detail-hero'),im=node('img','detail-poster');im.src=item.image;im.alt=item.title;im.onerror=function(){im.style.display='none';};var body=node('div','detail-info');append(body,node('p','eyebrow',tv(item)?'SERIES':'MOVIE'),node('h1','',item.title),meta(item));if(item.reason)body.appendChild(node('p','recommendation-reason',item.reason));var description=node('p','muted',item.description||(tv(item)?'Choose a season and episode, or open this series on FlixTor.':'Open this movie in the existing FlixTor player.'));body.appendChild(description);var a=row(body,'actions'),nextAction=null;
    var seenState=watchedState(item),seenLabel=FTV_HISTORY.titleLabel(seenState);if(seenLabel&&seenState.source!=='native')body.appendChild(node('p','resume-summary watched-summary','\u2713 '+seenLabel));
    if(item.resume){body.appendChild(node('p','resume-summary',FTV_HISTORY.label(item.resume)));if(!item.resume.complete&&!FTV_HISTORY.episodeState(item.resume,item.resume.season,item.resume.number,episodeFacts()).watched)a.appendChild(button('▶ Resume '+(item.resume.season?'S'+item.resume.season+' · E'+item.resume.number:''),function(){if(tv(item)){var ep=readEpisodes().filter(function(e){return e.season===item.resume.season&&e.number===item.resume.number;})[0];if(ep&&ep.native){rememberView(item);startPlayback();ep.native.click();}}else openTitle(item);},'primary'));}
    a.appendChild(button(episode(item)?'▶ Play episode':tv(item)?'▶ Choose episodes':'▶ Play on FlixTor',function(){if(tv(item)&&!episode(item)){var ep=wrap.querySelector('.season-row button');if(ep)focus(ep);else openTitle(item);}else openTitle(item);},'primary'));
    var save=button(!preview&&!nativeFavorite(item)?'Manage My List on FlixTor':favorite(item)?'✓ In My List':'+ My List',function(){saveFavorite(item,save);});save.setAttribute('aria-pressed',String(favorite(item)));a.appendChild(save);a.appendChild(button('More like this',function(){dialog.remove();dialog=null;detailItem=null;showSimilar(item);}));append(top,im,body);wrap.appendChild(top);
    if(tv(item)&&!episode(item)){
      var eps=preview&&item.episodes?item.episodes:(!preview&&pid(item)===(location.pathname.match(/\/watch\/tv\/(\d+)/)||[])[1]?readEpisodes():[]);
      if(eps.length){var manualNext=episodeFacts()&&FTV_HISTORY.nextUnwatched(eps,episodeFacts());if(manualNext)nextAction=a.appendChild(button('▶ Next: S'+manualNext.season+' · E'+manualNext.number,function(){rememberView(item);startPlayback();manualNext.native.click();},'primary'));if(!manualNext&&item.resume&&item.resume.complete){var next=FTV_HISTORY.next(eps,item.resume);if(next)a.appendChild(button('▶ Next: S'+next.season+' · E'+next.number,function(){rememberView(item);startPlayback();next.native.click();},'primary'));}seasonChooser(wrap,item,eps);}else{var e=node('div','notice',preview?'Episode chooser is demonstrated on MobLand. Other series open their original FlixTor page.':'The episode chooser appears after opening the series page.');wrap.appendChild(e);}
    }
    var ratedFocus=ratingRow(wrap,item);
    if(preview)wrap.appendChild(node('p','hint','Preview only · live mode uses FlixTor Favorites and its original player.'));focus(ratedFocus||nextAction||a.firstChild);
  }
  // Seen it? Rate it. FlixTor's CSP (connect-src 'self' *.xcdn.to) blocks requests from its pages to the TV
  // service, so a rating is saved by a short round trip through the TV shell (navigation is not limited):
  // details --replace--> 127.0.0.1:8773/tv#{rate} --save--> --replace--> same details, showing the result.
  function ratingRow(wrap,item){
    if(!preview&&localShell)return null;
    var ident='flixtor:'+(tv(item)?'tv':'movie')+':'+pid(item),known=episodeContext.ratings&&episodeContext.ratings[ident],current=RATING_VALUES.indexOf(known)!==-1?known:null;
    var box=node('div','rating-row');box.appendChild(node('h2','','Seen it? Rate it'));var r=row(box,'actions'),status=node('p','hint');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    var buttons=RATING_OPTIONS.map(function(o){var b=button(o[1],function(){choose(current===o[0]?null:o[0]);},'solid');b.dataset.rating=o[0];r.appendChild(b);return b;});
    function label(v){var o=RATING_OPTIONS.filter(function(x){return x[0]===v;})[0];return o?o[1]:'';}
    function draw(){buttons.forEach(function(b){var on=b.dataset.rating===current;b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',String(on));});}
    function choose(value){
      if(preview){current=value;draw();status.textContent='Preview only \u00b7 live mode saves ratings for recommendations.';return;}
      buttons.forEach(function(b){b.disabled=true;});status.textContent='Saving\u2026';
      var titles={};if(episodeContext.titles&&episodeContext.titles[ident])titles[ident]=episodeContext.titles[ident];
      location.replace((window.FTV_BRIDGE_ORIGIN||'http://127.0.0.1:8773')+'/tv#'+encodeURIComponent(JSON.stringify({path:'/home',rate:{profileId:episodeContext.profileId||'household',itemId:ident,rating:value,previous:current,url:watchURL(item.url),titles:titles,watched:episodeContext.watched&&episodeContext.watched[ident]||null}})));
    }
    draw();box.appendChild(status);wrap.appendChild(box);
    var rated=episodeContext.rated;
    if(rated&&rated.id===ident){
      status.textContent=rated.result==='saved'?(current?'Saved: '+label(current)+' \u00b7 recommendations will adjust.':'Rating cleared.'):'Could not save your rating. Check the recommendation server, then try again.';
      return buttons.filter(function(b){return b.dataset.rating===(rated.rating||current);})[0]||buttons[0];
    }
    return null;
  }
  // Shell side of the round trip: save, then return to the same details page (validated URL only).
  function saveRatingAndReturn(r){
    var back=r&&typeof r.url==='string'?watchURL(r.url):null;
    var valid=!!back&&typeof r.profileId==='string'&&/^(household|ftv-netflix-[a-f0-9]{16})$/.test(r.profileId)&&typeof r.itemId==='string'&&/^flixtor:(tv|movie):\d{1,18}$/.test(r.itemId)&&(r.rating===null||RATING_VALUES.indexOf(r.rating)!==-1);
    document.body.setAttribute('style','background:#090d12;color:#fff;font:28px Arial;padding:8vw');document.body.textContent=valid?'Saving your rating\u2026':'This rating could not be saved.';
    if(window.FTV_UPDATE_TOKEN)updateRequest('healthy',{version:FTV_VERSION},function(){}); // a rating stop is a healthy start
    if(!valid){setTimeout(function(){history.back();},1500);return;}
    var done=false;
    function go(result){
      if(done)return;done=true;
      var context={profileId:r.profileId,titles:r.titles&&typeof r.titles==='object'&&!Array.isArray(r.titles)?r.titles:{},ratings:{},rated:{id:r.itemId,result:result,rating:r.rating}};
      var kept=result==='saved'?r.rating:r.previous;if(RATING_VALUES.indexOf(kept)!==-1)context.ratings[r.itemId]=kept;
      // A saved rating means the title was seen (the service resolves it the same way); otherwise keep what was known.
      var seen=result==='saved'&&r.rating!==null?{watched:true,source:'manual'}:r.watched;if(seen&&typeof seen==='object'){context.watched={};context.watched[r.itemId]=seen;}
      location.replace(back.split('#')[0]+'#ftv-details='+encodeURIComponent(JSON.stringify(context)));
    }
    var req=new XMLHttpRequest();req.open('POST',bridgeOrigin+'/feedback');req.setRequestHeader('Content-Type','application/json');req.timeout=15000;
    req.onload=function(){var v={};try{v=JSON.parse(req.responseText)||{};}catch(_){}go(req.status===200&&v.saved===true?'saved':'failed');};
    req.onerror=req.ontimeout=function(){go('failed');};
    req.send(JSON.stringify({profileId:r.profileId,itemId:r.itemId,rating:r.rating}));
  }
  function recommendationHelp(){var wrap=startDialog('How your recommendations work');append(wrap,node('h1','','How picks work'),node('p','recommendation-reason',recommendationInfo&&recommendationInfo.model||'Personalized recommendations from Gorse'));['Genres, release era and media type help find similar titles.','Shared directors and writers add another connection where metadata is available.','Explicit likes and your Good recommendation votes have more weight than ordinary imported viewing.','Ratings after watching count too: Loved it counts most, Liked it adds a little, and Didn\u2019t like it or Hated it push similar titles down (Hated it twice as hard).','Not for me hides that title and lowers similar picks. Already watched hides it without treating it as a like.','Recent interests receive more weight. The list mixes similar and more varied choices.','Other-user recommendations need separate profiles and overlapping ratings. Story-level AI matching needs additional plot data and a local model or API.'].forEach(function(text){var p=node('p','notice',text);p.tabIndex=0;p.setAttribute('data-focus-copy','1');wrap.appendChild(p);});focus(wrap.querySelector('button'));}
  function showRecommendation(item,from){
    var wrap=startDialog('Your recommendation: '+item.title,from),copy=node('div','recommendation-feedback');
    append(copy,node('p','eyebrow','PICKED FOR YOUR HOUSEHOLD'),node('h1','',item.title),meta(item),node('p','recommendation-reason',item.reason));
    var a=row(copy,'actions');a.appendChild(button('Details & watch',function(){rememberView(item);location.assign(titleNavigation(item,'details'));},'primary'));
    copy.appendChild(node('h2','','Is this a good recommendation?'));
    var votes=row(copy,'actions'),watch=row(copy,'actions'),status=node('p','hint');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    var buttons=[],saving=false,revision=0,confirmed=Object.assign({},item.feedback||{});
    function action(label,field,value,parent){var b=button(label,function(){var current=item.feedback||{};save(field,current[field]===value?(field==='preference'?'clear':null):value);},'solid');b.dataset.feedbackField=field;b.dataset.feedbackValue=String(value);parent.appendChild(b);buttons.push(b);return b;}
    action('Good recommendation','preference','like',votes);action('Not for me','preference','dislike',votes);
    copy.appendChild(node('h2','','Have you watched it?'));copy.appendChild(watch);action('Already watched','watched',true,watch);action('Not watched yet','watched',false,watch);
    copy.appendChild(node('h2','','Seen it? Rate it'));var rate=row(copy,'actions');RATING_OPTIONS.forEach(function(o){action(o[1],'rating',o[0],rate);});
    copy.appendChild(node('p','hint','Select a highlighted choice again to clear it. A rating also marks the title as watched. These choices tune recommendations. FlixTor lists and playback progress stay with FlixTor.'));
    append(copy,status);wrap.appendChild(copy);
    function draw(){var state=item.feedback||{};buttons.forEach(function(b){var chosen=String(state[b.dataset.feedbackField])===b.dataset.feedbackValue;b.classList.toggle('chosen',chosen);b.setAttribute('aria-pressed',String(chosen));});}
    // Desired feedback stays on the dialog item; one request at a time persists snapshots.
    // Buttons remain focusable while saving, so a viewer can enter both independent choices.
    function save(field,value){
      item.feedback=item.feedback||{};item.feedback[field]=value;revision++;draw();
      if(!connectRecommendations){status.textContent='Preview feedback updated.';return;}
      persist();
    }
    function persist(){
      if(saving)return;saving=true;var sentRevision=revision;
      var state={preference:item.feedback.preference||'clear',watched:item.feedback.watched==null?null:item.feedback.watched,rating:RATING_VALUES.indexOf(item.feedback.rating)!==-1?item.feedback.rating:null};
      status.textContent='Saving your feedback…';
      var payload={itemId:'flixtor:'+(tv(item)?'tv':'movie')+':'+pid(item),profileId:item.profileId||selectedProfile||'household',preference:state.preference,watched:state.watched,rating:state.rating};
      var req=new XMLHttpRequest();req.open('POST',bridgeOrigin+'/feedback');req.setRequestHeader('Content-Type','application/json');req.timeout=15000;
      var finished=false;
      function fail(){if(finished)return;finished=true;saving=false;item.feedback=Object.assign({},confirmed);draw();status.textContent='Could not save your latest choices. Keep the Mac awake and try again.';}
      req.onload=function(){try{var result=JSON.parse(req.responseText);if(req.status!==200||!result.saved||!result.state)throw new Error();
        if(finished)return;finished=true;saving=false;confirmed=Object.assign({},result.state);
        if(revision!==sentRevision){persist();return;}
        item.feedback=Object.assign({},confirmed);draw();
        // Reflect the confirmed choice in the watched map now; the next bundle replaces it with the service's resolution.
        if(!episodeContext.watched)episodeContext.watched={};
        if(typeof confirmed.watched==='boolean')episodeContext.watched[payload.itemId]={watched:confirmed.watched,source:'manual'};else if(episodeContext.watched[payload.itemId]&&episodeContext.watched[payload.itemId].source==='manual')delete episodeContext.watched[payload.itemId];
        // Keep the remaining suggestions in place. A preference must not move a card while
        // its watch-state choice is being entered; the next normal refresh can rerank picks.
        var hidden=confirmed.watched===true||confirmed.preference==='dislike',before=recommendations.slice(),oldIndex=before.indexOf(item);
        recommendations=recommendations.filter(function(other){return !hidden||other.profileId!==item.profileId||itemKey(other)!==itemKey(item);});
        profilePacks.forEach(function(pack){if(pack.id!==(item.profileId||selectedProfile||'household'))return;pack.items=(pack.items||[]).filter(function(other){if(itemKey(other)!==itemKey(item))return true;other.feedback=Object.assign({},confirmed);return !hidden;});});
        if(lastRecommendationBundle){var householdPack=profilePacks.filter(function(p){return p.id==='household';})[0];if(householdPack)lastRecommendationBundle.items=householdPack.items;}
        recommendationsDirty=true;if(lastRecommendationBundle&&typeof FTV_RECOMMEND_CACHE!=='undefined')FTV_RECOMMEND_CACHE.save(lastRecommendationBundle);
        if(hidden&&returnFocus&&returnFocus.dataset&&returnFocus.dataset.item===itemKey(item)){var neighbor=before[oldIndex+1]||before[oldIndex-1];if(neighbor)returnFocus=main.querySelector('[data-item="'+itemKey(neighbor)+'"]')||returnFocus;}
        if(!dialog){recommendationsDirty=false;preserveRender();}
        status.textContent=confirmed.syncPending?'Saved on the Mac · recommendation engine will sync shortly.':'Saved · future recommendations will adjust.';
      }catch(_){fail();}};
      req.onerror=req.ontimeout=fail;req.send(JSON.stringify(payload));
    }
    draw();focus(a.firstChild);
  }
  function readEpisodes(){var records=FTV_HISTORY.records();return list(document,'.eplist[data-pes][data-pep]').map(function(e){var progress=records.filter(function(p){return p.id===e.getAttribute('data-pid')&&p.season===Number(e.getAttribute('data-pes'))&&p.number===Number(e.getAttribute('data-pep'));})[0];return {resume:progress,season:Number(e.getAttribute('data-pes')),number:Number(e.getAttribute('data-pep')),title:textAt(e,'.epTitle'),date:textAt(e,'td.nowrap .hidden-lg-down'),native:e};});}
  function seasonChooser(wrap,item,episodes){wrap.appendChild(node('h2','','Episodes'));var seasons=[];episodes.forEach(function(e){if(seasons.indexOf(e.season)===-1)seasons.push(e.season);});seasons.sort(function(a,b){return a-b;});var manualNext=episodeFacts()&&FTV_HISTORY.nextUnwatched(episodes,episodeFacts());activeSeason=manualNext?manualNext.season:item.resume&&seasons.indexOf(item.resume.season)!==-1?item.resume.season:seasons[0];var seasonRow=row(wrap,'season-row'),episodeBox=node('div','episodes');
    function draw(){episodeBox.textContent='';episodeBox.classList.remove('pane-enter');void episodeBox.offsetWidth;episodeBox.classList.add('pane-enter');list(seasonRow,'button').forEach(function(b){b.classList.toggle('chosen',Number(b.dataset.season)===activeSeason);b.setAttribute('aria-pressed',String(Number(b.dataset.season)===activeSeason));});episodes.filter(function(e){return e.season===activeSeason;}).sort(function(a,b){return a.number-b.number;}).forEach(function(ep){var r=row(episodeBox,'episode-row'),b=button('',function(){if(preview){toast('Episode selected · playback is available in live FlixTor mode.');return;}if(ep.native){rememberView(item);startPlayback();ep.native.click();}else openTitle(item);},'episode');var watched=FTV_HISTORY.episodeState(ep.resume,ep.season,ep.number,episodeFacts()).watched;b.classList.toggle('episode-watched',watched);b.setAttribute('aria-label','Episode '+ep.number+': '+ep.title+(watched?' · Watched':''));append(b,node('span','episode-num',(ep.number<10?'0':'')+ep.number),node('span','episode-title',ep.title));if(watched)b.appendChild(node('span','episode-status','✓ WATCHED'));append(b,node('span','episode-date',watched?(ep.date||''):ep.resume?FTV_HISTORY.label(ep.resume):ep.date||''),node('span','playmark','▶'));r.appendChild(b);});}
    seasons.forEach(function(s){var b=button('Season '+s,function(){activeSeason=s;draw();},'chip');b.dataset.season=String(s);seasonRow.appendChild(b);});wrap.appendChild(episodeBox);draw();}
  function openTitle(item){var u=watchURL(item.url);if(u){rememberView(item);if(!localShell&&detailsMode&&!tv(item)){startPlayback();return;}location.assign(titleNavigation(item,'play'));}}
  function syncSettings(){if(localShell){location.assign(siteRoute('/mylists/favorites')+'#ftv-original');return;}if(!preview){showOriginal();var input=document.querySelector('#syncCodeInput')||document.querySelector('input[placeholder="Enter Sync Code"]');if(input)input.focus();else location.assign('/mylists/favorites');return;}var wrap=startDialog('FlixTor Sync');append(wrap,node('p','eyebrow','YOUR LIST, EVERYWHERE'),node('h1','','FlixTor Sync'),node('p','notice','Live mode uses the existing FlixTor Favorites and player actions.'));var p=node('p','muted','FlixTor’s help describes a Sync Code that backs up Favorites and viewing progress and shares them between devices. Configure the same existing code on the TV and your other devices. This preview never asks for your code.');p.style.maxWidth='800px';p.style.marginTop='28px';wrap.appendChild(p);focus(wrap.querySelector('button'));}
  function nativeSearch(){
    if(localShell){location.assign(siteRoute('/home')+'#ftv-search');return;}
    showOriginal();var input=document.querySelector('input.searchinput');
    if(!input||!isVisible(input)){var trigger=list(document,'button,[role="button"]').filter(function(e){return !host.contains(e)&&(!originalBar||!originalBar.contains(e))&&(e.getAttribute('aria-label')==='Search'||e.textContent.trim()==='Search');})[0];if(trigger)trigger.click();input=document.querySelector('input.searchinput');}
    if(input&&isVisible(input)){originalFocus(input);editOriginalField(input);}
  }
  var originalBar = null, originalKeyboard = null, originalField = null, originalCaps = false;
  function originalTargets(){
    var modal=list(document,'.modal.show,.modal.in,[role="dialog"][aria-modal="true"]').filter(isVisible)[0];
    var controls=list(modal||document,'a,button,input:not([type="hidden"]),select,textarea,[role="button"],[onclick],[data-toggle],[tabindex],.favorite[data-pid]').filter(function(e){
      if(host.contains(e)||(originalKeyboard&&originalKeyboard.contains(e))||!isVisible(e)||getComputedStyle(e).visibility==='hidden')return false;
      // FlixTor's VIP anchor has role=button but no href and tabIndex=-1.
      var actionable=e.matches('button,input,select,textarea,a[href],[role="button"],[onclick],[data-toggle],.vipmenu > a,.favorite[data-pid]');
      if(actionable&&e.tabIndex<0)e.setAttribute('tabindex','0');if(e.matches('.favorite[data-pid]')){e.setAttribute('role','button');e.setAttribute('aria-label',e.getAttribute('title')||'Toggle favorite');}return e.tabIndex>=0;
    });
    if(modal&&originalBar)controls=controls.concat(list(originalBar,'button'));return controls;
  }
  function openVIPLogin(){
    showOriginal();
    // Open FlixTor's native sign-in route directly; no homepage control search.
    if(!/^\/vipsignin\/?$/.test(location.pathname)){location.assign(siteRoute('/vipsignin'));return;}
    var fields=originalTargets().filter(function(e){return /^(INPUT|TEXTAREA)$/.test(e.tagName)&&!e.readOnly;});
    if(fields.length){originalFocus(fields[0]);editOriginalField(fields[0]);}
    else originalBar.lastChild.textContent='Use arrows and OK for FlixTor account controls.';
  }
  function originalFocus(e){if(!e)return;try{e.focus({preventScroll:true});}catch(_){e.focus();}try{e.scrollIntoView({block:'nearest',inline:'nearest'});}catch(_){} }
  function returnToTV(){
    if(!localShell&&/^\/vipsignin/.test(location.pathname)){location.assign(siteRoute('/home'));return;}
    if(!localShell&&/^\/watch\//.test(location.pathname)&&((location.hash==='#ftv-return'||/^#ftv-play(?:=|$)/.test(location.hash))||document.referrer.indexOf('http://127.0.0.1:8773/')===0)){history.back();return;}
    closeOriginalKeyboard();try{sessionStorage.removeItem('ftv.original.v1');}catch(_){}
    document.body.classList.remove('ftv-native');if(originalBar){originalBar.remove();originalBar=null;}
    host.style.display='block';refreshCards();if(!localShell&&location.hostname==='flixtor.to'&&!/^\/watch\//.test(location.pathname)){try{sessionStorage.removeItem('ftv.original.v1');}catch(_){}sourceHandoff();return;}render();focus(nav.querySelector('.active'));
  }
  function closeOriginalKeyboard(){if(originalBar)originalBar.style.display='flex';if(originalKeyboard){originalKeyboard.remove();originalKeyboard=null;}var field=originalField;originalField=null;if(field)originalFocus(field);}
  function editOriginalField(field){
    if(field.disabled||field.readOnly||/^(checkbox|radio|submit|button|file|range|color)$/i.test(field.type||'')){field.click();return;}
    closeOriginalKeyboard();originalField=field;originalCaps=false;
    originalKeyboard=node('section');originalKeyboard.id='ftv-native-keyboard';originalKeyboard.setAttribute('role','dialog');originalKeyboard.setAttribute('aria-label','Remote keyboard');
    var label=field.labels&&field.labels[0]?field.labels[0].textContent.trim():field.getAttribute('placeholder')||field.getAttribute('aria-label')||field.type||'Text';
    originalKeyboard.appendChild(node('h2','',label));var value=node('p','ftv-native-value');originalKeyboard.appendChild(value);
    function update(){value.textContent=field.type==='password'?Array(field.value.length+1).join('•'):field.value||'Use arrows and OK to type';}
    function change(fn){field.value=fn(field.value);field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));update();}
    function keys(){list(originalKeyboard,'.ftv-native-keys').forEach(function(e){e.remove();});
      ['1234567890','qwertyuiop','asdfghjkl','zxcvbnm','@._-+!#$%&','*()=?:/,;'].forEach(function(chars){var r=node('div','ftv-native-keys');chars.split('').forEach(function(ch){r.appendChild(button(originalCaps?ch.toUpperCase():ch,function(){change(function(v){return v+(originalCaps?ch.toUpperCase():ch);});}));});originalKeyboard.appendChild(r);});
      var tools=node('div','ftv-native-keys');append(tools,button(originalCaps?'abc':'ABC',function(){originalCaps=!originalCaps;keys();originalFocus(list(originalKeyboard,'button').filter(function(b){return /^(ABC|abc)$/.test(b.textContent);})[0]);}),button('More symbols',function(){var symbols=node('div','ftv-native-keys');['"',"'",'\\','[',']','{','}','<','>','|','~','`','^',':'].forEach(function(ch){symbols.appendChild(button(ch,function(){change(function(v){return v+ch;});}));});originalKeyboard.insertBefore(symbols,tools);originalFocus(symbols.querySelector('button'));}),button('Space',function(){change(function(v){return v+' ';});}),button('Delete',function(){change(function(v){return v.slice(0,-1);});}),button('Done',closeOriginalKeyboard));originalKeyboard.appendChild(tools);
    }
    update();keys();if(originalBar)originalBar.style.display='none';document.body.appendChild(originalKeyboard);originalFocus(originalKeyboard.querySelector('button'));
  }
  function originalDirectional(e){
    var code=e.keyCode,key=e.key,dir={37:'left',38:'up',39:'right',40:'down'}[code]||{ArrowLeft:'left',ArrowUp:'up',ArrowRight:'right',ArrowDown:'down'}[key];
    if(!dir&&key!=='Tab'&&code!==13&&key!=='Enter'&&code!==10009&&key!=='Escape'&&key!=='BrowserBack')return;
    e.preventDefault();e.stopImmediatePropagation();
    if(code===10009||key==='Escape'||key==='BrowserBack'){if(originalKeyboard)closeOriginalKeyboard();else returnToTV();return;}
    var controls=originalKeyboard?list(originalKeyboard,'button'):originalTargets(),current=document.activeElement;
    if(!controls.length)return;if(controls.indexOf(current)<0){originalFocus(controls[0]);return;}
    if(code===13||key==='Enter'){if(!originalKeyboard&&/^(INPUT|TEXTAREA)$/.test(current.tagName))editOriginalField(current);else current.click();return;}
    var index=controls.indexOf(current);
    if(key==='Tab'){originalFocus(controls[(index+(e.shiftKey?-1:1)+controls.length)%controls.length]);return;}
    var r=current.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,best=null,score=Infinity;
    controls.forEach(function(c){if(c===current)return;var t=c.getBoundingClientRect(),dx=t.left+t.width/2-x,dy=t.top+t.height/2-y,p=dir==='left'?-dx:dir==='right'?dx:dir==='up'?-dy:dy,cross=dir==='left'||dir==='right'?Math.abs(dy):Math.abs(dx),s=p+cross*3;if(p>5&&s<score){best=c;score=s;}});
    originalFocus(best||controls[(index+(dir==='left'||dir==='up'?-1:1)+controls.length)%controls.length]);
  }
  function showOriginal(){
    if(localShell){location.assign((shellSnapshot.href||siteRoute(shellSnapshot.path))+'#ftv-original');return;}
    if(dialog){dialog.remove();dialog=null;detailItem=null;}host.style.display='none';uncoverSource();document.body.classList.add('ftv-native');
    try{sessionStorage.setItem('ftv.original.v1','1');}catch(_){}
    if(!originalBar){originalBar=node('div');originalBar.id='ftv-native-bar';append(originalBar,button('Return to TV view',returnToTV),button('VIP login',openVIPLogin),node('span','','Arrows: move · OK: select/type · Back: return'));document.body.appendChild(originalBar);}
    originalFocus(originalBar.querySelector('button'));
  }
  function back(){if(similarSeed&&!dialog){leaveSimilar();return;}if(dialog){if(!localShell&&/^\/watch\//.test(location.pathname)&&((location.hash==='#ftv-return'||/^#ftv-play(?:=|$)/.test(location.hash))||document.referrer.indexOf('http://127.0.0.1:8773/')===0)){history.back();return;}closeDialog();return;}if(tab!=='Home'){gotoRoute('Home');return;}choice('Leave TV view?',['Keep browsing','Open original site'],'Keep browsing',function(v){if(v==='Open original site')showOriginal();else focus(nav.querySelector('.active'));});}
  function directional(e){
    if(!host||pendingClose||playbackActive)return;if(host.style.display==='none'){originalDirectional(e);return;}var code=e.keyCode,key=e.key;var dir={37:'left',38:'up',39:'right',40:'down'}[code]||{ArrowLeft:'left',ArrowUp:'up',ArrowRight:'right',ArrowDown:'down'}[key];var current=document.activeElement,scope=dialog||host;
    function handled(){e.preventDefault();e.stopImmediatePropagation();}
    // A held or repeated Back that ended playback must not also leave the details page.
    if(code===10009||key==='Escape'||key==='BrowserBack'){handled();if(!e.repeat&&Date.now()-playbackExitAt>=BACK_SETTLE_MS)back();return;}
    if(current&&scope.contains(current)&&current.tagName==='INPUT'){if((code===13||key==='Enter')&&current.classList.contains('search-input')){handled();runCatalogueSearch();return;}if(dir==='down'){handled();focus(main.querySelector('.keyboard button')||main.querySelector('.card'));}else if(dir==='up'){handled();focus(nav.querySelector('.active'));}return;}
    var candidates=list(scope,'button,input,[data-focus-copy]').filter(isVisible);
    if(key==='Tab'){handled();var n=candidates.indexOf(current)+(e.shiftKey?-1:1);focus(candidates[(n+candidates.length)%candidates.length]);return;}
    if(key==='Enter'||code===13){if(current&&scope.contains(current)&&current.tagName==='BUTTON'){handled();current.click();}return;}
    if(!dir)return;handled();if(!current||!scope.contains(current)){focus(focusFallback(scope)||candidates[0]);return;}
    if(!dialog&&current&&current.closest('.sidebar')){var buttons=list(current.closest('.sidebar'),'button').filter(isVisible),index=buttons.indexOf(current);if(dir==='up')focus(buttons[Math.max(0,index-1)]);if(dir==='down')focus(buttons[Math.min(buttons.length-1,index+1)]);if(dir==='right')focus(lastMain&&lastMain.isConnected?lastMain:main.querySelector('button,input'));return;}
    var currentRail=current.closest('.rail');
    if(!dialog&&currentRail&&(dir==='up'||dir==='down')){
      var railCards=list(currentRail,'.card'),column=railCards.indexOf(current),rails=list(main,'.rail'),railIndex=rails.indexOf(currentRail);
      rowPositions[tab+':'+railIndex]=column;
      var adjacent=rails[railIndex+(dir==='up'?-1:1)];
      if(adjacent){var targets=list(adjacent,'.card'),stored=rowPositions[tab+':'+(railIndex+(dir==='up'?-1:1))];focus(targets[Math.min(stored===undefined?column:stored,targets.length-1)]);return;}
      if(dir==='up'){focus(main.querySelector('.hero button')||main.querySelector('button'));return;}
    }
    var gridEl=current.closest('.grid');if(gridEl){var cards=list(gridEl,'.card'),at=cards.indexOf(current),columns=getComputedStyle(gridEl).gridTemplateColumns.split(' ').length;var next=at+(dir==='right'?1:dir==='left'?-1:dir==='down'?columns:-columns);if(dir==='right'&&(at%columns===columns-1||at===cards.length-1))return;if(dir==='down'&&Math.floor(at/columns)<Math.floor((cards.length-1)/columns))next=Math.min(next,cards.length-1);if((dir==='left'&&at%columns===0)&&!dialog){focus(tab==='Search'?(searchKey||main.querySelector('.keyboard button')):nav.querySelector('.active'));return;}if(next>=0&&next<cards.length){focus(cards[next]);return;}}
    var choiceGrid=current.closest('.choice-grid');if(choiceGrid){var options=list(choiceGrid,'button'),choiceIndex=options.indexOf(current),choiceColumns=getComputedStyle(choiceGrid).gridTemplateColumns.split(' ').length,choiceTarget=choiceIndex;
      if(dir==='right'&&choiceIndex%choiceColumns<choiceColumns-1)choiceTarget++;
      else if(dir==='left'&&choiceIndex%choiceColumns>0)choiceTarget--;
      else if(dir==='down')choiceTarget=Math.min(options.length-1,choiceIndex+choiceColumns);
      else if(dir==='up'){if(choiceIndex<choiceColumns){focus(dialog.querySelector('.detail-top button'));return;}choiceTarget-=choiceColumns;}
      if(options[choiceTarget])focus(options[choiceTarget]);return;}
    var rowEl=current.closest('[data-ftv-row]');if(rowEl&&(dir==='left'||dir==='right')){var peers=list(rowEl,'button,input').filter(isVisible),at=peers.indexOf(current),target=peers[at+(dir==='left'?-1:1)];if(target){focus(target);return;}if(dir==='left'&&!dialog){focus(nav.querySelector('.active'));return;}if(rowEl.closest('.keyboard')&&dir==='right'){var hits=list(main,'.search-results .card');if(hits.length){focus(hits[0]);return;}}return;}
    var r=current.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,best=null,bestScore=Infinity;
    candidates.forEach(function(c){if(c===current||(!dialog&&c.closest('.sidebar')))return;var t=c.getBoundingClientRect(),dx=t.left+t.width/2-x,dy=t.top+t.height/2-y,primary=dir==='up'?-dy:dir==='down'?dy:dir==='left'?-dx:dx,cross=(dir==='up'||dir==='down')?Math.abs(dx):Math.abs(dy);if(primary<8)return;var score=primary+cross*2.7;if(score<bestScore){bestScore=score;best=c;}});if(best)focus(best);else if(dir==='left'&&!dialog)focus(nav.querySelector('.active'));
  }
  function titleRating(){var rated=document.querySelector('[title^="Rated "]');var match=rated&&(rated.getAttribute('title')||'').match(/Rated\s+([\d.]+)/);return match?match[1]:'';}
  function sourceTitle(){var im=document.querySelector('img[alt="Poster Image"]'),header=document.querySelector('.watch-header[data-href]');if(!im||!header)return null;var u=watchURL(header.getAttribute('data-href'));if(!u)return null;return {title:im.getAttribute('data-txt')||header.textContent.replace(/\(\d{4}\)/,'').trim(),year:(header.textContent.match(/\((\d{4})\)/)||[])[1]||'',meta:'',image:im.getAttribute('src'),url:u,description:textAt(document,'.moreless-content'),rating:titleRating(),certification:textAt(document,'[title="US Content Rating"]')};}
  function mount(){
    var style=node('style');style.textContent=FTV_STYLE;document.head.appendChild(style);host=node('div');host.id='ftv';var side=node('aside','sidebar'),brand=node('div','brand','flix');brand.appendChild(node('span','','tor'));append(side,brand,node('p','brand-note','THE TV EXPERIENCE'));nav=node('nav');nav.setAttribute('aria-label','Main');Object.keys(icons).forEach(function(name){var b=button('',function(){gotoRoute(name);});b.dataset.tab=name;b.setAttribute('aria-label',name);append(b,node('span','navicon',icons[name]),node('span','',name));nav.appendChild(b);});side.appendChild(nav);var bottom=node('div','sidebar-bottom');append(bottom,button('Recommendations profile',profileChooser),button('⇄  Sync settings',syncSettings),button('VIP login',openVIPLogin),button('↗  Original site',showOriginal),node('p','connection',(preview?'○ Preview mode':'● FlixTor session')+'\nTV interface '+FTV_VERSION));if(localShell&&location.pathname==='/tv')bottom.appendChild(button('App updates',appUpdates));side.appendChild(bottom);host.appendChild(side);
    stage=node('div','stage');var top=node('header','topbar'),right=node('div','topbar-right');append(top,node('span','topbar-text',preview?'A better seat for every story.':'Your FlixTor session · your existing lists'));append(right,node('span','version','TIZENBREW / '+FTV_VERSION),button('⇄ Sync',syncSettings));top.appendChild(right);stage.appendChild(top);main=node('main');stage.appendChild(main);host.appendChild(stage);footer=node('footer','footer');append(footer,node('span','','↑ ↓ ← →  Move     ·     OK  Select     ·     Back  Return'),node('span','',preview?'Preview collection':'FlixTor storage'));host.appendChild(footer);document.body.appendChild(host);document.addEventListener('keydown',directional,true);
    host.addEventListener('focusin',function(e){lastHostFocus=e.target;});
    document.addEventListener('focusin',function(e){if(hostOwnsFocus()&&!host.contains(e.target))setTimeout(reclaimFocus,0);},true);
    host.addEventListener('focusout',function(e){if(!e.relatedTarget)setTimeout(reclaimFocus,0);});render();focus(main.querySelector('button')||nav.querySelector('.active'),false);
    try{if(sessionStorage.getItem('ftv.original.v1')==='1')showOriginal();}catch(_){}
    var restored=savedView();if(restored&&restored.path===sourcePath()){tab=restored.tab;sort=restored.sort||'Featured';query=restored.query||'';render();list(main,'.rail').forEach(function(r,i){r.scrollLeft=(restored.rails||[])[i]||0;});stage.scrollTop=restored.top||0;focus(main.querySelector('[data-item="'+restored.item+'"]')||main.querySelector('button'),false);}
    try{var filterFocus=JSON.parse(sessionStorage.getItem('ftv.filterFocus.v1')||'null');if(filterFocus&&filterFocus.path===sourcePath()){sessionStorage.removeItem('ftv.filterFocus.v1');focus(main.querySelector('[data-filter-key="'+filterFocus.key+'"]')||main.querySelector('.filters button'),false);}}catch(_){}
    if(connectRecommendations){sharePublicCatalogue();loadRecommendations();}
    if(localShell&&window.FTV_UPDATE_TOKEN)setTimeout(function(){updateRequest('healthy',{version:FTV_VERSION},function(){});},500);
    if(localShell)refreshConnection(function(){if(!dialog&&tab==='For You'&&recommendationState==='error')preserveRender();});
    if(localShell){var pending=incomingPlots?{batch:incomingPlots,more:collectMore}:null;if(!pending){try{pending=JSON.parse(sessionStorage.getItem('ftv.pendingPlots')||'null');}catch(_){}}if(pending)savePlotBatch(pending.batch,pending.more);}
    var title=!preview&&/^\/watch\//.test(location.pathname)?sourceTitle():null;if(title){try{if(similarMode)showSimilar(title);else showDetail(title,nav.querySelector('button'));}catch(err){coverFailed('details failed ('+String(err&&err.message||err).slice(0,120)+').');}}uncoverSource();
    if(!preview&&window.MutationObserver){var queued;sourceObserver=new MutationObserver(function(changes){if(playbackActive||changes.every(function(c){return host.contains(c.target)||inPlayer(c.target);}))return;clearTimeout(queued);queued=setTimeout(function(){if(playbackActive)return;var before=all.map(function(i){return i.url+':'+i.favorite;}).join('|');refreshCards();sharePublicCatalogue();var after=all.map(function(i){return i.url+':'+i.favorite;}).join('|');if(before!==after&&!dialog){var selected=document.activeElement&&document.activeElement.dataset.item;preserveRender();}},250);});sourceObserver.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});}
  }
  function boot(){
    if(localShell&&shellSnapshot&&shellSnapshot.rate){saveRatingAndReturn(shellSnapshot.rate);return;}
    if(!explicitOriginal){try{sessionStorage.removeItem('ftv.original.v1');}catch(_){}}
    // Playback stays with FlixTor so its progress/sync behavior remains authoritative.
    if(!preview&&!explicitOriginal&&!detailsMode&&(/^\/watch\/movie\//.test(location.pathname)||/\/season\/\d+\/episode\/\d+/.test(location.pathname))){startPlayback();return;}
    if(detailsMode){var detailVideo=document.querySelector('video');if(detailVideo)detailVideo.pause();}
    if(!preview){if(sourcePath().indexOf('/show/movies')===0)tab='Movies';else if(sourcePath().indexOf('/show/tvshows')===0)tab='Series';else if(sourcePath().indexOf('/mylists/favorites')===0)tab='My List';else if(sourcePath().indexOf('/mylists/watched')===0)tab='Watching';else if(sourcePath().indexOf('/mylists/recommendations')===0)tab='For You';}
    if(/^\/vipsignin\/?$/.test(location.pathname)){refreshCards();mount();showOriginal();var loginFields=originalTargets().filter(function(e){return e.tagName==='INPUT'&&!e.readOnly&&!/^(checkbox|radio|hidden|submit|button)$/i.test(e.type||'');});if(loginFields.length)editOriginalField(loginFields[0]);return;}
    if(fullSearchPage()){tab='Search';query=searchedQuery();}
    refreshCards();
    var handoff=!preview&&!localShell&&!explicitOriginal&&location.hostname==='flixtor.to'&&!/^\/watch\//.test(location.pathname);
    function ready(){if(handoff)sourceHandoff();else{mount();if(explicitOriginal){showOriginal();if(location.hash==='#ftv-search')nativeSearch();}}}
    if(!preview&&!all.length&&!sourceTitle()&&!localShell){var done=false,observer,timer;function checkReady(force){refreshCards();if(!done&&(all.length||sourceTitle()||force)){done=true;clearTimeout(timer);if(observer)observer.disconnect();ready();}}if(window.MutationObserver){observer=new MutationObserver(function(){checkReady(false);});observer.observe(document.body,{childList:true,subtree:true});}timer=setTimeout(function(){checkReady(true);},4800);checkReady(false);}else ready();
  }
  var playbackActive=false,playbackTimer=null,playerUI=null,playerProgress=null,playbackPower=null,nextEpisode=null,playbackExitAt=0,BACK_SETTLE_MS=700;
  function jwPlayer(){try{return typeof window.jwplayer==='function'?window.jwplayer('player'):null;}catch(_){return null;}}
  function playerVideo(){return document.querySelector('#player video, #playerwrapper video')||document.querySelector('video');}
  function inPlayer(target){var wrapper=document.getElementById('playerwrapper');return !!wrapper&&wrapper.contains(target);}
  function startPlayback(){
    if(nextEpisode){nextEpisode.destroy();nextEpisode=null;}
    if(playbackPower){playbackPower.destroy();playbackPower=null;}
    if(playerUI){playerUI.destroy();playerUI=null;}
    if(playerProgress){playerProgress.destroy();playerProgress=null;}
    playbackActive=true;uncoverSource();
    if(host)host.style.display='none';
    if(dialog){dialog.remove();dialog=null;detailItem=null;}
    if(originalBar)originalBar.style.display='none';
    var style=document.getElementById('ftv-cinema-style');
    if(!style){style=node('style');style.id='ftv-cinema-style';style.textContent='html.ftv-cinema,html.ftv-cinema body{background:#000!important;overflow:hidden!important}html.ftv-cinema #playerwrapper{position:fixed!important;top:0!important;right:0!important;bottom:0!important;left:0!important;width:100vw!important;height:100vh!important;padding:0!important;margin:0!important;z-index:2147483100!important;background:#000!important}html.ftv-cinema #playercontainer,html.ftv-cinema #player{width:100%!important;height:100%!important}html.ftv-cinema #ftv-original-bar{display:none!important}';document.head.appendChild(style);}
    document.documentElement.classList.add('ftv-cinema');
    var attempts=0,qualityPicked=false,videoStarted=false,audioStarted=false;
    clearInterval(playbackTimer);
    function enhance(){
      var wrapper=document.querySelector('#playerwrapper');if(wrapper&&!nextEpisode)nextEpisode=FTV_NEXT.attach(wrapper,readEpisodes);if(!playbackPower&&wrapper)playbackPower=FTV_PLAYBACK_POWER.attach(wrapper,function(){return typeof window.jwplayer==='function'?window.jwplayer('player'):null;});if(!playerUI&&wrapper)playerUI=FTV_PLAYER_UI.attach(wrapper,function(){return typeof window.jwplayer==='function'?window.jwplayer('player'):null;},function(){return nextEpisode;});
      var controlsRoot=document.getElementById('ftv-player-controls'),playerElement=document.querySelector('#player.jwplayer');if(controlsRoot&&playerElement&&controlsRoot.parentNode!==playerElement)playerElement.appendChild(controlsRoot);
      if(!playerProgress&&wrapper)playerProgress=FTV_PLAYER_PROGRESS.attach(wrapper,function(){return document.querySelector('#player video, #playerwrapper video');});
      var progressRoot=document.getElementById('ftv-player-progress');if(progressRoot&&playerElement&&progressRoot.parentNode!==playerElement)playerElement.appendChild(progressRoot);
      var audioPlayer=null;try{if(typeof window.jwplayer==='function')audioPlayer=window.jwplayer('player');}catch(_){}
      var video=document.querySelector('#player video, #playerwrapper video');
      if(video&&!videoStarted){videoStarted=true;FTV_PLAYER.setSound(audioPlayer,video,true);var idle=false;try{idle=!!audioPlayer&&typeof audioPlayer.play==='function'&&audioPlayer.getState()==='idle';}catch(_){}if(idle)audioPlayer.play();else{var promise=video.play();if(promise&&promise.catch)promise.catch(function(){});}}
      if(!audioStarted&&video&&video.readyState>=2)audioStarted=FTV_PLAYER.setSound(audioPlayer,video,true);
      if(!qualityPicked&&video&&video.readyState>=2&&typeof window.jwplayer==='function'){
        qualityPicked=FTV_PLAYER.preferHighest(window.jwplayer('player'));
      }
      if(++attempts>=80||videoStarted&&qualityPicked&&audioStarted)clearInterval(playbackTimer);
    }
    enhance();playbackTimer=setInterval(enhance,250);playbackKeys();
  }
  var playbackKeysInstalled=false;
  function playbackKeys(){
    if(playbackKeysInstalled)return;playbackKeysInstalled=true;

    // Capture before document/player shortcuts, including their key-up volume handlers.
    ['keyup','keypress'].forEach(function(type){window.addEventListener(type,function(e){if(playbackActive&&([13,37,38,39,40].indexOf(e.keyCode)!==-1||/^(Enter|ArrowUp|ArrowDown|ArrowLeft|ArrowRight)$/.test(e.key))){e.preventDefault();e.stopImmediatePropagation();}},true);});
    window.addEventListener('keydown',function(e){
      if(!playbackActive)return;
      if(playerProgress)playerProgress.show();
      if((e.keyCode===13||e.key==='Enter')&&e.repeat){e.preventDefault();e.stopImmediatePropagation();return;}
      if(playerUI&&playerUI.ownsFocus()&&playerUI.handleKey(e)){e.preventDefault();e.stopImmediatePropagation();return;}
      if(nextEpisode&&nextEpisode.handleKey(e)){e.preventDefault();e.stopImmediatePropagation();return;}
      if(playerUI&&playerUI.handleKey(e)){e.preventDefault();e.stopImmediatePropagation();return;}
      var code=e.keyCode,key=e.key,view=savedView();
      if((code===10009||key==='Escape')&&detailsMode){
        e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)exitPlayback();return;
      }

      if((code===10009||key==='Escape')&&((location.hash==='#ftv-return'||/^#ftv-play(?:=|$)/.test(location.hash))||document.referrer.indexOf('http://127.0.0.1:8773/')===0)){e.preventDefault();e.stopImmediatePropagation();history.back();return;}
      if((code===10009||key==='Escape')&&view&&/^\/(home|show\/|mylists\/|watch\/tv\/)/.test(view.path)){e.preventDefault();e.stopImmediatePropagation();location.assign(view.path);return;}
      var video=document.querySelector('video');if(!video)return;
      var active=document.activeElement,inControls=active&&active.closest&&active.closest('button,a,input,select,[role="button"]');
      var action=code===415?'play':code===19?'pause':code===10252?'toggle':code===412?'rewind':code===417?'forward':!inControls&&(code===13||key==='Enter')?'toggle':!inControls&&(code===37||key==='ArrowLeft')?'rewind':!inControls&&(code===39||key==='ArrowRight')?'forward':null;
      if(!action)return;e.preventDefault();e.stopImmediatePropagation();
      if(action==='play'||(action==='toggle'&&video.paused)){var play=video.play();if(play&&play.catch)play.catch(function(){});}else if(action==='pause'||action==='toggle')video.pause();else if(isFinite(video.duration))video.currentTime=Math.max(0,Math.min(video.duration,video.currentTime+(action==='forward'?10:-10)));
    },true);
  }
  // Details pages hold native autoplay paused through the player API, with a bounded guard: a
  // player that keeps restarting is stopped once, never paused in an endless event loop.
  var detailsPause=FTV_PLAYBACK_EXIT.pauseGuard({isActive:function(){return detailsMode&&!playbackActive;},pause:function(video){FTV_PLAYBACK_EXIT.pausePlayer(jwPlayer(),video);},stop:function(video){var jw=jwPlayer();try{if(jw&&typeof jw.stop==='function')jw.stop();}catch(_){}try{if(!video.paused)video.pause();}catch(_){}}});
  document.addEventListener('play',detailsPause.onPlay,true);
  // One idempotent exit: repeated Back presses and late callbacks cannot rerun teardown, and a
  // failing step cannot leave the details page hidden or unfocused.
  function exitPlayback(){
    if(!playbackActive)return false;
    playbackActive=false;playbackExitAt=Date.now();
    FTV_PLAYBACK_EXIT.run([
      function(){clearInterval(playbackTimer);playbackTimer=null;},
      function(){detailsPause.reset();},
      function(){FTV_PLAYBACK_EXIT.pausePlayer(jwPlayer(),playerVideo());},
      function(){if(nextEpisode){var n=nextEpisode;nextEpisode=null;n.destroy();}},
      function(){if(playbackPower){var p=playbackPower;playbackPower=null;p.destroy();}},
      function(){if(playerUI){var u=playerUI;playerUI=null;u.destroy();}},
      function(){if(playerProgress){var g=playerProgress;playerProgress=null;g.destroy();}},
      function(){document.documentElement.classList.remove('ftv-cinema');},
      function(){if(host)host.style.display='block';},
      function(){var title=sourceTitle();if(host&&title)showDetail(title,nav.querySelector('button'));},
      function(){if(host&&!host.contains(document.activeElement))focus(host.querySelector('.overlay .actions button')||nav.querySelector('.active')||nav.querySelector('button'));}
    ]);
    return true;
  }
  coverSource();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
}());

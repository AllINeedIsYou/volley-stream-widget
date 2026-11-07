'use strict';
const overlayParams=new URLSearchParams(location.search),overlayMatch=location.pathname.match(/^\/overlay\/([A-Za-z0-9_-]+)\/?$/);
const overlayFormat=['horizontal','transparent'].includes(overlayParams.get('format'))?overlayParams.get('format'):'vertical';
const isOverlayPreview=overlayParams.get('preview')==='1',nativeSource=overlayFormat!=='transparent'&&Number(overlayParams.get('v'))>=15;
document.documentElement.dataset.overlayFormat=nativeSource?overlayFormat:'svg';
const viewingKey=overlayMatch?.[1]||overlayParams.get('read')||'';
const surface=document.getElementById('broadcast'),warning=document.getElementById('overlay-warning');
let overlayRevision=0,overlayState=null,requestActive=false,invalidLink=false,timeoutVisible=false;
function drawOverlay(){
 if(!overlayState)return;
 timeoutVisible=!!VolleyOverlay.timeoutData(overlayState);
 surface.innerHTML=nativeSource?VolleyNative.markup(overlayState,Date.now(),overlayFormat):VolleyOverlay.markup(overlayState,Date.now(),overlayFormat,{width:innerWidth,height:innerHeight});
 fitOverlay();
 if(!nativeSource)surface.firstElementChild.setAttribute('preserveAspectRatio',VolleyOverlay.aspectRatio(overlayFormat,overlayState.position||'tl',isOverlayPreview));
 if(!isOverlayPreview)reportOverlayGeometry();
}
function fitOverlay(){if(nativeSource)VolleyNative.fit(surface);else VolleyOverlay.fit(surface)}
// Fit the whole native card before fitting any unusually long team name.
if(document.fonts)document.fonts.load('800 52px Scoreboard').then(()=>{if(overlayState)fitOverlay()}).catch(()=>{});
async function refreshOverlay(){
 if(requestActive||invalidLink)return;requestActive=true;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const response=await fetch('/api/state?viewer=1&read='+encodeURIComponent(viewingKey)+'&revision='+overlayRevision,{cache:'no-store',signal:controller.signal});
  if(response.status===401){invalidLink=true;warning.textContent='Ссылка табло недействительна. Скопируйте новую в «Подключение».';return}
  if(response.status!==304){
   if(!response.ok)throw Error('Unavailable');
   const data=await response.json();
   if(data.revision>overlayRevision){overlayState=data.state;overlayRevision=data.revision;drawOverlay()}
  }
  warning.textContent='';
 }catch(error){warning.textContent=overlayState?'НЕТ СВЯЗИ · показан последний полученный счёт':'Подключаем табло…'}
 finally{clearTimeout(timer);requestActive=false}
}
refreshOverlay();setInterval(refreshOverlay,1000);
setInterval(()=>{if(timeoutVisible&&!VolleyOverlay.updateClock(surface))drawOverlay()},100);
window.addEventListener('online',refreshOverlay);
function resizeOverlay(){if(overlayState){if(!nativeSource&&overlayFormat==='horizontal')drawOverlay();else fitOverlay()}queueGeometryReport()}
window.addEventListener('resize',resizeOverlay);
if(window.visualViewport)window.visualViewport.addEventListener('resize',resizeOverlay);

let lastGeometry='',geometryTimer;
function queueGeometryReport(){clearTimeout(geometryTimer);geometryTimer=setTimeout(reportOverlayGeometry,200)}
function reportOverlayGeometry(){
 if(isOverlayPreview)return;
 const metrics={width:innerWidth,height:innerHeight,dpr:devicePixelRatio||1,visualWidth:Math.round(window.visualViewport?.width||innerWidth),visualHeight:Math.round(window.visualViewport?.height||innerHeight),visualScale:window.visualViewport?.scale||1,version:15};
 const serialized=JSON.stringify(metrics);if(serialized===lastGeometry)return;lastGeometry=serialized;
 fetch('/api/overlay-metrics',{method:'POST',headers:{'Content-Type':'application/json','X-Overlay-Key':viewingKey},body:serialized}).catch(()=>{});
}

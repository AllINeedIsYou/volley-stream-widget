'use strict';
const overlayParams=new URLSearchParams(location.search),overlayMatch=location.pathname.match(/^\/overlay\/([A-Za-z0-9_-]+)\/?$/);
const overlayFormat=overlayParams.get('format')==='horizontal'?'horizontal':'vertical';
const viewingKey=overlayMatch?.[1]||overlayParams.get('read')||'';
const surface=document.getElementById('broadcast'),warning=document.getElementById('overlay-warning');
let overlayRevision=0,overlayState=null,requestActive=false,invalidLink=false,timeoutVisible=false;
function drawOverlay(){
 if(!overlayState)return;
 timeoutVisible=!!VolleyOverlay.timeoutData(overlayState);
 surface.innerHTML=VolleyOverlay.markup(overlayState,Date.now(),overlayFormat);VolleyOverlay.fit(surface);
 // Streamlabs positions the source externally. Keep the artwork undistorted inside it.
 const position=overlayState.position||'tl';
 surface.firstElementChild.setAttribute('preserveAspectRatio',`${position.endsWith('r')?'xMax':'xMin'}${position.startsWith('b')?'YMax':'YMin'} meet`);
}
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
window.addEventListener('resize',()=>VolleyOverlay.fit(surface));

/* Browser sources use one uniform scale that keeps the whole card in the layer. */
(function(root){
'use strict';
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const color=(value,fallback='#cbf772')=>/^#[0-9a-f]{6}$/i.test(value)?value:fallback;
function ink(value){const rgb=[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179?'#111b13':'#ffffff'}
const crown='<svg class="native-crown" viewBox="0 0 20 16" role="img" aria-label="Победители" data-winner-crown><path d="M2 4 6 7 10 1 14 7 18 4 16 12H4L2 4Zm2 10h12" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>';
function timeout(s,now){return !s.ended&&s.timeout&&[0,1].includes(s.timeout.team)&&s.timeout.until>now?{...s.timeout,seconds:Math.min(30,Math.ceil((s.timeout.until-now)/1000)),fraction:Math.max(0,Math.min(1,(s.timeout.until-now)/30000))}:null}
function dimensions(s,format){return format==='horizontal'?{width:640,height:s.showTitle?82:68}:{width:370,height:s.showTitle?196:172}}
function layout(width,height,frame){
 const scale=Math.max(0,Math.floor(Math.min(Math.max(0,width)/frame.width,Math.max(0,height)/frame.height)*4096)/4096);
 return {scale,width:frame.width*scale,height:frame.height*scale};
}
function markup(s,now=Date.now(),format='vertical'){
 const horizontal=format==='horizontal',order=s.swapped?[1,0]:[0,1],winner=s.ended&&s.sets[0]!==s.sets[1]?(s.sets[0]>s.sets[1]?0:1):null,active=timeout(s,now),titleColor=color(s.tournamentColor,'#d4f891');
 const header=s.showTitle?`<div class="native-title" style="background:${titleColor};color:${ink(titleColor)}">${esc(s.tournament)}</div>`:'';
 const team=(t,pos)=>{
  const c=color(s.teams[t].color),dots=Array.from({length:2},(_,i)=>`<i class="native-timeout-dot ${i<(s.timeouts?.[t]||0)?'used':''}" data-used="${i<(s.timeouts?.[t]||0)}"></i>`).join('');
  return `<div class="native-team native-team-${pos}" style="--team:${c};--team-ink:${ink(c)}"><div class="native-team-info"><div class="native-name" data-native-name>${esc(s.teams[t].name)}</div><div class="native-team-meta">${winner===t?crown:''}<div class="native-timeouts" aria-label="Использовано тайм-аутов: ${s.timeouts?.[t]||0} из 2"><span>ТАЙМ-АУТЫ</span><span class="native-timeout-dots">${dots}</span></div></div></div><div class="native-set-score" aria-label="Партии: ${s.sets[t]}" data-set-score>${s.sets[t]}${horizontal?'<small>ПАРТИИ</small>':''}</div><div class="native-point-score ${s.points[t]>=100?'native-three-digits':''}" data-point-score>${s.points[t]}</div></div>`;
 };
 let footer;
 if(s.ended)footer=`<div class="native-footer native-finished"><span class="native-finished-label">МАТЧ ЗАВЕРШЁН</span><strong>Победители: ${esc(winner===null?'':s.teams[winner].name)}</strong></div>`;
 else if(active){const c=color(s.teams[active.team].color);footer=`<div class="native-footer native-clock" style="--team:${c};--team-ink:${ink(c)}" data-timeout-until="${active.until}"><span>ТАЙМ-АУТ · ${esc(s.teams[active.team].name)}</span><strong data-timeout-clock>00:${String(active.seconds).padStart(2,'0')}</strong><i class="native-progress-track"><i class="native-progress" data-timeout-progress data-progress-max="100" style="width:${active.fraction*100}%"></i></i></div>`}
 else footer=`<div class="native-footer native-period">${Math.min(s.finishedSets.length+1,5)} ПАРТИЯ · ДО ${s.sets.every(n=>n===2)?15:25}</div>`;
 const summary=order.map(t=>`${s.teams[t].name}: ${s.points[t]} очков, ${s.sets[t]} партий`).join('; ');
 const frame=dimensions(s,format);
 return `<div class="native-scoreboard native-${horizontal?'horizontal':'vertical'}" data-native-width="${frame.width}" data-native-height="${frame.height}" role="img" aria-label="${esc(summary)}">${header}<div class="native-teams">${order.map(team).join('')}</div>${footer}</div>`;
}
function fit(container){
 const card=container.querySelector('.native-scoreboard');
 if(!card)return;
 const frame={width:Number(card.dataset.nativeWidth),height:Number(card.dataset.nativeHeight)},size=layout(container.clientWidth,container.clientHeight,frame);
 card.style.setProperty('--u',size.scale+'px');
 card.style.width=size.width+'px';
 for(const name of container.querySelectorAll('[data-native-name]')){
  name.style.fontSize='';
  const width=name.clientWidth,measured=name.scrollWidth;
  if(width>0&&measured>width){const base=parseFloat(name.ownerDocument.defaultView.getComputedStyle(name).fontSize);name.style.fontSize=(Math.floor(base*width/measured*100)/100)+'px'}
 }
}
const api={markup,fit,dimensions,layout};if(typeof module!=='undefined')module.exports=api;else root.VolleyNative=api;
})(globalThis);

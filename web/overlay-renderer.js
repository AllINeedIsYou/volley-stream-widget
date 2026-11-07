/* A tight vector scoreboard. Its browser surface is used for the scoreboard itself. */
(function(root){
'use strict';
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const color=(value,fallback='#cbf772')=>/^#[0-9a-f]{6}$/i.test(value)?value:fallback;
function ink(value){
 const rgb=[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179?'#111b13':'#ffffff';
}
function timeoutDots(s,team,{x,y,radius=14,step=52}){
 const c=color(s.teams[team].color),used=s.timeouts?.[team]||0;
 return `<g data-timeout-team="${team}" aria-label="Использовано тайм-аутов: ${used} из 2">${Array.from({length:2},(_,i)=>`<circle cx="${x+i*step}" cy="${y}" r="${radius}" fill="${i<used?c:'none'}" stroke="${ink(c)==='#ffffff'?(i<used?'#d9e4dc':'#68776f'):c}" stroke-width="3" data-used="${i<used}"/>`).join('')}</g>`;
}
function nameLines(name){
 const chars=Array.from(name);
 if(chars.length<=22)return [name];
 const middle=Math.ceil(chars.length/2),space=chars.map((c,i)=>c===' '?i:-1).filter(i=>i>6&&i<chars.length-6).sort((a,b)=>Math.abs(a-middle)-Math.abs(b-middle))[0];
 const split=space===undefined?middle:space;
 return [chars.slice(0,split).join(''),chars.slice(space===undefined?split:split+1).join('')];
}
function verticalMarkup(s,now=Date.now()){
 const width=1080,titleHeight=s.showTitle?56:0,rowHeight=200,footerHeight=64,height=titleHeight+rowHeight*2+footerHeight,titleColor=color(s.tournamentColor,'#d4f891');
 const winner=s.ended&&s.sets[0]!==s.sets[1]?(s.sets[0]>s.sets[1]?0:1):null;
 const rect=(x,y,w,h,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
 const text=(x,y,size,value,extra='')=>`<text x="${x}" y="${y}" font-size="${size}" ${extra}>${esc(value)}</text>`;
 let content='';
 if(s.showTitle)content+=rect(0,0,width,titleHeight,titleColor)+text(32,41,36,s.tournament.toLocaleUpperCase('ru'),`fill="${ink(titleColor)}" font-weight="800" letter-spacing="1" data-max="1016"`);
 for(const [position,team] of (s.swapped?[1,0]:[0,1]).entries()){
  const y=titleHeight+position*rowHeight,c=color(s.teams[team].color),lines=nameLines(s.teams[team].name);
  content+=rect(0,y,width,rowHeight,'#141b1c')+rect(0,y,12,rowHeight,c)+rect(740,y,120,rowHeight,'#202829')+rect(860,y,220,rowHeight,c);
  if(position)content+=rect(12,y,848,2,'#394344');
  lines.forEach((line,index)=>{content+=text(32,y+(lines.length===1?86:60+index*54),lines.length===1?84:56,line,'fill="#ffffff" font-weight="800" data-max="676" data-team-name');});
  if(winner===team)content+=`<path d="M2 4 6 7 10 1 14 7 18 4 16 12H4L2 4Zm2 10h12" transform="translate(32 ${y+(lines.length===1?108:124)}) scale(4.2)" fill="#f7d57e" stroke="#f7d57e" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" data-winner-crown/>`;
  content+=text(318,y+166,40,'ТАЙМ-АУТЫ','fill="#d1dcd6" font-weight="800" data-timeout-label');
  content+=timeoutDots(s,team,{x:620,y:y+154,radius:20,step:70});
  content+=text(800,y+131,84,s.sets[team],'fill="#e2ebe6" text-anchor="middle" font-weight="800" data-set-score');
  content+=text(970,y+151,s.points[team]>=100?122:156,s.points[team],`fill="${ink(c)}" text-anchor="middle" font-weight="800" data-point-score`);
 }
 const footerY=titleHeight+rowHeight*2;
 content+=rect(0,footerY,width,footerHeight,'#101819');
 if(s.ended){
  content+=text(24,footerY+41,28,'МАТЧ ЗАВЕРШЁН','fill="#d1dcd6" font-weight="800" data-max="280"');
  content+=text(342,footerY+43,40,`Победители: ${winner===null?'':s.teams[winner].name}`,'fill="#f7d57e" font-weight="800" data-max="710"');
 }else if(timeoutData(s,now)){
  content+=timeoutStrip(s,now,{x:0,y:footerY,width,height:footerHeight,accent:color(s.teams[s.timeout.team].color),vertical:true});
 }else content+=text(width/2,footerY+43,36,`${Math.min(s.finishedSets.length+1,5)} ПАРТИЯ · ДО ${s.sets.every(n=>n===2)?15:25}`,'fill="#e2ebe6" text-anchor="middle" font-weight="800"');
 const order=s.swapped?[1,0]:[0,1],summary=`${s.teams[order[0]].name} ${s.points[order[0]]} : ${s.points[order[1]]} ${s.teams[order[1]].name}`;
 return `<svg xmlns="http://www.w3.org/2000/svg" class="broadcast-scoreboard" viewBox="0 0 ${width} ${height}" preserveAspectRatio="${aspectRatio('vertical',s.position)}" role="img" aria-label="${esc(summary)}" font-family="Scoreboard, Arial, Helvetica, sans-serif" style="font-variant-numeric:tabular-nums"><title>${esc(summary)}</title>${content}</svg>`;
}
function timeoutData(s,now=Date.now()){
 if(s.ended||!s.timeout||![0,1].includes(s.timeout.team)||!Number.isFinite(s.timeout.until)||s.timeout.until<=now)return null;
 return {team:s.timeout.team,until:s.timeout.until,seconds:Math.min(30,Math.ceil((s.timeout.until-now)/1000)),fraction:Math.max(0,Math.min(1,(s.timeout.until-now)/30000))};
}
const clockText=seconds=>'00:'+String(seconds).padStart(2,'0');
const box=(x,y,w,h,fill,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const label=(x,y,size,value,extra='')=>`<text x="${x}" y="${y}" font-size="${size}" ${extra}>${esc(value)}</text>`;
function timeoutStrip(s,now,{x,y,width,height,accent,vertical=false}){
 const active=timeoutData(s,now);if(!active)return '';
 const timerWidth=vertical?184:164,padding=vertical?26:20,progressHeight=4;
 const clockSize=vertical?44:28,labelSize=vertical?36:28,baseline=y+height*.68;
 let html=box(x,y,width,height,'#1b2925')+box(x,y,6,height,accent)+box(x+width-timerWidth,y,timerWidth,height,accent);
 html+=label(x+padding,baseline,labelSize,`ТАЙМ-АУТ · ${s.teams[active.team].name}`,`fill="#ffffff" font-weight="800" data-max="${width-timerWidth-padding-24}"`);
 html+=label(x+width-timerWidth/2,baseline,clockSize,clockText(active.seconds),`fill="${ink(accent)}" text-anchor="middle" font-weight="800" data-timeout-clock`);
 html+=box(x,y+height-progressHeight,width,progressHeight,'#34463d');
 html+=`<rect x="${x}" y="${y+height-progressHeight}" width="${width*active.fraction}" height="${progressHeight}" fill="${accent}" data-timeout-progress data-progress-max="${width}"/>`;
 return `<g data-timeout-until="${active.until}">${html}</g>`;
}
function horizontalHeight(viewport){
 if(!viewport||!Number.isFinite(viewport.width)||!Number.isFinite(viewport.height)||viewport.width<=0||viewport.height<=0)return 240;
 return Math.round(Math.max(126,Math.min(240,1920*viewport.height/viewport.width)));
}
function horizontalMarkup(s,now=Date.now(),viewport=null){
 // Reflow a thin source instead of squeezing the glyphs along its vertical axis.
 const width=1920,height=horizontalHeight(viewport),compact=height<240,rowY=compact?0:s.showTitle?32:0,footerHeight=compact?28:36,rowH=height-rowY-(compact?0:footerHeight),order=s.swapped?[1,0]:[0,1],titleColor=color(s.tournamentColor,'#d4f891');
 const winner=s.ended&&s.sets[0]!==s.sets[1]?(s.sets[0]>s.sets[1]?0:1):null,active=timeoutData(s,now);
 let html=box(0,rowY,width,rowH,'#141b1c');
 if(s.showTitle){
  const chipWidth=Math.min(740,Math.max(180,Array.from(s.tournament).length*18+40)),chipHeight=compact?24:30;
  html+=box(0,0,chipWidth,chipHeight,titleColor)+label(16,compact?21:26,compact?28:32,s.tournament.toLocaleUpperCase('ru'),`fill="${ink(titleColor)}" font-weight="800" data-max="${chipWidth-32}"`);
 }
 for(const [position,team] of order.entries()){
  const left=position===0,c=color(s.teams[team].color),x=left?32:1888,anchor=left?'start':'end',lines=compact?[s.teams[team].name]:nameLines(s.teams[team].name);
  const nameBase=compact?Math.round(height*.4+22):rowY+74;
  html+=box(left?0:1908,rowY,12,rowH,c);
  lines.forEach((line,index)=>{html+=label(x,lines.length===1?nameBase:compact?36+index*40:rowY+40+index*48,lines.length===1?(compact?64:76):(compact?42:52),line,`fill="#ffffff" font-weight="800" text-anchor="${anchor}" data-max="560" data-team-name`)});
  const crownScale=compact?2.5:4.2,crownY=compact?height-48:rowY+(lines.length===1?90:102),crownX=left?32:1888-20*crownScale;
  if(winner===team)html+=`<path d="M2 4 6 7 10 1 14 7 18 4 16 12H4L2 4Zm2 10h12" transform="translate(${crownX} ${crownY}) scale(${crownScale})" fill="#f7d57e" stroke="#f7d57e" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" data-winner-crown/>`;
  const metaBase=compact?height-10:height-footerHeight-10,captionX=left?(winner===team?compact?112:176:32):(winner===team?compact?1808:1740:1888),dotX=left?(winner===team?compact?340:430:compact?260:320):(winner===team?compact?1570:1470:compact?1650:1610);
  if(compact&&active?.team===team){
   const clockX=left?520:1400,progressX=left?24:1330;
   html+=`<g data-timeout-until="${active.until}">${label(left?32:1888,metaBase,32,'ТАЙМ-АУТ',`fill="#ffffff" text-anchor="${anchor}" font-weight="800"`)}${label(clockX,metaBase,40,clockText(active.seconds),`fill="${ink(c)==='#ffffff'?'#ffffff':c}" text-anchor="${left?'end':'start'}" font-weight="800" data-timeout-clock`)}<rect x="${progressX}" y="${height-4}" width="${560*active.fraction}" height="4" fill="${c}" data-timeout-progress data-progress-max="560"/></g>`;
  }else{
   html+=label(captionX,metaBase,compact?30:36,'ТАЙМ-АУТЫ',`fill="#d0ddd5" text-anchor="${anchor}" font-weight="800"`);
   html+=timeoutDots(s,team,{x:dotX,y:metaBase-(compact?7:8),radius:compact?12:16,step:left?compact?50:60:compact?-50:-60});
  }
  const setX=left?682:1238,scoreX=left?760:960,tileHeight=compact?height-footerHeight:rowH,pointSize=s.points[team]>=100?(compact?82:108):(compact?Math.min(126,height*.84):144);
  html+=label(setX,compact?height*.49:rowY+89,compact?60:80,s.sets[team],'fill="#e4ece8" text-anchor="middle" font-weight="800" data-set-score');
  html+=label(setX,compact?height*.75:rowY+134,compact?24:32,'ПАРТИИ','fill="#d0ddd5" text-anchor="middle" font-weight="800"');
  html+=box(scoreX,rowY,200,tileHeight,c)+label(scoreX+100,rowY+tileHeight/2+pointSize*.36,pointSize,s.points[team],`fill="${ink(c)}" text-anchor="middle" font-weight="800" data-point-score`);
 }
 if(compact){
  const caption=s.ended?`Победители: ${winner===null?'':s.teams[winner].name}`:active?'ТАЙМ-АУТ':`${Math.min(s.finishedSets.length+1,5)} ПАРТИЯ · ДО ${s.sets.every(n=>n===2)?15:25}`;
  html+=label(960,height-6,26,caption,`fill="${s.ended?'#f7d57e':'#e2ebe6'}" text-anchor="middle" font-weight="800" data-max="390"`);
 }else if(s.ended){
  html+=box(0,height-footerHeight,width,footerHeight,'#1c241f')+box(0,height-footerHeight,width,2,'#f7d57e');
  html+=label(24,height-8,30,`Победители: ${winner===null?'':s.teams[winner].name}`,'fill="#f7d57e" font-weight="800" data-max="1420"');
  html+=label(1896,height-8,24,'МАТЧ ЗАВЕРШЁН','fill="#c3cec6" font-weight="800" text-anchor="end"');
 }else if(active)html+=timeoutStrip(s,now,{x:300,y:height-footerHeight,width:1320,height:footerHeight,accent:color(s.teams[active.team].color)});
 else html+=box(710,height-footerHeight,500,footerHeight,'#202e28')+label(960,height-8,32,`${Math.min(s.finishedSets.length+1,5)} ПАРТИЯ · ДО ${s.sets.every(n=>n===2)?15:25}`,'fill="#e5eee8" text-anchor="middle" font-weight="800"');
 const summary=`${s.teams[order[0]].name} ${s.points[order[0]]} : ${s.points[order[1]]} ${s.teams[order[1]].name}`;
 return `<svg xmlns="http://www.w3.org/2000/svg" class="broadcast-scoreboard" width="100%" height="100%" viewBox="0 0 ${width} ${height}" preserveAspectRatio="${aspectRatio('horizontal',s.position)}" role="img" aria-label="${esc(summary)}" font-family="Scoreboard, Arial, Helvetica, sans-serif" style="font-variant-numeric:tabular-nums"><title>${esc(summary)}</title>${html}</svg>`;
}
function aspectRatio(format,position='tl',preview=false){
 const x='xMax';
 return `${x}${position.startsWith('b')?'YMax':'YMin'} meet`;
}
function transparentMarkup(s,now=Date.now()){
 // A fixed, transparent vertical frame keeps the source size stable in every state.
 const width=1080,height=440,order=s.swapped?[1,0]:[0,1];
 const winner=s.ended&&s.sets[0]!==s.sets[1]?(s.sets[0]>s.sets[1]?0:1):null;
 const readable=c=>ink(c)==='#ffffff'?'#ffffff':c;
 const type=(x,y,size,value,extra='',fill='#ffffff')=>label(x,y,size,value,`fill="${fill}" stroke="#080c10" stroke-width="8" paint-order="stroke fill" stroke-linejoin="round" font-weight="800" ${extra}`);
 let html='';
 for(const [position,team] of order.entries()){
  const y=16+position*168,c=readable(color(s.teams[team].color)),lines=nameLines(s.teams[team].name);
  lines.forEach((line,i)=>{html+=type(32,y+(lines.length===1?108:66+i*58),lines.length===1?68:54,line,`data-max="${winner===team?648:704}" data-crown-name="${team}"`)});
  html+=type(826,y+110,60,s.sets[team],'text-anchor="middle" data-set-score');
  html+=label(1072,y+130,s.points[team]>=100?108:144,s.points[team],`fill="${c}" stroke="#080c10" stroke-width="10" paint-order="stroke fill" stroke-linejoin="round" text-anchor="end" font-weight="800" data-point-score`);
  if(winner===team)html+=`<path d="M2 4 6 7 10 1 14 7 18 4 16 12H4L2 4Zm2 10h12" transform="translate(698 ${y+(lines.length===1?108:66+(lines.length-1)*58)-56}) scale(3.8)" fill="#f7d57e" stroke="#080c10" stroke-width="2" paint-order="stroke fill" stroke-linejoin="round" data-winner-crown data-crown-for="${team}"/>`;
 }
 const active=timeoutData(s,now);
 if(winner!==null)html+=type(32,410,48,`Победители: ${s.teams[winner].name}`,'data-max="1016" data-winner-label','#f7d57e');
 else if(active){
  html+=`<g data-timeout-until="${active.until}">${type(32,410,46,`ТАЙМ-АУТ · ${s.teams[active.team].name}`,'data-max="790"')}${type(1072,410,62,clockText(active.seconds),'text-anchor="end" data-timeout-clock')}</g>`;
 }
 const summary=order.map(t=>`${s.teams[t].name}: ${s.points[t]} очков, ${s.sets[t]} партий`).join('; ');
 return `<svg xmlns="http://www.w3.org/2000/svg" class="broadcast-scoreboard text-only-scoreboard" viewBox="0 0 ${width} ${height}" preserveAspectRatio="${aspectRatio('transparent',s.position)}" role="img" aria-label="${esc(summary)}" font-family="Scoreboard, Arial, Helvetica, sans-serif" style="font-variant-numeric:tabular-nums"><title>${esc(summary)}</title>${html}</svg>`;
}
function markup(s,now=Date.now(),format='vertical',viewport=null){return format==='horizontal'?horizontalMarkup(s,now,viewport):format==='transparent'?transparentMarkup(s,now):verticalMarkup(s,now)}
function updateClock(container,now=Date.now()){
 const group=container.querySelector('[data-timeout-until]');if(!group)return false;
 const remaining=Number(group.dataset.timeoutUntil)-now;if(remaining<=0)return false;
 const clock=group.querySelector('[data-timeout-clock]'),progress=group.querySelector('[data-timeout-progress]');
 const value=clockText(Math.min(30,Math.ceil(remaining/1000)));
 if(clock.textContent!==value)clock.textContent=value;
 if(progress){const width=Math.max(0,Math.min(1,remaining/30000))*Number(progress.dataset.progressMax);if(progress.style&&progress.tagName?.toLowerCase()!=='rect')progress.style.width=width+'%';else progress.setAttribute('width',width)}
 return true;
}
function fit(container){
 for(const text of container.querySelectorAll('text[data-max]')){
  // Natural font sizing keeps glyph proportions; SVG textLength squeezed every glyph.
  const base=Number(text.dataset.baseSize||text.getAttribute('font-size'));
  text.dataset.baseSize=base;
  text.removeAttribute('textLength');text.removeAttribute('lengthAdjust');text.setAttribute('font-size',base);
  const available=Number(text.dataset.max),measured=text.getComputedTextLength();
  if(measured>available)text.setAttribute('font-size',Math.floor(base*available/measured*100)/100);
 }
 for(const crown of container.querySelectorAll('[data-crown-for]')){
  const names=container.querySelectorAll(`text[data-crown-name="${crown.dataset.crownFor}"]`),name=names[names.length-1];
  if(!name)continue;
  const x=Number(name.getAttribute('x'))+name.getComputedTextLength()+18,y=Number(name.getAttribute('y'))-56;
  crown.setAttribute('transform',`translate(${Math.min(700,x)} ${y}) scale(3.8)`);
 }
}
const renderer={markup,fit,nameLines,timeoutData,updateClock,ink,aspectRatio,horizontalHeight};
if(typeof module!=='undefined')module.exports=renderer;else root.VolleyOverlay=renderer;
})(globalThis);

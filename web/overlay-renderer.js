/* A tight vector scoreboard. Its browser surface is used for the scoreboard itself. */
(function(root){
'use strict';
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const color=value=>/^#[0-9a-f]{6}$/i.test(value)?value:'#cbf772';
function nameLines(name){
 const chars=Array.from(name);
 if(chars.length<=22)return [name];
 const middle=Math.ceil(chars.length/2),space=chars.map((c,i)=>c===' '?i:-1).filter(i=>i>6&&i<chars.length-6).sort((a,b)=>Math.abs(a-middle)-Math.abs(b-middle))[0];
 const split=space===undefined?middle:space;
 return [chars.slice(0,split).join(''),chars.slice(space===undefined?split:split+1).join('')];
}
function verticalMarkup(s,now=Date.now()){
 const width=1080,titleHeight=s.showTitle?84:0,rowHeight=176;
 const winner=s.ended&&s.sets[0]!==s.sets[1]?(s.sets[0]>s.sets[1]?0:1):null;
 const footerHeight=s.ended?148:84,height=titleHeight+rowHeight*2+footerHeight;
 const winnerName=winner===null?'':s.teams[winner].name;
 const rect=(x,y,w,h,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
 const text=(x,y,size,value,extra='')=>`<text x="${x}" y="${y}" font-size="${size}" ${extra}>${esc(value)}</text>`;
 let content='';
 if(s.showTitle)content+=rect(0,0,width,titleHeight,'#d4f891')+text(40,54,30,s.tournament.toLocaleUpperCase('ru'), 'fill="#18230f" font-weight="800" letter-spacing="2" data-max="1000"');
 for(const [position,team] of (s.swapped?[1,0]:[0,1]).entries()){
  const y=titleHeight+position*rowHeight,c=color(s.teams[team].color),lines=nameLines(s.teams[team].name);
  content+=rect(0,y,1080,rowHeight,'#141b1c')+rect(0,y,12,rowHeight,c)+rect(780,y,112,rowHeight,'#202829')+rect(892,y,188,rowHeight,c);
  if(position)content+=rect(12,y,880,2,'#394344');
  const max=winner===team?658:696;
  lines.forEach((line,index)=>{content+=text(44,y+(lines.length===1?72:54+index*48),46,line,`fill="#ffffff" font-weight="800" data-max="${max}"`)});
  if(winner===team)content+=`<path d="M2 4 6 7 10 1 14 7 18 4 16 12H4L2 4Zm2 10h12" transform="translate(708 ${y+30}) scale(3)" fill="#f7d57e" stroke="#f7d57e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  content+=text(44,y+144,30,'ЗАМЕНЫ', 'fill="#d1dcd6" font-weight="700" letter-spacing="1"');
  content+=text(226,y+144,34,`${s.substitutions?.[team]||0}/6`,`fill="${(s.substitutions?.[team]||0)===6?c:'#ffffff'}" font-weight="800"`);
  content+=text(836,y+108,52,s.sets[team],'fill="#d8e1de" text-anchor="middle" font-weight="700"');
  content+=text(986,y+124,s.points[team]>=100?92:112,s.points[team],'fill="#111b13" text-anchor="middle" font-weight="800"');
 }
 const footerY=titleHeight+rowHeight*2;
 content+=rect(0,footerY,width,footerHeight,'#101819');
 if(s.ended){
  content+=text(40,footerY+49,30,'МАТЧ ЗАВЕРШЁН','fill="#d1dcd6" font-weight="700" letter-spacing="1"');
  content+=text(40,footerY+110,40,`Победители: ${winnerName}`,'fill="#f7d57e" font-weight="800" data-max="1000"');
 }else{
  const target=s.sets.every(n=>n===2)?15:25;
  const active=timeoutData(s,now);
  if(active){
   content+=timeoutStrip(s,now,{x:0,y:footerY,width,height:84,accent:color(s.teams[active.team].color),vertical:true});
  }else content+=text(40,footerY+53,30,`${Math.min(s.finishedSets.length+1,5)} ПАРТИЯ · ДО ${target}`,'fill="#e2ebe6" font-weight="700" letter-spacing="1" data-max="1000"');
 }
 const summary=`${s.teams[0].name} ${s.points[0]} : ${s.points[1]} ${s.teams[1].name}`;
 return `<svg xmlns="http://www.w3.org/2000/svg" class="broadcast-scoreboard" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMinYMin meet" role="img" aria-label="${esc(summary)}" font-family="Arial, Helvetica, sans-serif" style="font-variant-numeric:tabular-nums"><title>${esc(summary)}</title>${content}</svg>`;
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
 const timerWidth=vertical?154:158,padding=vertical?32:24,progressWidth=width-4;
 let html=box(x,y,width,height,'#1b2925',8)+box(x,y,6,height,accent)+box(x+width-timerWidth-12,y+10,timerWidth,height-24,accent,6);
 html+=label(x+padding,y+height*.58,vertical?28:26,`ТАЙМ-АУТ · ${s.teams[active.team].name}`,`fill="#ffffff" font-weight="800" data-max="${width-timerWidth-padding-44}"`);
 html+=label(x+width-timerWidth/2-12,y+height*.62,vertical?36:38,clockText(active.seconds),'fill="#10190f" text-anchor="middle" font-weight="800" data-timeout-clock');
 html+=box(x+2,y+height-6,progressWidth,6,'#34463d');
 html+=`<rect x="${x+2}" y="${y+height-6}" width="${progressWidth*active.fraction}" height="6" fill="${accent}" data-timeout-progress data-progress-max="${progressWidth}"/>`;
 return `<g data-timeout-until="${active.until}">${html}</g>`;
}
function horizontalMarkup(s,now=Date.now()){
 const width=1600,height=324,rowY=48,rowH=184,order=s.swapped?[1,0]:[0,1];
 const winner=s.ended&&s.sets[0]!==s.sets[1]?(s.sets[0]>s.sets[1]?0:1):null;
 let html='';
 if(s.showTitle){
  const chipWidth=Math.min(680,Math.max(160,Array.from(s.tournament).length*18+48));
  html+=box(0,0,chipWidth,42,'#d4f891',6)+label(24,29,22,s.tournament.toLocaleUpperCase('ru'),`fill="#18230f" font-weight="800" letter-spacing="1" data-max="${chipWidth-48}"`);
 }
 html+=box(0,rowY,width,rowH,'#141b1c',6);
 for(const [position,team] of order.entries()){
  const left=position===0,c=color(s.teams[team].color),x=left?42:1558,anchor=left?'start':'end',lines=nameLines(s.teams[team].name);
  html+=box(left?0:1590,rowY,10,rowH,c);
  const max=winner===team?364:432;
  lines.forEach((line,index)=>{html+=label(x,rowY+(lines.length===1?70:48+index*42),lines.length===1?44:36,line,`fill="#ffffff" font-weight="800" text-anchor="${anchor}" data-max="${max}"`)});
  if(winner===team){const crownX=left?422:1126;html+=`<path d="M2 4 6 7 10 1 14 7 18 4 16 12H4L2 4Zm2 10h12" transform="translate(${crownX} ${rowY+24}) scale(2.6)" fill="#f7d57e" stroke="#f7d57e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`}
  html+=label(x,rowY+136,22,`ЗАМЕНЫ ${s.substitutions?.[team]||0}/6`,`fill="#d1dcd6" font-weight="700" text-anchor="${anchor}"`);
  const barsX=left?42:1374;
  for(let i=0;i<6;i++)html+=box(barsX+i*32,rowY+150,24,5,i<(s.substitutions?.[team]||0)?c:'#34413d',2);
  const metaX=left?338:1160;
  html+=label(metaX,rowY+122,16,'ТАЙМ-АУТЫ','fill="#bdccc6" font-weight="700"');
  for(let i=0;i<2;i++)html+=`<circle cx="${metaX+18+i*35}" cy="${rowY+149}" r="9" fill="${i<(s.timeouts?.[team]||0)?c:'none'}" stroke="${c}" stroke-width="2"/>`;
  const setX=left?540:1060,scoreX=left?600:800;
  html+=label(setX,rowY+78,46,s.sets[team],'fill="#e4ece8" text-anchor="middle" font-weight="800"');
  html+=label(setX,rowY+114,17,'ПАРТИИ','fill="#bdccc6" text-anchor="middle" font-weight="700"');
  html+=box(scoreX,rowY,200,rowH,c)+label(scoreX+100,rowY+132,s.points[team]>=100?92:112,s.points[team],'fill="#111b13" text-anchor="middle" font-weight="800"');
 }
 const active=timeoutData(s,now);
 if(s.ended){
  html+=box(0,244,width,72,'#1c241f',6)+box(0,244,width,3,'#f7d57e');
  html+=label(28,273,20,'МАТЧ ЗАВЕРШЁН','fill="#c3cec6" font-weight="700"');
  html+=label(28,307,28,`Победители: ${winner===null?'':s.teams[winner].name}`,'fill="#f7d57e" font-weight="800" data-max="1544"');
 }else if(active){
  html+=timeoutStrip(s,now,{x:300,y:244,width:1000,height:72,accent:color(s.teams[active.team].color)});
 }else{
  html+=box(610,252,380,48,'#202e28',6)+label(800,284,24,`${Math.min(s.finishedSets.length+1,5)} ПАРТИЯ · ДО ${s.sets.every(n=>n===2)?15:25}`,'fill="#d9e5dc" text-anchor="middle" font-weight="800"');
 }
 const summary=`${s.teams[order[0]].name} ${s.points[order[0]]} : ${s.points[order[1]]} ${s.teams[order[1]].name}`;
 return `<svg xmlns="http://www.w3.org/2000/svg" class="broadcast-scoreboard" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMinYMin meet" role="img" aria-label="${esc(summary)}" font-family="Arial, Helvetica, sans-serif" style="font-variant-numeric:tabular-nums"><title>${esc(summary)}</title>${html}</svg>`;
}
function markup(s,now=Date.now(),format='vertical'){return format==='horizontal'?horizontalMarkup(s,now):verticalMarkup(s,now)}
function updateClock(container,now=Date.now()){
 const group=container.querySelector('[data-timeout-until]');if(!group)return false;
 const remaining=Number(group.dataset.timeoutUntil)-now;if(remaining<=0)return false;
 const clock=group.querySelector('[data-timeout-clock]'),progress=group.querySelector('[data-timeout-progress]');
 const value=clockText(Math.min(30,Math.ceil(remaining/1000)));
 if(clock.textContent!==value)clock.textContent=value;
 progress.setAttribute('width',Math.max(0,Math.min(1,remaining/30000))*Number(progress.dataset.progressMax));
 return true;
}
function fit(container){
 for(const text of container.querySelectorAll('text[data-max]')){
  const available=Number(text.dataset.max),measured=text.getComputedTextLength();
  if(measured>available){text.setAttribute('textLength',available);text.setAttribute('lengthAdjust','spacingAndGlyphs')}
 }
}
const renderer={markup,fit,nameLines,timeoutData,updateClock};
if(typeof module!=='undefined')module.exports=renderer;else root.VolleyOverlay=renderer;
})(globalThis);

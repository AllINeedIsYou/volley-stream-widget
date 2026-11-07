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
 const width=1080,titleHeight=s.showTitle?84:0,rowHeight=176,titleColor=color(s.tournamentColor,'#d4f891');
 const winner=s.ended&&s.sets[0]!==s.sets[1]?(s.sets[0]>s.sets[1]?0:1):null;
 const footerHeight=s.ended?148:84,height=titleHeight+rowHeight*2+footerHeight;
 const winnerName=winner===null?'':s.teams[winner].name;
 const rect=(x,y,w,h,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
 const text=(x,y,size,value,extra='')=>`<text x="${x}" y="${y}" font-size="${size}" ${extra}>${esc(value)}</text>`;
 let content='';
 if(s.showTitle)content+=rect(0,0,width,titleHeight,titleColor)+text(40,54,30,s.tournament.toLocaleUpperCase('ru'), `fill="${ink(titleColor)}" font-weight="800" letter-spacing="2" data-max="1000"`);
 for(const [position,team] of (s.swapped?[1,0]:[0,1]).entries()){
  const y=titleHeight+position*rowHeight,c=color(s.teams[team].color),lines=nameLines(s.teams[team].name);
  content+=rect(0,y,1080,rowHeight,'#141b1c')+rect(0,y,12,rowHeight,c)+rect(780,y,112,rowHeight,'#202829')+rect(892,y,188,rowHeight,c);
  if(position)content+=rect(12,y,880,2,'#394344');
  const max=winner===team?658:696;
  lines.forEach((line,index)=>{content+=text(44,y+(lines.length===1?72:42+index*44),lines.length===1?54:48,line,`fill="#ffffff" font-weight="800" data-max="${max}"`)});
  if(winner===team)content+=`<path d="M2 4 6 7 10 1 14 7 18 4 16 12H4L2 4Zm2 10h12" transform="translate(708 ${y+30}) scale(3)" fill="#f7d57e" stroke="#f7d57e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  content+=text(400,y+125,28,'ТАЙМ-АУТЫ','fill="#d1dcd6" font-weight="800"');
  content+=timeoutDots(s,team,{x:420,y:y+155,step:52});
  content+=text(836,y+108,52,s.sets[team],'fill="#d8e1de" text-anchor="middle" font-weight="700"');
  content+=text(986,y+124,s.points[team]>=100?92:124,s.points[team],`fill="${ink(c)}" text-anchor="middle" font-weight="800"`);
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
function timeoutStrip(s,now,{x,y,width,height,accent,vertical=false,large=false}){
 const active=timeoutData(s,now);if(!active)return '';
 const compact=height<=56,timerWidth=large?200:compact?136:vertical?154:158,padding=vertical||large?32:24,progressWidth=width-4,progressHeight=large?8:compact?4:6;
 let html=box(x,y,width,height,'#1b2925',8)+box(x,y,large?10:6,height,accent)+box(x+width-timerWidth-12,y+(large?2:compact?6:10),timerWidth,height-(large?12:compact?16:24),accent,6);
 html+=label(x+padding,y+height*(large ? 0.66 : 0.58),large?34:compact?24:vertical?28:26,`ТАЙМ-АУТ · ${s.teams[active.team].name}`,`fill="#ffffff" font-weight="800" data-max="${width-timerWidth-padding-44}"`);
 html+=label(x+width-timerWidth/2-12,y+height*(large ? 0.68 : 0.62),large?40:compact?28:vertical?36:38,clockText(active.seconds),`fill="${ink(accent)}" text-anchor="middle" font-weight="800" data-timeout-clock`);
 html+=box(x+2,y+height-progressHeight,progressWidth,progressHeight,'#34463d');
 html+=`<rect x="${x+2}" y="${y+height-progressHeight}" width="${progressWidth*active.fraction}" height="${progressHeight}" fill="${accent}" data-timeout-progress data-progress-max="${progressWidth}"/>`;
 return `<g data-timeout-until="${active.until}">${html}</g>`;
}
function horizontalMarkup(s,now=Date.now()){
 // Mobile source frame: 1920x240 matches a full-width strip in a 16:9 scene.
 const width=1920,height=240,rowY=38,rowH=154,order=s.swapped?[1,0]:[0,1],titleColor=color(s.tournamentColor,'#d4f891');
 const winner=s.ended&&s.sets[0]!==s.sets[1]?(s.sets[0]>s.sets[1]?0:1):null;
 let html='';
 if(s.showTitle){
  const chipWidth=Math.min(800,Math.max(200,Array.from(s.tournament).length*20+40));
  html+=box(0,0,chipWidth,34,titleColor,4)+label(20,29,32,s.tournament.toLocaleUpperCase('ru'),`fill="${ink(titleColor)}" font-weight="800" letter-spacing="1" data-max="${chipWidth-40}"`);
 }
 html+=box(0,rowY,width,rowH,'#141b1c',4);
 for(const [position,team] of order.entries()){
  const left=position===0,c=color(s.teams[team].color),x=left?40:1880,anchor=left?'start':'end',lines=nameLines(s.teams[team].name);
  html+=box(left?0:1906,rowY,14,rowH,c);
  const max=winner===team?480:560;
  lines.forEach((line,index)=>{html+=label(x,rowY+(lines.length===1?68:36+index*38),lines.length===1?64:44,line,`fill="#ffffff" font-weight="800" text-anchor="${anchor}" data-max="${max}"`)});
  if(winner===team){const crownX=left?560:1300;html+=`<path d="M2 4 6 7 10 1 14 7 18 4 16 12H4L2 4Zm2 10h12" transform="translate(${crownX} ${rowY+16}) scale(3.4)" fill="#f7d57e" stroke="#f7d57e" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`}
  const metaX=left?396:1324;
  html+=label(metaX,rowY+111,36,'ТАЙМ-АУТЫ','fill="#d0ddd5" font-weight="800"');
  html+=timeoutDots(s,team,{x:metaX+22,y:rowY+138,radius:16,step:56});
  const setX=left?675:1245,scoreX=left?750:960;
  html+=label(setX,rowY+74,62,s.sets[team],'fill="#e4ece8" text-anchor="middle" font-weight="800"');
  html+=label(setX,rowY+128,32,'ПАРТИИ','fill="#d0ddd5" text-anchor="middle" font-weight="800"');
  html+=box(scoreX,rowY,210,rowH,c)+label(scoreX+105,rowY+128,s.points[team]>=100?108:140,s.points[team],`fill="${ink(c)}" text-anchor="middle" font-weight="800"`);
 }
 const active=timeoutData(s,now);
 if(s.ended){
  html+=box(0,196,width,44,'#1c241f',4)+box(0,196,width,4,'#f7d57e');
  html+=label(24,230,36,`Победители: ${winner===null?'':s.teams[winner].name}`,'fill="#f7d57e" font-weight="800" data-max="1400"');
  html+=label(1896,230,28,'МАТЧ ЗАВЕРШЁН','fill="#c3cec6" font-weight="800" text-anchor="end"');
 }else if(active){
  html+=timeoutStrip(s,now,{x:300,y:196,width:1320,height:44,accent:color(s.teams[active.team].color),large:true});
 }else{
  html+=box(710,196,500,44,'#202e28',4)+label(960,231,38,`${Math.min(s.finishedSets.length+1,5)} ПАРТИЯ · ДО ${s.sets.every(n=>n===2)?15:25}`,'fill="#e5eee8" text-anchor="middle" font-weight="800"');
 }
 const summary=`${s.teams[order[0]].name} ${s.points[order[0]]} : ${s.points[order[1]]} ${s.teams[order[1]].name}`;
 return `<svg xmlns="http://www.w3.org/2000/svg" class="broadcast-scoreboard" width="100%" height="100%" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="${esc(summary)}" font-family="Scoreboard, Arial, Helvetica, sans-serif" style="font-variant-numeric:tabular-nums"><title>${esc(summary)}</title>${html}</svg>`;
}
function aspectRatio(format,position='tl',preview=false){
 if(format==='horizontal'&&!preview)return 'none';
 const x=format!=='horizontal'||position.endsWith('r')?'xMax':'xMin';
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
  lines.forEach((line,i)=>{html+=type(32,y+(lines.length===1?108:66+i*58),lines.length===1?68:54,line,`data-max="${winner===team?648:704}"`)});
  html+=type(826,y+110,60,s.sets[team],'text-anchor="middle" data-set-score');
  html+=label(1072,y+130,s.points[team]>=100?108:144,s.points[team],`fill="${c}" stroke="#080c10" stroke-width="10" paint-order="stroke fill" stroke-linejoin="round" text-anchor="end" font-weight="800" data-point-score`);
  if(winner===team)html+=`<path d="M2 4 6 7 10 1 14 7 18 4 16 12H4L2 4Zm2 10h12" transform="translate(706 ${y+54}) scale(3)" fill="#f7d57e" stroke="#080c10" stroke-width="2" paint-order="stroke fill" stroke-linejoin="round" data-winner-crown/>`;
 }
 const active=timeoutData(s,now);
 if(winner!==null)html+=type(32,410,48,`Победители: ${s.teams[winner].name}`,'data-max="1016" data-winner-label','#f7d57e');
 else if(active){
  html+=`<g data-timeout-until="${active.until}">${type(32,410,46,`ТАЙМ-АУТ · ${s.teams[active.team].name}`,'data-max="790"')}${type(1072,410,62,clockText(active.seconds),'text-anchor="end" data-timeout-clock')}</g>`;
 }
 const summary=order.map(t=>`${s.teams[t].name}: ${s.points[t]} очков, ${s.sets[t]} партий`).join('; ');
 return `<svg xmlns="http://www.w3.org/2000/svg" class="broadcast-scoreboard text-only-scoreboard" viewBox="0 0 ${width} ${height}" preserveAspectRatio="${aspectRatio('transparent',s.position)}" role="img" aria-label="${esc(summary)}" font-family="Scoreboard, Arial, Helvetica, sans-serif" style="font-variant-numeric:tabular-nums"><title>${esc(summary)}</title>${html}</svg>`;
}
function markup(s,now=Date.now(),format='vertical'){return format==='horizontal'?horizontalMarkup(s,now):format==='transparent'?transparentMarkup(s,now):verticalMarkup(s,now)}
function updateClock(container,now=Date.now()){
 const group=container.querySelector('[data-timeout-until]');if(!group)return false;
 const remaining=Number(group.dataset.timeoutUntil)-now;if(remaining<=0)return false;
 const clock=group.querySelector('[data-timeout-clock]'),progress=group.querySelector('[data-timeout-progress]');
 const value=clockText(Math.min(30,Math.ceil(remaining/1000)));
 if(clock.textContent!==value)clock.textContent=value;
 if(progress)progress.setAttribute('width',Math.max(0,Math.min(1,remaining/30000))*Number(progress.dataset.progressMax));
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
}
const renderer={markup,fit,nameLines,timeoutData,updateClock,ink,aspectRatio};
if(typeof module!=='undefined')module.exports=renderer;else root.VolleyOverlay=renderer;
})(globalThis);

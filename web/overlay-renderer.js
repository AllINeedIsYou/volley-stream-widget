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
function markup(s,now=Date.now()){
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
  const timeout=s.timeout&&s.timeout.until>now?` · ТАЙМ-АУТ ${Math.ceil((s.timeout.until-now)/1000)} С`:'';
  content+=text(40,footerY+53,30,`${Math.min(s.finishedSets.length+1,5)} ПАРТИЯ · ДО ${target}${timeout}`,'fill="#e2ebe6" font-weight="700" letter-spacing="1" data-max="1000"');
 }
 const summary=`${s.teams[0].name} ${s.points[0]} : ${s.points[1]} ${s.teams[1].name}`;
 return `<svg xmlns="http://www.w3.org/2000/svg" class="broadcast-scoreboard" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMinYMin meet" role="img" aria-label="${esc(summary)}" font-family="Arial, Helvetica, sans-serif" style="font-variant-numeric:tabular-nums"><title>${esc(summary)}</title>${content}</svg>`;
}
function fit(container){
 for(const text of container.querySelectorAll('text[data-max]')){
  const available=Number(text.dataset.max),measured=text.getComputedTextLength();
  if(measured>available){text.setAttribute('textLength',available);text.setAttribute('lengthAdjust','spacingAndGlyphs')}
 }
}
const renderer={markup,fit,nameLines};
if(typeof module!=='undefined')module.exports=renderer;else root.VolleyOverlay=renderer;
})(globalThis);

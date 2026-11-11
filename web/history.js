(function(root){
'use strict';
const E=typeof module!=='undefined'?require('./engine.js'):root.Sideout;
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function rallyRows(set){
 if(!Array.isArray(set.rallies))return [];
 const score=[...set.rallyStart],start=score[0]+score[1];
 return set.rallies.map((team,i)=>{score[team]++;return {number:start+i+1,team,score:[...score]}});
}
const ink=team=>E.textColor(team.color)==='#ffffff'?'#e0e9e2':team.color;
const eventLabels={substitutions:'Замена',reverseSubstitutions:'Обратная замена',timeouts:'Тайм-аут'};
const markerGap=14;
function eventMarkers(s,events,points,x,y,start,top,bottom){
 const groups=[];
 for(const event of events){
  const cx=x(event.after+0.5),anchorY=y(points[event.after].score[event.team]);
  let group=groups.at(-1);
  if(!group||cx-group.at(-1).cx>=markerGap){
   group=[];
   groups.push(group);
  }
  group.push({event,cx,anchorY});
 }
 // Keep each event's x position. Give nearby marks room and connect shifted ones to the score.
 let stems='',markers='';
 for(const group of groups){
  group.sort((a,b)=>a.anchorY-b.anchorY);
  let minY=top;
  for(const [index,{event,cx,anchorY}] of group.entries()){
   const maxY=bottom-markerGap*(group.length-1-index);
   const cy=Math.max(minY,Math.min(anchorY,maxY));
   minY=cy+markerGap;
   const team=s.teams[event.team],color=ink(team);
   const score=points[event.after].score;
   const caption=`${eventLabels[event.kind]} · ${team.name} · счёт ${score.join(' : ')} · розыгрышей ${start+event.after}`;
   if(cy!==anchorY)stems+=`<line x1="${cx}" x2="${cx}" y1="${anchorY}" y2="${cy}" stroke="${color}" opacity=".5"/>`;
   const marker=event.kind==='timeouts'
    ?`<path d="M ${cx} ${cy-6} v 12" stroke="#131a16" stroke-width="8" stroke-linecap="round"/><path d="M ${cx} ${cy-6} v 12" stroke="${color}" stroke-width="3" stroke-linecap="round"/>`
    :`<circle cx="${cx}" cy="${cy}" r="5.5" fill="${event.kind==='substitutions'?'#131a16':color}" stroke="${color}" stroke-width="2"/>`;
   markers+=`<g data-rally-event="${event.kind}"><title>${esc(caption)}</title>${marker}</g>`;
  }
 }
 return stems+markers;
}
function graph(s,set,rows){
 const points=[{score:set.rallyStart},...rows],events=set.rallyEvents||[];
 const max=Math.max(5,...set.points),width=560,left=32,top=14,right=544;
 const bottom=Math.max(177,top+markerGap*(events.length-1)),height=bottom+33;
 const trailingEvent=events.some(event=>event.after===rows.length);
 const extent=Math.max(1,rows.length+(trailingEvent?1:0));
 const x=i=>left+(right-left)*i/extent,y=n=>bottom-(bottom-top)*n/max;
 const start=set.rallyStart[0]+set.rallyStart[1];
 const step=Math.max(1,Math.ceil(max/5));let grid='';
 for(let n=0;n<=max;n+=step)grid+=`<line x1="${left}" x2="${right}" y1="${y(n)}" y2="${y(n)}" stroke="#37443c"/><text x="24" y="${y(n)+4}" text-anchor="end" fill="#a4b6a9" font-size="11">${n}</text>`;
 const lines=s.teams.map((team,t)=>{
  const endX=x(rows.length),endY=y(set.points[t]),color=ink(team);
  // The score holds until the next rally, so each event sits at the exact score.
  let path=`M ${left} ${y(points[0].score[t])}`;
  for(let i=1;i<points.length;i++)path+=` H ${x(i)} V ${y(points[i].score[t])}`;
  if(trailingEvent)path+=` H ${right}`;
  return `<path d="${path}" fill="none" stroke="${color}" stroke-width="3" ${t?'stroke-dasharray="7 4"':''} stroke-linejoin="round"/><circle cx="${endX}" cy="${endY}" r="4" fill="${color}"/>`;
 }).join('');
 const marks=eventMarkers(s,events,points,x,y,start,top,bottom);
 return `<svg class="rally-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Ход счёта за ${rows.length} записанных розыгрышей. ${esc(s.teams[0].name)}: ${set.points[0]}, ${esc(s.teams[1].name)}: ${set.points[1]}">${grid}${lines}${marks}<text x="${left}" y="${bottom+24}" fill="#a4b6a9" font-size="11">${start}</text><text x="${right}" y="${bottom+24}" text-anchor="end" fill="#a4b6a9" font-size="11">${rows.at(-1)?.number??start} розыгрышей</text></svg>`;
}
function metricTable(s,values,partial=false){
 return `<div class="stats-table-wrap"><table class="stats-table"><thead><tr><th>Показатель</th>${s.teams.map(t=>`<th scope="col">${esc(t.name)}</th>`).join('')}</tr></thead><tbody>${[['Очки','points'],['Замены','substitutions'],['Обратные замены','reverseSubstitutions'],['Тайм-ауты','timeouts']].map(([label,key])=>`<tr><th scope="row">${label}</th>${[0,1].map(t=>`<td>${values[key]?.[t]??'—'}${partial&&key!=='points'&&Array.isArray(values[key])?'*':''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function details(s,index=0){
 const stats=E.statistics(s),set=stats.sets[Math.max(0,Math.min(index,stats.sets.length-1))],rows=rallyRows(set),missing=!Array.isArray(set.rallies),partial=!missing&&set.rallyStart.some(Boolean);
 const events=set.rallyEvents||[];
 const recorded=Object.keys(eventLabels).reduce((total,kind)=>total+(set[kind]?.[0]||0)+(set[kind]?.[1]||0),0);
 const eventNote=recorded>events.length?'<p class="stats-note">Для части событий время в партии не записывалось.</p>':'';
 const eventLegend=events.length?'<div class="rally-legend rally-event-legend"><span><b aria-hidden="true">○</b>Замена</span><span><b aria-hidden="true">●</b>Обратная замена</span><span><b aria-hidden="true">│</b>Тайм-аут</span></div>':'';
 const chart=rows.length||events.length?eventLegend+graph(s,set,rows):'';
 return `<div class="match-stat-header"><p class="eyebrow">${esc(s.tournament)}</p><div class="match-result"><span>${esc(s.teams[0].name)}</span><strong>${s.sets.join(' : ')}</strong><span>${esc(s.teams[1].name)}</span></div><p class="muted">${s.ended?'Итоговый счёт по партиям':'Счёт по партиям · матч не завершён'}</p></div><h3>Всего за матч</h3>${metricTable(s,stats.knownSets?stats.totals:{...stats.totals,timeouts:null,substitutions:null,reverseSubstitutions:null},!stats.complete)}${stats.complete?'':'<p class="stats-note">* Сумма по партиям с сохранённой статистикой. Для старых партий подробных данных нет.</p>'}<h3>По партиям</h3><div class="stats-set-tabs" role="group" aria-label="Выбор партии">${stats.sets.map((x,i)=>`<button class="stats-set-tab" data-stat-set="${i}" aria-pressed="${x===set}"><span>${x.number}-я${x.finished?'':' · в игре'}</span><strong>${x.points.join(' : ')}</strong></button>`).join('')}</div><h3>${set.number}-я партия</h3>${metricTable(s,set)}<section class="rally-section"><h3>Розыгрыши</h3><p class="stats-note">Каждое «+1» — выигранный розыгрыш. Очки и порядок учитывают исправления «−1» и отмену.</p><div class="rally-legend">${s.teams.map((t,i)=>`<span><i style="--line:${ink(t)}" class="${i?'dashed':''}"></i>${esc(t.name)}</span>`).join('')}</div>${missing?'<p class="stats-empty">Порядок розыгрышей этой старой партии не записывался.</p>':partial?`<p class="stats-note">Запись началась при счёте ${set.rallyStart.join(' : ')}. Более ранний порядок розыгрышей неизвестен.</p>`:''}${eventNote}${chart}${rows.length?`<details class="rally-log"><summary>Все записанные розыгрыши · ${rows.length}</summary><ol>${rows.map(r=>`<li style="--rally-color:${s.teams[r.team].color}"><span>№${r.number}</span><b title="${esc(s.teams[r.team].name)}">${esc(s.teams[r.team].name)}</b><strong>${r.score.join(' : ')}</strong><span class="sr-only">Очко команде ${esc(s.teams[r.team].name)}</span></li>`).join('')}</ol></details>`:missing?'':'<p class="stats-empty">Записанных розыгрышей пока нет.</p>'}</section>`;
}
const api={details,rallyRows};if(typeof module!=='undefined')module.exports=api;else root.SideoutHistory=api;
})(globalThis);

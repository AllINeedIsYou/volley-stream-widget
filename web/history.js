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
function graph(s,set,rows){
 const points=[{score:set.rallyStart},...rows],max=Math.max(5,...set.points),width=560,height=210,left=32,top=14,bottom=177,right=544;
 const x=i=>left+(right-left)*i/Math.max(1,rows.length),y=n=>bottom-(bottom-top)*n/max;
 const step=Math.max(1,Math.ceil(max/5));let grid='';
 for(let n=0;n<=max;n+=step)grid+=`<line x1="${left}" x2="${right}" y1="${y(n)}" y2="${y(n)}" stroke="#37443c"/><text x="24" y="${y(n)+4}" text-anchor="end" fill="#a4b6a9" font-size="11">${n}</text>`;
 return `<svg class="rally-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Ход счёта за ${rows.length} записанных розыгрышей. ${esc(s.teams[0].name)}: ${set.points[0]}, ${esc(s.teams[1].name)}: ${set.points[1]}">${grid}${[0,1].map(t=>`<polyline points="${points.map((p,i)=>`${x(i)},${y(p.score[t])}`).join(' ')}" fill="none" stroke="${ink(s.teams[t])}" stroke-width="3" ${t?'stroke-dasharray="7 4"':''} stroke-linejoin="round"/><circle cx="${x(rows.length)}" cy="${y(set.points[t])}" r="4" fill="${ink(s.teams[t])}"/>`).join('')}<text x="${left}" y="201" fill="#a4b6a9" font-size="11">${set.rallyStart[0]+set.rallyStart[1]}</text><text x="${right}" y="201" text-anchor="end" fill="#a4b6a9" font-size="11">${rows.at(-1).number} розыгрышей</text></svg>`;
}
function metricTable(s,values,partial=false){
 return `<div class="stats-table-wrap"><table class="stats-table"><thead><tr><th>Показатель</th>${s.teams.map(t=>`<th scope="col">${esc(t.name)}</th>`).join('')}</tr></thead><tbody>${[['Очки','points'],['Замены','substitutions'],['Обратные замены','reverseSubstitutions'],['Тайм-ауты','timeouts']].map(([label,key])=>`<tr><th scope="row">${label}</th>${[0,1].map(t=>`<td>${values[key]?.[t]??'—'}${partial&&key!=='points'&&Array.isArray(values[key])?'*':''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function details(s,index=0){
 const stats=E.statistics(s),set=stats.sets[Math.max(0,Math.min(index,stats.sets.length-1))],rows=rallyRows(set),missing=!Array.isArray(set.rallies),partial=!missing&&set.rallyStart.some(Boolean);
 return `<div class="match-stat-header"><p class="eyebrow">${esc(s.tournament)}</p><div class="match-result"><span>${esc(s.teams[0].name)}</span><strong>${s.sets.join(' : ')}</strong><span>${esc(s.teams[1].name)}</span></div><p class="muted">${s.ended?'Итоговый счёт по партиям':'Счёт по партиям · матч не завершён'}</p></div><h3>По партиям</h3><div class="stats-set-tabs" role="group" aria-label="Выбор партии">${stats.sets.map((x,i)=>`<button class="stats-set-tab" data-stat-set="${i}" aria-pressed="${x===set}"><span>${x.number}-я${x.finished?'':' · в игре'}</span><strong>${x.points.join(' : ')}</strong></button>`).join('')}</div><h3>Всего за матч</h3>${metricTable(s,stats.knownSets?stats.totals:{...stats.totals,timeouts:null,substitutions:null,reverseSubstitutions:null},!stats.complete)}${stats.complete?'':'<p class="stats-note">* Сумма по партиям с сохранённой статистикой. Для старых партий подробных данных нет.</p>'}<h3>${set.number}-я партия</h3>${metricTable(s,set)}<section class="rally-section"><h3>Розыгрыши</h3><p class="stats-note">Каждое «+1» — выигранный розыгрыш. Очки и порядок учитывают исправления «−1» и отмену.</p><div class="rally-legend">${s.teams.map((t,i)=>`<span><i style="--line:${ink(t)}" class="${i?'dashed':''}"></i>${esc(t.name)}</span>`).join('')}</div>${missing?'<p class="stats-empty">Порядок розыгрышей этой старой партии не записывался.</p>':partial?`<p class="stats-note">Запись началась при счёте ${set.rallyStart.join(' : ')}. Более ранний порядок розыгрышей неизвестен.</p>`:''}${rows.length?`${graph(s,set,rows)}<details class="rally-log"><summary>Все записанные розыгрыши · ${rows.length}</summary><ol>${rows.map(r=>`<li style="--rally-color:${s.teams[r.team].color}"><span>№${r.number}</span><b title="${esc(s.teams[r.team].name)}">${esc(s.teams[r.team].name)}</b><strong>${r.score.join(' : ')}</strong><span class="sr-only">Очко команде ${esc(s.teams[r.team].name)}</span></li>`).join('')}</ol></details>`:missing?'':'<p class="stats-empty">Записанных розыгрышей пока нет.</p>'}</section>`;
}
const api={details,rallyRows};if(typeof module!=='undefined')module.exports=api;else root.SideoutHistory=api;
})(globalThis);

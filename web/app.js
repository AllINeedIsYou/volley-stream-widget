'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
async function fetchTimed(url,options={}){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);try{return await fetch(url,{...options,signal:controller.signal})}finally{clearTimeout(timer)}}
const E=Sideout,params=new URLSearchParams(location.search),overlayPath=location.pathname.match(/^\/overlay\/([A-Za-z0-9_-]+)\/?$/),view=overlayPath?'overlay':params.get('view')||'control',isViewer=view==='overlay'||view==='board';
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state=E.fresh(),revision=0,server=false,readKey=overlayPath?.[1]||params.get('read')||'',info=null,page='control',modalNew=false,toastTimer,historySelection=null,statsSet=0,pendingDelete=null,connected=true,sync=null,saveStatus='saved',polling=false;
let overlayFormat='vertical';try{if(['horizontal','transparent'].includes(localStorage.getItem('sideout-overlay-format')))overlayFormat=localStorage.getItem('sideout-overlay-format')}catch(e){}
if(isViewer){document.body.className='overlay-body'+(view==='board'?' board-body':'');$('#app').hidden=true;document.body.insertAdjacentHTML('beforeend','<div class="overlay-root" id="overlay-root"></div><div class="overlay-warning" id="overlay-warning"></div>'+(view==='board'?'<div class="board-hint">Дважды нажмите на экран, чтобы открыть на весь экран</div>':''));if(view==='board')document.addEventListener('dblclick',()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen().catch(()=>{}));}
function toast(msg){$('#toast').textContent=msg;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3500)}
function order(){return state.swapped?[1,0]:[0,1]}
const crown='<svg class="winner-crown" viewBox="0 0 20 16" role="img" aria-label="Победители"><path d="M2 4 6 7 10 1 14 7 18 4 16 12H4L2 4Zm2 10h12" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function scoreboard(s=state){
 const winner=E.winner(s);
 const rows=(s.swapped?[1,0]:[0,1]).map(i=>`<div class="scoreboard-row ${winner===i?'winner-row':''}" style="--team:${esc(s.teams[i].color)}"><div class="sb-name"><span class="sb-team-label"><span class="sb-team-text">${esc(s.teams[i].name)}</span>${winner===i?crown:''}</span><span class="sb-markers"><span class="sb-timeout-dots" aria-label="Тайм-ауты: ${s.timeouts[i]} из 2">${Array.from({length:2},(_,j)=>`<i class="${j<s.timeouts[i]?'used':''}"></i>`).join('')}</span></span></div><div class="sb-sets">${s.sets[i]}</div><div class="sb-points" style="color:${E.textColor(s.teams[i].color)}">${s.points[i]}</div></div>`).join('');
 const time=s.timeout&&s.timeout.until>Date.now()?` · ТАЙМ-АУТ ${Math.ceil((s.timeout.until-Date.now())/1000)} С`:'';
 const footer=s.ended?`<span class="sb-finished">МАТЧ ЗАВЕРШЁН</span>${winner!==null?`<div class="sb-winners">Победители: <strong>${esc(s.teams[winner].name)}</strong></div>`:''}`:`${Math.min(s.finishedSets.length+1,5)} ПАРТИЯ · ДО ${E.target(s)}${time}`;
 return `<div class="scoreboard ${s.layout==='wide'?'wide':''}">${s.showTitle?`<div class="scoreboard-title" style="background:${esc(s.tournamentColor)};color:${E.textColor(s.tournamentColor)}">${esc(s.tournament)}</div>`:''}<div class="scoreboard-teams">${rows}</div><div class="scoreboard-footer ${s.ended?'finished-footer':''}">${footer}</div></div>`;
}
function substitutionControls(team){
 return `<div class="substitution-control">${[['normal','Замена',state.substitutions[team]],['reverse','Обратная замена',state.reverseSubstitutions[team]]].map(([kind,name,count])=>`<div class="substitution-group"><div class="substitution-heading"><span>${name}</span><strong>${count}<span>/3</span></strong></div><div class="substitution-row"><button data-action="sub-minus" data-kind="${kind}" data-team="${team}" ${state.ended||count===0?'disabled':''} aria-label="Убрать ${kind==='reverse'?'обратную замену':'замену'} ${esc(state.teams[team].name)}">−</button><div class="substitution-circles" aria-hidden="true">${Array.from({length:3},(_,i)=>`<i class="${i<count?'used':''}"></i>`).join('')}</div><button data-action="sub-plus" data-kind="${kind}" data-team="${team}" ${state.ended||count===3?'disabled':''} aria-label="Добавить ${kind==='reverse'?'обратную замену':'замену'} ${esc(state.teams[team].name)}">＋</button></div></div>`).join('')}</div>`;
}
function updateColorChoices(){
 const f=$('#settings-form');
 $$('#settings-form [data-preset]').forEach(b=>b.setAttribute('aria-pressed',String(f.elements[b.dataset.field].value.toLowerCase()===b.dataset.preset)));
}
function render(){if(isViewer){$('#overlay-root').dataset.position=state.position;$('#overlay-root').style.setProperty('--scale',state.scale);$('#overlay-root').innerHTML=server?scoreboard():'';return;}
document.documentElement.style.setProperty('--team-a',state.teams[0].color);document.documentElement.style.setProperty('--team-b',state.teams[1].color);
$('#connection').innerHTML=`<i></i> ${!server?'Подключаемся…':saveStatus==='offline'?'Нет связи · изменения ждут отправки':saveStatus==='saving'?'Сохраняем…':!connected?'Нет связи с сервером':'Синхронизация активна'}`;
if(!server)return;
$('#score-controls').innerHTML=order().map((i,pos)=>`<article class="score-card" style="--team:${esc(state.teams[i].color)};--team-ink:${E.textColor(state.teams[i].color)};--team-readable:${E.textColor(state.teams[i].color)==='#ffffff'?'#d9e4dc':esc(state.teams[i].color)}"><div class="team-top"><div class="team-name" title="${esc(state.teams[i].name)}"><i class="team-color"></i>${esc(state.teams[i].name)}</div><span class="team-set-count">Партии <b>${state.sets[i]}</b></span></div><div class="score-line"><div class="big-score" aria-live="polite">${state.points[i]}</div><div class="point-buttons"><button class="point-plus" data-action="plus" data-team="${i}" ${state.ended?'disabled':''} aria-label="Добавить очко ${esc(state.teams[i].name)}">+1</button><button class="point-minus" data-action="minus" data-team="${i}" ${state.ended||!state.points[i]?'disabled':''} aria-label="Убрать очко ${esc(state.teams[i].name)}">−1</button></div></div>${substitutionControls(i)}<div class="team-bottom"><button class="timeout-button" data-action="timeout" data-team="${i}" ${state.ended||state.timeouts[i]>=E.timeoutLimit(state)||state.timeout&&state.timeout.until>Date.now()?'disabled':''}>◷ Тайм-аут <span class="timeout-dots">${'●'.repeat(state.timeouts[i])+'○'.repeat(Math.max(0,E.timeoutLimit(state)-state.timeouts[i]))}</span></button></div></article>`).join('');
$('#set-label').innerHTML=state.ended?'Матч завершён':`${state.finishedSets.length+1}-я партия <span>до ${E.target(state)} очков</span>`;$('#undo').disabled=!state.undo.length;$('#finish-set').disabled=!E.eligible(state);
let msg='';if(state.ended)msg=`Победа команды «${state.teams[state.sets[0]>state.sets[1]?0:1].name}»! Итог по партиям ${state.sets.join(' : ')}.`;else if(E.eligible(state))msg='Партия разыграна. Проверьте счёт и нажмите «Завершить партию».';else if(Math.max(...state.points)>=E.target(state)-1&&Math.abs(state.points[0]-state.points[1])===1)msg=state.sets[state.points[0]>state.points[1]?0:1]===E.wins(state)-1?'Матчбол. Следующее очко может решить матч.':'Сетбол. До победы в партии — одно очко.';else if(state.points.every(n=>n>=E.target(state)-1))msg='Игра на балансе. Для победы нужно преимущество в 2 очка.';$('#match-message').textContent=msg;
$('#tournament-name').textContent=state.tournament;$('#format-info').textContent=`До ${E.wins(state)} побед`;
$('#format-caption').textContent=`До ${E.wins(state)} побед`;$('#match-subtitle').textContent='Классический волейбол · 25 / 15';
let cols=Math.max(3,state.finishedSets.length+(state.ended?0:1));$('#sets-table').innerHTML=`<table><thead><tr><th>КОМАНДА</th>${Array.from({length:cols},(_,i)=>`<th>${i+1}</th>`).join('')}<th>ИТОГО</th></tr></thead><tbody>${order().map(t=>`<tr><td><span class="team-color" style="--team:${esc(state.teams[t].color)}"></span>${esc(state.teams[t].name)}</td>${Array.from({length:cols},(_,i)=>`<td>${state.finishedSets[i]?state.finishedSets[i][t]:i===state.finishedSets.length&&!state.ended?state.points[t]:'—'}</td>`).join('')}<td>${state.sets[t]}</td></tr>`).join('')}</tbody></table>`;
const activeTimeout=state.timeout&&state.timeout.until>Date.now();$('#timeout-banner').hidden=!activeTimeout;if(activeTimeout)$('#timeout-banner').innerHTML=`Тайм-аут: ${esc(state.teams[state.timeout.team].name)}<br><b>${Math.ceil((state.timeout.until-Date.now())/1000)} сек.</b> <button class="icon-btn" data-action="stopTimeout" title="Закончить тайм-аут">×</button>`;
renderHistory();renderLinks();}
function viewerUrl(mode){if(mode==='overlay'){const u=new URL('/overlay/'+encodeURIComponent(readKey),location.origin);u.searchParams.set('v','13');u.searchParams.set('format',overlayFormat);return u.href}const u=new URL('/',location.origin);u.searchParams.set('view',mode);u.searchParams.set('read',readKey);return u.href}
function renderLinks(){if(isViewer)return;$$('[name="overlay-format"]').forEach(input=>{input.checked=input.value===overlayFormat;input.closest('.format-option').classList.toggle('selected',input.checked)});$('#overlay-url').value=server?viewerUrl('overlay'):'Запустите комплект — здесь появится ссылка табло';}
function renderHistory(){
 const all=[{...state,current:true},...state.archives.map((s,i)=>({...s,archiveIndex:i})).reverse()];
 $('#clear-history').disabled=!state.archives.length;
 $('#history-content').innerHTML=(state.undo.some(x=>x.historyRestore)?'<button class="button history-restore" data-action="restore-history">↶ Вернуть удалённое</button>':'')+all.map(s=>`<article class="history-item"><button class="history-open" data-action="match-stats" data-match="${s.current?-1:s.archiveIndex}" aria-label="Статистика: ${esc(s.teams[0].name)} — ${esc(s.teams[1].name)}"><span class="eyebrow">${s.current?'ТЕКУЩИЙ МАТЧ':esc(new Date(s.startedAt).toLocaleDateString('ru-RU'))}</span><span class="history-teams">${esc(s.teams[0].name)} <strong>${s.sets.join(' : ')}</strong> ${esc(s.teams[1].name)}</span><span class="history-meta">${esc(s.tournament)} · ${s.ended?'Завершён':s.current?'В игре':'Сохранён'}<br>${s.finishedSets.length?s.finishedSets.map((p,i)=>`${i+1}-я: ${p.join(' : ')}`).join(' · '):'Завершённых партий пока нет'}</span><span class="history-details-link">Статистика матча ↗</span></button>${s.current?'':`<button class="history-delete" data-action="delete-match" data-match="${s.archiveIndex}" aria-label="Удалить матч ${esc(s.teams[0].name)} — ${esc(s.teams[1].name)}">Удалить</button>`}</article>`).join('');
 if($('#history-dialog').open)renderStatistics();
}
function selectedHistory(){return historySelection==='current'?state:state.archives.find(s=>s.startedAt===historySelection)}
function renderStatistics(){const s=selectedHistory();if(!s){$('#history-dialog').close();return}const content=$('#match-statistics'),scroll=$('#history-dialog').scrollTop,expanded=content.querySelector('.rally-log')?.open;content.innerHTML=SideoutHistory.details(s,statsSet);if(expanded&&content.querySelector('.rally-log'))content.querySelector('.rally-log').open=true;$('#history-dialog').scrollTop=scroll}
function openStatistics(index){const s=index===-1?state:state.archives[index];if(!s)return;historySelection=index===-1?'current':s.startedAt;statsSet=0;renderStatistics();$('#history-dialog').showModal();$('#history-dialog').scrollTop=0}
function askDelete(index){const s=index==='all'?null:state.archives[index];if(index!=='all'&&!s)return;pendingDelete=index==='all'?'all':s.startedAt;$('#delete-title').textContent=index==='all'?'Удалить всю историю?':'Удалить матч?';$('#delete-description').textContent=index==='all'?`Сохранённых матчей: ${state.archives.length}. Текущий матч останется в пульте.`:`${s.teams[0].name} — ${s.teams[1].name}, ${s.sets.join(' : ')}. Текущий матч останется в пульте.`;$('#delete-dialog').showModal()}

function dispatch(type,payload){if(!sync){toast('Дождитесь подключения к серверу');return Promise.resolve(false)}const switched=sync.state.decidingSwitched,result=sync.dispatch(type,payload);if(type==='point'&&!switched&&sync.state.decidingSwitched)toast('5-я партия: 8 очков — команды поменялись сторонами');return result}
async function sendState(request){
  const r=await fetchTimed('/api/state',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(request)});
  const data=await r.json();
  if(!r.ok){const error=Error(r.status===409?'Счёт изменён другим пультом. Загружен актуальный счёт — проверьте его перед следующим нажатием.':r.status===401?'Сессия завершилась. Обновите страницу и войдите снова.':'Не удалось сохранить изменение');error.permanent=[400,401,403,409,413].includes(r.status);error.current=data.state?data:null;throw error}
  return data;
}
function navigate(p){page=p;$('.main').dataset.page=p;$$('[id^="page-"]').filter(el=>el.tagName==='SECTION').forEach(el=>el.hidden=el.id!=='page-'+p);$$('.nav').forEach(el=>el.classList.toggle('active',el.dataset.page===p));const names={control:'Пульт матча',connect:'Подключение',history:'История матчей'};$('#page-title').innerHTML=names[p]+'<span>.</span>';$('#crumb').textContent=names[p];$('#page-description').textContent={control:'Вы управляете игрой. Мы держим счёт.',design:'Ваш стиль. В каждом розыгрыше.',connect:'Один счёт — на всех экранах.',history:'Каждая партия остаётся в игре.'}[p];renderLinks()}
function openSettings(isNew){modalNew=isNew;$('#modal-title').textContent=isNew?'Новый матч':'Настройки матча';const f=$('#settings-form');f.elements.tournament.value=state.tournament;f.elements.tournamentColor.value=state.tournamentColor;f.elements.teamA.value=state.teams[0].name;f.elements.teamB.value=state.teams[1].name;f.elements.colorA.value=state.teams[0].color;f.elements.colorB.value=state.teams[1].color;updateColorChoices();$('#modal-note').textContent=isNew?'Счёт, партии, тайм-ауты и замены будут обнулены. Текущий матч останется в истории.':'Названия и цвета обновятся на всех табло. Матч — до 3 побед, решающая партия — до 15 очков.';$('#settings-dialog').showModal()}
async function copyText(text){try{await navigator.clipboard.writeText(text);toast('Ссылка скопирована')}catch(e){toast('Выделите ссылку и скопируйте её вручную')}}
async function poll(){
 if(!server||polling||sync?.busy)return;polling=true;
 try{
  const wasConnected=connected;
  const r=await fetchTimed('/api/state?read='+encodeURIComponent(readKey)+'&revision='+revision+(isViewer?'&viewer=1':''),{cache:'no-store'});
  if(!r.ok&&r.status!==304)throw Error('Нет связи с сервером');
  connected=true;
  if(r.status!==304){const d=await r.json();if(isViewer){if(d.revision>revision){state=E.normalize(d.state);revision=d.revision;render()}}else if(sync){sync.adopt(d);revision=sync.revision}}
  if(isViewer)$('#overlay-warning').textContent='';else if(!wasConnected&&!sync?.busy)render();
 }finally{polling=false}
}
async function sessionActive(){try{const r=await fetch('/api/session',{cache:'no-store'});if(r.status===401&&!sync?.busy){location.reload();return false}return r.ok}catch(e){return false}}
async function init(){
 try{
  const r=await fetchTimed('/api/info?read='+encodeURIComponent(readKey),{cache:'no-store'});
  if(r.status===401){if(!isViewer){location.reload();return}$('#overlay-warning').textContent='Ссылка табло недействительна. Скопируйте новую в «Подключение».';return}
  if(!r.ok)throw Error('Нет связи');
  info=await r.json();if(info.readKey)readKey=info.readKey;
  const data=await (await fetchTimed('/api/state?read='+encodeURIComponent(readKey)+(isViewer?'&viewer=1':''),{cache:'no-store'})).json();
  state=E.normalize(data.state);revision=data.revision;server=true;connected=true;
  if(!isViewer)sync=new ScoreSync({engine:E,state,revision,send:sendState,onChange:s=>{state=s;render()},onStatus:status=>{saveStatus=status;if(sync)revision=sync.revision;render()},onError:toast});
  if(isViewer)$('#overlay-warning').textContent='';render();
 }catch(e){connected=false;render();if(isViewer)$('#overlay-warning').textContent='Подключаем табло…';setTimeout(init,2000);return}
 setInterval(()=>{if(sync?.busy||(!isViewer&&document.hidden))return;poll().catch(()=>{connected=false;if(isViewer)$('#overlay-warning').textContent='НЕТ СВЯЗИ · показан последний полученный счёт';else render()})},1000);
 setInterval(()=>{if(state.timeout)render()},1000);
}
window.addEventListener('beforeunload',e=>{if(sync?.busy){e.preventDefault();e.returnValue=''}});
window.addEventListener('online',()=>{if(!sync?.busy)poll().catch(()=>{})});
if(!isViewer){document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b||b.disabled)return;const t=Number(b.dataset.team);switch(b.dataset.action){case 'match-stats':openStatistics(Number(b.dataset.match));break;case 'delete-match':askDelete(Number(b.dataset.match));break;case 'restore-history':{const i=state.undo.findIndex(x=>x.historyRestore);if(i>=0)dispatch('restoreHistory');break;}case 'plus':dispatch('point',{team:t,delta:1});break;case 'minus':dispatch('point',{team:t,delta:-1});break;case 'sub-plus':dispatch('substitution',{team:t,delta:1,kind:b.dataset.kind});break;case 'sub-minus':dispatch('substitution',{team:t,delta:-1,kind:b.dataset.kind});break;case 'timeout':dispatch('timeout',t);break;case 'stopTimeout':dispatch('stopTimeout');}});$$('.nav').forEach(el=>el.onclick=()=>navigate(el.dataset.page));$('#undo').onclick=()=>dispatch('undo');$('#swap').onclick=()=>dispatch('swap');$('#finish-set').onclick=()=>dispatch('finish');$('#settings').onclick=$('#mobile-settings').onclick=()=>openSettings(false);$('#new-match').onclick=()=>openSettings(true);$('#close-modal').onclick=$('#cancel-modal').onclick=()=>$('#settings-dialog').close();$('#settings-form').onsubmit=async e=>{e.preventDefault();const f=e.target;const payload={tournament:f.elements.tournament.value.trim(),tournamentColor:f.elements.tournamentColor.value,teams:state.teams.map((t,i)=>({...t,name:f.elements[i===0?'teamA':'teamB'].value.trim(),color:f.elements[i===0?'colorA':'colorB'].value})),format:'classic5'};if(!payload.tournament||payload.teams.some(t=>!t.name)){toast('Заполните название турнира и обеих команд');return}if(await dispatch(modalNew?'new':'settings',payload))$('#settings-dialog').close()};$('#copy-overlay').onclick=()=>server?copyText(viewerUrl('overlay')):toast('Сначала запустите скачанный комплект');$('#open-overlay').onclick=()=>{if(!server){toast('Дождитесь подключения');return}const u=new URL(viewerUrl('overlay'));if(overlayFormat==='horizontal')u.searchParams.set('preview','1');window.open(u.href,'_blank','noopener')};$('#export').onclick=()=>{const blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),current:state,archives:state.archives},null,2)],{type:'application/json'}),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='sideout-matches.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),5000)};}

if(!isViewer){$('#overlay-format').addEventListener('change',event=>{if(event.target.name!=='overlay-format')return;overlayFormat=['horizontal','transparent'].includes(event.target.value)?event.target.value:'vertical';try{localStorage.setItem('sideout-overlay-format',overlayFormat)}catch(e){}renderLinks()});$('#logout').onclick=async()=>{await fetch('/api/logout',{method:'POST'});location.reload()};setInterval(sessionActive,30000)}
if(!isViewer){
 $('#settings-form').addEventListener('click',e=>{const b=e.target.closest('[data-preset]');if(!b)return;$('#settings-form').elements[b.dataset.field].value=b.dataset.preset;updateColorChoices()});
 $('#settings-form').addEventListener('input',e=>{if(e.target.type==='color')updateColorChoices()});
}

if(!isViewer){
 $('#clear-history').onclick=()=>askDelete('all');
 $('#close-history').onclick=()=>$('#history-dialog').close();
 $('#match-statistics').addEventListener('click',e=>{const b=e.target.closest('[data-stat-set]');if(b){statsSet=Number(b.dataset.statSet);renderStatistics()}});
 $('#cancel-delete').onclick=()=>$('#delete-dialog').close();
 $('#confirm-delete').onclick=()=>{const index=pendingDelete==='all'?'all':state.archives.findIndex(s=>s.startedAt===pendingDelete);$('#delete-dialog').close();dispatch('deleteHistory',index).then(ok=>{if(ok)toast('История обновлена. Удаление можно отменить.')})};
}

init();

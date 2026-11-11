(function(root){
const fresh=(now=Date.now())=>({tournament:'Кубок города',tournamentColor:'#d4f891',teams:[{name:'Север',color:'#cbf772'},{name:'Импульс',color:'#ad9aee'}],format:'classic5',points:[0,0],sets:[0,0],finishedSets:[],setStats:[],rallies:[],rallyStart:[0,0],rallyEvents:[],timeouts:[0,0],substitutions:[0,0],reverseSubstitutions:[0,0],decidingSwitched:false,swapped:false,ended:false,visible:true,showTitle:true,layout:'compact',scale:1,position:'tl',timeout:null,archives:[],undo:[],startedAt:new Date(now).toISOString()});
function matchFields(s){
 const {serve,...current}=s,legacy=!Array.isArray(s.reverseSubstitutions),old=s.substitutions||[0,0];
 const rallies=Array.isArray(s.rallies)?[...s.rallies]:[],count=[0,0];rallies.forEach(t=>count[t]++);
 const base=s.points.map((p,i)=>p-count[i]),consistent=base.every(n=>n>=0);
 return {...current,tournamentColor:s.tournamentColor||'#d4f891',format:'classic5',substitutions:legacy?old.map(n=>Math.min(3,n)):[...old],reverseSubstitutions:legacy?old.map(n=>Math.max(0,n-3)):[...s.reverseSubstitutions],setStats:s.finishedSets.map((p,i)=>s.setStats?.[i]||null),rallies:consistent?rallies:[],rallyStart:consistent?base:[...s.points],rallyEvents:consistent&&Array.isArray(s.rallyEvents)?s.rallyEvents:[],decidingSwitched:typeof s.decidingSwitched==='boolean'?s.decidingSwitched:s.sets.every(n=>n===2)&&Math.max(...s.points)>=8,...(s.format!=='classic5'?{ended:s.sets.some(n=>n>=3)}:{})};
}
function normalize(s){
 const n={...matchFields(s),visible:true};
 n.undo=(s.undo||[]).map(({undo,archives,...entry})=>entry.historyRestore?{historyRestore:entry.historyRestore.map(matchFields)}:matchFields(entry));
 n.archives=(s.archives||[]).map(({undo,archives,...entry})=>matchFields(entry));
 return n;
}
function textColor(value){
 const rgb=[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179?'#111b13':'#ffffff';
}
const timeoutLimit=()=>2;
const wins=()=>3;
const target=s=>s.sets.every(n=>n===2)?15:25;
const winner=s=>s.ended&&s.sets[0]!==s.sets[1]?(s.sets[0]>s.sets[1]?0:1):null;
const eligible=s=>!s.ended&&Math.max(...s.points)>=target(s)&&Math.abs(s.points[0]-s.points[1])>=2;
const snapshot=s=>{const {archives,undo,...rest}=s;return structuredClone(rest)};
const setSnapshot=s=>structuredClone(Object.fromEntries(['points','timeouts','substitutions','reverseSubstitutions','rallies','rallyStart','rallyEvents'].map(k=>[k,s[k]])));
function statistics(s){
 const n=normalize(s),sets=n.finishedSets.map((p,i)=>({number:i+1,finished:true,points:[...p],...(n.setStats[i]||{})}));
 if(!n.ended||!sets.length)sets.push({number:sets.length+1,finished:false,...setSnapshot(n)});
 const totals={points:[0,0],timeouts:[0,0],substitutions:[0,0],reverseSubstitutions:[0,0]},complete=sets.every(x=>Array.isArray(x.timeouts));
 for(const set of sets)for(const key of Object.keys(totals))for(let t=0;t<2;t++)totals[key][t]+=set[key]?.[t]||0;
 return {sets,totals,complete,knownSets:sets.filter(x=>Array.isArray(x.timeouts)).length};
}
function change(s,type,payload,now=Date.now()){
 const n=normalize(structuredClone(s));
 if(type==='undo'){if(!n.undo.length)return s;const last=n.undo.pop();return last.historyRestore?{...n,archives:last.historyRestore}:{...n,...last}}
 if(type==='restoreHistory'){const i=n.undo.findIndex(x=>x.historyRestore);if(i<0)return s;n.archives=n.undo[i].historyRestore;n.undo.splice(i,1);return n;}
 if(type==='deleteHistory'){
  if(payload!=='all'&&(!Number.isInteger(payload)||payload<0||payload>=n.archives.length)||!n.archives.length)return s;
  // Only the most recent deletion is retained, keeping recovery small and predictable.
  n.undo=n.undo.filter(x=>!x.historyRestore);n.undo.push({historyRestore:structuredClone(n.archives)});if(n.undo.length>100)n.undo.shift();
  n.archives=payload==='all'?[]:n.archives.filter((_,i)=>i!==payload);return n;
 }
 if(type==='new'){const archives=[...n.archives];if(n.finishedSets.length||n.points.some(Boolean)||n.substitutions.some(Boolean)||n.reverseSubstitutions.some(Boolean)||n.timeouts.some(Boolean))archives.push(snapshot(n));const d=fresh(now);return {...d,teams:payload.teams,tournament:payload.tournament,tournamentColor:payload.tournamentColor||n.tournamentColor,archives:archives.slice(-100),layout:n.layout,scale:n.scale,position:n.position,showTitle:n.showTitle,visible:n.visible}}
 if(type==='point'&&(n.ended||![0,1].includes(payload.team)||![-1,1].includes(payload.delta)||n.points[payload.team]+payload.delta<0||n.points[payload.team]+payload.delta>999))return s;
 if(type==='timeout'&&(n.ended||![0,1].includes(payload)||n.timeouts[payload]>=2||(n.timeout&&n.timeout.until>now)))return s;
 if(type==='substitution'){
  const counts=payload.kind==='reverse'?n.reverseSubstitutions:n.substitutions;
  if(n.ended||![undefined,'normal','reverse'].includes(payload.kind)||![0,1].includes(payload.team)||![-1,1].includes(payload.delta)||counts[payload.team]+payload.delta<0||counts[payload.team]+payload.delta>3)return s;
 }
 if(type==='finish'&&!eligible(n))return s;
 n.undo.push(snapshot(n));if(n.undo.length>100)n.undo.shift();
 switch(type){
 case 'point':{
  n.points[payload.team]+=payload.delta;
  if(payload.delta>0)n.rallies.push(payload.team);
  else{
   const index=n.rallies.lastIndexOf(payload.team);
   if(index>=0){
    n.rallies.splice(index,1);
    for(const event of n.rallyEvents)if(event.after>index)event.after--;
   }else n.rallyStart[payload.team]--;
  }
  if(payload.delta>0&&n.sets.every(x=>x===2)&&!n.decidingSwitched&&Math.max(...n.points)>=8){n.swapped=!n.swapped;n.decidingSwitched=true}
  break;}
 case 'substitution':{
  const {team,delta}=payload;
  const kind=payload.kind==='reverse'?'reverseSubstitutions':'substitutions';
  n[kind][team]+=delta;
  if(delta>0)n.rallyEvents.push({kind,team,after:n.rallies.length});
  else{
   const index=n.rallyEvents.findLastIndex(event=>event.kind===kind&&event.team===team);
   if(index>=0)n.rallyEvents.splice(index,1);
  }
  break;}
 case 'swap':n.swapped=!n.swapped;break;
 case 'timeout':
  n.timeouts[payload]++;
  n.timeout={team:payload,until:now+30000};
  n.rallyEvents.push({kind:'timeouts',team:payload,after:n.rallies.length});
  break;
 case 'stopTimeout':n.timeout=null;break;
 case 'finish':{const w=n.points[0]>n.points[1]?0:1;n.setStats.push(setSnapshot(n));n.finishedSets.push([...n.points]);n.sets[w]++;n.timeout=null;if(n.sets[w]>=3){n.ended=true}else{n.points=[0,0];n.rallies=[];n.rallyStart=[0,0];n.rallyEvents=[];n.timeouts=[0,0];n.substitutions=[0,0];n.reverseSubstitutions=[0,0];n.decidingSwitched=false;n.swapped=!n.swapped;}break;}
 case 'settings':case 'design':Object.assign(n,payload,{format:'classic5'});break;
 default:throw Error('Неизвестное действие')
 }
 return n;
}
const engine={fresh,wins,target,eligible,change,timeoutLimit,normalize,winner,textColor,statistics};if(typeof module!=='undefined')module.exports=engine;else root.Sideout=engine;
})(globalThis);

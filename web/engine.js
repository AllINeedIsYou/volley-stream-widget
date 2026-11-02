(function(root){
const fresh=(now=Date.now())=>({tournament:'Кубок города',teams:[{name:'Север',color:'#cbf772'},{name:'Импульс',color:'#ad9aee'}],format:'classic5',points:[0,0],sets:[0,0],finishedSets:[],timeouts:[0,0],substitutions:[0,0],swapped:false,ended:false,visible:true,showTitle:true,layout:'compact',scale:1,position:'tl',timeout:null,archives:[],undo:[],startedAt:new Date(now).toISOString()});
function normalize(s){
  const {serve,...current}=s;
  const n={...current,visible:true,format:'classic5',substitutions:[...(s.substitutions||[0,0])]};
  if(s.format!=='classic5')n.ended=s.sets.some(x=>x>=3);
  n.undo=(s.undo||[]).map(({undo,archives,serve,...entry})=>({...entry,format:'classic5',substitutions:[...(entry.substitutions||[0,0])],...(entry.format!=='classic5'?{ended:entry.sets.some(x=>x>=3)}:{})}));
  return n;
}
const timeoutLimit=()=>2;
const wins=()=>3;
const target=s=>s.sets.every(n=>n===2)?15:25;
const winner=s=>s.ended&&s.sets[0]!==s.sets[1]?(s.sets[0]>s.sets[1]?0:1):null;
const eligible=s=>!s.ended&&Math.max(...s.points)>=target(s)&&Math.abs(s.points[0]-s.points[1])>=2;
const snapshot=s=>{const {archives,undo,...rest}=s;return structuredClone(rest)};
function change(s,type,payload,now=Date.now()){
 const n=normalize(structuredClone(s));
 if(type==='undo'){if(!n.undo.length)return s;const last=n.undo.pop();return {...n,...last}}
 if(type==='new'){const archives=[...n.archives];if(n.finishedSets.length||n.points.some(Boolean)||n.substitutions.some(Boolean))archives.push(snapshot(n));const d=fresh(now);return {...d,teams:payload.teams,tournament:payload.tournament,archives:archives.slice(-100),layout:n.layout,scale:n.scale,position:n.position,showTitle:n.showTitle,visible:n.visible}}
 if(type==='point'&&(n.ended||(payload.delta<0&&n.points[payload.team]===0)))return s;
 if(type==='timeout'&&(n.ended||n.timeouts[payload]>=2||(n.timeout&&n.timeout.until>now)))return s;
 if(type==='substitution'&&(n.ended||![0,1].includes(payload.team)||![-1,1].includes(payload.delta)||n.substitutions[payload.team]+payload.delta<0||n.substitutions[payload.team]+payload.delta>6))return s;
 if(type==='finish'&&!eligible(n))return s;
 n.undo.push(snapshot(n));if(n.undo.length>100)n.undo.shift();
 switch(type){
 case 'point':n.points[payload.team]+=payload.delta;break;
 case 'substitution':n.substitutions[payload.team]+=payload.delta;break;
 case 'swap':n.swapped=!n.swapped;break;
 case 'timeout':n.timeouts[payload]++;n.timeout={team:payload,until:now+30000};break;
 case 'stopTimeout':n.timeout=null;break;
 case 'finish':{const w=n.points[0]>n.points[1]?0:1;n.finishedSets.push([...n.points]);n.sets[w]++;n.timeout=null;if(n.sets[w]>=3){n.ended=true}else{n.points=[0,0];n.timeouts=[0,0];n.substitutions=[0,0];n.swapped=!n.swapped;}break;}
 case 'settings':case 'design':Object.assign(n,payload,{format:'classic5'});break;
 default:throw Error('Неизвестное действие')
 }
 return n;
}
const engine={fresh,wins,target,eligible,change,timeoutLimit,normalize,winner};if(typeof module!=='undefined')module.exports=engine;else root.Sideout=engine;
})(globalThis);

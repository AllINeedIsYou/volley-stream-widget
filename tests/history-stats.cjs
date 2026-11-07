const assert=require('node:assert/strict');
const E=require('../web/engine.js'),H=require('../web/history.js');
const point=(s,t,d=1)=>E.change(s,'point',{team:t,delta:d});
let s=E.fresh();s=point(point(point(s,0),1),0);
assert.deepEqual(s.rallies,[0,1,0]);assert.deepEqual(H.rallyRows(E.statistics(s).sets[0]).map(x=>x.score),[[1,0],[1,1],[2,1]]);
s=point(s,1,-1);assert.deepEqual(s.rallies,[0,0]);assert.deepEqual(s.points,[2,0]);s=E.change(s,'undo');assert.deepEqual(s.rallies,[0,1,0]);
s=E.change(s,'swap');assert.deepEqual(s.rallies,[0,1,0]);
const legacy={...E.fresh(),points:[8,6],finishedSets:[[25,20]],sets:[1,0]};delete legacy.rallies;delete legacy.rallyStart;delete legacy.setStats;
const n=E.normalize(legacy);assert.deepEqual(n.rallyStart,[8,6]);assert.deepEqual(n.setStats,[null]);
const tracked=point(n,1);assert.deepEqual(H.rallyRows(E.statistics(tracked).sets[1]),[{number:15,team:1,score:[8,7]}]);
assert.deepEqual(point(n,0,-1).rallyStart,[7,6]);assert.equal(E.statistics(tracked).complete,false);
assert.equal(E.statistics({...n,ended:true}).knownSets,0);assert.ok(!H.details({...n,ended:true}).includes('0*</td>'));
assert.match(H.details(tracked,0),/Порядок розыгрышей этой старой партии не записывался/);
assert.match(H.details(tracked,1),/при счёте 8 : 6/);
// Every set retains all events, including a long deuce set and a full five-set match.
s=E.fresh();const scores=[[32,30],[23,25],[25,20],[21,25],[15,13]];
for(let set=0;set<5;set++){
 const score=scores[set];
 s=E.change(s,'substitution',{team:0,kind:'normal',delta:1});
 s=E.change(s,'substitution',{team:1,kind:'reverse',delta:1});
 s=E.change(s,'timeout',0);s=E.change(s,'stopTimeout');s=E.change(s,'timeout',1);s=E.change(s,'stopTimeout');
 for(let i=0;i<Math.max(...score);i++)for(let t=0;t<2;t++)if(i<score[t])s=point(s,t);
 s=E.change(s,'finish');
 assert.equal(s.setStats[set].rallies.length,score[0]+score[1]);
 assert.deepEqual(s.setStats[set].substitutions,[1,0]);assert.deepEqual(s.setStats[set].reverseSubstitutions,[0,1]);
 if(set<4){assert.deepEqual(s.rallies,[]);assert.deepEqual(s.timeouts,[0,0]);}
}
assert.equal(s.ended,true);assert.deepEqual(s.sets,[3,2]);
const stats=E.statistics(s);assert.equal(stats.sets.length,5);assert.equal(stats.complete,true);
assert.deepEqual(stats.totals.substitutions,[5,0]);assert.deepEqual(stats.totals.reverseSubstitutions,[0,5]);assert.deepEqual(stats.totals.timeouts,[5,5]);assert.deepEqual(stats.totals.points,[116,113]);
assert.match(H.details(s,0),/№62/);assert.match(H.details(s,4),/5-я партия/);
const undone=E.change(s,'undo');assert.equal(undone.ended,false);assert.equal(undone.setStats.length,4);assert.equal(undone.rallies.length,28);assert.deepEqual(E.change(undone,'finish').setStats,s.setStats);
const payload={teams:s.teams,tournament:'Следующий'};
let next=E.change(s,'new',payload,100);assert.equal(next.archives.length,1);assert.deepEqual(next.archives[0].setStats,s.setStats);
next=point(next,1);next=E.change(next,'new',payload,200);assert.equal(next.archives.length,2);
const current=structuredClone(next);let removed=E.change(next,'deleteHistory',0);assert.equal(removed.archives.length,1);assert.deepEqual(removed.archives[0].points,[0,1]);assert.deepEqual(removed.points,current.points);
removed=point(removed,0);const restored=E.change(E.normalize(removed),'restoreHistory');assert.equal(restored.archives.length,2);assert.deepEqual(restored.points,[1,0],'restore only affects history');
const all=E.change(restored,'deleteHistory','all');assert.equal(all.archives.length,0);assert.equal(E.change(all,'undo').archives.length,2);
assert.equal(E.change(all,'deleteHistory','all'),all);assert.equal(E.change(restored,'deleteHistory',99),restored);
const unsafe={...s,teams:[{name:'<script>x</script>',color:'#000000'},s.teams[1]]};assert.ok(!H.details(unsafe).includes('<script>'));assert.ok(H.details(unsafe).includes('&lt;script&gt;'));
console.log('History passed: all rallies across five sets, 62-rally deuce set, corrections and undo, legacy unknowns, per-set/total counters, archive/delete/restore without changing current score, safe HTML.');

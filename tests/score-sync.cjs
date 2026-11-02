const assert=require('node:assert/strict');
const E=require('../web/engine.js');
const ScoreSync=require('../web/sync.js');
const tick=()=>new Promise(r=>setImmediate(r));
function setup(send,retryDelay=2){const changes=[],statuses=[],errors=[];const sync=new ScoreSync({engine:E,state:E.fresh(),revision:1,send,onChange:s=>changes.push(s.points.slice()),onStatus:s=>statuses.push(s),onError:s=>errors.push(s),retryDelay});return {sync,changes,statuses,errors}}
(async()=>{
 const requests=[];let release;
 const a=setup(r=>{requests.push(structuredClone(r));return new Promise(resolve=>release=resolve)});
 const first=a.sync.dispatch('point',{team:0,delta:1});
 assert.deepEqual(a.changes.at(-1),[1,0],'score renders before network reply');
 const second=a.sync.dispatch('point',{team:0,delta:1});
 const third=a.sync.dispatch('point',{team:1,delta:1});
 assert.deepEqual(a.sync.state.points,[2,1]);assert.equal(requests.length,1);
 assert.equal(a.sync.adopt({state:E.fresh(),revision:99}),false,'old poll cannot replace local pending presses');
 release({state:requests[0].state,revision:2});await first;await tick();
 assert.equal(requests.length,2,'queued presses use one next write');assert.deepEqual(requests[1].state.points,[2,1]);
 release({state:requests[1].state,revision:3});await Promise.all([second,third]);
 assert.equal(a.sync.busy,false);assert.deepEqual(a.sync.state.points,[2,1]);assert.equal(a.sync.state.undo.length,3);
 assert.equal(a.sync.adopt({state:E.fresh(),revision:2}),false,'late poll cannot roll score back');
 let calls=0,firstId;const b=setup(async r=>{calls++;if(calls===1){firstId=r.mutationId;throw Error('response lost after commit')}assert.equal(r.mutationId,firstId);return {state:r.state,revision:2}});
 const retry=b.sync.dispatch('point',{team:0,delta:1});assert.deepEqual(b.sync.state.points,[1,0]);await retry;
 assert.equal(calls,2);assert.deepEqual(b.sync.state.points,[1,0]);assert.ok(b.statuses.includes('offline'));
 let reject;const c=setup(()=>new Promise((_,r)=>reject=r));
 const conflict=c.sync.dispatch('point',{team:0,delta:1});const queued=c.sync.dispatch('point',{team:0,delta:1});
 const remote=E.change(E.fresh(),'point',{team:1,delta:1});reject(Object.assign(Error('conflict'),{permanent:true,current:{state:remote,revision:2}}));
 assert.deepEqual(await Promise.all([conflict,queued]),[false,false]);assert.deepEqual(c.sync.state.points,[0,1]);assert.equal(c.errors.length,1);assert.equal(c.sync.busy,false);
 console.log('Passed: immediate score, rapid presses, batched ordered saves, stale polls, lost-response retry without double count, conflict recovery.');
})().catch(e=>{console.error(e);process.exitCode=1});

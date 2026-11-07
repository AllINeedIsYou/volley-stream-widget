const assert=require('node:assert/strict'),fs=require('node:fs');
const E=require('../web/engine.js'),N=require('../web/native-overlay.js'),V=require('../web/overlay-renderer.js');
for(const format of ['vertical','horizontal']){
 let s=E.fresh();s.teams[0].name='<script>x</script>';s.points=[19,25];s.sets=[0,3];s.timeouts=[1,2];
 const normal=N.markup(s,1000,format);
 assert.ok(normal.includes('native-'+format)&&!normal.includes('<script>')&&normal.includes('&lt;script&gt;'));
 assert.equal((normal.match(/data-point-score/g)||[]).length,2);assert.equal((normal.match(/data-set-score/g)||[]).length,2);assert.equal((normal.match(/native-timeout-dot /g)||[]).length,4);assert.equal((normal.match(/data-used="true"/g)||[]).length,3);
 assert.ok(!normal.includes('viewBox=')&&!normal.includes('transform='),'ordinary sources have no SVG fit/scale');
 for(const viewport of [{width:640,height:42},{width:640,height:259},{width:320,height:600},{width:1280,height:720}])assert.equal(N.markup(s,1000,format,viewport),normal,'layout does not change for any capture rectangle');
 s.ended=true;const ended=N.markup(s,1000,format);assert.ok(ended.includes('Победители: Импульс'));assert.equal((ended.match(/data-winner-crown/g)||[]).length,1);assert.ok(ended.includes('native-team-meta"><svg'),'crown belongs below the name');
 s.ended=false;s.timeout={team:0,until:31000};const active=N.markup(s,1000,format);assert.ok(active.includes('00:30')&&active.includes('data-timeout-progress'));assert.ok(N.markup(s,30500,format).includes('00:01'));assert.ok(!N.markup(s,31000,format).includes('data-timeout-clock'));
 s.swapped=true;assert.ok(N.markup(s,1000,format).includes('aria-label="Импульс: 25 очков, 3 партий; &lt;script&gt;x&lt;/script&gt;: 19 очков, 0 партий"'));
 s.tournamentColor='#000000';assert.ok(N.markup(s,1000,format).includes('background:#000000;color:#ffffff'));
}
const clock={textContent:'00:30'},progress={style:{},tagName:'I',dataset:{progressMax:'100'}},group={dataset:{timeoutUntil:'31000'},querySelector:s=>s==='[data-timeout-clock]'?clock:progress};
assert.equal(V.updateClock({querySelector:()=>group},16000),true);assert.equal(clock.textContent,'00:15');assert.equal(progress.style.width,'50%');
const css=fs.readFileSync(require.resolve('../web/overlay.css'),'utf8'),native=css.slice(css.indexOf('/* Native document layout'));
assert.ok(native.includes('--u:.15625vw'));assert.ok(!native.includes('vh')&&!/(?:^|[;{])transform:/.test(native)&&!native.includes('@media'));
assert.ok(native.includes('height:auto')&&native.includes('position:absolute'));
console.log('Native sources passed: no viewport-height dependence or SVG fitting, stable markup across rectangles, natural document flow, one width unit, counts, colors, side swaps, crown placement and clock/progress lifecycle.');

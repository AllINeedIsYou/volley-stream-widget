const assert=require('node:assert/strict');
const E=require('../web/engine.js'),V=require('../web/overlay-renderer.js');
const s=E.fresh();s.teams[0].name='<script>alert("x")</script>';s.tournament='МССИ & Кубок';s.points=[999,2];s.substitutions=[3,1];s.reverseSubstitutions=[3,0];
let svg=V.markup(s);
assert.ok(svg.startsWith('<svg '));assert.ok(!svg.includes('<script>'));assert.ok(svg.includes('&lt;script&gt;'));assert.ok(svg.includes('МССИ &amp; КУБОК'));
assert.ok(svg.includes('999'));assert.equal((svg.match(/data-substitution-kind=/g)||[]).length,0);assert.equal((svg.match(/<circle /g)||[]).length,4);assert.ok(svg.includes('preserveAspectRatio="xMaxYMin meet"'));
s.sets=[2,2];assert.ok(V.markup(s).includes('ДО 15'));
s.timeout={team:0,until:31000};assert.ok(V.markup(s,1000).includes('00:30'));assert.ok(!V.markup(s,32000).includes('data-timeout-clock'));
s.ended=true;s.sets=[3,2];assert.ok(V.markup(s).includes('Победители: &lt;script&gt;'));assert.ok(V.markup(s).includes('МАТЧ ЗАВЕРШЁН'));
for(const name of ['ЮЖНОСАХАЛИНСКИЙ ВОЛЕЙБОЛЬНЫЙ КЛУБ','W'.repeat(36)]){const lines=V.nameLines(name);assert.equal(lines.length,2);assert.equal(lines.join(' ').replaceAll(' ',''),name.replaceAll(' ',''))}
const h=E.fresh();h.points=[13,2];h.sets=[1,0];h.finishedSets=[[25,20]];h.substitutions=[3,1];h.timeouts=[1,0];
const normal=V.markup(h,1000,'horizontal');
h.timeout={team:0,until:31000};const active=V.markup(h,1000,'horizontal'),expired=V.markup(h,32000,'horizontal');
assert.equal(normal.match(/viewBox="([^"]+)"/)[1],active.match(/viewBox="([^"]+)"/)[1]);
assert.equal(active.match(/viewBox="([^"]+)"/)[1],expired.match(/viewBox="([^"]+)"/)[1]);
assert.ok(active.includes('00:30')&&active.includes('ТАЙМ-АУТ · Север')&&active.includes('data-timeout-progress'));
assert.ok(V.markup(h,30500,'horizontal').includes('00:01'));assert.ok(!expired.includes('data-timeout-clock'));
assert.ok(!normal.includes('data-substitution-kind')&&normal.includes('ТАЙМ-АУТЫ'));
assert.ok(normal.includes('viewBox="0 0 1920 240"'));assert.ok(normal.includes('preserveAspectRatio="xMaxYMin meet"'));
assert.ok(V.markup(h,1000,'vertical').includes('preserveAspectRatio="xMaxYMin meet"'));
h.swapped=true;assert.ok(V.markup(h,1000,'horizontal').includes('aria-label="Импульс 2 : 13 Север"'));
h.ended=true;h.sets=[3,0];assert.ok(V.markup(h,1000,'horizontal').includes('Победители: Север'));assert.ok(!V.markup(h,1000,'horizontal').includes('data-timeout-clock'));
console.log('Horizontal checks passed: score order, used timeouts, countdown expiry, fixed dimensions, winner and substitution counts.');
console.log('Overlay checks passed: escaped labels, long team names, large scores, substitutions, deciding set, timeout expiry, winners and undistorted SVG.');

const markers=E.fresh();markers.substitutions=[2,1];markers.reverseSubstitutions=[1,3];markers.timeouts=[1,2];
for(const format of ['horizontal','vertical']){
 const out=V.markup(markers,1000,format);
 assert.equal((out.match(/data-substitution-kind=/g)||[]).length,0);
 assert.equal((out.match(/data-timeout-team=/g)||[]).length,2);
 assert.equal((out.match(/<circle /g)||[]).length,4);
 assert.equal((out.match(/data-used="true"/g)||[]).length,3);
 assert.ok(!out.includes('>ЗАМЕНЫ'));
 assert.equal(out,V.markup({...markers,substitutions:[0,3],reverseSubstitutions:[3,0]},1000,format),'substitution counts never affect broadcast graphics');
}
for(const c of ['#000000','#ffffff','#e74c4c','#3b82f6'])assert.equal(V.ink(c),E.textColor(c));
markers.teams[0].color='#000000';assert.ok(V.markup(markers,1000,'horizontal').includes('font-size="144" fill="#ffffff"'));
for(const format of ['horizontal','vertical']){
 const size=format==='horizontal'?32:36;
 markers.tournamentColor='#000000';let out=V.markup(markers,1000,format);assert.ok(out.includes(`font-size="${size}" fill="#ffffff"`));assert.ok(out.includes('fill="#000000"'));
 markers.tournamentColor='#ffffff';out=V.markup(markers,1000,format);assert.ok(out.includes(`font-size="${size}" fill="#111b13"`));
}
console.log('Overlay checks passed: substitution counts hidden, only two timeout circles per team, custom title color and automatic contrast.');

const transparent=E.fresh();transparent.teams[0].name='РХТУ';transparent.teams[1].name='МГАВМиБ-МВА';transparent.points=[24,23];transparent.sets=[2,1];
const plain=V.markup(transparent,1000,'transparent');
assert.ok(plain.includes('text-only-scoreboard')&&plain.includes('viewBox="0 0 1080 440"'));
assert.ok(!/<(?:rect|circle|image|filter)\b/.test(plain),'text-only style has no background, indicators or raster layer');
assert.ok(!plain.includes('ТАЙМ-АУТ')&&!plain.includes('ПАРТИЯ · ДО')&&!plain.includes(transparent.tournament));
assert.equal((plain.match(/data-set-score/g)||[]).length,2);assert.equal((plain.match(/data-point-score/g)||[]).length,2);
assert.ok(plain.includes('paint-order="stroke fill"'),'outlined text stays readable on video');
transparent.timeout={team:1,until:31000};const timed=V.markup(transparent,1000,'transparent');
assert.ok(timed.includes('ТАЙМ-АУТ · МГАВМиБ-МВА')&&timed.includes('00:30'));
assert.ok(!timed.includes('<rect')&&!timed.includes('data-timeout-progress'));
assert.ok(V.markup(transparent,30500,'transparent').includes('00:01'));
assert.equal(V.markup(transparent,31000,'transparent'),plain,'timer disappears at expiry');
const clock={textContent:'00:30'},clockGroup={dataset:{timeoutUntil:'31000'},querySelector:s=>s==='[data-timeout-clock]'?clock:null};
assert.equal(V.updateClock({querySelector:()=>clockGroup},2000),true);assert.equal(clock.textContent,'00:29','text-only countdown updates without a progress bar');
assert.equal(V.updateClock({querySelector:()=>clockGroup},31000),false);
transparent.swapped=true;assert.ok(V.markup(transparent,1000,'transparent').includes('aria-label="МГАВМиБ-МВА: 23 очков, 1 партий; РХТУ: 24 очков, 2 партий"'));
transparent.ended=true;transparent.sets=[3,1];const won=V.markup(transparent,1000,'transparent');
assert.ok(won.includes('Победители: РХТУ')&&won.includes('data-winner-crown'));assert.ok(!won.includes('data-timeout-clock'));
assert.ok(!won.includes('<rect'));assert.equal(won.match(/viewBox="([^"]+)"/)[1],plain.match(/viewBox="([^"]+)"/)[1]);
transparent.teams[0].name='<script>alert("x")</script>';assert.ok(!V.markup(transparent,1000,'transparent').includes('<script>'));
transparent.teams[1].name='Ш'.repeat(36);assert.ok(V.markup(transparent,1000,'transparent').includes('data-max="704"'));
transparent.teams[1].color='#000000';assert.ok(!V.markup(transparent,1000,'transparent').includes('fill="#000000"'),'unreadably dark text uses white ink');
console.log('Text-only overlay passed: no backgrounds, title, set footer or timeout dots; large outlined names/points/sets, full timer lifecycle without progress bar, side swaps, winner, escaping and fixed frame.');

// Actual mobile capture frames change height while keeping a roughly 640px width.
assert.equal(V.aspectRatio('transparent','tl'), 'xMaxYMin meet');
assert.equal(V.aspectRatio('transparent','br'), 'xMaxYMax meet');
assert.equal(V.aspectRatio('vertical','tl'), 'xMaxYMin meet');
assert.equal(V.aspectRatio('vertical','br'), 'xMaxYMax meet');
assert.equal(V.aspectRatio('horizontal','tl'), 'xMaxYMin meet');
assert.equal(V.aspectRatio('horizontal','tl',true), 'xMaxYMin meet');
assert.ok(V.markup(E.fresh(),1000,'transparent').includes('preserveAspectRatio="xMaxYMin meet"'));
const edgeSvg=V.markup(E.fresh(),1000,'transparent');
const anchor=Number(edgeSvg.match(/<text x="(\d+)"[^>]*data-point-score/)[1]);
for(const [width,height] of [[640,240],[640,207],[640,250],[631,215],[640,100],[320,80],[1280,720]]){
 const scale=Math.min(width/1080,height/440),offset=width-1080*scale;
 const gap=width-(offset+(anchor+5)*scale); // Include half of the score's 10-unit outline.
 assert.ok(gap>=0&&gap<=4,`right edge stays tight at ${width}×${height}: ${gap}`);
}
console.log('Transparent edge fitting passed: right anchor and safe outline at real mobile capture widths/heights, without stretching or changing other formats.');

for(const format of ['vertical','horizontal','transparent']){
 for(const ended of [false,true]){
  const state={...E.fresh(),ended,sets:ended?[3,1]:[1,0]},out=V.markup(state,1000,format);
  const [,artWidth,artHeight]=out.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
  for(const [width,height] of [[640,240],[640,207],[631,215],[320,80]]){
   const mode=V.aspectRatio(format),scale=Math.min(width/artWidth,height/artHeight);
   const right=mode==='none'?width:(width-artWidth*scale)+artWidth*scale;
   assert.ok(Math.abs(width-right)<.001,`${format} frame reaches right at ${width}×${height}, ended=${ended}`);
  }
 }
}
console.log('All three source formats passed right-edge fitting for normal/winner frames; all sources use proportional fitting and both vertical styles stay attached to the right edge.');

// Compact sources reflow at the actual mobile ratio; there is never non-uniform SVG scaling.
assert.equal(V.horizontalHeight({width:640,height:42}),126);
assert.equal(V.horizontalHeight({width:640,height:58}),174);
assert.equal(V.horizontalHeight({width:640,height:240}),240);
assert.equal(V.horizontalHeight({width:0,height:0}),240);
const revised={...E.fresh(),points:[19,25],sets:[0,3],ended:true};
const revisedVertical=V.markup(revised,1000,'vertical');
assert.ok(revisedVertical.includes('viewBox="0 0 1080 520"'));
assert.equal(revisedVertical.match(/viewBox="([^"]+)"/)[1],V.markup({...revised,ended:false},1000,'vertical').match(/viewBox="([^"]+)"/)[1],'normal and winner use the same compact footer');
assert.ok(revisedVertical.includes('font-size="84"')&&revisedVertical.includes('font-size="40"'));
assert.ok(revisedVertical.includes('r="20"')&&revisedVertical.includes('scale(4.2)'));
for(const [width,height] of [[640,42],[640,58],[640,80],[1280,720]]){
 const viewport={width,height};let dimensions;
 for(const sample of [E.fresh(),revised,{...E.fresh(),timeout:{team:1,until:31000}}]){
  const output=V.markup(sample,1000,'horizontal',viewport);
  assert.ok(!output.includes('preserveAspectRatio="none"'));
  const frame=output.match(/viewBox="([^"]+)"/)[1];if(dimensions)assert.equal(frame,dimensions);else dimensions=frame;
  assert.equal((output.match(/data-point-score/g)||[]).length,2);
  assert.equal((output.match(/data-set-score/g)||[]).length,2);
 }
}
const compactClock=V.markup({...E.fresh(),timeout:{team:0,until:31000}},1000,'horizontal',{width:640,height:42});
assert.ok(compactClock.includes('00:30')&&compactClock.includes('data-timeout-progress'));
assert.ok(!V.markup({...E.fresh(),timeout:{team:0,until:31000}},32000,'horizontal',{width:640,height:42}).includes('data-timeout-clock'));
// The transparent crown follows the measured end of the winning name after font fitting.
const attrs={x:'32',y:'124','font-size':'68'},name={dataset:{max:'648'},getAttribute:k=>attrs[k],setAttribute:(k,v)=>attrs[k]=String(v),removeAttribute:()=>{},getComputedTextLength:()=>220*Number(attrs['font-size'])/68};
let crownTransform;const adjacentCrown={dataset:{crownFor:'0'},setAttribute:(k,v)=>{if(k==='transform')crownTransform=v}};
V.fit({querySelectorAll:q=>q==='[data-crown-for]'?[adjacentCrown]:[name]});
assert.equal(crownTransform,'translate(270 68) scale(3.8)');
console.log('New layouts passed: proportional responsive horizontal strip at 42/58px, fixed 64-unit vertical footer, larger names/set scores/timeout dots, and crown adjacency after font fitting.');

const longWinner={...E.fresh(),ended:true,sets:[3,0],teams:[{name:'Ш'.repeat(36),color:'#cbf772'},E.fresh().teams[1]]};
const longWinSvg=V.markup(longWinner,1000,'horizontal');
const crownBox=longWinSvg.match(/transform="translate\([^ ]+ ([\d.]+)\) scale\(([\d.]+)\)"[^>]+data-winner-crown/);
assert.ok(Number(crownBox[1])+(16+.6)*Number(crownBox[2])<=204,'wrapped-name crown stays above the compact footer');

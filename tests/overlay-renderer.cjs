const assert=require('node:assert/strict');
const E=require('../web/engine.js'),V=require('../web/overlay-renderer.js');
const s=E.fresh();s.teams[0].name='<script>alert("x")</script>';s.tournament='МССИ & Кубок';s.points=[999,2];s.substitutions=[3,1];s.reverseSubstitutions=[3,0];
let svg=V.markup(s);
assert.ok(svg.startsWith('<svg '));assert.ok(!svg.includes('<script>'));assert.ok(svg.includes('&lt;script&gt;'));assert.ok(svg.includes('МССИ &amp; КУБОК'));
assert.ok(svg.includes('999'));assert.equal((svg.match(/data-substitution-kind=/g)||[]).length,0);assert.equal((svg.match(/<circle /g)||[]).length,4);assert.ok(svg.includes('preserveAspectRatio="xMinYMin meet"'));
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
assert.ok(normal.includes('viewBox="0 0 1920 240"'));assert.ok(normal.includes('preserveAspectRatio="none"'));
assert.ok(V.markup(h,1000,'vertical').includes('preserveAspectRatio="xMinYMin meet"'));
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
markers.teams[0].color='#000000';assert.ok(V.markup(markers,1000,'horizontal').includes('font-size="140" fill="#ffffff"'));
for(const format of ['horizontal','vertical']){
 const size=format==='horizontal'?32:30;
 markers.tournamentColor='#000000';let out=V.markup(markers,1000,format);assert.ok(out.includes(`font-size="${size}" fill="#ffffff"`));assert.ok(out.includes('fill="#000000"'));
 markers.tournamentColor='#ffffff';out=V.markup(markers,1000,format);assert.ok(out.includes(`font-size="${size}" fill="#111b13"`));
}
console.log('Overlay checks passed: substitution counts hidden, only two timeout circles per team, custom title color and automatic contrast.');

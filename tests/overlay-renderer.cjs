const assert=require('node:assert/strict');
const E=require('../web/engine.js'),V=require('../web/overlay-renderer.js');
const s=E.fresh();s.teams[0].name='<script>alert("x")</script>';s.tournament='МССИ & Кубок';s.points=[999,2];s.substitutions=[6,1];
let svg=V.markup(s);
assert.ok(svg.startsWith('<svg '));assert.ok(!svg.includes('<script>'));assert.ok(svg.includes('&lt;script&gt;'));assert.ok(svg.includes('МССИ &amp; КУБОК'));
assert.ok(svg.includes('999'));assert.ok(svg.includes('6/6'));assert.ok(svg.includes('preserveAspectRatio="xMinYMin meet"'));
s.sets=[2,2];assert.ok(V.markup(s).includes('ДО 15'));
s.timeout={team:0,until:31000};assert.ok(V.markup(s,1000).includes('ТАЙМ-АУТ 30 С'));assert.ok(!V.markup(s,32000).includes('ТАЙМ-АУТ'));
s.ended=true;s.sets=[3,2];assert.ok(V.markup(s).includes('Победители: &lt;script&gt;'));assert.ok(V.markup(s).includes('МАТЧ ЗАВЕРШЁН'));
for(const name of ['ЮЖНОСАХАЛИНСКИЙ ВОЛЕЙБОЛЬНЫЙ КЛУБ','W'.repeat(36)]){const lines=V.nameLines(name);assert.equal(lines.length,2);assert.equal(lines.join(' ').replaceAll(' ',''),name.replaceAll(' ',''))}
console.log('Overlay checks passed: escaped labels, long team names, large scores, substitutions, deciding set, timeout expiry, winners and undistorted SVG.');

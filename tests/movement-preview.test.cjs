const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
test('map previews exactly what the next move pays and flags lethal health spend',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;S.place='山岳区画';S.st=2;S.hp=4;
 S.bodyInjuries={leg:{at:gameNow()}};var summary=movementGuide();var shown=movementCostBreakdown(S);`);
 assert.match(run('summary'),/スタミナ −2 ／ HP −4（この移動で脱落）/);
 assert.equal(run('S.st===2&&S.hp===4'),true);
 assert.equal(run('JSON.stringify(shown)===JSON.stringify(payMovementCost(S))'),true);
 assert.equal(run('S.hp'),0);
});
test('escape count excludes already closed and next-closing areas, with no startup warning',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();showMap(false);var start=$('modalBody').innerHTML;
 matchClock.section=2;S.place='山岳区画';
 matchClock.nextBlocked=['山岳区画','工業区画'];matchClock.blocked=Object.keys(regionStock)
 .filter(a=>!['山岳区画','工業区画','海岸区画','港湾区画'].includes(a));showMap(false);`);
 const map=run("$('modalBody').innerHTML");
 assert.match(run('start'),/移動無料/);assert.doesNotMatch(run('start'),/mapMoveCost/);
 assert.match(map,/現在地は次に封鎖/);assert.match(map,/次も開く移動先 2区画/);
 run("matchClock.nextBlocked.push('海岸区画','港湾区画'); showMap(false)");
 assert.match(run("$('modalBody').innerHTML"),/次も開く移動先なし/);
});
test('recovery or movement discounts alter the estimate without triggering an action',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;S.st=1;S.hp=100;
 S.sapphireMantle=true;var before=movementGuide();S.st=4;var after=movementGuide();`);
 assert.match(run('before'),/スタミナ −1 ／ HP −3/);
 assert.equal(run('after'),'移動：スタミナ −4');
 assert.equal(run('S.hp'),100);
});
test('a lethal map move requires confirmation without losing health, position or running recovery',()=>{
 const {run}=harness();
 run("startSelectedCharacter();matchClock.section=2; S.place='山岳区画';S.st=1;S.hp=4;move('海岸区画')");
 assert.equal(run('S.st===1&&S.hp===4&&S.place==="山岳区画"'),true);
 assert.match(run("$('modalBody').innerHTML"),/残りHP 4 に対して HP 4/);
 run('showMap(false)');assert.equal(run('S.hp'),4);
 run("move('海岸区画');move('海岸区画',true)");
 assert.equal(run('S.hp===0&&S.place==="海岸区画"'),true);
});
test('a survivable move goes directly and a destination closed while confirming remains blocked',()=>{
 const {run}=harness();
 run("startSelectedCharacter();matchClock.section=2; S.place='山岳区画';S.st=1;S.hp=4;move('海岸区画');matchClock.blocked.push('海岸区画');move('海岸区画',true)");
 assert.equal(run('S.st===1&&S.hp===4&&S.place==="山岳区画"'),true);
 run("S.hp=5;move('港湾区画')");
 assert.equal(run('S.hp===1&&S.place==="港湾区画"'),true);
});
test('optional late-map filter keeps current location and only future-open destinations',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=9;S.place='山岳区画';
 matchClock.blocked=Object.keys(regionStock).filter(x=>!['山岳区画','海岸区画','港湾区画'].includes(x));
 matchClock.nextBlocked=[...matchClock.blocked,'山岳区画','港湾区画'];showMap(false);`);
 const html=()=>run("$('modalBody').innerHTML");
 const cards=()=>[...html().matchAll(/onclick="move\('([^']+)'\)"/g)].map(m=>m[1]);
 assert.equal(cards().length,18);
 assert.match(html(),/aria-pressed="false"[^>]*>次も開く移動先だけ（1）/);
 run('toggleMapNextOpen()');
 assert.deepEqual(cards().sort(),['山岳区画','海岸区画'].sort());
 assert.match(html(),/aria-pressed="true"/);
 assert.match(html(),/現在地は次に封鎖/);
 run("matchClock.nextBlocked.push('海岸区画');showMap(false)");
 assert.deepEqual(cards(),['山岳区画']);
 assert.match(html(),/次も開く移動先はありません/);
 run('toggleMapNextOpen()');assert.equal(cards().length,18);
 run("toggleMapNextOpen();matchClock.result='eliminated';showMap(false)");
 assert.equal(cards().length,18);assert.doesNotMatch(html(),/mapNextOpen/);
});

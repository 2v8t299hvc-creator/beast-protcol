const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
test('map shows only an actually heard recent remote sound and leaves movement unbiased',()=>{
 const {run}=harness();
 const eq=(a,b)=>assert.equal(run(a),b,a);
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+50000;
 S.place='森林区画';S.st=50;var t=gameNow(),a=comActors[0];a.place='山岳区画';
 a.equipment.weapon='practice_gun';S.starterWeapon='practice_gauntlet';showMap(false);`);
 assert.doesNotMatch(run("$('modalBody').innerHTML"),/銃声 いま/);
 run("emitCombatSound(a,'gun',t);showMap(false)");
 assert.match(run("$('modalBody').innerHTML"),/data-map-sound="山岳区画"[^>]*>銃声 いま<\/span>/);
 eq('mapHeardSound(t+11999).label','銃声 11秒前');
 eq('mapHeardSound(t+12000)',null);
 eq('mapHeardSound(t-1)',null);
 eq('S.opponent==null',true);
 eq('S.st',50);
 run("matchClock.blocked.push('山岳区画')");eq('mapHeardSound(t)',null);
 run("matchClock.blocked=[]; S.place='山岳区画'");eq('mapHeardSound(t)',null);
 run("S.place='森林区画';a.place='海岸区画';emitCombatSound(a,'fist',t+1,()=>0)");eq('mapHeardSound(t+1).label','物音 いま');
 run('matchClock.ended=true');eq('mapHeardSound(t+1)',null);
});
test('a threatened player can inspect a safe retreat without dropping contact, then pay ordinary movement costs',()=>{
 const {run}=harness();
 const eq=(a,b)=>assert.equal(run(a),b,a);
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+50000;matchClock.blocked=[];
 S.place='森林区画';S.st=50;S.starterWeapon='practice_gauntlet';S.hp=180;var enemy=comActors[0];enemy.place=S.place;enemy.nextActionAt=gameNow()+50000;
 matchClock.nextBlocked=[S.place,'海岸区画'];discoverOpponent(enemy);showMap(false);`);
 assert.match(run("$('modalBody').innerHTML"),/id="mapClosureRetreat"/);
 eq("$('moveBtn').disabled",false);
 assert.match(run("$('modalBody').innerHTML"),/move\('山岳区画',false,'[^']+',true\)/);
 assert.match(run("$('modalBody').innerHTML"),/move\('海岸区画',false,'[^']+',true\)" disabled/);
 run("confirmClosureRetreat('山岳区画');var id=closureRetreatContact(), cost=movementCostBreakdown(S)");
 assert.match(run("$('modalBody').innerHTML"),/撤退して移動する/);
 assert.match(run("$('modalBody').innerHTML"),/次の封鎖後も開く[\s\S]*スタミナ −[\s\S]*撤退して移動する[\s\S]*地図に戻る[\s\S]*発見の記録を消します/);
 eq("S.enemyPlayerId",run('enemy.id'));eq('S.st',50);eq("S.place",'森林区画');
 run("showMap(false)");eq('S.enemy',true);eq("matchStats(S).moves||0",0);
 run("move('山岳区画',false,id)");
 eq("S.place",'山岳区画');eq('S.enemy',false);eq('S.st',run('50-cost.staminaCost'));
 eq('matchStats(S).moves',1);eq('matchStats(S).retreats',1);eq('S.hp',180);
 eq('S.matchEvents.slice(-2).map(x=>x.type).join(",")','retreat,move');
});
test('stale contact, unsafe area, remaining HP and movement lock are rechecked before withdrawing',()=>{
 const {run}=harness();
 const eq=(a,b)=>assert.equal(run(a),b,a);
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+50000;matchClock.blocked=[];
 S.place='森林区画';S.st=5;S.hp=180;S.starterWeapon='practice_gauntlet';var enemy=comActors[0];enemy.place=S.place;enemy.nextActionAt=gameNow()+50000;
 matchClock.nextBlocked=[S.place];discoverOpponent(enemy);var id=closureRetreatContact();confirmClosureRetreat('山岳区画');`);
 run("S.biteUntil=gameNow()+10000;move('山岳区画',false,id)");eq('S.enemy',true);
 run("S.biteUntil=0;S.st=0;S.hp=1;move('山岳区画',false,id)");eq('S.enemy',true);eq('S.hp',1);
 run("S.hp=180;S.actionToken++;move('山岳区画',false,id)");eq('S.enemy',true);
 run("id=closureRetreatContact();matchClock.nextBlocked.push('山岳区画');move('山岳区画',false,id)");eq('S.enemy',true);
 run("matchClock.nextBlocked=[];id=closureRetreatContact();showMap(false)");
 eq('id',null);assert.doesNotMatch(run("$('modalBody').innerHTML"),/id="mapClosureRetreat"/);
 eq('matchStats(S).retreats||0',0);eq("S.place",'森林区画');
});
function rationFixture(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+50000;matchClock.blocked=[];
 S.place='森林区画';S.st=0;S.hp=2;S.starterWeapon='practice_gauntlet';var enemy=comActors[0];enemy.place=S.place;enemy.nextActionAt=gameNow()+50000;
 matchClock.nextBlocked=[S.place];discoverOpponent(enemy);S.bag=[];syncInventory();receive('garlic',1);receive('stamina_soup',1);
 var recoveryTurnTimers=[];gameSetTimeout=(fn,delay)=>recoveryTurnTimers.push({fn,delay});
  confirmClosureRetreat('山岳区画');var prompt=moveRecoveryPrompt;var i=prompt.choices.findIndex(x=>x.id==='stamina_soup');`);
 return run;
}
test('fatal closure retreat offers ordinary recovery without committing the movement',()=>{
 const run=rationFixture(),eq=(a,b)=>assert.equal(run(a),b,a);
 assert.match(run("$('modalBody').innerHTML"),/id="mapMoveRecovery"/);
 assert.match(run("$('modalBody').innerHTML"),/残りHP 2 に対して HP 5 消費[\s\S]*id="mapMoveRecovery"[\s\S]*回復は1行動。戦闘は続きます。/);
 assert.doesNotMatch(run("$('modalBody').innerHTML"),/移動して脱落/);
 eq("prompt.choices.map(x=>x.id).join(',')",'stamina_soup,garlic');eq('moveRecoveryOptions().length',0);
 run('useMoveRecovery(prompt.token,i)');
 eq('S.inventory.stamina_soup||0',0);eq('S.inventory.garlic',1);eq('S.enemyPlayerId===enemy.id',true);
 eq('S.place','森林区画');eq('matchStats(S).moves||0',0);
 run('useMoveRecovery(prompt.token,i)');eq('matchStats(S).recoveryItems',1);
 run("confirmClosureRetreat('山岳区画');move('山岳区画',false,closureRetreatContact())");
 eq('S.place','森林区画');eq('recoveryTurnTimers[0].delay',1000);
 run("recoveryTurnTimers.shift().fn();confirmClosureRetreat('山岳区画');move('山岳区画',false,closureRetreatContact())");
 eq('S.place','山岳区画');eq('S.enemy',false);eq('matchStats(S).retreats',1);
});
test('shortage, cooldown, freeze, closed or changed contact cannot spend retreat rations',()=>{
 for(const changed of ["takeFromBag('stamina_soup',1)","S.recoveryReadyAt.stamina=gameNow()+10000","S.frozenUntil=gameNow()+10000","matchClock.nextBlocked.push('山岳区画')","S.actionToken++","S.biteUntil=gameNow()+10000","enemy.place='海岸区画'"]){
  const run=rationFixture();
  run(changed);const count=run('S.inventory.stamina_soup||0');
  run('useMoveRecovery(prompt.token,i)');
  assert.equal(run('S.inventory.stamina_soup||0'),count,changed);
  assert.equal(run('matchStats(S).moves||0'),0,changed);
 }
});

test('a map tap can withdraw once when only stamina is due; losing stamina before tapping preserves HP consent',()=>{
 const setup=()=>{const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+50000;matchClock.blocked=[];
 S.place='森林区画';S.st=50;S.hp=180;S.starterWeapon='practice_gauntlet';var enemy=comActors[0];enemy.place=S.place;enemy.nextActionAt=gameNow()+50000;
 matchClock.nextBlocked=[S.place,'海岸区画'];discoverOpponent(enemy);showMap(false);var token=closureRetreatContact(), cost=movementCostBreakdown(S),clock=matchClock.sectionEndsAt;`);
 return run;};
 const direct=setup(),html=direct("$('modalBody').innerHTML"),action=html.match(/onclick="(move\('山岳区画',false,'[^']+',true\))"/)?.[1];
 assert(action);assert.match(html,/山岳区画 へ撤退して戦闘を終了/);assert.match(html,/撤退すると、今の戦闘を終了します/);
 direct(action);assert.equal(direct("S.place"),'山岳区画');
 assert.equal(direct("S.st"),direct("50-cost.staminaCost"));assert.equal(direct("S.hp"),180);
 assert.equal(direct("matchStats(S).retreats"),1);assert.equal(direct("matchStats(S).moves"),1);
 assert.equal(direct("matchClock.sectionEndsAt"),direct("clock"));
 direct(action);assert.equal(direct("matchStats(S).moves"),1);
 const risk=setup();risk("S.st=0;move('山岳区画',false,token,true)");
 assert.equal(risk("S.place"),'森林区画');assert.equal(risk("S.enemy"),true);assert.equal(risk("S.hp"),180);
 assert.match(risk("$('modalBody').innerHTML"),/HP −[0-9]+[\s\S]*撤退して移動する/);
 const stale=setup();stale("S.actionToken++;move('山岳区画',false,token,true)");
 assert.equal(stale("S.place"),'森林区画');assert.equal(stale("matchStats(S).moves||0"),0);
 const fatal=setup();fatal("S.st=0;S.hp=1;move('山岳区画',false,token,true)");
 assert.equal(fatal("S.hp"),1);assert.equal(fatal("S.enemy"),true);
 assert.match(fatal("$('modalBody').innerHTML"),/残りHP 1 に対して/);
 assert.doesNotMatch(fatal("$('modalBody').innerHTML"),/移動して脱落/);
});

test('closing current zone puts future-open destinations first; PvP keeps explicit retreat labels',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+50000;
 S.place='森林区画';S.st=50;S.hp=180;S.starterWeapon='practice_gauntlet';var enemy=comActors[0];
 enemy.place=S.place;enemy.nextActionAt=gameNow()+50000;
 matchClock.blocked=Object.keys(regionStock).filter(area=>!['森林区画','海岸区画','港湾区画','大橋'].includes(area));
 matchClock.nextBlocked=['森林区画','海岸区画'];showMap(false);
 var normal=$('modalBody').innerHTML;discoverOpponent(enemy);showMap(false);`);
 const html=()=>run("$('modalBody').innerHTML");
 const order=s=>[...s.matchAll(/data-map-index="(\d+)"/g)].map(x=>+x[1]);
 const harbor=run("Object.keys(regionStock).indexOf('港湾区画')");
 assert.equal(order(run('normal'))[0],harbor);
 assert.match(run('normal'),/id="mapExitHeading"[^>]*>次も開く移動先（1区画）/);
 assert.match(run('normal'),/onclick="move\('港湾区画'\)"/);
 assert.equal(new Set(order(run('normal'))).size,18);
 assert.equal(order(html())[0],harbor);
 assert.match(html(),/id="mapExitHeading"[^>]*>撤退先（1区画）/);
 assert.ok(html().indexOf('mapExitHeading')<html().indexOf('id="mapNextOpen"'));
 assert.equal(new Set(order(html())).size,18);
 assert.equal(order(html()).length,18);
 run("matchClock.nextBlocked.push('港湾区画');showMap(false)");
 assert.doesNotMatch(html(),/mapExitHeading/);
 assert.match(html(),/次も開く移動先なし/);
 assert.equal(run("S.place==='森林区画'&&S.hp===180&&S.st===50&&S.enemy"),true);
});

function singleExitScene(transform){
 const {run}=harness(false,transform);
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+50000;
  S.place='森林区画';S.st=50;S.hp=180;S.starterWeapon='practice_gauntlet';var enemy=comActors[0];
  enemy.place=S.place;enemy.nextActionAt=gameNow()+50000;
  matchClock.blocked=Object.keys(regionStock).filter(a=>!['森林区画','港湾区画','海岸区画'].includes(a));
  matchClock.nextBlocked=[S.place,'海岸区画'];discoverOpponent(enemy);var stamina0=S.st,cost=movementCostBreakdown(S),clock=matchClock.sectionEndsAt;`);
 return run;
}
test('closing-area one-tap retreat pays exactly the old map movement cost, once',()=>{
 const before=singleExitScene(), after=singleExitScene();
 before("showMap(false);move('港湾区画',false,closureRetreatContact(),true)");
 assert.match(after("$('moveBtn').textContent"),/港湾へ撤退/);
 assert.equal(after("soleStaminaRetreat().area"),'港湾区画');
 after('activateMoveButton()');
 for(const key of ['S.place','S.hp','S.st','S.enemy','matchStats(S).moves','matchStats(S).retreats','S.matchEvents.slice(-2).map(x=>x.type).join()'])
  assert.equal(after(key),before(key),key);
 assert(after("!S.enemy&&S.place==='港湾区画'&&S.hp===180&&S.st===stamina0-cost.staminaCost&&matchClock.sectionEndsAt===clock"));
 after('activateMoveButton()');assert.equal(after('matchStats(S).moves'),1);
});
test('stale suggested retreat never spends resources or changes area and keeps the map route',()=>{
 for(const change of ['S.st=0','S.actionToken++','S.biteUntil=gameNow()+10000',
  "matchClock.blocked.push('港湾区画')","matchClock.nextBlocked.pop()", "S.locationVersion=(S.locationVersion||0)+1"]){
  const run=singleExitScene();run(change+';activateMoveButton()');
  assert.equal(run("S.place"),'森林区画',change);assert.equal(run('S.hp'),180,change);
  assert.equal(run('S.enemy'),true,change);assert.equal(run('matchStats(S).moves||0'),0,change);
  assert.equal(run("$('modalTitle').textContent"),'📍 エリア選択',change);
 }
 const pick=singleExitScene();pick('matchClock.nextBlocked.pop();refresh()');
 assert.equal(pick("$('moveBtn').textContent"),'📍 撤退先');
 pick('activateMoveButton()');assert.equal(pick('S.enemy'),true);
});

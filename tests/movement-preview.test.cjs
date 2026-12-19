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

function recoveryMoveScene(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='山岳区画'; S.hp=4;S.st=1;S.equipment={};S.bag=[];S.found=[];syncInventory();
 receive('ration',2);receive('drink',2);move('海岸区画');`);
 return run;
}
test('on a lethal move, stamina or HP recovery are explicit alternatives, and using either does not move',()=>{
 for(const [index,id] of [[0,'drink'],[1,'ration']]){
  const run=recoveryMoveScene(),html=run("$('modalBody').innerHTML");
  assert.match(html,/data-move-recovery="stamina"[\s\S]*?スタミナ −5・HP消費なし/);
  assert.match(html,/data-move-recovery="hp"[\s\S]*?スタミナ −1・HP −4/);
  assert.equal(run('S.hp===4&&S.st===1&&S.inventory.drink===2&&S.inventory.ration===2'),true);
  run(`var key=moveRecoveryPrompt.token;useMoveRecovery(key,${index});useMoveRecovery(key,${index});`);
  assert.equal(run(`S.inventory.${id}`),1);
  assert.equal(run("S.place==='山岳区画'&&$('modalTitle').textContent.includes('エリア選択')"),true);
  run("move('海岸区画')");assert.equal(run("S.place==='海岸区画'&&S.hp>0"),true);
 }
});
test('stale, chilled, ongoing-cooldown, or no-longer-lethal choices cannot spend food',()=>{
 for(const change of ["matchClock.blocked.push('海岸区画')","S.hp=8","S.frozenUntil=gameNow()+2500","S.recoveryReadyAt.stamina=gameNow()+5000","S.enemy=true","S.actionToken++","showMap(false)"]){
  const run=recoveryMoveScene();
  run("var key=moveRecoveryPrompt.token;"+change+";useMoveRecovery(key,0)");
  assert.equal(run("S.inventory.drink===2&&S.inventory.ration===2&&S.place==='山岳区画'"),true,change);
 }
 const run=recoveryMoveScene();
 run("S.recoveryReadyAt.stamina=gameNow()+60000;move('海岸区画');");
 assert.match(run("$('modalBody').innerHTML"),/data-move-recovery="hp"/);
 assert.doesNotMatch(run("$('modalBody').innerHTML"),/data-move-recovery="stamina"/);
});

test('lethal move offers rest without using items and keeps the eventual move manual',()=>{
 const run=recoveryMoveScene();
 run("S.bag=[];syncInventory();showLethalMove('海岸区画',4);var key=moveRecoveryPrompt.token;var from=S.place;var st=S.st;");
 const body=()=>run("$('modalBody').innerHTML");
 assert.match(body(),/約1秒の休憩.*時間は止まりません/);
 assert.match(body(),/ここで休憩して地図へ/);
 run('startMoveRest(key);startMoveRest(key);');
 assert.equal(run("S.place===from&&S.recoveryMode==='stamina'&&S.st===st&&S.bag.length===0"),true);
 assert.match(run("$('modalTitle').textContent"),/エリア選択/);
 assert.match(run('movementGuide()'),/休憩中（移動で終了）/);
 run("var first=S.recoveryTickAt;move('海岸区画');var token=moveRecoveryPrompt.token;");
 assert.match(body(),/休憩を続けて地図へ/);
 run("startMoveRest(token);");
 assert.equal(run('first===S.recoveryTickAt'),true);
 run("updateRecoveryMode(first+1000);");
 assert.doesNotMatch(run('movementGuide()'),/この移動で脱落/);
 assert.equal(run('S.place===from&&S.st>st&&S.hp===4'),true);
 run("move('海岸区画');");assert.equal(run("S.place==='海岸区画'&&S.hp===4&&!S.recoveryMode"),true);
});
test('rest offer rechecks at click and is unavailable during encounters, treatment or a too-tight closure',()=>{
 for(const bad of [
  "S.enemy=true","S.actionToken++","matchClock.blocked.push('海岸区画')",
  "S.recoveryMode='hp'","S.bodyTreatment={part:'leg',dueAt:gameNow()+2000}",
  "matchClock.nextBlocked=['山岳区画'];matchClock.sectionEndsAt=gameNow()+850"
 ]){
  const run=recoveryMoveScene();run("var key=moveRecoveryPrompt.token;"+bad+";startMoveRest(key);");
  assert.equal(run("S.place==='山岳区画'&&S.recoveryMode!=='stamina'&&S.inventory.drink===2"),true,bad);
 }
 const run=recoveryMoveScene();
 run("matchClock.nextBlocked=['海岸区画'];matchClock.sectionEndsAt=gameNow()+950;showLethalMove('海岸区画',4);");
 assert.doesNotMatch(run("$('modalBody').innerHTML"),/id="mapMoveRest"/);
});

test('map prioritizes actual next-open destinations only in the current closing zone, never on a materials route',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+50000;
 S.place='山岳区画';S.st=50;S.hp=100;S.starterWeapon='practice_gauntlet';S.bag=[];syncInventory();
 matchClock.blocked=['工業区画'];matchClock.nextBlocked=['海岸区画'];
 var html=()=>$('modalBody').innerHTML;var order=()=>[...html().matchAll(/data-map-index="(\\d+)"/g)].map(m=>+m[1]);
 showMap(false);var original=JSON.stringify(order());`);
 assert.doesNotMatch(run('html()'),/mapExitHeading/);
 run(`matchClock.nextBlocked.push(S.place);showMap(false);`);
 assert.match(run('html()'),/mapExitHeading[^>]*>次も開く移動先/);
 assert(run(`JSON.stringify(order())!==original&&new Set(order()).size===18&&S.st===50&&S.hp===100&&S.place==='山岳区画'`));
 run(`setCraftTarget('medical_stone');openCraftTargetMap();chooseMapMaterial('cell')`);
 assert.doesNotMatch(run('html()'),/mapExitHeading/);
 assert(run(`new Set(order()).size===18&&$('mapCraftHeaderReturn').hidden===false`));
 run(`closeModal();matchClock.ended=true;showMap(false)`);
 assert.doesNotMatch(run('html()'),/mapExitHeading/);
 assert(run(`JSON.stringify(order())===original`));
});

test('the map explains a movement lock in-place and direct moves return on expiry',()=>{
 const h=harness(),{run}=h;
 run("var now=1000000;gameNow=()=>now;startSelectedCharacter();matchClock.section=2; S.place='山岳区画'; S.st=20; S.hp=90; S.biteUntil=gameNow()+3000;var keyBefore=mapViewKey();showMap(false);");
 const card=()=>run("($('modalBody').innerHTML.match(/<button[^>]*aria-label=\"海岸区画[^>]*>/)||[])[0]");
 assert.match(card(),/disabled/);assert.match(card(),/移動待ち/);
 assert.match(run('movementGuide()'),/あと3秒で移動可能/);
 run("move('海岸区画');");
 assert.equal(run("S.place"),'山岳区画');assert.equal(run('S.st'),20);
 run('now=1002000');
 assert.match(run('movementGuide()'),/あと1秒で移動可能/);
 assert.equal(run('keyBefore===mapViewKey()'),true);
 run('now=1003000');
 assert.equal(run('keyBefore===mapViewKey()'),false);
 run("showMap(false);");
 assert.doesNotMatch(card(),/disabled|移動待ち/);assert.match(card(),/へ移動/);
 assert.match(run('movementGuide()'),/スタミナ −5/);
 run("move('海岸区画')");
 assert.equal(run("S.place"),'海岸区画');assert.equal(run('S.st'),15);assert.equal(run('S.hp'),90);
});

test('a lethal cost is visible on the enabled destination itself, and normal movement returns when recovery makes it safe',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;S.place='山岳区画';S.hp=4;S.st=1;
 matchClock.blocked=['工業区画'];matchClock.nextBlocked=[];showMap(false);
 var before=mapViewKey();var cards=()=>$('modalBody').innerHTML;`);
 assert.match(run('cards()'),/aria-label="海岸区画\s+へ移動すると脱落・確認"/);
 assert.match(run('cards()'),/data-map-lethal>移動で脱落</);
 assert.doesNotMatch(run('cards()'),/aria-label="工業区画[^"]*脱落/);
 run("move('海岸区画');");
 assert.match(run('cards()'),/残りHP 4 に対して HP 4 消費/);
 assert.equal(run("S.hp===4&&S.st===1&&S.place==='山岳区画'"),true);
 run("S.st=5;var changed=mapViewKey()!==before;showMap(false);");
 assert.equal(run('changed'),true);
 assert.doesNotMatch(run('cards()'),/data-map-lethal/);
 assert.match(run('cards()'),/aria-label="海岸区画\s+へ移動"/);
 run("move('海岸区画');");
 assert.equal(run("S.hp===4&&S.st===0&&S.place==='海岸区画'"),true);
});

test('preparing the chosen map move returns to its exact card without a second action or changing location',()=>{
 for(const wait of [false,true]){
  const r=recoveryMoveScene();
  r(`var seen=[],fixtureCard={disabled:false,scrollIntoView(){seen.push('scroll')},focus(){seen.push('focus')}};
   $('modalBody').querySelector=sel=>{seen.push(sel);return fixtureCard;};
   var token=moveRecoveryPrompt.token,from=S.place,at=Object.keys(regionStock).indexOf('海岸区画');`);
  if(wait)r('startMoveRest(token)');
  else r('useMoveRecovery(token,0)');
  assert.equal(r('S.place===from'),true);
  assert.deepEqual(JSON.parse(r('JSON.stringify(seen)')),[`[data-map-index="${r('at')}"]`,'scroll','focus']);
  assert.equal(r('S.inventory.drink'),wait?2:1);
 }
});
test('returning to the map does not focus or scroll to a closed, disabled, hidden, or stale combat card',()=>{
 const r=recoveryMoveScene();
 r(`var called=0,spy={disabled:true,scrollIntoView(){called++},focus(){called++}};
   $('modalBody').querySelector=()=>spy;
   returnToMoveCard('海岸区画');spy=null;returnToMoveCard('海岸区画');`);
 assert.equal(r('called'),0);
 r(`$('modalBody').querySelector=()=>({scrollIntoView(){called++},focus(){called++}});
  matchClock.blocked.push('海岸区画');returnToMoveCard('海岸区画');
  matchClock.blocked=[];returnToMoveCard('海岸区画','stale-pvp-contact');`);
 assert.equal(r('called'),0);
});

test('the main search button shows the real health cost without adding a step or taking an action',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+9000000;
 S.place='山岳区画';S.st=1;S.hp=12;S.enemy=false;S.bodyInjuries={};S.injuryUntil=gameNow()+60000;
 closeModal();var oldEnd=matchClock.sectionEndsAt;refresh();`);
 assert.equal(run("$('mainBtn').textContent"),'⌕ 探索 HP−6');
 assert.equal(run('S.st===1&&S.hp===12'),true);
 run('primary()');
 assert.equal(run('S.st'),0);assert.equal(run('S.hp'),6);
 assert.equal(run('S.busy'),true);
 assert.equal(run('matchClock.sectionEndsAt===oldEnd'),true);
 assert.equal(run("$('back').classList.contains('on')"),false);
});
test('search cue covers injury alone, stamina alone and a lethal tap; ordinary combat and expired injury stay unchanged',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+9000000;
 S.place='山岳区画';S.st=20;S.hp=12;S.enemy=false;S.bodyInjuries={};S.injuryUntil=gameNow()+60000;refresh();`);
 assert.equal(run("$('mainBtn').textContent"),'⌕ 探索 HP−4');
 run('S.injuryUntil=gameNow();refresh()');
 assert.equal(run("$('mainBtn').textContent"),'⌕ 探索');
 run('S.st=1;refresh()');
 assert.equal(run("$('mainBtn').textContent"),'⌕ 探索 HP−2');
 run("S.hp=2;refresh();var label=combatPrimaryAttackLabel(S,false,null).label;");
 assert.equal(run("$('mainBtn').textContent"),'⌕ 探索・脱落');
 assert.match(run('label'),/スタミナ不足でHPを2消費、この探索で脱落/);
 run("S.enemy=true;S.enemyKind='bird';refresh()");
 assert.equal(run("$('mainBtn').textContent"),'⚔ 攻撃');
 run('S.enemy=false;refresh();primary()');
 assert.equal(run('S.hp'),0);
 assert.equal(run("$('mainBtn').textContent"),'新しい演習を開始');
});

test('ordinary destinations show the exact nonlethal HP spend when the map updates, without adding an action',()=>{
 const {run}=harness();
 run(`var now=1000000;gameNow=()=>now;startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=now+60000;
 S.place='山岳区画';S.hp=12;S.st=1;matchClock.blocked=['工業区画'];matchClock.nextBlocked=[];
 showMap(false);var html=()=>$('modalBody').innerHTML;var oldKey=mapViewKey();var time=matchClock.sectionEndsAt;`);
 assert.match(run('html()'),/aria-label="海岸区画\s+へ移動、HP 4 消費"/);
 assert.match(run('html()'),/data-map-hp-cost>HP−4/);
 assert.doesNotMatch(run('html()'),/aria-label="工業区画[^"]*HP 4 消費|aria-label="山岳区画[^"]*HP 4 消費/);
 run('S.st=3;renderMatchStatus()');
 assert.equal(run('oldKey===mapViewKey()'),false);
 assert.match(run('html()'),/data-map-hp-cost>HP−2/);
 assert.doesNotMatch(run('html()'),/data-map-hp-cost>HP−4/);
 assert(run("S.hp===12&&S.st===3&&S.place==='山岳区画'&&matchClock.sectionEndsAt===time"));
 run("move('海岸区画')");
 assert(run("S.hp===10&&S.st===0&&S.place==='海岸区画'&&matchClock.sectionEndsAt===time"));
});

test('use the existing lethal confirmation and never render a health-spend cue on locked or free moves',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;S.place='山岳区画';S.st=1;S.hp=4;showMap(false);`);
 assert.match(run("$('modalBody').innerHTML"),/data-map-lethal/);
 assert.doesNotMatch(run("$('modalBody').innerHTML"),/data-map-hp-cost/);
 run(`S.hp=10;S.biteUntil=gameNow()+5000;showMap(false);`);
 assert.doesNotMatch(run("$('modalBody').innerHTML"),/data-map-hp-cost/);
 run(`S.biteUntil=0;S.st=12;showMap(false);`);
 assert.doesNotMatch(run("$('modalBody').innerHTML"),/data-map-hp-cost/);
});

function closingCraftMap(){
 const {run}=harness();
 run(`var now=1000000;gameNow=()=>now;startSelectedCharacter();matchClock.section=5;matchClock.sectionEndsAt=now+18000;
  S.place='山岳区画';S.hp=60;S.st=40;S.starterWeapon='practice_gauntlet';
  matchClock.nextBlocked=[S.place,'工業区画'];matchClock.blocked=Object.keys(regionStock).filter(a=>![S.place,'工業区画','海岸区画'].includes(a));
  // The random starting pack can already satisfy the medical stone's cell requirement.
  S.bag=[];syncInventory(S);setCraftTarget('medical_stone');openCraftTargetMap();chooseMapMaterial('cell');
  var html=()=>$('modalBody').innerHTML;
  var exit=()=>((html().match(/onclick="(moveFromCraftClosingMap\([^"]+\))"/)||[])[1]||'');`);
 return run;
}

test('a crafting map can leave the closing zone for its sole HP-free exit in one tap',()=>{
 const r=closingCraftMap();
 assert.match(r('html()'),/id="mapCraftSafeExit"[^>]*>海岸へ退避/);
 assert.doesNotMatch(r('html()'),/id="mapNextOpen"/);
 assert(r("!$('mapCraftHeaderReturn').hidden&&mapFocusedMaterial==='cell'"));
 const action=r('exit()');assert(action);
 r('var cost=movementCostBreakdown(S).staminaCost,token=S.actionToken;'+action+';'+action);
 assert(r("S.place==='海岸区画'&&S.hp===60&&S.st===40-cost&&S.actionToken===token&&!$('back').classList.contains('on')"));
});

test('the sole craft-map exit never spends HP or replays a stale destination',()=>{
 for(const edit of ["S.st=0","S.enemy=true","S.busy=true","S.actionToken++","S.locationVersion=(S.locationVersion||0)+1",
  "matchClock.blocked.push('海岸区画')","matchClock.nextBlocked=[]","matchClock.section++","mapOnlyNextOpen=true",
  "matchClock.nextBlocked.push('海岸区画')","matchClock.blocked=matchClock.blocked.filter(a=>a!=='森林区画')",
  "clearCraftTarget()","S.biteUntil=now+1000"]){
  const r=closingCraftMap(),action=r('exit()');assert(action);
  r(edit+";var snapshot=[S.place,S.hp,S.st].join(':');"+action);
  assert(r("[S.place,S.hp,S.st].join(':')===snapshot"),edit);
 }
});

test('the craft shortcut cannot spend HP if the move becomes more expensive on commit',()=>{
 const r=closingCraftMap(),action=r('exit()');assert(action);
 r(`var beforeAllow=allowMatchAction,n=0;allowMatchAction=(...args)=>{if(++n===2)S.st=0;return beforeAllow(...args)};`+action);
 assert(r("S.place==='山岳区画'&&S.hp===60&&S.st===0&&$('back').classList.contains('on')"));
});

test('equivalent recovery keeps pinned recipe ingredients while a separate tap still moves',()=>{
 const run=recoveryMoveScene();
 run("S.bag=[];syncInventory();receive('herb',1);receive('egg',1);S.craftTarget='healing_potion';move('海岸区画');");
 assert.equal(run("comPlan(S,'healing_potion').needed.herb"),1);
 assert.equal(run("moveRecoveryPrompt.choices[0].id"),'egg');
 run("var token=moveRecoveryPrompt.token;useMoveRecovery(token,0);useMoveRecovery(token,0);");
 assert.equal(run("S.place==='山岳区画'&&S.hp===14&&S.inventory.herb===1&&!S.inventory.egg"),true);
 run("move('海岸区画')");assert.equal(run("S.place==='海岸区画'&&S.hp===10"),true);
 const fallback=recoveryMoveScene();
 fallback("S.bag=[];syncInventory();receive('herb',1);S.craftTarget='healing_potion';move('海岸区画');");
 assert.equal(fallback("moveRecoveryPrompt.choices[0].id"),'herb');
 const different=recoveryMoveScene();
 different("S.bag=[];syncInventory();receive('herb',1);receive('ration',1);S.craftTarget='healing_potion';move('海岸区画');");
 assert.equal(different("moveRecoveryPrompt.choices[0].id"),'herb');
});

test('blocked map cards never advertise a move, and movement lock does not hide the current location',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+30000;
  S.place='山岳区画';matchClock.blocked=['工業区画'];matchClock.nextBlocked=['港湾区画'];showMap(false);`);
 const card=area=>run("$('modalBody').innerHTML").split('<button').find(x=>x.includes('aria-label="'+area+' '));
 assert.match(card('工業区画'),/disabled[^>]+aria-label="工業区画 封鎖中・移動不可"/);
 assert.match(card('山岳区画'),/disabled[^>]+aria-label="山岳区画 現在地"/);
 assert.match(card('港湾区画'),/aria-label="港湾区画 次に封鎖・移動可"/);
 run("S.biteUntil=gameNow()+2000;showMap(false)");
 assert.match(card('港湾区画'),/disabled[^>]+aria-label="港湾区画 次に封鎖・移動待ち"/);
 assert.match(card('山岳区画'),/aria-label="山岳区画 現在地"/);
 assert.match(card('工業区画'),/aria-label="工業区画 封鎖中・移動不可"/);
 run("S.biteUntil=0;matchClock.ended=true;showMap(false)");
 assert.match(card('海岸区画'),/disabled[^>]+aria-label="海岸区画 試合終了"/);
 assert.match(card('海岸区画'),/>移動不可</);
});

test('the direct crafting-map exit redraws an outdated stamina-only quote and spends the newly shown amount once',()=>{
 const r=closingCraftMap(),old=r('exit()');assert(old);
 r("var oldKey=mapViewKey();S.bodyInjuries={leg:{at:now-1}};var freshKey=mapViewKey();");
 assert.notEqual(r('oldKey'),r('freshKey'));
 r(old);
 assert(r("S.place==='山岳区画'&&S.st===40&&S.hp===60"));
 assert.match(r('html()'),/海岸区画へ退避。スタミナ 6 消費、HP消費なし/);
 const fresh=r('exit()');assert.notEqual(fresh,old);
 r(fresh+';'+fresh);
 assert(r("S.place==='海岸区画'&&S.st===34&&S.hp===60"));
});

test('a later cost change between quote validation and actual move still cannot spend a different amount',()=>{
 const r=closingCraftMap(),old=r('exit()');assert(old);
 r("var beforeAllow=allowMatchAction,n=0;allowMatchAction=(...args)=>{if(++n===2)S.bodyInjuries={leg:{at:now}};return beforeAllow(...args)};"+old);
 assert(r("S.place==='山岳区画'&&S.st===40&&S.hp===60"));
 assert.match(r('html()'),/海岸区画へ退避。スタミナ 6 消費/);
});

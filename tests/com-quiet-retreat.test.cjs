const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function setup(){
 const {run}=harness();run(`startSelectedCharacter();matchClock.section=4;matchClock.sectionEndsAt=gameNow()+50000;matchClock.competitive=true;matchClock.nextBlocked=[];
 var now=gameNow(), a=comActors[0],speaker=comActors[1],room='森林区画', loud='山岳区画', quiet='海岸区画';
 var closeExcept=(...areas)=>{matchClock.blocked=Object.keys(regionStock).filter(x=>![room,...areas].includes(x));};
 closeExcept(loud,quiet);
 Object.assign(a,{character:'bjorn',preferredWeaponType:'hammer',place:room,hp:50,st:80,equipment:{},equipmentAmmo:{},inventory:{},bag:[],visited:{},exhausted:{},dangerAreas:{},previousArea:null,moveDecisionReadyAt:0,leaveDanger:false});
 Object.assign(speaker,{place:loud,hp:50,equipment:{weapon:'practice_gun'}});
 var plan={id:null,missing:{},needed:{},crafts:[]};
 a.visited[quiet]=10; Math.random=()=>.1;
 var retreat=()=>comMove(a,now,'退避',plan,true);
 var emit=()=>emitCombatSound(speaker,'gun',now);
 `);return run;
}
test('fresh sound favors a quiet retreat without changing cost, visibility, or ordinary material routes',()=>{
 const normal=setup();normal('retreat()');assert.equal(normal('a.place'),normal('loud'));
 const heard=setup();heard('emit();retreat()');assert.equal(heard('a.place'),heard('quiet'));
 assert.equal(heard('a.st'),normal('a.st'));assert.equal(heard('a.opponent'),null);
 const ordinary=setup();ordinary("emit();comMove(a,now,'素材探し',plan)");assert.equal(ordinary('a.place'),ordinary('loud'));
});
test('stale, future and the sole remaining exit never keep COM in the danger zone',()=>{
 for(const action of ['emit();now+=12000','emit();now-=1','emit();closeExcept(loud)','emit();matchClock.nextBlocked=[quiet]','emit();a.dangerAreas[quiet]=now+5000']){
  const r=setup();r(action);assert(r('retreat()'),action);assert.equal(r('a.place'),r('loud'),action);
 }
 const r=setup();r('emit();matchClock.nextBlocked=[loud]');assert(r('retreat()'));assert.equal(r('a.place'),r('quiet'));
});

function encounter(weapon='strong_bow',ammo='arrows',reserve=2,wait=true){
 const r=setup();r(`a.equipment={weapon:'${weapon}'};a.equipmentAmmo={weapon:0};a.hp=actorMax(a,'hp');a.bag=[];syncInventory(a);
 S.place=a.place;S.hp=160;S.equipment={weapon:'practice_gauntlet'};a.moveDecisionReadyAt=now+${wait?500:0};
 ${reserve?`receive('${ammo}',${reserve},null,a);`:''}
 observeOpponent(a,S,now);var from=a.place,target=a.opponent.id;
 var before=evaluateCombat(a,S,now,'player'),change=handleComCombatDecision(a,S,now,'player');`);
 return r;
}
test('an open route on movement cooldown does not skip reload or erase a visible target',()=>{
 for(const [weapon,ammo,label] of [['strong_bow','arrows',/矢を装填/],['practice_gun','bullets',/銃弾を装填/]]){
  const r=encounter(weapon,ammo);
  assert.equal(r('before.action'),'retreat');assert.equal(r('before.ammoShort'),true);
  assert.equal(r('change'),true);assert.equal(r('a.equipmentAmmo.weapon'),2);assert.equal(r('a.inventory["'+ammo+'"]||0'),0);
  assert.equal(r('a.place===from&&a.opponent.id===target'),true);assert.equal(r('a.matchStats.retreats||0'),0);
  assert.equal(r('a.matchStats.reloads'),1);assert.equal(r('a.dangerAreas[from]||0'),0);
  assert.match(r('a.history.at(-1).text'),label);
 }
});
test('an available retreat takes priority; without supplies an unavailable retreat still allows fighting',()=>{
 const r=encounter('strong_bow','arrows',2,false);
 assert.equal(r('before.action'),'retreat');assert.equal(r('change'),true);assert(r('a.place!==from'));
 assert.equal(r('a.matchStats.retreats'),1);assert.equal(r('a.matchStats.reloads||0'),0);assert(r('a.dangerAreas[from]>now'));
 const n=encounter('strong_bow','arrows',0);
 assert.equal(n('change'),false);assert.equal(n('a.equipmentAmmo.weapon'),0);assert.equal(n('a.place===from&&a.opponent.id===target'),true);
});
test('a COM too weak to leave a drone recovers safely and can move on the next action',()=>{
 for(const id of [null,'stamina_soup']){
  const r=setup();r(`a.leaveDanger=true;a.hp=2;a.st=0;${id?`a.bodyInjuries={leg:{at:now,sourceId:'QA'}};receive('${id}',1,null,a);`:''}
    var before=a.place;
    var prepared=comContinueDroneRetreat(a,plan,now);
    var st=a.st,stillHere=a.place===before&&a.leaveDanger;
    var left=comContinueDroneRetreat(a,plan,now+3000);`);
  assert.equal(r('prepared&&stillHere&&left'),true);
  assert(r('st>3'));
  assert.equal(r('a.place===before'),false);
  assert(r('a.hp>0'));assert.equal(r('a.leaveDanger'),false);
  assert.equal(r('a.matchStats.moves'),1);
  if(id)assert.equal(r(`a.inventory['${id}']||0`),0);
 }
});
test('drone retreat waits out movement lock without spending a supply and ends if all exits close',()=>{
 const r=setup();r("a.leaveDanger=true;a.biteUntil=now+3000;receive('stamina_soup',1,null,a);");
 assert(r('comContinueDroneRetreat(a,plan,now)'));
 assert.equal(r('a.inventory.stamina_soup'),1);
 assert.equal(r('a.place'),r('room'));
 assert(r('comContinueDroneRetreat(a,plan,now+4000)'));
 assert.notEqual(r('a.place'),r('room'));
 const n=setup();n('closeExcept();a.leaveDanger=true');
 assert.equal(n('comContinueDroneRetreat(a,plan,now)'),false);
 assert.equal(n('a.leaveDanger'),false);
});

test('closing area: COM restores only enough to enable departure, then spends a separate turn on movement',()=>{
 for(const item of ['stamina_soup','healing_potion']){
  const r=setup();r(`matchClock.nextBlocked=[room];matchClock.sectionEndsAt=now+9000;
   a.st=0;a.hp=2;a.bodyInjuries={leg:{at:now,sourceId:'QA'}};receive('${item}',1,null,a);var before=a.place;stepCom(a,now);
   var prepared=a.place===before&&a.hp>0&&(a.inventory['${item}']||0)===0&&!a.matchStats.moves;
   var message=a.history.at(-1).text;stepCom(a,now+1800);`);
  assert(r('prepared'));assert.match(r('message'),/封鎖前の退避準備/);assert(r('a.place!==before&&a.hp>0'));
  assert.equal(r('a.matchStats.moves'),1);
 }
});
test('closure preparation conserves items without a reachable safe route or time to move',()=>{
 for(const blocked of ['closeExcept()','a.moveDecisionReadyAt=now+10000','a.biteUntil=now+10000','a.hp=30','a.opponent={id:"probe"}','a.damageNotice={area:a.place,at:now}']){
  const r=setup();r(`matchClock.nextBlocked=[room];matchClock.sectionEndsAt=now+9000;a.hp=2;a.st=0;
   receive('stamina_soup',1,null,a);${blocked};var tried=comPrepareClosureEscape(a,now);`);
  assert.equal(r('tried'),false,blocked);assert.equal(r('a.inventory.stamina_soup'),1);assert.equal(r('a.place'),r('room'));
 }
});

test('closing-zone and drone retreats prefer a quiet safe exit without blocking the only route',()=>{
 for(const kind of ['closure','drone'])for(const reason of ['fresh','stale','only','knownDanger','normal']){
  const r=setup();
  r(`var initial=a.st; ${reason!=='normal'?'emit();':''}
   ${reason==='stale'?'now+=12000;':reason==='only'?'closeExcept(loud);':reason==='knownDanger'?'a.dangerAreas[quiet]=now+12000;':''}
   var cost=movementStaminaCost(a,now);`);
  if(kind==='closure')r("matchClock.nextBlocked=[room];matchClock.sectionEndsAt=now+9000;stepCom(a,now)");
  else r('a.leaveDanger=true;comContinueDroneRetreat(a,plan,now)');
  assert.equal(r('a.place'),r(reason==='fresh'?'quiet':'loud'),kind+': '+reason);
  assert.equal(r('initial-a.st'),r('cost'));
  assert.equal(r('a.opponent'),null);
  assert.equal(r('a.history.at(-1).text.includes("直前に音を聞いた区画は避けた")'),reason==='fresh');
 }
});

test('stranded COM with no items can spend one stamina-rest action, then leave before closure',()=>{
 for(const injured of [false,true]){
  const r=setup();r(`matchClock.nextBlocked=[room];matchClock.sectionEndsAt=now+9000;
   a.st=0;a.hp=${injured?2:1};a.bag=[];syncInventory(a);
   if(${injured})a.bodyInjuries={leg:{at:now,sourceId:'QA'}};
   var cost=movementStaminaCost(a,now),start=a.hp;stepCom(a,now);
   var rested=a.st,here=a.place,stillHp=a.hp,message=a.history.at(-1).text,movesAtRest=a.matchStats.moves||0;
   stepCom(a,now+COM_ACTION_MS);`);
  assert.equal(r('rested'),r('restRecoveryRate(a)'));assert.equal(r('here'),r('room'));
  assert.equal(r('stillHp'),r('start'));assert.equal(r('movesAtRest'),0);
  assert.match(r('message'),/封鎖前の退避準備：スタミナを回復/);
  assert(r('a.place!==room&&a.hp===start-Math.max(0,cost-rested)&&a.hp>0'));
  assert.equal(r('a.matchStats.moves'),1);
 }
});
test('no stamina rest is chosen if one action cannot secure a legal escape',()=>{
 for(const cond of ['closeExcept()','matchClock.sectionEndsAt=now+COM_ACTION_MS','a.damageNotice={area:a.place,at:now}',
  'a.bodyInjuries={leg:{at:now,sourceId:"QA"}}','a.moveDecisionReadyAt=now+4000','a.frozenUntil=now+5000']){
  const r=setup();r(`matchClock.nextBlocked=[room];matchClock.sectionEndsAt=now+9000;a.st=0;a.hp=1;a.bag=[];syncInventory(a);${cond};`);
  assert.equal(r('comPrepareClosureEscape(a,now)'),false,cond);
  assert.equal(r('a.st'),0);
 }
});

test('closure preparation uses the smaller of two equally safe stamina supplies without combining actions',()=>{
 const r=setup();
 r(`a.character='hayate';a.breezeStacks=2;a.breezeUntil=now+500;a.bodyInjuries={leg:{at:now,sourceId:'QA'}};
 a.st=0;a.hp=2;matchClock.nextBlocked=[room];matchClock.sectionEndsAt=now+9000;
 var weak='drink',strong='stamina_soup',before=a.place;
 receive(weak,1,null,a);receive(strong,1,null,a);
 var next=now+COM_ACTION_MS,cost=movementStaminaCost(a,next),cheap=recoveryAmount(a,weak),expensive=recoveryAmount(a,strong);
 stepCom(a,now);
 var label=a.history.at(-1).text;`);
 assert(r('cost>movementStaminaCost(a,now)&&cheap>=cost&&expensive>cheap'));
 assert(r('a.place===before&&a.hp===2&&a.st===cheap'));
 assert(r('!a.inventory[weak]&&a.inventory[strong]===1&&!a.matchStats.moves'));
 assert.match(r('label'),/封鎖前の退避準備/);
 r('stepCom(a,next)');
 assert(r('a.place!==before&&a.hp===2&&a.st===cheap-cost&&a.inventory[strong]===1'));
 assert.equal(r('a.matchStats.moves'),1);
});


test('drone escape preserves the large stamina supply for later but still needs two actions',()=>{
 for(const injured of [false,true]){
  const r=setup();
  r(`a.leaveDanger=true;a.hp=2;a.st=0;receive('drink',1,null,a);receive('stamina_soup',1,null,a);
    if(${injured})a.bodyInjuries={leg:{at:now,sourceId:'QA'}};
    var next=now+COM_ACTION_MS,cost=movementStaminaCost(a,next),initial=a.place,small=recoveryAmount(a,'drink');
    var prepared=comContinueDroneRetreat(a,plan,now);`);
  assert(r('prepared&&a.hp===2&&a.place===initial&&a.leaveDanger&&!a.matchStats.moves'));
  assert(r('small>=cost'));
  assert.equal(r('a.st'),r(injured?'small':'restRecoveryRate(a)'));
  assert.equal(r('a.inventory.drink||0'),Number(!injured));
  assert.equal(r('a.matchStats.recoveryItems||0'),Number(injured));
  r('comContinueDroneRetreat(a,plan,next)');
  assert(r('a.place!==initial&&a.hp===2&&!a.leaveDanger&&a.matchStats.moves===1'));
  assert.equal(r('a.st'),r((injured?'small':'restRecoveryRate(a)')+'-cost'));
  assert.equal(r('a.inventory.stamina_soup'),1);
 }
});
test('drone escape respects stamina cooldown and does not use the same turn to move',()=>{
 const r=setup();r(`a.leaveDanger=true;a.hp=2;a.st=0;a.recoveryReadyAt.stamina=now+3000;
  receive('drink',1,null,a);receive('stamina_soup',1,null,a);var from=a.place;
  comContinueDroneRetreat(a,plan,now);`);
 assert(r('a.inventory.drink===1&&a.inventory.stamina_soup===1&&a.place===from&&!a.matchStats.moves&&!a.matchStats.recoveryItems'));
});

test('under fire, the cheaper sufficient drink prepares one later retreat, even with an injured leg or expiring breeze',()=>{
 for(const mode of ['normal','leg','breeze','both']){
  const r=setup();
  r(`a.hp=35;a.st=0;
     if(${JSON.stringify(mode)}==='leg'||${JSON.stringify(mode)}==='both')a.bodyInjuries={leg:{at:now,sourceId:'QA'}};
     if(${JSON.stringify(mode)}==='breeze'||${JSON.stringify(mode)}==='both'){a.character='hayate';a.breezeStacks=2;a.breezeUntil=now+300;}
     receive('drink',1,null,a);receive('stamina_soup',1,null,a);
     a.damageNotice={area:a.place,at:now};var hp=a.hp,from=a.place,next=now+COM_ACTION_MS+actionDelayMs(a,now),cost=movementStaminaCost(a,next);
     var first=comLeaveUnderFire(a,plan,now);`);
  assert(r('first&&a.place===from&&a.hp===hp&&!a.matchStats.moves&&!a.matchStats.retreats'),mode);
  assert(r('a.st===recoveryAmount(a,"drink")&&a.inventory.stamina_soup===1&&!a.inventory.drink&&a.matchStats.recoveryItems===1'),mode);
  r('comLeaveUnderFire(a,plan,next)');
  assert(r('a.place!==from&&a.hp===hp&&a.st===recoveryAmount(a,"drink")-cost&&a.inventory.stamina_soup===1&&a.matchStats.moves===1&&a.matchStats.retreats===1'),mode);
 }
});
test('under-fire supply selection keeps HP priority, ST cooldown, and the old choice if escape is not imminent',()=>{
 for(const [change,expected] of [
  ["receive('fried_garlic',1,null,a)",'fried_garlic'],
  ['a.moveDecisionReadyAt=now+10000','stamina_soup'],
  ['a.recoveryReadyAt.stamina=now+4000',null],
  ['takeFromBag("drink",1,a)','stamina_soup']
 ]){
  const r=setup();
  r(`a.hp=30;a.st=0;receive('drink',1,null,a);receive('stamina_soup',1,null,a);
     a.damageNotice={area:a.place,at:now};${change};var old={...a.inventory};comLeaveUnderFire(a,plan,now);
     var consumed=['fried_garlic','drink','stamina_soup'].find(id=>(old[id]||0)>(a.inventory[id]||0))??null;`);
  assert.equal(r('consumed'),expected,change);
  if(expected)assert.equal(r('a.matchStats.moves||0'),0,change);
 }
});

test('a denied movement leaves COM treatment uninterrupted; actual movement cancels it and pays once',()=>{
 for(const mode of ['no exit','remembered danger','materials absent','live exit']){
  const r=setup();
  r(`a.bodyInjuries={leg:{at:now}};beginBodyTreatment(a,'leg',now);
     var before=a.bodyTreatment,oldHp=a.hp,oldSt=a.st,cost=movementStaminaCost(a,now),moves=a.matchStats.moves||0;
     ${mode==='no exit'?"matchClock.nextBlocked=[loud,quiet];":
       mode==='remembered danger'?"a.dangerAreas[loud]=a.dangerAreas[quiet]=now+30000;":
       mode==='materials absent'?"plan.missing={unavailable_test_material:1};":''}
     var moved=comMove(a,now+1000,'目標へ移動',plan);`);
  const expected=mode==='live exit';
  assert.equal(r('moved'),expected,mode);
  assert.equal(r('a.matchStats.moves||0'),r('moves')+Number(expected),mode);
  assert.equal(r('a.hp'),r('oldHp'),mode);
  assert.equal(r('a.st'),r('oldSt')-(expected?r('cost'):0),mode);
  assert.equal(r('a.bodyTreatment===before'),!expected,mode);
  assert.equal(r('updateBodyTreatment(a,before.dueAt)'),!expected,mode);
  assert.equal(r('hasBodyInjury(a,"leg")'),expected,mode);
 }
});

function healEscapeScene(variant=''){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=4;matchClock.sectionEndsAt=gameNow()+50000;
 matchClock.competitive=true;matchClock.nextBlocked=[];matchClock.blocked=[];
 var a=comActors[0],now=gameNow(),room='森林区画';
 Object.assign(a,{character:'bjorn',level:3,st:90,hp:5,place:room,inventory:{},bag:[],equipment:{weapon:'practice_hammer'},equipmentAmmo:{},equipmentEffects:{},bodyInjuries:{},recoveryReadyAt:{},moveDecisionReadyAt:0,characterSkillReadyAt:now+50000});
 Object.assign(S,{character:'kaito',place:room,hp:145,level:15,equipment:{weapon:'super_wild_hammer'},equipmentAmmo:{},equipmentEffects:{},bodyInjuries:{}});
 var enemyHP=S.hp;observeOpponent(a,S,now);receive('ration',2,null,a);
 a.damageNotice={area:room,at:now};a.observedOpponents={[S.id]:{at:now,weapon:S.equipment.weapon,level:S.level,defense:totalStat('defense',a,now),body:a.equipment.body,head:a.equipment.head,damage:70}};
 `+variant+`;Math.random=()=>.5;var baseHp=a.hp,baseSt=a.st,heal=usableCombatRecovery(a,now),decision=evaluateCombat(a,S,now,'player');`);
 return run;
}
test('under observed fire, COM spends a single move instead of a dose too small to survive the next hit',()=>{
 const r=healEscapeScene();
 assert(r('decision.action==="retreat"&&baseHp+heal.heal<=decision.incoming'));
 r("var ok=handleComCombatDecision(a,S,now,'player')");
 assert(r('ok&&a.hp===baseHp&&a.place!==room&&a.st<baseSt&&(a.inventory.ration||0)===2&&S.hp===enemyHP'));
 assert(r('a.matchStats.moves===1&&a.matchStats.retreats===1&&(a.matchStats.pvpAttacks||0)===0'));
 assert(r('a.lastDecision.action==="retreat"&&a.dangerAreas[room]>now'));
});
test('stale damage, lethal move, no exit, movement lock and effective recovery retain the single heal action',()=>{
 for(const code of [
  'a.damageNotice.at=now-8001','delete a.observedOpponents[S.id]','a.observedOpponents[S.id].at=now-1','a.st=0','matchClock.blocked=Object.keys(regionStock).filter(x=>x!==room)',
  'a.biteUntil=now+5000','a.moveDecisionReadyAt=now+5000','receive("steak",1,null,a)'
 ]){
  const r=healEscapeScene(code);r("var ok=handleComCombatDecision(a,S,now,'player')");
  assert(r('ok&&a.hp>baseHp&&a.place===room&&a.st===baseSt&&S.hp===enemyHP'),code);
  assert(r('!(a.matchStats.moves||0)&&!(a.matchStats.retreats||0)&&!(a.dangerAreas?.[room]>now)'),code);
  assert(r('(a.recoveryReadyAt.hp||0)>now'),code);
 }
});
test('under a recent observed lethal hit, COM can spend survivable HP on a safe exit rather than waste a small heal',()=>{
 for(let st=0;st<=5;st++)for(const gear of ['practice_hammer','practice_bow'])for(const threat of [52,70,90]){
  const r=healEscapeScene(`a.st=${st};S.equipment.weapon='${gear}';a.observedOpponents[S.id].weapon='${gear}';a.observedOpponents[S.id].damage=${threat}`);
  const expected=st>0;
  assert(r('decision.action==="retreat"&&baseHp+heal.heal<=decision.incoming'));
  r("var paid=movementCostBreakdown(a,now),ok=handleComCombatDecision(a,S,now,'player')");
  assert(r('ok'));
  if(expected){
   assert(r('a.hp===baseHp-paid.hpCost&&a.place!==room&&a.st===0&&(a.inventory.ration||0)===2&&S.hp===enemyHP'));
   assert(r('a.matchStats.moves===1&&a.matchStats.retreats===1&&!(a.matchStats.recoveryItems||0)&&!(a.matchStats.pvpAttacks||0)'));
  }else assert(r('a.place===room&&a.inventory.ration===1&&a.matchStats.recoveryItems===1&&!(a.matchStats.moves||0)'));
 }
});
test('HP-funded withdrawal does not move into known danger or a closing route, or after the observed hit goes stale',()=>{
 for(const condition of [
  "for(const area of Object.keys(regionStock))if(area!==room)a.dangerAreas[area]=now+5000",
  "matchClock.nextBlocked=Object.keys(regionStock).filter(area=>area!==room)",
  'a.damageNotice.at=now-8001',
  'a.moveDecisionReadyAt=now+1000',
  'receive("steak",1,null,a)'
 ]){
  const r=healEscapeScene("a.st=2;a.dangerAreas={};"+condition);
  r("var ok=handleComCombatDecision(a,S,now,'player')");
  assert(r('ok&&a.place===room&&a.matchStats.recoveryItems===1&&!(a.matchStats.moves||0)&&!(a.matchStats.pvpAttacks||0)'),condition);
 }
});

test('COM retreat and closure preserve a large HP supply when a ration can fund the next move',()=>{
 for(const kind of ['drone','closure']){
  const r=setup();
  r(`a.hp=2;a.st=0;a.bodyInjuries={leg:{at:now,sourceId:'QA'}};
  receive('ration',1,null,a);receive('steak',1,null,a);
  var before=a.place,cost=movementStaminaCost(a,now+1800),small=recoveryAmount(a,'ration'),
  preferred=comSelectRecovery(a,'hp',now,true).id;
  var retreating=()=>comContinueDroneRetreat(a,plan,now);
  ${kind==='drone'?"a.leaveDanger=true;retreating();":"matchClock.nextBlocked=[room];matchClock.sectionEndsAt=now+9000;stepCom(a,now);"}
  var prepared=a.place===before&&a.hp===2+small&&a.inventory.steak===1&&!a.inventory.ration&&!a.matchStats.moves&&a.matchStats.recoveryItems===1;
  ${kind==='drone'?"now+=1800;retreating();":"stepCom(a,now+1800);"}`);
  assert.equal(r('preferred'),'steak');
  assert(r('prepared'),kind);
  assert(r('a.place!==before&&a.hp===2+small-cost&&a.hp>0&&a.inventory.steak===1&&a.matchStats.moves===1&&a.matchStats.recoveryItems===1'),kind);
 }
});
test('strictly survivable HP recovery keeps cooldown and requires more than the exact lethal amount',()=>{
 const r=setup();
 r(`a.hp=2;a.st=0;receive('ration',1,null,a);receive('steak',1,null,a);var small=recoveryAmount(a,'ration');`);
 assert.equal(r('comExitHpSupply(a,now,small+1,false)?.id'),'ration');
 assert.equal(r('comExitHpSupply(a,now,small+2,false)?.id'),'steak');
 assert.equal(r('comExitHpSupply(a,now,actorMax(a,"hp"),true)'),null);
 assert.equal(r('comExitHpSupply(a,now,1,true)'),null);
 r('a.recoveryReadyAt.hp=now+1');
 assert.equal(r('comExitHpSupply(a,now,small+1,true)'),null);
 r('a.recoveryReadyAt.hp=now;a.frozenUntil=now+1');
 assert.equal(r('comExitHpSupply(a,now,small+1,true)'),null);
});

test('drone retreat recovers stamina without spending a drink when movement is still locked',()=>{
 for(const lock of ['biteUntil','moveDecisionReadyAt']){
  const r=setup();
  r(`a.hp=2;a.st=0;a.leaveDanger=true;a.${lock}=now+2500;receive('drink',1,null,a);
    var from=a.place, next=now+3000, cost=movementStaminaCost(a,next);
    var first=comContinueDroneRetreat(a,plan,now);`);
  assert(r('first&&a.place===from&&a.st===cost&&a.inventory.drink===1&&!a.matchStats.recoveryItems&&!a.matchStats.moves'),lock);
  r('comContinueDroneRetreat(a,plan,next)');
  assert(r('a.place!==from&&a.hp===2&&a.st===0&&a.inventory.drink===1&&a.matchStats.moves===1'),lock);
 }
});
test('a locked drone retreat still drinks if catching breath would not cover the actual departure cost',()=>{
 const r=setup();
 r(`a.hp=2;a.st=0;a.leaveDanger=true;a.biteUntil=now+2500;a.character='hayate';
   a.bodyInjuries={leg:{at:now,sourceId:'QA'}};a.breezeStacks=2;a.breezeUntil=now+1800;
   receive('drink',1,null,a);var from=a.place, nowCost=movementStaminaCost(a,now), nextCost=movementStaminaCost(a,now+2500);
   comContinueDroneRetreat(a,plan,now);`);
 assert(r('nowCost<=restRecoveryRate(a)&&nextCost>restRecoveryRate(a)'));
 assert(r('a.place===from&&!a.matchStats.moves&&a.matchStats.recoveryItems===1&&!a.inventory.drink'));
});

test('under fire, an unavoidable short wait can cover the exit with a breath instead of a drink',()=>{
 for(const lock of ['moveDecisionReadyAt']){
  const r=setup();
  r(`a.hp=35;a.st=0;a.${lock}=now+2500;receive('drink',1,null,a);
    a.damageNotice={area:a.place,at:now};var from=a.place, next=now+3000, cost=movementStaminaCost(a,next);
    var first=comLeaveUnderFire(a,plan,now);`);
  assert(r('first&&a.place===from&&a.st===cost&&a.inventory.drink===1&&!a.matchStats.recoveryItems&&!a.matchStats.moves'),lock);
  r('comLeaveUnderFire(a,plan,next)');
  assert(r('a.place!==from&&a.hp===35&&a.st===0&&a.inventory.drink===1&&a.matchStats.moves===1&&a.matchStats.retreats===1'),lock);
 }
});
test('under fire and locked, still use one drink if a breath will not cover the true post-breeze move',()=>{
 const r=setup();
 r(`a.hp=35;a.st=0;a.moveDecisionReadyAt=now+2500;a.character='hayate';
    a.bodyInjuries={leg:{at:now,sourceId:'QA'}};a.breezeStacks=2;a.breezeUntil=now+1800;
    receive('drink',1,null,a);a.damageNotice={area:a.place,at:now};var from=a.place,leadCost=movementStaminaCost(a,now+2500);
    var first=comLeaveUnderFire(a,plan,now);`);
 assert(r('leadCost>restRecoveryRate(a)&&first&&a.place===from&&!a.matchStats.moves&&a.matchStats.recoveryItems===1&&!a.inventory.drink'));
});

test('COM anticipates losing the breeze discount while waiting to leave a closing area',()=>{
 for(const phase of ['expires','still active','deadline','can move now']){
  const r=setup();
  r(`a.character='hayate';a.hp=2;a.st=3;a.bodyInjuries={leg:{at:now,sourceId:'QA'}};
   a.breezeStacks=2;a.breezeUntil=now+${phase==='still active'?8000:1800};a.moveDecisionReadyAt=now+${phase==='can move now'?0:3500};
   matchClock.nextBlocked=[room];matchClock.sectionEndsAt=now+${phase==='deadline'?3500:9000};
   receive('drink',1,null,a);var from=a.place,dep=now+3500,need=movementStaminaCost(a,dep);
   var immediatelySafe=a.hp>movementCostBreakdown(a,now).hpCost;
   var actual=comMove(a,now,'退避',plan,true);
   var prep=!actual&&comPrepareClosureEscape(a,now);`);
  assert(r('immediatelySafe'),phase);
  if(phase==='expires'){
   assert(r('prep&&a.place===from&&a.hp===2&&a.st>=need&&a.inventory.drink===1&&!a.matchStats.recoveryItems&&!a.matchStats.moves'));
   r("comMove(a,dep,'退避',plan,true)");
   assert(r('a.place!==from&&a.hp===2&&a.matchStats.moves===1&&a.inventory.drink===1'));
  }else{
   assert(!r('prep'),phase);
   assert.equal(r('actual'),phase==='can move now',phase);
   assert.equal(r('a.inventory.drink'),1,phase);
  }
 }
});
test('if one breath is not enough for a forced wait, COM takes one recovery and leaves later',()=>{
 const r=setup();
 r(`a.character='hayate';a.hp=2;a.st=0;a.bodyInjuries={leg:{at:now,sourceId:'QA'}};a.breezeStacks=2;a.breezeUntil=now+1800;
   a.moveDecisionReadyAt=now+3500;matchClock.nextBlocked=[room];matchClock.sectionEndsAt=now+9000;
   receive('drink',1,null,a);var from=a.place;
   var oldRest=restRecoveryRate;restRecoveryRate=()=>1;
   var prep=comPrepareClosureEscape(a,now);restRecoveryRate=oldRest;`);
 assert(r('prep&&a.place===from&&a.hp===2&&!a.inventory.drink&&a.matchStats.recoveryItems===1&&!a.matchStats.moves'));
 r("comMove(a,now+3500,'退避',plan,true)");
 assert(r('a.place!==from&&a.hp===2&&a.matchStats.recoveryItems===1&&a.matchStats.moves===1'));
});

test('a trapped COM uses the smallest heal that survives an observed hit instead of a ration that cannot',()=>{
 for(const [mode,patch,expected] of [
  ['locked','a.biteUntil=now+5000','steak'],
  ['no exit','matchClock.blocked=Object.keys(regionStock).filter(x=>x!==room)','steak'],
  ['can leave','','move'],
  ['stale','a.damageNotice.at=now-8001','ration'],
  ['none suffice','a.biteUntil=now+5000;a.observedOpponents[S.id].damage=180','ration'],
  ['small suffices','a.biteUntil=now+5000;a.observedOpponents[S.id].damage=125','ration']
 ]){
  const r=healEscapeScene(`a.hp=actorMax(a,'hp')-40;receive('steak',1,null,a);
   a.observedOpponents[S.id].damage=145;`+patch);
  assert.equal(r('heal.id'),'ration',mode);
  r("var ok=handleComCombatDecision(a,S,now,'player')");
  assert(r('ok&&S.hp===enemyHP&&!(a.matchStats.pvpAttacks||0)'),mode);
  if(expected==='move'){
   assert(r('a.place!==room&&a.hp===baseHp&&a.matchStats.moves===1&&!(a.matchStats.recoveryItems||0)&&a.inventory.steak===1&&a.inventory.ration===2'),mode);
  }else{
   assert(r('a.place===room&&a.st===baseSt&&a.matchStats.recoveryItems===1&&!(a.matchStats.moves||0)&&!(a.matchStats.retreats||0)'),mode);
   assert.equal(r('a.inventory.steak||0'),expected==='steak'?0:1,mode);
   assert.equal(r('a.inventory.ration||0'),expected==='steak'?2:1,mode);
   assert.equal(r('a.hp'),r(expected==='steak'?"actorMax(a,'hp')":'baseHp+20'),mode);
  }
 }
});

test('trapped COM will take a single survivable heal even when its usual safety margin does not fit',()=>{
 for(const [delta,expected] of [[-1,'steak'],[0,'ration'],[1,'ration']]){
  const r=healEscapeScene(`a.hp=actorMax(a,'hp')-40;receive('steak',1,null,a);a.biteUntil=now+5000;
   a.observedOpponents[S.id].damage=actorMax(a,'hp')+(${delta});`);
  assert.equal(r('heal.id'),'ration');
  assert(r('decision.action==="retreat"&&baseHp+heal.heal<=decision.incoming'));
  assert.equal(r('decision.incoming-actorMax(a,"hp")'),delta);
  assert(r('handleComCombatDecision(a,S,now,"player")'));
  assert(r('a.place===room&&a.st===baseSt&&S.hp===enemyHP&&a.matchStats.recoveryItems===1&&!(a.matchStats.moves||0)&&!(a.matchStats.pvpAttacks||0)'));
  assert.equal(r('a.inventory.steak||0'),expected==='steak'?0:1);
  assert.equal(r('a.hp'),r(expected==='steak'?'actorMax(a,"hp")':'baseHp+20'));
 }
});

test('a visible move cooldown prompts a cheap drink before the movement discount expires',()=>{
 const r=setup();
 r(`a.character='hayate';a.breezeStacks=2;a.breezeUntil=now+300;a.hp=35;
    a.moveDecisionReadyAt=now+COM_ACTION_MS;a.damageNotice={area:a.place,at:now};
    var next=now+COM_ACTION_MS,from=a.place,ahead=movementStaminaCost(a,next);
    a.st=movementStaminaCost(a,now);var beforeSt=a.st;
    receive('drink',1,null,a);receive('stamina_soup',1,null,a);
    var first=comLeaveUnderFire(a,plan,now);`);
 assert(r('ahead>beforeSt&&first&&a.place===from'));
 assert(r('!a.inventory.drink&&a.inventory.stamina_soup===1&&a.matchStats.recoveryItems===1'));
 assert(r('!a.matchStats.retreats&&!a.matchStats.moves&&a.hp===35'));
 r('comLeaveUnderFire(a,plan,next)');
 assert(r('a.place!==from&&a.hp===35&&a.matchStats.moves===1&&a.matchStats.retreats===1'));
 assert(r('a.inventory.stamina_soup===1&&a.matchStats.recoveryItems===1'));
});

test('recent gunfire breaks only a true tie between normal equipment-material routes',()=>{
 const run=setup();
 const gather=`regionStock[loud]={wood:3,water:3};regionStock[quiet]={wood:3,water:3};
  a.visited={};plan={id:'strong_bow',missing:{wood:1},needed:{wood:1},crafts:[]};
  var st=a.st,hp=a.hp,cost=movementStaminaCost(a,now);
  var travel=()=>comMove(a,now,'不足素材を求めて移動',plan);`;
 const quietFirst=run('Object.keys(regionStock).indexOf(quiet)<Object.keys(regionStock).indexOf(loud)');
 const fixed=quietFirst?.9:.1;
 const cases=[
  ['fresh','emit()','quiet'],
  ['no clue','','loud'],
  ['noisy, not gunfire',"emitCombatSound(speaker,'fist',now,()=>0)",'loud'],
  ['stale','emit();now+=12000','loud'],
  ['future','emit();now--','loud'],
  ['better material source','emit();regionStock[loud].wood++','loud'],
  ['only needed source','emit();delete regionStock[quiet].wood','loud'],
  ['only safe source','emit();a.dangerAreas[quiet]=now+2000','loud'],
  ['closing quiet route','emit();matchClock.nextBlocked=[quiet]','loud'],
  ['medical plan','emit();plan.recovery=true','loud'],
  ['hunting plan','emit();plan.hunting=true;plan.huntAreas=[loud,quiet]','loud'],
  ['ammo plan','emit();plan.ammunition=true','loud']
 ];
 for(const [name,action,dest] of cases){
  const r=setup();r(gather+`Math.random=()=>${fixed};${action};`);
  assert(r('travel()'),name);
  assert.equal(r('a.place'),r(dest),name);
  assert(r('a.st===st-cost&&a.hp===hp&&a.opponent===null&&a.matchStats.moves===1&&!(a.matchStats.recoveryItems||0)'),name);
  assert.equal(r("a.history.at(-1).text.includes('銃声が聞こえた区画を避ける')"),name==='fresh',name);
 }
});

test('a recently hit COM can spend a bite-locked action resting, then leave on a later tick without using a drink',()=>{
 const r=setup();
 r(`a.hp=2;a.st=0;a.biteUntil=now+1700;a.damageNotice={area:a.place,at:now};
 receive('drink',1,null,a);var start=a.place;var prep=comLeaveUnderFire(a,plan,now);
 var rested=a.st,expected=restRecoveryRate(a);var mid=a.history.at(-1)?.text;`);
 assert(r('prep&&a.place===start&&a.hp===2&&rested===expected&&a.inventory.drink===1&&!a.matchStats.moves&&!a.matchStats.recoveryItems'));
 assert.match(r('mid'),/移動制限中：息を整え/);
 r('var tick=now+2*COM_ACTION_MS,cost=movementStaminaCost(a,tick);var departed=comLeaveUnderFire(a,plan,tick)');
 assert(r('departed&&a.place!==start&&a.hp===2&&a.st===rested-cost&&a.matchStats.moves===1&&a.matchStats.retreats===1'));
});
test('the bite plan consumes one modest drink only if rest cannot secure the paid move',()=>{
 const r=setup();r(`a.hp=1;a.st=0;a.biteUntil=now+1700;a.damageNotice={area:a.place,at:now};
 a.bodyInjuries={leg:{at:now,sourceId:'QA'}};
 receive('stamina_soup',1,null,a);receive('drink',1,null,a);var from=a.place;
 var cost=movementStaminaCost(a,now+2000),prep=comLeaveUnderFire(a,plan,now);`);
 assert(r('cost>restRecoveryRate(a)&&prep&&a.place===from&&a.hp===1&&!a.matchStats.moves'));
 assert(r('!a.inventory.drink&&a.inventory.stamina_soup===1&&a.matchStats.recoveryItems===1'));
 r('comLeaveUnderFire(a,plan,now+2000)');
 assert(r('a.place!==from&&a.hp===1&&a.matchStats.moves===1&&a.matchStats.recoveryItems===1'));
});
test('an impossible deadline, a known fight, stale damage or no legal route never spends a supply while bitten',()=>{
 for(const mut of ['closeExcept()','matchClock.sectionEndsAt=now+1950','a.opponent={id:"test"}','a.enemy={kind:"small"}',
   'a.frozenUntil=now+600','a.damageNotice.at=now-8100','a.moveDecisionReadyAt=now+5000','a.st=60']){
  const r=setup();r(`a.hp=1;a.st=0;a.biteUntil=now+1700;a.damageNotice={area:a.place,at:now};
  a.bodyInjuries={leg:{at:now,sourceId:'QA'}}; receive('drink',1,null,a);${mut}; var did=comLeaveUnderFire(a,plan,now)`);
  assert(r('!did&&a.inventory.drink===1&&a.place===room&&!a.matchStats.moves&&!a.matchStats.recoveryItems'),mut);
 }
});

test('a temporary movement discount cannot make a locked drone retreat look safe after it expires',()=>{
 for(const [lock,endsEarly] of [['biteUntil',true],['moveDecisionReadyAt',true],['biteUntil',false]]){
  const r=setup();
  r(`a.character='hayate';a.leaveDanger=true;a.${lock}=now+2500;
    a.bodyInjuries={leg:{at:now,sourceId:'QA'}};a.breezeStacks=2;a.breezeUntil=now+${endsEarly?1800:4500};
    receive('drink',1,null,a);receive('stamina_soup',1,null,a);
    var before=a.place,oldCost=movementStaminaCost(a,now),next=now+3000;
    var nextCost=movementStaminaCost(a,next),drink=recoveryAmount(a,'drink');
    a.st=0;a.hp=oldCost+1;var hp=a.hp, clock=matchClock.sectionEndsAt;
    var prepared=comContinueDroneRetreat(a,plan,now);`);
  assert(r('prepared&&a.place===before&&a.hp===hp&&a.leaveDanger&&!a.matchStats.moves&&matchClock.sectionEndsAt===clock'),lock);
  if(endsEarly){
   assert(r('oldCost<hp&&hp<=nextCost'),lock);
   assert(r('a.st===drink&&a.matchStats.recoveryItems===1&&!a.inventory.drink&&a.inventory.stamina_soup===1'),lock);
  }else assert(r('a.st===0&&!a.matchStats.recoveryItems&&a.inventory.drink===1&&a.inventory.stamina_soup===1'),lock);
  r('comContinueDroneRetreat(a,plan,next)');
  assert(r('a.place!==before&&!a.leaveDanger&&a.hp>0&&a.matchStats.moves===1'),lock);
  assert.equal(r('a.matchStats.recoveryItems||0'),endsEarly?1:0,lock);
 }
});

test('closure preparation uses the next real COM turn, not the instant a move cooldown expires',()=>{
 for(const [name,delay,lock,deadline,departure,expected] of [
  ['no tick before closure',0,1500,1800,2000,false],
  ['tick at closure',0,1500,2000,2000,false],
  ['second tick lands before closure',0,1500,2001,2000,true],
  ['cooldown already over by first tick',0,900,1010,1000,true],
  ['slowness ends after first tick was set',450,1600,2300,2450,false],
  ['use the normal cadence once slowness ends',450,1600,2451,2450,true]
 ]){
  const r=setup();
  r(`a.hp=1;a.st=0;matchClock.nextBlocked=[room];matchClock.sectionEndsAt=now+${deadline};
    a.moveDecisionReadyAt=now+${lock};
    a.slowActionDelayMs=${delay};a.slowUntil=now+600;
    receive('drink',1,null,a);receive('stamina_soup',1,null,a);
    var prepared=comPrepareClosureEscape(a,now);`);
  assert.equal(r('prepared'),expected,name);
  assert(r('a.place===room&&a.hp===1&&!(a.matchStats.moves||0)&&a.inventory.stamina_soup===1'),name);
  assert.equal(r('a.inventory.drink||0'),expected?0:1,name);
  assert.equal(r('a.matchStats.recoveryItems||0'),expected?1:0,name);
  if(expected){r(`stepCom(a,now+${departure})`);assert(r('a.place!==room&&a.hp===1&&a.matchStats.moves===1&&a.matchStats.recoveryItems===1'),name);}
 }
});

test('after breaking from a drone, a cooldown can end before the turn that actually allows movement',()=>{
 for(const [name,slow,lock,breeze,deadline,depart,prepare] of [
  ['move cooldown',0,1500,1750,5000,2000,true],
  ['bite cooldown with slowness at first tick',450,1950,2200,5000,2450,true],
  ['breeze lasts through the real move',0,1500,2250,5000,2000,false],
  ['closing bell is before the real move',0,1500,1200,1900,2000,false],
  ['closing bell is exactly at the real move',0,1500,1200,2000,2000,false]
 ]){
  const r=setup();
  r(`a.character='hayate';a.leaveDanger=true;a.breezeStacks=2;a.breezeUntil=now+${breeze};
   a.slowUntil=now+600;a.slowActionDelayMs=${slow};
   a.bodyInjuries={leg:{at:now,sourceId:'QA'}};a.st=0;a.hp=movementStaminaCost(a,now)+1;
   a.${slow?'biteUntil':'moveDecisionReadyAt'}=now+${lock};
   matchClock.nextBlocked=[room];matchClock.sectionEndsAt=now+${deadline};
   receive('drink',1,null,a);receive('stamina_soup',1,null,a);
   var hp=a.hp;var performed=comContinueDroneRetreat(a,plan,now);`);
  assert(r('performed&&a.place===room&&a.hp===hp&&!a.matchStats.moves&&a.inventory.stamina_soup===1'),name);
  assert.equal(r('a.matchStats.recoveryItems||0'),Number(prepare),name);
  assert.equal(r('a.inventory.drink||0'),prepare?0:1,name);
  if(depart<deadline){
   r(`comContinueDroneRetreat(a,plan,now+${depart})`);
   assert(r('a.hp>0&&a.place!==room&&a.matchStats.moves===1&&!a.leaveDanger'),name);
   assert.equal(r('a.matchStats.recoveryItems||0'),Number(prepare),name);
  }
 }
});

test('quiet drone retreat saves the drink when a separate breath already pays the entire next move',()=>{
 for(const injured of [false,true]){
  const r=setup();
  r(`a.leaveDanger=true;a.hp=1;a.st=0;
   ${injured?"a.bodyInjuries={leg:{at:now,sourceId:'QA'}};":""}
   receive('stamina_soup',1,null,a);var cost=movementStaminaCost(a,now);
   var departure=comUnlockedMoveTick(a,now,matchClock.sectionEndsAt);
   var prepared=comContinueDroneRetreat(a,plan,now);
   var used=a.matchStats.recoveryItems||0, remaining=a.inventory.stamina_soup||0;
   var beforeMove=a.place===room&&a.st>=cost&&a.hp===1&&!(a.matchStats.moves||0);
   var moved=comContinueDroneRetreat(a,plan,departure);`);
  assert(r('prepared&&beforeMove&&moved&&a.place!==room&&a.hp===1&&a.matchStats.moves===1'));
  assert.equal(r('used'),Number(injured));
  assert.equal(r('remaining'),Number(!injured));
 }
});

test('quiet closing zone: a full breath funds the next ordinary escape without consuming a drink',()=>{
 for(const d of [9000,2000,1000])for(const poison of [false,true]){
  const r=setup();
  r(`matchClock.nextBlocked=[room];matchClock.sectionEndsAt=now+${d};a.hp=2;a.st=0;
   ${poison?'a.statusEffects={purplePoison:{stacks:1}};':''}
   receive('drink',1,null,a);var from=a.place,st=movementStaminaCost(a,now+1000);
   var used=comPrepareClosureEscape(a,now);`);
  const breath=d===9000&&!poison;
  assert.equal(r('used'),d>1000);
  assert.equal(r('a.inventory.drink||0'),d===1000||breath?1:0);
  assert.equal(r('a.matchStats.recoveryItems||0'),d===1000||breath?0:1);
  assert(r('a.place===from&&a.hp===2&&!a.matchStats.moves'));
  if(breath){
   assert(r('a.st===st'));assert.match(r('a.history.at(-1).text'),/息を整え/);
   r("comMove(a,now+1000,'退避',plan,true)");
   assert(r('a.place!==from&&a.hp===2&&a.st===0&&a.inventory.drink===1&&a.matchStats.moves===1'));
  }
 }
});

test('a soft escape lock lets COM prepare on one turn only if a legal departure fits before closure',()=>{
 for(const expires of ['before next tick','on next tick','after deadline']){
  const r=setup();
  r(`a.hp=1;a.st=0;a.bodyInjuries={leg:{at:now,sourceId:'QA'}};
   matchClock.nextBlocked=[room];matchClock.sectionEndsAt=now+3*COM_ACTION_MS;
   a.biteUntil=now+(${JSON.stringify(expires)}==='after deadline'?3*COM_ACTION_MS:${JSON.stringify(expires)}==='on next tick'?COM_ACTION_MS:COM_ACTION_MS-1);
   receive('drink',1,null,a);var next=now+COM_ACTION_MS,start=a.place,stBefore=a.st;
   var prepared=comPrepareClosureEscape(a,now);`);
  assert.equal(r('prepared'),expires!=='after deadline',expires);
  assert(r('a.place===start&&!a.matchStats.moves'),expires);
  if(expires==='after deadline'){
   assert(r('a.inventory.drink===1&&a.st===stBefore&&!a.matchStats.recoveryItems'));continue;
  }
  assert(r('a.st>=movementStaminaCost(a,next)&&a.hp===1&&!a.inventory.drink&&a.matchStats.recoveryItems===1'));
  r('stepCom(a,next)');
  assert(r('a.place!==start&&a.hp===1&&a.matchStats.moves===1&&a.matchStats.recoveryItems===1'));
 }
});

test('a drone retreat preserves a pinned recipe ingredient when the equally strong spare is ready',()=>{
 for(const [reserve,spare,group] of [['drink','hot_milk','stamina'],['kit','smoked_meat','hp']]){
  for(const spareQty of [0,1]){
   const r=setup();
   r(`a.leaveDanger=true;a.hp=1;a.st=0;
    a.bodyInjuries={leg:{at:now,sourceId:'QA'}};
    plan.needed={${reserve}:1};receive('${reserve}',1,null,a);
    if(${spareQty})receive('${spare}',1,null,a);
    var start=a.place;var stCost=movementStaminaCost(a,now);
    var prepared=comContinueDroneRetreat(a,plan,now);`);
   assert(r('prepared&&a.place===start&&!a.matchStats.moves&&a.matchStats.recoveryItems===1'),group);
   assert.equal(r(`a.inventory.${reserve}||0`),spareQty,group);
   assert.equal(r(`a.inventory.${spare}||0`),0,group);
   r('comContinueDroneRetreat(a,plan,now+1000)');
   assert(r('a.hp>0&&a.place!==start&&a.matchStats.moves===1&&a.matchStats.recoveryItems===1'),group);
  }
 }
});

test('a cooldown-delayed retreat under fire marks only the area the COM actually left',()=>{
 const r=setup();r(`a.hp=35;a.st=80;a.moveDecisionReadyAt=now+1500;
  a.damageNotice={area:a.place,at:now};var from=a.place,existing=now+60000;
  a.dangerAreas[quiet]=existing;var first=comLeaveUnderFire(a,plan,now);`);
 assert(r('first&&a.place===from&&a.st===80&&!a.matchStats.moves'));
 assert.equal(r('a.dangerAreas[from]||0'),0);
 assert(r('a.dangerAreas[quiet]===existing'));
 r('var actual=now+2000,cost=movementStaminaCost(a,actual);comLeaveUnderFire(a,plan,actual)');
 assert(r('a.place===loud&&a.st===80-cost&&a.matchStats.moves===1&&a.matchStats.retreats===1'));
 assert(r('a.dangerAreas[from]===actual+90000&&a.dangerAreas[quiet]===existing&&!a.dangerAreas[loud]'));
});

function endangeredDrone(supply='herb',route='open',hp=2){
 const r=setup();
 r(`var from=a.place;matchClock.competitive=false;S.place='待機所';
  a.hp=${hp};a.st=80; a.characterSkillReadyAt=now+10000;
  Object.assign(drones.scorpion,{spawned:true,hp:300,area:from,generation:7});
  a.enemy={kind:'scorpion',generation:7};receive('${supply}',1,null,a);
  if('${route}'==='none')closeExcept();
  if('${route}'==='cooldown')a.biteUntil=now+1500;
  var forecast=evaluateCombat(a,drones.scorpion,now,'drone');
  var dose=usableCombatRecovery(a,now).heal;`);
 return r;
}
test('a drone COM breaks contact first instead of wasting a dose that cannot survive the known counter',()=>{
 const r=endangeredDrone();
 assert.equal(r('forecast.action'),'retreat');assert(r('a.hp+dose<=forecast.incoming'));
 r('comFight(a,now)');
 assert(r('a.enemy===null&&a.leaveDanger&&a.place===from'));
 assert(r('a.hp===2&&a.st===80&&a.inventory.herb===1&&drones.scorpion.hp===300'));
 assert.equal(r('a.matchStats.retreats'),1);
 assert.equal(r('a.matchStats.moves||0'),0);assert.equal(r('a.matchStats.recoveryItems||0'),0);
 assert.match(r('a.history.at(-1).text'),/回復しても.*先に離脱/);
 r('stepCom(a,now+1000)');
 assert(r('a.place!==from&&a.matchStats.moves===1&&a.inventory.herb===1&&drones.scorpion.hp===300'));
});
test('a useful dose, the last zone, and a movement lock keep normal one-action drone healing',()=>{
 for(const [supply,route,hp] of [['kit','open',2],['herb','none',2],['herb','cooldown',2],['herb','open',35]]){
  const r=endangeredDrone(supply,route,hp);
  if(route==='open')assert(r('a.hp+dose>forecast.incoming'));
  r('comFight(a,now)');
  assert(r('a.enemy?.kind==="scorpion"&&!a.leaveDanger&&a.place===from'),route+' '+supply);
  assert(r('drones.scorpion.hp===300&&!a.matchStats.moves&&!a.matchStats.retreats'));
  assert.equal(r('a.matchStats.recoveryItems'),1,route);
  assert.equal(r('a.hp'),r('dose')+hp);
 }
});

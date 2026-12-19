const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function setup(){const {run}=harness();run(`Math.random=()=>.5;selectedCharacter='kaito';startSelectedCharacter();initializeComActors(99);var now=Date.now(),a=comActors.find(x=>x.character==='bjorn');matchClock.section=6;matchClock.blocked=[];matchClock.nextBlocked=[];matchClock.sectionEndsAt=now+1000000;a.place='森林区画';a.level=15;a.equipment={weapon:'super_wild_hammer'};a.equipmentEffects={};a.equipmentAmmo={};a.bag=[];syncInventory(a);a.hp=actorMax(a,'hp')*.5;a.st=actorMax(a,'stamina');a.recoveryReadyAt={hp:0,stamina:0};a.opponent=null;a.enemy=null;a.loot=null;a.characterFieldReadyAt=now+1000000;S.place='山岳区画';for(const b of comActors)if(b!==a)b.place=S.place;for(const d of Object.values(drones))d.spawned=false;`);return run;}
test('late peaceful recovery spends small food before medium/large combat stock',()=>{const run=setup();run(`receive('heaven_pot',1,null,a);receive('steak',1,null,a);receive('fried_garlic',1,null,a)`);assert.equal(run(`comSelectRecovery(a,'hp',now).id`),'fried_garlic');run(`takeFromBag('fried_garlic',1,a)`);assert.equal(run(`comSelectRecovery(a,'hp',now)`),null);assert(run(`comSelectRecovery(a,'hp',now,true)`));});
test('life-threatening HP permits reserve use and early-game supplies remain usable',()=>{const run=setup();run(`receive('steak',1,null,a);a.hp=actorMax(a,'hp')*.2`);assert.equal(run(`comSelectRecovery(a,'hp',now).id`),'steak');run(`a.hp=actorMax(a,'hp')*.5;a.level=1;matchClock.section=1`);assert.equal(run(`comSelectRecovery(a,'hp',now).id`),'steak');});
test('large stamina supplies avoid waste outside combat but remain available in danger',()=>{const run=setup();run(`receive('advanced_stamina_potion',1,null,a);a.st=actorMax(a,'stamina')-20`);assert.equal(run(`comSelectRecovery(a,'stamina',now)`),null);assert(run(`comSelectRecovery(a,'stamina',now,true)`));run(`a.st=0`);assert(run(`comSelectRecovery(a,'stamina',now)`));});
test('repeated final-zone misses yield one short breather without burning large food or halting search',()=>{const run=setup();run(`matchClock.section=9;a.hp=actorMax(a,'hp')*.8;a.st=0;receive('heaven_pot',1,null,a);for(let i=0;i<3;i++)comFinalSearch(a,now+i*1000);var before=a.hp;comFinalSearch(a,now+3000)`);assert.equal(run('a.matchStats.searches'),3);assert.equal(run('a.hp'),run('before'));assert(run('a.st>0'));assert.equal(run('a.inventory.heaven_pot'),1);assert.equal(run('a.restMode'),null);run(`comFinalSearch(a,now+4000)`);assert.equal(run('a.matchStats.searches'),4);});
test('incoming attacks bypass the breather and recovery CT/freeze still apply',()=>{const run=setup();run(`a.hp=actorMax(a,'hp')*.8;a.st=0;a.emptyPvpSearches=3;a.damageNotice={area:a.place,at:now};comFinalSearch(a,now)`);assert.equal(run('a.matchStats.searches'),1);run(`receive('steak',1,null,a);a.hp=10;a.recoveryReadyAt.hp=now+1000`);assert.equal(run(`comSelectRecovery(a,'hp',now,true)`),null);run(`a.recoveryReadyAt.hp=0;a.frozenUntil=now+1000`);assert.equal(run(`comSelectRecovery(a,'hp',now,true)`),null);});
test('moving clears stale missed-search history',()=>{const run=setup();run(`a.emptyPvpSearches=8;a.idleSearches=7;a.hp=actorMax(a,'hp');a.moveDecisionReadyAt=0;var moved=comMove(a,now,'移動',{missing:{wood:1},needed:{wood:1},crafts:[]})`);assert.equal(run('moved'),true);assert.equal(run('a.emptyPvpSearches'),0);assert.equal(run('a.idleSearches'),0);});
test('completed build defers armor refinements while reserves are thin; reserve changes invalidate cache',()=>{const run=setup();run(`a.equipment={weapon:'super_wild_hammer',head:'fur_hat',arm:'iron_armguard',body:'navy_suit',legs:'automation_boots',accessory:'telescope'};a.hp=actorMax(a,'hp');var ready=comBuildReady(a);var first=comAdaptivePlan(a,now);var cacheBefore=a.adaptivePlanCache.key;receive('heaven_pot',5,null,a);var second=comAdaptivePlan(a,now)`);assert.equal(run('ready'),true);assert.equal(run(`!first.id||equipmentDef(first.id).slot==='weapon'`),true);assert.notEqual(run('a.adaptivePlanCache.key'),run('cacheBefore'));});

test('repeated misses reconsider an area through paid movement without granting enemy sight',()=>{const run=setup();run(`a.hp=actorMax(a,'hp')*.8;a.st=0;a.emptyPvpSearches=6;a.moveDecisionReadyAt=0;var before=a.hp,oldArea=a.place;comFinalSearch(a,now)`);assert.notEqual(run('a.place'),run('oldArea'));assert.equal(run('a.hp'),run('before-5'));assert.equal(run('a.opponent'),null);assert.equal(run('a.emptyPvpSearches'),0);});

test('final-zone HP and stamina recovery each spend one action before any search',()=>{
 const r=setup();
 r(`matchClock.section=9;a.hp=40;a.st=0;receive('fried_garlic',1,null,a);receive('stamina_soup',1,null,a);var origin=a.place;comFinalSearch(a,now)`);
 assert.equal(r('a.inventory.fried_garlic||0'),0);
 assert.equal(r('a.inventory.stamina_soup'),1);
 assert.equal(r('a.matchStats.recoveryItems'),1);
 assert.equal(r('a.matchStats.searches||0'),0);
 assert.equal(r('a.place'),r('origin'));
 r('comFinalSearch(a,now+1000)');
 assert.equal(r('a.inventory.stamina_soup||0'),0);
 assert.equal(r('a.matchStats.recoveryItems'),2);
 assert.equal(r('a.matchStats.searches||0'),0);
 r('comFinalSearch(a,now+2000)');
 assert.equal(r('a.matchStats.searches'),1);
});

test('an under-fire COM consumes a recovery item before moving on a later tick',()=>{
 const r=setup();
 r(`a.hp=actorMax(a,'hp')*.2;a.st=0;receive('fried_garlic',1,null,a);receive('stamina_soup',1,null,a);a.damageNotice={area:a.place,at:now};var origin=a.place;var plan={id:null,missing:{},needed:{},crafts:[]};comLeaveUnderFire(a,plan,now)`);
 assert.equal(r('a.inventory.fried_garlic||0'),0);
 assert.equal(r('a.inventory.stamina_soup'),1);
 assert.equal(r('a.place'),r('origin'));
 assert.equal(r('a.matchStats.retreats||0'),0);
 r('comLeaveUnderFire(a,plan,now+1000)');
 assert.equal(r('a.inventory.stamina_soup||0'),0);
 assert.equal(r('a.place'),r('origin'));
 r('comLeaveUnderFire(a,plan,now+2000)');
 assert.notEqual(r('a.place'),r('origin'));
 assert.equal(r('a.matchStats.retreats'),1);
});

test('using recovery in a drone encounter does not attack or discard the active encounter',()=>{
 const r=setup();
 r(`a.hp=actorMax(a,'hp')*.5;receive('fried_garlic',1,null,a);Object.assign(drones.dog,{spawned:true,hp:120,area:a.place,generation:7});a.enemy={kind:'dog',generation:7};comFight(a,now)`);
 assert.equal(r('a.inventory.fried_garlic||0'),0);
 assert.equal(r('a.matchStats.recoveryItems'),1);
 assert.equal(r('drones.dog.hp'),120);
 assert.equal(r('a.matchStats.droneAttacks||0'),0);
 assert.equal(r('a.enemy.generation'),7);
});

test('after three safe blind misses a breather funds the next search without drinking a large combat reserve',()=>{
 const r=setup();
 r(`matchClock.section=9;a.hp=actorMax(a,'hp')*.8;a.st=0;a.emptyPvpSearches=3;
 receive('energy_drink',1,null,a);var cost=searchStaminaCost(a),oldHp=a.hp,oldPlace=a.place;
 var beforeDrink=comSelectRecovery(a,'stamina',now,false);
 comFinalSearch(a,now);`);
 assert.equal(r('beforeDrink.id'),'energy_drink');
 assert(r('a.st>=cost&&a.hp===oldHp&&a.place===oldPlace&&a.inventory.energy_drink===1'));
 assert(r('!a.matchStats?.searches&&!a.matchStats?.recoveryItems&&!a.opponent&&a.restMode===null'));
 r('comFinalSearch(a,now+1800)');
 assert(r('a.matchStats.searches===1&&a.st===restRecoveryRate(a)-cost&&a.inventory.energy_drink===1'));
});
test('active pressure, a drink smaller than 50, a nearing deadline and a recent breather preserve the usual separate recovery action',()=>{
 for(const v of [
  "a.damageNotice={area:a.place,at:now};",
  "matchClock.sectionEndsAt=now+500;",
  "a.searchBreatherReadyAt=now+1;",
  "takeFromBag('energy_drink',1,a);receive('stamina_soup',1,null,a);"
 ]){
  const r=setup();r(`matchClock.section=9;a.hp=actorMax(a,'hp')*.8;a.st=0;a.emptyPvpSearches=3;
   receive('energy_drink',1,null,a);${v} comFinalSearch(a,now);`);
  assert(r('a.matchStats.recoveryItems===1&&!a.matchStats.searches&&!a.opponent'),v);
 }
});

test('a temporarily rejected patrol can depart on the next real turn after six misses',()=>{
 for(const lock of ['moveDecisionReadyAt','biteUntil']){
  const r=setup();
  r(`a.hp=actorMax(a,'hp');a.emptyPvpSearches=6;a.${lock}=now+500;
   matchClock.blocked=Object.keys(regionStock).filter(area=>area!==a.place&&area!=='海岸区画');
   var origin=a.place,beforeSt=a.st,step=movementStaminaCost(a,now+1000),scan=searchStaminaCost(a);
   comFinalSearch(a,now)`);
  assert(r('a.place===origin&&a.matchStats.searches===1&&a.emptyPvpSearches===7&&a.st===beforeSt-scan'));
  assert(r('!a.searchPatrolReadyAt&&!a.opponent'));
  r('comFinalSearch(a,now+1000)');
  assert(r("a.place==='海岸区画'&&a.emptyPvpSearches===0&&a.searchPatrolReadyAt===now+13000"));
  assert(r('a.st===beforeSt-scan-step&&a.matchStats.searches===1&&!a.opponent&&!a.matchStats.recoveryItems'));
 }
});
test('a retrying patrol never overrides known danger, active pressure, or a previously paid patrol cooldown',()=>{
 for(const rule of ["a.dangerAreas={'海岸区画':now+5000}","a.damageNotice={area:a.place,at:now}","a.searchPatrolReadyAt=now+5000"]){
  const r=setup();
  r(`a.hp=actorMax(a,'hp');a.emptyPvpSearches=6;
   matchClock.blocked=Object.keys(regionStock).filter(area=>area!==a.place&&area!=='海岸区画');var oldArea=a.place;
   ${rule};comFinalSearch(a,now);comFinalSearch(a,now+1000)`);
  assert(r('a.place===oldArea&&a.matchStats.searches===2&&!a.opponent'),rule);
 }
});

function exitBeforeMealCase(mutate='',entry=false){
 const r=setup();
 r(`a.hp=Math.floor(actorMax(a,'hp')*.6);a.st=actorMax(a,'stamina');
  a.moveDecisionReadyAt=0;matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place&&x!=='海岸区画'&&x!=='港湾区画');
  matchClock.nextBlocked=[...matchClock.blocked,'港湾区画'];
  receive('fried_garlic',1,null,a);a.damageNotice={area:a.place,at:now};${mutate};
  var from=a.place,oldHp=a.hp,oldSt=a.st,oldClock=matchClock.sectionEndsAt,cost=movementStaminaCost(a,now);
  var p={id:null,missing:{},needed:{},crafts:[]};${entry?'stepCom(a,now)':'comLeaveUnderFire(a,p,now)'}`);
 return r;
}
test('COM slips out of fresh danger first when the known open exit costs only stamina',()=>{
 const r=exitBeforeMealCase('',true);
 assert.equal(r('a.place'),'海岸区画');
 assert(r('a.hp===oldHp&&a.st===oldSt-cost&&a.inventory.fried_garlic===1'));
 assert(r('a.matchStats.retreats===1&&!a.matchStats.recoveryItems&&!a.matchStats.searches&&!a.opponent&&!a.enemy'));
 assert(r('a.dangerAreas[from]===now+90000&&matchClock.sectionEndsAt===oldClock'));
 assert(r("a.matchEvents.some(e=>e.type==='retreat'&&e.text.includes('安全な区画'))"));
});
test('retreat-first does not steal a turn from urgent healing, unsafe exit, an ongoing fight or a departure cooldown',()=>{
 for(const setup of [
  "a.hp=Math.floor(actorMax(a,'hp')*.35)",
  'a.st=0',
  "a.dangerAreas={'海岸区画':now+10000}",
  'a.moveDecisionReadyAt=now+2000',
  "a.enemy={kind:'dog',generation:1}"
 ]){
  const r=exitBeforeMealCase(setup);
  assert(r('a.place===from&&a.st===oldSt&&a.hp>oldHp&&!a.inventory.fried_garlic'),setup);
  assert(r('a.matchStats.recoveryItems===1&&!a.matchStats.retreats&&!a.matchStats.searches&&matchClock.sectionEndsAt===oldClock'),setup);
 }
});

function oneRoundBeforeSearch(extra=''){
 const r=setup();
 r(`matchClock.section=9;matchClock.competitive=true;a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');
   matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place);
   a.equipment={weapon:'handgun'};a.equipmentEffects={};a.equipmentAmmo={weapon:1};receive('bullets',4,null,a);
   var oldHp=a.hp,oldSt=a.st,oldPlace=a.place;
   ${extra};var limitBefore=matchClock.sectionEndsAt;comFinalSearch(a,now);`);
 return r;
}
test('one-round final-zone COM tops up before searching, on separate action ticks',()=>{
 const r=oneRoundBeforeSearch();
 assert(r('a.equipmentAmmo.weapon>1&&(a.inventory.bullets||0)<4&&a.matchStats.reloads===1'));
 assert(r('!a.matchStats.searches&&!a.matchStats.recoveryItems&&!a.opponent&&a.hp===oldHp&&a.st===oldSt&&a.place===oldPlace'));
 assert(r('matchClock.sectionEndsAt===limitBefore'));
 r('comFinalSearch(a,now+COM_ACTION_MS)');
 assert(r('a.matchStats.searches===1&&a.matchStats.reloads===1'));
});
test('do not top up if already pressured, frozen, short of time, or only one round is available',()=>{
 for(const extra of [
  'a.damageNotice={area:a.place,at:now}', 'a.frozenUntil=now+1000',
  'matchClock.sectionEndsAt=now+3*COM_ACTION_MS', "takeFromBag('bullets',3,a)"
 ]){
  const r=oneRoundBeforeSearch(extra);
  assert(r('a.equipmentAmmo.weapon===1&&!a.matchStats.reloads&&a.matchStats.searches===1'),extra);
  assert(r('matchClock.sectionEndsAt===limitBefore'),extra);
 }
});

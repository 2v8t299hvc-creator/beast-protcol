const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function setup(){const h=harness();h.run(`startSelectedCharacter();matchClock.section=4;matchClock.sectionEndsAt=Date.now()+1000000;matchClock.blocked=[];matchClock.nextBlocked=[];var now=Date.now(),a=comActors[0],p={needed:{},crafts:[],missing:{}};a.level=15;a.equipment={weapon:'laser_rifle'};a.equipmentAmmo={};a.bag=[];syncInventory(a);a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');a.enemy=null;a.opponent=null;a.loot=null;`);return h.run;}
test('hunt planning reads no live drones, corpses or random rolls',()=>{const run=setup();run(`for(const key of Object.keys(drones))Object.defineProperty(drones,key,{get(){throw Error('hidden drone read')},configurable:true});corpses.find=corpses.filter=()=>{throw Error('hidden corpse read')};Math.random=()=>{throw Error('planning rolled random')};var hunt=comRecoveryHuntPlan(a,now,p)`);assert.equal(run('hunt.hunting'),true);assert.equal(run(`hunt.huntAreas.every(area=>DRONE_DEFS[hunt.huntKind].areas.includes(area))`),true);});
test('random rewards have expected value but are never guaranteed loot',()=>{const run=setup();assert(run(`comRandomRecoveryExpectation('other','hp')>0`));assert.equal(run(`Object.keys(a.inventory).length`),0);assert.equal(run(`comRandomRecoveryExpectation('weapon','hp')`),0);assert(run(`comDroneRecoveryEstimate(a,'dog',now).expected.hp>comDroneFoodPotential(a,'beast_meat',supplySetCount('beast_meat'),'hp')`));});
test('phase, combat risk and ammo suppress unsuitable hunts',()=>{const run=setup();run(`matchClock.section=1`);assert.equal(run(`comRecoveryHuntPlan(a,now,p)`),null);run(`matchClock.section=4;a.hp=actorMax(a,'hp')*.4`);assert.equal(run(`comRecoveryHuntPlan(a,now,p)`),null);run(`a.hp=actorMax(a,'hp');a.st=0`);assert.equal(run(`comDroneRecoveryEstimate(a,'dog',now)`),null);run(`a.st=actorMax(a,'stamina');a.equipment.weapon='practice_gun';a.equipmentAmmo.weapon=0`);assert.equal(run(`comDroneRecoveryEstimate(a,'dog',now)`),null);run(`a.equipment.weapon='laser_rifle';comRecoveryTotal=()=>100000`);assert.equal(run(`comRecoveryHuntPlan(a,now,p).management`),true);});
test('endgame, incoming damage and ready cooking take priority',()=>{const run=setup();assert.equal(run(`comRecoveryHuntPlan(a,now,p,true)`),null);run(`a.damageNotice={at:now,area:a.place}`);;assert.equal(run(`comRecoveryHuntPlan(a,now,p)`),null);run(`a.damageNotice=null;matchClock.section=9`);assert.equal(run(`comRecoveryHuntPlan(a,now,p)`),null);});
test('destination excludes closing, blocked and personally known dangerous areas',()=>{const run=setup();run(`var first=comRecoveryHuntPlan(a,now,p);var candidates=first.huntAreas.slice();matchClock.blocked=[candidates[0]];matchClock.nextBlocked=[candidates[1]];a.dangerAreas={[candidates[2]]:now+10000};a.recoveryHunt=null;var next=comRecoveryHuntPlan(a,now,p)`);assert.equal(run(`next===null||next.huntAreas.every(x=>!candidates.includes(x))`),true);});
test('unsuccessful search budget expires and imposes a pause',()=>{const run=setup();run(`comRecoveryHuntPlan(a,now,p);a.recoveryHunt.searches=8`);assert.equal(run(`comRecoveryHuntPlan(a,now+1,p)`),null);assert.equal(run(`comRecoveryHuntPlan(a,now+10000,p)`),null);assert(run(`comRecoveryHuntPlan(a,now+20002,p)`));run(`a.recoveryHunt.until=now+20003`);assert.equal(run(`comRecoveryHuntPlan(a,now+20004,p)`),null);});
test('hunting movement uses candidate areas without granting discovery',()=>{const run=setup();run(`var hunt=comRecoveryHuntPlan(a,now,p);a.place=Object.keys(regionStock).find(x=>!hunt.huntAreas.includes(x));Math.random=()=>.5;var moved=comMove(a,now,'hunt',hunt)`);assert.equal(run('moved'),true);assert.equal(run('hunt.huntAreas.includes(a.place)'),true);assert.equal(run('a.enemy'),null);});
test('confirmed corpse yields one wanted item per action and retains remaining rewards',()=>{const run=setup();run(`corpses.length=0;var body={id:'test-loot',area:a.place,items:[{id:'ration',count:1},{id:'water',count:1}],createdAt:now,expiresAt:now+100000};corpses.push(body);a.loot=body.id;S.corpseVisit=null;var taken=comLoot(a,now,p)`);assert.equal(run('taken'),true);assert.equal(run('body.items.length'),1);assert.equal(run('a.loot'), 'test-loot');assert.equal(run('comLoot(a,now+1000,p)'),true);assert.equal(run('body.items.length'),0);assert.equal(run('a.loot'),null);assert.equal(run('a.inventory.ration'),1);assert.equal(run('a.inventory.water'),1);});
test('player-accessed corpse remains protected',()=>{const run=setup();run(`corpses.length=0;corpses.push({id:'player-loot',area:a.place,items:[{id:'ration',count:1}],expiresAt:now+10000});a.loot='player-loot';S.corpseVisit={id:'player-loot'}`);assert.equal(run('comLoot(a,now,p)'),false);assert.equal(run('corpses[0].items.length'),1);});
test('hunting still pays for searches, can miss a present drone, and discovers only locally',()=>{const run=setup();run(`a.place='住宅区画';a.characterSkillReadyAt=now+1000000;a.characterFieldReadyAt=now+1000000;S.place='山岳区画';for(const other of comActors)if(other!==a)other.place=S.place;for(const d of Object.values(drones))d.spawned=false;Object.assign(drones.dog,{spawned:true,hp:DRONE_DEFS.dog.hp,area:a.place,generation:7});Math.random=()=>.99;var stBefore=a.st;stepCom(a,now)`);assert.equal(run('a.matchStats.searches'),1);assert.equal(run('a.st'),run('stBefore-searchStaminaCost(a)'));assert.equal(run('a.enemy'),null);assert.equal(run('a.recoveryHunt.searches'),1);run(`Math.random=()=>0;stepCom(a,now+2000)`);assert.equal(run('a.matchStats.searches'),2);assert.equal(run('a.enemy.kind'),'dog');assert.equal(run('a.enemy.generation'),7);});
test('confirmed drone kill preserves cooking ingredients and rolls actual rewards only at death',()=>{const run=setup();run(`a.place='住宅区画';Object.assign(drones.dog,{spawned:true,hp:1,area:a.place,generation:7});a.enemy={kind:'dog',generation:7};Math.random=()=>0;comFight(a,now);var killedBody=corpses.find(c=>c.id===a.loot)`);assert.equal(run('drones.dog.spawned'),false);assert.equal(run('a.droneLootNeeds.bodyId'),run('killedBody.id'));assert.equal(run('a.droneLootNeeds.needed.beast_meat'),1);assert.equal(run('comLoot(a,now+1000,p)'),true);assert.equal(run('a.inventory.beast_meat'),1);});

test('full reserves still permit profitable hunts, but management requires spare HP and ST',()=>{const run=setup();run(`comRecoveryTotal=()=>100000;var hunt=comRecoveryHuntPlan(a,now,p)`);assert.equal(run('hunt.management'),true);run(`a.recoveryHunt=null;a.hp=actorMax(a,'hp')*.7`);assert.equal(run('comRecoveryHuntPlan(a,now,p)'),null);run(`a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina')*.4`);assert.equal(run('comRecoveryHuntPlan(a,now,p)'),null);});
test('only own kills set respawn estimates; due estimates never grant discovery or a spawn location',()=>{const run=setup();run(`a.place='住宅区画';Object.assign(drones.dog,{spawned:true,hp:1,area:a.place,generation:7});a.enemy={kind:'dog',generation:7};Math.random=()=>0;comFight(a,now);a.loot=null;a.recoveryHuntPauseUntil=0;var memory=a.droneHuntMemory.dog`);assert.equal(run('memory.killedAt'),run('now'));assert.equal(run('memory.nextExpectedAt'),run('now+DRONE_DEFS.dog.respawn*1000'));assert.equal(run('a.droneHuntMemory.bird'),undefined);run(`for(const kind of Object.keys(DRONE_DEFS))if(kind!=='dog')(a.droneHuntMemory??={})[kind]={nextExpectedAt:Infinity};a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');a.recoveryHunt=null`);assert.equal(run('comRecoveryHuntPlan(a,now+50000,p)'),null);run(`Object.assign(drones.dog,{spawned:false,area:null,hp:0});var hunt=comRecoveryHuntPlan(a,memory.nextExpectedAt,p)`);assert.equal(run('hunt.huntKind'),'dog');assert.equal(run('hunt.huntAreas.length'),3);assert.equal(run('a.enemy'),null);});

test('unsuccessful hunts rotate public candidate areas after three searches',()=>{const run=setup();run(`a.place='住宅区画';a.characterSkillReadyAt=now+1000000;a.characterFieldReadyAt=now+1000000;Math.random=()=>.99;comRecoveryHuntPlan(a,now,p);a.recoveryHunt.searches=3;var previous=a.place;stepCom(a,now+2000)`);assert.notEqual(run('a.place'),run('previous'));assert.equal(run('DRONE_DEFS.dog.areas.includes(a.place)'),true);assert.equal(run('a.recoveryHunt.lastRotationSearches'),3);assert.equal(run('a.enemy'),null);});
test('a confirmed worst-case drone finish preserves one heal without allowing a counter',()=>{
 const run=setup();
 run(`a.place='住宅区画';a.bag=[{id:'kit',count:1}];syncInventory(a);a.hp=Math.ceil(actorMax(a,'hp')*.6);
 a.characterSkillReadyAt=0;var d=drones.dog;Object.assign(d,{spawned:true,hp:1,area:a.place,generation:7});a.enemy={kind:'dog',generation:7};
 var before=a.hp;Math.random=()=>.99;`);
 assert.equal(run('comDroneFinisherReserve(a,d,now)'),true);
 run('comFight(a,now)');
 assert.equal(run('d.spawned'),false);assert.equal(run('a.hp'),run('before'));assert.equal(run('a.inventory.kit'),1);
 assert.equal(run('a.characterSkillReadyAt'),0);
 assert.match(run('a.matchEvents.map(e=>e.text).join(" ")'),/回復アイテムを温存/);
});
test('imminent damage, low HP, uncertain guarded hit and empty ammo keep existing recovery behavior',()=>{
 const run=setup();
 run(`a.place='住宅区画';a.bag=[{id:'kit',count:1}];syncInventory(a);a.hp=Math.ceil(actorMax(a,'hp')*.6);
 var d=drones.dog;Object.assign(d,{spawned:true,hp:1,area:a.place,generation:7});a.enemy={kind:'dog',generation:7};
 var full=actorMax(a,'hp'),ready=a.hp;`);
 for(const p of [
  'a.damageNotice={at:now,area:a.place}',
  "applyStatus('purplePoison',now,a)",
  'a.hp=5','a.frozenUntil=now+1000',
  "d.hp=1000","a.equipment.weapon='practice_bow';a.equipmentAmmo.weapon=0"
 ]){
  run(`a.hp=ready;a.damageNotice=null;a.statusEffects={};a.frozenUntil=0;d.hp=1;a.equipment.weapon='laser_rifle';`+p);
  assert.equal(run('comDroneFinisherReserve(a,d,now)'),false,p);
 }
 run(`a.equipment.weapon='laser_rifle';a.hp=5;Math.random=()=>.99;comFight(a,now)`);
 assert.equal(run('a.inventory.kit||0'),0);
});

test('optional drone hunts avoid a likely mid-fight weapon break but permit a one-shot target',()=>{
 const run=setup();
 run(`a.character='bjorn';a.masteryAttacks={};a.equipment.weapon='practice_sword';
 a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');
 var statsBefore=totalStat;totalStat=(key,...args)=>key==='attack'?70:statsBefore(key,...args);
 a.equipmentEffects={weapon:{id:'practice_sword',durability:1,wearAttacks:160}};
 var loadout=JSON.stringify([a.equipment,a.equipmentEffects,a.equipmentAmmo,a.bag,a.hp,a.st]);
 for(const key of Object.keys(drones))Object.defineProperty(drones,key,{get(){throw Error('only known conditions')},configurable:true});
 Math.random=()=>{throw Error('do not roll a battle preview')};`);
 assert.equal(run("comDroneRecoveryEstimate(a,'bird',now)?.turns"),1);
 assert.equal(run("comDroneRecoveryEstimate(a,'dog',now)"),null);
 assert.match(run("comRecoveryHuntPlan(a,now,p).huntKind"),/^bird$/);
 assert.equal(run('JSON.stringify([a.equipment,a.equipmentEffects,a.equipmentAmmo,a.bag,a.hp,a.st])'),run('loadout'));
 run('a.equipmentEffects.weapon.durability=10');
 assert.equal(run("comDroneRecoveryEstimate(a,'dog',now)?.turns"),3);
});

test('projected break risk depends on the number of attacks and the current wear',()=>{
 const r=setup();
 r("a.equipment.weapon='practice_sword';a.equipmentEffects={weapon:{id:'practice_sword',durability:1,wearAttacks:160}}");
 assert.equal(r("comHuntBreakRisk(a,1)"),0);assert(r("comHuntBreakRisk(a,3)>.45"));
 r("a.equipmentEffects.weapon.wearAttacks=4");
 assert.equal(r("comHuntBreakRisk(a,3)"),0);
 assert(r("comDroneRecoveryEstimate(a,'dog',now)"));
 r("a.equipmentEffects.weapon.wearAttacks=160;a.equipmentEffects.weapon.durability=2");
 assert.equal(r("comHuntBreakRisk(a,2)"),0);
 assert(r("comHuntBreakRisk(a,6)>.45"));
 r("a.equipmentEffects.weapon.durability=0");
 assert.equal(r("comDroneRecoveryEstimate(a,'bird',now)"),null);
});

test('an optional longer hunt counts reloads as separate actions, not as attacks or free time',()=>{
 const r=setup();
 r(`a.character='bjorn';a.equipment={weapon:'practice_gun'};a.equipmentAmmo={weapon:1};
 a.bag=[{id:'bullets',count:30}];syncInventory(a);
 var total0=totalStat;totalStat=(key,...args)=>key==='attack'?90:total0(key,...args);
 a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');
 Math.random=()=>{throw Error('no random planning')};
 var loaded1=comDroneRecoveryEstimate(a,'dog',now),bird1=comDroneRecoveryEstimate(a,'bird',now);`);
 assert(r('loaded1?.turns>1'));assert.equal(r('loaded1.reloads'),1);
 assert.equal(r('loaded1.actions'),r('loaded1.turns+1'));assert.equal(r('bird1.reloads'),0);
 assert.equal(r('a.equipmentAmmo.weapon'),1);assert.equal(r('a.inventory.bullets'),30);
 r("a.equipmentAmmo.weapon=weaponCapacity('practice_gun',a);var ready=comDroneRecoveryEstimate(a,'dog',now)");
 assert.equal(r('ready.reloads'),0);assert.equal(r('ready.actions'),r('ready.turns'));
 assert.equal(r('loaded1.hpCost'),r('ready.hpCost'));assert(r('loaded1.score<ready.score'));
 r("a.equipmentAmmo.weapon=1;a.bag=[];syncInventory(a)");
 assert.equal(r("comDroneRecoveryEstimate(a,'dog',now)"),null);
 assert(r("comDroneRecoveryEstimate(a,'bird',now)"));
});

test('reload time can reject a marginal hunt even with enough reserve, and readiness restores it',()=>{
 const r=setup();
 r(`a.character='bjorn';a.equipment={weapon:'practice_gun'};a.equipmentAmmo={weapon:weaponCapacity('practice_gun',a)};
 a.bag=[{id:'bullets',count:30},{id:'kit',count:10},{id:'drink',count:10}];syncInventory(a);
 var old=totalStat,attackScore=0;totalStat=(key,...args)=>key==='attack'?attackScore:key==='defense'?100:old(key,...args);
 a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');
 for(attackScore=28;attackScore<140;attackScore++)if(comDroneRecoveryEstimate(a,'dog',now)?.turns===4)break;
 var ready=comDroneRecoveryEstimate(a,'dog',now);`);
 assert.equal(r('ready?.management'),true);assert.equal(r('ready.turns'),4);assert.equal(r('ready.actions'),4);
 r('a.equipmentAmmo.weapon=1');
 assert.equal(r("comDroneRecoveryEstimate(a,'dog',now)"),null);
 assert.equal(r('a.inventory.bullets'),30);assert.equal(r('a.equipmentAmmo.weapon'),1);
});

test('a bow with guaranteed arrow retention needs one ready arrow, not a reload budget',()=>{
 const r=setup();
 r(`a.character='bjorn';a.equipment={weapon:'practice_bow',accessory:'apollo_quiver'};
 a.equipmentAmmo={weapon:1};a.bag=[];syncInventory(a);
 var old=totalStat;totalStat=(key,...args)=>key==='attack'?86:old(key,...args);
 a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');
 var safe=comDroneRecoveryEstimate(a,'dog',now);`);
 assert(r('safe?.turns>1'));assert.equal(r('safe.reloads'),0);
 r("spendAttackAmmo(a,'bow')");assert.equal(r('a.equipmentAmmo.weapon'),1);
 r("a.equipment.accessory='artemis_quiver'");
 assert.equal(r("comDroneRecoveryEstimate(a,'dog',now)"),null);
 r("a.equipment.accessory='apollo_quiver';a.equipmentAmmo.weapon=0");
 assert.equal(r("comDroneRecoveryEstimate(a,'dog',now)"),null);
});

function knownRakuThreshold(){
 const run=setup();
 run(`a.character='raku';a.place='住宅区画';S.place='森林区画';
 a.modificationStacks=20;a.masteryAttacks={gun:40};
 a.bag=[{id:'kit',count:1}];syncInventory(a);a.hp=Math.ceil(actorMax(a,'hp')*.60);
 var d=drones.dog;Object.assign(d,{spawned:true,hp:1,area:a.place,generation:7});
 a.enemy={kind:d.kind,generation:d.generation};
 var base=damageToDrone(DRONE_DEFS.dog,'gun',attackStatForType(a,'gun',now)-1,0,a);
 var plain=guardDamage(base),enhanced=nominalCharacterDamage(base,a,d,null,now,true,false),before=a.hp;
 d.hp=enhanced;attackRoll=()=>-1;Math.random=()=>.999;rollBodyInjury=()=>false;`);
 return run;
}
test('Raku sees his own dismantler bonus: one guarded finishing hit, no recovery spent or folded into the attack',()=>{
 const r=knownRakuThreshold();assert(r('enhanced>plain'));
 assert.equal(r('comDroneFinisherReserve(a,d,now)'),true);
 let result=r(`var report,originalStrike=strikeDrone;strikeDrone=(...args)=>report=originalStrike(...args);
 comFight(a,now);JSON.stringify({hp:d.hp,guarded:report?.guarded,counter:report?.counter,stacks:a.modificationStacks,uses:a.matchStats.recoveryItems||0,kits:a.inventory.kit});`);
 assert.deepEqual(JSON.parse(result),{hp:0,guarded:true,counter:0,stacks:22,uses:0,kits:1});
 assert.equal(r('a.hp'),r('before'));
});
test('one HP beyond the real guarded limit or a stale sighting never authorizes the finishing shortcut',()=>{
 for(const change of ['a.modificationStacks=0','d.hp++','a.enemy.generation--','a.enemy=null']){
  const r=knownRakuThreshold();r(change);
  assert.equal(r('comDroneFinisherReserve(a,d,now)'),false,change);
 }
 const r=knownRakuThreshold();r('d.hp++;comFight(a,now)');
 assert.equal(r('a.inventory.kit||0'),0);
 assert.equal(r('d.hp'),r('enhanced+1'));
 assert(r('a.hp>before'));
});

function knownZakuroRubyThreshold(){
 const run=setup();
 run(`a.character='zakuro';a.place='住宅区画';S.place='森林区画';
  a.bag=[{id:'ruby',count:1},{id:'kit',count:1}];syncInventory(a);
  var equippedRuby=consumeMineral(a,'ruby',now-1000);
  a.hp=Math.ceil(actorMax(a,'hp')*.60);
  var d=drones.dog;Object.assign(d,{spawned:true,hp:1,area:a.place,generation:7});
  a.enemy={kind:d.kind,generation:d.generation};
  var type=actorWeaponType(a),base=damageToDrone(DRONE_DEFS.dog,type,attackStatForType(a,type,now)-1,0,a);
  var plain=guardDamage(base),enhanced=nominalCharacterDamage(base,a,d,null,now,true,false),before=a.hp;
  d.hp=enhanced;attackRoll=()=>-1;Math.random=()=>.999;rollBodyInjury=()=>false;`);
 return run;
}
test('Zakuro accounts for his own active ruby mantle for a guaranteed guarded drone finish',()=>{
 const r=knownZakuroRubyThreshold();assert.equal(r('equippedRuby'),true);assert.equal(r('enhanced'),r('plain+1'));
 assert.equal(r('comDroneFinisherReserve(a,d,now)'),true);
 const result=r(`var report,originalStrike=strikeDrone;strikeDrone=(...args)=>report=originalStrike(...args);
  comFight(a,now);JSON.stringify({remaining:d.hp,guarded:report?.guarded,counter:report?.counter,kits:a.inventory.kit,skill:report?.characterSkill,uses:a.matchStats.recoveryItems||0});`);
 assert.deepEqual(JSON.parse(result),{remaining:0,guarded:true,counter:0,kits:1,skill:null,uses:0});
 assert.equal(r('a.hp'),r('before'));
});
test('a ruby merely in the bag or one HP beyond the guarded ruby hit does not replace recovery',()=>{
 for(const change of ["a.rubyMantle=false; a.bag.push({id:'ruby',count:1});syncInventory(a)",'d.hp++']){
  const r=knownZakuroRubyThreshold();r(change);
  assert.equal(r('comDroneFinisherReserve(a,d,now)'),false);
  r('var hp=d.hp;comFight(a,now)');
  assert.equal(r('d.hp'),r('hp'));assert.equal(r('a.inventory.kit||0'),0);assert(r('a.hp>before'));
 }
});

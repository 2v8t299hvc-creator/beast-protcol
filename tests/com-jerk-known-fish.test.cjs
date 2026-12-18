const assert=require('node:assert/strict'),{test}=require('node:test');
const {harness}=require('./helpers/game-harness.cjs');
function scene(){
 const {run}=harness();run(`Math.random=()=>.5;selectedCharacter='kaito';startSelectedCharacter();initializeComActors(PLAYABLE_CHARACTERS.length-1);
 matchClock.section=3;matchClock.sectionEndsAt=gameNow()+900000;matchClock.blocked=[];matchClock.nextBlocked=[];
 var a=comActors.find(x=>x.character==='jerk'),d=drones.fish,now=gameNow();
 a.place='海岸区画';a.level=15;a.hp=20;a.st=actorMax(a,'stamina');a.bag=[{id:'ration',count:1}];a.masteryAttacks={thrust:10};
 a.equipment={weapon:'iron_spear'};a.equipmentAmmo={};a.equipmentEffects={};a.characterSkillReadyAt=0;syncInventory(a);
 Object.assign(d,{area:a.place,hp:1,spawned:true,generation:1});a.enemy={kind:'fish',generation:1};
 attackRoll=()=>-1;Math.random=()=>.999;
 var type=actorWeaponType(a),base=damageToDrone(DRONE_DEFS.fish,type,attackStatForType(a,type,now)-1,0,a),normal=guardDamage(base),bite=guardDamage(Math.floor(base*1.3));`);
 return run;
}
test('normal guarded fish finish preserves both food and Bite even when low HP',()=>{
 const run=scene();
 run('d.hp=normal;stepCom(a,now)');
 assert.equal(run('d.spawned'),false);assert.equal(run('a.hp'),170);
 assert.equal(run('a.inventory.ration'),1);assert.equal(run('a.characterSkillReadyAt'),0);
});
test('Bite covers the next HP boundary and saves food without promoting the hunt',()=>{
 const run=scene();assert(run('bite>normal'));
 run('d.hp=bite;stepCom(a,now)');
 assert.equal(run('d.spawned'),false);assert.equal(run('a.hp'),170);
 assert.equal(run('a.inventory.ration'),1);assert.equal(run('a.characterSkillReadyAt'),run('now+90000'));
});
test('fish priority uses known present target and safe recovery, not unknown hunt state',()=>{
 const run=scene();
 for(const setup of [
  'a.enemy=null','a.enemy.generation++','d.area="港湾区画"','d.spawned=false','a.hp=actorMax(a,"hp")',
  'a.damageNotice={at:now,area:a.place}','a.statusEffects={purplePoison:{stacks:1}}','a.frozenUntil=now+1',
  'd.hp=bite+1','d.hp=bite;a.characterSkillReadyAt=now+1','d.hp=bite;d.diamondMantle=true',
  'a.equipment.weapon="practice_bow";a.equipmentAmmo.weapon=0',
  'd.equipment={accessory:Object.keys(EQUIPMENT_SPECIAL_EFFECTS).find(id=>EQUIPMENT_SPECIAL_EFFECTS[id].deadlyBalance)}',
 ]){
  const identity=scene();identity(setup);assert.equal(identity('comKnownFishFinish(a,d,now)'),null,setup);
 }
 assert.equal(run('comKnownFishFinish(a,d,now).skill'),null);
});
test('does not outrank a bigger carried heal or affect manual and ordinary enemies',()=>{
 const run=scene();
 run('var big=Object.keys(RECOVERY_ITEMS).find(id=>RECOVERY_ITEMS[id].group==="hp"&&RECOVERY_ITEMS[id].amount>150);a.bag=[{id:big,count:1}];syncInventory(a)');
 assert(run('usableCombatRecovery(a,now).heal>150'));
 assert.equal(run('comKnownFishFinish(a,d,now)'),null);
 assert.equal(run("comCharacterSkill(a,now,drones.dog,'drone')"),'outlaw_bite');
 run("S.character='jerk';S.place=a.place;S.level=15;S.hp=30;S.characterSkillReadyAt=0;var manual=strikeDrone(S,d,now,'outlaw_bite')");
 assert.equal(run('manual.marineHealing'),150);assert.equal(run('S.characterSkillReadyAt'),run('now+90000'));
});

function finalArea(r){
 r(`Object.assign(matchClock,{competitive:true,section:9,blocked:Object.keys(regionStock).filter(x=>x!==a.place),nextBlocked:[],sectionEndsAt:now+60000});
  S.place=a.place;for(const x of comActors)if(x!==a)x.place='待機所';
  a.hp=actorMax(a,'hp')-110;var food=Object.keys(RECOVERY_ITEMS).find(k=>RECOVERY_ITEMS[k].group==='hp'&&RECOVERY_ITEMS[k].amount===100);
  a.bag=[{id:food,count:1}];syncInventory(a);d.hp=normal;
  var searchBefore=matchStats(a).searches||0;`);
}
test('in the final area one known fish attack can substitute for a meal, not combine with a search',()=>{
 for(const boundary of ['normal','bite']){
  const r=scene();finalArea(r);r(`d.hp=${boundary};stepCom(a,now)`);
  assert.equal(r('d.spawned'),false);
  assert.equal(r("a.hp"),r("actorMax(a,'hp')"));
  assert.equal(r('a.inventory[food]'),1);
  assert.equal(r('matchStats(a).searches||0'),r('searchBefore'));
  assert.equal(r('a.characterSkillReadyAt'),boundary==='normal'?0:r('now+90000'));
  r('stepCom(a,now+1000)');
  assert.equal(r('matchStats(a).searches'),r('searchBefore+1'));
  assert.equal(r('a.inventory[food]'),1);
 }
});
test('the last-area fish exception cannot act on an unknown fish, under fire or too near the deadline',()=>{
 for(const block of ['a.enemy=null','a.enemy.generation++','a.leaveDanger=true','d.hp=bite+1',
  'a.damageNotice={at:now,area:a.place}','a.hp=actorMax(a,"hp")-40','matchClock.sectionEndsAt=now+500',
  'a.frozenUntil=now+500','d.area="港湾区画"','a.character="kaito"']){
  const r=scene();finalArea(r);r(block+';stepCom(a,now)');assert.equal(r('d.spawned'),true,block);
 }
});

test('Jerk saves Bite when a personally observed non-fish drone falls to the weakest guarded ordinary hit',()=>{
 const r=scene();
 r(`a.hp=actorMax(a,'hp');a.bag=[];syncInventory(a);var dog=drones.dog;
 Object.assign(dog,{area:a.place,hp:1,spawned:true,generation:9});a.enemy={kind:'dog',generation:9};
 var threshold=guardDamage(damageToDrone(DRONE_DEFS.dog,actorWeaponType(a),attackStatForType(a,actorWeaponType(a),now)-1,0,a));
 dog.hp=threshold;`);
 assert.equal(r("comCharacterSkill(a,now,dog,'drone')"),null);
 r('comFight(a,now)');
 assert.equal(r('dog.hp'),0);assert.equal(r('a.characterSkillReadyAt'),0);
 assert.equal(r('a.matchStats.droneAttacks'),1);assert.equal(r('a.matchStats.recoveryItems||0'),0);
});
test('a normal hit that falls short, a different contact, and a visible survival accessory do not suppress Bite',()=>{
 for(const change of ['dog.hp=threshold+1','a.enemy.generation++','dog.area="港湾区画"',
  'dog.equipment={accessory:Object.keys(EQUIPMENT_SPECIAL_EFFECTS).find(id=>EQUIPMENT_SPECIAL_EFFECTS[id].deadlyBalance)}']){
  const r=scene();r(`var dog=drones.dog;Object.assign(dog,{area:a.place,hp:1,spawned:true,generation:9});a.enemy={kind:'dog',generation:9};
   var threshold=guardDamage(damageToDrone(DRONE_DEFS.dog,actorWeaponType(a),attackStatForType(a,actorWeaponType(a),now)-1,0,a));
   `+change);
  assert.equal(r("comCharacterSkill(a,now,dog,'drone')"),'outlaw_bite',change);
 }
});

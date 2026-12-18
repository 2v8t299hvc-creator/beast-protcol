const assert=require('node:assert/strict'),{test}=require('node:test');
const {harness}=require('./helpers/game-harness.cjs');
function scene(){
 const {run}=harness();run(`Math.random=()=>.5;selectedCharacter='kaito';startSelectedCharacter();initializeComActors(PLAYABLE_CHARACTERS.length-1);
 matchClock.section=3;matchClock.sectionEndsAt=gameNow()+900000;matchClock.blocked=[];matchClock.nextBlocked=[];
 var a=comActors.find(x=>x.character==='bat'),d=drones.dog,now=gameNow(),victim=comActors.find(x=>x!==a);
 a.place='公園区画';a.level=10;a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');a.bag=[];a.masteryAttacks={bow:85,gun:85,fist:0};
 a.equipment={weapon:'azusa_bow'};a.equipmentAmmo={weapon:1};a.equipmentEffects={};a.characterSkillReadyAt=0;syncInventory(a);
 d.area=a.place;d.hp=100;d.spawned=true;d.generation=1; a.enemy={kind:'dog',generation:1};
 victim.place=a.place;victim.hp=actorMax(victim,'hp');observeOpponent(a,victim,now);`);
 return run;
}
test('an observed drone and PvP target cannot trigger a single-shot COM volley; two loaded still can',()=>{
 const run=scene();
 for(const night of [false,true]){
  run('isNightAt=()=>'+night);
  assert.equal(run("comCharacterSkill(a,now,d,'drone')"),null);
  assert.equal(run("comCharacterSkill(a,now,victim,'player')"),null);
  for(const weapon of ['azusa_bow','practice_gun']){
   run(`a.equipment.weapon='${weapon}';a.equipmentAmmo.weapon=2`);
   assert.equal(run("comCharacterSkill(a,now,d,'drone')"),'danse_macabre');
   assert.equal(run("comCharacterSkill(a,now,victim,'player')"),'danse_macabre');
   run("a.equipmentAmmo.weapon=1");
   assert.equal(run("comCharacterSkill(a,now,victim,'player')"),null);
  }
 }
});
test('COM kills the known weakened drone with a normal final shot; manual one-shot volley is unchanged',()=>{
 const run=scene();run('comFight(a,now)');
 assert.equal(run('d.hp'),0);assert.equal(run('a.equipmentAmmo.weapon'),0);assert.equal(run('a.characterSkillReadyAt'),0);
 run("S.character='bat';S.place=a.place;S.equipment={weapon:'azusa_bow'};S.equipmentAmmo={weapon:1};S.characterSkillReadyAt=0;var result=executeDanse(S,victim,now)");
 assert.equal(run('result.shots.length'),1);assert.equal(run('S.equipmentAmmo.weapon'),0);assert(run('S.characterSkillReadyAt>now'));
});

test('Nox uses one ordinary shot to finish a known drone when a short volley would waste rounds',()=>{
 for(const [night,loaded] of [[false,2],[false,3],[true,4]]){
  const run=scene();
  run(`isNightAt=()=>${night};Math.random=()=>.999;damageToDrone=()=>20;
   a.equipmentAmmo.weapon=${loaded};d.hp=8;
   var startHp=a.hp, cutoff=matchClock.sectionEndsAt;`);
  assert.equal(run("comCharacterSkill(a,now,d,'drone')"),null);
  run('comFight(a,now)');
  assert.equal(run('d.hp'),0);assert.equal(run('a.equipmentAmmo.weapon'),loaded-1);
  assert.equal(run('a.characterSkillReadyAt'),0);assert.equal(run('a.hp===startHp&&matchClock.sectionEndsAt===cutoff'),true);
 }
});
test('short-volley conservation does not suppress PvP or stronger volleys, or infer stale drone health',()=>{
 const run=scene();
 run('isNightAt=()=>false;damageToDrone=()=>20;d.hp=8;a.equipmentAmmo.weapon=4');
 assert.equal(run("comCharacterSkill(a,now,d,'drone')"),'danse_macabre');
 run('a.equipmentAmmo.weapon=3');
 assert.equal(run("comCharacterSkill(a,now,victim,'player')"),'danse_macabre');
 run('d.hp=11');
 assert.equal(run("comCharacterSkill(a,now,d,'drone')"),'danse_macabre');
 run('d.hp=8;d.generation++');
 assert.equal(run("comCharacterSkill(a,now,d,'drone')"),'danse_macabre');
});

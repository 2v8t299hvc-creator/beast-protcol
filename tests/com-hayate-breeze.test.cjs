const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function scene(){
 const {run}=harness();run(`startSelectedCharacter();matchClock.section=5;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
  var a=comActors[0],d=drones.bird,now=gameNow(),here='山岳区画';
  Object.assign(a,{character:'hayate',place:here,level:15,breezeStacks:2,breezeUntil:now+18000,characterSkillReadyAt:0,
   equipment:{weapon:'unerring_bow'},equipmentAmmo:{weapon:8},equipmentEffects:{},masteryAttacks:{bow:220},recoveryReadyAt:{},bag:[],bodyInjuries:{}});
  a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');syncInventory(a);
  Object.assign(d,{spawned:true,area:here,hp:3,generation:1});a.enemy={kind:'bird',generation:1};
  S.place=here;Math.random=()=>.999;attackRoll=()=>-1;`);
 return run;
}
test('finish a small drone through guard with a normal attack; retain wind and its movement discount',()=>{
 const r=scene();
 assert.equal(r('comCharacterSkill(a,now,d,"drone")'),null);
 r('comFight(a,now)');
 assert.equal(r('d.hp'),0);assert.equal(r('breezeStacks(a,now)'),2);assert.equal(r('a.characterSkillReadyAt'),0);
 assert.equal(r('a.equipmentAmmo.weapon'),7);
 assert.equal(r('movementStaminaCost(a,now,0)-movementStaminaCost(a,now)'),2);
});
test('tough opponents, expiring wind, one stack and useful four-stack recovery still fire as before',()=>{
 for(const setup of [
  'd.hp=DRONE_DEFS.bird.hp;a.level=1;a.masteryAttacks.bow=0;a.equipment.weapon="practice_bow"','a.breezeUntil=now+4000','a.breezeStacks=1','a.breezeStacks=4;a.st-=20;d.hp=8'
 ]){
  const r=scene();r(setup);assert.equal(r('comCharacterSkill(a,now,d,"drone")'),'gale_shoot',setup);
 }
 const r=scene();
 assert.equal(r('comCharacterSkill(a,now,S,"player")'),'gale_shoot');
 assert.equal(r('comCharacterSkill(a,now,{kind:"dragon",hp:1},"drone")'),'gale_shoot');
 assert.equal(r('comCharacterSkill(a,now,{kind:"dog",hp:1},"drone")'),'gale_shoot');
 assert.equal(r('a.breezeStacks'),2);
});

test('a larger known drone can also be finished without spending Hayate’s movement discount',()=>{
 const r=scene();
 r(`d=drones.scorpion;Object.assign(d,{spawned:true,area:here,hp:3,generation:17});a.enemy={kind:d.kind,generation:17};`);
 assert(r('DRONE_DEFS[d.kind].section>2'));
 assert.equal(r("comCharacterSkill(a,now,d,'drone')"),null);
 const before=r('JSON.stringify([a.hp,a.st,matchClock.sectionEndsAt])');
 r('comFight(a,now)');
 assert.equal(r('d.hp'),0);assert.equal(r('a.characterSkillReadyAt'),0);
 assert.equal(r('a.equipmentAmmo.weapon'),7);
 assert.equal(r('a.matchStats.droneAttacks'),1);assert.equal(r('a.matchStats.recoveryItems||0'),0);
 assert.equal(r('JSON.stringify([a.hp,a.st,matchClock.sectionEndsAt])'),before);
 assert.equal(r('movementStaminaCost(a,now,0)-movementStaminaCost(a,now)'),2);
});
test('do not conserve based on a different drone generation or without a ready shot',()=>{
 for(const tweak of ['a.enemy.generation++','d.area="森林区画"','d.spawned=false','a.equipmentAmmo.weapon=0']){
  const r=scene();r(tweak);
  assert.equal(r("comCharacterSkill(a,now,d,'drone')"),'gale_shoot',tweak);
 }
});

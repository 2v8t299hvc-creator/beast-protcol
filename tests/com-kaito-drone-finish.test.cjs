const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function setup(){
 const {run}=harness();run(`selectedCharacter='zakuro';startSelectedCharacter();matchClock.section=4;matchClock.sectionEndsAt=gameNow()+500000;matchClock.competitive=true;
 matchClock.nextBlocked=[];matchClock.blocked=[];S.place='森林区画';
 var k=comActors.find(x=>x.character==='kaito')||comActors[0],n=gameNow(),d=drones.bird;
 Object.assign(k,{character:'kaito',place:S.place,equipment:{weapon:'practice_gauntlet'},equipmentEffects:{},equipmentAmmo:{},bag:[],masteryAttacks:{fist:12},characterSkillReadyAt:0,hp:180,st:120});syncInventory(k);
 Object.assign(d,{spawned:true,hp:1,area:k.place,generation:6});k.enemy={kind:d.kind,generation:d.generation};
 Math.random=()=>.4;`);return run;
}
test('Kaito keeps the cooldown for a foe that can take a delayed counter',()=>{
 const r=setup();
 assert.equal(r("comCharacterSkill(k,n,d,'drone')"),null);
 assert.equal(r("comCharacterSkill(k,n,d,'player')"),'step_break');
 r('comFight(k,n)');
 assert.equal(r('d.hp'),0);assert.equal(r('k.characterSkillReadyAt'),0);
 r("Object.assign(d,{spawned:true,hp:100,area:k.place,generation:7,slowUntil:0});k.enemy={kind:d.kind,generation:d.generation};k.combatReadyAt=0;k.st=120;");
 assert.equal(r("comCharacterSkill(k,n+8000,d,'drone')"),'step_break');
 r('comFight(k,n+8000)');
 assert.equal(r('k.characterSkillReadyAt'),r('n+68000'));assert.equal(r('d.slowUntil'),r('n+13000'));
});
test('stale drone sightings or a target that may survive the minimum guarded hit never cause conservation',()=>{
 for(const setupCode of ["k.enemy.generation--","d.hp=100","d.area='山岳区画'"]){
  const r=setup();r(setupCode);assert.equal(r("comCharacterSkill(k,n,d,'drone')"),'step_break',setupCode);
 }
});

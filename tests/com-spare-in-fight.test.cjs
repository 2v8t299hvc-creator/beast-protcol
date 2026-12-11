const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function scene(transform){
 const {run}=harness(false,transform);
 run(`startSelectedCharacter();matchClock.competitive=true;matchClock.section=4;matchClock.sectionEndsAt=gameNow()+9000000;
 matchClock.blocked=[];matchClock.nextBlocked=[];
 var a=comActors[0], now=gameNow(), target=S;S.place='山岳区画';a.place=S.place;
 Object.assign(a,{character:'hyouga',level:15,hp:200,st:100,preferredWeaponType:'gun',equipment:{weapon:'practice_gun'},equipmentAmmo:{weapon:0},equipmentEffects:{weapon:{id:'practice_gun',durability:3}},bag:[{id:'practice_bow',count:1,ammo:0},{id:'super_wild_hammer',count:1,effects:{id:'super_wild_hammer',bonusAttack:24}}],masteryAttacks:{fist:0,hammer:220,gun:80,bow:0},recoveryReadyAt:{},bodyInjuries:{}});
 Object.assign(S,{character:'kaito',level:8,hp:125,equipment:{},equipmentAmmo:{},equipmentEffects:{},st:70,bodyInjuries:{}});
 syncInventory(a);observeOpponent(a,S,now);`);
 return run;
}
test('observed opponent makes COM swap an empty gun for a viable ready spare using one action',()=>{
 const r=scene();const before=r('S.hp');
 assert.equal(r('handleComCombatDecision(a,S,now,"player")'),true);
 assert.equal(r('a.equipment.weapon'),'super_wild_hammer');
 assert.equal(r('a.equipmentEffects.weapon.bonusAttack'),24);
 assert.equal(r('a.bag.find(x=>x.id==="practice_gun").effects.durability'),3);
 assert.equal(r('a.bag[0].id'),'practice_bow');
 assert.equal(r('a.preferredWeaponType'),'gun');
 assert.equal(r('S.hp'),before);
 assert.equal(r('a.lastDecision.action'),'swap');
 assert.match(r('a.lastDecision.reason'),/予備武器/);
 assert.notEqual(r('a.opponent'),null);
});
test('preserve reload and fists finish; no blind switch or switch into lethal retaliation',()=>{
 for(const setup of ['a.opponent=null','receive("bullets",5,null,a)','S.hp=1','a.hp=8','a.bag.splice(1)']){
  const r=scene();r(setup+';syncInventory(a);handleComCombatDecision(a,S,now,"player")');
  assert.equal(r('a.equipment.weapon'),'practice_gun',setup);
 }
 const r=scene();r('handleComCombatDecision(a,drones.bird,now,"drone")');
 assert.equal(r('a.equipment.weapon'),'practice_gun');
});

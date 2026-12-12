const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function scene(){
 const {run}=harness(false);
 run(`startSelectedCharacter();var a=comActors[0];
 a.character='bjorn';a.level=10;a.preferredWeaponType='hammer';a.equipment={weapon:'practice_hammer'};a.equipmentAmmo={};a.equipmentEffects={};a.masteryAttacks={hammer:80};
 a.bag=[{id:'steel_hammer',count:1,effects:{durability:8}},{id:'scrap',count:1},{id:'wood',count:1},{id:'wire',count:1},{id:'ration',count:1}];syncInventory(a);
 var plan={id:null,missing:{},needed:{}}, find={id:'steel_hammer',effects:{durability:7}};
 var wants=()=>comWants(a,find.id,plan,find);`);
 return run;
}
test('a carried, ready, healthier copy makes optional duplicate loot redundant only when bag space is scarce',()=>{
 const r=scene();assert.equal(r('wants()'),false);
 r('a.bag.pop();syncInventory(a)');assert.equal(r('wants()'),true);
 const s=scene();s('plan.needed.steel_hammer=2');assert.equal(s('wants()'),true);
});
test('better condition, meaningful remaining ammunition and a different weapon can still win a bag slot',()=>{
 const r=scene();r('find.effects.durability=10');assert.equal(r('wants()'),true);
 const t=scene();t("find.id='wild_hammer'");assert.equal(t('wants()'),true);
 const a=scene();
 a(`a.character='hyouga';a.preferredWeaponType='gun';a.equipment.weapon='practice_gun';a.equipmentAmmo.weapon=0;
  a.bag[0]={id:'handgun',count:1,ammo:0,effects:{durability:8}};
  find={id:'handgun',ammo:4,effects:{durability:7}};syncInventory(a);`);
 assert.equal(a('wants()'),true);
 a('a.bag[0].ammo=4;syncInventory(a)');assert.equal(a('wants()'),false);
});

const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function scene(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.competitive=true;matchClock.section=4;matchClock.sectionEndsAt=gameNow()+9000000;
 var a=comActors[0];S.place='山岳区画';a.place=S.place;
 a.equipment={body:'stinger_suit'};a.hp=120;
 S.equipment={weapon:'practice_gauntlet'};S.equipmentAmmo={};S.equipmentEffects={weapon:{id:'practice_gauntlet',durability:7}};
 S.bag=[{id:'practice_bow',count:1,ammo:0},{id:'practice_gauntlet',count:1},{id:'practice_hammer',count:1,effects:{id:'practice_hammer',durability:6}}];
 syncInventory();discoverOpponent(a);`);
 return run;
}
test('visible thorn armor exposes a one-tap sidegrade; only ready non-fist weapons are offered',()=>{
 const g=scene();
 assert.equal(g('combatThornCounter()'),true);
 assert.equal(g("$('combatFallbackBtn').hidden"),false);
 assert.equal(g("$('combatFallbackBtn').textContent"),'対トゲ装備');
 assert.equal(g('combatFallbackRows().map(x=>x.i).join()'),'2');
 g('showCombatFallback()');
 assert.match(g("$('modalBody').innerHTML"),/拳で当てると反撃/);
 assert.equal(g('S.equipment.weapon'),'practice_gauntlet');
 g("equipCombatFallback(2,'practice_hammer')");
 assert.equal(g('S.equipment.weapon'),'practice_hammer');
 assert.equal(g('S.equipmentEffects.weapon.durability'),6);
 assert.equal(g("S.bag.find(x=>x.id==='practice_gauntlet'&&x.effects?.durability===7).id"),'practice_gauntlet');
 assert.equal(g('combatThornCounter()'),false);
 assert.equal(g('S.enemy'),true);
});
test('uses only last observed armor and old contact controls cannot change gear',()=>{
 const g=scene();
 g('a.equipment.body=null;renderCombat()');
 assert.equal(g('combatThornCounter()'),true);
 g('showCombatFallback();clearPlayerEncounter();renderCombat();equipCombatFallback(2,"practice_hammer")');
 assert.equal(g('S.equipment.weapon'),'practice_gauntlet');
 assert.equal(g("$('combatFallbackBtn').hidden"),true);
});
test('closing, a new contact, or an identical-ID bag replacement cannot reuse an older button',()=>{
 const g=scene();
 g('showCombatFallback();var first=combatFallbackContext.serial;closeModal()');
 assert.equal(g("equipCombatFallback(2,'practice_hammer',first)"),false);
 assert.equal(g('S.equipment.weapon'),'practice_gauntlet');
 g('showCombatFallback();var previous=combatFallbackContext.serial;discoverOpponent(a,true);showCombatFallback()');
 assert.notEqual(g('combatFallbackContext.serial'),g('previous'));
 assert.equal(g("equipCombatFallback(2,'practice_hammer',previous)"),false);
 assert.equal(g('S.equipment.weapon'),'practice_gauntlet');
 g("S.bag[2]={id:'practice_hammer',count:1,effects:{id:'practice_hammer',durability:3}};syncInventory()");
 assert.equal(g("equipCombatFallback(2,'practice_hammer',combatFallbackContext.serial)"),false);
 assert.equal(g('S.equipment.weapon'),'practice_gauntlet');
 g("showCombatFallback();equipCombatFallback(2,'practice_hammer',combatFallbackContext.serial)");
 assert.equal(g('S.equipment.weapon'),'practice_hammer');
 assert.equal(g('S.equipmentEffects.weapon.durability'),3);
});

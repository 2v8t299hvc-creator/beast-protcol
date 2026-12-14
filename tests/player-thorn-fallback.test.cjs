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
test('one ready weapon with empty magazine and no reload can be equipped from the battle control alone',()=>{
 const g=scene();
 g("S.equipment.weapon='practice_bow';S.equipmentEffects={weapon:{id:'practice_bow',durability:7}};S.equipmentAmmo.weapon=0;S.bag=[{id:'practice_hammer',count:1,effects:{id:'practice_hammer',durability:6}}];syncInventory();renderCombat()");
 assert.match(g("$('combatFallbackBtn').textContent"),/持替/);
 assert.equal(g('S.equipment.weapon'),'practice_bow');
 const start=g('S.hp'),time=g('matchClock.sectionEndsAt');g('activateCombatFallback()');
 assert.equal(g('S.equipment.weapon'),'practice_hammer');
 assert.equal(g('S.equipmentEffects.weapon.durability'),6);
 assert.equal(g('S.hp'),start);assert.equal(g('matchClock.sectionEndsAt'),time);
 assert.equal(g('S.enemy'),true);assert.equal(g("$('back').classList.contains('on')"),false);
 assert.equal(g("S.bag.find(e=>e.id==='practice_bow').ammo"),0);
});
test('single choice remains a menu when a shot or reload remains; a stale direct control cannot equip',()=>{
 const g=scene();
 g("S.equipment.weapon='practice_bow';S.equipmentAmmo.weapon=1;S.bag=[{id:'practice_hammer',count:1}];syncInventory();renderCombat();activateCombatFallback()");
 assert.equal(g('S.equipment.weapon'),'practice_bow');assert.equal(g("$('back').classList.contains('on')"),true);
 g("closeModal();S.equipmentAmmo.weapon=0;renderCombat();S.bag[0]={id:'practice_hammer',count:1};syncInventory();activateCombatFallback()");
 assert.equal(g('S.equipment.weapon'),'practice_bow');
 g("S.bag.push({id:combatReloadOption().id,count:1});syncInventory();renderCombat()");
 assert.equal(g('combatDirectGear'),null);
});

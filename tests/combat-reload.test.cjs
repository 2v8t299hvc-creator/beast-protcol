const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
test('quick reload in combat only uses compatible ammo and keeps the contact open',()=>{
 const {run}=harness(),eq=(s,v)=>assert.equal(run(s),v,s);
 run(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;
 S.place='山岳区画';S.enemy=true;S.enemyKind='bird';S.ehp=50;
 S.equipment.weapon='practice_bow';S.equipmentAmmo.weapon=0;S.bag=[{id:'arrows',count:3},{id:'bullets',count:5}];syncInventory();closeModal();renderCombat();`);
 eq("$('combatReloadBtn').hidden",false);eq("$('combatReloadBtn').textContent",'装填 +3');
 run('S.busy=true;renderCombat();reloadCombatWeapon()');
 eq("$('combatReloadBtn').disabled",true);eq('S.equipmentAmmo.weapon',0);
 run('S.busy=false;S.pendingFound={};renderCombat();reloadCombatWeapon()');
 eq("$('combatReloadBtn').disabled",true);eq('S.equipmentAmmo.weapon',0);
 run('S.pendingFound=null;reloadCombatWeapon()');eq('S.equipmentAmmo.weapon',3);eq("S.inventory.arrows||0",0);eq("S.inventory.bullets",5);
 eq("$('combatReloadBtn').hidden",true);eq("S.enemy&&!$('back').classList.contains('on')",true);
 eq('matchStats(S).reloads',1);
 run("S.equipment.weapon='laser_rifle';renderCombat()");eq("$('combatReloadBtn').hidden",true);
 run("S.enemy=false;S.equipment.weapon='practice_bow';S.equipmentAmmo.weapon=0;receive('arrows',3);reloadCombatWeapon()");
 eq('S.equipmentAmmo.weapon',0);eq('S.inventory.arrows',3);
});

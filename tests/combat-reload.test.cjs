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

test('armor comparison uses the equipped slot and carried item, without equipping on inspect',()=>{
 const {run}=harness(),eq=(s,v)=>assert.equal(run(s),v,s);
 run(`startSelectedCharacter();matchClock.section=3;matchClock.sectionEndsAt=gameNow()+9000000;matchClock.blocked=[];S.place='山岳区画';S.equipment.body='archangel_robe';S.equipment.arm='steel_armguard';
 S.bag=[{id:'mad_doctor_gown',count:1},{id:'practice_bow',count:1}];syncInventory();showBag();`);
 const bag=run("$('modalBody').innerHTML");
 assert.equal((bag.match(/data-armor-compare/g)||[]).length,1);
 run('showItemStack(0,true)');
 const h=run("$('modalBody').innerHTML");
 for(const t of ['装備比較','防御 ＋1','大天使のローブ','大天使の加護','マッドドクターガウン','狂ったメス','← 所持品へ戻る','装備する'])assert(h.includes(t),t);
 eq("S.equipment.body",'archangel_robe');eq("S.bag[0].id",'mad_doctor_gown');
 eq('armorCompareHTML("practice_bow")','');assert(!h.includes('鋼鉄の腕保護帯'));
 run('S.equipment.body=null;showItemStack(0)');
 assert.match(run("$('modalBody').innerHTML"),/防御 ＋47.*未装備/s);
 run("equip('mad_doctor_gown',0)");eq('S.equipment.body','mad_doctor_gown');
});

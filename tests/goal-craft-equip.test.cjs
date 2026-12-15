const {test}=require('node:test'),assert=require('node:assert/strict'),{harness}=require('./helpers/game-harness.cjs');
function scene(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;matchClock.blocked=[];
 S.place='山岳区画';S.bag=[];S.equipment.weapon='glove';receive('scissors',1);syncInventory();setCraftTarget('reinforced');`);
 return run;
}
test('completed pinned gear can be equipped by its exact new instance without a bag detour',()=>{
 const r=scene();
 r(`var oldHp=S.hp,oldSt=S.st,oldClock=matchClock.sectionEndsAt,oldToken=S.actionToken;requestCraft('reinforced','glove');`);
 assert(r(`craftTargetView&&$('modalBody').innerHTML.includes('data-craft-equip=')&&craftedEquipOffer.entry===S.bag.at(-1)`));
 assert.equal(r(`S.equipment.weapon`),null);
 assert.equal(r(`S.inventory.scissors||0`),0);
 r(`var goalTicket=craftedEquipOffer.ticket;equipCraftedGear(goalTicket);`);
 assert.equal(r(`S.equipment.weapon`),'reinforced');
 assert(r(`!craftedEquipOffer&&oldHp===S.hp&&oldSt===S.st&&oldToken===S.actionToken&&oldClock===matchClock.sectionEndsAt`));
});
test('a stale receipt cannot equip after opening a new modal or change an already carried copy',()=>{
 const r=scene();
 r(`requestCraft('reinforced','glove');var ticket=craftedEquipOffer.ticket;showBag();equipCraftedGear(ticket)`);
 assert.equal(r(`S.equipment.weapon`),null);
 assert.equal(r(`S.inventory.reinforced`),1);
 r(`showCraftTarget()`);assert(!r(`$('modalBody').innerHTML.includes('data-craft-equip=')`));
});
test('a full bag clear-and-craft from a pinned recipe also returns to the same equip offer',()=>{
 const r=scene();
 r(`S.equipment.weapon='glove'; S.bag=[{id:'scissors',count:2},...Array.from({length:5},()=>({id:'stone',count:10}))];syncInventory();showCraftTarget();
 openCraftSpace('reinforced');var t=craftSpaceChoice.ticket,idx=craftSpaceChoice.rows[0].index;confirmCraftSpace(t,idx);`);
 assert(r(`craftTargetView&&craftedEquipOffer?.entry.id==='reinforced'`));
 r(`equipCraftedGear(craftedEquipOffer.ticket)`);
 assert.equal(r(`S.equipment.weapon`),'reinforced');
 assert.equal(r(`S.inventory.scissors`),1);
 assert.equal(r(`S.bag.length`),5);
});

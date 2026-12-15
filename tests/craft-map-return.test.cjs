const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function world(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=4;matchClock.sectionEndsAt=gameNow()+45000;S.place='森林区画';
 S.bag=[];syncInventory();S.equipment={};setCraftTarget('medical_stone');
 var state=()=>JSON.stringify([S.bag,S.inventory,S.equipment,S.place,S.hp,S.st,S.craftTarget,S.pendingFound,S.busy,matchClock.sectionEndsAt]);
 var back=()=>$('mapCraftHeaderReturn').hidden===false||$('modalBody').innerHTML.includes('returnFromCraftMap()');`);
 return run;
}
test('all materials from pinned goal gives a direct non-action return, including timer refresh',()=>{
 const r=world();
 assert(r(`$('modalBody').innerHTML.includes('onclick="openCraftTargetMap()"')`));
 r("var baseline=state();$('craftTargetDetails').open=true");
 assert(r('openCraftTargetMap() && back() && mapFocusedMaterial===null'));
 assert(r('showMap(false);back()&&state()===baseline'));
 assert(r("returnFromCraftMap() && craftTargetView && $('craftTargetDetails').open && state()===baseline"));
 assert.equal(r('returnFromCraftMap()'),false);
});
test('ordinary map stays unchanged and closing contextual map clears return',()=>{
 const r=world();
 assert(r("closeModal();showMap(false);!back()"));
 assert(r("showCraftTarget();openCraftTargetMap();closeModal();showMap(false);!back()"));
 assert(r("chooseMapMaterial('cell');back();"));
 assert(r("returnFromCraftMap() && craftTargetView"));
});
test('filtering and subsequently clearing still returns to original craft target, without stale end result',()=>{
 const r=world();
 assert(r("openCraftMaterialMap('cell','medical_stone')&&back()"));
 assert(r("chooseMapMaterial('');back()"));
 assert(r("returnFromCraftMap()&&craftTargetView"));
 assert(r("openCraftTargetMap();matchClock.ended=true;showMap(false);!back()"));
 assert.equal(r("returnFromCraftMap()"),false);
});

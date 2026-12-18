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

function localGoal(setup=''){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=3;matchClock.sectionEndsAt=gameNow()+50000;
  S.place='森林区画';S.hp=80;S.st=20;S.bag=[];S.equipment={weapon:'japanese_bow'};syncInventory();
  matchClock.blocked=[];matchClock.nextBlocked=[];for(const a of comActors)a.place='待機所';
  gameSetTimeout=()=>{}; var from=S.place,visit=S.locationVersion||0,cost=searchStaminaCost(S);
  ${setup};setCraftTarget('strong_bow');var tap=()=>searchCraftGoalHere('strong_bow','wood',from,visit);
  var spend=()=>JSON.stringify([S.hp,S.st,S.place,S.bag,S.equipment]);
  var local=()=>$('modalBody').innerHTML.includes('data-goal-local-search');`);
 return run;
}
test('pin with one local missing base material searches directly, for the same one action as the map',()=>{
 const r=localGoal(),old=localGoal();
 assert(r('local()'));
 assert(r(`$('modalBody').innerHTML.includes('木材をここで探す') && $('modalBody').innerHTML.includes('openCraftMaterialMap')`));
 assert(r("tap() && S.busy && S.st===20-cost && S.hp===80 && S.craftTarget==='strong_bow'"));
 assert(!r("tap()||$('back').classList.contains('on')"));
 assert(old("openCraftTargetMap()"));old("searchFocusedMap(Object.keys(regionStock).indexOf(from))");
 assert.equal(r('spend()'),old('spend()'));
});
test('missing source, known-empty, danger, other materials and stale operations keep ordinary map access',()=>{
 for(const step of [
  "S.place='工業区画'","observedDryAreas.add(S.place)","matchClock.nextBlocked=[S.place]",
  "S.equipment={};S.place='工業区画'","S.st=0","S.recoveryMode='stamina'","S.injuryUntil=gameNow()+5000","S.enemy=true"
 ]){
  const r=localGoal(step);
  assert(!r('local()'),step);
  assert(r(`$('modalBody').innerHTML.includes('openCraftTargetMap()')`),step);
  const b=r('spend()');assert.equal(r('tap()'),false,step);assert.equal(r('spend()'),b,step);
 }
 for(const stale of ["S.locationVersion=visit+1","S.craftTarget='medical_stone'","S.enemy=true","S.st=0","receive('wood',1)","closeModal()"]){
  const r=localGoal();assert(r('local()'));r(stale);const b=r('spend()');
  assert.equal(r('tap()'),false,stale);assert.equal(r('spend()'),b,stale);
 }
});

test('co-located missing inputs offer one ordinary search or the map, without choosing a drop',()=>{
 const {run:r}=harness();
 r(`startSelectedCharacter();matchClock.section=3;matchClock.sectionEndsAt=gameNow()+50000;
  S.place='戦闘演習区画';S.hp=80;S.st=20;S.bag=[];S.equipment={};syncInventory();
  matchClock.blocked=[];matchClock.nextBlocked=[];for(const a of comActors)a.place='待機所';
  gameSetTimeout=()=>{};var area=S.place,visit=S.locationVersion||0,cost=searchStaminaCost(S);
  setCraftTarget('simple_armguard');var ids=Object.keys(craftTargetPlan().missing).join(',');
  var tap=()=>searchCraftGoalHere('simple_armguard',ids,area,visit);`);
 assert(r(`ids==='cloth,scrap'&&$('modalBody').innerHTML.includes('ここで素材を探す（2種）')&&$('modalBody').innerHTML.includes('openCraftTargetMap()')`));
 assert(r(`receive('cloth',1);!tap()&&S.st===20&&!S.busy`));
 assert(r(`showCraftTarget();craftGoalLocalInput(craftTargetPlan())==='scrap'`));
 r(`S.bag=[];syncInventory();showCraftTarget();`);
 assert(r(`tap()&&S.busy&&S.st===20-cost&&S.hp===80&&S.bag.length===0&&S.place===area`));
 assert.equal(r('tap()'),false);
});

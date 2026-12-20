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

test('the equipment shortcut lists gear first without reordering the actual bag',()=>{
 const r=scene(),plain=s=>JSON.parse(r('JSON.stringify('+s+')'));
 r(`S.bag=[];syncInventory();for(const id of ['stone','wood','feather','rock_salt','reinforced','boots'])receive(id,1);
  var original=JSON.stringify(S.bag),priorClock=matchClock.sectionEndsAt,token=S.actionToken,hp=S.hp,st=S.st;
  showEquipment();`);
 assert.match(r("$('modalBody').innerHTML"),/data-equip-bag onclick="showBag\(true\)"/);
 assert.deepEqual(plain('bagDisplayIndices()'),[0,1,2,3,4,5]);
 assert.deepEqual(plain('bagDisplayIndices(true)'),[5,4,0,1,2,3]);
 const indices=()=>[...r("$('modalBody').innerHTML").matchAll(/data-bag-stack="(\d+)"/g)].map(x=>+x[1]);
 r('showBag(true)');assert.deepEqual(indices(),[5,4,0,1,2,3]);
 assert.match(r("$('modalBody').innerHTML"),/showItemStack\(4,'gear'\)/);
 r("showItemStack(4,'gear')");assert(r("!$('bagCompareHeaderReturn').hidden&&returnFromBagComparison()"));assert.deepEqual(indices(),[5,4,0,1,2,3]);
 r('showItemStack(4,true)');assert(r("!$('bagCompareHeaderReturn').hidden&&returnFromBagComparison()"));assert.deepEqual(indices(),[0,1,2,3,4,5]);
 r('showBag()');assert.deepEqual(indices(),[0,1,2,3,4,5]);
 r("showBag(true);");assert(r('original===JSON.stringify(S.bag)&&token===S.actionToken&&hp===S.hp&&st===S.st&&priorClock===matchClock.sectionEndsAt'));
 assert.match(r("$('modalBody').innerHTML"),/equipFromGearBag\('reinforced',4\)/);
 r("equip('reinforced',4)");assert.equal(r('S.equipment.weapon'),'reinforced');
 assert(r("S.inventory.stone===1&&S.inventory.boots===1&&S.inventory.glove===1&&!$('back').classList.contains('on')"));
});

test('return from a gear-first bag takes one non-action and is not shown in other modals',()=>{
 const r=scene();r(`receive('boots',1);receive('stone',1);showEquipment();var before=JSON.stringify([S.bag,S.inventory,S.equipment,S.hp,S.st,S.actionToken,matchClock.sectionEndsAt]);`);
 assert(r(`$('gearBagHeaderReturn').hidden&&returnFromGearBag()===false`));
 r('showBag()');assert(r(`$('gearBagHeaderReturn').hidden&&returnFromGearBag()===false`));
 r('showBag(true)');assert(r(`!$('gearBagHeaderReturn').hidden`));
 assert(r('returnFromGearBag()'));
 assert(r(`$('gearBagHeaderReturn').hidden&&$('modalBody').innerHTML.includes('data-equip-bag')&&before===JSON.stringify([S.bag,S.inventory,S.equipment,S.hp,S.st,S.actionToken,matchClock.sectionEndsAt])`));
 r('showBag(true);showItemStack(1,"gear");');assert(r(`$('gearBagHeaderReturn').hidden`));
 r('showBag(true);closeModal()');assert(r(`$('gearBagHeaderReturn').hidden&&returnFromGearBag()===false`));
 r('showBag(true);S.corpseVisit={};');assert(r('returnFromGearBag()===false'));
 r('showBag(true)');assert(r(`$('gearBagHeaderReturn').hidden`));
});

test('equipment derivatives reuse the header return without adding a row or consuming an action',()=>{
 const r=scene(),body=()=>r("$('modalBody').innerHTML");
 r(`showRecipesFor('glove',true);var before=JSON.stringify([S.bag,S.inventory,S.equipment,S.hp,S.st,S.actionToken,matchClock.sectionEndsAt]);`);
 assert(r(`!$('gearBagHeaderReturn').hidden`));
 assert.doesNotMatch(body(),/bp-derived-back|装備欄へ/);
 assert.match(body(),/data-request-craft="reinforced"/);
 assert(r('returnToEquipmentHeader()'));
 assert(r(`$('gearBagHeaderReturn').hidden&&$('modalBody').innerHTML.includes('data-equip-bag')&&before===JSON.stringify([S.bag,S.inventory,S.equipment,S.hp,S.st,S.actionToken,matchClock.sectionEndsAt])`));
 r(`showRecipesFor('glove');`);assert(r(`$('gearBagHeaderReturn').hidden&&!returnToEquipmentHeader()`));
 r(`showRecipesFor('glove',true);requestCraft('reinforced','glove');`);
 assert(r(`!$('gearBagHeaderReturn').hidden&&craftedEquipOffer?.entry.id==='reinforced'&&S.equipment.weapon==null&&S.inventory.reinforced===1`));
 r(`equipCraftedGear(craftedEquipOffer.ticket)`);assert(r(`S.equipment.weapon==='reinforced'&&$('gearBagHeaderReturn').hidden&&!returnToEquipmentHeader()`));
 r(`showRecipesFor('glove',true);S.pendingFound={};`);assert(r(`!returnToEquipmentHeader()`));
 r(`S.pendingFound=null;closeModal();`);assert(r(`!returnToEquipmentHeader()`));
 const html=require('node:fs').readFileSync('index.html','utf8');
 assert.match(html,/<button type="button" id="gearBagHeaderReturn" onclick="returnToEquipmentHeader\(\)" hidden>/);
});

const body="$('modalBody').innerHTML";
function reloadScene(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;matchClock.blocked=[];
 S.place='山岳区画';S.bag=[];S.equipment.weapon='practice_gun';S.equipmentAmmo.weapon=1;receive('bullets',3);syncInventory();
 showEquippedDetail('weapon','practice_gun');var end=matchClock.sectionEndsAt;`);
 return run;
}
test('weapon detail reloads once and stays on the exact shown weapon',()=>{
 const r=reloadScene();let html=r(body);
 assert.match(html,/data-equip-reload onclick="reloadFromEquipment\(\d+\)"/);
 assert.equal((html.match(/<small aria-hidden="true">1→4<\/small>/g)||[]).length,1);
 r("reloadFromEquipment(quickWornCraftScreen.ticket)");
 assert.equal(r("S.equipmentAmmo.weapon"),4);assert.equal(r("S.inventory.bullets||0"),0);
 assert.equal(r("S.matchStats.reloads"),1);assert.equal(r("matchClock.sectionEndsAt"),r('end'));
 assert.match(r(body),/bp-worn-detail/);assert.match(r(body),/disabled aria-label="[^"]+">予備なし <small aria-hidden="true">4\//);
 r("reloadFromEquipment(quickWornCraftScreen.ticket)");assert.equal(r("S.matchStats.reloads"),1);
});
test('listing, melee and infinite ammo keep the same available controls',()=>{
 const r=reloadScene();r("reloadWeapon('bullets')");assert.match(r(body),/bp-equipment-main/);
 for(const id of ['glove','laser_rifle']){
  r(`S.equipment.weapon='${id}';showEquippedDetail('weapon','${id}')`);
  assert.doesNotMatch(r(body),/data-equip-reload/);
 }
});

test('equipment screens show reserve shortage separately from a full magazine without changing actions',()=>{
 const {run:r}=harness(),html=()=>r("$('modalBody').innerHTML");
 r(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=2;
 S.place='山岳区画';S.bag=[{id:'arrows',count:3}];S.equipment.weapon='practice_gun';S.equipmentAmmo.weapon=1;syncInventory();`);
 const before=r('JSON.stringify([S.bag,S.equipmentAmmo,S.actionToken,S.hp,S.st,matchStats(S).reloads])');
 r('showEquipment()');assert.match(html(),/disabled aria-label="予備なし、装填済み 1\/\d+、予備 0">予備なし/);
 r("showEquippedDetail('weapon','practice_gun')");assert.match(html(),/disabled aria-label="[^"]+">予備なし <small aria-hidden="true">1\//);
 assert.equal(r('JSON.stringify([S.bag,S.equipmentAmmo,S.actionToken,S.hp,S.st,matchStats(S).reloads])'),before);
 r("S.equipmentAmmo.weapon=weaponCapacity('practice_gun',S);showEquipment()");
 assert.match(html(),/disabled aria-label="[^"]+">満装填 <small aria-hidden="true">/);
 r("S.equipmentAmmo.weapon=1;receive('bullets',2);showEquipment()");
 assert.match(html(),/aria-label="装填、装填済み 1\/\d+、予備 2、装填後 3\/\d+">装填/);
});

test('bag reload is available only for compatible reserved ammo; the displayed number is the real refill',()=>{
 const r=scene(), html=()=>r("$('modalBody').innerHTML");
 r(`S.bag=[];syncInventory();receive('bullets',20);receive('arrows',10);
  S.equipment.weapon='handgun';S.equipmentAmmo.weapon=3;showBag();`);
 assert.equal((html().match(/data-bag-reload/g)||[]).length,1);
 assert.match(html(),/reloadFromBag\('bullets',\d+\).*装填 ＋5/);
 assert.doesNotMatch(html(),/reloadFromBag\('arrows',\d+\)/);
 assert.match(html(),/data-bag-drop/);
 r(`showItemStack(1)`);assert.doesNotMatch(html(),/data-bag-reload/);
 r(`showItemStack(0)`);assert.match(html(),/装填 ＋5/);
 r(`var reloadCount=matchStats(S).reloads||0;reloadFromBag('bullets',bagReloadScreen.ticket);showBag();`);
 assert(r(`weaponAmmo()===8&&S.inventory.bullets===15&&S.inventory.arrows===10&&matchStats(S).reloads===reloadCount+1`));
 assert.match(html(),/data-bag-reload type="button" disabled .*満装填/);
 r(`S.equipment.weapon='japanese_bow';S.equipmentAmmo.weapon=6;showBag()`);
 assert.match(html(),/reloadFromBag\('arrows',\d+\).*装填 ＋2/);
 assert.doesNotMatch(html(),/reloadFromBag\('bullets',\d+\)/);
 r(`S.equipment.weapon='glove';showBag()`);
 assert.doesNotMatch(html(),/data-bag-reload/);
 assert.match(html(),/data-bag-drop/);
});

test('reopening a completed goal equips the single bag instance without a separate bag menu',()=>{
 const r=scene();
 r(`receive('reinforced',1);for(const id of ['stone','wood','feather','boots'])receive(id,1);
    var oldHp=S.hp,oldSt=S.st,oldClock=matchClock.sectionEndsAt,oldToken=S.actionToken,previous=S.bag.length;
    showCraftTarget();var goalTicket=craftedEquipOffer.ticket;`);
 assert.match(r(body),/data-goal-equip=/);
 assert.doesNotMatch(r(body),/完成：|data-craft-equip=/);
 assert(r(`craftedEquipOffer.entry===S.bag.find(x=>x.id==='reinforced')`));
 r(`equipCraftedGear(goalTicket)`);
 assert(r(`S.equipment.weapon==='reinforced'&&S.inventory.glove===1&&S.bag.length===previous&&
          oldHp===S.hp&&oldSt===S.st&&oldToken===S.actionToken&&oldClock===matchClock.sectionEndsAt`));
 r('showCraftTarget()');
 assert.doesNotMatch(r(body),/data-goal-equip=/);
});

test('a pinned gear shortcut rejects changed copies, movement, or an obsolete screen',()=>{
 for(const change of ["receive('reinforced',1)","S.place='森林区画'","showBag()","S.craftTarget='super_glove'"]){
  const r=scene();
  r(`receive('reinforced',1);showCraftTarget();var goalTicket=craftedEquipOffer.ticket;${change};equipCraftedGear(goalTicket)`);
  assert.equal(r('S.equipment.weapon'),'glove',change);
 }
 const r=scene();r("receive('reinforced',1);receive('reinforced',1);showCraftTarget()");
 assert.doesNotMatch(r(body),/data-goal-equip=/);
});

test('equipment bag brings empty slots first without shifting actual indexes or adding an equip step',()=>{
 const r=scene();
 r(`S.bag=[];syncInventory();for(const id of ['stone','wood_hammer','reinforced','rock_salt','feather','boots'])receive(id,1);
   var before=JSON.stringify(S.bag),deadline=matchClock.sectionEndsAt,hp=S.hp,st=S.st;showEquipment();showBag(true);`);
 const rows=()=>[...r("$('modalBody').innerHTML").matchAll(/data-bag-stack="(\d+)"/g)].map(x=>+x[1]);
 assert.deepEqual(rows(),[5,1,2,0,3,4]);
 assert.match(r("$('modalBody').innerHTML"),/data-bag-stack="5"[\s\S]*?equipFromGearBag\('boots',5\)/);
 assert(r('before===JSON.stringify(S.bag)&&deadline===matchClock.sectionEndsAt&&hp===S.hp&&st===S.st'));
 r("equipFromGearBag('boots',5)");
 assert.equal(r('S.equipment.legs'),'boots');
 assert(r('S.equipment.weapon==="glove"&&S.bag.length===5&&(S.inventory.boots||0)===0&&deadline===matchClock.sectionEndsAt'));
 assert.deepEqual(rows(),[1,2,0,3,4]);
 r("equipFromGearBag('boots',5)");assert.equal(r('S.equipment.legs'),'boots');
 r('showBag()');assert.deepEqual(rows(),[0,1,2,3,4]);
});

test('one bag reload stays in gear-first inventory and redraws the real remaining ammo',()=>{
 const r=reloadScene();
 r(`receive('bullets',20);receive('stone',1);receive('boots',1);
  S.equipment.weapon='handgun';S.equipmentAmmo.weapon=3;showBag(true);var first=bagReloadScreen.ticket;
  var before=matchStats(S).reloads||0;var filled=reloadFromBag('bullets',first);`);
 assert(r(`filled&&weaponAmmo()===8&&S.inventory.bullets===18&&matchStats(S).reloads===before+1&&matchClock.sectionEndsAt===end`));
 assert(r(`!$('gearBagHeaderReturn').hidden&&$('modalBody').innerHTML.includes('満装填')&&$('modalTitle').textContent.startsWith('🎒 所持品')`));
 assert.equal(r(`reloadFromBag('bullets',first)`),false);
 assert.equal(r('matchStats(S).reloads'),r('before+1'));
});
test('bag ammo detail stays open unless emptied; obsolete buttons cannot reload a replacement weapon',()=>{
 const r=reloadScene();
 r(`receive('bullets',20);showItemStack(0,true);var first=bagReloadScreen.ticket;
  S.equipment.weapon='handgun';var rejected=reloadFromBag('bullets',first);S.equipment.weapon='practice_gun';`);
 assert(r(`rejected===false&&S.equipmentAmmo.weapon===1&&(matchStats(S).reloads||0)===0`));
 r(`showItemStack(0,true);var mid=reloadFromBag('bullets',bagReloadScreen.ticket);`);
 assert(r(`mid&&!$('bagCompareHeaderReturn').hidden&&$('modalTitle').textContent.startsWith('📦 ')&&$('modalBody').innerHTML.includes('満装填')`));
 r(`S.bag=[];syncInventory();S.equipmentAmmo.weapon=1;receive('bullets',2);showItemStack(0,'gear');
  var empty=reloadFromBag('bullets',bagReloadScreen.ticket);`);
 assert(r(`empty&&weaponAmmo()===3&&!S.inventory.bullets&&!$('gearBagHeaderReturn').hidden&&$('modalTitle').textContent.startsWith('🎒 所持品')&&matchStats(S).reloads===2`));
});

test('a stale bag reload offer refreshes the shown amount without spending an action',()=>{
 for(const detail of [false,true]){
  const {run:r}=harness();
  r(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;
   S.place='山岳区画';S.enemy=false;S.equipment.weapon='practice_gun';S.equipmentAmmo.weapon=0;
   S.bag=[{id:'bullets',count:3}];syncInventory();
   ${detail?'showItemStack(0,true)':'showBag()'};var oldTicket=bagReloadScreen.ticket;
   var before=matchStats(S).reloads||0;`);
  assert.match(r("$('modalBody').innerHTML"),/装填 ＋3/);
  r(`S.bag[0].count=1;syncInventory();var ignored=reloadFromBag('bullets',oldTicket);`);
  assert.equal(r('ignored'),false);assert.equal(r('S.equipmentAmmo.weapon'),0);
  assert.equal(r('matchStats(S).reloads||0'),r('before'));
  assert.equal(r('bagReloadScreen.detail'),detail);
  assert.match(r("$('modalBody').innerHTML"),/装填 ＋1/);
  assert.equal(r("reloadFromBag('bullets',bagReloadScreen.ticket)"),true);
  assert.equal(r('S.equipmentAmmo.weapon'),1);assert.equal(r('matchStats(S).reloads'),r('before')+1);
 }
});

test('bag reload previews the exact final shot count, including partial and fully loaded magazines',()=>{
 const {run:r}=harness(); const html=()=>r("$('modalBody').innerHTML");
 r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
  matchClock.blocked=[];S.place='工業区画';S.equipment.weapon='handgun';
  S.equipmentAmmo.weapon=2;S.bag=[{id:'bullets',count:3},{id:'arrows',count:2}];syncInventory();showBag();`);
 assert.match(html(),/装填後 5\/8">装填 <small aria-hidden="true">2→5/);
 assert.equal((html().match(/data-bag-reload/g)||[]).length,1);
 r(`showItemStack(0,true);var quote=bagReloadScreen.ticket;var actions=S.actionToken;`);
 assert.match(html(),/装填後 5\/8">装填 <small aria-hidden="true">2→5/);
 assert(r(`reloadFromBag('bullets',quote)`));
 assert.equal(r('S.equipmentAmmo.weapon'),5);assert.equal(r('S.inventory.bullets||0'),0);assert.equal(r('S.inventory.arrows'),2);
 assert.equal(r('matchStats(S).reloads'),1);
 r(`S.bag=[{id:'bullets',count:5}];syncInventory();showBag();`);
 assert.match(html(),/装填後 8\/8">装填 <small aria-hidden="true">5→8/);
 assert(r(`reloadFromBag('bullets',bagReloadScreen.ticket)`));
 assert.equal(r('S.inventory.bullets'),2);
 assert.match(html(),/data-bag-reload type="button" disabled [^>]*>満装填 <small aria-hidden="true">8/);
 assert.equal(r('matchStats(S).reloads'),2);
});

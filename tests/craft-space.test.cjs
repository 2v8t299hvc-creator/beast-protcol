const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function fixture(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=1;matchClock.sectionEndsAt=gameNow()+900000;matchClock.competitive=false;matchClock.nextBlocked=[];
 S.place='商業区画';comActors.length=0;S.bag=[{id:'heated_oil',count:2},{id:'garlic',count:2},{id:'practice_bow',count:1,ammo:3,effects:{id:'practice_bow',wearAttacks:34,durability:4}},...['water','cloth','stone'].map(id=>({id,count:1}))];syncInventory();
 var r=recipes.find(x=>x.id==='fried_garlic'),before=JSON.stringify(S.bag),xp=S.xp;`);
 return run;
}
test('selecting one non-material stack completes the full craft and preserves the placed instance',()=>{
 const run=fixture();
 assert.equal(run('craftReadiness(r)'),'capacity');
 assert.equal(run('JSON.stringify(craftSpaceOptions(r).map(x=>x.index))'),'[2,3,4,5]');
 assert.match(run('craftRecipeHTML(r)'),/data-craft-space="fried_garlic"/);
 run('openCraftSpace(r.id);var t=craftSpaceChoice.ticket;');
 assert.equal(run('JSON.stringify(S.bag)'),run('before'));assert.match(run("$('modalBody').innerHTML"),/練習用の弓.*耐久4/);
 run('confirmCraftSpace(t,2);confirmCraftSpace(t,2)');
 assert.equal(run("S.inventory.fried_garlic"),8);assert.equal(run("S.inventory.heated_oil"),1);assert.equal(run("S.inventory.garlic"),1);assert.equal(run('S.bag.length'),6);
 assert.equal(run('S.xp-xp'),run('craftExperience(S,r)'));
 assert.equal(run("regionObjects[S.place].filter(o=>o.dropped&&o.id==='practice_bow').length"),1);
 assert.equal(run('S.found[0].ammo'),3);assert.equal(run('S.found[0].effects.wearAttacks'),34);
});
test('cancelled and stale choices, active combat, and a missing recipe ingredient do not drop or craft',()=>{
 const run=fixture();run('openCraftSpace(r.id);var t=craftSpaceChoice.ticket;returnCraftSpace(t);confirmCraftSpace(t,2)');
 assert.equal(run('JSON.stringify(S.bag)'),run('before'));
 run("openCraftSpace(r.id);t=craftSpaceChoice.ticket;S.enemy=true;confirmCraftSpace(t,2);S.enemy=false;S.place='森林区画';confirmCraftSpace(t,2);S.place='商業区画'");
 assert.equal(run('JSON.stringify(S.bag)'),run('before'));
 run('S.bag[0]={id:"heated_oil",count:0};syncInventory();confirmCraftSpace(t,2)');
 assert.equal(run('S.inventory.fried_garlic||0'),0);assert.equal(run('S.inventory.practice_bow'),1);
 run('S.bag[0]={id:"heated_oil",count:2};syncInventory();openCraftSpace(r.id);t=craftSpaceChoice.ticket;S.bag[2]={...S.bag[2]};confirmCraftSpace(t,2)');
 assert.equal(run('S.inventory.fried_garlic||0'),0);assert.equal(run('S.inventory.practice_bow'),1);
});
test('no shortcut if a single space cannot fit all outputs or outside the active field',()=>{
 const run=fixture();assert.equal(run('craftSpaceOptions({...r,count:1000}).length'),0);
 run("S.place='待機所'");assert.equal(run('craftSpaceOptions(r).length'),0);assert.doesNotMatch(run('craftRecipeHTML(r)'),/data-craft-space=/);
});
test('full stock discloses the ordinary oldest-item eviction before a choice',()=>{
 const run=fixture();run("S.found=Array.from({length:FIND_QUEUE_MAX},(_,i)=>({id:'wood',uid:'stock-'+i,count:1}));openCraftSpace(r.id);");
 assert.match(run("$('modalBody').innerHTML"),/古い品の表示が押し出されます/);
});

function wornFixture(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=1;matchClock.sectionEndsAt=gameNow()+900000;matchClock.competitive=false;matchClock.nextBlocked=[];
 S.place='工業区画';comActors.length=0;S.bag=[{id:'steel',count:1}];syncInventory();
 S.equipment.weapon='wood_hammer';S.equipmentEffects={weapon:equipmentInstanceEffects('wood_hammer',{wearAttacks:8,durability:3})};
 var r=recipes.find(x=>x.id==='steel_hammer');showCraft('weapon','hammer');`);return run;
}
test('a named button crafts directly from equipped gear and rechecks live availability',()=>{
 const run=wornFixture();
 run('showEquipment();');assert.match(run('$("modalBody").innerHTML'),/data-equip-craft/);
 run("showRecipesFor('wood_hammer',true)");
 const html=run('$("modalBody").innerHTML');
 assert.match(html,/data-request-craft="steel_hammer" onclick="requestCraft\('steel_hammer','wood_hammer'\)">🔧 装備中の.*を使って製作/);
 run("S.busy=true;requestCraft('steel_hammer','wood_hammer');S.busy=false");
 assert.equal(run('S.equipment.weapon'),'wood_hammer');assert.equal(run('S.inventory.steel'),1);
 run("requestCraft('steel_hammer','wood_hammer');requestCraft('steel_hammer','wood_hammer')");
 assert.match(run('$("modalTitle").textContent'),/ウッドハンマー.*製作/);
 assert.equal(run('S.equipment.weapon'),null);assert.equal(run('S.inventory.steel_hammer'),1);
 assert.equal(run('S.inventory.steel||0'),0);
});
test('a bag copy goes first, and a stale button cannot newly consume equipped gear',()=>{
 const run=wornFixture();
 run('receive("wood_hammer",1)');
 assert.doesNotMatch(run('craftRecipeHTML(r)'),/装備中の.*を使って製作/);
 run("S.bag=S.bag.filter(x=>x.id!=='wood_hammer');syncInventory();requestCraft(r.id,'')");
 assert.equal(run('S.inventory.steel'),1);assert.equal(run('S.equipment.weapon'),'wood_hammer');
 run('receive("wood_hammer",1);requestCraft(r.id,"")');
 assert.equal(run('S.equipment.weapon'),'wood_hammer');
 assert.equal(run('S.inventory.steel_hammer'),1);
});
test('the free-one-space confirmation also names worn gear before the combined action',()=>{
 const run=wornFixture();
 run('S.bag=[{id:"steel",count:2},...["water","wood","cloth","stone","fur"].map(id=>({id,count:1}))];syncInventory();');
 assert.equal(run('craftReadiness(r)'),'capacity');
 run('openCraftSpace(r.id);var t=craftSpaceChoice.ticket;');
 assert.match(run('$("modalBody").innerHTML'),/data-craft-worn/);
 run('confirmCraftSpace(t,1)');
 assert.equal(run('S.equipment.weapon'),null);assert.equal(run('S.inventory.steel_hammer'),1);
 assert.equal(run('S.found[0].id'),'water');
});

test('space choices and material-use warning precede the optional help',()=>{
 const run=wornFixture();
 run(`S.bag=[{id:"steel",count:2},...["water","wood","cloth","stone","fur"].map(id=>({id,count:1}))];syncInventory();openCraftSpace(r.id);`);
 const dialog=run("$('modalBody').innerHTML");
 assert.ok(dialog.indexOf('data-craft-worn')<dialog.indexOf('data-craft-space-slot'));
 assert.ok(dialog.indexOf('data-craft-space-slot')<dialog.indexOf('<details>'));
 assert.ok(dialog.indexOf('data-craft-space-back')<dialog.indexOf('<details>'));
 assert.equal([...dialog.matchAll(/data-craft-space-slot=/g)].length,5);
 const card=run('craftRecipeHTML(r)');
 assert.ok(card.indexOf('data-craft-space=')<card.indexOf('bp-craft-materials'));
});

test('derived crafting offers only the newly created gear, with no automatic equip or stale button',()=>{
 const run=wornFixture();
 run("receive('steel_hammer',1,{effects:{durability:2}});showEquipment();showRecipesFor('wood_hammer',true);requestCraft('steel_hammer','wood_hammer')");
 assert.match(run('$("modalBody").innerHTML'),/完成：.*data-craft-equip=.*装備する/);
 assert.equal(run('S.equipment.weapon'),null);
 assert.equal(run('S.inventory.steel_hammer'),2);
 run('var ticket=craftedEquipOffer.ticket;equipCraftedGear(ticket+1)');
 assert.equal(run('S.equipment.weapon'),null);
 run('equipCraftedGear(ticket)');
 assert.equal(run('S.equipment.weapon'),'steel_hammer');assert.equal(run('S.equipmentEffects.weapon.durability'),10);
 assert.equal(run('S.bag.find(x=>x.id==="steel_hammer").effects.durability'),2);
 run('equipCraftedGear(ticket)');
 assert.equal(run('S.equipmentEffects.weapon.durability'),10);
});
test('the crafted gear shortcut does not act after navigation, inventory change, or mid-action',()=>{
 for(const change of ["closeModal();showEquipment()", "takeFromBag('steel_hammer',1);receive('steel_hammer',1)", "S.busy=true", "S.place='医療区画'"]){
  const run=wornFixture();
  run("showRecipesFor('wood_hammer',true);requestCraft('steel_hammer','wood_hammer');var ticket=craftedEquipOffer.ticket");
  run(change);run('equipCraftedGear(ticket)');
  assert.equal(run('S.equipment.weapon'),null,change);
  assert.equal(run('S.inventory.steel_hammer'),1,change);
 }
});

test('full-bag derived crafting returns to the source and provides the new gear as a direct choice',()=>{
 const run=wornFixture();
 run(`S.bag=[{id:'steel',count:2},{id:'steel_hammer',count:1,effects:{durability:2}},...['water','wood','cloth','stone'].map(id=>({id,count:1}))];syncInventory();
 showRecipesFor('wood_hammer',true);var original=JSON.stringify(S.bag);
 openCraftSpace(r.id);var first=craftSpaceChoice.ticket;returnCraftSpace(first);`);
 assert.equal(run('derivedRecipeSource'),'wood_hammer');
 assert.equal(run('JSON.stringify(S.bag)'),run('original'));
 run('openCraftSpace(r.id);var second=craftSpaceChoice.ticket;confirmCraftSpace(second,2);confirmCraftSpace(second,2)');
 assert.equal(run('derivedRecipeSource'),'wood_hammer');
 assert.equal(run('S.equipment.weapon'),null);
 assert.equal(run('S.inventory.steel_hammer'),2);
 assert.equal(run('S.inventory.steel'),1);
 assert.equal(run('S.found[0].id'),'water');
 assert.match(run("$('modalBody').innerHTML"),/data-craft-equip=.*装備する/);
 run('equipCraftedGear(craftedEquipOffer.ticket)');
 assert.equal(run('S.equipment.weapon'),'steel_hammer');
 assert.equal(run('S.equipmentEffects.weapon.durability'),10);
 assert.equal(run('S.bag.find(x=>x.id==="steel_hammer").effects.durability'),2);
});

test('the bag recipe receipt equips exactly the newly made weapon, and keeps the broader material list',()=>{
 const run=wornFixture();
 run("showRecipesFor('steel');requestCraft('steel_hammer','wood_hammer')");
 assert.match(run("$('modalTitle').textContent"),/鋼鉄.*製作/);
 assert.equal(run('derivedRecipeEquipmentOnly'),false);
 assert.match(run("$('modalBody').innerHTML"),/完成：.*data-craft-equip/s);
 assert.equal(run('S.equipment.weapon'),null);
 run('equipCraftedGear(craftedEquipOffer.ticket)');
 assert.equal(run('S.equipment.weapon'),'steel_hammer');
 assert.equal(run('S.inventory.steel_hammer||0'),0);
});
test('making room from a bag recipe keeps its source on cancel and after crafting',()=>{
 const run=wornFixture();
 run(`S.bag=[{id:'steel',count:2},...['water','wood','cloth','stone','fur'].map(id=>({id,count:1}))];syncInventory();showRecipesFor('steel'); var original=JSON.stringify(S.bag);
 openCraftSpace(r.id);returnCraftSpace(craftSpaceChoice.ticket);`);
 assert.equal(run('derivedRecipeSource'),'steel');
 assert.equal(run('derivedRecipeEquipmentOnly'),false);
 assert.equal(run('JSON.stringify(S.bag)'),run('original'));
 run('openCraftSpace(r.id);var ticket=craftSpaceChoice.ticket;confirmCraftSpace(ticket,1);confirmCraftSpace(ticket,1)');
 assert.equal(run('derivedRecipeSource'),'steel');
 assert.equal(run('S.inventory.steel'),1);
 assert.equal(run('S.inventory.steel_hammer'),1);
 assert.equal(run('S.found[0].id'),'water');
 assert.equal(run('S.equipment.weapon'),null);
 assert.match(run("$('modalBody').innerHTML"),/完成：.*data-craft-equip/s);
});

test('clearing a bag slot keeps the related list and its regular-list origin',()=>{
 const run=fixture();
 run(`var pane={scrollTop:72},detail={open:true},recipeId='fried_garlic';
 showCraft('item','other');focusRelatedRecipe('heated_oil');
 var origin=craftOrigin;
 document.querySelector=selector=>selector==='#modalBody [data-related-source]'?{
  dataset:{relatedSource:'heated_oil'},querySelectorAll:()=>[{parentElement:{dataset:{recipeId}}}]
 }:selector==='.modal'?pane:null;
 document.querySelectorAll=selector=>selector==='#modalBody [data-craft-simple]'?[{dataset:{recipeId},querySelector:()=>detail}]:[];
 pane.scrollTop=72;openCraftSpace(r.id);detail.open=false;pane.scrollTop=0;returnCraftSpace(craftSpaceChoice.ticket);`);
 assert.equal(run('craftOrigin===origin&&detail.open&&pane.scrollTop===72'),true);
 assert.match(run("$('modalBody').innerHTML"),/data-related-source="heated_oil"/);
 assert.equal(run('JSON.stringify(S.bag)'),run('before'));
 run('openCraftSpace(r.id);var t=craftSpaceChoice.ticket;confirmCraftSpace(t,2);confirmCraftSpace(t,2)');
 assert.equal(run('craftOrigin===origin'),true);
 assert.equal(run('S.inventory.fried_garlic'),8);
 assert.equal(run('S.found.filter(x=>x.id==="practice_bow").length'),1);
 run('returnToCraft()');
 assert.equal(run('$("modalTitle").textContent'),'🔧 製作');
});

test('new equipment from a related list is an optional direct action with exact instance identity',()=>{
 for(const full of [false,true]){
  const run=wornFixture();
  run(`var pane={scrollTop:78};
   if(${full}){S.bag=[{id:'steel',count:2},{id:'steel_hammer',count:1,effects:{durability:2}},...['water','wood','cloth','stone'].map(id=>({id,count:1}))];syncInventory();}
   else receive('steel_hammer',1,{effects:{durability:2}});
   focusRelatedRecipe('steel');
   document.querySelector=(sel)=>sel==='#modalBody [data-related-source]'?{dataset:{relatedSource:'steel'},querySelectorAll:()=>[]}:sel==='.modal'?pane:null;
   if(${full}){openCraftSpace(r.id);confirmCraftSpace(craftSpaceChoice.ticket,2);}
   else requestCraft(r.id,'wood_hammer');`);
  assert.equal(run('S.equipment.weapon'),null);
  assert.equal(run('S.inventory.steel_hammer'),2);
  assert.match(run("$('modalBody').innerHTML"),/data-related-source="steel".*data-craft-equip=.*装備する/s);
  assert.equal(run('pane.scrollTop'),0);
  run('var ticket=craftedEquipOffer.ticket;equipCraftedGear(ticket);equipCraftedGear(ticket);');
  assert.equal(run('S.equipment.weapon'),'steel_hammer');assert.equal(run('S.equipmentEffects.weapon.durability'),10);
  assert.equal(run('S.bag.find(x=>x.id==="steel_hammer").effects.durability'),2);
 }
});
test('the related equipment receipt cannot act after closing or changing location',()=>{
 for(const after of ["returnToCraft()", "S.place='医療区画'", "S.busy=true"]){
  const run=wornFixture();
  run(`focusRelatedRecipe('steel');document.querySelector=sel=>sel==='#modalBody [data-related-source]'?{dataset:{relatedSource:'steel'}}:sel==='.modal'?{scrollTop:0}:null;
   requestCraft(r.id,'wood_hammer');var ticket=craftedEquipOffer.ticket;`);
  run(after);run('equipCraftedGear(ticket)');
  assert.equal(run('S.equipment.weapon'),null);assert.equal(run('S.inventory.steel_hammer'),1);
 }
});

test('regular gear crafting keeps its weapon tab and equips exactly the fresh instance with one additional action',()=>{
 for(const full of [false,true]){
  const run=wornFixture();
  run(`S.bag=[{id:'steel',count:${full?2:1}},{id:'steel_hammer',count:1,effects:{durability:2}},...${full?"['water','wood','cloth','stone']":"[]"}.map(id=>({id,count:1}))];
       syncInventory();showCraft('weapon','hammer');var moves=matchStats(S).crafts||0;`);
  assert.doesNotMatch(run("$('modalBody').innerHTML"),/data-craft-equip/);
  if(full)run('openCraftSpace(r.id);confirmCraftSpace(craftSpaceChoice.ticket,2)');
  else run("requestCraft('steel_hammer','wood_hammer')");
  assert.equal(run("$('modalTitle').textContent"),'🔧 製作');
  assert.equal(run('selectedCraftSubcategory'),'hammer');
  assert.equal(run('S.equipment.weapon'),null);
  assert.equal(run('S.inventory.steel_hammer'),2);
  assert.equal(run('matchStats(S).crafts'),run('moves+1'));
  assert.match(run("$('modalBody').innerHTML"),/data-craft-equip=.*装備する.*craftTabs/s);
  run('var t=craftedEquipOffer.ticket;equipCraftedGear(t);equipCraftedGear(t)');
  assert.equal(run('S.equipment.weapon'),'steel_hammer');
  assert.equal(run('S.equipmentEffects.weapon.durability'),10);
  assert.equal(run('S.bag.find(x=>x.id==="steel_hammer").effects.durability'),2);
  assert.equal(run('matchStats(S).crafts'),run('moves+1'));
 }
});
test('a regular craft offer cannot survive a tab change or a new action, and recovery crafts do not create one',()=>{
 for(const stop of ["selectRegularCraftTab('armor')","S.actionToken++"]){
  const run=wornFixture();
  run("showCraft('weapon','hammer');requestCraft('steel_hammer','wood_hammer');var t=craftedEquipOffer.ticket");
  run(stop);run('equipCraftedGear(t)');
  assert.equal(run('S.equipment.weapon'),null,stop);
  assert.equal(run('S.inventory.steel_hammer'),1,stop);
 }
 const run=wornFixture();
 run(`var meal=recipes.find(x=>x.id==='medium_ration');S.bag=Object.entries(meal.need).map(([id,count])=>({id,count}));
  syncInventory();showCraft(meal.category,recipeSubcategory(meal));requestCraft(meal.id,'');`);
 assert(run("S.inventory.medium_ration>0"));
 assert.equal(run('craftedEquipOffer'),null);assert.doesNotMatch(run("$('modalBody').innerHTML"),/data-craft-equip/);
});

test('cancelling bag space restores the regular or worn-item recipe card without taking a turn',()=>{
 for(const derived of [false,true]){
  const run=wornFixture();
  run(`S.bag=[{id:"steel",count:2},...["water","wood","cloth","stone","fur"].map(id=>({id,count:1}))];syncInventory();
   if(${derived})showRecipesFor('wood_hammer',true);
   var pane={scrollTop:112},detail={open:true},calls=[],listCard={dataset:{recipeId:r.id},querySelector:()=>detail};
   document.querySelector=sel=>sel==='.modal'?pane:sel==='#modalBody [data-craft-space="steel_hammer"]'?{focus(opts){calls.push(opts.preventScroll)}}:null;
   document.querySelectorAll=sel=>sel==='#modalBody [data-craft-simple] > details[open]'&&detail.open?[{parentElement:listCard}]:sel==='#modalBody [data-craft-simple]'?[listCard]:[];
   var beforeReturn=JSON.stringify([S.bag,S.equipment,S.actionToken,S.hp,S.st,S.xp,S.found]);
   openCraftSpace(r.id);var startsAtTop=pane.scrollTop===0, ticket=craftSpaceChoice.ticket;
   detail.open=false;pane.scrollTop=39;returnCraftSpace(ticket);confirmCraftSpace(ticket,1);`);
  assert.equal(run('startsAtTop'),true);
  assert.equal(run('detail.open&&pane.scrollTop===112&&calls.join() === "true"'),true);
  assert.equal(run('JSON.stringify([S.bag,S.equipment,S.actionToken,S.hp,S.st,S.xp,S.found])'),run('beforeReturn'));
  assert.match(run('$("modalBody").innerHTML'),/data-craft-space="steel_hammer"/);
  assert.equal(run('derivedRecipeSource'),derived?'wood_hammer':null);
 }
});

test('back from the full-bag picker restores the pinned recipe disclosures, position and actual button focus',()=>{
 const run=wornFixture();
 run(`S.bag=[{id:'steel',count:2},...['water','wood','cloth','stone','fur'].map(id=>({id,count:1}))];syncInventory();
  var pane={scrollTop:0},calls=[];
  document.querySelector=sel=>sel==='.modal'?pane:sel==='#modalBody [data-craft-space="steel_hammer"]'?{focus(opts){calls.push(opts.preventScroll)}}:null;
  setCraftTarget(r.id);$('craftTargetDetails').open=true;$('craftTargetRecipeDetails').open=true;
  $('craftTargetManage').open=false;pane.scrollTop=104;
  var start=JSON.stringify([S.bag,S.equipment,S.actionToken,S.hp,S.st,S.xp,S.found,matchClock.sectionEndsAt]);
  openCraftSpace(r.id);var top=pane.scrollTop,t=craftSpaceChoice.ticket;
  $('craftTargetDetails').open=false;$('craftTargetRecipeDetails').open=false;pane.scrollTop=30;
  returnCraftSpace(t);confirmCraftSpace(t,1);`);
 assert.equal(run('top'),0);
 assert.equal(run('craftTargetView&&S.craftTarget===r.id'),true);
 assert.equal(run("$('craftTargetDetails').open&&$('craftTargetRecipeDetails').open&&!$('craftTargetManage').open&&pane.scrollTop===104&&calls[0]===true"),true);
 assert.equal(run('JSON.stringify([S.bag,S.equipment,S.actionToken,S.hp,S.st,S.xp,S.found,matchClock.sectionEndsAt])'),run('start'));
 assert.match(run("$('modalBody').innerHTML"),/data-craft-space="steel_hammer"/);
});

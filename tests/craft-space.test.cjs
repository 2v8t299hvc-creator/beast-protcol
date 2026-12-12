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
test('a craft from equipped gear previews actual inputs and can cancel before any resources move',()=>{
 const run=wornFixture();
 assert.match(run('craftRecipeHTML(r)'),/data-craft-worn>素材にする装備中の品：.*自動で装備しません/);
 run('requestCraft(r.id);var t=craftWornChoice.ticket;');
 assert.match(run('$("modalBody").innerHTML'),/data-craft-worn-confirm/);
 assert.equal(run('S.equipment.weapon'),'wood_hammer');assert.equal(run('S.inventory.steel'),1);
 run('finishCraftWorn(t,false);finishCraftWorn(t,true)');
 assert.equal(run('S.equipment.weapon'),'wood_hammer');assert.equal(run('S.inventory.steel'),1);
 run('requestCraft(r.id);t=craftWornChoice.ticket;finishCraftWorn(t,true);finishCraftWorn(t,true)');
 assert.equal(run('S.equipment.weapon'),null);assert.equal(run('S.inventory.steel_hammer'),1);
 assert.equal(run('S.inventory.steel||0'),0);
});
test('a bag copy is used without warning; changes to worn gear state never confirm unexpectedly',()=>{
 const run=wornFixture();
 run('requestCraft(r.id);var t=craftWornChoice.ticket;S.equipmentEffects.weapon=equipmentInstanceEffects("wood_hammer");finishCraftWorn(t,true)');
 assert.equal(run('S.inventory.steel'),1);assert.equal(run('S.equipment.weapon'),'wood_hammer');
 run('finishCraftWorn(t,false);receive("wood_hammer",1);');
 assert.doesNotMatch(run('craftRecipeHTML(r)'),/data-craft-worn/);
 run('requestCraft(r.id)');
 assert.equal(run('S.equipment.weapon'),'wood_hammer');assert.equal(run('S.inventory.steel_hammer'),1);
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

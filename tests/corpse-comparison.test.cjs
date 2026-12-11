const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function open(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';S.busy=false;S.bag=[];syncInventory();S.equipment={weapon:'practice_bow'};S.equipmentAmmo={weapon:2};S.equipmentEffects={weapon:{}};S.masteryAttacks={bow:20,gun:0};
 var body=createCorpse('player','対戦相手',S.place,[{id:'wood',count:1},{id:'handgun',count:1,ammo:3,effects:{durability:7}},{id:'stone',count:2}]);
 openCorpse(body.id);var token=S.corpseVisit.token;`);
 return run;
}
test('weapon comparison is free, keeps its ammo and wear, and takes just that slot with no auto-equip',()=>{
 const r=open(), html=()=>r("$('modalBody').innerHTML");
 assert.match(html(),/compareCorpseGear\(1,/);
 r('compareCorpseGear(1,token)');assert.match(html(),/武器比較/);assert.match(html(),/戦利品の候補/);
 assert.match(html(),/装填 3\//);assert.equal(r('S.bag.length'),0);
 r('renderCorpse();confirmCorpseGear(1,token)');assert.equal(r('body.items.length'),3);
 r('compareCorpseGear(1,token);confirmCorpseGear(1,token);confirmCorpseGear(1,token)');assert.equal(r('body.items.length'),2);
 assert.equal(r('S.bag[0].id'), 'handgun');assert.equal(r('S.bag[0].ammo'),3);assert.equal(r('S.bag[0].effects.durability'),7);assert.equal(r('S.equipment.weapon'),'practice_bow');
});
test('an outdated compare or material button does not take a new item after COM alters visible slots',()=>{
 const r=open();
 r('compareCorpseGear(1,token);body.items.splice(0,1);confirmCorpseGear(1,token)');
 assert.equal(r('S.bag.length'),0);assert.equal(r('body.items.length'),2);
 assert.match(r("$('modalBody').innerHTML"),/compareCorpseGear\(0,/);
 r('body.items.splice(0,1);takeCorpseItem(1,token)');assert.equal(r('S.bag.length'),0);
 r('takeCorpseItem(0,token)');assert.equal(r('S.inventory.stone'),2);assert.equal(r('S.corpseVisit'),null);
});
test('the same confirmed instance goes to the local stock when the bag is full',()=>{
 const r=open();
 r(`for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);compareCorpseGear(1,token)`);
 assert.match(r("$('modalBody').innerHTML"),/ストックに置く/);
 r('confirmCorpseGear(1,token)');
 assert.equal(r('S.bag.length'),6);assert.equal(r('body.items.length'),2);
 assert.equal(r("S.found.find(x=>x.id==='handgun')?.ammo"),3);
 assert.equal(r("S.found.find(x=>x.id==='handgun')?.effects.durability"),7);
});

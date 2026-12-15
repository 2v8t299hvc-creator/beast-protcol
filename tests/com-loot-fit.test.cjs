const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function scene(){
 const {run}=harness(false);
 run(`startSelectedCharacter();var a=comActors.find(x=>x.character==='bjorn')||comActors[0],now=gameNow(),p='山岳区画';
 a.place=p;a.bag=[{id:'ration',count:1},{id:'cloth',count:1},{id:'scrap',count:1},{id:'wire',count:1},{id:'wood',count:1},{id:'kit',count:1}];syncInventory(a);
 var plan={id:null,missing:{ration:1,dragon_scale:1},needed:{cloth:1,scrap:1,wire:1,wood:1,kit:1,ration:2}};
 var body=createCorpse('drone','試験ドローン',p,[{id:'dragon_scale',count:1},{id:'ration',count:1}],now);
 a.loot=body.id;var world=regionObjects[p].length;
 `);
 return run;
}
test('a full-bag COM takes the later wanted meal that fits without giving up a gear material',()=>{
 const r=scene();
 assert.equal(r('comLoot(a,now,plan)'),true);
 assert.equal(r('a.inventory.ration'),2);
 assert.equal(r('a.bag.length'),6);
 assert.equal(r('body.items.length'),1);
 assert.equal(r('body.items[0].id'),'dragon_scale');
 assert.equal(r('regionObjects[p].length'),r('world'));
 assert.equal(r('a.loot'),r('body.id'));
});
test('normal first item remains first; protected, expired and no-capacity cases do not transfer loot',()=>{
 const r=scene();
 r('a.bag.pop();syncInventory(a);comLoot(a,now,plan)');
 assert.equal(r('a.inventory.dragon_scale'),1);
 assert.equal(r('a.inventory.ration'),1);
 for(const patch of ["S.corpseVisit={id:body.id}", "body.expiresAt=now-1","body.items.splice(1)","body.items[1].count=99"]){
  const e=scene();
  e(patch+";var before=JSON.stringify([a.bag,body.items]);");
  assert.equal(e('comLoot(a,now,plan)'),false,patch);
  assert.equal(e('JSON.stringify([a.bag,body.items])'),e('before'),patch);
 }
});
function dryLoot(extra=''){
 const r=scene();
 r(`a.character='hayate';a.preferredWeaponType='bow';a.equipment.weapon='azusa_bow';a.equipmentAmmo.weapon=0;
 a.hp=actorMax(a,'hp');a.bag.pop();syncInventory(a);
 body.items=[{id:'dragon_scale',count:1},{id:'practice_bow',count:1,ammo:5}];
 ${extra}`);
 return r;
}
test('a healthy COM with a dry bow uses its final free slot for a ready fallback, then equips it on a separate action',()=>{
 const r=dryLoot();
 assert.equal(r('comLoot(a,now,plan)'),true);
 assert.equal(r('a.equipment.weapon'),'azusa_bow');
 assert.equal(r('a.bag.at(-1).ammo'),5);
 assert.equal(r('body.items[0].id'),'dragon_scale');
 assert.equal(r('a.bag.length'),6);assert.equal(r('regionObjects[p].length'),r('world'));
 assert.equal(r('comEquipBetter(a,now+1000)'),true);
 assert.equal(r('a.equipment.weapon'),'practice_bow');
 assert.equal(r('a.equipmentAmmo.weapon'),5);assert.equal(r('a.bag.length'),6);
});
test('fallback does not replace compatible ammo, usable gear, emergency healing, or an already owned spare',()=>{
 for(const [extra,item] of [
  ["body.items.push({id:'arrows',count:4});plan.missing.arrows=4",'arrows'],
  ["a.equipmentAmmo.weapon=1",'dragon_scale'],
  ["a.hp=actorMax(a,'hp')*.3;body.items.unshift({id:'ration',count:1})",'ration'],
  ["a.bag[3]={id:'practice_bow',count:1,ammo:4};syncInventory(a)",'dragon_scale'],
  ["body.items[1].ammo=0",'dragon_scale']
 ]){
  const r=dryLoot(extra);const before=r(`actorOwned(a,'${item}')`);assert.equal(r('comLoot(a,now,plan)'),true,extra);
  assert(r(`actorOwned(a,'${item}')>${before}`),extra);
 }
 const r=dryLoot("a.bag.push({id:'kit',count:1});syncInventory(a);body.items.unshift({id:'ration',count:1})");
 assert(r('comLoot(a,now,plan)'));assert.equal(r('a.inventory.ration'),2);
});

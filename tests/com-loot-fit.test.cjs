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
test('a dry COM ranks two fitting ready spares by equipped-instance value, not corpse order',()=>{
 for(const rev of [false,true]){
  const r=dryLoot(`a.masteryAttacks.bow=180;
   var ideal={id:'mighty_bow',count:1,ammo:4,effects:{durability:10}},weak=body.items[1];
   body.items=${rev?'[ideal,weak]':'[weak,ideal]'};var st0=a.st,hp0=a.hp;`);
  assert(r('comWeaponValue(a,ideal.id,equipmentInstanceEffects(ideal.id,ideal.effects))>comWeaponValue(a,weak.id,equipmentInstanceEffects(weak.id,weak.effects))'));
  assert.equal(r('comLoot(a,now,plan)'),true);
  assert.equal(r('a.bag.at(-1).id'),'mighty_bow');
  assert.equal(r('a.bag.at(-1).ammo'),4);
  assert.equal(r('body.items.length'),1);
  assert.equal(r('body.items[0].id'),'practice_bow');
  assert.equal(r('a.equipment.weapon'),'azusa_bow');
  assert.equal(r('a.st'),r('st0'));assert.equal(r('a.hp'),r('hp0'));
  assert.equal(r('comEquipBetter(a,now+1000)'),true);
  assert.equal(r('a.equipment.weapon'),'mighty_bow');
  assert.equal(r('a.equipmentAmmo.weapon'),4);
 }
});
test('matching loose ammunition still wins over two fitting alternatives',()=>{
 const r=dryLoot("body.items.push({id:'mighty_bow',count:1,ammo:4},{id:'arrows',count:4});plan.missing.arrows=4");
 assert.equal(r('comLoot(a,now,plan)'),true);
 assert.equal(r('a.inventory.arrows'),4);
 assert.equal(r('a.equipment.weapon'),'azusa_bow');
 assert.equal(r('body.items.filter(x=>x.ammo>0).length'),2);
});

function lastAmmo(extra=''){
 const r=dryLoot();
 r(`matchClock.competitive=true;matchClock.section=8;matchClock.sectionEndsAt=now+60000;
 matchClock.blocked=Object.keys(regionStock).filter(k=>k!==a.place);matchClock.nextBlocked=[];
 S.place=a.place;a.st=100;a.opponent=null;body.items=[{id:'dragon_scale',count:1},{id:'bullets',count:4},{id:'arrows',count:4}];
 var h0=a.hp,st0=a.st,search0=a.searches;Math.random=()=>0;${extra}`);
 return r;
}
test('COM refills from its known final-zone body, then reloads and searches on separate turns',()=>{
 const r=lastAmmo();
 r('stepCom(a,now)');
 assert.equal(r('a.inventory.arrows'),4);assert.equal(r('a.equipmentAmmo.weapon'),0);
 assert.equal(r('body.items.length'),2);assert.equal(r('a.st'),r('st0'));assert.equal(r('a.hp'),r('h0'));
 assert.equal(r('a.opponent'),null);assert.equal(r('a.searches'),r('search0'));
 r('stepCom(a,now+3000)');
 assert.equal(r('a.equipmentAmmo.weapon'),4);assert.equal(r('a.opponent'),null);assert.equal(r('a.searches'),r('search0'));
 r('stepCom(a,now+6000)');
 assert.equal(r('a.searches'),r('search0+1'));
 assert.equal(r('a.opponent?.id'),r('S.id'));
 assert.equal(r('a.equipmentAmmo.weapon'),4);
});
test('known final-zone ammo never opens an unknown, contested, stale or unusable corpse',()=>{
 for(const extra of [
  "a.loot=null","body.area='住宅区画'","body.expiresAt=now","S.corpseVisit={id:body.id}",
  "a.equipmentAmmo.weapon=2","a.inventory.arrows=2","body.items.pop()",
  "a.bag.push({id:'kit',count:1});syncInventory(a)","a.hp*=.4","a.frozenUntil=now+1000",
  "a.opponent={id:S.id}","matchClock.blocked.pop()"
 ]){
  const r=lastAmmo(extra),before=r('JSON.stringify([a.bag,body.items,a.st,a.hp,a.searches])');
  assert.equal(r('comTakeKnownFinalAmmo(a,now)'),false,extra);
  assert.equal(r('JSON.stringify([a.bag,body.items,a.st,a.hp,a.searches])'),before,extra);
 }
});
test('recovery and ready spare stay ahead of final corpse ammunition',()=>{
 const emergency=lastAmmo("a.hp=Math.floor(a.hp*.3)");
 emergency('stepCom(a,now)');
 assert.equal(emergency('a.inventory.arrows'),undefined);
 assert(emergency('a.hp>h0*.3'));assert.equal(emergency('a.searches'),emergency('search0'));
 const spare=lastAmmo("a.bag[3]={id:'mighty_bow',count:1,ammo:3};a.masteryAttacks.bow=220;syncInventory(a)");
 spare('stepCom(a,now)');
 assert.equal(spare('a.equipment.weapon'),'mighty_bow');
 assert.equal(spare('a.inventory.arrows'),undefined);
 assert.equal(spare('a.searches'),spare('search0'));
});


test('ordinary corpse favors fitting compatible ammo with no spare on the body; pickup and reload stay separate',()=>{
 for(const [id,weapon,type] of [['arrows','azusa_bow','bow'],['bullets','practice_gun','gun']]){
  const r=dryLoot(`a.equipment.weapon='${weapon}';a.preferredWeaponType='${type}';a.equipmentEffects={};
   body.items=[{id:'dragon_scale',count:1},{id:'${id}',count:4}];plan.missing['${id}']=4;
   var before=JSON.stringify([a.st,a.hp,a.searches,a.hpRegenTotal]);`);
  assert.equal(r('comLoot(a,now,plan)'),true);
  assert.equal(r(`a.inventory.${id}`),4);
  assert.equal(r('a.equipmentAmmo.weapon'),0);
  assert.equal(r('body.items.map(x=>x.id).join(",")'),'dragon_scale');
  assert(r('JSON.stringify([a.st,a.hp,a.searches,a.hpRegenTotal])===before'));
  assert.equal(r('reloadActor(a,now+3000)'),4);
  assert.equal(r('a.equipmentAmmo.weapon'),4);assert.equal(r(`a.inventory.${id}||0`),0);
 }
});
test('ammo-only priority preserves the normal pickup order with a loaded spare, loose reserve, wrong ammo, or low HP',()=>{
 for(const patch of [
  "a.bag[3]={id:'practice_bow',count:1,ammo:4};syncInventory(a)",
  "a.bag[3]={id:'arrows',count:1};syncInventory(a)",
  "a.equipmentAmmo.weapon=1",
  "body.items[1].id='bullets';plan.missing.bullets=2",
  "a.hp=actorMax(a,'hp')*.4"
 ]){
  const r=dryLoot(`body.items=[{id:'dragon_scale',count:1},{id:'arrows',count:4}];plan.missing.arrows=4;${patch}`);
  assert.equal(r('comLoot(a,now,plan)'),true,patch);
  assert.equal(r('a.inventory.dragon_scale'),1,patch);
  assert.equal(r('body.items.length'),1,patch);
 }
});

test('a break-prone carried spare no longer blocks a healthy replacement when the bow runs dry',()=>{
 for(const [durability,wear,expect] of [[0,160,'practice_bow'],[1,160,'practice_bow'],[1,0,'dragon_scale'],[7,160,'dragon_scale']]){
  const r=dryLoot(`a.bag[3]={id:'mighty_bow',count:1,ammo:4,effects:{durability:${durability},wearAttacks:${wear}}};syncInventory(a);
   var stats0=JSON.stringify([a.hp,a.st,a.equipmentAmmo.weapon,a.searches]);`);
  assert.equal(r('comLoot(a,now,plan)'),true);
  assert.equal(r('a.bag.at(-1).id'),expect);
  assert.equal(r('a.equipment.weapon'),'azusa_bow');
  assert.equal(r('body.items.length'),1);
  assert.equal(r('JSON.stringify([a.hp,a.st,a.equipmentAmmo.weapon,a.searches])'),r('stats0'));
 }
});
test('a break-prone corpse spare gets no emergency priority over a healthy option or ordinary loot',()=>{
 const r=dryLoot("body.items[1].effects={durability:1,wearAttacks:160}");
 assert.equal(r('comWantsReadyFallback(a,body.items[1].id,body.items[1])'),false);
 assert.equal(r('comLoot(a,now,plan)'),true);
 assert.equal(r('a.inventory.dragon_scale'),1);
 assert.equal(r('body.items[0].effects.durability'),1);
 const t=dryLoot("a.bag[3]={id:'mighty_bow',count:1,ammo:5,effects:{durability:0,bonusAttack:100}};syncInventory(a)");
 assert.equal(t('comWeaponSwapGain(a,a.bag[3])'),0);
 assert(t('comLoot(a,now,plan)'));
 assert.equal(t('a.equipmentAmmo.weapon'),0);
 assert(t('comEquipBetter(a,now+3000)'));
 assert.equal(t('a.equipment.weapon'),'practice_bow');
 assert.equal(t('a.equipmentAmmo.weapon'),5);
 assert.equal(t('a.bag.find(x=>x.id==="mighty_bow").effects.durability'),0);
});


test('after pickup COM equips the intact fallback instead of a stronger last-swing bow, but uses a sole usable spare',()=>{
 const make=extra=>dryLoot("a.bag[3]={id:'mighty_bow',count:1,ammo:5,effects:{durability:1,wearAttacks:160,bonusAttack:100}};syncInventory(a);"+extra);
 const safe=make("");
 assert(safe('comLoot(a,now,plan)'));
 assert.equal(safe('a.equipment.weapon'),'azusa_bow');
 assert(safe('comEquipBetter(a,now+3000)'));
 assert.equal(safe('a.equipment.weapon'),'practice_bow');
 assert.equal(safe('a.equipmentAmmo.weapon'),5);
 assert.equal(safe('a.bag.find(x=>x.id==="mighty_bow").effects.durability'),1);
 const sole=make("");
 assert(sole('comEquipBetter(a,now)'));
 assert.equal(sole('a.equipment.weapon'),'mighty_bow');
});

test('dry COM takes a ready intact spare before loose rounds for a break-prone bow',()=>{
 for(const [durability,wear,hasSpare,expected] of [[1,160,true,'practice_bow'],[7,160,true,'arrows'],[1,0,true,'arrows'],[1,160,false,'arrows']]){
  const r=dryLoot(`a.equipmentEffects={weapon:{durability:${durability},wearAttacks:${wear}}};
    body.items.unshift({id:'arrows',count:4});plan.missing.arrows=4;${!hasSpare?"body.items.pop();":""}
    var before=JSON.stringify([a.hp,a.st,a.equipment.weapon,a.equipmentAmmo.weapon,a.searches]);`);
  assert.equal(r('comLoot(a,now,plan)'),true);
  assert.equal(r('a.bag.at(-1).id'),expected);
  assert.equal(r('body.items.length'),hasSpare?2:1);
  assert.equal(r('JSON.stringify([a.hp,a.st,a.equipment.weapon,a.equipmentAmmo.weapon,a.searches])'),r('before'));
  if(expected==='practice_bow'){
   assert.equal(r('comEquipBetter(a,now+3000)'),true);
   assert.equal(r('a.equipment.weapon'),'practice_bow');
   assert.equal(r('a.equipmentAmmo.weapon'),5);
   assert.equal(r('a.inventory.arrows'),undefined);
  }
 }
});

test('dry COM prefers compatible rounds over a backup that must also reload',()=>{
 const r=dryLoot(`a.equipmentEffects={weapon:{durability:1,wearAttacks:160}};
   a.bag[3]={id:'bullets',count:4};syncInventory(a);
   body.items=[{id:'arrows',count:4},{id:'practice_gun',count:1,ammo:0}];plan.missing.arrows=4;
   var before=a.equipmentAmmo.weapon;`);
 assert.equal(r('comLoot(a,now,plan)'),true);
 assert.equal(r('a.bag.at(-1).id'),'arrows');
 assert.equal(r('a.equipmentAmmo.weapon'),r('before'));
});

test('a full-bag COM can wear one useful armor from an observed corpse into an empty slot without dropping materials',()=>{
 const r=scene();
 r(`a.equipment.arm=null;
 body.items=[{id:'dragon_scale',count:1},{id:'steel_armguard',count:1,effects:{defenseMark:2}},{id:'basic_armguard',count:1}];
 var old=JSON.stringify(a.bag),hp=a.hp,st=a.st;
 var took=comLoot(a,now,plan);`);
 assert(r('took&&a.equipment.arm==="steel_armguard"&&a.equipmentEffects.arm.defenseMark===2'));
 assert(r('a.bag.length===6&&JSON.stringify(a.bag)===old&&a.hp===hp&&a.st===st&&regionObjects[p].length===world'));
 assert(r('body.items.length===2&&body.items[0].id==="dragon_scale"&&a.loot===body.id'));
 assert(r('a.matchEvents.filter(x=>x.type==="equip").length===1&&!(a.matchStats.moves||0)&&!(a.matchStats.recoveryItems||0)'));
});
test('fitting food, occupied armor, multiple copies, stale and unsafe loot never use the empty-arm shortcut',()=>{
 for(const edit of [
  "body.items.push({id:'ration',count:1})","a.equipment.arm='basic_armguard'","body.items[1].count=2",
  "body.expiresAt=now-1","S.corpseVisit={id:body.id}","a.opponent={id:S.id}",
  "a.enemy={kind:'dog',generation:1}","a.damageNotice={at:now,area:a.place}","plan.needed.steel_armguard=1"
 ]){
  const r=scene();r("a.equipment.arm=null;body.items=[{id:'dragon_scale',count:1},{id:'steel_armguard',count:1}];"+edit+";comLoot(a,now,plan)");
  assert.notEqual(r('a.equipment.arm'),'steel_armguard',edit);
  if(edit.includes("push"))assert(r('a.inventory.ration===2'));
 }
});

test('field COM benches a loaded last-swing bow for its intact spare and will not swap back next turn',()=>{
 const r=dryLoot(`a.equipmentAmmo.weapon=5;
 a.equipmentEffects={weapon:{id:'azusa_bow',durability:1,wearAttacks:160,bonusAttack:0}};
 a.bag[0]={id:'practice_bow',count:1,ammo:4,effects:{durability:12,wearAttacks:0}};syncInventory(a);
 var before=JSON.stringify([a.hp,a.st,a.place,a.searches,body.items]);`);
 assert(r("comWeaponValue(a,'azusa_bow')>comWeaponValue(a,'practice_bow',a.bag[0].effects)"));
 assert(r('comEquipBetter(a,now)'));
 assert(r("a.equipment.weapon==='practice_bow'&&a.equipmentAmmo.weapon===4&&a.bag.some(x=>x.id==='azusa_bow'&&x.ammo===5&&x.effects.durability===1)"));
 assert.equal(r('comEquipBetter(a,now+3000)'),false);
 assert.equal(r('JSON.stringify([a.hp,a.st,a.place,a.searches,body.items])'),r('before'));
});
test('field COM leaves a reliable bow alone and does not force an empty or incompatible spare',()=>{
 for(const [wear,spare,ammo] of [[0,'practice_bow',4],[160,'practice_bow',0],[160,'practice_gun',4]]){
  const r=dryLoot(`a.equipmentAmmo.weapon=5;
  a.equipmentEffects={weapon:{id:'azusa_bow',durability:1,wearAttacks:${wear}}};
  a.bag[0]={id:'${spare}',count:1,ammo:${ammo},effects:{durability:12,wearAttacks:0}};syncInventory(a);`);
  assert.equal(r('comEquipBetter(a,now)'),false);
  assert.equal(r('a.equipment.weapon'),'azusa_bow');
 }
});

function emptyWeaponLoot(extra=''){
 const r=scene();
 r(`a.character='hayate';a.preferredWeaponType='bow';a.equipment.weapon=null;delete a.equipmentAmmo.weapon;
 a.masteryAttacks.bow=180;var weak={id:'practice_bow',count:1,ammo:3,effects:{durability:8,wearAttacks:30}},
 ideal={id:'mighty_bow',count:1,ammo:4,effects:{durability:10,wearAttacks:12}};
 body.items=[{id:'dragon_scale',count:1},weak,ideal];${extra}
 var before=JSON.stringify([a.hp,a.st,a.bag,a.place,a.searches,regionObjects[p].length]);`);
 return r;
}
test('unarmed full-bag COM can equip the best ready compatible observed loot without discarding its build',()=>{
 for(const order of ['', 'body.items.reverse();']){
  const r=emptyWeaponLoot(order);
  assert(r("comWants(a,ideal.id,plan,ideal)&&comWeaponValue(a,ideal.id,ideal.effects)>comWeaponValue(a,weak.id,weak.effects)"));
  assert.equal(r('comLoot(a,now,plan)'),true);
  assert.equal(r('a.equipment.weapon'),'mighty_bow');
  assert.equal(r('a.equipmentAmmo.weapon'),4);
  assert.equal(r('a.equipmentEffects.weapon.durability'),10);
  assert.equal(r('a.equipmentEffects.weapon.wearAttacks'),12);
  assert(r('body.items.includes(weak)&&!body.items.includes(ideal)&&body.items.length===2'));
  assert.equal(r('JSON.stringify([a.hp,a.st,a.bag,a.place,a.searches,regionObjects[p].length])'),r('before'));
  assert.equal(r('a.matchEvents.filter(x=>x.type==="equip").length'),1);
  assert.equal(r('comLoot(a,now+1200,plan)'),false);
 }
});
test('full-bag direct weapon recovery does not preempt fitting supplies, an owned working weapon, or live danger',()=>{
 const fitting=emptyWeaponLoot("body.items.push({id:'ration',count:1})");
 assert(fitting('comLoot(a,now,plan)'));assert.equal(fitting('a.equipment.weapon'),null);assert.equal(fitting('a.inventory.ration'),2);
 for(const edit of [
  "a.equipment.weapon='azusa_bow'","S.corpseVisit={id:body.id}","a.opponent={id:S.id}","a.enemy={kind:'dog',generation:1}",
  "a.damageNotice={at:now,area:a.place}","body.expiresAt=now-1","weak.ammo=ideal.ammo=0",
  "weak.effects={durability:1,wearAttacks:160};ideal.effects={durability:0,wearAttacks:160}",
  "body.items[1].count=body.items[2].count=2","plan.needed[weak.id]=plan.needed[ideal.id]=1",
  "a.bag[0]={...weak};syncInventory(a);plan.needed[weak.id]=1",
  "a.character='nox';a.preferredWeaponType='gun'"
 ]){
  const r=emptyWeaponLoot(edit);r('var worn=a.equipment.weapon;comLoot(a,now,plan)');
  assert.equal(r('a.equipment.weapon'),r('worn'),edit);
  assert.equal(r('(a.matchEvents||[]).filter(x=>x.type==="equip").length'),0,edit);
 }
});

test('a full-bag COM takes the most useful wearable armor first, independent of corpse order',()=>{
 for(const order of ['','body.items.reverse();']){
  const r=scene();
  r(`a.equipment.arm=null;
  var lesser={id:'iron_armguard',count:1},better={id:'steel_armguard',count:1,effects:{defenseMark:2}};
  body.items=[lesser,better];${order}
  var before=JSON.stringify([a.hp,a.st,a.bag,a.place,regionObjects[p].length]);`);
  assert(r('comUpgradeValue(a,better.id)>comUpgradeValue(a,lesser.id)'));
  assert.equal(r('comLoot(a,now,plan)'),true);
  assert.equal(r('a.equipment.arm'),'steel_armguard');
  assert.equal(r('a.equipmentEffects.arm.defenseMark'),2);
  assert(r('body.items.length===1&&body.items[0]===lesser'));
  assert.equal(r('JSON.stringify([a.hp,a.st,a.bag,a.place,regionObjects[p].length])'),r('before'));
  assert.equal(r('a.matchEvents.filter(x=>x.type==="equip").length'),1);
 }
});
test('the highest-value option does not override a required ingredient, occupied slot or an incompatible stack',()=>{
 for(const rule of ['plan.needed.steel_armguard=1','better.count=2']){
  const r=scene();
  r(`a.equipment.arm=null;var lesser={id:'iron_armguard',count:1},better={id:'steel_armguard',count:1};
  body.items=[better,lesser];${rule};`);
  assert.equal(r('comLoot(a,now,plan)'),true);
  assert.equal(r('a.equipment.arm'),'iron_armguard',rule);
  assert(r('body.items.length===1&&body.items[0]===better'));
 }
});
test('the direct armor choice values a quiver for a bow user, but takes stronger armor first for a melee build',()=>{
 for(const [type,weapon,chosen] of [['bow','practice_bow','magic_quiver'],['hammer','practice_hammer','steel_armguard']]){
  const r=scene();
  r(`a.character='${type==='bow'?'hayate':'bjorn'}';a.preferredWeaponType='${type}';a.equipment.weapon='${weapon}';
  a.equipmentAmmo.weapon=5;a.equipment.arm=null;a.equipment.accessory=null;
  body.items=[{id:'steel_armguard',count:1},{id:'magic_quiver',count:1}];`);
  assert.equal(r('comLoot(a,now,plan)'),true);
  assert.equal(r('Object.values(a.equipment).includes("'+chosen+'")'),true,chosen);
  assert.equal(r('a.matchEvents.filter(x=>x.type==="equip").length'),1);
  assert.equal(r('body.items.length'),1);
  assert.equal(r('a.bag.length'),6);
 }
});

function firstAidLoot(extra=''){
 const r=scene();
 r(`a.character='kaito';a.preferredWeaponType='fist';a.equipment={weapon:'practice_gauntlet'};a.equipmentAmmo={};
  a.bag=[{id:'cloth',count:1}];syncInventory(a);a.hp=Math.floor(actorMax(a,'hp')*.35)-7;a.st=80;
  a.enemy=null;a.opponent=null;matchClock.competitive=false;matchClock.section=3;matchClock.nextBlocked=[];
  body.items=[{id:'dragon_scale',count:1},{id:'fried_garlic',count:1},{id:'ration',count:1}];${extra};
  var h0=a.hp,st0=a.st,deadline=matchClock.sectionEndsAt;`);
 return r;
}
test('a critical COM takes the fitting small heal over loot, then heals on its separate decision',()=>{
 const r=firstAidLoot();
 assert.equal(r('comLoot(a,now,plan)'),true);
 assert.equal(r('a.inventory.ration'),1);
 assert.equal(r('a.inventory.dragon_scale'),undefined);
 assert(r('a.hp===h0&&a.st===st0&&matchClock.sectionEndsAt===deadline'));
 assert.equal(r('a.matchStats?.recoveryItems||0'),0);
 assert.equal(r('body.items.length'),2);
 r('stepCom(a,now+COM_ACTION_MS)');
 assert(r('a.hp>=actorMax(a,"hp")*.35&&a.st===st0&&matchClock.sectionEndsAt===deadline'));
 assert.equal(r('a.matchStats.recoveryItems'),1);
 assert.equal(r('body.items.length'),2);
});
test('ordinary loot priority is unchanged with health, an owned heal, threat or a lasting cooldown',()=>{
 for(const tweak of ["a.hp=actorMax(a,'hp')*.5","receive('ration',1,null,a)","a.damageNotice={at:now,area:a.place}",
  "a.opponent={id:'seen'}","a.recoveryReadyAt.hp=now+6000"]){
  const r=firstAidLoot(tweak);
  assert(r('comLoot(a,now,plan)'),tweak);
  assert.equal(r('a.inventory.dragon_scale'),1,tweak);
  assert(r('a.hp===h0&&a.st===st0'),tweak);
 }
 const r=firstAidLoot('a.hp=1');
 assert(r('comLoot(a,now,plan)'));assert.equal(r('a.inventory.fried_garlic'),1);
});

function corpseSpace(extra=''){
 const r=scene();
 r(`a.character='hayate';a.preferredWeaponType='bow';a.equipment.weapon='azusa_bow';a.equipmentAmmo.weapon=3;
  a.bag=[{id:'arrows',count:98},{id:'cloth',count:1},{id:'scrap',count:1},{id:'wire',count:1},{id:'wood',count:1},{id:'kit',count:1}];syncInventory(a);
  plan={id:null,missing:{arrows:4,dragon_scale:1},needed:{arrows:102,cloth:1,scrap:1,wire:1,wood:1,dragon_scale:1}};
  body.items=[{id:'arrows',count:4},{id:'dragon_scale',count:1}];${extra}
  var cost0=JSON.stringify([a.hp,a.st,a.searches,a.equipmentAmmo.weapon]);`);
 return r;
}
test('full-bag COM discards nothing for a corpse stack that cannot fit even with one less item',()=>{
 for(const extra of ['body.items.pop()',
  "body.items.pop();body.items[0]={id:'dragon_scale',count:11}"]){
  const r=corpseSpace(extra),b0=r('JSON.stringify([a.bag,body.items])');
  assert.equal(r('comLoot(a,now,plan)'),false);
  assert.equal(r('JSON.stringify([a.bag,body.items])'),b0);
  assert.equal(r('regionObjects[p].length'),r('world'));
  assert.equal(r('JSON.stringify([a.hp,a.st,a.searches,a.equipmentAmmo.weapon])'),r('cost0'));
 }
});
test('when a later corpse item can fit, prepare one slot and take it on the next action',()=>{
 const r=corpseSpace();
 assert.equal(r('comLoot(a,now,plan)'),true);
 assert.equal(r('a.bag.length'),5);assert.equal(r('a.inventory.kit'),undefined);
 assert.equal(r('a.inventory.arrows'),98);assert.equal(r('a.inventory.dragon_scale'),undefined);
 assert.equal(r('a.loot'),r('body.id'));assert.equal(r('body.items.length'),2);
 assert.equal(r('regionObjects[p].length'),r('world+1'));
 assert.equal(r('comLoot(a,now+COM_ACTION_MS,plan)'),true);
 assert.equal(r('a.inventory.dragon_scale'),1);
 assert.equal(r('body.items[0].id'),'arrows');assert.equal(r('body.items.length'),1);
 assert.equal(r('comLoot(a,now+COM_ACTION_MS*2,plan)'),false);
 assert.equal(r('regionObjects[p].length'),r('world+1'));
 assert.equal(r('JSON.stringify([a.hp,a.st,a.searches,a.equipmentAmmo.weapon])'),r('cost0'));
});
test('the one-slot check preserves normal corpse order and never discards protected plan stacks',()=>{
 const ordinary=corpseSpace("body.items=[{id:'dragon_scale',count:1},{id:'ration',count:1}];plan.needed.ration=1");
 assert(ordinary('comLoot(a,now,plan)'));assert(ordinary('comLoot(a,now+COM_ACTION_MS,plan)'));
 assert.equal(ordinary('a.inventory.dragon_scale'),1);assert.equal(ordinary('a.inventory.ration'),undefined);
 const protectedBag=corpseSpace('plan.needed.kit=1');
 assert.equal(protectedBag('comLoot(a,now,plan)'),false);
 assert.equal(protectedBag('a.bag.length'),6);assert.equal(protectedBag('body.items.length'),2);
});

test('unarmed field COM equips a ready durable weapon before fragile gear or armour, as one turn',()=>{
 const make=(ammo,includeFragile=true)=>{
  const r=scene();
  r(`a.character='hayate';a.preferredWeaponType='bow';a.starterWeapon='practice_bow';
   a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');a.enemy=null;a.opponent=null;a.loot=null;a.leaveDanger=false;
   a.equipment={};a.equipmentAmmo={};a.equipmentEffects={};a.masteryAttacks.bow=15;
   a.bag=[{id:'dragon_suit',count:1},{id:'practice_bow',count:1,ammo:${ammo},effects:{durability:12,wearAttacks:0}}];
   if(${includeFragile})a.bag.push({id:'mighty_bow',count:1,ammo:4,effects:{durability:1,wearAttacks:160}});
   syncInventory(a);matchClock.section=3;matchClock.sectionEndsAt=now+120000;matchClock.competitive=true;
   matchClock.blocked=[];matchClock.nextBlocked=[];
   var snapshot=()=>JSON.stringify([a.hp,a.st,a.place,a.matchStats.searches,a.matchStats.reloads,a.matchStats.recoveryItems]);var before=snapshot();`);
  return r;
 };
 const r=make(3);
 assert.equal(r('comLootFallbackIntact(a.bag[2].id,a.bag[2].effects)'),false);
 assert(r("comEquipmentValue(a,'dragon_suit')>comWeaponValue(a,'practice_bow',a.bag[1].effects)"));
 r('stepCom(a,now)');
 assert.equal(r('a.equipment.weapon'),'practice_bow');
 assert.equal(r('a.equipmentAmmo.weapon'),3);
 assert(r("a.bag.some(x=>x.id==='dragon_suit')&&a.bag.some(x=>x.id==='mighty_bow')"));
 assert.equal(r('snapshot()'),r('before'));
 const noAmmo=make(0,false);
 assert.equal(noAmmo('comEquipBetter(a,now)'),true);
 assert.equal(noAmmo('a.equipment.body'),'dragon_suit');
 assert.equal(noAmmo('a.equipment.weapon'),undefined);
});

test('one insufficient HP ration does not crowd out a visible dose that brings a critical COM to safety',()=>{
 const r=firstAidLoot(`receive('ration',1,null,a);
  a.hp=Math.ceil(actorMax(a,'hp')*.35)-recoveryAmount(a,'ration')-1`);
 assert(r("a.hp>0&&a.hp+recoveryAmount(a,'ration')<actorMax(a,'hp')*.35&&a.hp+recoveryAmount(a,'fried_garlic')>=actorMax(a,'hp')*.35"));
 assert.equal(r('comLoot(a,now,plan)'),true);
 assert.equal(r('a.inventory.fried_garlic'),1);
 assert.equal(r('a.inventory.ration'),1);
 assert.equal(r('a.inventory.dragon_scale'),undefined);
 assert(r('a.hp===h0&&a.st===st0&&matchClock.sectionEndsAt===deadline'));
 assert.equal(r('a.matchStats?.recoveryItems||0'),0);
 assert.equal(r('body.items.length'),2);
 r('stepCom(a,now+COM_ACTION_MS)');
 assert(r('a.hp>=actorMax(a,"hp")*.35&&a.st===st0&&matchClock.sectionEndsAt===deadline'));
 assert.equal(r('a.matchStats.recoveryItems'),1);
 assert.equal(r('a.inventory.ration'),1);
 assert.equal(r('body.items.length'),2);
});
test('critical COM keeps its ordinary loot priority when the extra dose cannot cover the gap or a rival was seen',()=>{
 for(const fixture of [
  "a.hp=1",
  "a.hp=Math.ceil(actorMax(a,'hp')*.35)-recoveryAmount(a,'ration')-1;a.opponent={id:'seen'}",
  "a.hp=Math.ceil(actorMax(a,'hp')*.35)-recoveryAmount(a,'ration')-1;a.damageNotice={at:now,area:a.place}",
  "a.hp=Math.ceil(actorMax(a,'hp')*.35)-recoveryAmount(a,'ration')-1;a.frozenUntil=now+6000"
 ]){
  const r=firstAidLoot("receive('ration',1,null,a);"+fixture);
  assert.equal(r('comLoot(a,now,plan)'),true,fixture);
  assert.equal(r('a.inventory.dragon_scale'),1,fixture);
  assert(r('a.hp===h0&&a.st===st0'),fixture);
 }
});

test('a cooling-down heal lets normal COM turns pick up the useful dose before using it',()=>{
 const r=firstAidLoot(`a.level=10;receive('ration',1,null,a);
  a.hp=Math.ceil(actorMax(a,'hp')*.35)-recoveryAmount(a,'ration')-1;
  a.recoveryReadyAt.hp=now+COM_ACTION_MS`);
 r('stepCom(a,now)');
 assert.equal(r('a.inventory.fried_garlic'),1);
 assert.equal(r('a.inventory.ration'),1);
 assert(r('a.hp===h0&&a.st===st0&&matchClock.sectionEndsAt===deadline'));
 r('stepCom(a,now+COM_ACTION_MS)');
 assert.equal(r('a.matchStats.recoveryItems'),1);
 assert(r('a.hp>=actorMax(a,"hp")*.35&&a.st===st0&&matchClock.sectionEndsAt===deadline'));
});

test('one loaded shot and no reserve: an available matching supply is worth one quiet final-area action',()=>{
 const r=lastAmmo('a.equipmentAmmo.weapon=1');
 assert.equal(r('combatReloadOption(a).loaded'),1);
 r('stepCom(a,now)');
 assert.equal(r('a.inventory.arrows'),4);
 assert.equal(r('a.equipmentAmmo.weapon'),1);
 assert.equal(r('a.hp'),r('h0'));assert.equal(r('a.st'),r('st0'));
 assert.equal(r('a.opponent'),null);assert.equal(r('a.searches'),r('search0'));
 assert.equal(r('body.items.some(e=>e.id==="arrows")'),false);
 assert.equal(r('body.items.some(e=>e.id==="bullets")'),true);
 assert.match(r('a.history.map(x=>x.text).join(" ")'),/残り1発/);
 r('stepCom(a,now+3000)');
 assert.equal(r('a.searches'),r('search0+1'));
 assert.equal(r('a.equipmentAmmo.weapon'),1);assert.equal(r('a.inventory.arrows'),4);
});
test('no last-shot top-up under pressure, at the closing bell, or for only one available round',()=>{
 for(const extra of [
  'matchClock.sectionEndsAt=now+1000',
  'body.items.find(e=>e.id==="arrows").count=1',
  'receive("arrows",2,null,a)',
  'a.damageNotice={at:now-10,area:a.place}',
  'a.frozenUntil=now+1000',
  'a.opponent={id:S.id}',
  'a.bag.push({id:"kit",count:1});syncInventory(a)'
 ]){
  const r=lastAmmo('a.equipmentAmmo.weapon=1;'+extra),before=r('JSON.stringify([a.bag,body.items,a.st,a.hp,a.searches])');
  assert.equal(r('comTakeKnownFinalAmmo(a,now)'),false,extra);
  assert.equal(r('JSON.stringify([a.bag,body.items,a.st,a.hp,a.searches])'),before,extra);
 }
});

function surplusMaterial(extra=''){
 const r=scene();
 r(`a.bag=[{id:'wood',count:10},{id:'cloth',count:1},{id:'scrap',count:1},{id:'wire',count:1},{id:'wood',count:2},{id:'ration',count:1}];
 syncInventory(a);
 plan={id:null,missing:{dragon_scale:1},needed:{wood:10,cloth:1,scrap:1,wire:1,ration:1}};
 body.items=[{id:'dragon_scale',count:1}];${extra}
 var steady=JSON.stringify([a.hp,a.st,matchClock.sectionEndsAt,a.matchStats.equips,a.matchStats.recoveryItems]);
 `);
 return r;
}
test('full bag COM leaves only the extra material stack, then collects the wanted item on its next action',()=>{
 const r=surplusMaterial();
 assert.equal(r('comLoot(a,now,plan)'),true);
 assert.equal(r('a.inventory.wood'),10);assert.equal(r('a.bag.length'),5);
 assert.equal(r('body.items.length'),1);assert.equal(r('body.items[0].id'),'dragon_scale');
 assert.equal(r('regionObjects[p].at(-1).id'),'wood');assert.equal(r('regionObjects[p].at(-1).count'),2);
 assert.equal(r('comLoot(a,now+COM_ACTION_MS,plan)'),true);
 assert.equal(r('a.inventory.dragon_scale'),1);assert.equal(r('a.inventory.wood'),10);
 assert.equal(r('body.items.length'),0);assert.equal(r('a.bag.length'),6);
 assert.equal(r('JSON.stringify([a.hp,a.st,matchClock.sectionEndsAt,a.matchStats.equips,a.matchStats.recoveryItems])'),r('steady'));
});
test('surplus is not dropped if it is required, if junk can go first, or if one free slot is insufficient',()=>{
 for(const edit of ['plan.needed.wood=11','body.items[0].count=25']){
  const r=surplusMaterial(edit),before=r('JSON.stringify(a.bag)');
  assert.equal(r('comMakeRoom(a,body.items[0].id,body.items[0].count,plan,now)'),false,edit);
  assert.equal(r('comLoot(a,now,plan)'),false,edit);assert.equal(r('JSON.stringify(a.bag)'),before,edit);
 }
 const r=surplusMaterial('delete plan.needed.cloth');
 assert.equal(r('comLoot(a,now,plan)'),true);
 assert.equal(r('regionObjects[p].at(-1).id'),'cloth');assert.equal(r('a.inventory.wood'),12);
});

test('final-area ammo pickup leaves time for separate reload, search, preparation and attack',()=>{
 for(const loaded of [0,1])for(const [slow,left,expected] of [[false,3999,false],[false,4000,false],[false,4001,true],[true,4499,false],[true,4501,true]]){
  const r=lastAmmo(`a.equipmentAmmo.weapon=${loaded};matchClock.sectionEndsAt=now+${left};
    a.slowUntil=now+${slow?100:0};a.slowActionDelayMs=500;`);
  assert.equal(r('comTakeKnownFinalAmmo(a,now)'),expected);
  assert.equal(r('a.inventory.arrows||0'),expected?4:0);
  assert.equal(r('a.equipmentAmmo.weapon'),loaded);assert.equal(r('a.searches'),r('search0'));
  assert.equal(r('body.items.some(x=>x.id==="arrows")'),!expected);
 }
});
test('with a shot left, the next COM action at a late deadline is search rather than pickup',()=>{
 const r=lastAmmo('a.equipmentAmmo.weapon=1;matchClock.sectionEndsAt=now+3300');
 r('stepCom(a,now)');
 assert.equal(r('a.inventory.arrows||0'),0);assert.equal(r('a.equipmentAmmo.weapon'),1);
 assert.equal(r('a.searches'),r('search0+1'));assert.equal(r('a.opponent?.id'),r('S.id'));
 assert(r('body.items.some(x=>x.id==="arrows")'));
});

function wornLoadedLoot(extra=''){
 const r=dryLoot(`a.equipmentAmmo.weapon=3;
   a.equipmentEffects??={};a.equipmentEffects.weapon=equipmentInstanceEffects(a.equipment.weapon,{durability:1,wearAttacks:160});
   ${extra}
   var before=JSON.stringify([a.hp,a.st,matchClock.sectionEndsAt,a.matchStats.recoveryItems,a.matchStats.reloads]);`);
 return r;
}
test('a quiet healthy COM saves its last slot for an intact loaded spare before the current bow breaks',()=>{
 const r=wornLoadedLoot();
 assert.equal(r('comLoot(a,now,plan)'),true);
 assert.equal(r('a.equipment.weapon'),'azusa_bow');
 assert.equal(r('a.equipmentAmmo.weapon'),3);
 assert(r("a.bag.some(x=>x.id==='practice_bow'&&x.ammo===5)&&body.items[0].id==='dragon_scale'"));
 assert.equal(r('regionObjects[p].length'),r('world'));
 assert.equal(r('comEquipBetter(a,now+COM_ACTION_MS)'),true);
 assert.equal(r('a.equipment.weapon'),'practice_bow');assert.equal(r('a.equipmentAmmo.weapon'),5);
 assert(r("a.bag.some(x=>x.id==='azusa_bow'&&x.ammo===3)"));
 assert.equal(r('JSON.stringify([a.hp,a.st,matchClock.sectionEndsAt,a.matchStats.recoveryItems,a.matchStats.reloads])'),r('before'));
});
test('last-swing priority requires a real, fitting, ready spare and a quiet healthy COM',()=>{
 for(const extra of [
  "a.equipmentEffects.weapon=equipmentInstanceEffects(a.equipment.weapon)",
  "a.hp=actorMax(a,'hp')*.55",
  "a.damageNotice={at:now,area:a.place}",
  "body.items[1].ammo=0;receive('arrows',4,null,a);a.bag.splice(0,1);syncInventory(a)",
  "body.items[1].effects={durability:1,wearAttacks:160}",
  "a.bag[0]={id:'practice_bow',count:1,ammo:4};syncInventory(a)",
  "body.items[1].count=2"
 ]){
  const r=wornLoadedLoot(extra);
  assert.equal(r('comLoot(a,now,plan)'),true,extra);
  assert.equal(r('a.inventory.dragon_scale'),1,extra);
  assert.equal(r('a.equipmentAmmo.weapon'),3,extra);
 }
});

test('one shot in a break-prone bow does not justify spending a quiet final-area turn picking up loose ammunition',()=>{
 for(const [loaded,wear,expected] of [[1,165,false],[1,4,true],[0,165,true]]){
  const r=lastAmmo(`a.equipmentAmmo.weapon=${loaded};a.equipmentEffects??={};a.equipmentEffects.weapon={id:'azusa_bow',durability:1,wearAttacks:${wear}}`);
  assert.equal(r('comTakeKnownFinalAmmo(a,now)'),expected,`loaded=${loaded}, wear=${wear}`);
  assert.equal(r('a.inventory.arrows||0'),expected?4:0);
  assert(r('a.hp===h0&&a.st===st0&&a.searches===search0'));
 }
});

test('with space free, COM takes the better armor from the same slot and leaves the weaker spare',()=>{
 for(const sort of ['','body.items.reverse();']){
  const r=scene();r(`a.bag=a.bag.slice(0,4);syncInventory(a);a.equipment.arm=null;
   var weak={id:'iron_armguard',count:1},strong={id:'steel_armguard',count:1,effects:{defenseMark:2}};
   body.items=[weak,strong];${sort}
   var before=JSON.stringify([a.hp,a.st,matchClock.sectionEndsAt]);`);
  assert(r('comLoot(a,now,plan)'));
  assert(r('a.equipment.arm===null&&a.inventory.steel_armguard===1&&!a.inventory.iron_armguard&&a.bag.length===5'));
  assert(r('body.items.length===1&&body.items[0]===weak'));
  assert(r('!comLoot(a,now+COM_ACTION_MS,plan)&&a.loot===null'));
  assert(r('comEquipBetter(a,now+COM_ACTION_MS)&&a.equipment.arm==="steel_armguard"&&a.equipmentEffects.arm.defenseMark===2'));
  assert.equal(r('JSON.stringify([a.hp,a.st,matchClock.sectionEndsAt])'),r('before'));
 }
});
test('same-slot armor priority preserves a craft ingredient, fitting food and different slots',()=>{
 for(const [setup,first] of [
  ['plan.needed.iron_armguard=1','iron_armguard'],
  ['plan.needed.steel_armguard=1','iron_armguard'],
  ['body.items.unshift({id:"ration",count:1})','ration'],
  ['body.items[0]={id:"magic_quiver",count:1};a.equipment.accessory=null','magic_quiver']
 ]){
  const r=scene();r(`a.bag=a.bag.slice(0,4);syncInventory(a);a.equipment.arm=null;
   body.items=[{id:'iron_armguard',count:1},{id:'steel_armguard',count:1}];${setup}`);
  assert(r('comLoot(a,now,plan)'),setup);
  assert(r(`a.inventory["${first}"]===${first==='ration'?2:1}`),setup);
  assert(r('a.equipment.arm===null'),setup);
 }
});

test('a dry COM takes the compatible visible stack that loads most, on a separate turn',()=>{
 for(const final of [false,true]){
  const r=final?lastAmmo():dryLoot();
  r(`body.items=[{id:'arrows',count:1},{id:'bullets',count:10},{id:'arrows',count:5}];
   var life=JSON.stringify([a.hp,a.st,a.searches]);`);
  assert.equal(r(final?'comTakeKnownFinalAmmo(a,now)':'comLoot(a,now,plan)'),true);
  assert.equal(r('a.inventory.arrows'),5);
  assert.equal(r('a.equipmentAmmo.weapon'),0);
  assert.equal(r('body.items.map(e=>e.count).join(",")'),'1,10');
  assert.equal(r('JSON.stringify([a.hp,a.st,a.searches])'),r('life'));
  assert.equal(r('reloadActor(a,now+3000)'),5);
  assert.equal(r('a.equipmentAmmo.weapon'),5);
 }
});

test('COM leaves a duplicate loose piece of armor and uses its last slot for the other needed item',()=>{
 const r=scene();
 r(`a.equipment.arm=null;a.bag=[{id:'steel_armguard',count:1},{id:'cloth',count:1},{id:'scrap',count:1},{id:'wire',count:1},{id:'wood',count:1}];syncInventory(a);
 body.items=[{id:'steel_armguard',count:1},{id:'dragon_scale',count:1}];
 var unchanged=JSON.stringify([a.hp,a.st,a.matchStats.reloads,a.matchStats.recoveryItems,a.searches,matchClock.sectionEndsAt]);`);
 assert.equal(r('comLoot(a,now,plan)'),true);
 assert.equal(r('a.inventory.steel_armguard'),1);assert.equal(r('a.inventory.dragon_scale'),1);
 assert.equal(r('a.equipment.arm'),null);assert.equal(r('body.items[0].id'),'steel_armguard');
 assert.equal(r('JSON.stringify([a.hp,a.st,a.matchStats.reloads,a.matchStats.recoveryItems,a.searches,matchClock.sectionEndsAt])'),r('unchanged'));
 assert.equal(r('comEquipBetter(a,now+COM_ACTION_MS)'),true);
 assert.equal(r('a.equipment.arm'),'steel_armguard');
});
test('COM can still pick identical armor if its carried one is committed or a second copy is needed',()=>{
 for(const count of [1,2]){
  const r=scene();
  r(`a.equipment.arm=null;a.bag=[{id:'steel_armguard',count:1},{id:'cloth',count:1}];syncInventory(a);
   plan.needed.steel_armguard=${count};body.items=[{id:'steel_armguard',count:1},{id:'dragon_scale',count:1}];`);
  assert.equal(r('comLoot(a,now,plan)'),true);
  assert.equal(r('a.inventory.steel_armguard'),2);
  assert.equal(r('a.equipment.arm'),null);
  assert.equal(r('body.items[0].id'),'dragon_scale');
 }
});

test('a healthy unarmed COM with a full bag takes a usable weapon before fitting building material',()=>{
 const r=scene();
 r(`a.character='hayate';a.preferredWeaponType='bow';a.equipment.weapon=null;
 a.hp=actorMax(a,'hp');plan.needed.wood=3;plan.missing.wood=2;
 body.items=[{id:'wood',count:2},{id:'practice_bow',count:1,ammo:5,effects:{durability:6}}];
 var before=JSON.stringify([a.bag,a.hp,a.st,a.matchStats.reloads,a.matchStats.recoveryItems,a.searches,matchClock.sectionEndsAt]);`);
 assert.equal(r('comLoot(a,now,plan)'),true);
 assert(r('a.equipment.weapon==="practice_bow"&&a.equipmentAmmo.weapon===5&&a.equipmentEffects.weapon.durability===6'));
 assert.equal(r('JSON.stringify([a.bag,a.hp,a.st,a.matchStats.reloads,a.matchStats.recoveryItems,a.searches,matchClock.sectionEndsAt])'),r('before'));
 assert.equal(r('body.items.map(e=>e.id).join(",")'),'wood');
 assert.equal(r('comLoot(a,now+COM_ACTION_MS,plan)'),true);
 assert.equal(r('a.inventory.wood'),3);
});
test('an empty weapon slot does not preempt fitting recovery or force equipping under danger',()=>{
 for(const [setup,item] of [
  ["body.items.unshift({id:'ration',count:1})",'ration'],
  ["a.hp=actorMax(a,'hp')*.65",'wood'],["a.damageNotice={at:now,area:a.place}",'wood'],
  ["body.items[1].ammo=0",'wood'],["body.items[1].effects={durability:1,wearAttacks:165}",'wood'],
  ["a.bag[1]={id:'practice_bow',count:1,ammo:4};syncInventory(a)",'wood']
 ]){
  const r=scene();
  r(`a.character='hayate';a.preferredWeaponType='bow';a.equipment.weapon=null;
   a.hp=actorMax(a,'hp');plan.needed.wood=3;plan.missing.wood=2;
   body.items=[{id:'wood',count:2},{id:'practice_bow',count:1,ammo:5}];${setup}`);
  assert.equal(r('comLoot(a,now,plan)'),true,setup);
  assert.equal(r('a.equipment.weapon'),null,setup);
  assert.equal(r('a.inventory.'+item),item==='wood'?3:2,setup);
 }
});

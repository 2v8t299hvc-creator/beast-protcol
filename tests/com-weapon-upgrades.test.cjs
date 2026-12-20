const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function setup(character='bjorn',weapon='wild_hammer'){
 const h=harness();h.run(`selectedCharacter='zakuro';startSelectedCharacter();initializeComActors(PLAYABLE_CHARACTERS.length-1);matchClock.section=5;matchClock.sectionEndsAt=Date.now()+1000000;matchClock.blocked=[];matchClock.nextBlocked=[];matchClock.competitive=false;
 var a=comActors.find(a=>a.character==='${character}');a.place='工業区画';a.hp=actorMax(a,'hp');a.st=0;a.bag=[];a.equipment={weapon:'${weapon}'};a.equipmentEffects={weapon:equipmentInstanceEffects('${weapon}')};a.exhausted={};a.dangerAreas={};a.noProgress=0;a.goal=null;a.characterFieldReadyAt=Date.now()+1000000;a.masteryAttacks={fist:30,slash:30,hammer:30,bow:30,gun:30};syncInventory(a);`);return h;
}
test('same-attack growth and durability immunity count as weapon upgrades',()=>{
 const {run}=setup();assert(run("comWeaponValue(a,'super_wild_hammer',{})>comWeaponValue(a,'wild_hammer')"));
 run("a.bag=[{id:'super_wild_hammer',count:1}];syncInventory(a)");assert(run('comEquipBetter(a,Date.now())'));assert.equal(run('a.equipment.weapon'),'super_wild_hammer');
 run("a.equipment.weapon='wild_hammer';a.equipmentEffects.weapon=equipmentInstanceEffects('wild_hammer');a.bag=[{id:'wild_hammer',count:1}];syncInventory(a);a.adaptivePlanCache=null");
 assert.equal(run('comCurrentPlan(a).id'),'super_wild_hammer');assert(run('comReadyWeaponTurn(a,comCurrentPlan(a),Date.now())'));
 assert(run('comEquipBetter(a,Date.now())'));assert.equal(run('a.equipment.weapon'),'super_wild_hammer');
});
test('equipped and found weapon growth is respected and cache refreshes on growth',()=>{
 const {run}=setup('bjorn','super_wild_hammer');run("a.equipmentEffects.weapon.bonusAttack=15;a.bag=[{id:'steel_hammer',count:1}];syncInventory(a)");
 assert(!run('comEquipBetter(a,Date.now())'));assert.equal(run('a.equipment.weapon'),'super_wild_hammer');
 run('comCurrentPlan(a);var oldKey=a.adaptivePlanCache.key;a.equipmentEffects.weapon.bonusAttack=18;comCurrentPlan(a)');assert(run('oldKey!==a.adaptivePlanCache.key'));
 run("a.bag=[{id:'super_wild_hammer',count:1,effects:equipmentInstanceEffects('super_wild_hammer',{bonusAttack:30})}];syncInventory(a)");
 assert(run('comEquipBetter(a,Date.now())'));assert.equal(run("equipmentState(a,'weapon').bonusAttack"),30);
});
test('all five weapon types convert an owned scale and finish a legendary weapon at zero stamina',()=>{
 for(const [character,current,target]of [['kaito','glass_knuckle','dragon_heart'],['flugel','kukri','dragon_buster'],['bjorn','wild_hammer','drag_eater'],['hayate','azusa_bow','dragon_killer'],['snow_leopard','laser_rifle','drag_energy_07']]){
  const {run}=setup(character,current);
  run(`var target='${target}',r=recipes.find(r=>r.id===target);a.bag=[{id:'dragon_scale',count:1},{id:'discharger',count:1},...Object.entries(r.need).filter(([id])=>id!=='drago_core').map(([id,count])=>({id,count}))];syncInventory(a);`);
  assert.equal(run('comCurrentPlan(a).id'),target);
  run('stepCom(a,Date.now())');assert.equal(run("actorOwned(a,'drago_core')"),1,character);assert.equal(run("actorOwned(a,'dragon_scale')"),0);
  for(let i=0;i<4&&run('a.equipment.weapon')!==target;i++)run('stepCom(a,Date.now())');
  assert.equal(run('a.equipment.weapon'),target,character);assert(!run("a.history.some(x=>x.text==='行動できるスタミナまで休憩')"));
 }
});
test('dragon route respects unavailable materials and does not use hidden world objects',()=>{
 const {run}=setup();run("a.bag=[{id:'dragon_scale',count:1}];syncInventory(a);a.exhausted=Object.fromEntries(Object.keys(regionStock).map(k=>[k,true]));a.adaptivePlanCache=null");
 assert.equal(run('comCurrentPlan(a).id'),null);assert.equal(run("actorOwned(a,'dragon_scale')"),1);
 run("a.exhausted={};a.adaptivePlanCache=null;var before=JSON.stringify(comCurrentPlan(a));for(const obj of Object.values(regionObjects).flat())obj.taken=true;a.adaptivePlanCache=null");
 assert.equal(run('JSON.stringify(comCurrentPlan(a))'),run('before'));
});
test('COM keeps an actually usable ranged weapon over a dry upgrade, but can equip it when ammo arrives',()=>{
 const {run}=setup('hayate','practice_bow');
 run("a.equipmentAmmo.weapon=8;a.bag=[{id:'azusa_bow',count:1,ammo:0}];syncInventory(a)");
 assert(run("comWeaponValue(a,'azusa_bow',{})>comWeaponValue(a,'practice_bow')"));
 assert.equal(run('comEquipBetter(a,Date.now())'),false);assert.equal(run('a.equipment.weapon'),'practice_bow');assert.equal(run('a.equipmentAmmo.weapon'),8);
 run("a.bag.push({id:'arrows',count:6});syncInventory(a)");
 assert(run('comWeaponReadyToUse(a,"azusa_bow",0)'));
 assert(run('comEquipBetter(a,Date.now())'));assert.equal(run('a.equipment.weapon'),'azusa_bow');
 assert.equal(run('a.equipmentAmmo.weapon'),0);assert.equal(run("a.bag.find(x=>x.id==='practice_bow').ammo"),8);
 assert.equal(run('reloadActor(a,Date.now())'),6);assert.equal(run('a.equipmentAmmo.weapon'),6);
 assert.equal(run('comEquipBetter(a,Date.now())'),false);
});
test('COM replaces an empty bow with a lower tier loaded backup without bouncing back',()=>{
 const {run}=setup('hayate','azusa_bow');
 run("a.equipmentAmmo.weapon=0;a.bag=[{id:'practice_bow',count:1,ammo:7}];syncInventory(a)");
 assert(run('comEquipBetter(a,Date.now())'));assert.equal(run('a.equipment.weapon'),'practice_bow');assert.equal(run('a.equipmentAmmo.weapon'),7);
 assert.equal(run('comEquipBetter(a,Date.now())'),false);assert.equal(run('a.equipment.weapon'),'practice_bow');
});
test('Bjorn uses an immediately craftable steel hammer while waiting for a separated legendary route',()=>{
 const {run}=setup('bjorn','squeaky_hammer');
 run(`a.bag=['wood_hammer','steel','drago_core'].map(id=>({id,count:1}));syncInventory(a);
 var chosen=comCurrentPlan(a);var old=weaponAttackContribution(a);var now=Date.now();`);
 assert.equal(run('chosen.id'),'drag_eater');assert.notEqual(run('Object.keys(chosen.missing).length'),0);
 assert(run('comReadyWeaponTurn(a,chosen,now)'));
 assert.equal(run("actorOwned(a,'steel_hammer')"),1);assert.equal(run("actorOwned(a,'drago_core')"),1);
 assert(run('comEquipBetter(a,now+1000)'));assert.equal(run('a.equipment.weapon'),'steel_hammer');
 assert(run('weaponAttackContribution(a)>old'));assert(!run('comEquipBetter(a,now+2000)'));
 assert.equal(run('comCurrentPlan(a,now+2000).id'),'drag_eater');
});
test('the bridge does not spend planned components, weak materials, or interrupt a doable plan',()=>{
 const {run}=setup('bjorn','squeaky_hammer');
 run(`a.bag=['wood_hammer','steel','fur'].map(id=>({id,count:1}));syncInventory(a);
 var now=Date.now(), main={missing:{core:1},needed:{wood_hammer:1}};`);
 assert(!run('comSqueakyBridge(a,main,now)'));
 assert(!run('comSqueakyBridge(a,{missing:{},needed:{}},now)'));
 run("a.bag=[{id:'wood_mallet',count:1},{id:'fur',count:1}];syncInventory(a)");
 assert(!run('comSqueakyBridge(a,{missing:{core:1},needed:{}},now)'));
});

test('discovered loaded lower-tier bow restores a dry COM through ordinary loot and equip actions',()=>{
 const {run}=setup('hayate','azusa_bow');run(`a.equipmentAmmo.weapon=0;
 var dry={id:'practice_bow',count:1,ammo:0},loaded={...dry,ammo:5},wrong={id:'practice_gun',count:1,ammo:5};
 var plan={needed:{},missing:{},crafts:[]}, now=Date.now(), body={id:'ready-loot',area:a.place,expiresAt:null,items:[dry,loaded]};
 corpses.push(body);a.loot=body.id;`);
 assert(run("comWeaponValue(a,'practice_bow',{})<comWeaponValue(a,'azusa_bow')"));
 assert(!run('comWants(a,dry.id,plan,dry)'));assert(!run('comWantsReadyFallback(a,wrong.id,wrong)'));
 assert(run('comWants(a,loaded.id,plan,loaded)'));assert(run('comLoot(a,now,plan)'));
 assert.equal(run("a.equipment.weapon"),'azusa_bow');assert.equal(run("body.items.length"),1);assert.equal(run("body.items[0].ammo"),0);
 assert(run('comEquipBetter(a,now+1000)'));assert.equal(run("a.equipment.weapon"),'practice_bow');assert.equal(run("a.equipmentAmmo.weapon"),5);
 assert.equal(run("a.bag.find(x=>x.id==='azusa_bow').ammo"),0);assert(!run('comEquipBetter(a,now+2000)'));
});
test('known ammo and an owned usable backup prevent duplicate emergency pickups',()=>{
 const {run}=setup('hayate','azusa_bow');run("a.equipmentAmmo.weapon=0;var entry={id:'practice_bow',count:1,ammo:3}, plan={needed:{},missing:{}};");
 assert(run('comWantsReadyFallback(a,entry.id,entry)'));
 assert(!run('comWantsReadyFallback(a,entry.id,null)'));
 run('a.bag=[entry];syncInventory(a)');assert(!run('comWantsReadyFallback(a,entry.id,entry)'));
 run("a.bag=[{id:'arrows',count:1}];syncInventory(a)");assert(!run('comWantsReadyFallback(a,entry.id,entry)'));
 run('a.bag=[];a.equipmentAmmo.weapon=1;syncInventory(a)');assert(!run('comWantsReadyFallback(a,entry.id,entry)'));
});

test('an out-of-ammo COM arms itself before a bigger armor upgrade, still one equip per turn',()=>{
 const {run}=setup('hayate','azusa_bow');
 run(`a.st=80;a.equipmentAmmo.weapon=0;
 var now=Date.now(),armor=Object.keys(EQUIPMENT_DEFS).filter(id=>['body','arm'].includes(equipmentDef(id).slot))
  .sort((x,y)=>comEquipmentValue(a,y)-comEquipmentValue(a,x))[0],slot=equipmentDef(armor).slot;
 var armorEntry={id:armor,count:1},spare={id:'practice_bow',count:1,ammo:7};
 a.bag=[armorEntry,spare];syncInventory(a);`);
 assert(run('comEquipmentValue(a,armor)>comWeaponSwapGain(a,spare)'));
 run('stepCom(a,now)');
 assert.equal(run('a.equipment.weapon'),'practice_bow');assert.equal(run('a.equipmentAmmo.weapon'),7);
 assert.equal(run('a.equipment[slot]??null'),null);
 assert.equal(run('a.st'),80);
 assert.equal(run("a.bag.find(x=>x.id==='azusa_bow').ammo"),0);
 run('stepCom(a,now+1500)');
 assert.equal(run('a.equipment[slot]'),run('armor'));assert.equal(run('a.equipmentAmmo.weapon'),7);
});
test('normal armor ordering is unchanged if reload is possible or the spare is also empty',()=>{
 for(const how of ['loose','loaded','drySpare']){
  const {run}=setup('hayate','azusa_bow');
  run(`var armor=Object.keys(EQUIPMENT_DEFS).filter(id=>['body','arm'].includes(equipmentDef(id).slot))
   .sort((x,y)=>comEquipmentValue(a,y)-comEquipmentValue(a,x))[0],slot=equipmentDef(armor).slot;
   a.equipmentAmmo.weapon=${how==='loaded'?3:0};
   a.bag=[{id:armor,count:1},{id:'practice_bow',count:1,ammo:${how==='drySpare'?0:7}}${how==='loose'?",{id:'arrows',count:4}":""}];syncInventory(a);
  `);
  assert(run('comEquipBetter(a,Date.now())'));assert.equal(run('a.equipment.weapon'),'azusa_bow');assert.equal(run('a.equipment[slot]'),run('armor'));
 }
});

function quietCraftAndReload(character,current,target,rounds=5,loaded=0){
 const {run}=setup(character,current);
 run(`var now=Date.now(), goal='${target}';
 var recipe=recipes.find(x=>x.id===goal), type=equipmentDef(a.equipment.weapon).ammoType;
 a.st=actorMax(a,'stamina');a.equipmentAmmo={weapon:${loaded}};a.characterSkillUsed={};
 a.bag=[{id:'dragon_scale',count:1},{id:'discharger',count:1},
  ...Object.entries(recipe.need).filter(([id])=>id!=='drago_core').map(([id,count])=>({id,count})),
  ...(${rounds}>0?[{id:type,count:${rounds}}]:[])];
 syncInventory(a);var deadline=matchClock.sectionEndsAt,h0=a.hp,s0=a.st,where=a.place;
 var initialPlan=comCurrentPlan(a,now);`);
 assert.equal(run('initialPlan.id'),target);
 assert(run("initialPlan.crafts.includes('drago_core')"));
 return run;
}
test('quiet ranged COM reloads an entirely empty intact weapon before an intermediate craft',()=>{
 for(const [character,current,target] of [['hayate','azusa_bow','dragon_killer'],['snow_leopard','sniper_rifle','drag_energy_07']]){
  const r=quietCraftAndReload(character,current,target);
  r('stepCom(a,now)');
  assert.equal(r('a.equipment.weapon'),current);
  assert.equal(r('a.equipmentAmmo.weapon'),5);
  assert.equal(r("actorOwned(a,'drago_core')"),0);
  assert.equal(r('a.matchStats.reloads'),1);
  assert(r('a.hp===h0&&a.st===s0&&a.place===where&&matchClock.sectionEndsAt===deadline'));
  r('stepCom(a,now+COM_ACTION_MS)');
  assert.equal(r("actorOwned(a,'drago_core')"),1);
  assert.equal(r('a.matchStats.reloads'),1);
 }
});
test('an already loaded, broken or unsupplied weapon does not delay quiet upgrading',()=>{
 for(const kind of ['loaded','broken','no-reserve']){
  const r=quietCraftAndReload('hayate','azusa_bow','dragon_killer',kind==='no-reserve'?0:5,kind==='loaded'?1:0);
  if(kind==='broken')r("a.equipmentEffects.weapon=equipmentInstanceEffects(a.equipment.weapon,{durability:1,wearAttacks:160})");
  r('stepCom(a,now)');
  assert.equal(r("actorOwned(a,'drago_core')"),1,kind);
  assert.equal(r('a.matchStats.reloads||0'),0,kind);
 }
});

test('a directly craftable final weapon retains priority over a reload',()=>{
 const r=quietCraftAndReload('hayate','azusa_bow','dragon_killer');
 r("a.bag=a.bag.filter(x=>!['dragon_scale','discharger'].includes(x.id));a.bag.push({id:'drago_core',count:1});syncInventory(a)");
 r('stepCom(a,now)');
 assert.equal(r("actorOwned(a,'dragon_killer')"),1);
 assert.equal(r('a.equipmentAmmo.weapon'),0);
 assert.equal(r('a.matchStats.reloads||0'),0);
 assert.equal(r('a.inventory.arrows'),5);
});

test('quiet COM uses a previously loaded equal copy instead of consuming loose ammo, without bundling a craft',()=>{
 for(const [character,weapon,target] of [['hayate','azusa_bow','dragon_killer'],['snow_leopard','sniper_rifle','drag_energy_07']]){
  const r=quietCraftAndReload(character,weapon,target,3);
  r(`var old=a.equipmentEffects.weapon;var ammo=combatReloadOption(a).id;
   a.bag.push({id:'${weapon}',count:1,ammo:weaponCapacity('${weapon}',a),effects:{...old}});syncInventory(a);
   var reserve=a.inventory[ammo],original=JSON.stringify([a.hp,a.st,a.place,matchClock.sectionEndsAt]);stepCom(a,now);`);
  assert(r(`a.equipment.weapon==='${weapon}'&&a.equipmentAmmo.weapon===weaponCapacity('${weapon}',a)&&a.inventory[ammo]===reserve`));
  assert(r(`(a.matchStats?.reloads||0)===0&&actorOwned(a,'drago_core')===0&&a.bag.some(x=>x.id==='${weapon}'&&x.ammo===0)`));
  assert(r(`original===JSON.stringify([a.hp,a.st,a.place,matchClock.sectionEndsAt])`));
  assert.match(r('a.history.at(-1).text'),/装填済みの予備に持ち替え/);
  r('stepCom(a,now+COM_ACTION_MS)');assert.equal(r("actorOwned(a,'drago_core')"),1);assert.equal(r('a.inventory[ammo]'),3);
 }
});
test('quiet swap cannot choose a different model, lower load, worse wear or act during combat',()=>{
 for(const tweak of ["entry.id='practice_bow'","entry.ammo=2","entry.effects.durability-=1","entry.effects.wearAttacks=22","a.opponent={id:'rival'}","a.frozenUntil=now+1","a.damageNotice={area:a.place,at:now}"]){
  const r=quietCraftAndReload('hayate','azusa_bow','dragon_killer',3);
  r(`var entry={id:'azusa_bow',count:1,ammo:4,effects:{...a.equipmentEffects.weapon}};a.bag.push(entry);${tweak};syncInventory(a);`);
  assert.equal(r('comSwapSameLoadedInsteadOfReload(a,combatReloadOption(a),now)'),false,tweak);
  assert(r("a.equipmentAmmo.weapon===0&&a.inventory.arrows===3"));
 }
});

test('Bjorn can craft a bridge from surplus only, keeping every piece of the eventual double-wild recipe',()=>{
 for(const count of [2,3]){
  const {run}=setup('bjorn','squeaky_hammer');
  run(`a.bag=[...Array.from({length:${count}},()=>({id:'wood_hammer',count:1})),{id:'steel',count:1},{id:'ration',count:1}];
   syncInventory(a);var at=Date.now(),main=comPlan(a,'super_wild_hammer'),crafts=matchStats(a).crafts||0,moves=matchStats(a).moves||0;`);
  assert.equal(run('main.needed.wood_hammer'),2);
  assert.equal(run('main.missing.fur'),2);
  assert.equal(run('comSqueakyBridge(a,main,at)'),count===3);
  assert.equal(run("actorOwned(a,'wood_hammer')"),2);
  assert.equal(run("actorOwned(a,'steel_hammer')"),count===3?1:0);
  assert.equal(run("actorOwned(a,'ration')"),1);
  assert.equal(run("a.equipment.weapon"),'squeaky_hammer');
  assert.equal(run("(matchStats(a).crafts||0)-crafts"),count===3?1:0);
  assert.equal(run("(matchStats(a).moves||0)-moves"),0);
  assert.equal(run("JSON.stringify(comPlan(a,'super_wild_hammer').missing)"),run('JSON.stringify(main.missing)'));
  if(count===3){
   assert(run('comEquipBetter(a,at+COM_ACTION_MS)'));
   assert.equal(run('a.equipment.weapon'),'steel_hammer');
  }
 }
});

test('equal field spares restore a dry weapon with the most loaded rounds, in one equipment action',()=>{
 for(const mode of ['zero','worn','unarmed']){
  const {run}=setup('hayate','practice_bow');
  run(`var start=Date.now();a.st=actorMax(a,'stamina');
    a.equipmentAmmo.weapon=0;
    if('${mode}'==='worn'){a.equipmentAmmo.weapon=1;a.equipmentEffects.weapon.durability=1;a.equipmentEffects.weapon.wearAttacks=200;}
    if('${mode}'==='unarmed'){delete a.equipment.weapon;delete a.equipmentEffects.weapon;}
    a.bag=[{id:'practice_bow',count:1,ammo:1},{id:'practice_bow',count:1,ammo:5},{id:'wood',count:3}];
    syncInventory(a);var prior=JSON.stringify([a.hp,a.st,a.place,a.inventory.wood,matchClock.sectionEndsAt,
      a.matchStats?.reloads||0,a.matchStats?.crafts||0,a.matchStats?.searches||0,S.hp]);`);
  assert.equal(run('comEquipBetter(a,start)'),true,mode);
  assert.equal(run('a.equipment.weapon'),'practice_bow',mode);
  assert.equal(run('a.equipmentAmmo.weapon'),5,mode);
  assert.equal(run('a.bag.filter(x=>x.id==="practice_bow"&&x.ammo===1).length'),mode==='worn'?2:1,mode);
  assert.equal(run('JSON.stringify([a.hp,a.st,a.place,a.inventory.wood,matchClock.sectionEndsAt,a.matchStats?.reloads||0,a.matchStats?.crafts||0,a.matchStats?.searches||0,S.hp])'),run('prior'),mode);
  assert.equal(run('comEquipBetter(a,start+COM_ACTION_MS)'),false,mode);
 }
});

test('ammo tie-break does not override better condition or swapping rules for an equipped usable weapon',()=>{
 const {run}=setup('hayate','practice_bow');
 run(`a.equipmentAmmo.weapon=0;var now=Date.now();
   a.bag=[{id:'practice_bow',count:1,ammo:1,effects:{durability:10}},
     {id:'practice_bow',count:1,ammo:5,effects:{durability:6}}];syncInventory(a);`);
 assert.equal(run('comEquipBetter(a,now)'),true);assert.equal(run('a.equipmentAmmo.weapon'),1);
 run('a.bag=[{id:"practice_bow",count:1,ammo:5,effects:{...a.equipmentEffects.weapon}}];syncInventory(a)');
 assert.equal(run('comEquipBetter(a,now+COM_ACTION_MS)'),false);
});

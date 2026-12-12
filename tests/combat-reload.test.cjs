const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
test('quick reload in combat only uses compatible ammo and keeps the contact open',()=>{
 const {run}=harness(),eq=(s,v)=>assert.equal(run(s),v,s);
 run(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;
 S.place='山岳区画';S.enemy=true;S.enemyKind='bird';S.ehp=50;
 S.equipment.weapon='practice_bow';S.equipmentAmmo.weapon=0;S.bag=[{id:'arrows',count:3},{id:'bullets',count:5}];syncInventory();closeModal();renderCombat();`);
 eq("$('combatReloadBtn').hidden",false);eq("$('combatReloadBtn').textContent",'装填 +3');
 run('S.busy=true;renderCombat();reloadCombatWeapon()');
 eq("$('combatReloadBtn').disabled",true);eq('S.equipmentAmmo.weapon',0);
 run('S.busy=false;S.pendingFound={};renderCombat();reloadCombatWeapon()');
 eq("$('combatReloadBtn').disabled",true);eq('S.equipmentAmmo.weapon',0);
 run('S.pendingFound=null;reloadCombatWeapon()');eq('S.equipmentAmmo.weapon',3);eq("S.inventory.arrows||0",0);eq("S.inventory.bullets",5);
 eq("$('combatReloadBtn').hidden",true);eq("S.enemy&&!$('back').classList.contains('on')",true);
 eq('matchStats(S).reloads',1);
 run("S.equipment.weapon='laser_rifle';renderCombat()");eq("$('combatReloadBtn').hidden",true);
 run("S.enemy=false;S.equipment.weapon='practice_bow';S.equipmentAmmo.weapon=0;receive('arrows',3);reloadCombatWeapon()");
 eq('S.equipmentAmmo.weapon',0);eq('S.inventory.arrows',3);
});

test('armor comparison uses the equipped slot and carried item, without equipping on inspect',()=>{
 const {run}=harness(),eq=(s,v)=>assert.equal(run(s),v,s);
 run(`startSelectedCharacter();matchClock.section=3;matchClock.sectionEndsAt=gameNow()+9000000;matchClock.blocked=[];S.place='山岳区画';S.equipment.body='archangel_robe';S.equipment.arm='steel_armguard';
 S.bag=[{id:'mad_doctor_gown',count:1},{id:'practice_bow',count:1}];syncInventory();showBag();`);
 const bag=run("$('modalBody').innerHTML");
 assert.equal((bag.match(/data-armor-compare/g)||[]).length,1);
 run('showItemStack(0,true)');
 const h=run("$('modalBody').innerHTML");
 for(const t of ['装備比較','防御 ＋1','大天使のローブ','大天使の加護','マッドドクターガウン','狂ったメス','← 所持品へ戻る','装備する'])assert(h.includes(t),t);
 eq("S.equipment.body",'archangel_robe');eq("S.bag[0].id",'mad_doctor_gown');
 eq('armorCompareHTML("practice_bow")','');assert(!h.includes('鋼鉄の腕保護帯'));
 run('S.equipment.body=null;showItemStack(0)');
 assert.match(run("$('modalBody').innerHTML"),/防御 ＋47.*未装備/s);
 run("equip('mad_doctor_gown',0)");eq('S.equipment.body','mad_doctor_gown');
});

test('weapon comparison is per instance, distinguishes loaded and reserve ammo, and does not equip from inspection',()=>{
 const {run}=harness(),eq=(s,v)=>assert.equal(run(s),v,s);
 run(`startSelectedCharacter();matchClock.section=3;matchClock.sectionEndsAt=gameNow()+9000000;matchClock.blocked=[];S.place='山岳区画';
 S.equipment.weapon='practice_bow';S.equipmentAmmo.weapon=4;S.equipmentEffects??={};S.equipmentEffects.weapon={id:'practice_bow',durability:2,wearAttacks:28};
 S.bag=[{id:'practice_bow',count:1,ammo:0,effects:{id:'practice_bow',durability:8}},{id:'arrows',count:7},{id:'bullets',count:15}];
 syncInventory();showBag();var unchanged=JSON.stringify([S.equipment,S.equipmentAmmo,S.equipmentEffects,S.bag,S.inventory]);`);
 assert.equal((run("$('modalBody').innerHTML").match(/data-weapon-compare/g)||[]).length,1);
 run('showItemStack(0,true)');
 const h=run("$('modalBody').innerHTML");
 for(const t of ['武器比較','現在の武器','所持品の候補','熟練：弓','装填 4/','装填 0/','予備矢 7','装填するまでは素手','耐久2/10・破損注意','耐久8/10','装備する','← 所持品へ戻る'])assert(h.includes(t),t);
 assert(!h.includes('予備銃弾 15'));eq("JSON.stringify([S.equipment,S.equipmentAmmo,S.equipmentEffects,S.bag,S.inventory])===unchanged",true);
 run("equip('practice_bow',0)");
 eq('S.equipmentAmmo.weapon',0);eq('S.equipmentEffects.weapon.durability',8);
 eq("S.bag.find(e=>e.id==='practice_bow').ammo",4);
 eq('S.inventory.arrows',7);
 run("S.equipment.weapon=null;S.bag=[{id:'laser_rifle',count:1}];syncInventory();showItemStack(0,true)");
 assert.match(run("$('modalBody').innerHTML"),/現在の武器.*素手.*装填不要（弾∞）/s);
});

test('weapon comparison shows instance growth only for items supporting it and keeps legacy defaults',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();S.equipment.weapon='super_wild_hammer';
 S.equipmentEffects??={};S.equipmentEffects.weapon={id:'super_wild_hammer',bonusAttack:5};
 S.bag=[{id:'practice_bow',count:1,ammo:1}];syncInventory();showItemStack(0,true);`);
 const h=run("$('modalBody').innerHTML");
 assert.match(h,/ワイルドパワー/);assert.match(h,/個体の強化＋5/);
 assert.match(h,/耐久∞/);assert.match(h,/耐久10\/10/);
 assert.equal(run("Object.hasOwn(S.bag[0],'effects')"),false);
});

test('empty weapon opens a manual combat fallback only when reload is unavailable',()=>{
 const {run}=harness(),eq=(s,v)=>assert.equal(run(s),v,s);
 run(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;
 S.place='山岳区画';S.enemy=true;S.enemyKind='bird';S.ehp=50;
 S.equipment.weapon='practice_gun';S.equipmentAmmo.weapon=0;S.equipmentEffects??={};S.equipmentEffects.weapon={id:'practice_gun',durability:3,wearAttacks:16};
 S.bag=[{id:'practice_bow',count:1,ammo:0},{id:'practice_bow',count:1,ammo:4,effects:{id:'practice_bow',durability:7}},
 {id:'practice_gauntlet',count:1},{id:'arrows',count:2},{id:'bullets',count:5},{id:'water',count:1}];syncInventory();renderCombat();`);
 eq("$('combatFallbackBtn').hidden",true);eq("$('combatReloadBtn').hidden",false);
 run("S.bag.splice(4,1);S.bag.push({id:'wood',count:1});syncInventory();renderCombat()");
 eq("$('combatFallbackBtn').hidden",false);eq("S.bag.length",6);eq("$('combatReloadBtn').hidden",true);
 run('var before=JSON.stringify(S.bag);showCombatFallback()');
 eq("JSON.stringify(S.bag)",run("before"));eq("S.equipment.weapon",'practice_gun');
 const body=run("$('modalBody').innerHTML");
 assert.deepEqual([...body.matchAll(/data-combat-fallback="(\d+)"/g)].map(m=>m[1]),['1','2']);
 run("S.busy=true;renderCombat();equipCombatFallback(1,'practice_bow')");
 eq("$('combatFallbackBtn').disabled",true);eq("S.equipment.weapon",'practice_gun');
 run("S.busy=false;equipCombatFallback(0,'practice_bow')");eq("S.equipment.weapon",'practice_gun');
 run("equipCombatFallback(1,'practice_bow')");
 eq('S.enemy',true);eq("S.equipment.weapon",'practice_bow');eq("S.equipmentAmmo.weapon",4);
 eq("S.equipmentEffects.weapon.durability",7);eq("S.inventory.arrows",2);eq("S.bag.length",6);
 eq("S.bag.find(x=>x.id==='practice_gun').ammo",0);eq("S.bag.find(x=>x.id==='practice_gun').effects.durability",3);
 eq("$('combatFallbackBtn').hidden",true);
});

test('the last loaded shot is an optional save-or-spend decision, even in a full bag',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;
 S.place='山岳区画';S.enemy=true;S.enemyKind='bird';S.ehp=50;
 S.equipment.weapon='practice_gun';S.equipmentAmmo.weapon=2;S.equipmentEffects??={};S.equipmentEffects.weapon={id:'practice_gun',durability:3,wearAttacks:16};
 S.bag=[{id:'practice_bow',count:1,ammo:4},{id:'arrows',count:3},{id:'stone',count:1},{id:'water',count:1},{id:'wood',count:1},{id:'cloth',count:1}];
 syncInventory();renderCombat();`);
 assert(run("$('combatFallbackBtn').hidden"));
 run('S.equipmentAmmo.weapon=1;renderCombat();showCombatFallback()');
 assert(!run("$('combatFallbackBtn').hidden"));
 run("var lastStack=S.bag.pop();S.bag.push({id:'bullets',count:1});syncInventory();renderCombat()");
 assert(run("$('combatFallbackBtn').hidden"));
 assert(!run("$('combatReloadBtn').hidden"));
 run("S.bag.pop();S.bag.push(lastStack);syncInventory();renderCombat();showCombatFallback()");
 assert.match(run("$('modalBody').innerHTML"),/残り1発.*そのまま撃つ/);
 run('closeModal()');
 assert.equal(run('S.equipmentAmmo.weapon'),1);
 run("S.equipmentAmmo.weapon=2;equipCombatFallback(0,'practice_bow')");
 assert.equal(run('S.equipment.weapon'),'practice_gun');
 run("S.equipmentAmmo.weapon=1;equipCombatFallback(0,'practice_bow')");
 assert.equal(run('S.equipment.weapon'),'practice_bow');
 assert.equal(run('S.equipmentAmmo.weapon'),4);
 assert.equal(run("S.bag.find(e=>e.id==='practice_gun').ammo"),1);
 assert.equal(run("S.bag.find(e=>e.id==='practice_gun').effects.durability"),3);
 assert.equal(run('S.bag.length'),6);
 assert.equal(run('S.enemy'),true);
});

test('low durability offers a manual save-or-spend decision without changing the item or contact',()=>{
 const {run}=harness(),eq=(s,v)=>assert.equal(run(s),v,s);
 run(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;
 S.place='山岳区画';S.enemy=true;S.enemyKind='bird';S.ehp=50;
 S.equipment.weapon='practice_sword';S.equipmentEffects??={};S.equipmentEffects.weapon={id:'practice_sword',durability:2,wearAttacks:36};
 S.bag=[{id:'wood_sword',count:1,effects:{id:'wood_sword',durability:0}},{id:'practice_bow',count:1,ammo:0},{id:'practice_gauntlet',count:1},{id:'water',count:1},{id:'wood',count:1},{id:'cloth',count:1}];
 syncInventory();renderCombat();`);
 eq("$('combatFallbackBtn').hidden",true);
 run("S.equipmentEffects.weapon.durability=1;renderCombat();showCombatFallback()");
 eq("$('combatFallbackBtn').hidden",false);
 assert.match(run("$('modalBody').innerHTML"),/耐久が残り1.*今のまま戦う/);
 assert.deepEqual([...run("$('modalBody').innerHTML").matchAll(/data-combat-fallback="(\d+)"/g)].map(m=>m[1]),['2']);
 run("closeModal();equipCombatFallback(0,'wood_sword')");
 eq("S.equipment.weapon",'practice_sword');eq('S.equipmentEffects.weapon.durability',1);
 run("equipCombatFallback(2,'practice_gauntlet')");
 eq("S.equipment.weapon",'practice_gauntlet');eq("S.enemy",true);eq('S.bag.length',6);
 eq("S.bag.find(e=>e.id==='practice_sword').effects.wearAttacks",36);
 eq("S.bag.find(e=>e.id==='practice_sword').effects.durability",1);
 eq("$('combatFallbackBtn').hidden",true);
 run("S.equipment.weapon='amalgam_bow';S.equipmentAmmo.weapon=4;S.equipmentEffects.weapon={id:'amalgam_bow',durability:1};renderCombat()");
 eq("combatDurabilityWarning()",false);eq("$('combatFallbackBtn').hidden",true);
 run("S.equipment.weapon='practice_bow';S.equipmentEffects.weapon={id:'practice_bow',durability:1};S.equipmentAmmo.weapon=2; S.bag=[{id:'arrows',count:2},{id:'practice_gauntlet',count:1}];syncInventory();renderCombat()");
 eq("$('combatReloadBtn').hidden",false);eq("$('combatFallbackBtn').hidden",false);
});

test('breaking the current weapon exposes the ready reserve shortcut without auto-equipping',()=>{
 const {run}=harness(),eq=(s,v)=>assert.equal(run(s),v,s);
 run(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;
 S.place='山岳区画';S.enemy=true;S.enemyKind='bird';S.ehp=50;
 S.equipment.weapon='practice_sword';S.equipmentEffects??={};S.equipmentEffects.weapon={id:'practice_sword',durability:2,wearAttacks:27};
 S.bag=[{id:'practice_bow',count:1,ammo:0},{id:'practice_bow',count:1,ammo:4,effects:{id:'practice_bow',durability:7}},
 {id:'wood_sword',count:1,effects:{id:'wood_sword',durability:0}},{id:'arrows',count:2},{id:'water',count:1},{id:'wood',count:1}];
 syncInventory();renderCombat();`);
 eq("$('combatFallbackBtn').hidden",true);
 run("recordWeaponUse(S,'slash',gameNow(),2);renderCombat()");
 eq("matchStats(S).weaponsBroken",1);eq("S.equipment.weapon",null);eq("S.enemy",true);
 eq("$('combatFallbackBtn').hidden",false);
 run('showCombatFallback()');
 const body=run("$('modalBody').innerHTML");
 assert.match(body,/素手です.*このまま戦う/);
 assert.deepEqual([...body.matchAll(/data-combat-fallback="(\d+)"/g)].map(m=>m[1]),['1']);
 run('var before=JSON.stringify(S.bag);closeModal()');eq('JSON.stringify(S.bag)',run('before'));
 run("S.enemy=false;equipCombatFallback(1,'practice_bow')");eq("S.equipment.weapon",null);
 run("S.enemy=true;showCombatFallback();equipCombatFallback(1,'practice_bow')");
 eq("S.equipment.weapon",'practice_bow');eq("S.equipmentAmmo.weapon",4);eq("S.equipmentEffects.weapon.durability",7);
 eq("S.inventory.arrows",2);eq("S.bag.length",5);eq("S.enemy",true);eq("S.ehp",50);
 eq("$('combatFallbackBtn').hidden",true);
});

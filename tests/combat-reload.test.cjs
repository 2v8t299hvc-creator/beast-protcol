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
 assert.equal(run("$('bagCompareHeaderReturn').hidden"),false);
 for(const t of ['装備比較','防御 ＋1','大天使のローブ','大天使の加護','マッドドクターガウン','狂ったメス','装備する'])assert(h.includes(t),t);
 assert.doesNotMatch(h,/<details[^>]*data-bag-armor-compare/);
 assert.match(h,/<section class="bp-armor-compare" aria-label="装備比較">.*大天使の加護/s);
 run('showItemStack(0)');
 const mini=run("$('modalBody').innerHTML");
 assert.match(mini,/<details [^>]*data-bag-armor-compare[^>]*><summary>攻撃 .*防御 ＋1 ・ 装備比較<\/summary>/);
 assert.doesNotMatch(mini,/<details[^>]*\bopen\b/);
 assert(mini.indexOf('装備する')<mini.indexOf('data-bag-armor-compare'));
 assert.doesNotMatch(h,/<details[^>]*\bopen\b/);
 assert(h.indexOf('装備する')<h.indexOf('class="bp-armor-compare"'));
 assert.equal(run("$('bagCompareHeaderReturn').hidden"),true);
 assert.match(run("armorCompareHTML('mad_doctor_gown','戦利品の候補')"),/^<section .*戦利品の候補/s);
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
 assert.equal(run("$('bagCompareHeaderReturn').hidden"),false);
 for(const t of ['武器比較','現在の武器','所持品の候補','熟練：弓','装填 4/','装填 0/','予備矢 7','装填するまでは素手','耐久2/10・破損注意','耐久8/10','装備する'])assert(h.includes(t),t);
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

test('empty weapon opens a manual combat fallback with or without reload available',()=>{
 const {run}=harness(),eq=(s,v)=>assert.equal(run(s),v,s);
 run(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;
 S.place='山岳区画';S.enemy=true;S.enemyKind='bird';S.ehp=50;
 S.equipment.weapon='practice_gun';S.equipmentAmmo.weapon=0;S.equipmentEffects??={};S.equipmentEffects.weapon={id:'practice_gun',durability:3,wearAttacks:16};
 S.bag=[{id:'practice_bow',count:1,ammo:0},{id:'practice_bow',count:1,ammo:4,effects:{id:'practice_bow',durability:7}},
 {id:'practice_gauntlet',count:1},{id:'arrows',count:2},{id:'bullets',count:5},{id:'water',count:1}];syncInventory();renderCombat();`);
 eq("$('combatFallbackBtn').hidden",false);eq("$('combatReloadBtn').hidden",false);
 eq("$('combatFallbackBtn').textContent",'持替 2');eq("combatDirectGear",null);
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
 assert.match(run("$('modalBody').innerHTML"),/残り1発｜今の装備で攻撃：銃/);
 run('closeModal()');
 assert.equal(run('S.equipmentAmmo.weapon'),1);
 run("S.equipmentAmmo.weapon=2;equipCombatFallback(0,'practice_bow')");
 assert.equal(run('S.equipment.weapon'),'practice_gun');
 run("S.equipmentAmmo.weapon=1;showCombatFallback();equipCombatFallback(0,'practice_bow')");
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
 assert.match(run("$('modalBody').innerHTML"),/耐久 残り1｜今の装備で攻撃：/);
 assert.deepEqual([...run("$('modalBody').innerHTML").matchAll(/data-combat-fallback="(\d+)"/g)].map(m=>m[1]),['2']);
 run("closeModal();equipCombatFallback(0,'wood_sword')");
 eq("S.equipment.weapon",'practice_sword');eq('S.equipmentEffects.weapon.durability',1);
 run("showCombatFallback();equipCombatFallback(2,'practice_gauntlet')");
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
 assert.match(body,/素手｜今の装備で攻撃：素手/);
 assert.deepEqual([...body.matchAll(/data-combat-fallback="(\d+)"/g)].map(m=>m[1]),['1']);
 run('var before=JSON.stringify(S.bag);closeModal()');eq('JSON.stringify(S.bag)',run('before'));
 run("S.enemy=false;equipCombatFallback(1,'practice_bow')");eq("S.equipment.weapon",null);
 run("S.enemy=true;showCombatFallback();equipCombatFallback(1,'practice_bow')");
 eq("S.equipment.weapon",'practice_bow');eq("S.equipmentAmmo.weapon",4);eq("S.equipmentEffects.weapon.durability",7);
 eq("S.inventory.arrows",2);eq("S.bag.length",5);eq("S.enemy",true);eq("S.ehp",50);
 eq("$('combatFallbackBtn').hidden",true);
});

test('immediate and after-reload power preview match real equipment changes, including trained fallback and reload growth',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=3;matchClock.sectionEndsAt=gameNow()+9000000;matchClock.blocked=[];S.place='山岳区画';
  var t=gameNow();S.character='raku';S.masteryAttacks={fist:12,bow:80,gun:0};
  S.equipment.weapon='practice_bow';S.equipmentAmmo.weapon=3;S.equipmentEffects??={};
  S.bag=[{id:'handgun',count:1,ammo:0}, {id:'bullets',count:5}];syncInventory();
  var before=JSON.stringify([S.equipment,S.equipmentAmmo,S.equipmentEffects,S.bag,S.inventory,S.hp,S.st]);
  var old=weaponReadiness(S,S.equipment.weapon,S.equipmentAmmo.weapon,S.equipmentEffects.weapon,t);
  var forecast=weaponReadiness(S,S.bag[0].id,S.bag[0].ammo,S.bag[0].effects,t);showBag();showItemStack(0,true);`);
 assert.equal(run('old.immediate.type'),'bow');
 assert.equal(run('forecast.immediate.type'),'fist');
 assert.equal(run('forecast.reload.type'),'gun');
 assert.equal(run('forecast.reload.rounds'),5);
 assert(run('old.immediate.attack>forecast.immediate.attack'));
 assert.match(run("$('modalBody').innerHTML"),/今すぐ：素手・攻撃力/);
 assert.match(run("$('modalBody').innerHTML"),/装填後：.*攻撃力.*（5発）/);
 assert.equal(run('JSON.stringify([S.equipment,S.equipmentAmmo,S.equipmentEffects,S.bag,S.inventory,S.hp,S.st])'),run('before'));
 assert(run("equipActor(S,0,t)&&forecast.immediate.attack===Math.floor(attackStatForType(S,actorWeaponType(S),t))"));
 assert.equal(run("reloadActor(S,t)"),5);
 assert(run("forecast.reload.attack===Math.floor(attackStatForType(S,actorWeaponType(S),t))"));
 run(`var coated=Object.keys(EQUIPMENT_SPECIAL_EFFECTS).find(id=>EQUIPMENT_SPECIAL_EFFECTS[id].reloadGrowth);
  var coat=equipmentDef(coated), ammoType=coat.ammoType;
  S.equipmentEffects={weapon:{}};S.bag=[{id:coated,count:1,ammo:0,effects:{id:coated,bonusAttack:5}},{id:ammoType,count:3}];syncInventory();
  var grew=weaponReadiness(S,coated,0,S.bag[0].effects,t);
  var fresh=weaponReadiness(S,coated,0,{id:coated,bonusAttack:0},t);`);
 assert(run('grew.reload.attack>fresh.reload.attack'));
 assert.equal(run('S.bag[0].effects.bonusAttack'),5);
 assert(run('equipActor(S,0,t)&&reloadActor(S,t)>0&&grew.reload.attack===Math.floor(attackStatForType(S,actorWeaponType(S),t))'));
 run("S.bag=[];syncInventory();var no=weaponReadiness(S,coated,0,{},t);var infinite=weaponReadiness(S,'laser_rifle',0,{},t)");
 assert.equal(run('no.reload'),null);
 assert.equal(run('no.immediate.type'),'fist');
 assert.equal(run('infinite.reload'),null);
 assert.notEqual(run('infinite.immediate.type'),'fist');
});

test('compare keeping a final shot, a loaded backup, and a melee backup without spending anything',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;
 matchClock.sectionEndsAt=gameNow()+90000;S.place='山岳区画';S.enemy=true;S.enemyKind='bird';S.ehp=50;
 S.masteryAttacks={fist:200,bow:0,gun:130};S.equipment.weapon='practice_gun';S.equipmentAmmo.weapon=1;
 S.equipmentEffects??={};S.equipmentEffects.weapon={id:'practice_gun',durability:3,wearAttacks:16};
 S.bag=[{id:'practice_bow',count:1,ammo:2},{id:'practice_gauntlet',count:1},{id:'practice_bow',count:1,ammo:0},{id:'arrows',count:3}];
 syncInventory();var before=JSON.stringify([S.bag,S.equipment,S.equipmentAmmo,S.equipmentEffects,S.hp,S.st,S.ehp]);showCombatFallback();`);
 const text=run("$('modalBody').innerHTML");
 assert.equal(run("JSON.stringify([S.bag,S.equipment,S.equipmentAmmo,S.equipmentEffects,S.hp,S.st,S.ehp])"),run('before'));
 const weapon=run("weaponReadiness(S,S.equipment.weapon,1,S.equipmentEffects.weapon).immediate.attack");
 const candidate=run("weaponReadiness(S,'practice_bow',2).immediate.attack");
 const close=run("weaponReadiness(S,'practice_gauntlet').immediate.attack");
 assert.match(text,new RegExp('今の装備で攻撃：銃・攻撃力 '+weapon));
 assert(candidate<close);
 assert.deepEqual([...text.matchAll(/直後の攻撃力 (\d+)（[＋−±]\d+）/g)].map(m=>Number(m[1])),[candidate,close]);
 assert.equal([...text.matchAll(/data-combat-fallback/g)].length,2);
 const grid=text.match(/<div class="bp-fallback-grid"[\s\S]*?<\/div>/)?.[0]||'';
 assert.equal((grid.match(/data-combat-fallback/g)||[]).length,2);
 assert.equal((grid.match(/直後の攻撃力/g)||[]).length,2);
 assert.doesNotMatch(grid,/熟練|実ダメージ/);
 assert.match(text,/<details class="bp-fallback-details"><summary>熟練・耐久の比較/);

 run("equipCombatFallback(1,'practice_gauntlet')");
 assert.equal(run("Math.floor(attackStatForType(S,actorWeaponType(S)))"),close);
 assert.equal(run("S.bag.find(e=>e.id==='practice_gun').ammo"),1);
 assert.equal(run('S.enemy&&S.ehp===50'),true);
 run("S.equipment.weapon='practice_gun';S.equipmentAmmo.weapon=0;showCombatFallback()");
 assert.match(run("$('modalBody').innerHTML"),/今の装備で攻撃：素手・攻撃力 \d+/);
});

test('the single-line battle HUD shows compatible reserve even with a full magazine, without opening the bag',()=>{
 const {run}=harness(),eq=(s,v)=>assert.equal(run(s),v,s);
 run(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;matchClock.sectionEndsAt=gameNow()+9000000;
  S.place='山岳区画';S.enemy=true;S.enemyKind='bird';S.ehp=50;
  S.equipment.weapon='practice_bow';S.equipmentAmmo.weapon=20;
  S.bag=[{id:'arrows',count:7},{id:'bullets',count:99}];syncInventory();renderCombat();
  var frozen=JSON.stringify([S.bag,S.equipmentAmmo,S.hp,S.st]);`);
 eq("$('combatWeaponAmmo').textContent",'20/20 予備7');eq("$('combatReloadBtn').hidden",true);
 run('renderCombat()');eq('JSON.stringify([S.bag,S.equipmentAmmo,S.hp,S.st])',run('frozen'));
 run('S.equipmentAmmo.weapon=0;renderCombat()');eq("$('combatWeaponAmmo').textContent",'素手 予備7');
 eq("$('combatReloadBtn').textContent",'装填 +7');
 run('reloadCombatWeapon()');eq("$('combatWeaponAmmo').textContent",'7/20 予備0');eq('S.inventory.bullets',99);
 eq('matchStats(S).reloads',1);
 run('S.equipmentAmmo.weapon=0;renderCombat()');eq("$('combatWeaponAmmo').textContent",'弾切れ → 素手');
 run("S.equipment.weapon='laser_rifle';renderCombat()");eq("$('combatWeaponAmmo').hidden",true);
 run("S.equipment.weapon='practice_bow';S.enemy=false;renderCombat()");eq("$('combatWeaponAmmo').hidden",true);
});

test('the attack button identifies a barehanded strike while a finite ranged weapon is empty',()=>{
 const {run}=harness(),text=()=>run("$('mainBtn').textContent");
 run(`startSelectedCharacter();matchClock.competitive=true;matchClock.section=3;matchClock.sectionEndsAt=gameNow()+9000000;matchClock.blocked=[];
  S.place='山岳区画';S.enemy=true;S.enemyKind='bird';S.ehp=40;
  S.equipment.weapon='practice_gun';S.equipmentAmmo.weapon=0;S.bag=[{id:'bullets',count:4}];syncInventory();renderCombat();`);
 assert.equal(text(),'👊 素手で攻撃');
 assert.equal(run('actorWeaponType(S)'),'fist');
 assert.equal(run("$('combatReloadBtn').textContent"),'装填 +4');
 run('var contact=S.enemyKind;reloadCombatWeapon();renderCombat()');
 assert.equal(run('S.enemyKind===contact&&S.equipmentAmmo.weapon===4'),true);
 assert.equal(text(),'⚔ 攻撃');
 run(`S.equipmentAmmo.weapon=0;S.busy=true;S.recoveryActionUntil=gameNow()+1000;renderCombat()`);
 assert.equal(text(),'🩹 回復中…');
 run(`S.busy=false;S.equipment.weapon='laser_rifle';renderCombat()`);assert.equal(text(),'⚔ 攻撃');
 run(`S.enemy=false;S.equipment.weapon='practice_gun';renderCombat()`);assert.equal(text(),'⌕ 探索');
});

test('a single ready spare offers a direct alternative to reloading an empty weapon',()=>{
 const setup=()=>{
  const {run}=harness();
  run(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;
   matchClock.sectionEndsAt=gameNow()+90000;S.place='山岳区画';S.enemy=true;S.enemyKind='bird';S.ehp=50;
   S.equipment.weapon='practice_gun';S.equipmentAmmo.weapon=0;S.equipmentEffects={weapon:{id:'practice_gun',durability:6}};
   S.bag=[{id:'practice_bow',count:1,ammo:3,effects:{id:'practice_bow',durability:8}},{id:'bullets',count:5},{id:'wood',count:1},{id:'water',count:1},{id:'cloth',count:1},{id:'stone',count:1}];syncInventory();closeModal();renderCombat();
   var before=JSON.stringify([S.hp,S.st,S.ehp,S.enemyKind]), item=S.bag[0];`);
  return run;
 };
 const r=setup();
 assert.equal(r("$('combatFallbackBtn').hidden"),false);
 assert.match(r("$('combatFallbackBtn').textContent"),/^持替：/);
 assert.equal(r("$('combatReloadBtn').textContent"),'装填 +5');
 r('activateCombatFallback()');
 assert.equal(r('S.equipment.weapon'),'practice_bow');assert.equal(r('S.equipmentAmmo.weapon'),3);
 assert.equal(r('S.equipmentEffects.weapon.durability'),8);
 assert(r("S.bag.some(x=>x.id==='practice_gun'&&x.ammo===0&&x.effects.durability===6)&&S.bag.length===6"));
 assert.equal(r('S.inventory.bullets'),5);assert(!r("matchStats(S).reloads||$('back').classList.contains('on')"));
 assert.equal(r('JSON.stringify([S.hp,S.st,S.ehp,S.enemyKind])'),r('before'));
 const reload=setup();reload('reloadCombatWeapon()');
 assert.equal(reload('S.equipmentAmmo.weapon'),5);assert.equal(reload('S.equipment.weapon'),'practice_gun');
 assert.equal(reload('matchStats(S).reloads'),1);assert(reload("S.bag.some(x=>x.id==='practice_bow'&&x.ammo===3&&x.effects.durability===8)"));assert(reload("$('combatFallbackBtn').hidden"));
 for(const patch of ["S.bag[0]={...item}","S.equipmentAmmo.weapon=1","S.busy=true","S.bag[0].ammo=0","S.enemyKind='fish'"]){
  const s=setup();s(patch+';activateCombatFallback()');assert.equal(s('S.equipment.weapon'),'practice_gun',patch);
 }
});

test('combat spare picker distinguishes worn copies on the selectable rows without giving a second action',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;
 matchClock.sectionEndsAt=gameNow()+90000;S.place='山岳区画';S.enemy=true;S.enemyKind='bird';S.ehp=50;
 S.equipment.weapon='practice_gun';S.equipmentAmmo.weapon=0;
 S.bag=[{id:'practice_bow',count:1,ammo:2,effects:{durability:1,wearAttacks:45}},
 {id:'practice_bow',count:1,ammo:2,effects:{durability:9,wearAttacks:0}},
 {id:'practice_gauntlet',count:1,effects:{durability:12,wearAttacks:0}}];
 syncInventory();var before=JSON.stringify([S.bag,S.equipment,S.equipmentAmmo,S.hp,S.st,S.ehp,S.actionToken]);showCombatFallback();`);
 const body=run("$('modalBody').innerHTML"), grid=body.split('<details class="bp-fallback-details">')[0];
 assert.match(grid,/data-combat-fallback="0"[^>]*>[\s\S]*?data-spare-wear="low">耐久1<\/span>/);
 assert.match(grid,/data-combat-fallback="1"[^>]*>[\s\S]*?data-spare-wear="copy">耐久9<\/span>/);
 assert.equal((grid.match(/data-spare-wear/g)||[]).length,2);
 assert.equal(run('JSON.stringify([S.bag,S.equipment,S.equipmentAmmo,S.hp,S.st,S.ehp,S.actionToken])'),run('before'));
 run("var token=S.actionToken,swaps=0,oldEquip=equipActor;equipActor=(...args)=>{swaps++;return oldEquip(...args)};equipCombatFallback(1,'practice_bow')");
 assert.equal(run('S.equipment.weapon'),'practice_bow');
 assert.equal(run('S.equipmentEffects.weapon.durability'),9);
 assert.equal(run('S.equipmentAmmo.weapon'),2);
 assert.equal(run('S.actionToken'),run('token'));
 assert.equal(run('swaps'),1);
 assert.equal(run('S.ehp'),50);
 assert.equal(run('S.bag.find(x=>x.id==="practice_bow").effects.durability'),1);
});

test('worn controls show the exact post-reload ammo and consume only that single action',()=>{
 const {run}=harness(),html=()=>run("$('modalBody').innerHTML");
 run(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;
  S.place='山岳区画';S.equipment.weapon='handgun';S.equipmentAmmo.weapon=2;
  S.bag=[{id:'bullets',count:3},{id:'arrows',count:1}];syncInventory();showEquipment();`);
 assert.match(html(),/data-equip-reload onclick="reloadFromEquipment\(\d+\)" aria-label="装填、装填済み 2\/8、予備 3、装填後 5\/8">装填 <small aria-hidden="true">2→5/);
 const before=run('JSON.stringify([S.hp,S.st,matchClock.sectionEndsAt,S.masteryAttacks])');
 assert.equal(run('reloadFromEquipment(quickWornCraftScreen.ticket)'),true);
 assert.equal(run('S.equipmentAmmo.weapon'),5);assert.equal(run('S.inventory.bullets||0'),0);
 assert.equal(run('S.inventory.arrows'),1);assert.equal(run('matchStats(S).reloads'),1);
 assert.equal(run('JSON.stringify([S.hp,S.st,matchClock.sectionEndsAt,S.masteryAttacks])'),before);
 assert.match(html(),/bp-equipment-main/);assert.match(html(),/予備なし <small aria-hidden="true">5\/8/);
 run("S.bag=[{id:'bullets',count:8}];syncInventory();showEquippedDetail('weapon','handgun')");
 assert.match(html(),/装填 <small aria-hidden="true">5→8/);
 assert.equal(run('reloadFromEquipment(quickWornCraftScreen.ticket)'),true);
 assert.equal(run('S.equipmentAmmo.weapon'),8);assert.equal(run('S.inventory.bullets'),5);
 assert.match(html(),/bp-worn-detail/);assert.match(html(),/満装填 <small aria-hidden="true">8\/8/);
});

test('worn reload rejects a stale quantity, same-ID replacement, new encounter or old panel',()=>{
 for(const stale of ["S.bag=[{id:'bullets',count:1}];syncInventory()", "S.equipmentEffects.weapon={durability:5,wearAttacks:6}",
  "S.equipment.weapon='practice_gun'","S.enemy=true;S.enemyPlayerId='new'","showEquipment()"]){
  const {run}=harness();
  run(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;
   S.place='山岳区画';S.equipment.weapon='handgun';S.equipmentEffects={weapon:{durability:9,wearAttacks:0}};
   S.equipmentAmmo.weapon=2;S.bag=[{id:'bullets',count:3}];syncInventory();showEquipment();var ticket=quickWornCraftScreen?.ticket;`);
  run(stale);const bullets=run('S.inventory.bullets');
  assert.equal(run('reloadFromEquipment(ticket)'),false,stale);
  assert.equal(run('S.equipmentAmmo.weapon'),2);assert.equal(run('S.inventory.bullets'),bullets);
  assert.equal(run('matchStats(S).reloads||0'),0);
  if(bullets===1){
   assert.match(run("$('modalBody').innerHTML"),/2→3/);
   assert.equal(run('reloadFromEquipment(quickWornCraftScreen.ticket)'),true);
   assert.equal(run('S.equipmentAmmo.weapon'),3);
  }
 }
});

test('a PvP attack wait is on the disabled attack button, without closing quick reload',()=>{
 const {run}=harness(),read=()=>run("$('mainBtn').textContent");
 run(`startSelectedCharacter();matchClock.section=4;matchClock.sectionEndsAt=gameNow()+90_000;
 S.place='山岳区画';S.enemy=true;S.enemyPlayerId='test-opponent';S.enemyKind=null;S.busy=false;
 S.equipment.weapon='practice_gun';S.equipmentAmmo.weapon=1;S.bag=[{id:'bullets',count:2}];syncInventory();
 var nowBefore=gameNow;var clock=nowBefore();gameNow=()=>clock;S.combatReadyAt=clock+1500;closeModal();refresh();`);
 assert.equal(read(),'攻撃まで 2秒');
 assert.equal(run("$('mainBtn').disabled"),true);
 assert.equal(run("$('combatReloadBtn').disabled"),false);
 assert.equal(run("$('combatReloadBtn').textContent"),'装填 +2');
 run('reloadCombatWeapon();refresh()');
 assert.equal(run('matchStats(S).reloads'),1);
 assert.equal(run('S.equipmentAmmo.weapon'),3);
 assert.equal(run('S.combatReadyAt-clock'),1500);
 assert.equal(read(),'攻撃まで 2秒');
 assert.equal(run('S.enemyPlayerId'),'test-opponent');
 run('clock+=501;refresh()');assert.equal(read(),'攻撃まで 1秒');
 run('S.busy=true;S.recoveryActionUntil=clock+700;refresh()');assert.equal(read(),'🩹 回復中…');
 run('S.busy=false;S.enemyPlayerId=null;S.enemyKind="bird";refresh()');assert.equal(read(),'⚔ 攻撃');
 run('S.enemyPlayerId="test-opponent";clock+=999;refresh()');assert.equal(read(),'⚔ 攻撃');
 assert.equal(run("$('mainBtn').disabled"),false);
});

function shownCombatReload(){
 const {run}=harness();
 run(`startSelectedCharacter();comActors.length=0;matchClock.competitive=false;matchClock.section=4;
  matchClock.sectionEndsAt=gameNow()+90000;S.place='山岳区画';S.enemy=true;S.enemyKind='bird';S.ehp=50;
  S.equipment.weapon='practice_bow';S.equipmentAmmo.weapon=0;S.bag=[{id:'arrows',count:5},{id:'bullets',count:4}];
  syncInventory();closeModal();renderCombat();`);
 assert.equal(run("$('combatReloadBtn').textContent"),'装填 +5');
 return run;
}

test('quick reload uses the amount shown on the control or updates it without spending ammo',()=>{
 const run=shownCombatReload();
 run("S.bag[0].count=2;syncInventory();reloadCombatWeapon()");
 assert.equal(run('S.equipmentAmmo.weapon'),0);
 assert.equal(run('matchStats(S).reloads||0'),0);
 assert.equal(run("$('combatReloadBtn').textContent"),'装填 +2');
 run('var end=matchClock.sectionEndsAt;reloadCombatWeapon();reloadCombatWeapon()');
 assert(run("S.equipmentAmmo.weapon===2&&S.inventory.bullets===4&&!S.inventory.arrows"));
 assert(run("matchStats(S).reloads===1&&S.enemyKind==='bird'&&S.ehp===50&&matchClock.sectionEndsAt===end"));
});

test('a clock update can change the contact or weapon without activating a different reload',()=>{
 for(const change of ["S.enemyKind='fish'","S.actionToken++","S.equipment.weapon='practice_gun'"]){
  const run=shownCombatReload();
  run(`var prevAllow=allowMatchAction;allowMatchAction=(...args)=>{allowMatchAction=prevAllow;${change};return prevAllow(...args);};
   reloadCombatWeapon();`);
  assert(run('S.equipmentAmmo.weapon===0&&S.inventory.arrows===5&&S.inventory.bullets===4'),change);
  assert.equal(run('matchStats(S).reloads||0'),0,change);
  assert.equal(run("$('combatReloadBtn').textContent"),change.includes('practice_gun')?'装填 +4':'装填 +5',change);
  run('reloadCombatWeapon()');
  assert.equal(run('matchStats(S).reloads'),1,change);
 }
});

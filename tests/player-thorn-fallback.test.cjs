const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function scene(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.competitive=true;matchClock.section=4;matchClock.sectionEndsAt=gameNow()+9000000;
 var a=comActors[0];S.place='山岳区画';a.place=S.place;
 a.equipment={body:'stinger_suit'};a.hp=120;
 S.equipment={weapon:'practice_gauntlet'};S.equipmentAmmo={};S.equipmentEffects={weapon:{id:'practice_gauntlet',durability:7}};
 S.bag=[{id:'practice_bow',count:1,ammo:0},{id:'practice_gauntlet',count:1},{id:'practice_hammer',count:1,effects:{id:'practice_hammer',durability:6}}];
 syncInventory();discoverOpponent(a);`);
 return run;
}
test('visible thorn armor exposes a one-tap sidegrade; only ready non-fist weapons are offered',()=>{
 const g=scene();
 assert.equal(g('combatThornCounter()'),true);
 assert.equal(g("$('combatFallbackBtn').hidden"),false);
 assert.match(g("$('combatFallbackBtn').textContent"),/^対トゲ持替：.+/);
 assert.equal(g('combatFallbackRows().map(x=>x.i).join()'),'2');
 g('showCombatFallback()');
 assert.match(g("$('modalBody').innerHTML"),/拳で当てると反撃/);
 assert.equal(g('S.equipment.weapon'),'practice_gauntlet');
 g("equipCombatFallback(2,'practice_hammer')");
 assert.equal(g('S.equipment.weapon'),'practice_hammer');
 assert.equal(g('S.equipmentEffects.weapon.durability'),6);
 assert.equal(g("S.bag.find(x=>x.id==='practice_gauntlet'&&x.effects?.durability===7).id"),'practice_gauntlet');
 assert.equal(g('combatThornCounter()'),false);
 assert.equal(g('S.enemy'),true);
});
test('uses only last observed armor and old contact controls cannot change gear',()=>{
 const g=scene();
 g('a.equipment.body=null;renderCombat()');
 assert.equal(g('combatThornCounter()'),true);
 g('showCombatFallback();clearPlayerEncounter();renderCombat();equipCombatFallback(2,"practice_hammer")');
 assert.equal(g('S.equipment.weapon'),'practice_gauntlet');
 assert.equal(g("$('combatFallbackBtn').hidden"),true);
});
test('closing, a new contact, or an identical-ID bag replacement cannot reuse an older button',()=>{
 const g=scene();
 g('showCombatFallback();var first=combatFallbackContext.serial;closeModal()');
 assert.equal(g("equipCombatFallback(2,'practice_hammer',first)"),false);
 assert.equal(g('S.equipment.weapon'),'practice_gauntlet');
 g('showCombatFallback();var previous=combatFallbackContext.serial;discoverOpponent(a,true);showCombatFallback()');
 assert.notEqual(g('combatFallbackContext.serial'),g('previous'));
 assert.equal(g("equipCombatFallback(2,'practice_hammer',previous)"),false);
 assert.equal(g('S.equipment.weapon'),'practice_gauntlet');
 g("S.bag[2]={id:'practice_hammer',count:1,effects:{id:'practice_hammer',durability:3}};syncInventory()");
 assert.equal(g("equipCombatFallback(2,'practice_hammer',combatFallbackContext.serial)"),false);
 assert.equal(g('S.equipment.weapon'),'practice_gauntlet');
 g("showCombatFallback();equipCombatFallback(2,'practice_hammer',combatFallbackContext.serial)");
 assert.equal(g('S.equipment.weapon'),'practice_hammer');
 assert.equal(g('S.equipmentEffects.weapon.durability'),3);
});
test('one ready weapon with empty magazine and no reload can be equipped from the battle control alone',()=>{
 const g=scene();
 g("S.equipment.weapon='practice_bow';S.equipmentEffects={weapon:{id:'practice_bow',durability:7}};S.equipmentAmmo.weapon=0;S.bag=[{id:'practice_hammer',count:1,effects:{id:'practice_hammer',durability:6}}];syncInventory();renderCombat()");
 assert.match(g("$('combatFallbackBtn').textContent"),/持替/);
 assert.equal(g('S.equipment.weapon'),'practice_bow');
 const start=g('S.hp'),time=g('matchClock.sectionEndsAt');g('activateCombatFallback()');
 assert.equal(g('S.equipment.weapon'),'practice_hammer');
 assert.equal(g('S.equipmentEffects.weapon.durability'),6);
 assert.equal(g('S.hp'),start);assert.equal(g('matchClock.sectionEndsAt'),time);
 assert.equal(g('S.enemy'),true);assert.equal(g("$('back').classList.contains('on')"),false);
 assert.equal(g("S.bag.find(e=>e.id==='practice_bow').ammo"),0);
});
test('a stale direct control cannot equip after firing its last shot or replacing the spare; reserve enables reload',()=>{
 const g=scene();
 g("S.equipment.weapon='practice_bow';S.equipmentAmmo.weapon=1;S.bag=[{id:'practice_hammer',count:1}];syncInventory();renderCombat();S.equipmentAmmo.weapon=0;activateCombatFallback()");
 assert.equal(g('S.equipment.weapon'),'practice_bow');assert.equal(g("$('back').classList.contains('on')"),false);
 g("renderCombat();S.bag[0]={id:'practice_hammer',count:1};syncInventory();activateCombatFallback()");
 assert.equal(g('S.equipment.weapon'),'practice_bow');
 g("S.encounterSnapshot.equipment.body=null;S.bag.push({id:combatReloadOption().id,count:1});syncInventory();activateCombatFallback()");
 assert.equal(g('S.equipment.weapon'),'practice_bow');
 g('renderCombat()');
 assert.equal(g('combatDirectGear.reason'),'dryWithReserve');
 assert.equal(g("$('combatReloadBtn').hidden"),false);
});

test('the single named thorn-safe spare equips from battle with no extra action or attack',()=>{
 const r=scene();
 const hp=r('S.hp'),enemy=r('a.hp'),end=r('matchClock.sectionEndsAt'),token=r('S.actionToken');
 r('activateCombatFallback()');
 assert.equal(r('S.equipment.weapon'),'practice_hammer');
 assert.equal(r('S.equipmentEffects.weapon.durability'),6);
 assert.equal(r('S.actionToken'),token);
 assert.equal(r('S.hp'),hp);assert.equal(r('a.hp'),enemy);assert.equal(r('matchClock.sectionEndsAt'),end);
 assert.equal(r("$('back').classList.contains('on')"),false);
 assert.equal(r('S.enemy'),true);
});
test('multiple thorn-safe spares still show a choice; stale named control never equips a replacement instance',()=>{
 const r=scene();
 r("S.bag[0].ammo=2;syncInventory();renderCombat()");
 assert.equal(r('combatDirectGear'),null);
 r('activateCombatFallback()');
 assert.equal(r("$('back').classList.contains('on')"),true);
 assert.equal(r('S.equipment.weapon'),'practice_gauntlet');
 const stale=scene();
 stale('S.bag[2]={...S.bag[2]};syncInventory();activateCombatFallback()');
 assert.equal(stale('S.equipment.weapon'),'practice_gauntlet');
 const contact=scene();
 contact('clearPlayerEncounter();activateCombatFallback()');
 assert.equal(contact('S.equipment.weapon'),'practice_gauntlet');
});


test('known thorns: reload and the one ready non-fist spare remain separate direct choices',()=>{
 for(const act of ['activateCombatFallback()','reloadCombatWeapon()']){
  const r=scene();
  r("S.equipment.weapon='practice_bow';S.equipmentEffects={weapon:{id:'practice_bow',durability:7}};S.equipmentAmmo.weapon=0;receive('arrows',3);renderCombat();");
  assert.equal(r("$('combatReloadBtn').hidden"),false);
  assert.match(r("$('combatFallbackBtn').textContent"),/^対トゲ持替：/);
  const hp=r('S.hp'),enemy=r('a.hp'),st=r('S.st'),end=r('matchClock.sectionEndsAt');
  r(act);
  const moved=act.startsWith('activate');
  assert.equal(r('S.equipment.weapon'),moved?'practice_hammer':'practice_bow');
  assert.equal(r('S.inventory.arrows||0'),moved?3:0);
  assert.equal(r('S.equipmentAmmo.weapon||0'),moved?0:3);
  assert.equal(r('matchStats(S).reloads||0'),moved?0:1);
  assert.equal(r('S.hp'),hp);assert.equal(r('a.hp'),enemy);assert.equal(r('S.st'),st);assert.equal(r('matchClock.sectionEndsAt'),end);
  assert.equal(r('S.enemy'),true);assert.equal(r("$('back').classList.contains('on')"),false);
 }
});

test('empty ranged thorn shortcut stays off with multiple valid spares and rejects a stale visit',()=>{
 const r=scene();
 r("S.equipment.weapon='practice_gun';S.equipmentAmmo.weapon=0;receive('bullets',3);renderCombat()");
 assert.notEqual(r('combatDirectGear'),null);
 r("S.locationVersion=(S.locationVersion||0)+1;activateCombatFallback()");
 assert.equal(r('S.equipment.weapon'),'practice_gun');
 r("S.bag[0].ammo=2;renderCombat();activateCombatFallback()");
 assert.equal(r('combatDirectGear'),null);
 assert.equal(r("$('back').classList.contains('on')"),true);
 assert.equal(r('S.equipment.weapon'),'practice_gun');
 assert.equal(r('S.inventory.bullets'),3);
});

function wearScene(){
 const {run}=harness();
 run(`Math.random=()=>.5;startSelectedCharacter();matchClock.competitive=true;matchClock.section=4;matchClock.sectionEndsAt=gameNow()+900000;matchClock.nextBlocked=[];
 var foe=comActors[0];comActors.splice(1);S.place=foe.place='商業区画';foe.hp=120;foe.equipment={};foe.nextActionAt=gameNow()+999999;
 S.equipment={weapon:'practice_bow'};S.equipmentAmmo={weapon:2};S.equipmentEffects={weapon:{id:'practice_bow',durability:1,wearAttacks:78}};
 S.bag=[{id:'practice_hammer',count:1,effects:{id:'practice_hammer',durability:6}},{id:'arrows',count:3}];syncInventory();discoverOpponent(foe);
 var before=JSON.stringify([S.hp,S.st,foe.hp,S.inventory.arrows,matchStats(S).reloads||0,matchStats(S).pvpAttacks||0,`+
 `matchClock.sectionEndsAt,S.enemyPlayerId]);`);
 return run;
}
test('a worn weapon can fire or reload, or the named ready spare can be equipped in one action',()=>{
 const r=wearScene();
 assert.equal(r('combatDirectGear.reason'),'wear');
 assert.match(r("$('combatFallbackBtn').textContent"),/^持替：/);
 assert.match(r("$('mainBtn').textContent"),/攻撃/);
 assert.equal(r("$('combatReloadBtn').textContent"),'装填 +3');
 r('activateCombatFallback()');
 assert.equal(r('S.equipment.weapon'),'practice_hammer');
 assert.equal(r('S.equipmentEffects.weapon.durability'),6);
 assert.equal(r("S.bag.find(e=>e.id==='practice_bow').ammo"),2);
 assert.equal(r("S.bag.find(e=>e.id==='practice_bow').effects.durability"),1);
 assert.equal(r('JSON.stringify([S.hp,S.st,foe.hp,S.inventory.arrows,matchStats(S).reloads||0,matchStats(S).pvpAttacks||0,matchClock.sectionEndsAt,S.enemyPlayerId])'),r('before'));
});
test('repair, stale bag or new visit invalidates the direct control; several ready spares remain a choice',()=>{
 for(const patch of ["S.equipmentEffects.weapon.durability=2","S.bag[0]={...S.bag[0]}","(S.locationVersion=(S.locationVersion||0)+1)","S.busy=true"]){
  const r=wearScene();
  r(patch+';activateCombatFallback()');
  assert.equal(r('S.equipment.weapon'),'practice_bow',patch);
 }
 const r=wearScene();
 r("receive('frying_pan',1,null,S);renderCombat();activateCombatFallback()");
 assert.equal(r('combatDirectGear'),null);
 assert.equal(r("$('modalTitle').textContent"),'⚔ すぐに使える予備武器');
 assert.equal(r('S.equipment.weapon'),'practice_bow');
});

test('a sole ready spare can save the last round in one tap, while Attack and Reload stay separate',()=>{
 const setup=()=>{const r=wearScene();r("S.equipmentEffects.weapon.durability=4;S.equipmentAmmo.weapon=1;S.bag=S.bag.slice(0,1);syncInventory();renderCombat();var unchanged=JSON.stringify([S.hp,S.st,foe.hp,matchClock.sectionEndsAt,S.enemyPlayerId,S.matchStats]);");return r;};
 const r=setup();
 assert.equal(r('combatDirectGear.reason'),'last');
 assert.match(r("$('mainBtn').textContent"),/攻撃/);
 assert.equal(r("$('combatReloadBtn').hidden"),true);
 r('activateCombatFallback()');
 assert.equal(r('S.equipment.weapon'),'practice_hammer');
 assert.equal(r("S.bag.find(e=>e.id==='practice_bow').ammo"),1);
 assert.equal(r("S.bag.find(e=>e.id==='practice_bow').effects.durability"),4);
 assert.equal(r("JSON.stringify([S.hp,S.st,foe.hp,matchClock.sectionEndsAt,S.enemyPlayerId,S.matchStats])"),r('unchanged'));
 for(const patch of ["receive('arrows',1,null,S)","S.equipmentAmmo.weapon=0","S.equipmentAmmo.weapon=2","receive('frying_pan',1,null,S)"]){
  const t=setup();t(patch+';activateCombatFallback()');
  assert.equal(t('S.equipment.weapon'),'practice_bow',patch);
 }
 const k=setup();k("receive('frying_pan',1,null,S);renderCombat();activateCombatFallback()");
 assert.equal(k("$('modalTitle').textContent"),'⚔ すぐに使える予備武器');
 assert.equal(k('S.equipmentAmmo.weapon'),1);
});

function counterWearScene(type='gun'){
 const r=wearScene();
 const id=type==='gun'?'practice_gun':'practice_sword',gear=type==='gun'?"{body:'charged_suit'}":"{arm:'steel_armguard'}";
 r(`foe.equipment=${gear};S.equipment={weapon:'${id}'};
 S.equipmentAmmo={weapon:2};S.equipmentEffects={weapon:{id:'${id}',durability:1,wearAttacks:0}};
 S.bag=[{id:'${id}',count:1,ammo:3,effects:{id:'${id}',durability:1,wearAttacks:0}},
  {id:'practice_hammer',count:1,effects:{id:'practice_hammer',durability:6}}];syncInventory();discoverOpponent(foe,true);renderCombat();`);
 return r;
}
test('observed counter-wear armor prefers an intact swap rather than another copy one hit from breaking',()=>{
 for(const type of ['gun','slash']){
  const r=counterWearScene(type);
  assert.equal(r('combatFallbackRows().map(x=>x.i).join()'),'1',type);
  assert.equal(r('combatDirectGear.reason'),'counterWear',type);
  assert.match(r("$('combatFallbackBtn').textContent"),/^持替：/);
  assert.match(r("$('mainBtn').textContent"),/攻撃/);
  const before=r('JSON.stringify([S.hp,S.st,foe.hp,S.actionToken,matchStats(S).pvpAttacks||0,matchStats(S).reloads||0,matchClock.sectionEndsAt])');
  r('activateCombatFallback()');
  assert.equal(r('S.equipment.weapon'),'practice_hammer');
  assert.equal(r('S.equipmentEffects.weapon.durability'),6);
  assert.equal(r('S.bag.filter(x=>x.id!==S.equipment.weapon&&x.effects?.durability===1).length'),2);
  assert.equal(r('JSON.stringify([S.hp,S.st,foe.hp,S.actionToken,matchStats(S).pvpAttacks||0,matchStats(S).reloads||0,matchClock.sectionEndsAt])'),before);
  assert.equal(r('S.enemy'),true);
  assert.equal(r("$('back').classList.contains('on')"),false);
 }
});
test('counter-wear choice reads the armor snapshot only and leaves the old viable choices when none is safer',()=>{
 const r=counterWearScene();
 r("foe.equipment.body=null;renderCombat()");
 assert.equal(r('combatDirectGear.reason'),'counterWear');
 r("S.encounterSnapshot.equipment.body=null;activateCombatFallback()");
 assert.equal(r('S.equipment.weapon'),'practice_gun');
 r('renderCombat()');assert.equal(r('combatDirectGear'),null);assert.equal(r('combatFallbackRows().length'),2);
 const v=counterWearScene();
 v('S.bag=S.bag.slice(0,1);syncInventory();renderCombat()');
 assert.equal(v('combatDirectGear.reason'),'wear');assert.equal(v('combatFallbackRows().length'),1);
 const w=counterWearScene();
 w("S.bag[0].effects.durability=7;renderCombat();activateCombatFallback()");
 assert.equal(w('combatDirectGear'),null);
 assert.match(w("$('modalBody').innerHTML"),/相手の防具で武器が破損するおそれ/);
 assert.equal(w('S.equipment.weapon'),'practice_gun');
});

test('the attack button names the last shot or at-risk durability without taking any action',()=>{
 const g=scene();
 g("a.equipment={};discoverOpponent(a,true);S.equipment.weapon='practice_bow';S.equipmentEffects={weapon:{id:'practice_bow',durability:7}};S.equipmentAmmo.weapon=1;S.bag=[{id:'practice_hammer',count:1}];syncInventory();refresh()");
 assert.equal(g("$('mainBtn').textContent"),'⚔ 攻撃・残り1発');
 assert.equal(g("$('combatReloadBtn').hidden"),true);
 assert.match(g("$('combatFallbackBtn').textContent"),/^持替：/);
 const before=g('JSON.stringify([S.bag,S.hp,S.st,S.equipmentAmmo,S.equipmentEffects,S.actionToken,matchClock.sectionEndsAt])');
 g('renderCombat();renderCombat()');
 assert.equal(g('JSON.stringify([S.bag,S.hp,S.st,S.equipmentAmmo,S.equipmentEffects,S.actionToken,matchClock.sectionEndsAt])'),before);
 g("S.bag.push({id:equipmentDef('practice_bow').ammoType,count:2});syncInventory();renderCombat()");
 assert.equal(g("$('mainBtn').textContent"),'⚔ 攻撃');
 assert.equal(g("$('combatReloadBtn').hidden"),false);
 g("S.equipmentEffects.weapon.durability=1;renderCombat()");
 assert.equal(g("$('mainBtn').textContent"),'⚔ 攻撃・耐久1');
 g("S.equipmentAmmo.weapon=0;renderCombat()");
 assert.equal(g("$('mainBtn').textContent"),'👊 素手で攻撃');
 g("S.busy=true;S.recoveryActionUntil=gameNow()+3000;renderCombat()");
 assert.equal(g("$('mainBtn').textContent"),'🩹 回復中…');
 g("S.busy=false;S.recoveryActionUntil=0;clearPlayerEncounter();renderCombat()");
 assert.equal(g("$('mainBtn').textContent"),'⌕ 探索');
});

function drySpareChoice(){
 const r=wearScene();
 r(`S.equipmentAmmo.weapon=0;S.equipmentEffects.weapon.durability=7;
 S.bag=[{id:'arrows',count:6},{id:'practice_hammer',count:1,effects:{id:'practice_hammer',durability:6}},
  {id:'frying_pan',count:1,effects:{id:'frying_pan',durability:4}},
  {id:'practice_gun',ammo:0,count:1}];syncInventory();renderCombat();`);
 return r;
}
test('empty weapon with reserve leaves reload visible alongside a choice of two ready spares',()=>{
 const r=drySpareChoice();
 assert.equal(r("$('combatReloadBtn').hidden"),false);
 assert.equal(r("$('combatFallbackBtn').hidden"),false);
 assert.equal(r('combatDirectGear'),null);
 assert.equal(r('combatFallbackRows().map(x=>x.entry.id).join()'),'practice_hammer,frying_pan');
 const snapshot=r('JSON.stringify([S.hp,S.st,foe.hp,S.inventory.arrows,S.enemyPlayerId,matchClock.sectionEndsAt,matchStats(S).reloads||0,matchStats(S).pvpAttacks||0])');
 r('activateCombatFallback()');
 assert.match(r("$('modalBody').innerHTML"),/data-combat-fallback="1"/);
 assert.match(r("$('modalBody').innerHTML"),/data-combat-fallback="2"/);
 assert.equal(r('S.equipment.weapon'),'practice_bow');
 r("equipCombatFallback(2,'frying_pan')");
 assert.equal(r('S.equipment.weapon'),'frying_pan');
 assert.equal(r('S.equipmentEffects.weapon.durability'),4);
 assert.equal(r("S.bag.find(x=>x.id==='practice_bow').effects.durability"),7);
 assert.equal(r('JSON.stringify([S.hp,S.st,foe.hp,S.inventory.arrows,S.enemyPlayerId,matchClock.sectionEndsAt,matchStats(S).reloads||0,matchStats(S).pvpAttacks||0])'),snapshot);
});
test('if the weapon has been reloaded while the old picker exists, the dry-spare action is stale',()=>{
 const r=drySpareChoice();r('activateCombatFallback();S.equipmentAmmo.weapon=2');
 assert.equal(r("equipCombatFallback(1,'practice_hammer')"),false);
 assert.equal(r('S.equipment.weapon'),'practice_bow');
});

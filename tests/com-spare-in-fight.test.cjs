const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function scene(transform){
 const {run}=harness(false,transform);
 run(`startSelectedCharacter();matchClock.competitive=true;matchClock.section=4;matchClock.sectionEndsAt=gameNow()+9000000;
 matchClock.blocked=[];matchClock.nextBlocked=[];
 var a=comActors[0], now=gameNow(), target=S;S.place='山岳区画';a.place=S.place;
 Object.assign(a,{character:'hyouga',level:15,hp:200,st:100,preferredWeaponType:'gun',equipment:{weapon:'practice_gun'},equipmentAmmo:{weapon:0},equipmentEffects:{weapon:{id:'practice_gun',durability:3}},bag:[{id:'practice_bow',count:1,ammo:0},{id:'super_wild_hammer',count:1,effects:{id:'super_wild_hammer',bonusAttack:24}}],masteryAttacks:{fist:0,hammer:220,gun:80,bow:0},recoveryReadyAt:{},bodyInjuries:{}});
 Object.assign(S,{character:'kaito',level:8,hp:125,equipment:{},equipmentAmmo:{},equipmentEffects:{},st:70,bodyInjuries:{}});
 syncInventory(a);observeOpponent(a,S,now);`);
 return run;
}
test('observed opponent makes COM swap an empty gun for a viable ready spare using one action',()=>{
 const r=scene();const before=r('S.hp');
 assert.equal(r('handleComCombatDecision(a,S,now,"player")'),true);
 assert.equal(r('a.equipment.weapon'),'super_wild_hammer');
 assert.equal(r('a.equipmentEffects.weapon.bonusAttack'),24);
 assert.equal(r('a.bag.find(x=>x.id==="practice_gun").effects.durability'),3);
 assert.equal(r('a.bag[0].id'),'practice_bow');
 assert.equal(r('a.preferredWeaponType'),'gun');
 assert.equal(r('S.hp'),before);
 assert.equal(r('a.lastDecision.action'),'swap');
 assert.match(r('a.lastDecision.reason'),/予備武器/);
 assert.notEqual(r('a.opponent'),null);
});
test('preserve reload and fists finish; no blind switch or switch into lethal retaliation',()=>{
 for(const setup of ['a.opponent=null','receive("bullets",5,null,a)','S.hp=1','a.hp=8','a.bag.splice(1)']){
  const r=scene();r(setup+';syncInventory(a);handleComCombatDecision(a,S,now,"player")');
  assert.equal(r('a.equipment.weapon'),'practice_gun',setup);
 }
 const r=scene();r('handleComCombatDecision(a,drones.bird,now,"drone")');
 assert.equal(r('a.equipment.weapon'),'practice_gun');
});
test('in the final area, prepare spare on a normal turn before paying to discover anyone',()=>{
 const r=scene();
 r(`a.opponent=null;matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place);S.place=a.place;
 Math.random=()=>0;var firstHP=S.hp,searches=a.matchStats.searches||0,st0=a.st;
 stepCom(a,now);`);
 assert.equal(r('a.equipment.weapon'),'super_wild_hammer');
 assert.equal(r('a.equipmentEffects.weapon.bonusAttack'),24);
 assert.equal(r('a.bag.find(x=>x.id==="practice_gun").effects.durability'),3);
 assert.equal(r('a.opponent'),null);
 assert.equal(r('a.matchStats.searches||0'),r('searches'));
 assert.equal(r('a.st'),r('st0'));
 assert.equal(r('S.hp'),r('firstHP'));
 r('stepCom(a,now+3000)');
 assert.equal(r('a.matchStats.searches'),r('searches+1'));
 assert.equal(r('a.opponent?.id'),r('S.id'));
 assert.equal(r('S.hp'),r('firstHP'));
 assert.equal(r('a.preferredWeaponType'),'gun');
});
test('presearch fallback never overrides reload, a working weapon, unbeatable fists or ordinary patrol',()=>{
 for(const [setup,expect] of [
  ['receive("bullets",4,null,a)','practice_gun'],['a.equipmentAmmo.weapon=1','practice_gun'],
  ['a.bag.pop()','practice_gun'],['a.masteryAttacks.fist=500;a.masteryAttacks.hammer=0;a.bag[1]={id:"practice_hammer",count:1}','practice_gun'],
  ['delete a.equipment.weapon','super_wild_hammer']]){
  const r=scene();
  r('a.opponent=null;matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place);'+setup+';syncInventory(a);stepCom(a,now)');
  assert.equal(r('a.equipment.weapon'),expect,setup);
 }
 const r=scene();r('a.opponent=null;matchClock.section=9;comFinalSearch(a,now)');
 assert.equal(r('a.equipment.weapon'),'practice_gun');
 r('matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place);a.opponent={};');
 assert.equal(r('comPrepareFinalSpare(a,now)'),false);
});

test('a nonempty magazine predicted to run short triggers a safe swap instead of fleeing or spending its last shot',()=>{
 const r=scene();
 r('a.equipmentAmmo.weapon=1;var before=evaluateCombat(a,S,now),budget=a.hp,enemyHP=S.hp');
 assert.equal(r('before.action'),'retreat');
 assert.equal(r('before.ammoShort'),true);
 assert.equal(r('handleComCombatDecision(a,S,now,"player")'),true);
 assert.equal(r('a.place'),r('S.place'));
 assert.equal(r('a.lastDecision.action'),'swap');
 assert.match(r('a.lastDecision.reason'),/残弾不足/);
 assert.equal(r('a.bag.find(x=>x.id==="practice_gun").ammo'),1);
 assert.equal(r('a.bag.find(x=>x.id==="practice_gun").effects.durability'),3);
 assert.equal(r('a.equipment.weapon'),'super_wild_hammer');
 assert.equal(r('a.preferredWeaponType'),'gun');
 assert.equal(r('a.hp'),r('budget'));assert.equal(r('S.hp'),r('enemyHP'));
 r('var resolveResult=playerCombatRound(a,S,now+3000,true)');
 assert(r('!!resolveResult&&S.hp<enemyHP'));
});
test('loaded finishers, enough reserve, unreliable spare and no contact do not change equipment',()=>{
 for(const setup of ['S.hp=1','receive("bullets",30,null,a)','a.hp=8','a.bag.pop()','a.opponent=null']){
  const r=scene();r('a.equipmentAmmo.weapon=1;'+setup+';syncInventory(a);handleComCombatDecision(a,S,now,"player")');
  assert.equal(r('a.equipment.weapon'),'practice_gun',setup);
 }
});

function finishing(){
 const r=scene();
 r(`a.hp=Math.floor(actorMax(a,'hp')*.65);a.equipment={weapon:'super_wild_hammer'};a.equipmentAmmo={};a.equipmentEffects.weapon={bonusAttack:24};
   receive('ration',2,null,a);syncInventory(a);S.hp=1;S.equipment={};S.character='kaito';
   a.pvpAction={targetId:S.id,dueAt:now};var n=a.inventory.ration;var oldSkill=a.characterSkillReadyAt;Math.random=()=>.9999;`);
 return r;
}
test('known low-HP enemy goes down to a guarded blow; healthy COM saves a ration and its skill',()=>{
 const r=finishing();
 assert.equal(r('comSafePvpFinish(a,S,now)'),true);
 r('comFightOpponent(a,now)');
 assert.equal(r('S.hp'),0);
 assert.equal(r('a.inventory.ration'),r('n'));
 assert.equal(r('a.characterSkillReadyAt'),r('oldSkill'));
 assert.equal(r('a.matchStats.guardedAttacks'),1);
 assert.match(r('a.matchEvents.map(e=>e.text).join(" ")'),/通常攻撃で倒せる見込み。回復アイテムを温存/);
});
test('retains original healing for pressure, poisoning, deadly balance and unavailable or risky finishes',()=>{
 for(const change of ['a.damageNotice={area:a.place,at:now}','a.injuryUntil=now+1000','a.hp=Math.floor(actorMax(a,"hp")*.45)',
  'S.hp=120','S.equipment.accessory=Object.keys(EQUIPMENT_SPECIAL_EFFECTS).find(id=>EQUIPMENT_SPECIAL_EFFECTS[id].deadlyBalance)',
  'a.equipment={weapon:"practice_gun"};a.equipmentAmmo={weapon:0}','a.opponent=null']){
  const r=finishing();r(change);assert.equal(r('comSafePvpFinish(a,S,now)'),false,change);
 }
 const r=finishing();r('a.damageNotice={area:a.place,at:now};var origin=a.place;comFightOpponent(a,now)');
 assert.equal(r('a.inventory.ration'),r('n-1'));
 assert.equal(r('a.matchStats.recoveryItems'),1);
 assert.equal(r('a.matchStats.pvpAttacks||0'),0);
 assert.equal(r('S.hp'),1);
 assert.equal(r('a.place'),r('origin'));
 assert.equal(r('a.characterSkillReadyAt'),r('oldSkill'));
 r('comFightOpponent(a,now+1000);comFightOpponent(a,now+2000)');
 assert(r('a.matchStats.pvpAttacks>0'));
});

test('an observed thorn suit can justify a safe non-fist backup, not switching into another counter',()=>{
 const r=scene();r("a.equipment={weapon:'practice_gauntlet'};a.equipmentAmmo={};a.equipmentEffects={};a.preferredWeaponType='fist';a.masteryAttacks.fist=1;a.masteryAttacks.hammer=220;S.equipment={body:'stinger_suit'};S.hp=125;a.hp=110;var before=evaluateCombat(a,S,now,'player');");
 assert.equal(r('before.action'),'retreat');
 const start=r('a.hp'),enemy=r('S.hp');assert(r("handleComCombatDecision(a,S,now,'player')"));
 assert.equal(r('a.equipment.weapon'),'super_wild_hammer');
 assert.match(r('a.lastDecision.reason'),/トゲ/);
 assert.equal(r('a.preferredWeaponType'),'fist');
 assert.equal(r('a.hp'),start);assert.equal(r('S.hp'),enemy);
 for(const extra of ["a.hp=8","a.bag=[{id:'practice_gauntlet',count:1}];syncInventory(a)","a.opponent=null","S.equipment={}","S.hp=1"]){
  const s=scene();s("a.equipment={weapon:'practice_gauntlet'};a.equipmentAmmo={};a.equipmentEffects={};a.masteryAttacks.fist=1;S.equipment={body:'stinger_suit'};"+extra+";handleComCombatDecision(a,S,now,'player')");
  assert.equal(s('a.equipment.weapon'),'practice_gauntlet',extra);
 }
});

test('Bjorn replaces a broken hammer while the observed opponent is still in contact',()=>{
 const r=scene();
 r(`a.character='bjorn';a.preferredWeaponType='hammer';a.equipment.weapon='steel_hammer';
 a.bag[1].effects.durability=7;breakEquippedWeapon(a,now);var plan=evaluateCombat(a,S,now),hp=S.hp,own=a.hp;`);
 assert.equal(r('a.equipment.weapon'),null);
 assert.equal(r('handleComCombatDecision(a,S,now,"player")'),true);
 assert.equal(r('a.equipment.weapon'),'super_wild_hammer');
 assert.equal(r('a.equipmentEffects.weapon.durability'),7);
 assert.equal(r('a.preferredWeaponType'),'hammer');
 assert.equal(r('S.hp'),r('hp'));
 assert.equal(r('a.hp'),r('own'));
 assert.equal(r('a.lastDecision.action'),'swap');
 assert.match(r('a.lastDecision.reason'),/武器なし/);
 r('var follow=playerCombatRound(a,S,now+3000,true)');
 assert(r('follow&&S.hp<hp'));
});
test('unarmed COM does not trade a safe one-hit finish, unseen contact, or an unsafe equip turn for a swap',()=>{
 for(const setup of ['S.hp=1','a.opponent=null','a.hp=8','a.bag.pop()']){
  const r=scene();
  r('breakEquippedWeapon(a,now);'+setup+';syncInventory(a);handleComCombatDecision(a,S,now,"player")');
  assert.equal(r('a.equipment.weapon'),null,setup);
 }
});

function setup(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;
 var z=comActors[0];
 Object.assign(z,{character:'zakuro',preferredWeaponType:'slash'});
 z.place='海岸区画';z.bag=[{id:'swordfish',count:1}];syncInventory(z);
 z.equipment.weapon='survival_knife';z.equipmentAmmo={};z.equipmentEffects={weapon:{durability:6}};
 var recipe=recipes.find(r=>r.id==='swordfish_sashimi');`);
 return run;
}
test('COM preserves a ready knife if the only compatible backup is empty or broken',()=>{
 for(const [backup,reserve] of [[{id:'practice_bow',count:1,ammo:0},null],[{id:'practice_bow',count:1,ammo:0},'bullets'],
  [{id:'practice_bow',count:1,ammo:5,effects:{durability:0}},'arrows'],[{id:'handgun',count:1,ammo:4},null]]){
   const r=setup();
   r(`z.bag.push(${JSON.stringify(backup)});if(${JSON.stringify(reserve)})receive(${JSON.stringify(reserve)},1,null,z);syncInventory(z)`);
   const before=r('JSON.stringify(z)');
   assert.equal(r('comCraftConsumption(recipe,z)'),null);
   assert.equal(r('JSON.stringify(z)'),before);
   assert.equal(r('!!craftConsumption(recipe,z)'),true,'the player-level recipe rule remains unchanged');
 }
});
test('loaded reserves, an arrow reserve, and another melee weapon preserve cooking choice',()=>{
 for(const [backup,reserve] of [[{id:'practice_bow',count:1,ammo:2},null],[{id:'practice_bow',count:1,ammo:0},'arrows'],
  [{id:'scissors',count:1,effects:{durability:1}},null]]){
   const r=setup();
   r(`z.bag.push(${JSON.stringify(backup)});if(${JSON.stringify(reserve)})receive(${JSON.stringify(reserve)},1,null,z);syncInventory(z)`);
   assert.equal(r('!!comCraftConsumption(recipe,z)'),true);assert.equal(r('craftActor(z,recipe)'),true);
   assert.equal(r('z.equipment.weapon'),null);assert.equal(r('z.inventory.swordfish_sashimi'),5);
   assert.equal(r('z.inventory.arrows||0'),reserve==='arrows'?1:0);
 }
});
test('backup uses the projected post-craft stacks, not stale actor inventory',()=>{
 const r=setup();
 r("z.bag.push({id:'practice_bow',count:1,ammo:0});z.inventory.arrows=99");
 assert.equal(r("comUsableBackup(z,z.bag)"),false);
 assert.equal(r('comCraftConsumption(recipe,z)'),null);
});

test('after observing a nearby opponent, an untrained empty gun can yield to a ready much faster spare even with reserve ammunition',()=>{
 const r=scene();
 r(`S.level=9;S.hp=110;a.hp=180;a.masteryAttacks.gun=0;receive('bullets',40,null,a);
 syncInventory(a);var before=evaluateCombat(a,S,now);var ticket=a.actionToken;var deadline=matchClock.sectionEndsAt;
 a.pvpAction={targetId:S.id,dueAt:now};comFightOpponent(a,now);`);
 assert.equal(r('before.action'),'reload');
 assert.equal(r('a.lastDecision.action'),'swap');
 assert.match(r('a.lastDecision.reason'),/装填より短く安全/);
 assert.equal(r('a.equipment.weapon'),'super_wild_hammer');
 assert.equal(r('a.preferredWeaponType'),'gun');
 assert.equal(r('a.inventory.bullets'),40);
 assert.equal(r('a.hp'),180);assert.equal(r('S.hp'),110);
 assert.equal(r('a.actionToken'),r('ticket'));assert.equal(r('matchClock.sectionEndsAt'),r('deadline'));
 assert.equal(r('a.matchStats.pvpAttacks||0'),0);
 assert.equal(r('a.bag.find(x=>x.id==="practice_gun").effects.durability'),3);
 r('var n=now+3000;observeOpponent(a,S,n);a.pvpAction={targetId:S.id,dueAt:n};Math.random=()=>.04;comFightOpponent(a,n)');
 assert.ok(r('S.hp')<110);
});

test('the optional swap never beats an already sufficient gun, a lethal turn or exhausted backup',()=>{
 for(const extra of [
  'a.masteryAttacks.gun=180',
  'a.hp=8',
  'a.bag[1].effects.durability=0',
  'a.bag[1]={id:"practice_bow",count:1,ammo:0}',
  'a.opponent=null',
  'a.equipmentAmmo.weapon=4',
 ]){
  const r=scene();
  r(`a.masteryAttacks.gun=0;S.level=9;S.hp=110;receive('bullets',40,null,a);${extra};syncInventory(a);
  handleComCombatDecision(a,S,now,'player');`);
  assert.equal(r('a.equipment.weapon'),'practice_gun',extra);
 }
});


test('an already-loaded same-ammo upgrade can replace a reload before the last-area search',()=>{
 const init=transform=>{
  const r=scene(transform);
  r(`a.opponent=null;a.damageNotice=null;a.hp=actorMax(a,'hp');a.bag=[];
  receive('bullets',7,null,a);a.bag.push({id:'magma_blaster',count:1,ammo:4,effects:{id:'magma_blaster',durability:7}});
  matchClock.section=9;matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place);syncInventory(a);
  var initial={hp:a.hp,st:a.st,place:a.place,enemyHp:S.hp,search:a.matchStats.searches||0};`);
  return r;
 };
 const before=init(s=>s.replace('if(!urgent&&comPrepareFinalLoadedUpgrade(actor,now))return;',''));
 const after=init();
 for(const r of [before,after]){
  r('comFinalSearch(a,now)');
  assert(r('a.hp===initial.hp&&a.st===initial.st&&a.place===initial.place&&S.hp===initial.enemyHp&&!a.opponent&&(a.matchStats.searches||0)===initial.search'));
 }
 assert.equal(before('a.equipment.weapon'),'practice_gun');
 assert(before('(a.inventory.bullets||0)<7'));
 assert.equal(after('a.equipment.weapon'),'magma_blaster');
 assert.equal(after('a.inventory.bullets'),7);
 assert.equal(after('a.equipmentAmmo.weapon'),4);
 assert.equal(after('a.bag.find(x=>x.id==="practice_gun").effects.durability'),3);
 for(const r of [before,after]){
  r('Math.random=()=>.05;comFinalSearch(a,now+1000)');
  assert(r('a.matchStats.searches===initial.search+1&&a.opponent?.id===S.id&&S.hp===initial.enemyHp'));
 }
 assert(after('attackStatForType(a,actorWeaponType(a),now)')>before('attackStatForType(a,actorWeaponType(a),now)'));
 for(const setup of ['a.bag[1].ammo=1','a.bag[1].effects.durability=3','a.bag[1].id="practice_gun";a.bag[1].effects={id:"practice_gun",durability:7}','a.damageNotice={at:now,area:a.place}','a.frozenUntil=now+1000','matchClock.blocked.pop()']){
  const r=init();r(setup+';syncInventory(a);comFinalSearch(a,now)');
  assert.equal(r('a.equipment.weapon'),'practice_gun',setup);
 }
});

function counterWearTrial(isGun,mode,legacy=false){
 const r=scene(legacy?s=>s.replace(" const wear=counterWear||routineWear;"," const wear=false;"):undefined);
 const weapon=isGun?'practice_gun':'steel_sword',armor=isGun?"body:'charged_suit'":"arm:'steel_armguard'";
 const change={
  default:'',sound:'a.opponent=null',safe:'a.equipmentEffects.weapon.durability=4',unarmored:'S.equipment={}',
  finisher:'S.hp=5',weak:"a.bag=[{id:'practice_hammer',count:1}];a.masteryAttacks.hammer=0",
  same:"a.bag=[{id:'"+weapon+"',count:1,ammo:7,effects:{durability:1}}]",
  enemyTimer:"S.equipmentEffects={"+(isGun?"body:{id:'charged_suit'":"arm:{id:'steel_armguard'")+",readyAt:now+60000}}",
  heal:"a.hp=Math.floor(actorMax(a,'hp')*.6);receive('ration',2,null,a)"
 }[mode];
 r(`a.preferredWeaponType='${isGun?'gun':'slash'}';a.equipment={weapon:'${weapon}'};
 a.equipmentAmmo=${isGun?'{weapon:20}':'{}'};a.equipmentEffects={weapon:{id:'${weapon}',durability:1}};
 a.bag=[{id:'steel_hammer',count:1,effects:{id:'steel_hammer',durability:8}}];
 a.masteryAttacks={fist:0,hammer:220,gun:80,slash:80};S.equipment={${armor}};S.hp=125;
 ${change};syncInventory(a);Math.random=()=>.05;var before=[a.hp,S.hp,a.st,a.actionToken,matchClock.sectionEndsAt].join();`);
 return {r,weapon};
}
test('observed enemy counter armor can force a worn gun or sword out, but swapping is its own turn',()=>{
 for(const isGun of [true,false]){
  const old=counterWearTrial(isGun,'default',true),now=counterWearTrial(isGun,'default');
  for(const {r} of [old,now]) assert.equal(r("evaluateCombat(a,S,now,'player').action"),'attack');
  assert.equal(old.r("handleComCombatDecision(a,S,now,'player')"),false);
  assert.equal(old.r('actorAttack(a,S,now).durabilityLoss'),1);
  assert.equal(old.r('a.equipment.weapon'),null);
  assert.equal(now.r("handleComCombatDecision(a,S,now,'player')"),true);
  assert.equal(now.r('a.equipment.weapon'),'steel_hammer');
  assert.equal(now.r('a.lastDecision.action'),'swap');
  assert.match(now.r('a.lastDecision.reason'),/壊されるおそれ/);
  assert(now.r("[a.hp,S.hp,a.st,a.actionToken,matchClock.sectionEndsAt].join()===before"));
  assert.equal(now.r(`a.bag.find(x=>x.id==='${now.weapon}').effects.durability`),1);
  assert.equal(now.r("actorAttack(a,S,now+3000).durabilityLoss"),0);
  assert(now.r("S.hp<125&&a.equipment.weapon==='steel_hammer'"));
 }
});
test('counter armor only matters for a renewable fight with a safe alternative and uses no opponent hidden timer',()=>{
 for(const isGun of [true,false]){
  for(const mode of ['sound','safe','unarmored','finisher','weak','same','heal','enemyTimer']){
   const {r,weapon}=counterWearTrial(isGun,mode);
   const old=counterWearTrial(isGun,mode,true).r;
   for(const q of [r,old])q("handleComCombatDecision(a,S,now,'player')");
   if(mode==='enemyTimer')assert.equal(r('a.equipment.weapon'),'steel_hammer');
   else{
    assert.equal(r('a.equipment.weapon'),weapon,mode);
    for(const k of ['a.hp','S.hp','a.st','a.matchStats.recoveryItems||0','a.inventory.ration||0'])
     assert.equal(r(k),old(k),mode);
   }
   if(mode==='heal'){assert.equal(r('a.matchStats.recoveryItems'),1);assert.equal(r('a.inventory.ration'),1);}
  }
 }
});

test('critically low COM retreats from an apparent finish if a guard could leave the opponent standing',()=>{
 const r=scene();
 r(`a.bag=[];syncInventory(a);a.equipment={weapon:'super_wild_hammer'};a.equipmentAmmo={};
  a.equipmentEffects={weapon:{id:'super_wild_hammer',bonusAttack:24}};
  a.masteryAttacks={hammer:275};a.hp=5;S.equipment={weapon:'practice_hammer'};S.equipmentEffects={};
  var origin=a.place;S.hp=80;
  var outlook=evaluateCombat(a,S,now),safe=weakestGuardedPvpHit(a,S,now);
  S.hp=Math.floor(outlook.perHit*.80);
  var targetHp=S.hp,counter=outlook.incoming,st=a.st,moveCost=movementStaminaCost(a,now);`);
 assert(r('counter>=5&&targetHp>safe&&outlook.accuracy>=85'));
 assert.equal(r('evaluateCombat(a,S,now).action'),'retreat');
 r('a.pvpAction={targetId:S.id,dueAt:now};comFightOpponent(a,now)');
 assert(r('a.place!==origin&&a.hp===5&&S.hp===targetHp&&a.st===st-moveCost&&a.matchStats.retreats===1&&!a.matchStats.pvpAttacks'));
});
test('an actual guarded finish remains available at critical HP, but visible last-stand gear is not assumed spent',()=>{
 for(const lastStand of [false,true]){
  const r=scene();
  r(`a.bag=[];syncInventory(a);a.equipment={weapon:'super_wild_hammer'};a.equipmentAmmo={};
    a.equipmentEffects={weapon:{id:'super_wild_hammer',bonusAttack:24}};a.masteryAttacks={hammer:275};a.hp=5;
    S.equipment={weapon:'practice_hammer'};S.equipmentEffects={};if(${lastStand})S.equipment.accessory=Object.keys(EQUIPMENT_SPECIAL_EFFECTS).find(id=>EQUIPMENT_SPECIAL_EFFECTS[id].deadlyBalance);
    S.hp=4;var origin=a.place,guarded=weakestGuardedPvpHit(a,S,now);Math.random=()=>.9999;`);
  assert(r('guarded>S.hp'));
  assert.equal(r('evaluateCombat(a,S,now).action'),lastStand?'retreat':'attack');
  r('a.pvpAction={targetId:S.id,dueAt:now};comFightOpponent(a,now)');
  assert(r(lastStand?'a.place!==origin&&S.hp===4&&a.matchStats.retreats===1':'a.place===origin&&S.hp===0&&a.matchStats.guardedAttacks===1'));
 }
});

test('final-area COM prefers a solid close substitute to a heavily worn one-point spare',()=>{
 const r=scene();
 r(`a.opponent=null;matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place);
 a.bag=[{id:'diamond_jade_club',count:1,effects:{durability:1,wearAttacks:94}},
 {id:'steel_hammer',count:1,effects:{durability:9,wearAttacks:21}}];syncInventory(a);
 var p=JSON.stringify([a.hp,a.st,S.hp,a.matchStats.searches||0,matchClock.sectionEndsAt]);`);
 assert.equal(r('comPrepareFinalSpare(a,now)'),true);
 assert.equal(r('a.equipment.weapon'),'steel_hammer');
 assert.equal(r('JSON.stringify([a.hp,a.st,S.hp,a.matchStats.searches||0,matchClock.sectionEndsAt])'),r('p'));
 assert.equal(r('a.opponent'),null);
 assert.equal(r('a.bag.find(x=>x.id==="diamond_jade_club").effects.durability'),1);
 assert.equal(r('a.preferredWeaponType'),'gun');
});
test('new, sturdier, sole useful and wear-immune weapons keep presearch value',()=>{
 for(const [patch,expected] of [
   ['a.bag[0].effects.wearAttacks=9','diamond_jade_club'],
   ['a.bag[0].effects.durability=2','diamond_jade_club'],
   ['a.bag.pop()','diamond_jade_club'],
   ["a.bag[0].id='drag_eater'",'drag_eater']
 ]){
  const r=scene();r(`a.opponent=null;matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place);
   a.bag=[{id:'diamond_jade_club',count:1,effects:{durability:1,wearAttacks:94}},
   {id:'steel_hammer',count:1,effects:{durability:9,wearAttacks:21}}];`+patch+';syncInventory(a)');
  assert.equal(r('comPrepareFinalSpare(a,now)'),true,patch);
  assert.equal(r('a.equipment.weapon'),expected,patch);
 }
});

function knownDroneSpareScene(mode='ready',old=false){
 const r=scene(old?s=>s.replace(" if(kind==='drone'&&comKnownDroneSpare(actor,target,now,decision))return true;",""):undefined);
 r(`var d=drones.dog;a.place='公園区画';S.place=a.place;d.area=a.place;d.hp=90;d.spawned=true;d.generation=3;
 a.enemy={kind:'dog',generation:3};a.characterSkillReadyAt=now+50000;
 Math.random=()=>.999;var initial=[a.hp,a.st,d.hp,a.place].join();
 `+({
  ready:'',distant:"d.area='森林区画'",hidden:'a.enemy=null',stale:'a.enemy={kind:"dog",generation:2}',
  ammo:'receive("bullets",8,null,a)',fists:'d.hp=1',fragile:'a.hp=2',
  broken:'a.bag[1].effects.durability=0',tooStrong:'d.hp=1000',frozen:'a.frozenUntil=now+10000',
  danger:'a.damageNotice={at:now,area:a.place}'
 })[mode]+';syncInventory(a);');
 return r;
}
test('COM readies an existing spare in its own turn, then finishes the discovered drone even on a guard',()=>{
 const old=knownDroneSpareScene('ready',true),r=knownDroneSpareScene();
 for(const q of [old,r])q("comFight(a,now)");
 assert.equal(old('a.equipment.weapon'),'practice_gun');
 assert(r("a.equipment.weapon==='super_wild_hammer'&&a.lastDecision.action==='swap'&&a.preferredWeaponType==='gun'"));
 assert(r("[a.hp,a.st,d.hp,a.place].join()===initial&&a.enemy.generation===3"));
 assert(r("a.bag.find(x=>x.id==='practice_gun').effects.durability===3&&(a.matchStats.recoveryItems||0)===0"));
 r("comFight(a,now+3000)");
 assert(r("d.hp===0&&a.loot&&a.enemy===null&&a.matchStats.guardedAttacks===1&&a.hp===Number(initial.split(',')[0])"));
});
test('COM does not spend a spare turn against unobserved, stale or too strong drones, under fire or with ready reload',()=>{
 for(const mode of ['hidden','distant','stale','ammo','fists','fragile','broken','tooStrong','frozen','danger']){
  const r=knownDroneSpareScene(mode);r("handleComCombatDecision(a,d,now,'drone')");
  assert.equal(r('a.equipment.weapon'),'practice_gun',mode);
 }
});

test('a ruined spare never wins a fight or final-area preparation over a usable fallback',()=>{
 for(const encounter of [true,false]){
  const old=scene(s=>s.replace('  if(effects.durability<=0&&!EQUIPMENT_SPECIAL_EFFECTS[entry.id]?.durabilityLossImmune)return [];','').replace('  if(effects.durability<=0&&!immune)return [];',''));
  const next=scene();
  for(const r of [old,next])r(`if(!${encounter}){a.opponent=null;matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place);}
   a.bag[1]={id:'diamond_jade_club',count:1,effects:{durability:0}};a.bag.push({id:'steel_hammer',count:1,effects:{durability:10}});
   syncInventory(a);var taps=[a.hp,S.hp,a.st,a.matchStats.searches||0,matchClock.sectionEndsAt].join();`);
  const action=encounter?"handleComCombatDecision(a,S,now,'player')":'comPrepareFinalSpare(a,now)';
  assert.equal(old(action),true);assert.equal(old('a.equipment.weapon'),'diamond_jade_club');
  assert.equal(next(action),true);assert.equal(next('a.equipment.weapon'),'steel_hammer');
  assert(next("[a.hp,S.hp,a.st,a.matchStats.searches||0,matchClock.sectionEndsAt].join()===taps"));
  assert.equal(next('a.preferredWeaponType'),'gun');
 }
});
test('a risky emergency spare is rejected from a multi-hit fight based on visible armor only',()=>{
 const old=scene(s=>s.replace(/  if\(comVisibleCounterWear\(trial,target\)&&\(wear[\s\S]*?deadlyBalance\)\)return \[\];/,"  if(wear&&comVisibleCounterWear(trial,target))return [];"));
 const next=scene();
 for(const r of [old,next])r(`a.bag=[{id:'golden_axe',count:1,effects:{durability:1,bonusAttack:24}},
  {id:'steel_hammer',count:1,effects:{durability:9}}];a.masteryAttacks.slash=275;a.hp=280;S.equipment={arm:'steel_armguard'};S.hp=200;
  syncInventory(a);`);
 for(const r of [old,next])r("handleComCombatDecision(a,S,now,'player')");
 assert.equal(old('a.equipment.weapon'),'golden_axe');
 assert.equal(next('a.equipment.weapon'),'steel_hammer');
});

test('one loaded round that cannot finish a known drone is preserved when a carried spare can safely finish',()=>{
 const r=knownDroneSpareScene(),old=knownDroneSpareScene('ready',true);
 for(const q of [r,old])q("a.equipmentAmmo.weapon=1;d.hp=120;a.masteryAttacks.gun=0;var totals=[a.hp,a.st,d.hp].join();");
 assert(r("evaluateCombat(a,d,now,'drone').ammoShort"));
 assert(r("!comCertainKnownDroneFinish(a,d,now)"));
 for(const q of [r,old])q("comFight(a,now)");
 assert.equal(old('a.equipment.weapon'),'practice_gun');
 assert(r("a.equipment.weapon==='super_wild_hammer'&&a.bag.find(x=>x.id==='practice_gun').ammo===1&&a.lastDecision.reason.startsWith('残弾では倒し切れない')"));
 assert(r("[a.hp,a.st,d.hp].join()===totals"));
 r("comFight(a,now+3000)");
 assert(r("!a.enemy&&d.hp===0&&a.matchStats.guardedAttacks===1&&a.loot"));
});
test('the partly loaded shortcut does not override an adequate shot, reload, or serious injury',()=>{
 for(const patch of ["d.hp=1","receive('bullets',8,null,a)","a.hp=12","a.damageNotice={at:now,area:a.place}"]){
  const r=knownDroneSpareScene();r("a.equipmentAmmo.weapon=1;"+patch+";handleComCombatDecision(a,d,now,'drone')");
  assert.equal(r('a.equipment.weapon'),'practice_gun',patch);
 }
});

test('reload and a guaranteed drone finish take the same preparation turn; COM can save the bullets',()=>{
 const r=knownDroneSpareScene(),old=knownDroneSpareScene('ready',true);
 for(const q of [r,old])q("d.hp=120;a.masteryAttacks.gun=0;receive('bullets',8,null,a);var counts=[a.hp,a.st,d.hp,a.matchStats.recoveryItems||0].join();");
 const p=r("evaluateCombat(a,d,now,'drone')");assert.equal(p.action,'reload');assert(p.turns>=3);
 for(const q of [r,old])q("comFight(a,now)");
 assert.equal(old('a.equipment.weapon'),'practice_gun');assert(old('a.equipmentAmmo.weapon>0'));
 assert(r("a.equipment.weapon==='super_wild_hammer'&&a.lastDecision.action==='swap'&&a.lastDecision.reason.startsWith('装填しても数発必要')&&a.inventory.bullets===8"));
 assert(r("[a.hp,a.st,d.hp,a.matchStats.recoveryItems||0].join()===counts&&a.enemy.generation===3"));
 r("comFight(a,now+3000)");
 assert(r("d.hp===0&&a.loot&&a.matchStats.guardedAttacks===1&&a.inventory.bullets===8"));
});
test('a ready reload still wins when the fight is short or the known swap is unsafe',()=>{
 for(const patch of ["d.hp=20","a.hp=80","a.damageNotice={at:now,area:a.place}",
  "a.bag[1].effects.durability=0","a.enemy={kind:'dog',generation:2}"]){
  const r=knownDroneSpareScene();r("d.hp=120;a.masteryAttacks.gun=0;receive('bullets',8,null,a);"+patch+";handleComCombatDecision(a,d,now,'drone')");
  assert.equal(r('a.equipment.weapon'),'practice_gun',patch);
 }
});

function longWornFight(patch='',old=false){
 const r=scene(old?s=>s.replace(" const wear=counterWear||routineWear;"," const wear=counterWear;"):undefined);
 r(`a.equipment={weapon:'practice_hammer'};a.equipmentEffects={weapon:{id:'practice_hammer',durability:1,wearAttacks:160}};
 a.bag=[{id:'super_wild_hammer',count:1,effects:{durability:9,bonusAttack:15}}];a.preferredWeaponType='hammer';a.masteryAttacks.hammer=220;
 a.level=9;a.masteryAttacks.hammer=80;a.hp=220;S.level=15;S.equipment={body:'mad_doctor_gown'};S.hp=174;syncInventory(a);`+patch+`;observeOpponent(a,S,now);var result=evaluateCombat(a,S,now),before=[a.hp,S.hp,a.st,a.matchStats.searches||0,matchClock.sectionEndsAt].join();`);
 return r;
}
test('in an observed long fight COM swaps a likely-to-break weapon for a genuinely safer ready spare without acting twice',()=>{
 const r=longWornFight(),old=longWornFight('',true);
 assert.equal(r('result.action'),'attack');assert(r('result.turns>=3'),JSON.stringify(r('result')));
 assert.equal(old("handleComCombatDecision(a,S,now,'player')"),false);
 assert.equal(r("handleComCombatDecision(a,S,now,'player')"),true);
 assert.equal(r('a.equipment.weapon'),'super_wild_hammer');
 assert.match(r('a.lastDecision.reason'),/破損寸前/);
 assert.equal(r('a.bag[0].effects.durability'),1);
 assert.equal(r('[a.hp,S.hp,a.st,a.matchStats.searches||0,matchClock.sectionEndsAt].join()'),r('before'));
});
test('a finisher, low wear or unsafe spare is not displaced by a premature swap',()=>{
 for(const patch of ['S.hp=5','a.equipmentEffects.weapon.wearAttacks=4','a.equipmentEffects.weapon.durability=2','a.bag[0].effects.durability=0','a.bag=[]']){
  const r=longWornFight(patch);r("handleComCombatDecision(a,S,now,'player')");assert.equal(r('a.equipment.weapon'),'practice_hammer',patch);
 }
});

function kankanSetupScene(transform){
 const r=scene(transform);
 r(`Object.assign(a,{character:'kankan',level:10,st:100,equipment:{weapon:'practice_gauntlet'},equipmentEffects:{},equipmentAmmo:{},masteryAttacks:{fist:150},bag:[{id:'premium_ration',count:3}],recoveryReadyAt:{hp:now+2900},bodyInjuries:{},characterFieldReadyAt:0});
 a.hp=actorMax(a,'hp');S.level=3;S.hp=174;S.equipment={weapon:'practice_gauntlet'};syncInventory(a);observeOpponent(a,S,now);Math.random=()=>.5;`);
 return r;
}
test('Kankan spends a separate observed PvP action on Burning Spirit: no attack or supply is bundled',()=>{
 const r=kankanSetupScene();
 assert.equal(r('comShouldBurnSpirit(a,now,S)'),true);
 const before=r('JSON.stringify([a.hp,S.hp,a.inventory.premium_ration,matchClock.sectionEndsAt])');
 r('a.pvpAction={targetId:S.id,dueAt:now};comFightOpponent(a,now)');
 assert.equal(r('a.burningSpiritPower'),85);assert.equal(r('S.hp'),174);
 assert.deepEqual(JSON.parse(r('JSON.stringify([a.hp,S.hp,a.inventory.premium_ration,matchClock.sectionEndsAt])')),[129,...JSON.parse(before).slice(1)]);
 assert.deepEqual(JSON.parse(r('JSON.stringify(a.matchEvents.slice(-1).map(x=>x.type))')),['fieldSkill']);
 // With the next scheduled action ready and healing not yet available,
 // the boosted strike can happen, but only now.
 r('var later=now+2800;a.pvpAction={targetId:S.id,dueAt:later};comFightOpponent(a,later)');
 assert.equal(r('S.hp'),0);assert.equal(r('a.inventory.premium_ration'),3);
});
test('not using a combat setup skill still allows the normal attack',()=>{
 const r=kankanSetupScene();r('a.characterFieldReadyAt=now+10000; a.pvpAction={targetId:S.id,dueAt:now};comFightOpponent(a,now)');
 assert.equal(r('a.burningSpiritPower||0'),0);
 assert(r('S.hp>0&&S.hp<174'));
});

test('Kankan attacks now rather than spending HP on a boost that cannot land before the evacuation window',()=>{
 const old=kankanSetupScene(s=>s.replace('if((closingHere||matchClock.section===FINAL_SECTION-1)&&strikeAt>=cutoff)return false;',''));
 const next=kankanSetupScene();
 for(const r of [old,next])r('matchClock.nextBlocked=[a.place];matchClock.sectionEndsAt=now+COM_POLICY.warningMs+2*COM_ACTION_MS;a.nextActionAt=now;a.pvpAction={targetId:S.id,dueAt:now}');
 assert(old('comShouldBurnSpirit(a,now,S)'));assert(!next('comShouldBurnSpirit(a,now,S)'));
 for(const r of [old,next])r('updateComActors(now)');
 assert.equal(old('S.hp'),174);assert.equal(old('a.hp'),129);
 assert(next("S.hp>0&&S.hp<174&&a.hp===214&&a.inventory.premium_ration===3"));
 assert.equal(next('a.matchStats.pvpAttacks'),1);
 assert.equal(next("a.matchEvents.filter(x=>x.type==='fieldSkill').length"),0);
});
test('Kankan reads the slow expiration, next blocked zone, and final match end separately',()=>{
 const r=kankanSetupScene();
 r("matchClock.nextBlocked=[a.place];a.slowUntil=now+1000;a.slowActionDelayMs=500;matchClock.sectionEndsAt=now+COM_POLICY.warningMs+2501");
 assert(r('comShouldBurnSpirit(a,now,S)'));
 r('matchClock.sectionEndsAt--');assert(!r('comShouldBurnSpirit(a,now,S)'));
 r('matchClock.nextBlocked=[];matchClock.sectionEndsAt=now+2500');assert(r('comShouldBurnSpirit(a,now,S)'));
 r('matchClock.section=FINAL_SECTION-1');assert(!r('comShouldBurnSpirit(a,now,S)'));
 r('matchClock.sectionEndsAt++');assert(r('comShouldBurnSpirit(a,now,S)'));
});

test('an equally safe and fast spare with more usable swings wins over the first nearly broken copy',()=>{
 for(const reversed of [false,true]){
  const r=scene();
  r(`a.bag=[1,10].map(durability=>({id:'steel_hammer',count:1,effects:{id:'steel_hammer',durability,bonusAttack:24}}));
    if(${reversed})a.bag.reverse();syncInventory(a);
    var oldHp=S.hp,oldAction=a.matchStats.attacks||0,changed=handleComCombatDecision(a,S,now,'player');`);
  assert(r('changed&&a.equipment.weapon==="steel_hammer"&&a.lastDecision.action==="swap"'));
  assert.equal(r('a.equipmentEffects.weapon.durability'),10);
  assert(r('a.bag.some(x=>x.id==="steel_hammer"&&x.effects.durability===1)&&S.hp===oldHp&&(a.matchStats.attacks||0)===oldAction'));
 }
});

test('safe drone finish prefers a healthy ammo-free spare and preserves loaded rounds for the next fight',()=>{
 const make=wear=>{
  const r=knownDroneSpareScene();
  r(`a.bag=[{id:'drag_energy_07',count:1,ammo:5,effects:{durability:10,bonusAttack:150}},
    {id:'super_wild_hammer',count:1,effects:{durability:${wear},bonusAttack:24}}];
   syncInventory(a);var before=JSON.stringify([a.hp,a.st,d.hp,a.place,a.matchStats.droneAttacks||0]);`);
  return r;
 };
 const healthy=make(6),worn=make(2);
 for(const r of [healthy,worn]){
  assert(r("handleComCombatDecision(a,d,now,'drone')"));
  assert.equal(r('JSON.stringify([a.hp,a.st,d.hp,a.place,a.matchStats.droneAttacks||0])'),r('before'));
 }
 assert.equal(healthy('a.equipment.weapon'),'super_wild_hammer');
 assert.equal(worn('a.equipment.weapon'),'drag_energy_07');
 assert.equal(healthy("a.bag.find(x=>x.id==='drag_energy_07'&&x.ammo===5)?.ammo"),5);
 assert.equal(worn('a.equipmentAmmo.weapon'),5);
 for(const r of [healthy,worn]){
  r('comFight(a,now+3000)');
  assert(r('d.hp===0&&a.hp===JSON.parse(before)[0]'),JSON.stringify(r('[a.equipment.weapon,d.hp,a.matchStats.guardedAttacks,a.hp,a.equipmentAmmo.weapon,a.lastDecision]')));
 }
 assert.equal(healthy("a.bag.find(x=>x.id==='drag_energy_07'&&x.ammo===5)?.ammo"),5);
 assert.equal(healthy('a.matchStats.guardedAttacks'),1);
 assert.equal(worn('a.equipmentAmmo.weapon'),4);
});

test('unarmed COM spends a separate swap turn before a long known drone fight, then finishes on a guard',()=>{
 const setup=`delete a.equipment.weapon;delete a.equipmentEffects.weapon;delete a.equipmentAmmo.weapon;
 syncInventory(a);var first=JSON.stringify([a.hp,a.st,d.hp,a.place,a.matchStats.droneAttacks||0,a.matchStats.recoveryItems||0]);`;
 const old=knownDroneSpareScene('ready',true),r=knownDroneSpareScene();
 for(const q of [old,r])q(setup);
 assert(r("evaluateCombat(a,d,now,'drone').turns>=3"));
 for(const q of [old,r])q("comFight(a,now)");
 assert.equal(old('a.equipment.weapon'),undefined);
 assert(r("a.equipment.weapon==='super_wild_hammer'&&a.lastDecision.action==='swap'"));
 assert.match(r('a.lastDecision.reason'),/武器なし/);
 assert.equal(r('JSON.stringify([a.hp,a.st,d.hp,a.place,a.matchStats.droneAttacks||0,a.matchStats.recoveryItems||0])'),r('first'));
 r('comFight(a,now+3000)');
 assert(r("d.hp===0&&a.loot&&a.matchStats.guardedAttacks===1&&a.hp===JSON.parse(first)[0]"));
 for(const mod of ['fists','hidden','stale','broken','danger','frozen','tooStrong','fragile']){
  const q=knownDroneSpareScene(mod);q(setup);
  q("handleComCombatDecision(a,d,now,'drone')");
  assert.equal(q('a.equipment.weapon'),undefined,mod);
 }
});

test('a known drawn-out drone fight uses a durable ready spare rather than risk a worn weapon',()=>{
 const setup=`a.equipment.weapon='practice_sword';a.equipmentAmmo={};
 a.equipmentEffects.weapon={id:'practice_sword',durability:1,wearAttacks:135};
 a.masteryAttacks.slash=0;a.bag[1]={id:"steel_hammer",count:1,effects:{id:"steel_hammer",bonusAttack:60}};
 d.hp=110;syncInventory(a);var first=[a.hp,a.st,d.hp,a.matchStats.droneAttacks||0,a.matchStats.recoveryItems||0].join();`;
 const r=knownDroneSpareScene(),old=knownDroneSpareScene('ready',true);
 for(const q of [r,old])q(setup);
 assert(r("evaluateCombat(a,d,now,'drone').action==='attack'&&evaluateCombat(a,d,now,'drone').turns>=3"));
 for(const q of [r,old])q('comFight(a,now)');
 assert.equal(old('a.equipment.weapon'),'practice_sword');
 assert(old('a.hp<200&&d.hp<110'));
 assert(r("a.equipment.weapon==='steel_hammer'&&a.lastDecision.action==='swap'&&a.enemy.generation===3"));
 assert.equal(r('[a.hp,a.st,d.hp,a.matchStats.droneAttacks||0,a.matchStats.recoveryItems||0].join()'),r('first'));
 assert(r("a.bag.some(x=>x.id==='practice_sword'&&x.effects.durability===1&&x.effects.wearAttacks===135)"));
 r('comFight(a,now+3000)');
 assert(r("d.hp===0&&a.loot&&a.matchStats.guardedAttacks===1&&a.hp===200"));
 for(const patch of ['a.equipmentEffects.weapon.durability=2','a.equipmentEffects.weapon.wearAttacks=1',
  'a.bag[1].effects.durability=1','a.damageNotice={at:now,area:a.place}','a.frozenUntil=now+10000',
  'a.enemy.generation=2','d.hp=1','d.hp=1000','a.hp=120']){
  const q=knownDroneSpareScene();q(setup+patch+";syncInventory(a);handleComCombatDecision(a,d,now,'drone')");
  assert.equal(q('a.equipment.weapon'),'practice_sword',patch);
 }
});

test('a pinned COM can finish with a guarded ordinary hit rather than spend a lethal turn on healing',()=>{
 for(const [mode,patch] of [['qualified',''],['can move','a.biteUntil=0'],['other pressure','a.damageNotice.at=now-1'],
  ['last stand','S.equipment.accessory=Object.keys(EQUIPMENT_SPECIAL_EFFECTS).find(id=>EQUIPMENT_SPECIAL_EFFECTS[id].deadlyBalance)'],
  ['too strong','S.hp=120'],['heal enough','a.hp=90'],['not lethal','a.hp=130']]){
  const r=finishing();
  r(`a.masteryAttacks.hammer=275;a.hp=5;a.biteUntil=now+5000;
   a.damageNotice={area:a.place,at:now};
   a.observedOpponents={[S.id]:{at:now,weapon:S.equipment.weapon,level:S.level,defense:totalStat("defense",a,now),body:a.equipment.body,head:a.equipment.head,damage:100}};
   `+patch);
  assert.equal(r('comSafePvpFinish(a,S,now)'),mode==='qualified',mode);
  if(mode!=='qualified')continue;
  r('var priorSt=a.st,priorHp=a.hp,origin=a.place;comFightOpponent(a,now)');
  assert(r('S.hp===0&&a.hp===priorHp&&a.place===origin&&a.inventory.ration===n&&a.characterSkillReadyAt===oldSkill&&a.matchStats.guardedAttacks===1&&!(a.matchStats.recoveryItems||0)'));
 }
});

test('Kankan keeps his HP and takes one guarded finishing hit even when ink lowers accuracy',()=>{
 const setup=()=>{
  const r=scene();
  r(`Object.assign(a,{character:'kankan',equipment:{weapon:'super_wild_hammer'},equipmentAmmo:{},
    equipmentEffects:{weapon:{bonusAttack:24}},bag:[],masteryAttacks:{hammer:0},characterFieldReadyAt:0});
   a.hp=actorMax(a,'hp');syncInventory(a);receive('steak',4,null,a);
   S.hp=1;S.equipment={};applyStatus('blackInk',now,a);
   observeOpponent(a,S,now);a.pvpAction={targetId:S.id,dueAt:now};
   var originalHp=a.hp,originalFood=a.inventory.steak;Math.random=()=>.9999;`);
  return r;
 };
 const r=setup();
 assert(r("evaluateCombat(a,S,now,'player').accuracy<85&&weakestGuardedPvpHit(a,S,now)>=S.hp"));
 r('comFightOpponent(a,now)');
 assert.equal(r('S.hp'),0);assert.equal(r('a.hp'),r('originalHp'));
 assert.equal(r('a.characterFieldReadyAt'),0);assert.equal(r('a.inventory.steak'),r('originalFood'));
 assert.equal(r('a.matchStats.pvpAttacks'),1);assert.equal(r('a.matchStats.guardedAttacks'),1);
 assert.equal(r('a.matchStats.recoveryItems||0'),0);
 const high=setup();
 high('S.hp=weakestGuardedPvpHit(a,S,now)+1');
 assert.equal(high('comShouldBurnSpirit(a,now,S)'),true);
 high('var before=S.hp;comFightOpponent(a,now)');
 assert.equal(high('S.hp'),high('before'));assert(high('a.hp<originalHp&&a.characterFieldReadyAt>now'));
 assert.equal(high('a.matchStats.pvpAttacks||0'),0);
});

function finalMatchingSpare(patch=''){
 const r=scene();
 r(`a.opponent=null;a.damageNotice=null;a.hp=actorMax(a,'hp');a.bag=[];
  a.equipmentEffects.weapon={id:'practice_gun',durability:1,wearAttacks:100};
  receive('bullets',7,null,a);a.bag.push({id:'practice_gun',count:1,ammo:4,effects:{id:'practice_gun',durability:8}});
  matchClock.section=9;matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place);
  ${patch};syncInventory(a);
  var start={hp:a.hp,st:a.st,place:a.place,foe:S.hp,searches:a.matchStats.searches||0};
  comFinalSearch(a,now);`);
 return r;
}
test('same model, same strength: a loaded healthy copy replaces an empty gun that can break on its next shot',()=>{
 const r=finalMatchingSpare();
 assert.equal(r('a.equipmentEffects.weapon.durability'),8);
 assert.equal(r('a.equipmentAmmo.weapon'),4);
 assert.equal(r('a.inventory.bullets'),7);
 assert(r("a.bag.some(x=>x.id==='practice_gun'&&x.effects.durability===1&&!x.ammo)"));
 assert(r('a.hp===start.hp&&a.st===start.st&&a.place===start.place&&S.hp===start.foe&&!a.opponent&&(a.matchStats.searches||0)===start.searches&&!a.matchStats.recoveryItems'));
 r('Math.random=()=>.05;comFinalSearch(a,now+1000)');
 assert(r('a.matchStats.searches===start.searches+1&&a.opponent?.id===S.id&&S.hp===start.foe&&a.equipmentAmmo.weapon===4'));
});
test('do not change a normal reload for low wear risk, an exhausted spare, or urgency',()=>{
 for(const patch of ['a.equipmentEffects.weapon.wearAttacks=0','a.equipmentEffects.weapon.durability=2','a.bag[1].ammo=1',
  'a.bag[1].effects.durability=3','a.damageNotice={at:now,area:a.place}']){
  const r=finalMatchingSpare(patch);
  assert(r('a.equipmentEffects.weapon.durability<=2&&(a.inventory.bullets||0)<7'),patch);
 }
});

test('a few spare rounds do not block a one-turn swap when the COM cannot finish a known drone',()=>{
 for(const [weapon,ammo,preferred] of [['practice_gun','bullets','gun'],['practice_bow','arrows','bow']]){
  const r=knownDroneSpareScene();
  r(`a.opponent=null;a.preferredWeaponType="${preferred}";a.equipment={weapon:"${weapon}"};
      a.equipmentEffects={weapon:{id:"${weapon}",durability:7}};a.equipmentAmmo={weapon:1};
      a.bag=[{id:"super_wild_hammer",count:1,effects:{id:"super_wild_hammer",bonusAttack:24}}];
      a.masteryAttacks={hammer:220,gun:0,bow:0,fist:0};
      syncInventory(a);receive("${ammo}",1,null,a);
      var stats=()=>[a.hp,a.st,d.hp,a.place,a.matchStats.reloads||0,a.matchStats.recoveryItems||0,a.matchStats.searches||0].join();
      var original=stats(),forecast=evaluateCombat(a,d,now,"drone");`);
  assert(r("forecast.action==='retreat'&&forecast.ammoShort&&forecast.reserve===1&&forecast.loaded===1"),weapon);
  r('comFight(a,now)');
  assert.equal(r('a.equipment.weapon'),'super_wild_hammer',weapon);
  assert(r(`a.inventory["${ammo}"]===1&&a.bag.some(e=>e.id==="${weapon}"&&e.ammo===1&&e.effects.durability===7)`));
  assert(r('stats()===original&&a.enemy?.generation===3&&a.lastDecision.action==="swap"'));
  assert.equal(r('a.preferredWeaponType'),preferred);
  r('comFight(a,now+3000)');
  assert(r('d.hp===0&&a.loot&&a.matchStats.guardedAttacks===1'));
 }
});
test('a loaded ranged COM keeps its usual decision if the ammo is sufficient or the spare is unsafe',()=>{
 for(const patch of ['receive("bullets",30,null,a)','a.bag[1].effects.durability=0','d.generation++',
  'a.damageNotice={at:now,area:a.place}','d.hp=1','a.hp=6','a.frozenUntil=now+10000']){
  const r=knownDroneSpareScene();
  r(`a.equipmentAmmo.weapon=1;a.masteryAttacks.gun=0;receive('bullets',1,null,a);${patch};syncInventory(a);
  handleComCombatDecision(a,d,now,'drone')`);
  assert.equal(r('a.equipment.weapon'),'practice_gun',patch);
 }
});

test('an empty gun with too few reserve rounds yields to a ready one-hit spare versus a known drone',()=>{
 const r=knownDroneSpareScene();
 r(`a.equipmentAmmo.weapon=0;d.hp=120;a.masteryAttacks.gun=0;receive('bullets',1,null,a);
  var untouched=[a.hp,a.st,d.hp,a.place,matchClock.sectionEndsAt].join();`);
 assert(r("evaluateCombat(a,d,now,'drone').ammoShort&&evaluateCombat(a,d,now,'drone').action==='retreat'"));
 r('comFight(a,now)');
 assert.equal(r('a.equipment.weapon'),'super_wild_hammer');
 assert(r("[a.hp,a.st,d.hp,a.place,matchClock.sectionEndsAt].join()===untouched&&a.inventory.bullets===1&&!a.matchStats.reloads"));
 assert(r("a.enemy.generation===3&&a.lastDecision.action==='swap'"));
 r('comFight(a,now+3000)');
 assert(r("d.hp===0&&a.enemy===null&&a.matchStats.guardedAttacks===1&&a.inventory.bullets===1&&!a.matchStats.reloads"));
 for(const patch of ["a.hp=12","d.generation++","a.bag[1].effects.durability=0","a.frozenUntil=now+500"]){
  const q=knownDroneSpareScene();q("d.hp=120;a.masteryAttacks.gun=0;receive('bullets',1,null,a);"+patch+";handleComCombatDecision(a,d,now,'drone')");
  assert.equal(q('a.equipment.weapon'),'practice_gun',patch);
 }
});

test('before a quiet last-area search, COM replaces a fragile last-shot gun with a ready same-model spare',()=>{
 for(const [patch,swap] of [['',true],['a.equipmentEffects.weapon.wearAttacks=4',false],['a.equipmentAmmo.weapon=2',false],
  ['a.bag[0].ammo=1',false],['a.bag[0].effects.durability=3',false],
  ['a.damageNotice={at:now,area:a.place}',false],['a.hp=actorMax(a,"hp")*.64',false],
  ['matchClock.sectionEndsAt=now+3000',false],['matchClock.sectionEndsAt=now+3001',true]]){
  const r=scene();
  r(`a.opponent=null;a.damageNotice=null;a.hp=actorMax(a,'hp');a.bag=[{id:'practice_gun',count:1,ammo:3,effects:{id:'practice_gun',durability:8}}];
    a.equipmentAmmo.weapon=1;a.equipmentEffects={weapon:{id:'practice_gun',durability:1,wearAttacks:165}};
    matchClock.section=9;matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place);
    ${patch};syncInventory(a);var before=[a.matchStats.searches||0,S.hp,a.st];Math.random=()=>.05;comFinalSearch(a,now);`);
  if(swap){
   assert(r("a.equipmentEffects.weapon.durability===8&&a.equipmentAmmo.weapon===3&&a.bag[0].effects.durability===1&&a.bag[0].ammo===1"));
   assert.match(r('a.history.at(-1).text'),/残り1発/);
   assert(r('!a.opponent&&(a.matchStats.searches||0)===before[0]&&S.hp===before[1]&&a.st===before[2]&&!(a.matchStats.reloads||0)'));
   r('comFinalSearch(a,now+3000)');
   assert(r('a.matchStats.searches===before[0]+1&&a.opponent?.id===S.id&&S.hp===before[1]'));
  }else assert(r('a.equipmentEffects.weapon.durability===1'),patch);
 }
});

test('when holding one shot and no ready spare, COM avoids wasting a final-area turn topping up a break-prone ranged weapon',()=>{
 for(const [wear,reloads] of [[165,false],[4,true]]){
  const r=scene();
  r(`a.opponent=null;a.damageNotice=null;a.hp=actorMax(a,'hp');a.bag=[];a.st=100;
    a.equipmentAmmo.weapon=1;a.equipmentEffects={weapon:{id:'practice_gun',durability:1,wearAttacks:${wear}}};
    matchClock.section=9;matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place);
    matchClock.sectionEndsAt=now+60000;receive('bullets',7,null,a);S.place=a.place;
    var before=[a.matchStats.searches||0,S.hp,a.hp,a.matchStats.recoveryItems||0,matchClock.sectionEndsAt];
    Math.random=()=>.05;comFinalSearch(a,now);`);
  assert.equal(r('(a.matchStats.reloads||0)>0'),reloads,wear);
  assert.equal(r('a.matchStats.searches||0'),r('before[0]')+(reloads?0:1),wear);
  assert(r('S.hp===before[1]&&a.hp===before[2]&&(a.matchStats.recoveryItems||0)===before[3]&&matchClock.sectionEndsAt===before[4]'));
  if(!reloads)assert(r('a.equipmentAmmo.weapon===1&&a.inventory.bullets===7&&a.opponent?.id===S.id'));
 }
});

test('a much stronger loaded different model also replaces a break-prone last shot in the final area',()=>{
 const setup=(patch='')=>{
  const r=scene();
  r(`a.opponent=null;a.damageNotice=null;a.hp=actorMax(a,'hp');a.st=100;
    a.equipmentAmmo.weapon=1;a.equipmentEffects={weapon:{id:'practice_gun',durability:1,wearAttacks:165}};
    a.bag=[{id:'magma_blaster',count:1,ammo:3,effects:{id:'magma_blaster',durability:8}}];
    matchClock.section=9;matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place);
    ${patch};syncInventory(a);Math.random=()=>.05;
    var before=[a.matchStats.searches||0,S.hp,a.hp,a.st,a.place,matchClock.sectionEndsAt];comFinalSearch(a,now);`);
  return r;
 };
 const r=setup();
 assert.equal(r('a.equipment.weapon'),'magma_blaster');
 assert.match(r('a.history.at(-1).text'),/残り1発.*装填済み/);
 assert(r("a.equipmentAmmo.weapon===3&&a.bag[0].id==='practice_gun'&&a.bag[0].ammo===1&&!(a.matchStats.reloads||0)"));
 assert(r('!a.opponent&&(a.matchStats.searches||0)===before[0]&&S.hp===before[1]&&a.hp===before[2]&&a.st===before[3]&&a.place===before[4]&&matchClock.sectionEndsAt===before[5]'));
 r('comFinalSearch(a,now+3000)');
 assert(r('a.matchStats.searches===before[0]+1&&a.opponent?.id===S.id&&S.hp===before[1]'));
 for(const patch of ['a.bag[0].ammo=1','a.bag[0].effects.durability=3','a.bag[0].id="practice_bow";a.bag[0].effects.id="practice_bow"',
    'a.equipmentEffects.weapon.wearAttacks=4','a.damageNotice={at:now,area:a.place}',
    'a.hp=actorMax(a,"hp")*.64','matchClock.sectionEndsAt=now+3000']){
  assert.equal(setup(patch)('a.equipment.weapon'),'practice_gun',patch);
 }
});

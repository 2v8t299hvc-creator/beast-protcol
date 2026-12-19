const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function setup(){const {run}=harness();run(`Math.random=()=>.5;selectedCharacter='kaito';startSelectedCharacter();initializeComActors(99);matchClock.section=1;matchClock.sectionEndsAt=Date.now()+1000000;matchClock.blocked=[];matchClock.nextBlocked=[];var now=Date.now(),a=comActors.find(x=>x.character==='bjorn');a.place='森林区画';a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');a.bag=[];a.equipment={weapon:'practice_hammer'};a.equipmentEffects={};a.equipmentAmmo={};syncInventory(a);a.enemy=null;a.opponent=null;a.loot=null;a.restMode=null;a.skillReadyAt=now+1000000;a.fieldReadyAt=now+1000000;a.characterSkillReadyAt=now+1000000;a.characterFieldReadyAt=now+1000000;S.place='山岳区画';for(const other of comActors)if(other!==a)other.place=S.place;for(const d of Object.values(drones))d.spawned=false;Math.random=()=>.99;`);return run;}
test('quiet-period treatment restriction does not replace ordinary gathering with PvP search',()=>{const run=setup();run(`a.damageNotice={area:a.place,at:now-9000};receive('ration',10,null,a);receive('cloth',1,null,a);comCurrentPlan=()=>comPlan(a,'drying_pole');var stBefore=a.st;stepCom(a,now)`);assert.equal(run('comUnderFire(a,now)'),false);assert.equal(run('comShouldTreatInjury(a,now)'),false);assert.equal(run('a.matchStats.searches'),1);assert.equal(run('a.action.startsWith("最終区画：")'),false);assert.equal(run('a.st'),run('stBefore-searchStaminaCost(a)'));});
test('low stamina retains the actual material destination and pays movement in HP',()=>{const run=setup();run(`a.place='商業区画';a.st=0;a.visited={};a.exhausted={};a.moveDecisionReadyAt=0;Math.random=()=>0;var before=a.hp;var moved=comMove(a,now,'素材集め',comPlan(a,'bamboo_pole'))`);assert.equal(run('moved'),true);assert.equal(run('regionStock[a.place].bamboo_pole>0'),true);assert.equal(run('a.hp'),run('before-5'));assert.equal(run('a.st'),0);});
test('healthy zero-ST COM gathers using real HP instead of resting to half stamina',()=>{const run=setup();run(`a.st=0;receive('ration',10,null,a);receive('cloth',1,null,a);comCurrentPlan=()=>comPlan(a,'drying_pole');var before=a.hp;stepCom(a,now)`);assert.equal(run('a.matchStats.searches'),1);assert.equal(run('a.hp'),run('before-searchStaminaCost(a)'));assert.equal(run('a.restMode'),null);assert.equal(run('a.st'),0);});
test('ready weapon crafting proceeds at zero stamina without an HP surcharge',()=>{const run=setup();run(`a.st=0;receive('ration',10,null,a);receive('cloth',1,null,a);receive('bamboo_pole',1,null,a);comCurrentPlan=()=>comPlan(a,'drying_pole');var before=a.hp;stepCom(a,now);stepCom(a,now+1000)`);assert.equal(run('a.inventory.drying_pole'),1);assert.equal(run('a.hp'),run('before'));assert.equal(run('a.inventory.cloth||0'),0);});
test('low HP still rests and lethal searches remain prevented, including injury costs',()=>{const run=setup();run(`a.hp=actorMax(a,'hp')*.3;a.st=0;comRecoveryPlan=()=>null;var before=a.st;stepCom(a,now)`);assert.equal(run('a.matchStats?.searches||0'),0);assert(run('a.st>before'));run(`a.hp=4;a.st=3;a.injuryUntil=now+5000;comFinalSearch(a,now)`);assert(run('a.hp>4'));assert.equal(run('a.matchStats?.searches||0'),0);});
test('cooking plan cannot consume a sole equipped weapon; core crafting rules stay unchanged',()=>{const run=setup();run(`a.equipment.weapon='heated_frying_pan';receive('egg',1,null,a);var r=recipes.find(x=>x.id==='fried_egg');var p=comRecoveryPlan(a,now,{needed:{}})`);assert.equal(run('comCraftConsumption(r,a)'),null);assert(run('craftConsumption(r,a)'));assert.equal(run('p?.recipeId===r.id'),false);assert.equal(run('a.equipment.weapon'),'heated_frying_pan');});
test('a held spare permits cooking and is equipped on the next normal action',()=>{const run=setup();run(`a.equipment.weapon='heated_frying_pan';receive('egg',1,null,a);receive('practice_hammer',1,null,a);var r=recipes.find(x=>x.id==='fried_egg');var after=comCraftConsumption(r,a);var ok=after&&craftActor(a,r,now);stepCom(a,now+1000)`);assert.equal(run('ok'),true);assert.equal(run('a.equipment.weapon'),'practice_hammer');assert.equal(run('a.inventory.fried_egg'),2);});
test('weapon upgrade recipes may consume the equipped weapon without a spare',()=>{const run=setup();run(`a.equipment.weapon='drying_pole';receive('fine_cloth',1,null,a);var r=recipes.find(x=>x.id==='super_drying_pole');var after=comCraftConsumption(r,a)`);assert(run('after'));assert.equal(run('craftActor(a,r,now)'),true);assert.equal(run('a.inventory.super_drying_pole'),1);});

test('material movement cannot spend lethal HP even while ordinary treatment is delayed',()=>{const run=setup();run(`a.st=0;a.hp=5;a.damageNotice={area:a.place,at:now-9000};a.moveDecisionReadyAt=0;var previous=a.place;var moved=comMove(a,now,'素材集め',comPlan(a,'wood_mallet'))`);assert.equal(run('moved'),false);assert.equal(run('a.hp'),5);assert.equal(run('a.place'),run('previous'));});

test('a worn main weapon keeps one usable reserve over junk, but healthy builds do not hoard it',()=>{
 const run=setup();
 run(`a.equipment.weapon='drying_pole';a.equipmentEffects.weapon={id:'drying_pole',durability:2};
 a.bag=[{id:'practice_hammer',count:1,effects:{durability:10}},{id:'water',count:1},{id:'stone',count:1},{id:'iron',count:1},{id:'ration',count:1},{id:'drink',count:1}];syncInventory(a);
 var plan={needed:{iron:1}};var initial=JSON.stringify(a.bag);var kept=comBagReserve(a)?.id;
 var room=comMakeRoom(a,'cloth',1,plan,now);
 var dropped=regionObjects[a.place].at(-1).id;
 `);
 assert.equal(run('kept'),'practice_hammer');assert.equal(run('room'),true);
 assert.equal(run('dropped'),'stone');assert.equal(run('a.inventory.practice_hammer'),1);
 run("damageEquipmentDurability(a,'weapon',2,now);stepCom(a,now+1000)");
 assert.equal(run('a.equipment.weapon'),'practice_hammer');
 run(`a.bag=JSON.parse(initial);syncInventory(a);a.equipment.weapon='drying_pole';a.equipmentEffects.weapon={id:'drying_pole',durability:8};comMakeRoom(a,'cloth',1,plan,now+1000)`);
 assert.equal(run('regionObjects[a.place].at(-1).id'),'practice_hammer');
 assert.equal(run('a.inventory.iron'),1);
});
test('an empty or broken reserve is not protected; loaded or restockable backup can be',()=>{
 const run=setup();
 run(`a.character='snow_leopard';a.preferredWeaponType='gun';a.equipment.weapon='practice_gun';
 a.equipmentAmmo.weapon=1;a.bag=[{id:'practice_gun',ammo:0,count:1,effects:{durability:4}},{id:'practice_gun',ammo:2,count:1,effects:{durability:0}}];syncInventory(a)`);
 assert.equal(run('comBagReserve(a)'),null);
 run('a.bag[0].ammo=2');assert.equal(run('comBagReserve(a)===a.bag[0]'),true);
 run("a.bag[0].ammo=0;a.bag.push({id:'bullets',count:1});syncInventory(a)");
 assert.equal(run('comBagReserve(a)===a.bag[0]'),true);
 run('a.equipmentAmmo.weapon=6');assert.equal(run('comBagReserve(a)'),null);
});

test('COM does not spend ten seconds starting injury care that will be interrupted by evacuation',()=>{
 const run=setup();
 run(`a.bodyInjuries={head:{at:now-10000}};matchClock.nextBlocked=[a.place];matchClock.sectionEndsAt=now+15000;
 receive('ration',10,null,a);receive('cloth',1,null,a);comCurrentPlan=()=>comPlan(a,'drying_pole');
 var originalPlace=a.place;stepCom(a,now)`);
 assert.equal(run('!!a.bodyTreatment'),false);assert.equal(run('a.matchStats.searches'),1);
 run('stepCom(a,now+5000)');
 assert(run('a.place!==originalPlace'));assert.equal(run('hasBodyInjury(a,"head")'),true);
 run('stepCom(a,now+6000);stepCom(a,now+16000)');
 assert.equal(run('hasBodyInjury(a,"head")'),false);
});

test('COM uses the actual equipment-adjusted heal duration and next evacuation threshold',()=>{
 const run=setup();
 run(`a.bodyInjuries={hand:{at:now-10000}};matchClock.nextBlocked=[a.place];matchClock.sectionEndsAt=now+20000;`);
 assert.equal(run('comInjuryTreatmentFits(a,now)'),false);
 assert.equal(run('comInjuryTreatmentFits(a,now-1)'),true);
 run(`a.equipment.body=Object.keys(EQUIPMENT_SPECIAL_EFFECTS).find(id=>EQUIPMENT_SPECIAL_EFFECTS[id].injuryTreatmentReduction===9000);
 matchClock.sectionEndsAt=now+13000;stepCom(a,now)`);
 assert.equal(run('a.bodyTreatment.dueAt'),run('now+1000'));
 run('stepCom(a,now+1000)');assert.equal(run('hasBodyInjury(a,"hand")'),false);
 run('matchClock.nextBlocked=["山岳区画"];matchClock.sectionEndsAt=now+1000');
 assert.equal(run('comInjuryTreatmentFits(a,now)'),true);
});

test('near failure saves a ready, intact gun before an unloaded higher-power gun, without reloading or equipping',()=>{
 const run=setup();
 run(`a.character='snow_leopard';a.preferredWeaponType='gun';a.equipment.weapon='practice_gun';
 a.equipmentAmmo.weapon=1;a.equipmentEffects.weapon={durability:2};
 var loaded={id:'practice_gun',ammo:2,count:1,effects:{durability:8}},
   empty={id:'drag_energy_07',ammo:0,count:1,effects:{durability:10}};
 a.bag=[loaded,empty,{id:'bullets',count:1},{id:'iron',count:1},{id:'ration',count:1},{id:'drink',count:1}];syncInventory(a);
 var plan={needed:{iron:1,bullets:1}};
 var before=JSON.stringify([a.equipment.weapon,a.equipmentAmmo.weapon,a.equipmentEffects.weapon,a.hp,a.st,a.place]);
 `);
 assert(run('comWeaponValue(a,empty.id,empty.effects)>comWeaponValue(a,loaded.id,loaded.effects)'));
 assert.equal(run('comBagReserve(a)?.id'),'practice_gun');
 run('a.bag.reverse();syncInventory(a)');
 assert.equal(run('comBagReserve(a)?.id'),'practice_gun');
 run("comMakeRoom(a,'cloth',1,plan,now)");
 assert.equal(run('regionObjects[a.place].at(-1).id'),'drag_energy_07');
 assert.equal(run("a.bag.find(x=>x.id==='practice_gun').ammo"),2);
 assert.equal(run('JSON.stringify([a.equipment.weapon,a.equipmentAmmo.weapon,a.equipmentEffects.weapon,a.hp,a.st,a.place])'),run('before'));
 assert.equal(run('a.inventory.bullets'),1);
 run("a.bag.unshift(empty);loaded.effects.durability=1;syncInventory(a)");
 assert.equal(run('comBagReserve(a)?.id'),'drag_energy_07','a second last-swing weapon is not an intact reserve');
 run('loaded.effects.durability=8;empty.ammo=2');
 assert.equal(run('comBagReserve(a)?.id'),'drag_energy_07','if both are ready, preserve the stronger one');
 run('a.equipmentAmmo.weapon=6;a.equipmentEffects.weapon.durability=9');
 assert.equal(run('comBagReserve(a)'),null,'healthy main equipment does not hoard a spare');
});

test('closure care counts each actual slow tick and cannot start or complete a second care at the evacuation threshold',()=>{
 const run=setup();
 run(`a.bodyInjuries={head:{at:now-1},leg:{at:now-1}};a.slowUntil=now+3000;a.slowActionDelayMs=500;
 matchClock.nextBlocked=[a.place];matchClock.sectionEndsAt=now+COM_POLICY.warningMs+10200;
 var hpBefore=a.hp,stBefore=a.st,placeBefore=a.place;`);
 assert.equal(run('comInjuryTreatmentEndTick(a,now)-now'),10000);
 assert.equal(run('comInjuryTreatmentFits(a,now)'),true);
 assert.equal(run('comInjuryTreatmentFits(a,now+200)'),false);
 run('stepCom(a,now)');
 assert.equal(run('a.bodyTreatment?.part'),'head');
 assert.equal(run('a.bodyTreatment.dueAt-now'),10000);
 assert(run('a.hp===hpBefore&&a.st===stBefore&&a.place===placeBefore'));
 run('stepCom(a,now+9000)');
 assert.equal(run('hasBodyInjury(a,"head")'),true);
 run('stepCom(a,now+10000)');
 assert.equal(run('hasBodyInjury(a,"head")'),false);
 assert.equal(run('hasBodyInjury(a,"leg")'),true);
 assert.equal(run('a.bodyTreatment'),null);
});

const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function setup(){const {run}=harness();run(`Math.random=()=>.5;selectedCharacter='kaito';startSelectedCharacter();initializeComActors(99);var now=gameNow(),m=comActors.find(x=>x.character==='miroku'),z=comActors.find(x=>x.character==='zakuro'),p={needed:{},missing:{},crafts:[]};matchClock.section=4;matchClock.blocked=[];matchClock.nextBlocked=[];matchClock.sectionEndsAt=now+1000000;for(const a of [m,z]){a.place='森林区画';a.level=15;a.bag=[];a.equipment={weapon:a===m?'practice_spear':'kukri'};a.equipmentEffects={};a.equipmentAmmo={};a.exhausted={};a.noProgress=0;a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');a.characterFieldReadyAt=0;a.enemy=null;a.opponent=null;a.loot=null;syncInventory(a)}`);return run;}
test('Miroku builds a useful wood-based spear through the real field skill and recipe',()=>{const run=setup();run(`receive('short_spear',1,null,m);var plan=comCurrentPlan(m,now);var generated=tryComFieldSkill(m,plan,now,'afterRecovery')`);assert.equal(run('plan.id'),'japanese_spear');assert.equal(run('generated'),true);assert.equal(run('m.inventory.wood'),1);assert.equal(run(`SKILL_BEHAVIORS.wood_gathering.execute(m,now+1000)`),false);assert.equal(run(`craftActor(m,recipes.find(r=>r.id==='japanese_spear'),now+2000)`),true);assert.equal(run('m.inventory.short_spear||0'),0);assert.equal(run('m.inventory.wood||0'),0);});
test('Miroku takes a nearby improvement instead of waiting for a distant epic weapon',()=>{const run=setup();run(`m.equipment.weapon='survival_knife';m.goal='machine_spear';var plan=comCurrentPlan(m,now)`);assert(run(`equipmentDef(plan.id).slot==='weapon'`));assert(run('plan.crafts.length<=3'));assert(run('Object.values(plan.missing).reduce((n,x)=>n+x,0)<=2'));assert(run('comWeaponValue(m,plan.id)>comWeaponValue(m,m.equipment.weapon)'));});
test('wood-supported armor remains feasible when wood areas are closed; no free ingredients are granted',()=>{const run=setup();run(`matchClock.blocked=Object.keys(regionStock).filter(a=>!['遺跡区画','地下機構区画'].includes(a));var armor=comPlan(m,'iron_armguard');var usable=comPlanFeasible(m,{missing:{wood:2}})`);assert.equal(run('usable'),true);assert.equal(run('m.inventory.wood||0'),0);assert(run(`armor.needed.wood>0`));run(`m.characterFieldReadyAt=now+30000`);assert.equal(run(`SKILL_BEHAVIORS.wood_gathering.execute(m,now)`),false);});
test('Zakuro values mineral-generating telescopes; other characters retain ordinary values',()=>{const run=setup();assert(run(`comEquipmentValue(z,'stargazing_telescope')>comEquipmentValue(m,'stargazing_telescope')`));assert(run(`comEquipmentValue(z,'mythic_telescope')>comEquipmentValue(z,'stargazing_telescope')`));run(`receive('telescope',1,null,z);receive('whitestone',1,null,z);z.equipment.accessory='telescope';var plan=comCurrentPlan(z,now)`);assert.equal(run(`comUpgradeValue(z,'stargazing_telescope')>0`),true);});
test('Zakuro gathers bounded edible reserves and protects planned crafting materials when eating',()=>{const run=setup();assert.equal(run(`comWants(z,'stone',p)`),true);assert.equal(run(`comWants(m,'stone',p)`),false);run(`receive('stone',2,null,z);receive('iron',1,null,z);var protectedPlan={needed:{iron:1},missing:{},crafts:[]}`);assert.equal(run(`comWants(z,'stone',p)`),false);assert.equal(run(`comWants(z,'marble',p)`),false);assert.equal(run(`comMineralChoice(z,protectedPlan)`),'stone');run(`consumeMineral(z,comMineralChoice(z,protectedPlan),now)`);assert.equal(run('z.mineralMantleStacks'),1);assert.equal(run('z.inventory.iron'),1);assert.equal(run(`consumeMineral(z,'stone',now+1000)`),false);});
test('safe scorpion hunting can supply mineral food using public data without reading live drones',()=>{const run=setup();run(`z.equipment={weapon:'kukri',head:'xray_goggles',arm:'steel_armguard',body:'navy_suit',legs:'automation_boots',accessory:'philosophers_stone'};receive('heaven_pot',3,null,z);receive('advanced_stamina_potion',3,null,z);z.hp=actorMax(z,'hp');z.st=actorMax(z,'stamina');for(const k of Object.keys(drones))Object.defineProperty(drones,k,{get(){throw Error('hidden drone state')},configurable:true});var hunt=comRecoveryHuntPlan(z,now,p)`);assert.equal(run('hunt.huntKind'),'scorpion');assert.equal(run('hunt.needed.wonderjewel'),1);run(`z.hp=actorMax(z,'hp')*.4;z.recoveryHunt=null`);assert.equal(run('comRecoveryHuntPlan(z,now,p)'),null);});
test('adaptive planning removes the local search bonus for an inaccessible current area',()=>{
 const {run}=harness();
 run(`
 let seedQA=9412;Math.random=()=>((seedQA=(Math.imul(seedQA,1664525)+1013904223)>>>0)/4294967296);
 startSelectedCharacter();matchClock.section=3;matchClock.nextBlocked=[];
 var snowQA=comActors.find(a=>a.character==='snow_leopard');snowQA.place='港湾区画';snowQA.goal=null;
 snowQA.bag=['knuckle','boots','feather','premium_ration','cloth'].map(id=>({id,count:1}));syncInventory(snowQA);
 `);
 assert.equal(run('comAdaptivePlan(snowQA).id'),'simple_magazine');
 run("matchClock.nextBlocked=['港湾区画'];");
 assert.equal(run('comAdaptivePlan(snowQA).id'),'wing_boots');
 assert.equal(run('Object.keys(comAdaptivePlan(snowQA).missing).length'),0);
 run("matchClock.nextBlocked=[];snowQA.exhausted['港湾区画']=true;");
 assert.equal(run('comAdaptivePlan(snowQA).id'),'wing_boots');
 run("snowQA.exhausted={};snowQA.dangerAreas={'港湾区画':gameNow()+8000};");
 assert.equal(run('comAdaptivePlan(snowQA).id'),'wing_boots');
 run("snowQA.dangerAreas={};");
 assert.equal(run('comAdaptivePlan(snowQA).id'),'simple_magazine');
});

test('Zakuro uses ready HP recovery before his mineral skill when critically low, then spends a later action on the mineral',()=>{
 const run=setup();
 run(`z.hp=Math.floor(actorMax(z,'hp')*.30);receive('diamond',2,null,z);receive('heaven_pot',1,null,z);
 var initial=z.hp,st=z.st,loc=z.place;stepCom(z,now)`);
 assert(run('z.hp>initial&&z.st===st&&z.place===loc'));
 assert.equal(run('z.matchStats.recoveryItems'),1);
 assert.equal(run('z.inventory.diamond'),2);assert.equal(run('!!z.diamondMantle'),false);
 assert.equal(run('z.characterFieldReadyAt'),0);
 run('stepCom(z,now+1000)');
 assert.equal(run('z.inventory.diamond||0'),1);assert.equal(run('z.diamondMantle'),true);
 assert.equal(run('z.matchStats.recoveryItems'),1);assert.equal(run('z.characterFieldReadyAt'),run('now+31000'));
});

test('Zakuro normally eats first and does not defer for a recovery item that is on cooldown',()=>{
 for(const ready of [false,true]){
  const run=setup();
  run(`z.hp=Math.floor(actorMax(z,'hp')*${ready?.6:.3});receive('diamond',2,null,z);
    receive('heaven_pot',1,null,z);z.recoveryReadyAt.hp=${ready?'now':'now+1000'};
    stepCom(z,now)`);
  assert.equal(run('z.inventory.heaven_pot'),1);assert.equal(run('z.diamondMantle'),true);
  assert.equal(run('z.matchStats?.recoveryItems||0'),0);
 }
});

const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function setup(){const h=harness();h.run(`selectedCharacter='raku';startSelectedCharacter();initializeComActors(PLAYABLE_CHARACTERS.length-1);var now=Date.now(),a=comActors.find(x=>x.character==='zakuro');matchClock.section=5;matchClock.sectionEndsAt=now+1000000;matchClock.blocked=[];matchClock.nextBlocked=[];matchClock.competitive=true;a.place='山岳区画';a.equipment={weapon:'kukri'};a.equipmentEffects={weapon:equipmentInstanceEffects('kukri',{durability:3,wearAttacks:32})};a.masteryAttacks={slash:62};a.bag=[{id:'army_knife',count:1,effects:equipmentInstanceEffects('army_knife')}];a.hp=actorMax(a,'hp');a.st=100;a.goal=null;a.exhausted={};a.characterFieldReadyAt=now+100000;syncInventory(a);`);return h.run}
test('logged Zakuro swaps once to fresh knife, then stays stable over 100 decisions',()=>{
 const run=setup();assert(run('comEquipBetter(a,now)'));assert.equal(run('a.equipment.weapon'),'army_knife');
 for(let i=0;i<100;i++)assert.equal(run(`comEquipBetter(a,now+${i*1000})`),false);
 assert.equal(run('a.bag.find(x=>x.id===\'kukri\').effects.durability'),3);
 run("a.bag.push({id:'dragon_buster',count:1});syncInventory(a)");assert(run('comEquipBetter(a,now)'));assert.equal(run('a.equipment.weapon'),'dragon_buster');
});
test('consumption frees smaller stack, preserves order/metadata, handles multiple stacks and shortage atomically',()=>{
 const run=setup();run(`var stacks=[{id:'water',count:10},{id:'kukri',count:1,effects:{durability:3}},{id:'water',count:1},{id:'water',count:3}];`);
 const val=s=>JSON.parse(run(`JSON.stringify(${s})`));
 assert.deepEqual(val("removeFromStacks(stacks,'water',1)"),[{id:'water',count:10},{id:'kukri',count:1,effects:{durability:3}},{id:'water',count:3}]);
 assert.deepEqual(val("removeFromStacks(stacks,'water',5)"),[{id:'water',count:9},{id:'kukri',count:1,effects:{durability:3}}]);
 assert.equal(run("removeFromStacks(stacks,'water',15)"),null);assert.equal(run('stacks[2].count'),1);
 run("a.bag=[{id:'water',count:10},{id:'water',count:1}];syncInventory(a);a.st=0;recoverActor(a,'water',now)");assert.equal(run('a.bag.length'),1);assert.equal(run('a.bag[0].count'),10);
 run("a.bag=[{id:'water',count:10},{id:'water',count:1},{id:'lighter',count:1}];syncInventory(a);var r=craftConsumption(recipes.find(x=>x.id==='hotwater'),a)");assert.equal(run("r.stacks.find(x=>x.id==='water').count"),10);
});
test('injury treatment avoids recent hits, resumes after quiet or relocation, and is forgone in endgame',()=>{
 const run=setup();run("a.bodyInjuries={head:true};a.damageNotice={at:now-9000,area:a.place}");assert.equal(run('comShouldTreatInjury(a,now)'),false);
 run('stepCom(a,now)');assert.equal(run('!!a.bodyTreatment'),false);assert.equal(run('a.restMode'),null);
 run('a.opponent=null;a.damageNotice.at=now-20000');assert.equal(run('comShouldTreatInjury(a,now)'),true);
 run('stepCom(a,now)');assert.equal(run('a.bodyTreatment.part'),'head');
 run('matchClock.section=9;a.opponent=null;stepCom(a,now+1000)');assert.equal(run('a.bodyTreatment'),null);assert.equal(run('a.bodyInjuries.head'),true);
 run("matchClock.section=5;a.damageNotice={at:now,area:'海岸区画'}");assert.equal(run('comShouldTreatInjury(a,now)'),true);
});
test('late low stamina searches with HP, and lethal search cost receives only minimal healing',()=>{
 const run=setup();run("matchClock.section=9;a.bodyInjuries={head:true};a.bag=[];syncInventory(a);a.hp=100;a.st=0;a.restMode='stamina';stepCom(a,now)");assert.equal(run('a.restMode'),null);assert.equal(run('!!a.bodyTreatment'),false);assert.equal(run('a.hp'),97);
 run('a.opponent=null;a.hp=1;a.st=0;stepCom(a,now+1000)');assert(run('a.hp>1'));assert.equal(run('a.restMode'),null);
});

test('an injured COM at critical HP recovers before starting treatment, one action at a time',()=>{
 const run=setup();run(`var hpMax=actorMax(a,'hp'),injuredAt=now-20000,part='head';
 a.bodyInjuries={[part]:{at:injuredAt,sourceId:'trial'}};
 a.hp=Math.ceil(hpMax*.35)-2;
 receive('fried_garlic',2,null,a);
 var before=[a.hp,a.st,a.place,a.inventory.fried_garlic,matchClock.sectionEndsAt];
 stepCom(a,now);`);
 assert.equal(run('a.inventory.fried_garlic'),run('before[3]-1'));
 assert(run('a.hp>=hpMax*.35&&a.bodyInjuries[part]&&a.bodyTreatment==null'));
 assert(run('a.st===before[1]&&a.place===before[2]&&matchClock.sectionEndsAt===before[4]'));
 assert.equal(run('a.matchStats.recoveryItems'),1);
 assert.equal(run('a.recoveryReadyAt.hp'),run('now+RECOVERY_COOLDOWN_MS'));
 run('stepCom(a,now+COM_ACTION_MS)');
 assert.equal(run('a.bodyTreatment.part'),'head');
 assert.equal(run('a.matchStats.recoveryItems'),1);
 run('stepCom(a,a.bodyTreatment.dueAt)');
 assert.equal(run("hasBodyInjury(a,'head')"),false);
});

test('ordinary care stays first if HP is not critical, frozen, locked, or a small supply cannot help enough',()=>{
 for(const patch of ["a.hp=Math.ceil(max*.35)","a.frozenUntil=now+5000","a.recoveryReadyAt.hp=now+3000","a.hp=1"]){
  const run=setup();run(`var max=actorMax(a,'hp');a.hp=Math.ceil(max*.35)-2;a.bodyInjuries={leg:{at:now-20000}};receive('ration',2,null,a);`+patch+';var before=[a.hp,a.inventory.ration];stepCom(a,now)');
  assert(run('a.bodyTreatment?.part==="leg"'),patch);
  assert(run('a.hp===before[0]&&a.inventory.ration===before[1]'),patch);
 }
});

test('one safe care window can prioritize an injured leg when evacuation would otherwise spend one HP',()=>{
 const run=setup();
 run(`a.bodyInjuries={head:true,leg:true};matchClock.nextBlocked=[a.place];
  var cadence=COM_ACTION_MS+actionDelayMs(a,now),care=Math.ceil(bodyTreatmentDuration(a)/cadence)*cadence;
  var warningAt=now+care+cadence;matchClock.sectionEndsAt=warningAt+COM_POLICY.warningMs;
  a.st=movementStaminaCost(a,warningAt)-1;
  var before=[a.hp,a.st,a.place,matchClock.sectionEndsAt];
  stepCom(a,now);`);
 assert.equal(run('a.bodyTreatment.part'),'leg');
 assert(run('a.hp===before[0]&&a.st===before[1]&&a.place===before[2]'));
 run('updateBodyTreatment(a,a.bodyTreatment.dueAt)');
 assert(run("!hasBodyInjury(a,'leg')&&hasBodyInjury(a,'head')"));
 assert.equal(run('comInjuryTreatmentFits(a,now+care)'),false);
 assert.equal(run('movementCostBreakdown(a,warningAt).hpCost'),0);
 run('stepCom(a,warningAt)');
 assert(run('a.place!==before[2]&&a.hp===before[0]&&a.st===0&&matchClock.sectionEndsAt===before[3]'));
});
test('ordinary injury order is retained without exactly one evacuation care window or an exact stamina shortfall',()=>{
 for(const tweak of [
  'matchClock.nextBlocked=[]','a.st++','a.st--','delete a.bodyInjuries.leg',
  'matchClock.sectionEndsAt=now+COM_POLICY.warningMs+care*2+1',
  'matchClock.sectionEndsAt=now+COM_POLICY.warningMs+care',
 ]){
  const run=setup();
  run(`a.bodyInjuries={head:true,leg:true};matchClock.nextBlocked=[a.place];var care=bodyTreatmentDuration(a);
    matchClock.sectionEndsAt=now+COM_POLICY.warningMs+care+2000;
    a.st=movementStaminaCost(a,matchClock.sectionEndsAt-COM_POLICY.warningMs)-1;`+tweak);
  assert.equal(run('comInjuryCarePart(a,now)'),'head',tweak);
 }
});
test('the last safe care window saves a COM when one fewer HP makes evacuation survivable',()=>{
 const run=setup();
 run(`a.bodyInjuries={head:true,leg:true};a.bag=[];syncInventory(a);
   matchClock.nextBlocked=[a.place];
   var cadence=COM_ACTION_MS+actionDelayMs(a,now),care=Math.ceil(bodyTreatmentDuration(a)/cadence)*cadence;
   var warnAt=now+care+cadence;matchClock.sectionEndsAt=warnAt+COM_POLICY.warningMs;
   a.st=movementStaminaCost(a,warnAt)-3;a.hp=3;
   var oldPlace=a.place, oldClock=matchClock.sectionEndsAt;
   stepCom(a,now);`);
 assert.equal(run('a.bodyTreatment.part'),'leg');
 assert(run('a.hp===3&&a.place===oldPlace&&matchClock.sectionEndsAt===oldClock'));
 assert(run('updateBodyTreatment(a,a.bodyTreatment.dueAt)'));
 assert(run("!hasBodyInjury(a,'leg')&&hasBodyInjury(a,'head')"));
 assert.equal(run('movementCostBreakdown(a,warnAt).hpCost'),2);
 run('stepCom(a,warnAt)');
 assert(run('a.place!==oldPlace&&a.hp===1&&a.st===0&&matchClock.sectionEndsAt===oldClock'));
 assert.equal(run('a.matchStats.moves'),1);
 assert.equal(run('a.matchStats.recoveryItems||0'),0);
});
test('without a survival difference the last care window still treats the head first',()=>{
 for(const hp of [2,4]){
  const run=setup();
  run(`a.bodyInjuries={head:true,leg:true};matchClock.nextBlocked=[a.place];
   var care=bodyTreatmentDuration(a),warnAt=now+care+2000;
   matchClock.sectionEndsAt=warnAt+COM_POLICY.warningMs;
   a.st=movementStaminaCost(a,warnAt)-3;a.hp=${hp}`);
  assert.equal(run('comInjuryCarePart(a,now)'),'head');
 }
});
test('the extra survival rule does not promise a blocked or locked exit',()=>{
 for(const tweak of ["matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place)","a.moveDecisionReadyAt=warnAt+1"]){
  const run=setup();
  run(`a.bodyInjuries={head:true,leg:true};matchClock.nextBlocked=[a.place];
   var warnAt=now+bodyTreatmentDuration(a)+2000;matchClock.sectionEndsAt=warnAt+COM_POLICY.warningMs;
   a.st=movementStaminaCost(a,warnAt)-3;a.hp=3;`+tweak);
  assert.equal(run('comInjuryCarePart(a,now)'),'head');
 }
});

test('quiet COM healing keeps an exact crafting ingredient when an equal unreserved portion will do',()=>{
 const run=setup();
 run(`a.hp=40;a.st=100;a.bag=[{id:'paradise_broth',count:1},{id:'seaweed_soup',count:1}];
 syncInventory(a);var target=recipes.find(r=>r.id==='holy_robe'),previousPlan=comCurrentPlan;
 comCurrentPlan=(actor,at)=>actor===a?comPlan(actor,target.id):previousPlan(actor,at);
 var plan=comCurrentPlan(a,now);var start=JSON.stringify(a.bag);var recoveryTotal=matchStats(a).recoveryItems||0;
 var beforeHp=a.hp;var expected=recoveryAmount(a,'seaweed_soup');`);
 assert.equal(run("plan.needed.paradise_broth"),1);
 assert.equal(run("comSelectRecovery(a,'hp',now).id"),'paradise_broth');
 assert.equal(run("comSelectRecovery(a,'hp',now,false,0,null,plan.needed).id"),'seaweed_soup');
 assert.equal(run('JSON.stringify(a.bag)'),run('start'));
 run('stepCom(a,now)');
 assert.equal(run('a.hp'),run('beforeHp+expected'));
 assert.equal(run('a.inventory.paradise_broth'),1);assert.equal(run('a.inventory.seaweed_soup??0'),0);
 assert.equal(run('matchStats(a).recoveryItems'),run('recoveryTotal+1'));
 assert.equal(run('matchStats(a).crafts||0'),0);assert.equal(run('a.st'),100);
});

test('equally useful stamina drinks preserve a required dose, but do not force weaker recovery',()=>{
 const run=setup();
 run(`a.st=15;a.bag=[{id:'energy_drink',count:1},{id:'fruit_milk',count:1}];syncInventory(a);
 var ingredients=comPlan(a,'energy_socks').needed;`);
 assert.equal(run('ingredients.energy_drink'),1);
 assert.equal(run("comSelectRecovery(a,'stamina',now,false,0,null,ingredients).id"),'fruit_milk');
 run("a.bag[0].count=2;syncInventory(a)");
 assert.equal(run("comSelectRecovery(a,'stamina',now,false,0,null,ingredients).id"),'energy_drink');
 run("a.bag=[{id:'energy_drink',count:1},{id:'hot_milk',count:1}];syncInventory(a)");
 assert.equal(run("comSelectRecovery(a,'stamina',now,false,0,null,ingredients).id"),'energy_drink');
});

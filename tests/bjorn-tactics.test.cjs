// Combat economy, recovery preparation and closure-safe COM movement regressions.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const source=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
function harness(){
 const elements=new Map(),timers=[];
 function element(){const classes=new Set();return {style:{},textContent:'',innerHTML:'',children:[],classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x),toggle(x,on){if(on)classes.add(x);else classes.delete(x)}},prepend(x){this.children.unshift(x)},get lastChild(){return {remove:()=>this.children.pop()}},getAttribute(){return ''}}}
 const document={getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector(){return null},querySelectorAll(){return []}};
 const context=vm.createContext({document,Image:class {},Date:class extends Date{static now(){return 1000000}},getComputedStyle:()=>({backgroundImage:''}),timers,setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length},clearTimeout(){},setInterval(){},console});
 vm.runInContext('Math.random=()=>.5',context);
 vm.runInContext(source,context);vm.runInContext('startSelectedCharacter()',context);
 const run=s=>vm.runInContext(s,context);
 run(`matchClock.section=1;matchClock.sectionEndsAt=9000000;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';S.bag=[];syncInventory();S.equipment={};S.equipmentAmmo={};S.equipmentEffects={};S.hp=100000;S.st=100;
 var target=comActors[0];target.place=S.place;target.hp=100000;target.equipment={};target.equipmentEffects={};
 var d=drones.bird;Object.assign(d,{spawned:true,hp:100000,area:S.place,generation:1});`);
 return run;
}

const run=harness();
run(`var a=target;Object.assign(a,{character:'bjorn',level:15,preferredWeaponType:'hammer',equipment:{weapon:'super_drying_pole'},equipmentEffects:{},masteryAttacks:{hammer:85},bodyInjuries:{},inventory:{},bag:[],characterSkillReadyAt:0});a.hp=actorMax(a,'hp');a.st=100;
S.character='raku';S.level=15;S.equipment={weapon:'plasma',body:'mad_doctor_gown'};S.equipmentEffects={};S.bodyInjuries={};S.hp=actorMax(S,'hp');S.st=100;
var normal=evaluateCombat(a,S,1000000).perHit;`);
const eq=(s,v)=>assert.equal(run(s),v,s);
// High-health target: use normal attacks first, preserving the injury cooldown.
eq("comCharacterSkill(a,1000000,S)",null);
// A surviving target crosses the half-HP threshold with the active strike.
run('S.hp=Math.floor(actorMax(S,"hp")/2+normal*.5)');
eq("comCharacterSkill(a,1000000,S)",'physics_blow');
// Ordinary one-hit kills save the skill; the extra 10% can secure a close finish.
run('S.hp=normal');eq("comCharacterSkill(a,1000000,S)",null);
run('S.hp=normal+1');eq("comCharacterSkill(a,1000000,S)",'physics_blow');
// Injury setups require enough stamina and health to exploit the result.
run('S.hp=Math.floor(actorMax(S,"hp")/2+normal*.5);a.st=0');eq("comCharacterSkill(a,1000000,S)",null);
run('a.st=100;a.hp=30');eq("comCharacterSkill(a,1000000,S)",null);
run('a.hp=actorMax(a,"hp");a.characterSkillReadyAt=1100000');eq("comCharacterSkill(a,1000000,S)",null);
run('a.characterSkillReadyAt=0;d.hp=DRONE_DEFS.bird.hp');eq("comCharacterSkill(a,1000000,d,'drone')",null);
// Execute the real attack: the injury creates a short, local pursuit opportunity.
run('S.hp=Math.floor(actorMax(S,"hp")/2+normal*.5);Math.random=()=>.5;var result=actorAttack(a,S,1000000,false,comCharacterSkill(a,1000000,S))');
assert(run('!!result.bodyInjury'));eq('comShouldPressInjury(a,1000001)',true);
eq('comShouldPressInjury(a,1008000)',false);
run('a.locationVersion=(a.locationVersion||0)+1');eq('comShouldPressInjury(a,1000001)',false);
run('a.locationVersion--;a.st=0');eq('comShouldPressInjury(a,1000001)',false);
// StepCom pays for a fresh random search, without inheriting the injured target.
run(`a.st=100;a.hp=actorMax(a,'hp');a.opponent=null;a.enemy=null;a.damageNotice=null;a.loot=null;matchClock.competitive=true;matchClock.nextBlocked=[];var searches=a.matchStats.searches||0;stepCom(a,1000001)`);
eq('a.matchStats.searches',run('searches+1'));
assert(run("!a.opponent||a.opponent.source==='search'"));
console.log('PASS: injury timing, finisher exception, cooldown/stamina/HP safeguards, small-drone conservation, real injury and paid local pursuit.');

// A risky retaliation overrides the injury pressure only when a retreat is available.
run(`
var pursueArea='山岳区画', maxHp=actorMax(a,'hp');
function pursuitSituation(fraction,retaliation,available=true){
 a.place=pursueArea;a.locationVersion=0;a.opponent=null;a.enemy=null;a.loot=null;a.restMode=null;a.bodyInjuries={};a.hp=Math.floor(maxHp*fraction);a.st=100;
 a.damageNotice=retaliation?{at:1000000,area:pursueArea}:null;
 a.injuryPressure={at:1000000,area:pursueArea,visit:0,incoming:1};
 matchClock.competitive=true;matchClock.nextBlocked=[];matchClock.blocked=available?[]:Object.keys(regionStock).filter(x=>x!==pursueArea);S.place=pursueArea;
 return {searches:a.matchStats.searches||0,st:a.st};
}
var before=pursuitSituation(.60,true);
`);
eq('comShouldPressInjury(a,1000001)',true);
run('stepCom(a,1000001)');
assert(run('a.place!==pursueArea'));eq('a.matchStats.searches||0',run('before.searches'));
eq('comShouldPressInjury(a,1000002)',false);
run('before=pursuitSituation(.82,true);stepCom(a,1000001)');
eq('a.place',run('pursueArea'));eq('a.matchStats.searches',run('before.searches+1'));
run('before=pursuitSituation(.60,false);stepCom(a,1000001)');
eq('a.place',run('pursueArea'));eq('a.matchStats.searches',run('before.searches+1'));
run('before=pursuitSituation(.60,true,false);stepCom(a,1000001)');
eq('a.place',run('pursueArea'));eq('a.matchStats.searches',run('before.searches+1'));
console.log('PASS: after retaliation Bjorn retreats instead of pressing, but safe pursuit and last-area paid search remain.');

// Kankan saves the trade for a real fight with recovery available.
{
 const r=harness();
 r(`var c=comActors.find(a=>a.character==='kankan')||comActors[0];c.character='kankan';c.place=S.place;c.level=15;c.hp=actorMax(c,'hp');c.st=100;c.equipment={weapon:'super_wild_hammer'};c.equipmentEffects={};c.bag=[];syncInventory(c);receive('steak',4,null,c);
 c.masteryAttacks={hammer:85};c.damageNotice={at:1000000,area:c.place};c.characterFieldReadyAt=0;c.recoveryReadyAt={};var hpBefore=c.hp;
 S.character='kaito';S.level=1;S.hp=10;S.equipment={};S.equipmentEffects={};S.bodyInjuries={};`);
 assert.equal(r('comShouldBurnSpirit(c,1000000,S)'),false);
 assert.equal(r('c.hp'),r('hpBefore'));
 r('S.hp=200;c.frozenUntil=1004000');
 assert.equal(r('comShouldBurnSpirit(c,1000000,S)'),false);
 assert.equal(r('comShouldBurnSpirit(c,1000000)'),false);
 assert.equal(r('!!characterSkillHook(c,"field","comCombatUse",S,1000000)'),false);
 assert.equal(r('c.hp'),r('hpBefore'));
 assert.equal(r('comShouldBurnSpirit(c,1004000,S)'),true);
 assert.equal(r('!!characterSkillHook(c,"field","comCombatUse",S,1004000)'),true);
 assert.equal(r('hpBefore-c.hp'),r('Math.floor(hpBefore*.4)'));
 console.log('PASS: Kankan saves HP when a normal hit suffices or healing is frozen; full active effects return on thaw.');
}

// Same RNG, same visible encounter: a silver bracelet can keep the active hit
// above the injury line, so a healthy Bjorn waits one attack before spending it.
{
 const r=harness();
 r(`var a=target;
  Object.assign(a,{character:'bjorn',level:15,equipment:{weapon:'super_drying_pole'},equipmentEffects:{},masteryAttacks:{hammer:85},bodyInjuries:{},characterSkillReadyAt:0});
  a.hp=actorMax(a,'hp');a.st=100;
  Object.assign(S,{character:'raku',level:15,equipment:{arm:'silver_bracelet'},equipmentEffects:{},bodyInjuries:{}});
  var now=1000000, attackerBase=evaluateCombat(a,S,now).perHit, half=Math.floor(actorMax(S,'hp')/2);
  var oldActive=Math.floor(attackerBase*1.1),start=half+oldActive;
  Math.random=()=>.5;S.hp=start;
 `);
 assert(r('attackerBase>1&&start<actorMax(S,"hp")&&evaluateCombat(a,S,now).action==="attack"'));
 const choice=r('comCharacterSkill(a,now,S)');
 assert.equal(choice,null,'armor keeps the strike outside the injury window');
 r(`var wasted=actorAttack(a,S,now,false,'physics_blow')`);
 assert.equal(r('!!wasted.bodyInjury'),false);
 assert(r('S.hp>half&&a.characterSkillReadyAt>now'));
 r(`a.characterSkillReadyAt=0;S.hp=start;S.bodyInjuries={};
 var basic=actorAttack(a,S,now,false,null)`);
 assert.equal(r('a.characterSkillReadyAt'),0);
 assert(r('basic.dealt>wasted.dealt&&S.hp>0'));
 assert.equal(r('comCharacterSkill(a,now+3001,S)'), 'physics_blow');
 r(`var payoff=actorAttack(a,S,now+3001,false,comCharacterSkill(a,now+3001,S))`);
 assert(r('!!payoff.bodyInjury&&S.hp>0&&a.characterSkillReadyAt>now+3001'));
 console.log('PASS: silver bracelet delays Bjorn’s injury strike by one ordinary hit; its exact same-seed follow-up lands a real injury.');
}

// A paid pursuit consumes this opening, not Bjorn's normal ability to search.
{
 const r=harness();
 r(`var a=target, at=1000000;Object.assign(a,{character:'bjorn',level:15,place:'山岳区画',st:100,
  locationVersion:0,bodyInjuries:{},equipment:{weapon:'steel_hammer'},equipmentAmmo:{weapon:0},equipmentEffects:{},opponent:null});
 a.hp=actorMax(a,'hp');matchClock.competitive=true;
 a.injuryPressure={at,area:a.place,visit:0,incoming:1};
 const searchBase=a.matchStats.searches||0,oldChoose=chooseLocalOpponent;chooseLocalOpponent=()=>null;`);
 assert.equal(r('comShouldPressInjury(a,at)'),true);
 r("comFinalSearch(a,at,'怪我を付けた直後')");
 assert.equal(r('(a.matchStats.searches||0)-searchBase'),1);
 assert.equal(r('!!a.opponent||!!a.recentThreat'),false);
 assert.equal(r('comShouldPressInjury(a,at+1)'),false);
 r("comFinalSearch(a,at+1)");
 assert.equal(r('(a.matchStats.searches||0)-searchBase'),2,'normal endgame search still works');
 r("SKILL_BEHAVIORS.physics_blow.onInflictedInjury(a,S,at+2)");
 assert.equal(r('!!a.injuryPressure.searched'),false);
 r(`a.injuryPressure.incoming=1;chooseLocalOpponent=()=>S;Math.random=()=>0;S.place=a.place;`);
 assert.equal(r('comShouldPressInjury(a,at+2)'),true);
 r("comFinalSearch(a,at+2,'怪我を付けた直後')");
 assert.equal(r('a.opponent?.id'),r('S.id'));
 assert.equal(r('!!a.injuryPressure.searched'),true);
 assert.equal(r('comShouldPressInjury(a,at+3)'),false,'a successful paid search also consumes the opening');
 console.log('PASS: a successful or missed paid search ends a Bjorn pursuit bonus; fresh injury and ordinary search unchanged.');
}


// Healthy foot-injured Bjorn can pay the actual search and keep retreat stamina.
{
 const r=harness();
 r(`var a=target, at=1000000;
 Object.assign(a,{character:'bjorn',level:15,preferredWeaponType:'hammer',equipment:{weapon:'steel_hammer'},equipmentAmmo:{},equipmentEffects:{},bag:[],inventory:{},
  bodyInjuries:{leg:{sourceId:S.id,at}},locationVersion:0,opponent:null,damageNotice:null,enemy:null,loot:null,injuryPressure:null,restMode:null});
 a.hp=actorMax(a,'hp');a.st=searchStaminaCost(a)+movementStaminaCost(a,at);
 matchClock.section=3;matchClock.competitive=true;matchClock.nextBlocked=[];matchClock.blocked=[];
 a.st=searchStaminaCost(a)+movementStaminaCost(a,at);
 a.injuryPressure={at,area:a.place,visit:0,incoming:12};
 var policyCost=searchStaminaCost(a),retreatReserve=movementStaminaCost(a,at),prepHp=a.hp;
 var init={...a};chooseLocalOpponent=()=>S;Math.random=()=>0;`);
 assert.equal(r('policyCost'),4);
 assert.equal(r('retreatReserve'),6);
 assert.equal(r('comShouldPressInjury(a,at)'),true);
 for(const change of ['a.st--','a.hp=Math.floor(actorMax(a,"hp")*.74)','a.frozenUntil=at+1000','a.injuryUntil=at+1000','a.bodyInjuries={leg:{},hand:{}}','a.bodyInjuries={head:{}}','a.injuryPressure={...a.injuryPressure,searched:true}']){
  r('Object.assign(a,init);a.frozenUntil=0;a.injuryUntil=0;'+change);
  assert.equal(r('comShouldPressInjury(a,at)'),false,change);
 }
 r('Object.assign(a,init);a.frozenUntil=0;a.injuryUntil=0;var searchStart=matchStats(a).searches||0;stepCom(a,at)');
 assert.equal(r('matchStats(a).searches-searchStart'),1);
 assert.equal(r('a.st'),r('retreatReserve'));
 assert.equal(r('a.hp'),r('prepHp'));
 assert.equal(r('a.opponent?.id'),r('S.id'));
 assert.equal(r('comShouldPressInjury(a,at+1)'),false);
 console.log('PASS: isolated leg injury at high HP allows one paid search, reserves retreat stamina, and never combines recovery.');
}


{
 const r=harness();
 r(`var a=target, at=1000000;Object.assign(a,{character:'bjorn',level:15,place:S.place,st:100,locationVersion:0,bodyInjuries:{},equipment:{weapon:'steel_hammer'},equipmentAmmo:{weapon:0},equipmentEffects:{},damageNotice:null,opponent:null,loot:null,bag:[]});
 a.hp=actorMax(a,'hp');matchClock.section=9;matchClock.competitive=true;matchClock.blocked=Object.keys(regionStock).filter(x=>x!==a.place);matchClock.nextBlocked=[];a.st=100;
 var fullHp=a.hp, stock=a.st, cost=searchStaminaCost(a), recordedCount=a.matchStats.searches||0;
 a.injuryPressure={at,area:a.place,visit:0,incoming:1};chooseLocalOpponent=()=>null;Math.random=()=>.5;`);
 assert.equal(r('pvpEnabled()&&comFinalArea()&&comShouldPressInjury(a,at)'),true);
 r('stepCom(a,at)');
 assert(r('a.hp===fullHp&&a.st===stock-cost&&a.matchStats.searches===recordedCount+1&&!a.opponent'));
 assert.equal(r('a.injuryPressure.searched'),true);
 assert.equal(r('comShouldPressInjury(a,at+1)'),false);
 r('stepCom(a,at+2000)');
 assert(r('a.hp===fullHp&&a.st===stock-cost*2&&a.matchStats.searches===recordedCount+2'));
 // An actual standalone recovery consumes inventory, not the unused opening.
 r(`a.injuryPressure={at,area:a.place,visit:0,incoming:1};a.hp=Math.floor(fullHp*.6);a.recoveryReadyAt={};receive('fried_garlic',2,null,a);stock=a.st;recordedCount=a.matchStats.searches;
 stepCom(a,at+3000);`);
 assert.equal(r('a.injuryPressure.searched'),undefined);
 assert(r('a.hp>fullHp*.6&&a.st===stock&&a.matchStats.searches===recordedCount&&a.inventory.fried_garlic===1'));
 console.log('PASS: Bjorn spends the final-zone opening on one actual search, not on separate recovery; ordinary search remains.');
}

{
const {test}=require("node:test");
const {harness}=require('./helpers/game-harness.cjs');
function scene(){
 const {run}=harness();
 run(`Math.random=()=>.5;selectedCharacter='kaito';startSelectedCharacter();initializeComActors(PLAYABLE_CHARACTERS.length-1);
 matchClock.section=3;matchClock.sectionEndsAt=gameNow()+900000;matchClock.blocked=[];matchClock.nextBlocked=[];
 var a=comActors.find(x=>x.character==='bjorn'),now=gameNow(),victim=S;
 a.place=victim.place='公園区画';a.level=15;a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');
 a.bag=[];a.masteryAttacks={hammer:220};a.equipment={weapon:'super_wild_hammer'};a.equipmentAmmo={};a.equipmentEffects={};a.characterSkillReadyAt=0;syncInventory(a);
 victim.equipment={};victim.equipmentAmmo={};victim.equipmentEffects={};victim.bodyInjuries={};
 var floor=weakestGuardedPvpHit(a,victim,now),forced=weakestGuardedPvpHit(a,victim,now,{multiplier:1.1});
 victim.hp=floor+1;observeOpponent(a,victim,now);`);
 return run;
}
test('Bjorn uses his active only to turn the weakest guarded hit into a guaranteed finish',()=>{
 const r=scene();assert(r('forced>floor'));assert.equal(r("comCharacterSkill(a,now,victim,'player')"),'physics_blow');
 r("Math.random=()=>.999;comFightOpponent(a,now);var act=a.pvpAction.dueAt;comFightOpponent(a,act)");
 assert.equal(r('S.hp'),0);assert(r('a.characterSkillReadyAt>act'));assert.equal(r('a.matchStats.pvpAttacks'),1);
});
test('Bjorn spends the charged guarded finisher instead of a needless separate recovery action',()=>{
 for(const active of [true,false]){
  const r=scene();
  r(`a.hp=Math.floor(actorMax(a,'hp')*.64);a.st=actorMax(a,'stamina');
   a.characterSkillReadyAt=${active?'0':'now+50000'};
   receive('fried_garlic',2,null,a);Math.random=()=>.999;
   comFightOpponent(a,now);var act=a.pvpAction.dueAt, before=a.hp;`);
  assert(r('a.inventory.fried_garlic===2&&(a.matchStats?.pvpAttacks||0)===0'));
  r('comFightOpponent(a,act)');
  if(active){
   assert(r('S.hp===0&&a.matchStats.pvpAttacks===1&&a.hp===before'));
   assert(r('a.inventory.fried_garlic===2&&(a.matchStats.recoveryItems||0)===0&&a.characterSkillReadyAt>act'));
  }else{
   assert(r('S.hp===floor+1&&(a.matchStats?.pvpAttacks||0)===0&&a.hp>before'));
   assert(r('a.inventory.fried_garlic===1&&a.matchStats.recoveryItems===1'));
  }
 }
});
test('no new guarded-finisher skill on an already safe ordinary hit, lost sight, visible survival gear, or exhausted HP',()=>{
 const r=scene();
 r('victim.hp=floor');assert.equal(r("comCharacterSkill(a,now,victim,'player')"),null);
 r('victim.hp=floor+1;a.opponent=null');assert.equal(r("comCharacterSkill(a,now,victim,'player')"),null);
 r(`observeOpponent(a,victim,now);victim.equipment.accessory=Object.keys(EQUIPMENT_SPECIAL_EFFECTS).find(x=>EQUIPMENT_SPECIAL_EFFECTS[x].deadlyBalance)`);
 assert.equal(r("comCharacterSkill(a,now,victim,'player')"),null);
 r('delete victim.equipment.accessory;a.hp=1');assert.equal(r("comCharacterSkill(a,now,victim,'player')"),null);
});

}

{
 const {test}=require('node:test');
 const {harness:game}=require('./helpers/game-harness.cjs');
 const scene=(mode='sapphire')=>{
  const {run}=game();run(`Math.random=()=>0;startSelectedCharacter();
   matchClock.section=4;matchClock.sectionEndsAt=gameNow()+90000;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
   var a=comActors.find(x=>x.character==='bjorn'), at=gameNow(), area='山岳区画';S.place=a.place=area;
   Object.assign(a,{level:15,equipment:{weapon:'steel_hammer'},equipmentAmmo:{},equipmentEffects:{},bodyInjuries:{},opponent:null,enemy:null,
    damageNotice:null,moveDecisionReadyAt:0,bag:[],inventory:{},restMode:null,dangerAreas:{},sapphireMantle:${mode==='sapphire'}});
   if(${mode==='gear'})a.equipment.accessory=Object.keys(EQUIPMENT_SPECIAL_EFFECTS).find(id=>EQUIPMENT_SPECIAL_EFFECTS[id].movementDiscount===1);
   a.hp=actorMax(a,'hp');a.injuryPressure={at,area,visit:a.locationVersion||0,incoming:12};
   a.st=searchStaminaCost(a)+movementStaminaCost(a,at);
   var oldSearches=a.matchStats.searches||0, oldHealth=a.hp, moves=a.matchStats.moves||0;
   chooseLocalOpponent=()=>S;`);
  return run;
 };
 test('Bjorn takes one paid pursuit with exactly enough ST for a discounted separate exit',()=>{
  for(const mode of ['sapphire','gear']){
   const r=scene(mode);
   assert.equal(r('movementStaminaCost(a,at)'),4);
   assert(r('comShouldPressInjury(a,at)'));
   r('stepCom(a,at)');
   assert(r('a.matchStats.searches===oldSearches+1&&a.opponent.id===S.id&&a.injuryPressure.searched'));
   assert(r('a.hp===oldHealth&&a.place===area&&(a.matchStats.moves||0)===moves&&a.st===4'));
  }
  for(const patch of ['a.st--','a.frozenUntil=at+3000','a.injuryUntil=at+3000','matchClock.blocked=Object.keys(regionStock).filter(x=>x!==area)','a.sapphireMantle=false']){
   const r=scene();r(patch);
   assert.equal(r('comShouldPressInjury(a,at)'),false,patch);
   assert(r('!a.injuryPressure.searched&&!a.opponent&&(a.matchStats.searches||0)===oldSearches'));
  }
 });
}

{
 const {test}=require('node:test');
 const {harness:game}=require('./helpers/game-harness.cjs');
 function scene(){
  const {run}=game();
  run(`Math.random=()=>.999;attackRoll=()=>-1;startSelectedCharacter();
   matchClock.section=4;matchClock.sectionEndsAt=gameNow()+90000;matchClock.blocked=[];matchClock.nextBlocked=[];
   var a=comActors.find(x=>x.character==='bjorn'),now=gameNow(),d=drones.scorpion;
   Object.assign(a,{level:15,place:'山岳区画',equipment:{weapon:'super_wild_hammer'},equipmentAmmo:{},equipmentEffects:{},bodyInjuries:{},
    masteryAttacks:{hammer:220},bag:[],characterSkillReadyAt:0,damageNotice:null});
   a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');syncInventory(a);
   Object.assign(d,{hp:1,area:a.place,spawned:true,generation:12});
   a.enemy={kind:d.kind,generation:d.generation};
   var low=damageToDrone(DRONE_DEFS[d.kind],actorWeaponType(a),attackStatForType(a,actorWeaponType(a),now)-1,0,a),
    plain=nominalCharacterDamage(low,a,d,null,now,true,false),strong=nominalCharacterDamage(low,a,d,{multiplier:1.1},now,true,true);
   d.hp=plain+1;`);
  return run;
 }
 test('Bjorn spends a charged blow only when it covers the guarded finish against a large known drone',()=>{
  for(const step of [0,1]){
   const r=scene();r('d.hp=plain+'+step);assert(r('strong>=plain+1&&targetMaxHp(d)>=250'));
   assert.equal(r("comCharacterSkill(a,now,d,'drone')"),step?'physics_blow':null);
   r('comFight(a,now)');assert.equal(r('d.hp'),0);assert.equal(r('a.matchStats.droneAttacks'),1);
   assert.equal(r('a.matchStats.recoveryItems||0'),0);assert.equal(r('a.characterSkillReadyAt'),step?r('now+100000'):0);
  }
 });
 test('the guarded finish is not inferred for small, absent, unobserved, expired or visibly protected targets',()=>{
  for(const patch of ['a.enemy=null','a.enemy.generation++','d.area="森林区画"','d.spawned=false','a.hp=1',
   'a.characterSkillReadyAt=now+1','d.equipment={accessory:Object.keys(EQUIPMENT_SPECIAL_EFFECTS).find(k=>EQUIPMENT_SPECIAL_EFFECTS[k].deadlyBalance)}',
   'DRONE_DEFS.scorpion.hp=120','d.hp=strong+1']){
   const r=scene();r(patch);assert.equal(r("comCharacterSkill(a,now,d,'drone')"),null,patch);
  }
 });
}

{
 const {test}=require('node:test'),{harness:game}=require('./helpers/game-harness.cjs');
 function closure(time,closing=true,slow=0){
  const {run}=game();run(`Math.random=()=>0;startSelectedCharacter();
   var a=comActors.find(x=>x.character==='bjorn'),at=gameNow(),area='山岳区画';
   matchClock.section=4;matchClock.sectionEndsAt=at+${time};
   matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=${closing}?[area]:[];
   Object.assign(a,{place:area,level:10,st:50,bodyInjuries:{},equipment:{weapon:'steel_hammer'},equipmentEffects:{},equipmentAmmo:{},
    bag:[],inventory:{},opponent:null,enemy:null,damageNotice:null,moveDecisionReadyAt:0,dangerAreas:{},slowUntil:at+5000,slowActionDelayMs:${slow}});
   S.place=area;a.hp=actorMax(a,'hp');
   a.injuryPressure={at,area,visit:a.locationVersion||0,incoming:1};
   chooseLocalOpponent=()=>S;
   var before=a.hp,deadline=matchClock.sectionEndsAt;`);
  return run;
 }
 test('Bjorn leaves first if the next paid pursuit cannot reach a hit before evacuation begins',()=>{
  for(const [time,slow] of [[11000,0],[12000,0],[12500,500]]){
   const r=closure(time,true,slow);assert(r('comShouldPressInjury(a,at)'));
   r('stepCom(a,at)');
   assert(r('a.place!==area&&!a.opponent&&!a.injuryPressure.searched'));
   assert(r('a.hp===before&&(a.matchStats.searches||0)===0&&(a.matchStats.recoveryItems||0)===0&&matchClock.sectionEndsAt===deadline'));
  }
 });
 test('a usable time window or nonclosing area keeps the same one-action injury pursuit',()=>{
  for(const [time,closing] of [[13000,true],[11000,false]]){
   const r=closure(time,closing);
   r('stepCom(a,at)');
   assert(r('a.place===area&&a.opponent.id===S.id&&a.injuryPressure.searched&&a.matchStats.searches===1'));
  }
 });
}

{
 const {test}=require('node:test'),{harness:game}=require('./helpers/game-harness.cjs');
 function rangedPursuit(ms,loaded){
  const {run}=game();run(`Math.random=()=>0;startSelectedCharacter();
   var a=comActors.find(x=>x.character==='bjorn'),at=gameNow(),area='山岳区画';
   matchClock.section=4;matchClock.sectionEndsAt=at+${ms};matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[area];
   Object.assign(a,{place:area,level:10,st:50,bodyInjuries:{},equipment:{weapon:'practice_bow'},equipmentEffects:{},equipmentAmmo:{weapon:${loaded}},
    bag:[],inventory:{},opponent:null,enemy:null,damageNotice:null,moveDecisionReadyAt:0,dangerAreas:{}});
   a.hp=actorMax(a,'hp');receive('arrows',6,null,a);a.injuryPressure={at,area,visit:a.locationVersion||0,incoming:1};
   S.place=area;chooseLocalOpponent=()=>S;var hp=a.hp;`);
  return run;
 }
 test('Bjorn counts an empty bow’s reload as a separate action before pursuit across a closure deadline',()=>{
  const edge=rangedPursuit(13000,0);assert(edge('combatReloadOption(a).amount>0&&comShouldPressInjury(a,at)'));
  edge('stepCom(a,at)');
  assert(edge('a.place!==area&&a.hp===hp&&a.equipmentAmmo.weapon===0&&!a.opponent&&!a.injuryPressure.searched&&(a.matchStats.searches||0)===0'));
  const ready=rangedPursuit(13000,1);ready('stepCom(a,at)');
  assert(ready('a.place===area&&a.opponent?.id===S.id&&a.matchStats.searches===1&&a.equipmentAmmo.weapon===1'));
  const room=rangedPursuit(14000,0);room('stepCom(a,at)');
  assert(room('a.place===area&&(a.matchStats.searches||0)===0&&a.equipmentAmmo.weapon>0&&!a.injuryPressure.searched'));
  room('stepCom(a,at+COM_ACTION_MS)');
  assert(room('a.place===area&&a.opponent?.id===S.id&&a.matchStats.searches===1&&a.injuryPressure.searched'));
 });
}

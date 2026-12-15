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
let run;function fresh(){run=harness()}const eq=(s,v)=>assert.equal(run(s),v,s);
function equip(id){run(`receive('${id}',1);equip('${id}')`)}
const plain=s=>JSON.parse(run(`JSON.stringify(${s})`));

function prepared(){fresh();run(`var a=target;Object.assign(a,{character:'flugel',preferredWeaponType:'slash',level:15,equipment:{weapon:'kukri',head:'xray_goggles',body:'archangel_robe',arm:'steel_armguard',legs:'diamond_boots',accessory:'auto_magazine'},bag:[],inventory:{},enemy:null,opponent:null,loot:null,leaveDanger:false,restMode:null,bodyTreatment:null,goal:null,noProgress:0,searches:0,exhausted:{},visited:{},adaptivePlanCache:null});a.hp=actorMax(a,'hp');a.st=100;matchClock.competitive=false;for(const d of Object.values(drones))d.spawned=false`)}
// Replay the logged melee loadout: a held medical stone beats a useless magazine.
prepared();run(`receive('medical_stone',1,null,a)`);eq('comEquipBetter(a,1000000)',true);eq('a.equipment.accessory','medical_stone');
// Recipe ingredients already held beat remote recovery routes; cooking precedes treatment.
prepared();run(`receive('lighter',1,null,a);receive('hotwater',1,null,a);receive('paradisefish',1,null,a);a.hp=20;var plan=comRecoveryPlan(a,1000000,comPlan(a,null))`);eq('plan.recipeId','paradise_broth');run('stepCom(a,1000000)');assert(run('(a.inventory.paradise_broth||0)>0'));eq('a.restMode',null);
// A full-health Kankan with no healing does not sacrifice HP; stocked, observed combat may use it.
prepared();run(`a.character='kankan';a.hp=actorMax(a,'hp');a.damageNotice={at:1000000,area:a.place}`);eq('comShouldBurnSpirit(a,1000000)',false);run(`receive('compressed_ration',3,null,a)`);eq('comShouldBurnSpirit(a,1000000)',true);eq('comShouldBurnSpirit(a,1009000)',false);
// Under fire with movement locked still pays for random discovery, never a free retaliation target.
prepared();run(`matchClock.competitive=true;a.hp=35;a.st=50;a.biteUntil=1010000;a.damageNotice={at:1000000,area:a.place};a.restMode='hp';var searches=a.matchStats.searches||0;stepCom(a,1000000)`);eq('a.restMode',null);eq('a.matchStats.searches',run('searches+1'));assert(run("!a.opponent||a.opponent.source==='search'"));
// A damage notice older than the injury-treatment safety window does not block safe treatment.
prepared();run(`a.hp=20;a.damageNotice={at:980000,area:a.place};stepCom(a,1000000)`);eq('a.restMode','hp');
console.log('PASS: replayed melee accessory swap, held-food cooking before treatment, stocked-only spirit, paid discovery under fire and stale-notice isolation.');

// Freeze blocks early healing windows even when the opponent has enough food in stock.
fresh();
run(`var a=target,t=S,now=1000000;
Object.assign(a,{character:'bjorn',level:7,equipment:{weapon:'squeaky_hammer'},equipmentAmmo:{},equipmentEffects:{},bag:[],inventory:{},bodyInjuries:{},recoveryReadyAt:{hp:0},st:100,hp:75});
Object.assign(t,{character:'hyouga',level:9,equipment:{weapon:'blizzard_cannon'},equipmentAmmo:{weapon:4},equipmentEffects:{},bodyInjuries:{},st:100,hp:49});
receive('garlic',4,null,a);`);
eq('evaluateCombat(a,t,now).action','attack');
eq("applyWeaponEffects(t,a,'gun',true,now).frozen",true);eq('a.frozenUntil-now',4000);
eq("recoverActor(a,'garlic',now)",false);eq('a.inventory.garlic',4);
eq('evaluateCombat(a,t,now).action','retreat');
assert.match(run('evaluateCombat(a,t,now).reason'),/凍結/);
eq('evaluateCombat(a,t,now+4000).action','attack');
run('a.recoveryReadyAt.hp=now+8000');
eq('evaluateCombat(a,t,now+4000).action','retreat');
run('a.recoveryReadyAt.hp=0');
eq("handleComCombatDecision(a,t,now,'player')",false); // No contact, no free knowledge or retreat.
run('matchClock.competitive=true;matchClock.nextBlocked=[];observeOpponent(a,t,now);');
eq("handleComCombatDecision(a,t,now,'player')",true);
assert.notEqual(run('a.place'),run('t.place'));eq('a.inventory.garlic',4);
console.log('PASS: real freeze, conservative recovery forecast, thaw/cooldown, observed retreat and unspent food.');

// Private growth and mastery no longer leak into forecasts; first-hand damage still matters.
fresh();
run(`var a=target,t=S,now=1000000;
Object.assign(a,{character:'bjorn',level:12,equipment:{weapon:'squeaky_hammer',body:'archangel_robe'},equipmentAmmo:{},equipmentEffects:{},bag:[],inventory:{},bodyInjuries:{},recoveryReadyAt:{hp:0},st:100,hp:160,observedOpponents:{}});
Object.assign(t,{id:'opponent',character:'hyouga',level:12,equipment:{weapon:'drag_energy_07',body:'archangel_robe'},equipmentAmmo:{weapon:0},equipmentEffects:{},bodyInjuries:{},ssAttackCounts:{gun:0,fist:0},st:100,hp:145});`);
const viewBefore=plain('evaluateCombat(a,t,now)');
run(`t.equipmentEffects.weapon={id:t.equipment.weapon,bonusAttack:500};t.ssAttackCounts.gun=600;t.equipmentAmmo.weapon=20;t.masteryAttacks.gun=250;t.inventory.bullets=79`);
assert.deepEqual(plain('evaluateCombat(a,t,now)'),viewBefore);
assert(run("totalStat('attack',t,now)>500"),'actual enemy attack still reflects individual growth');
run(`a.observedOpponents[t.id]={weapon:t.equipment.weapon,level:t.level,defense:totalStat('defense',a,now),body:a.equipment.body,head:null,at:now-1000,damage:135};`);
assert(run('evaluateCombat(a,t,now).incoming>=135'));
assert.notEqual(run('evaluateCombat(a,t,now).projectedDamage'),viewBefore.projectedDamage);
assert.equal(run('evaluateCombat(a,t,now+32000).incoming'),viewBefore.incoming);
console.log('PASS: hidden weapon growth, current magazine, stock and SS rank never change base visible enemy estimate; observed damage expires normally.');

// Before searching, choose the best food that meets the existing 80% rule.
// The rejected steak used to hide a perfectly usable second choice.
function finalMeal(missing,foods=['garlic_steak','ajillo'],extra=''){
 prepared();
 run(`matchClock.competitive=true;matchClock.section=9;matchClock.blocked=Object.keys(regionStock).filter(area=>area!==a.place);
 a.hp=actorMax(a,'hp')-${missing};a.damageNotice={area:a.place,at:1000000};a.bag=${JSON.stringify(foods)}.map(id=>({id,count:1}));syncInventory(a);
 var mealHp=a.hp, stamina=a.st, mealSearches=a.matchStats.searches||0;${extra};stepCom(a,1000000);`);
}
finalMeal(114);
eq('a.hp-mealHp',70);eq('a.inventory.ajillo||0',0);eq('a.inventory.garlic_steak',1);
eq('a.matchStats.searches||0',run('mealSearches'));eq('a.st',run('stamina'));eq('a.opponent',null);
eq('a.matchStats.recoveryItems',1);
run('stepCom(a,1003000)');eq('a.matchStats.searches',run('mealSearches+1'));
finalMeal(120);eq('a.hp-mealHp',120);eq('a.inventory.ajillo',1);eq('a.inventory.garlic_steak||0',0);
for(const [missing,foods,extra] of [[114,['garlic_steak'],''],[55,['garlic_steak','ajillo'],''],[114,['garlic_steak','ajillo'],'a.frozenUntil=1010000'],[114,['garlic_steak','ajillo'],'a.recoveryReadyAt.hp=1010000']]){
 finalMeal(missing,foods,extra);eq('a.hp-mealHp',0);eq('a.inventory.garlic_steak',1);eq('a.matchStats.searches',run('mealSearches+1'));
}
console.log('PASS: final-area COM selects food that meets the waste rule, spends exactly one turn, respects freeze and cooldown, and preserves ordinary search.');

// A stack of weaker recovery items cannot duplicate just one strong meal.
{
 const {harness}=require('./helpers/game-harness.cjs');
 const {run:withClock}=harness(false,src=>src);
 withClock(`Date.now=()=>1000000;
 selectedCharacter='kaito';startSelectedCharacter();initializeComActors(PLAYABLE_CHARACTERS.length-1);
 var now=Date.now(),a=comActors.find(x=>x.character==='zakuro');
 Object.assign(matchClock,{section:5,sectionEndsAt:now+1000000,blocked:[],nextBlocked:[],competitive:true});
 S.place=a.place='山岳区画';a.equipment={weapon:'practice_gauntlet'};
 a.equipmentEffects={weapon:equipmentInstanceEffects('practice_gauntlet')};a.equipmentAmmo={};
 a.masteryAttacks={fist:20};a.hp=actorMax(a,'hp')*.74;a.st=100;
 a.bag=[];receive('steak',1,null,a);receive('herb',30,null,a);receive('water',1,null,a);
 S.equipment={weapon:'magma_blaster',body:'passion_bikini'};S.equipmentEffects={};S.equipmentAmmo={weapon:4};S.hp=90;
 a.recoveryReadyAt.hp=now+1000; var startArea=a.place,startHp=a.hp,startSt=a.st;
 var oldEstimate=(p,windows)=>Math.min(comRecoveryTotal(p),Math.max(0,...p.bag
  .filter(x=>RECOVERY_ITEMS[x.id]?.group==='hp').map(x=>recoveryAmount(p,x.id)))*windows);
 var exact=comHealingBudget,rawBefore=JSON.stringify(a.bag);`);
 for(const [n,v] of [[0,0],[1,150],[2,160],[3,170],[90,450]])assert.equal(withClock(`comHealingBudget(a,${n})`),v);
 assert.equal(withClock('JSON.stringify(a.bag)===rawBefore'),true);
 assert.equal(withClock('oldEstimate(a,2)'),300);
 assert.equal(withClock('evaluateCombat(a,S,now).action'),'retreat');
 assert.equal(withClock('comHealingBudget=oldEstimate;evaluateCombat(a,S,now).action'),'attack');
 withClock('comHealingBudget=exact;observeOpponent(a,S,now);');
 assert.equal(withClock("handleComCombatDecision(a,S,now,'player')"),true);
 assert.equal(withClock('a.lastDecision.action'),'retreat');
 assert(withClock('a.place!==startArea && a.hp===startHp && a.st<startSt && JSON.stringify(a.bag)===rawBefore'));
}
console.log('PASS: actual carried doses, mixed stack and SP drink isolation, held heal cooldown, observed one-action retreat without spending food.');

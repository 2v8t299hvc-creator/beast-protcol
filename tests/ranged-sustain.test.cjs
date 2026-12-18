// Ranged COM crafting, equipment retention and ammo resupply integration checks.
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
function ranged(type='gun',weapon=type==='gun'?'magma_blaster':'eros_bow'){
 fresh();run(`var a=target;Object.assign(a,{character:'${type==='gun'?'snow_leopard':'hayate'}',preferredWeaponType:'${type}',bag:[],inventory:{},equipment:{weapon:'${weapon}'},equipmentAmmo:{weapon:20},equipmentEffects:{},masteryAttacks:{gun:20,bow:20},adaptivePlanCache:null,goal:null,enemy:null,opponent:null,recentThreat:null,loot:null,leaveDanger:false,restMode:null,bodyTreatment:null,recoverySeeking:false,noProgress:0,searches:0,exhausted:{},visited:{}});a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');matchClock.competitive=false`);
}
// Real planning and actions prioritize an immediately buildable magazine over generic defense.
ranged();run(`receive('gunpowder',1,null,a);receive('scrap',1,null,a)`);eq('comCurrentPlan(a).id','simple_magazine');run('stepCom(a,Date.now());stepCom(a,Date.now()+1000)');eq('a.equipment.accessory','simple_magazine');eq('weaponCapacity(a.equipment.weapon,a)',28);
// A stronger defensive accessory must not displace ranged support, including after looting.
run(`receive('philosophers_stone',1,null,a)`);eq('comWants(a,"philosophers_stone",comPlan(a,null))',false);eq('comEquipBetter(a,Date.now())',false);eq('a.equipment.accessory','simple_magazine');
// Gun routes favor actual infinite-ammo weapons when their ingredients are available.
ranged('gun','sniper_rifle');run(`receive('diamond',1,null,a)`);eq('comCurrentPlan(a).id','laser_rifle');run('stepCom(a,Date.now());stepCom(a,Date.now()+1000)');eq('a.equipment.weapon','laser_rifle');eq('weaponAmmo(a.equipment.weapon,a.equipmentAmmo.weapon)',Infinity);eq('comAmmoType(a)',null);eq('comWants(a,"bullets",comPlan(a,null))',false);eq('comAmmoResupplyPlan(a,comPlan(a,null))',null);
// On infinite guns, magazines lose their now-unneeded special value and may be replaced by useful armor.
run(`a.equipment.accessory='simple_magazine';receive('philosophers_stone',1,null,a)`);eq('comEquipBetter(a,Date.now())',true);eq('a.equipment.accessory','philosophers_stone');
// Bow users build quivers early and prefer saving arrows to capacity-only upgrades.
ranged('bow');run(`receive('bamboo_pole',1,null,a);receive('fur',1,null,a)`);eq('comCurrentPlan(a).id','quiver');run('stepCom(a,Date.now());stepCom(a,Date.now()+1000)');eq('a.equipment.accessory','quiver');
run(`receive('wonderore',1,null,a)`);eq('comCurrentPlan(a).id','magic_quiver');run('stepCom(a,Date.now());stepCom(a,Date.now()+1000)');eq('a.equipment.accessory','magic_quiver');
run(`receive('laurel',1,null,a)`);eq('comCurrentPlan(a).id','apollo_quiver');run('stepCom(a,Date.now());stepCom(a,Date.now()+1000)');eq('a.equipment.accessory','apollo_quiver');eq('comAmmoType(a)',null);eq('comWants(a,"arrows",comPlan(a,null))',false);
// A no-consumption quiver still requires the first loaded arrow and refills if it is genuinely empty.
run(`a.equipmentAmmo.weapon=0`);eq('comAmmoType(a)','arrows');eq('!!comAmmoResupplyPlan(a,comPlan(a,null))',true);run(`receive('arrows',20,null,a);reloadActor(a)`);eq('comAmmoType(a)',null);
// Combat estimates include arrow saving; a guaranteed saved arrow supports a long fight.
ranged('bow','amalgam_bow');run(`a.hp=50000;target.hp=50000;S.hp=50000;a.equipmentAmmo.weapon=1;a.equipment.accessory=null;var normal=evaluateCombat(a,S,Date.now());a.equipment.accessory='apollo_quiver';var infinite=evaluateCombat(a,S,Date.now())`);eq('normal.ammoShort',true);eq('infinite.ammoShort',false);eq('infinite.action','attack');
run(`Math.random=()=>0;for(let i=0;i<30;i++)actorAttack(a,S,Date.now()+i*1000)`);eq('a.equipmentAmmo.weapon',1);eq('actorWeaponType(a)','bow');
// The fractional saving accessories also reduce the projected ammunition requirement.
ranged('bow');run(`a.hp=50000;S.hp=500;a.equipmentAmmo.weapon=5;var noSave=evaluateCombat(a,S,Date.now());a.equipment.accessory='artemis_quiver';var saving=evaluateCombat(a,S,Date.now())`);eq('noSave.ammoShort',true);eq('saving.ammoShort',false);
// Resupply starts before empty, retains the main goal's ingredients, and uses public accessible sources.
ranged();run(`a.equipmentAmmo.weapon=3;var mainPlan={id:'laser_rifle',missing:{diamond:1},needed:{diamond:1},crafts:[]};var refill=comAmmoResupplyPlan(a,mainPlan)`);eq('refill.ammunition',true);eq('refill.needed.diamond',1);eq('refill.missing.bullets',40);
run('stepCom(a,Date.now())');assert(run(`regionStock[a.place].bullets>0`));assert(run(`a.history.at(-1).text.includes('弾薬補充のため移動')`));
run(`for(const d of Object.values(drones))d.spawned=false;regionObjects[a.place]=[{id:'bullets',uid:'ammo-test',area:a.place,count:20,taken:false}];a.seen={};Math.random=()=>0;stepCom(a,Date.now()+1000)`);assert(run('a.inventory.bullets>=20'));eq('a.equipmentAmmo.weapon',3);
// Reload transfers existing ammo rather than inventing it, and fills enhanced magazines.
ranged();run(`a.equipment.accessory='auto_magazine';a.equipmentAmmo.weapon=0;receive('bullets',80,null,a);var total=a.inventory.bullets;reloadActor(a)`);eq('a.equipmentAmmo.weapon',80);eq('a.inventory.bullets||0',0);eq('comAmmoReserveTarget(a)',99);eq('comWants(a,"bullets",comPlan(a,null))',true);
// No impossible resupply loop after every publicly known source has closed.
ranged();run(`a.equipmentAmmo.weapon=0;matchClock.blocked=Object.keys(regionStock)`);eq('comAmmoResupplyPlan(a,comPlan(a,null))',null);
// Melee actors and the other ranged type never receive the wrong specialty bonus.
fresh();run(`S.equipment.weapon='practice_gauntlet';S.preferredWeaponType='fist'`);eq('comAmmoSupportValue(S,"simple_magazine")',0);eq('comAmmoSupportValue(S,"apollo_quiver")',0);eq('comWeaponValue(S,"laser_rifle")',0);eq('comAmmoResupplyPlan(S,comPlan(S,null))',null);
ranged('bow');eq('comAmmoSupportValue(a,"auto_magazine")',0);ranged();eq('comAmmoSupportValue(a,"apollo_quiver")',0);
// Depleted/inaccessible material routes cannot force an otherwise impossible sustain build.
ranged();run(`a.exhausted=Object.fromEntries(Object.keys(regionStock).map(x=>[x,true]));var p=comCurrentPlan(a)`);eq('p.id',null);
// UI: related recipes precede the secondary pin button. Rarity spans inherit the compact HUD text.
fresh();run(`var card=craftRecipeHTML(recipes.find(r=>r.id==='glove'))`);assert(run(`card.indexOf('bp-related-link')<card.indexOf('bp-pin-recipe')`));
assert(html.includes('#craftTargetBtn span{font:inherit;display:inline;line-height:inherit}'));assert(html.includes('-webkit-line-clamp:2'));assert(html.includes('#craftTargetSummary{display:-webkit-box;'));
console.log('PASS: actual gun/bow support crafting and equipping, infinite-ammo paths, support retention, saved-arrow combat decisions, early resupply/source closures, real ammo accounting, melee isolation and recipe/HUD regressions.');

// With the same actor, exact weapon and RNG, its last shot must hit like the second-to-last.
function shot(ammo,kind,id='drag_energy_07',bonus=20,gunSS=90,fistSS=0){
 fresh();
 run(`Math.random=()=>.4; S.character='snow_leopard'; S.equipment={weapon:${JSON.stringify(id)}};
 S.equipmentAmmo={weapon:${ammo}}; S.equipmentEffects={weapon:equipmentInstanceEffects(${JSON.stringify(id)},{bonusAttack:${bonus}})};
 S.masteryAttacks={gun:300,fist:300}; S.ssAttackCounts={gun:${gunSS},fist:${fistSS}}; S.hp=100000;target.hp=100000;
 var result=${kind==='player'?'actorAttack(S,target,Date.now())':'strikeDrone(S,d,Date.now())'};`);
 return plain('{type:result.type,damage:result.damage,ammo:S.equipmentAmmo.weapon??0,growth:equipmentAttackBonus(S)}');
}
for(const kind of ['player','drone']){
 const recent=shot(2,kind),last=shot(1,kind),dry=shot(0,kind),empty=shot(0,kind,'drag_energy_07',0),bare=shot(0,kind,null,0);
 assert.equal(recent.type,'gun');assert.equal(last.type,'gun');assert.equal(last.damage,recent.damage,kind+' last cartridge');
 assert.equal(recent.ammo,1);assert.equal(last.ammo,0);
 assert.equal(dry.type,'fist');assert.equal(dry.damage,empty.damage,kind+' without weapon growth');
 assert.equal(dry.damage,bare.damage,kind+' no attack contribution when dry');assert.equal(dry.growth,20);
}
fresh();
run(`Math.random=()=>.4; S.character='snow_leopard'; S.equipment={weapon:'drag_energy_07'}; S.equipmentAmmo={weapon:0}; S.equipmentEffects={weapon:equipmentInstanceEffects('drag_energy_07',{bonusAttack:20})};
 S.masteryAttacks={gun:300,fist:300}; S.ssAttackCounts={gun:90,fist:0}; S.hp=100000;target.hp=100000;
 var dryEstimate=evaluateCombat(S,target,Date.now()).perHit;
 delete S.equipment.weapon; var bareEstimate=evaluateCombat(S,target,Date.now()).perHit;
 S.equipment.weapon='drag_energy_07';receive('bullets',3,null,S);
 var reloadEstimate=evaluateCombat(S,target,Date.now()).perHit;
 S.equipmentAmmo.weapon=2;var loadedEstimate=evaluateCombat(S,target,Date.now()).perHit;`);
eq('dryEstimate',run('bareEstimate'));
eq('reloadEstimate',run('loadedEstimate'));
console.log('PASS: last cartridge uses gun SS and current instance; genuinely dry fists do not borrow growth; COM projection agrees.');

// The coastal fallback is cheaper in routing, not bigger healing or a new cooldown lane.
fresh();run(`S.st=30;receive('water',2);receive('rock_salt',1);var old=JSON.stringify(S.bag);
 var coast=recipes.find(r=>r.id==='coastal_tonic');if(!canCraft(coast))throw Error('coastal inputs not available');
 craft('coastal_tonic','item');`);
eq('S.inventory.coastal_tonic',2);eq('S.inventory.rock_salt||0',0);eq('S.inventory.water',1);eq('recoveryAmount(S,"coastal_tonic")',15);
assert(run('regionStock["海岸区画"].water>0&&regionStock["海岸区画"].rock_salt>0'));
assert(run('!Object.values(regionStock).some(x=>x.coastal_tonic)'));
run('var before=S.st;useItem("coastal_tonic");');
eq('S.st',run('before+15'));eq('S.inventory.coastal_tonic',1);
run('var once=S.st;useItem("water");useItem("coastal_tonic");');
eq('S.st',run('once'));eq('S.inventory.water',1);eq('S.inventory.coastal_tonic',1);
run('S.recoveryReadyAt.stamina=0;S.frozenUntil=Date.now()+1000;useItem("coastal_tonic");');eq('S.inventory.coastal_tonic',1);
run('S.frozenUntil=0;S.st=maxSt()-2;useItem("coastal_tonic");');eq('S.st',run('maxSt()'));eq('S.inventory.coastal_tonic||0',0);
eq('recipes.find(r=>r.id==="drink").count',2);eq('RECOVERY_ITEMS.drink.amount',20);
console.log('PASS: coastal recipe spends exactly one water and salt, produces two capped +15 servings, shares stamina recovery cooldown and freeze gate.');

// Food can take priority over an ammo trip for a wounded COM with no emergency stock.
function lastAmmoRoute(type,health,setting=''){
 ranged(type);run(`var now=1000000,home='遺跡区画',supply='${type==='gun'?'射撃演習区画':'公園区画'}',food='医療区画',rounds=comAmmoType(a);
 if(regionStock[home][rounds]||!regionStock[supply][rounds]||regionStock[food][rounds])throw Error('invalid supply route');
 a.place=home;a.hp=Math.floor(actorMax(a,'hp')*${health});a.equipmentAmmo.weapon=1;
 a.moveDecisionReadyAt=0;a.loot=null;a.dangerAreas={};a.characterFieldReadyAt=99999999;
 for(const d of Object.values(drones))d.spawned=false;
 var build={id:null,needed:{},missing:{},crafts:[]},reserve={id:null,recovery:true,group:'hp',missing:{kit:1},needed:{kit:1},crafts:[],recipeId:null,expectedHeal:60};
 matchClock.blocked=Object.keys(regionStock).filter(x=>![home,supply,food].includes(x));matchClock.nextBlocked=[];
 ${setting};`);
}
for(const kind of ['gun','bow']){
 lastAmmoRoute(kind,.5);
 eq('comReserveTurn(a,build,reserve,false,now)',true);
 run(`comCurrentPlan=()=>build;comRecoveryPlan=()=>reserve;comRecoveryHuntPlan=()=>null;
  var hp=a.hp,st=a.st,cost=movementStaminaCost(a,now);
  stepCom(a,now);`);
 eq('a.place',run('food'));eq('a.st',run('st-cost'));eq('a.hp',run('hp'));
 eq('a.matchStats.searches||0',0);eq('a.matchStats.reloads||0',0);eq('a.equipmentAmmo.weapon',1);
}
for(const [hp,change] of [[.8,''],[.5,"receive('healing_potion',2,null,a)"],[.5,"reserve.group='stamina'"]]){
 lastAmmoRoute('gun',hp,change);eq('comReserveTurn(a,build,reserve,false,now)',false);
}
lastAmmoRoute('gun',.5,'a.recoveryBuildPauseUntil=now+5000');eq('comReserveTurn(a,build,reserve,false,now)',false);
lastAmmoRoute('gun',.5,'');eq('comReserveTurn(a,build,reserve,true,now)',false);
console.log('PASS: injured bow/gun users without an HP reserve can defer ammo travel for aid; one real move, no free search/heal, and armed/healthy/ready recipes unchanged.');

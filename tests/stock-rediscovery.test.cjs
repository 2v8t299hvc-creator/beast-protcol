// Boundary and race-condition integration checks against the actual HTML game script.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const source=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
function harness(){
 let now=1000000;const timers=[],elements=new Map();
 function element(){const classes=new Set();return {style:{},textContent:'',innerHTML:'',children:[],classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x),toggle(x,on){if(on)classes.add(x);else classes.delete(x)}},prepend(x){this.children.unshift(x)},get lastChild(){return {remove:()=>this.children.pop()}},getAttribute(){return ''}}}
 const document={getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id)},createElement:element,querySelector(){return null},querySelectorAll(){return []}};
 const context=vm.createContext({document,Image:class {},Date:class extends Date{static now(){return now}},getComputedStyle:()=>({backgroundImage:''}),setTimeout:(fn,ms)=>{timers.push({fn,ms});return timers.length},clearTimeout(){},setInterval(){},console});
 vm.runInContext(source.replace('function grantStartingSupplies(actor){','function grantStartingSupplies(actor){ return; // Isolate the pre-supply fixture\n'),context);vm.runInContext('startSelectedCharacter();comActors.splice(1)',context);vm.runInContext('matchClock.competitive=false',context);

 return {run:code=>vm.runInContext(code,context),setNow:x=>{now=x},advance(ms){now+=ms;vm.runInContext('tickMatchClock()',context)},tickAction(){const i=timers.findIndex(t=>t.ms===1000);assert(i>=0);timers.splice(i,1)[0].fn()}};
}


let h,run;const eq=(s,v)=>assert.equal(run(s),v,s);
function fixture(){h=harness();run=s=>h.run(s);run(`selectPracticeWeapon('practice_bow');move('山岳区画');matchClock.section=1;matchClock.sectionEndsAt=3000000;matchClock.nextBlocked=[];comActors.length=0;S.st=120;S.found=['a','b','c','d'].map((uid,i)=>({uid,id:i===2?'wood':'stone',area:S.place,count:1,taken:false}));`)}
fixture();run('takeFound(2);takeFound(2)');eq('S.st',117);eq('S.found.map(x=>x.uid).join(\",\")','a,b,c,d');h.tickAction();eq('S.found.map(x=>x.uid).join(\",\")','c,a,b,d');eq('S.pendingFound.uid','c');eq('S.inventory.wood||0',0);eq('S.ticks',1);run('decideFound(false)');eq('S.found.map(x=>x.uid).join(\",\")','c,a,b,d');eq('S.found.length',4);
run('takeFound(0)');h.tickAction();run('closeModal()');eq('S.found.map(x=>x.uid).join(\",\")','c,a,b,d');eq('S.found.length',4);
run('takeFound(0)');h.tickAction();run('decideFound(true)');eq('S.inventory.wood',1);eq('S.found.map(x=>x.uid).join(\",\")','a,b,d');eq('S.pendingFound',null);
// The bag may be full: re-discovering and keeping an item must still refresh its recency.
fixture();run('S.bag=Array.from({length:6},()=>({id:"cloth",count:10}));syncInventory();takeFound(1)');h.tickAction();eq('S.pendingFound.uid','b');eq('S.found.map(x=>x.uid).join(\",\")','b,a,c,d');run('decideFound(true)');eq('S.pendingFound.uid','b');run('decideFound(false)');eq('S.found.map(x=>x.uid).join(\",\")','b,a,c,d');eq('S.inventory.cloth',60);
// Same item types are different physical objects. Only the searched object is moved/deduplicated.
fixture();run('takeFound(1)');h.tickAction();run('decideFound(false);pushStock(S.found[0])');eq('S.found.filter(x=>x.id==="stone").length',3);eq('S.found.map(x=>x.uid).join(\",\")','b,a,c,d');
// ST shortfalls consume HP; remote objects and interruptions do not refresh an uncompleted search.
fixture();run('S.st=2;var beforeHp=S.hp;takeFound(2)');eq('S.found.map(x=>x.uid).join(\",\")','a,b,c,d');eq('S.busy',true);eq('S.st',0);eq('S.hp',run('beforeHp')-1);
fixture();run('S.found[2].dropped=true;S.found[2].area="森林区画";takeFound(2)');eq('S.st',120);
fixture();run('takeFound(2);S.actionToken++');h.tickAction();eq('S.found.map(x=>x.uid).join(\",\")','a,b,c,d');eq('S.pendingFound',null);
console.log('PASS: stock re-discovery promotes the exact object, prompts take/keep, never duplicates, works with a full bag and preserves recency on rejected/interrupted searches');

// Direct reclaim is limited to this player's own exact dropped object, with the same cost and only after the tick.
function dropped(){fixture();run(`S.bag=[{id:'wood',count:2}];syncInventory();placeBagStack(S.bag.shift());syncInventory();globalThis.mine=S.found[0];showStock();`);}
const snapshot=()=>run('JSON.stringify({st:S.st,hp:S.hp,xp:S.xp,ticks:S.ticks,items:S.bag,count:S.found.length,rest:S.recoveryMode,pending:S.pendingFound,taken:mine.taken})');
dropped();run('pushStock({uid:"new-stone",id:"stone",area:S.place,count:1});takeFound(1)');h.tickAction();run('decideFound(true)');const expected=snapshot();
dropped();assert.match(run("$('modalBody').innerHTML"),/data-stock-reclaim[^>]*>✓ 回収/);
run('pushStock({uid:"new-stone",id:"stone",area:S.place,count:1});reclaimStock(mine.uid,stockViewSerial);reclaimStock(mine.uid,stockViewSerial)');
eq('S.st',117);eq('S.inventory.wood||0',0);h.tickAction();eq('mine.taken',true);eq('S.inventory.wood',2);eq('S.pendingFound',null);eq('S.ticks',1);
assert.equal(snapshot(),expected);
dropped();run('reclaimStock(mine.uid,stockViewSerial);S.bag=Array.from({length:6},()=>({id:"cloth",count:10}));syncInventory()');h.tickAction();eq('S.pendingFound.uid',run('mine.uid'));eq('mine.taken',false);eq('S.inventory.wood||0',0);
dropped();run('reclaimStock(mine.uid,stockViewSerial);S.actionToken++');h.tickAction();eq('mine.taken',false);eq('S.inventory.wood||0',0);
dropped();run('closeModal();reclaimStock(mine.uid,stockViewSerial)');eq('S.st',120);eq('S.busy',false);
dropped();run('mine.area="森林区画";reclaimStock(mine.uid,stockViewSerial)');eq('S.st',120);
dropped();run('mine.id="practice_bow";showStock();reclaimStock(mine.uid,stockViewSerial)');assert.doesNotMatch(run("$('modalBody').innerHTML"),/data-stock-reclaim/);eq('S.st',120);
console.log('PASS: direct own-drop reclaim spends exactly one existing search and transfers one selected instance, never an unknown, equipped, remote, interrupted or newly full stack.');

function droppedAmmo(id,bagCount=0,pileCount=7){
 fixture();run(`S.bag=[{id:'${id}',count:${pileCount}}];syncInventory();
 placeBagStack(S.bag.shift());if(${bagCount}>0)S.bag=[{id:'${id}',count:${bagCount}}];syncInventory();
 S.equipment.weapon='${id==='arrows'?'practice_bow':'practice_gun'}';S.equipmentAmmo.weapon=2;
 globalThis.mine=S.found[0];showStock();`);
}
for(const id of ['arrows','bullets']){
 droppedAmmo(id,5);run('takeFound(0)');h.tickAction();run('decideFound(true)');
 const two=JSON.stringify([snapshot(),run('S.equipmentAmmo.weapon')]);
 droppedAmmo(id,5);assert.match(run("$('modalBody').innerHTML"),/data-stock-reclaim[^>]*>✓ 回収/);
 run('reclaimStock(mine.uid,stockViewSerial);reclaimStock(mine.uid,stockViewSerial)');
 eq('S.st',117);eq('S.equipmentAmmo.weapon',2);eq('mine.taken',false);h.tickAction();
 assert.equal(JSON.stringify([snapshot(),run('S.equipmentAmmo.weapon')]),two);
 eq('S.inventory["'+id+'"]',12);eq('S.equipmentAmmo.weapon',2);eq('S.ticks',1);
 const max=run('AMMO_LIMITS["'+id+'"]');
 droppedAmmo(id,max-6);assert.doesNotMatch(run("$('modalBody').innerHTML"),/data-stock-reclaim/);run('reclaimStock(mine.uid,stockViewSerial)');eq('S.st',120);
 droppedAmmo(id,max-7);assert.match(run("$('modalBody').innerHTML"),/data-stock-reclaim/);
 run('reclaimStock(mine.uid,stockViewSerial);receive(mine.id,1)');h.tickAction();eq('mine.taken',false);eq('S.pendingFound.uid',run('mine.uid'));
 eq('S.inventory["'+id+'"]',max-6);eq('S.equipmentAmmo.weapon',2);
}
console.log('PASS: exact own-dropped ammo reclaims as one paid search; no auto-load, no double collect, and ammo cap revalidated before pickup.');

// A displayed row follows the exact item within the three visible slots, not its old position.
fixture();run('showStock();var exact=S.found[1],oldSerial=stockViewSerial;pushStock({uid:"new",id:"stone",area:S.place,count:1});searchStockRow(1,oldSerial)');
eq('S.st',117);h.tickAction();eq('S.pendingFound===exact',true);eq('S.found[0].uid','b');eq('S.ticks',1);
fixture();run('showStock();var oldSerial=stockViewSerial;pushStock({uid:"new",id:"stone",area:S.place,count:1});searchStockRow(2,oldSerial)');
eq('S.st',120);eq('S.busy',false);eq('S.pendingFound',null);
for(const mutation of ['showStock()','S.locationVersion++','S.place="森林区画"','S.found[1].taken=true','S.found.splice(1,1)','closeModal()']){
 fixture();run('showStock();var oldSerial=stockViewSerial;'+mutation+';searchStockRow(1,oldSerial)');
 eq('S.st',120);eq('S.busy',false);eq('S.ticks',0);
}
console.log('PASS: stock search keeps the exact card after a visible re-order and does not charge on replaced, read-through, or hidden cards');

// The stock remains inspectable when the match already forbids the action.
for(const [change,reason] of [['matchClock.ended=true;matchClock.result="win"','演習終了'],['gamePausedAt=Date.now()','一時停止中'],
 ['matchClock.section=0','準備中'],['matchClock.blocked=[S.place]','区画封鎖中']]){
 fixture();run(change+';showStock()');const html=run("$('modalBody').innerHTML");
 assert.match(html,new RegExp(reason+'：探索できません'));assert.doesNotMatch(html,/探索1秒/);
 assert.equal((html.match(/<button[^>]* disabled>/g)||[]).length,3);
 run('searchStockRow(1,stockViewSerial)');eq('S.st',120);eq('S.busy',false);
}
fixture();run('showStock()');assert.match(run("$('modalBody').innerHTML"),/探索1秒/);
assert.doesNotMatch(run("$('modalBody').innerHTML"),/ disabled>/);

// Ammunition shown in stock is the same normalized load as discovery and the actual stored item.
for(const [id,load] of [['practice_bow',0],['practice_gun',3],['practice_gun',null]]){
 fixture();
 run(`S.found=[{uid:'ammo-card',id:'${id}',count:1,area:S.place,ammo:${JSON.stringify(load)},effects:{durability:7}}];showStock();`);
 const rounds=run('discoveryLoadedRounds(S.found[0])');
 const blurb=run("$('modalBody').innerHTML");
 assert.match(blurb,new RegExp('data-stock-ammo="'+(rounds?'loaded':'empty')+'">装填 '+rounds+'発[\\s\\S]*耐久7'));
 assert.doesNotMatch(blurb,/data-stock-reclaim/);
 assert.equal((blurb.match(/class="bp-stock-detail"/g)||[]).length,1);
 run('searchStockRow(0,stockViewSerial)');h.tickAction();
 assert.match(run("$('modalBody').innerHTML"),new RegExp('data-discovery-ammo="[^"]+">装填 '+rounds+'発'));
 run('decideFound(true)');
 eq('S.bag.at(-1).ammo',rounds);eq('S.bag.at(-1).effects.durability',7);eq('S.ticks',1);
}
fixture();run("S.found=['practice_gun',{id:'stone',count:1,area:S.place}];showStock()");
const oldStringHTML=run("$('modalBody').innerHTML");
assert.match(oldStringHTML,new RegExp('装填 '+run("equipmentDef('practice_gun').capacity")+'発'));
assert.equal((oldStringHTML.match(/data-stock-ammo=/g)||[]).length,1);
console.log('PASS: stock shows the exact loaded rounds, including 0/default; rediscovery and acquisition still charge one search.');

function armoryStock(patch=''){
 fixture();
 run(`S.bag=Array.from({length:6},()=>({id:'cloth',count:10}));
 S.found=[{uid:'open-weapon',id:'practice_gun',count:1,area:S.place,ammo:3,effects:{durability:7}}];
 delete S.equipment.weapon;syncInventory();${patch};showStock();`);
 return run("$('modalBody').innerHTML");
}
const openSlotHTML=armoryStock();
assert.match(openSlotHTML,/data-stock-open-slot>発見後に装備可/);
assert.match(openSlotHTML,/practice_gun|装填 3発/);
assert.doesNotMatch(openSlotHTML,/バッグ満杯|data-stock-reclaim/);
run('searchStockRow(0,stockViewSerial)');h.tickAction();
eq('S.ticks',1);eq('equipped("weapon")',null);
assert.match(run("$('modalBody').innerHTML"),/data-discovery-equip-empty/);
run('equipEmptyDiscoveryGear(discoveryChoiceToken(S.pendingFound))');
eq('equipped("weapon")','practice_gun');eq('S.equipmentAmmo.weapon',3);eq('S.equipmentEffects.weapon.durability',7);
eq('S.ticks',1);eq('S.inventory.cloth',60);eq('S.st',117);
for(const patch of ['S.equipment.weapon="practice_bow"','S.found[0].area="森林区画";S.found[0].dropped=true',
 'S.found[0].count=2','matchClock.blocked=[S.place]','S.bag.pop();syncInventory()','S.enemy=true','S.busy=true','S.hp=0']){
 assert.doesNotMatch(armoryStock(patch),/data-stock-open-slot|発見後に装備可/,patch);
}
console.log('PASS: a full bag with an empty equipment slot previews the existing legal stock path; search and explicit gear pickup preserve exact rounds and wear.');

function ownDroppedGear(fill=true){
 fixture();run(`S.bag=[{id:'practice_bow',count:1,ammo:3,effects:{durability:7,wearAttacks:2}}];syncInventory();
 placeBagStack(S.bag.shift());globalThis.mine=S.found[0];
 S.bag=${fill?'Array.from({length:6},()=>({id:"cloth",count:10}))':'[]'};
 delete S.equipment.weapon;syncInventory();showStock();globalThis.view=stockViewSerial;`);
}
const stateWithGear=()=>JSON.stringify([snapshot(),run('equipmentMetadata(S,"weapon")'),run('equipped("weapon")')]);
for(const full of [false,true]){
 ownDroppedGear(full);run('searchStockRow(0,view)');h.tickAction();
 run('equipEmptyDiscoveryGear(discoveryChoiceToken(mine))');const old=stateWithGear();
 ownDroppedGear(full);assert.match(run("$('modalBody').innerHTML"),/data-stock-reequip.*探索して空き枠に装備.*装備して回収/);
 run('reequipStock(mine.uid,view);reequipStock(mine.uid,view)');eq('S.st',117);eq('equipped("weapon")',null);eq('mine.taken',false);
 h.tickAction();assert.equal(stateWithGear(),old);eq('S.ticks',1);eq('S.equipmentAmmo.weapon',3);eq('S.equipmentEffects.weapon.durability',7);
}
ownDroppedGear();run('reequipStock(mine.uid,view);S.equipment.weapon="practice_gun"');h.tickAction();
eq('equipped("weapon")','practice_gun');eq('S.pendingFound===mine',true);eq('mine.taken',false);eq('S.ticks',1);
ownDroppedGear();run('reequipStock(mine.uid,view);S.actionToken++');h.tickAction();
eq('equipped("weapon")',null);eq('mine.taken',false);eq('S.ticks',0);
ownDroppedGear();run('pushStock({uid:"other",id:"stone",count:1,area:S.place});reequipStock(mine.uid,view)');h.tickAction();
eq('equipped("weapon")','practice_bow');eq('S.found[0].uid','other');eq('S.ticks',1);
for(const patch of ['showStock()','closeModal()','S.place="森林区画"','S.locationVersion++','S.equipment.weapon="practice_gun"',
 'S.enemy=true','mine.count=2','mine.taken=true','mine.uid="ordinary-find"','mine.dropped=false','S.found[0]={...mine}']){
 ownDroppedGear();run(patch+';reequipStock(mine.uid,view)');eq('S.st',120);eq('S.ticks',0);eq('S.busy',false);
}
console.log('PASS: a named own-item equip shortcut pays the original search exactly once. Same result as two taps, including full bags, reordering, retained wear and fallback.');

function corpsePlacedGear(){
 fixture();run(`S.bag=Array.from({length:6},()=>({id:'cloth',count:10}));syncInventory();delete S.equipment.weapon;
 var c=createCorpse('player','装備を残した参加者',S.place,[{id:'practice_gun',count:1,ammo:3,effects:{durability:7,wearAttacks:6}}],gameNow());
 openCorpse(c.id);takeCorpseItem(0,S.corpseVisit.token);globalThis.pile=S.found[0];showStock();globalThis.shown=stockViewSerial;`);
}
corpsePlacedGear();assert.match(run('pile.uid'),/:corpse-drop:/);
assert.match(run("$('modalBody').innerHTML"),/data-stock-reequip.*装備して回収/);
run('reequipStock(pile.uid,shown);reequipStock(pile.uid,shown)');
eq('S.st',117);eq('equipped("weapon")',null);eq('pile.taken',false);
h.tickAction();
eq('equipped("weapon")','practice_gun');eq('S.equipmentAmmo.weapon',3);eq('S.equipmentEffects.weapon.durability',7);eq('S.equipmentEffects.weapon.wearAttacks',6);
eq('S.ticks',1);eq('S.inventory.cloth',60);eq('pile.taken',true);eq('S.pendingFound',null);eq('S.found.includes(pile)',false);
corpsePlacedGear();run('reequipStock(pile.uid,shown);S.equipment.weapon="practice_bow"');h.tickAction();
eq('equipped("weapon")','practice_bow');eq('S.pendingFound===pile',true);eq('pile.taken',false);eq('S.ticks',1);
for(const patch of ['closeModal()','showStock()','S.locationVersion++','S.place="森林区画"','S.enemy=true',
 'pile.taken=true','pile.count=2','S.found[0]={...pile}','regionObjects[S.place]=regionObjects[S.place].filter(x=>x!==pile)']){
 corpsePlacedGear();run(patch+';reequipStock(pile.uid,shown)');eq('S.st',120);eq('S.ticks',0);
}
console.log('PASS: exact local corpse stock gear can fill an empty slot with one paid search and no forced replacement.');

function deferredLocalGear(){
 fixture();run(`S.bag=Array.from({length:6},()=>({id:'cloth',count:10}));syncInventory();delete S.equipment.weapon;
 var known={id:'practice_gun',count:1,area:S.place,uid:S.place+':gear:qa',taken:false,ammo:3,effects:{durability:7,wearAttacks:6}};
 regionObjects[S.place].push(known);pushStock(known);showStock();var knownView=stockViewSerial;`);
}
deferredLocalGear();
assert.match(run("$('modalBody').innerHTML"),/data-stock-reequip.*装備して回収/);
assert.match(run("$('modalBody').innerHTML"),/data-stock-search-only.*探索だけ/);
run('reequipStock(known.uid,knownView);reequipStock(known.uid,knownView)');
eq('S.ticks',0);eq('S.st',117);eq('known.taken',false);
h.tickAction();eq('equipped("weapon")','practice_gun');eq('S.equipmentAmmo.weapon',3);eq('S.equipmentEffects.weapon.wearAttacks',6);
eq('S.equipmentEffects.weapon.durability',7);eq('S.ticks',1);eq('S.inventory.cloth',60);eq('known.taken',true);
deferredLocalGear();run('searchStockRow(0,knownView)');h.tickAction();
eq('equipped("weapon")',null);eq('S.pendingFound===known',true);eq('S.ticks',1);
deferredLocalGear();run('reequipStock(known.uid,knownView);S.equipment.weapon="practice_bow"');h.tickAction();
eq('equipped("weapon")','practice_bow');eq('S.pendingFound===known',true);eq('known.taken',false);eq('S.ticks',1);
for(const mutation of ['S.locationVersion++','closeModal()','S.bag.pop();syncInventory()',
 'regionObjects[S.place]=regionObjects[S.place].filter(x=>x!==known)','S.enemy=true','known.count=2','known.taken=true']){
 deferredLocalGear();run(mutation+';reequipStock(known.uid,knownView)');
 eq('S.st',120);eq('S.ticks',0);eq('S.busy',false);
}
console.log('PASS: exact deferred local gear offers one paid search into the empty slot, or search only, with unchanged full bag and stale/race safety.');

const test=require('node:test');
test('lethal combined stock cost is marked on every paid choice but never on a remote or disabled choice',()=>{
 dropped();run(`S.st=1;S.hp=6;S.injuryUntil=gameNow()+15000;S.found[2].dropped=true;S.found[2].area='森林区画';showStock();`);
 const html=run("$('modalBody').innerHTML");
 assert.match(html,/HP −2.*負傷でHP −4.*この探索で脱落/);
 assert.equal((html.match(/data-stock-lethal/g)||[]).length,2);
 assert.match(html,/data-stock-reclaim[^>]+この探索で脱落[^>]*>探索・脱落/);
 eq('S.hp',6);eq('S.st',1);
 run("S.hp=7;showStock()");
 assert.doesNotMatch(run("$('modalBody').innerHTML"),/data-stock-lethal|この探索で脱落/);
});
test('newly lethal stock tap refreshes the warning instead of spending HP or starting a search',()=>{
 dropped();run("S.st=1;S.hp=3;showStock();S.hp=2;reclaimStock(mine.uid,stockViewSerial)");
 eq('S.hp',2);eq('S.st',1);eq('S.busy',false);
 assert.match(run("$('modalBody').innerHTML"),/data-stock-lethal/);
 fixture();run("S.st=1;S.hp=3;showStock();S.hp=2;searchStockRow(0,stockViewSerial)");
 eq('S.hp',2);eq('S.st',1);eq('S.busy',false);
 assert.match(run("$('modalBody').innerHTML"),/data-stock-lethal/);
});

fixture();
run("var spare=S.found[0], pending={id:'cloth',area:S.place,count:1}; S.pendingFound=pending; S.recoveryMode='stamina'; S.recoveryTickAt=2000000; showStock();");
assert.match(run("$('modalBody').innerHTML"),/発見品の選択中：探索できません/);
eq("($('modalBody').innerHTML.match(/onclick=\"searchStockRow[^\"]+\" disabled/g)||[]).length",3);
run("searchStockRow(0,stockView.serial); takeFound(0)");
eq("S.recoveryMode",'stamina');eq("S.recoveryTickAt",2000000);eq("S.st",120);eq("S.pendingFound===pending",true);
run("S.pendingFound=null; S.found[0]={...spare,dropped:true,area:'海岸区画'}; takeFound(0); takeFound(-1)");
eq("S.recoveryMode",'stamina');eq("S.st",120);
run("S.found[0]=spare;showStock();searchStockRow(0,stockView.serial)");
eq("S.st",117);eq("S.recoveryMode",null);h.tickAction();eq("S.pendingFound===spare",true);


test('a one-tap reclaim follows only the displayed object, not a refreshed row or another visit',()=>{
 for(const mutate of ['showStock()','S.locationVersion++','S.found[0]={...mine}','closeModal()']){
  dropped();run('var ticket=stockViewSerial;'+mutate+';reclaimStock(mine.uid,ticket)');
  eq('S.st',120);eq('S.ticks',0);eq('S.busy',false);eq('S.inventory.wood||0',0);
 }
 dropped();run('var ticket=stockViewSerial;showStock();reclaimStock(mine.uid,ticket);reclaimStock(mine.uid,stockViewSerial)');
 eq('S.st',117);eq('S.inventory.wood||0',0);h.tickAction();
 eq('mine.taken',true);eq('S.ticks',1);eq('S.inventory.wood',2);
 assert.match(run("$('modalTitle').textContent"),/ストック/);
});

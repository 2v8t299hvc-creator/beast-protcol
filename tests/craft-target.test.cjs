// Integration tests for crafting target allocation, sources and live UI updates.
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
// Targets are recipes only, are free to inspect and retain the existing crafting entry points.
fresh();run(`S.hp=50;S.st=50;var before=JSON.stringify([S.bag,S.inventory,S.equipment]);setCraftTarget('medical_stone')`);
eq('S.craftTarget','medical_stone');eq('S.hp',50);eq('S.st',50);eq('JSON.stringify([S.bag,S.inventory,S.equipment])',run('before'));
assert(run(`craftRecipeHTML(recipes.find(r=>r.id==='medical_stone')).includes('📌 製作目標を確認')`));
assert.deepEqual(plain('craftTargetPlan().missing'),{stone:1,cloth:1,cell:1});eq('craftTargetPlan().owned',0);eq('craftTargetPlan().ready.length',0);
run(`setCraftTarget('not-a-recipe')`);eq('S.craftTarget','medical_stone');
// A carried intermediate removes its entire ingredient branch, rather than counting both routes.
run(`receive('kit',1);refresh()`);assert.deepEqual(plain('craftTargetPlan().missing'),{stone:1});
assert(run(`$('craftTargetContent').innerHTML.includes('石ころ ×1')`));
run(`receive('stone',1);refresh()`);assert.deepEqual(plain('craftTargetPlan().missing'),{});eq('craftTargetPlan().ready[0].id','medical_stone');assert(run(`$('craftTargetSummary').textContent.includes('製作可：')`));
// Root ownership in either bag or equipment marks completion; consuming it makes the goal live again.
run(`craftActor(S,recipes.find(r=>r.id==='medical_stone'));refresh()`);eq('craftTargetPlan().owned',1);assert(run(`$('craftTargetSummary').textContent.includes('✓')`));
run(`equip('medical_stone');refresh()`);eq('craftTargetPlan().owned',1);assert.deepEqual(plain('craftTargetAreaNeeds()'),{});
run(`setCraftTarget('philosophers_stone');receive('herb_oil',1);refresh()`);assert.deepEqual(plain('craftTargetPlan().missing'),{});eq('craftTargetPlan().ready[0].id','philosophers_stone');
// Intermediate craft buttons advance toward the pinned goal without replacing it.
fresh();run(`receive('stone',1);receive('cloth',1);receive('cell',1);setCraftTarget('medical_stone')`);assert.deepEqual(plain('craftTargetPlan().missing'),{});eq('craftTargetPlan().ready[0].id','kit');assert(run(`craftTargetBodyHTML().includes('今作れる中間素材')`));
run(`craft('kit','item')`);eq('S.craftTarget','medical_stone');eq('craftTargetPlan().ready[0].id','medical_stone');assert(run(`$('craftTargetSummary').textContent.includes('製作可：')`));
// Shared resources may be spent only once across two branches, and surplus batch outputs are reused.
fresh();run(`recipes.push({id:'pin_test_goal',name:'G',category:'item',need:{pin_test_a:1,pin_test_b:1}},
 {id:'pin_test_a',name:'A',category:'item',need:{stone:1,wood:1}},
 {id:'pin_test_b',name:'B',category:'item',need:{stone:1,cloth:1}});receive('stone',1);setCraftTarget('pin_test_goal')`);
assert.deepEqual(plain('craftTargetPlan().missing'),{wood:1,stone:1,cloth:1});
run(`recipes.push({id:'pin_test_batch',name:'Batch',category:'item',count:3,need:{stone:1}},{id:'pin_test_many',name:'Many',category:'item',need:{pin_test_batch:5}});receive('pin_test_batch',1);setCraftTarget('pin_test_many')`);
assert.deepEqual(plain('craftTargetPlan().missing'),{stone:1});eq(`craftTargetPlan().crafts.filter(id=>id==='pin_test_batch').length`,2);
// An equipped potion-yield accessory is included in projected output counts.
fresh();run(`S.equipment.body='archangel_robe';recipes.push({id:'pin_test_potions',name:'P',category:'item',need:{healing_potion:4}});setCraftTarget('pin_test_potions')`);
eq(`craftTargetPlan().crafts.filter(id=>id==='healing_potion').length`,1);
// Planner reads are pure, even with worn ingredients, cycles and repeated renders.
fresh();equip('wood_sword');run(`equipmentState(S,'weapon').durability=3;setCraftTarget('hero_sword');var before=JSON.stringify([S.bag,S.inventory,S.equipment,S.equipmentEffects]);for(let i=0;i<10;i++){craftTargetPlan();renderCraftTarget()}`);eq('JSON.stringify([S.bag,S.inventory,S.equipment,S.equipmentEffects])',run('before'));
run(`recipes.push({id:'pin_cycle_a',name:'A',need:{pin_cycle_b:1}},{id:'pin_cycle_b',name:'B',need:{pin_cycle_a:1}});setCraftTarget('pin_cycle_a')`);eq('craftTargetPlan().missing.pin_cycle_a',1);
// Missing leaves and directly obtainable intermediates both appear on the map.
fresh();run(`setCraftTarget('medical_stone');var areas=craftTargetAreaNeeds();var stoneArea=craftTargetSources('stone').areas[0];var kitArea=craftTargetSources('kit').areas[0]`);
assert(run(`areas[stoneArea].includes('stone')`));assert(run(`areas[kitArea].includes('kit')`));assert(run(`craftTargetBodyHTML().includes('直接入手して製作を省ける中間素材')`));
run(`showMap(false)`);assert(run(`$('modalBody').innerHTML.includes('bp-target-map-hint')`));eq('S.craftTarget','medical_stone');
// Static/public placement hints never reveal live resource depletion or secret COM inventories.
run(`var sourcesBefore=JSON.stringify(craftTargetSources('stone'));regionObjects[stoneArea].forEach(o=>o.taken=true)`);eq('JSON.stringify(craftTargetSources("stone"))',run('sourcesBefore'));
run(`matchClock.blocked=[stoneArea];matchClock.nextBlocked=[kitArea]`);assert(run(`craftTargetSourceHTML('stone').includes('・封鎖')`));assert(run(`craftTargetSourceHTML('kit').includes('・次に封鎖')`));
// Drone-only and randomized special materials also have useful source hints.
eq(`craftTargetSources('dragon_scale').areas.length`,0);assert(run(`craftTargetSourceHTML('dragon_scale').includes('ドラゴン型ドローン')`));assert(run(`craftTargetSourceHTML('dragon_scale').includes('ランダム配置')`));
// Returning from an ingredient's source page refreshes the goal from current inventory.
fresh();run(`setCraftTarget('medical_stone');showMaterialSource('stone','medical_stone');receive('stone',1);returnFromMaterialSource()`);eq('craftTargetView',true);assert(run(`!craftTargetBodyHTML().includes('石ころ ×1')`));
// A newly opened target starts at the top; returning from sources restores the prior position.
fresh();run(`var box={scrollTop:900};document.querySelector=selector=>selector==='.modal'?box:null;setCraftTarget('medical_stone')`);eq('box.scrollTop',0);run(`box.scrollTop=45;showMaterialSource('stone','medical_stone');box.scrollTop=200;returnFromMaterialSource()`);eq('box.scrollTop',45);
// Full-bag recipes remain locked although all raw resources exist; no auto-discard or auto-craft.
fresh();run(`S.bag=[{id:'stone',count:10},{id:'marble',count:10},...Array.from({length:4},()=>({id:'wood',count:10}))];syncInventory();setCraftTarget('whitestone')`);assert.deepEqual(plain('craftTargetPlan().missing'),{});eq('craftTargetPlan().ready.length',0);assert(run(`craftTargetBodyHTML().includes('完成品が入らない')`));
eq(`craftReadiness(recipes.find(r=>r.id==='whitestone'))`,'capacity');
eq(`craftReadiness(recipes.find(r=>r.id==='kit'))`,'materials');
assert(run(`craftRecipeHTML(recipes.find(r=>r.id==='whitestone')).includes('所持品を見る')`));
run(`recipes.push({id:'pin_capacity',name:'目標',category:'item',need:{whitestone:1}});setCraftTarget('pin_capacity')`);
assert.deepEqual(plain('craftTargetPlan().capacity.map(r=>r.id)'),['whitestone']);
assert(run(`craftTargetBodyHTML().includes('空きができれば作れる中間素材')`));
run(`S.bag.pop();syncInventory();refresh()`);
eq(`craftReadiness(recipes.find(r=>r.id==='whitestone'))`,'ready');
assert.deepEqual(plain('craftTargetPlan().capacity'),[]);
assert(run(`craftTargetBodyHTML().includes('今作れる中間素材')`));
run(`S.bag=[{id:'stone',count:1},{id:'marble',count:10},...Array.from({length:4},()=>({id:'wood',count:10}))];syncInventory()`);
eq(`craftReadiness(recipes.find(r=>r.id==='whitestone'))`,'ready');
// Inspection never hides an unresolved discovery, and unpinning returns the compact HUD to empty.
fresh();run(`S.pendingFound={id:'stone',count:1};$('modalTitle').textContent='アイテム発見';showCraftTarget()`);eq('$("modalTitle").textContent','アイテム発見');run(`S.pendingFound=null;setCraftTarget('medical_stone');clearCraftTarget()`);eq('S.craftTarget',null);eq('$("craftTargetSummary").textContent','未設定');
console.log('PASS: recipe pin/unpin, exact owned/equipped/shared/batch allocation, potion bonuses, pure/cycle-safe planning, live progression/completion, source-page return, public region/drone hints, closure-aware map badges and full-bag/discovery safety.');

// Choosing a missing material marks its normal sources only, never hides other exits or exposes depleted stock.
fresh();run(`setCraftTarget('medical_stone');showMap(false);var body=$('modalBody').innerHTML;
 var primary=craftTargetSources('cell').areas;var closed=primary[0];matchClock.blocked=[closed];
 matchClock.nextBlocked=[primary[1]];`);
eq(`(body.match(/onclick="move/g)||[]).length`,18);
assert(run(`body.includes('すべての不足素材')&&body.includes('探す素材')`));
run(`var pre=JSON.stringify([S.place,S.hp,S.st,S.bag]);chooseMapMaterial('cell');var filtered=$('modalBody').innerHTML`);
eq(`(filtered.match(/onclick="move/g)||[]).length`,18);
eq(`(filtered.match(/source-match"/g)||[]).length`,run('primary.length'));
assert(run(`filtered.includes('locked  source-match')&&filtered.includes('warning source-match')`));
assert(run(`filtered.includes('value="cell" selected')&&!filtered.includes('title="石ころ"')`));
eq('JSON.stringify([S.place,S.hp,S.st,S.bag])',run('pre'));
run(`for(const x of Object.values(regionObjects).flat())x.taken=true;showMap(false)`);
eq(`$('modalBody').innerHTML`,run('filtered'));
run(`chooseMapMaterial('not-a-material');var cleared=$('modalBody').innerHTML`);
assert(run(`!cleared.includes('source-match"')&&cleared.includes('石ころ')`));
run(`chooseMapMaterial('cell');setCraftTarget('whitestone');showMap(false)`);
assert(run(`!$('modalBody').innerHTML.includes('value="cell" selected')`));
console.log('PASS: pinned-material focus shows open, warning and blocked source placements without hiding other move options or reading resource availability.');

// Safe multi-material routes use only missing leaves, and highlight without moving or disclosing live stock.
fresh();run(`setCraftTarget('medical_stone');var beforeBatch=craftMapBatchAreas();var best=beforeBatch[0];`);
assert(run('best && best.count>=2'));
assert(run(`beforeBatch.every(x=>x.count===best.count&&Object.keys(craftTargetPlan().missing).filter(k=>craftTargetSources(k).areas.includes(x.area)).length===x.count)`));
run(`S.place=best.area;showMap(false);var untouched=JSON.stringify([S.place,S.hp,S.st,S.bag]);`);
assert(run(`$('modalBody').innerHTML.includes('まとめて探す：'+best.area+'（現在地・')&&$('modalBody').innerHTML.includes('batch-route')`));
eq(`($('modalBody').innerHTML.match(/onclick="move/g)||[]).length`,18);
run(`var key=JSON.stringify(craftMapBatchAreas());for(const x of Object.values(regionObjects).flat())x.taken=true;`);
eq('JSON.stringify(craftMapBatchAreas())',run('key'));
run(`matchClock.nextBlocked=[best.area];showMap(false)`);assert(run('!craftMapBatchAreas().some(x=>x.area===best.area)'));
run(`matchClock.blocked=[...Object.keys(regionStock)];showMap(false)`);assert(run(`!$('modalBody').innerHTML.includes('id="mapCraftBatch"')`));
eq('JSON.stringify([S.place,S.hp,S.st,S.bag])',run('untouched'));
run(`matchClock.blocked=[];matchClock.nextBlocked=[];showMap(false);chooseMapMaterial('cell');`);
assert(run(`!$('modalBody').innerHTML.includes('id="mapCraftBatch"')&&$('modalBody').innerHTML.includes('source-match')`));
run(`receive('kit',1);chooseMapMaterial('');`);assert(run(`!$('modalBody').innerHTML.includes('id="mapCraftBatch"')`));
console.log('PASS: batch route coverage ignores mutually exclusive intermediates, closed areas, global stock and already acquired inputs.');

// A known-depleted source remains visible and legal to move to, but no longer guides crafting.
fresh();run(`setCraftTarget('medical_stone');showMap(false);var places=craftTargetSources('cell').areas;
 var dry=places[0],safe=places[1];
 matchClock.nextBlocked=places.slice(2);S.place=dry;var before=JSON.stringify([S.bag,S.hp,S.st,S.place]);
 noteDrySearch();chooseMapMaterial('cell');var map=$('modalBody').innerHTML;`);
assert(run(`map.includes('次も開く探索候補：'+safe+' ／ 素材切れを確認済み 1区画')&&map.includes('source-match source-spent')&&map.includes('通常配置：エネルギーセル')`));
eq(`(map.match(/onclick="move/g)||[]).length`,18);
run(`S.place=safe;showMap(false);map=$('modalBody').innerHTML`);
assert(run(`map.includes('探索候補：'+safe+'（現在地）')`));
run(`noteDrySearch();showMap(false);map=$('modalBody').innerHTML`);
assert(run(`map.includes('次も開く探索候補なし。次に封鎖：'+places[2])&&map.includes('素材切れを確認済み 2区画')`));
run(`matchClock.blocked=places.slice(2);matchClock.nextBlocked=[];S.place=dry;showMap(false);map=$('modalBody').innerHTML;`);
assert(run(`map.includes('探索候補なし。製作目標で別の入手方法を確認')`));eq('JSON.stringify([S.bag,S.hp,S.st,S.place])',run('before'));
run(`for(const o of Object.values(regionObjects).flat())o.taken=true;showMap(false)`);
eq(`$('modalBody').innerHTML`,run('map'));
console.log('PASS: focused scouting excludes personally confirmed dry areas from suggestions only, keeps other movement paths, and names imminent/alternate sources without reading live stock.');

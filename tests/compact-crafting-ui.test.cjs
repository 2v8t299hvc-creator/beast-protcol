const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
const unfolded=html=>html.replace(/<details\b[^>]*>[\s\S]*?<\/details>/g,'');
test('crafting and related lists prioritize craftable recipes before family order',()=>{
 const {run}=harness();run("startSelectedCharacter();canCraft=r=>r.id==='premium_ration';showCraft('item','recovery')");
 const html=run("$('modalBody').innerHTML");
 assert(html.indexOf('data-recipe-id="premium_ration"')<html.indexOf('data-recipe-id="medium_ration"'));
 assert(!html.includes('bp-item-information'));assert(!html.includes('銃声の発生率'));
 run("showRecipesFor('ration')");const related=run("$('modalBody').innerHTML");
 assert(related.indexOf('data-recipe-id="premium_ration"')<related.indexOf('data-recipe-id="medium_ration"'));
 assert.equal(run("JSON.stringify(encyclopediaFilteredItems({query:'レーション'}).map(i=>i.id))"),'["ration","medium_ration","premium_ration","compressed_ration"]');
});
test('inventory puts equip controls first and equipment explanations start collapsed',()=>{
 const {run}=harness();run("startSelectedCharacter();S.bag=[{id:'dragon_buster',count:1}];syncInventory();showItemStack(0)");
 const html=run("$('modalBody').innerHTML");assert(html.indexOf('装備する')<html.indexOf('詳しい説明'));
 assert(!unfolded(html).includes('ドローンに与えるダメージが200%'));assert(!/<details[^>]*\bopen\b/.test(html));
 run("S.equipment.weapon='dragon_buster';showEquipment()");const equipment=run("$('modalBody').innerHTML");
 assert(!unfolded(equipment).includes('ドローンに与えるダメージが200%'));
 assert(!unfolded(equipment).includes('武器は最初の10回'));assert(equipment.includes('耐久値の仕組み'));
 run("showEncyclopedia();encyclopediaSelectItem('dragon_buster')");assert(run("$('encyclopediaDetail').innerHTML.includes('ドローンに与えるダメージが200%')"));
});

test('compact bag exposes direct equip, compare, and area-specific drop for each individual stack',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;matchClock.blocked=[];S.place='山岳区画';S.bag=[{id:'practice_bow',count:1,ammo:2},{id:'practice_bow',count:1,ammo:4},{id:'ration',count:1}];syncInventory();showBag();`);
 const body=run('$("modalBody").innerHTML');
 assert.match(body,/data-bag-stack="0".*?data-bag-equip.*?data-weapon-compare.*?足元に置く/s);
 assert.match(body,/data-bag-stack="1".*?〔4\/20〕.*?equip\('practice_bow',1\)/s);
 assert.match(body,/data-bag-stack="2".*?data-recovery-item="ration"/s);
 assert.equal((body.match(/空き枠/g)||[]).length,3);
 run("equip('practice_bow',1)");assert.equal(run('S.equipmentAmmo.weapon'),4);
 run("S.place='待機所';showBag()");assert.match(run('$("modalBody").innerHTML'),/aria-label="[^"]+を廃棄"/);
});

test('regular crafting keeps the named action visible while materials, source lookups and goals stay available on request',()=>{
 const {run}=harness();
 run("startSelectedCharacter();S.bag=[];syncInventory();S.equipment.weapon='glove';receive('scissors',1);showCraft('weapon','fist')");
 const row=run("craftRecipeHTML(recipes.find(r=>r.id==='reinforced'),'list')");
 assert.match(unfolded(row),/data-request-craft="reinforced".*?装備中の.*を使って製作/);
 assert.doesNotMatch(unfolded(row),/bp-craft-materials|bp-pin-recipe/);
 assert.match(row,/<summary>素材・詳細<[\s\S]*showMaterialSource\('scissors'/);
 assert.match(row,/setCraftTarget\('reinforced'\)/);
 assert.match(run("craftRecipeHTML(recipes.find(r=>r.id==='iron_knuckle'),'list')"),/不足素材 2種/);
});

test('equipment-derived recipes keep the one-press craft action outside optional details',()=>{
 const {run}=harness();
 run("startSelectedCharacter();S.bag=[{id:'steel',count:1}];syncInventory();S.equipment.weapon='wood_hammer';showRecipesFor('wood_hammer',true)");
 const body=run("$('modalBody').innerHTML");
 assert.match(body,/bp-derived-craft.*data-craft-simple/s);
 assert.match(unfolded(body),/data-request-craft="steel_hammer".*装備中の.*を使って製作/s);
 assert.doesNotMatch(unfolded(body),/bp-craft-materials|bp-pin-recipe/);
 assert.match(body,/<summary>素材・詳細<.*showMaterialSource\('steel'/s);
});

test('bag-item crafting lists show the actual craft button without inline material summaries',()=>{
 const {run}=harness();
 run("startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;matchClock.blocked=[];S.place='工業区画';S.bag=[{id:'wood_hammer',count:1},{id:'steel',count:1}];syncInventory();showItemStack(0);showRecipesFor('wood_hammer')");
 const body=run("$('modalBody').innerHTML");
 assert.match(body,/bp-regular-craft.*data-craft-simple/s);
 assert.match(unfolded(body),/data-request-craft="steel_hammer".*製作する/s);
 assert.doesNotMatch(unfolded(body),/bp-craft-materials|bp-pin-recipe|bp-craft-summary/);
 assert.match(body,/<summary>素材・詳細<.*showMaterialSource\('steel'/s);
 run("requestCraft('steel_hammer','')");
 assert.equal(run('S.inventory.steel_hammer'),1);
 assert.equal(run('S.inventory.wood_hammer||0'),0);
 assert.notEqual(run('S.equipment.weapon'),'steel_hammer');
});
const html=require("node:fs").readFileSync('index.html','utf8');
test('compact paired row requires a ready non-worn recipe and regular list',()=>{
 assert.match(html,/simple&&ok&&!worn\.length\?' data-quick-craft-row'/);
 const regular=html.slice(html.indexOf("function showCraft(category="),html.indexOf("function craftActor("));
 assert.match(regular,/class="bp-regular-craft" data-normal-craft/);
 assert.equal((html.match(/<div class="bp-regular-craft" data-normal-craft/g)||[]).length,1);
 assert.match(html,/@media\(orientation:landscape\) and \(max-height:360px\)\{\s*\[data-normal-craft\] \[data-quick-craft-row\]:not\(:has\(>\.bp-craft-more\[open\]\)\)\{/);
 assert.match(html,/\[data-normal-craft\] \[data-quick-craft-row\]>\.bp-craft-more>summary\{min-height:44px/);
 assert.match(html,/装備中の'\+wornNames\+'を使って製作/);
});

test('one missing material is named before opening details and keeps exactly the existing actions',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();S.bag=[];syncInventory();S.equipment.weapon='glove'`);
 const recipe=`craftRecipeHTML(recipes.find(r=>r.id==='reinforced'),'list')`;
 let html=run(recipe);
 assert.match(unfolded(html),/data-craft-missing-link onclick="showMaterialSource\('scissors','reinforced',true\)"[^>]*>不足：ハサミ ×1/);
 assert.match(html,/<summary>詳細<\/summary>/);
 assert.doesNotMatch(html,/data-request-craft=/);
 assert.match(html,/showMaterialSource\('scissors','reinforced'\)/);
 run("receive('scissors',1)");html=run(recipe);
 assert.doesNotMatch(html,/data-craft-missing-link/);
 assert.match(html,/data-request-craft="reinforced"[^>]*>🔧 装備中の.*を使って製作/);
 run("S.bag=[];syncInventory();S.equipment.weapon='glove'");
 const partial=run(`craftRecipeHTML({...recipes.find(r=>r.id==='reinforced'),need:{glove:3}},'list')`);
 assert.match(unfolded(partial),/data-craft-missing-link[^>]*>不足：グローブ ×2/);
});

test('bag comparison returns to the same exact stack and does not target a replacement',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();S.place='山岳区画';S.bag=[{id:'ration',count:1},{id:'practice_bow',count:1,ammo:2},{id:'practice_bow',count:1,ammo:4}];syncInventory();
 let bagFocusChecks=[];document.querySelector=sel=>sel.includes('data-bag-compare-return')?{scrollIntoView(){bagFocusChecks.push('scrolled:'+sel)},focus(){bagFocusChecks.push('focused:'+sel)}}:null;
 showItemStack(2,'gear');`);
 assert.equal(run("$('bagCompareHeaderReturn').hidden"),false);
 assert.match(run("$('modalBody').innerHTML"),/装備する/);
 assert.doesNotMatch(run("$('modalBody').innerHTML"),/所持品へ戻る/);
 assert.equal(run('returnFromBagComparison()'),true);
 assert.match(run('bagFocusChecks.at(-1)'),/focused:.*data-bag-stack="2"/);
 assert.equal(run("$('bagCompareHeaderReturn').hidden"),true);
 assert.equal(run('returnFromBagComparison()'),false);
 run("showItemStack(1,true);S.bag.splice(1,1,{id:'practice_bow',count:1,ammo:2});syncInventory();bagFocusChecks=[];");
 assert.equal(run('returnFromBagComparison()'),true);
 assert.equal(run('bagFocusChecks.length'),0);
 run("showItemStack(1,'gear');S.locationVersion=(S.locationVersion||0)+1;");
 assert.equal(run('returnFromBagComparison()'),false);
 assert.equal(run('S.bag.length'),3);
});

test('single shortage opens the same sourcing view without any action, then returns to the current recipe view',()=>{
 const {run}=harness();run("startSelectedCharacter();S.bag=[];syncInventory();S.equipment.weapon='glove';selectRegularCraftTab('weapon','fist')");
 const snapshot=()=>run("JSON.stringify({hp:S.hp,st:S.st,bag:S.bag,equipment:S.equipment,statistics:S.matchStats,place:S.place})");
 const old=snapshot();
 run("showMaterialSource('scissors','reinforced',true)");
 assert.match(run("$('modalBody').innerHTML"),/元の製作画面へ戻る/);
 assert.match(run("$('modalBody').innerHTML"),/data-material-area/);
 assert.equal(snapshot(),old);
 run("returnFromMaterialSource()");
 assert.match(run("$('modalBody').innerHTML"),/data-normal-craft.*data-craft-missing-link/s);
 assert.equal(snapshot(),old);
 const many=run("craftRecipeHTML(recipes.find(r=>r.id==='iron_knuckle'),'list')");
 assert.doesNotMatch(many,/data-craft-missing-link/);
 assert.match(many,/不足素材 2種/);
});

test('after making the shortage, return focuses only the intended recipe’s actual craft action',()=>{
 const {run:r}=harness();
 r(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='森林区画';S.bag=[];syncInventory();S.equipment.weapon='wood_hammer';receive('iron',2);
 selectRegularCraftTab('weapon','hammer');showMaterialSource('steel','steel_hammer',true);openMaterialRecipe('steel');
 var spots=[],candidate=(q)=>({focus:()=>spots.push('focus:'+q),scrollIntoView:(v)=>spots.push('scroll:'+v.block)});
 document.querySelector=q=>q.includes('[data-recipe-id="steel_hammer"]')&&q.includes('[data-request-craft]')?candidate(q):null;
 var madeBefore=S.matchStats?.crafts||0;
 requestCraft('steel','');returnFromMaterialSource();`);
 assert.equal(r('S.inventory.steel'),1);
 assert.equal(r('S.equipment.weapon'),'wood_hammer');
 assert.equal(r('S.matchStats.crafts'),1);
 assert.equal(r('spots[0]'),'scroll:nearest');
 assert.match(r('spots[1]'),/focus:#modalBody \[data-recipe-id="steel_hammer"\].*data-request-craft/);
 assert.equal(r('focusReturnedCraftMaterial("unrelated_fake_recipe")'),false);
 r("requestCraft('steel_hammer',craftWornIds(craftWornInputs(recipes.find(x=>x.id==='steel_hammer'))))");
 assert.equal(r('S.inventory.steel_hammer'),1);assert.equal(r('S.matchStats.crafts'),2);
});
test('if material is still missing, its original button regains focus without scrolling',()=>{
 const {run:r}=harness();
 r(`startSelectedCharacter();var touched=[];
 document.querySelector=q=>q.includes('data-craft-missing-link')?{focus:()=>touched.push(q),scrollIntoView:()=>touched.push('scroll')}:null;`);
 assert.equal(r('focusReturnedCraftMaterial("steel_hammer")'),true);
 assert.match(r('touched[0]'),/steel_hammer.*data-craft-missing-link/);assert.equal(r('touched.length'),1);
});


function localMissingFixture(){
 const h=harness();h.run(`startSelectedCharacter();comActors.length=0;
 matchClock.section=2;matchClock.competitive=false;matchClock.sectionEndsAt=gameNow()+600000;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place=craftTargetSources('scissors').areas[0];S.enemy=false;S.busy=false;S.bag=[];S.equipment.weapon='glove';syncInventory();
 S.st=100;selectRegularCraftTab('weapon','fist');showMaterialSource('scissors','reinforced',true);`);
 return h.run;
}
test('missing material sheet starts the same paid search as the field, with no hidden item guarantee',()=>{
 const r=localMissingFixture(),base=localMissingFixture(),snapshot="JSON.stringify([S.place,S.hp,S.st,S.busy,S.bag,S.equipment,S.enemy,S.matchStats])";
 assert.match(r("$('modalBody').innerHTML"),/id="materialSourceLocalSearch" onclick="searchFromMaterialSource\(\d+\)">⌕ 現在地を探索/);
 assert.equal(r(snapshot),base(snapshot));
 r("var ticket=materialSourceReturn.searchTicket,stBefore=S.st,cost=searchStaminaCost(S);");
 assert.equal(r("searchFromMaterialSource(ticket)"),true);
 base("closeModal();primary()");
 assert.equal(r(snapshot),base(snapshot));
 assert.equal(r("S.st"),r("stBefore-cost"));
 assert.equal(r("searchFromMaterialSource(ticket)"),false);
 assert.equal(r(snapshot),base(snapshot));
});
test('stale, unsafe, already found and non-local source rows never search',()=>{
 for(const patch of [
  "S.enemy=true","S.busy=true","S.pendingFound={id:'wood'}","S.st=0","S.recoveryMode='hp'",
  "matchClock.nextBlocked=[S.place]","observedDryAreas.add(S.place)","receive('scissors',1)",
  "S.locationVersion=(S.locationVersion||0)+1","S.place='山岳区画'","S.injuryUntil=gameNow()+5000",
  "showMaterialSource('scissors','reinforced',true)","showBag()",
 ]){
  const r=localMissingFixture();
  r("var ticket=materialSourceReturn.searchTicket;"+patch);
  const before=r('JSON.stringify([S.place,S.st,S.hp,S.bag,S.matchStats])');
  assert.equal(r("searchFromMaterialSource(ticket)"),false,patch);
  assert.equal(r('JSON.stringify([S.place,S.st,S.hp,S.bag,S.matchStats])'),before,patch);
 }
});
test('one missing ingredient ready to craft opens its recipe without spending an action',()=>{
 const {run:r}=harness();
 r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='工業区画';S.bag=[];S.equipment.weapon='wood_hammer';syncInventory();receive('iron',2);
 selectRegularCraftTab('weapon','hammer');`);
 const state=()=>r('JSON.stringify([S.hp,S.st,S.bag,S.equipment,S.matchStats])');
 assert.match(r("$('modalBody').innerHTML"),/data-craft-missing-maker onclick="showMaterialSource\('steel','steel_hammer',true,true\)"/);
 const before=state();
 r("showMaterialSource('steel','steel_hammer',true,true)");
 assert.match(r("$('modalTitle').textContent"),/^🔧 .*の製作$/);
 assert.match(r("$('modalBody').innerHTML"),/data-request-craft="steel"/);assert.equal(state(),before);
 r("requestCraft('steel','')");
 assert.equal(r("$('modalTitle').textContent"),'🔧 製作','resumes original without a Back tap');
 assert.equal(r('S.inventory.steel'),1);
 assert.equal(r('S.equipment.weapon'),'wood_hammer');assert.equal(r('S.matchStats.crafts'),1);
 assert.match(r("craftRecipeHTML(recipes.find(x=>x.id==='steel_hammer'),'list')"),/data-request-craft="steel_hammer"[^>]*>🔧 装備中の/);
});
test('normal sourcing remains available and an unavailable material shortcut safely opens its sources',()=>{
 const {run:r}=harness();r(`startSelectedCharacter();S.bag=[];S.equipment.weapon='wood_hammer';syncInventory();
 receive('iron',2);showCraft('weapon','hammer');showMaterialSource('steel','steel_hammer');`);
 assert.match(r("$('modalTitle').textContent"),/^🔎 .*の入手方法$/);
 r("returnFromMaterialSource();S.bag=[];syncInventory();showMaterialSource('steel','steel_hammer',true,true)");
 assert.match(r("$('modalTitle').textContent"),/^🔎 .*の入手方法$/);
 assert.equal(r('S.matchStats?.crafts||0'),0);
});

test('carried gear comparison preserves its bag return through one-action derived crafting',()=>{
 const {run:r}=harness();
 r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='工業区画';S.bag=[{id:'wood_hammer',count:1},{id:'steel',count:1}];S.equipment={weapon:'practice_hammer'};syncInventory();showBag(true);showItemStack(0,'gear');`);
 const state=()=>r('JSON.stringify([S.hp,S.st,S.bag,S.equipment,S.matchStats])'),before=state();
 assert.match(r("$('modalBody').innerHTML"),/data-bag-detail-craft onclick="showBagDetailRecipes/);
 assert.equal(r("showBagDetailRecipes(0,'wood_hammer')"),true);assert.equal(state(),before);
 assert.equal(r("$('bagCompareHeaderReturn').hidden"),false);
 assert.match(r("$('modalBody').innerHTML"),/data-request-craft="steel_hammer"/);
 r("requestCraft('steel_hammer','')");
 assert.equal(r('S.matchStats.crafts'),1);assert.equal(r('S.inventory.steel_hammer'),1);
 assert.equal(r('S.equipment.weapon'),'practice_hammer');
 assert.equal(r("$('bagCompareHeaderReturn').hidden"),false);
 assert.equal(r('returnFromBagComparison()'),true);
 assert.match(r("$('modalTitle').textContent"),/^🎒 所持品/);
 assert.equal(r("$('gearBagHeaderReturn').hidden"),false);
 assert.equal(r('S.matchStats.crafts'),1);
});
test('bag-detail recipe button refuses a replaced copy and a stale location without doing work',()=>{
 for(const patch of ["S.bag[0]={...S.bag[0]};syncInventory()", "S.locationVersion=(S.locationVersion||0)+1","S.busy=true"]){
  const {run:r}=harness();
  r("startSelectedCharacter();S.place='工業区画';S.bag=[{id:'wood_hammer',count:1},{id:'steel',count:1}];syncInventory();showBag(true);showItemStack(0,'gear');"+patch);
  assert.equal(r("showBagDetailRecipes(0,'wood_hammer')"),false,patch);assert.equal(r('S.matchStats?.crafts||0'),0);
 }
});

test('equipping from the gear bag stays in that bag for a second item; regular bag still closes',()=>{
 for(const gear of [true,false]){
  const {run:r}=harness();r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
  S.place='工業区画';S.hp=120;S.st=90;S.equipment={weapon:'practice_hammer'};S.bag=[{id:'wood_hammer',count:1},{id:'cloth',count:1}];syncInventory();showBag(${gear});`);
  assert.match(r("$('modalBody').innerHTML"),gear?/equipFromGearBag\('wood_hammer',0\)/:/onclick="equip\('wood_hammer',0\)/);
  r(gear?"equipFromGearBag('wood_hammer',0)":"equip('wood_hammer',0)");
  assert.equal(r('S.equipment.weapon'),'wood_hammer');assert.equal(r('S.inventory.practice_hammer'),1);
  assert.equal(r('S.hp'),120);assert.equal(r('S.st'),90);
  assert.equal(r("$('back').classList.contains('on')"),gear);
  if(gear){assert.equal(r("$('gearBagHeaderReturn').hidden"),false);assert.match(r("$('modalBody').innerHTML"),/equipFromGearBag\('practice_hammer'/);}
 }
});
test('gear bag equip refuses outside its originating screen or during other actions',()=>{
 for(const patch of ['showBag(false)','closeModal()','S.enemy=true','S.corpseVisit={id:"qa"}','S.busy=true']){
  const {run:r}=harness();r(`startSelectedCharacter();S.place='工業区画';S.equipment={weapon:'practice_hammer'};S.bag=[{id:'wood_hammer',count:1}];syncInventory();showBag(true);`+patch);
  r("equipFromGearBag('wood_hammer',0)");assert.equal(r('S.equipment.weapon'),'practice_hammer',patch);
 }
});

test('equip from a gear bag comparison continues to the gear bag, ordinary bag comparison still closes',()=>{
 for(const gear of [true,false]){
  const {run:r}=harness();r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
   S.place='工業区画';S.hp=120;S.st=90;S.bag=[{id:'wood_hammer',count:1},{id:'wood_sword',count:1}];
   S.equipment={weapon:'practice_hammer'};syncInventory();showBag(${gear});showItemStack(0,${gear?"'gear'":"true"});`);
  assert.match(r("$('modalBody').innerHTML"),gear?/equipFromGearComparison\('wood_hammer',0\)/:/onclick="equip\('wood_hammer',0\)/);
  r(gear?"equipFromGearComparison('wood_hammer',0)":"equip('wood_hammer',0)");
  assert.equal(r('S.equipment.weapon'),'wood_hammer');assert.equal(r('S.inventory.practice_hammer'),1);
  assert(r('S.hp===120&&S.st===90&&!(S.matchStats?.crafts)'));
  assert.equal(r("$('back').classList.contains('on')"),gear);
  if(gear){
   assert.equal(r("$('bagCompareHeaderReturn').hidden"),true);
   assert.equal(r("$('gearBagHeaderReturn').hidden"),false);
   assert.match(r("$('modalBody').innerHTML"),/equipFromGearBag\('wood_sword'/);
  }
 }
});
test('a stale compared item, changed region or combat cannot use the gear compare shortcut',()=>{
 for(const patch of ["S.bag[0]={...S.bag[0]}","S.locationVersion=(S.locationVersion||0)+1","S.enemy=true","S.busy=true","showBag(true)"]){
  const {run:r}=harness();r(`startSelectedCharacter();S.place='工業区画';
   S.bag=[{id:'wood_hammer',count:1}];S.equipment={weapon:'practice_hammer'};syncInventory();showBag(true);showItemStack(0,'gear');`+patch);
  assert.equal(r("equipFromGearComparison('wood_hammer',0)"),false,patch);
  assert.equal(r('S.equipment.weapon'),'practice_hammer');
 }
});

test('equipment only lays out occupied gear cards; empty slot names stay available on demand',()=>{
 const {run}=harness(),body=()=>run("$('modalBody').innerHTML");
 run("startSelectedCharacter();S.equipment={};showEquipment()");
 assert.match(body(),/data-equip-bag/);
 assert.match(body(),/data-empty-equipment><summary>空き枠 6/);
 assert.doesNotMatch(body(),/bp-equip-grid|bp-equip-card/);
 run("S.equipment.weapon='wood_hammer';showEquipment()");
 assert.equal((body().match(/class="bp-equip-card"/g)||[]).length,1);
 assert.match(body(),/data-equip-craft="weapon"/);
 assert.match(body(),/data-empty-equipment><summary>空き枠 5/);
 assert.doesNotMatch(unfolded(body()),/未装備/);
});

test('a uniquely ready worn upgrade is crafted from the equipment overview in exactly one paid action',()=>{
 const {run:r}=harness();r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='工業区画';S.equipment={weapon:'wood_hammer'};S.bag=[{id:'steel',count:1}];syncInventory();showEquipment();`);
 assert.match(r("$('modalBody').innerHTML"),/data-equip-direct-craft="weapon"[^>]*装備中の[^"]+を使って[^"]+を製作/);
 assert.equal(r("craftDirectWornUpgrade(quickWornCraftScreen?.ticket,'weapon','wood_hammer','steel_hammer')"),true);
 assert.equal(r('S.matchStats.crafts'),1);
 assert.equal(r('S.inventory.steel_hammer'),1);
 assert.equal(r('S.inventory.steel||0'),0);
 assert.equal(r('!!S.equipment.weapon'),false);
 assert.match(r("$('modalBody').innerHTML"),/data-craft-equip/);
 assert.equal(r("craftDirectWornUpgrade(quickWornCraftScreen?.ticket,'weapon','wood_hammer','steel_hammer')"),false);
 assert.equal(r('S.matchStats.crafts'),1);
});
test('a ready-looking upgrade cannot consume changed ingredients, bag copies, or other worn gear silently',()=>{
 for(const patch of ["S.bag=[];syncInventory()","receive('wood_hammer',1)","S.enemy=true","closeModal()","S.equipment.weapon='wood_sword'"]){
  const {run:r}=harness();r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
  S.place='工業区画';S.bag=[{id:'steel',count:1}];S.equipment={weapon:'wood_hammer'};syncInventory();showEquipment();`+patch);
  const before=r('JSON.stringify([S.bag,S.equipment,S.hp,S.st])');
  assert.equal(r("craftDirectWornUpgrade(quickWornCraftScreen?.ticket,'weapon','wood_hammer','steel_hammer')"),false,patch);
  assert.equal(r('JSON.stringify([S.bag,S.equipment,S.hp,S.st])'),before);
 }
});

test('from equipped-item details the same ready upgrade takes one craft press, not a recipe visit',()=>{
 const {run:r}=harness();
 r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='工業区画';S.equipment={weapon:'wood_hammer'};S.bag=[{id:'steel',count:1}];syncInventory();showEquippedDetail('weapon','wood_hammer');`);
 assert.match(r("$('modalBody').innerHTML"),/data-equip-direct-craft="weapon"[^>]*craftDirectWornUpgrade\(\d+,'weapon','wood_hammer','steel_hammer',true\)/);
 assert.equal(r("craftDirectWornUpgrade(quickWornCraftScreen?.ticket,'weapon','wood_hammer','steel_hammer')"),false);
 assert.equal(r('S.matchStats?.crafts||0'),0);
 assert.equal(r("craftDirectWornUpgrade(quickWornCraftScreen?.ticket,'weapon','wood_hammer','steel_hammer',true)"),true);
 assert.equal(r('S.matchStats.crafts'),1);
 assert.equal(r('S.inventory.steel_hammer'),1);
 assert.equal(r('S.inventory.steel||0'),0);
 assert.match(r("$('modalBody').innerHTML"),/data-craft-equip/);
 assert.equal(r("craftDirectWornUpgrade(quickWornCraftScreen?.ticket,'weapon','wood_hammer','steel_hammer',true)"),false);
 assert.equal(r('S.matchStats.crafts'),1);
});

test('equipped-item details revert to recipe browsing if the direct craft becomes unsafe or stale',()=>{
 for(const patch of ["S.bag=[];syncInventory()","receive('wood_hammer',1)","S.enemy=true","closeModal()","S.equipment.weapon='wood_sword'"]){
  const {run:r}=harness();
  r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
  S.place='工業区画';S.equipment={weapon:'wood_hammer'};S.bag=[{id:'steel',count:1}];syncInventory();showEquippedDetail('weapon','wood_hammer');`+patch);
  const before=r('JSON.stringify([S.bag,S.equipment,S.hp,S.st])');
  assert.equal(r("craftDirectWornUpgrade(quickWornCraftScreen?.ticket,'weapon','wood_hammer','steel_hammer',true)"),false,patch);
  assert.equal(r('JSON.stringify([S.bag,S.equipment,S.hp,S.st])'),before);
  assert.equal(r('S.matchStats?.crafts||0'),0);
 }
});

test('comparison can directly build a uniquely ready carried upgrade without removing worn gear',()=>{
 const {run:r}=harness();
 r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='工業区画';S.equipment={weapon:'wood_hammer'};S.bag=[{id:'wood_hammer',count:1},{id:'steel',count:1}];syncInventory();showItemStack(0,'gear');`);
 assert.match(r("$('modalBody').innerHTML"),/data-bag-direct-craft[^>]*craftDirectCarriedUpgrade\(0,'wood_hammer','steel_hammer'\)/);
 assert.equal(r("craftDirectCarriedUpgrade(0,'wood_hammer','steel_hammer')"),true);
 assert.equal(r('S.matchStats.crafts'),1);assert.equal(r('S.equipment.weapon'),'wood_hammer');
 assert.equal(r('S.inventory.steel||0'),0);assert.equal(r('S.inventory.steel_hammer'),1);
 assert.match(r("$('modalBody').innerHTML"),/data-craft-equip/);
 assert.equal(r("craftDirectCarriedUpgrade(0,'wood_hammer','steel_hammer')"),false);
 assert.equal(r('S.matchStats.crafts'),1);
 assert(r('returnFromBagComparison()'));
 assert.match(r("$('modalTitle').textContent"),/所持品/);
});
test('carried shortcut neither selects a duplicate instance nor survives a stale or unsafe comparison',()=>{
 for(const tweak of ['S.bag[0]={...S.bag[0]}',"receive('wood_hammer',1)","receive('wood_hammer',1);showItemStack(0,true)","S.bag.pop();syncInventory()","S.enemy=true","closeModal()"]){
  const {run:r}=harness();
  r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
  S.place='工業区画';S.equipment={weapon:'wood_sword'};S.bag=[{id:'wood_hammer',count:1},{id:'steel',count:1}];syncInventory();showItemStack(0,true);`+tweak);
  const before=r('JSON.stringify([S.bag,S.equipment,S.hp,S.st])');
  assert.equal(r("craftDirectCarriedUpgrade(0,'wood_hammer','steel_hammer')"),false,tweak);
  assert.equal(r('JSON.stringify([S.bag,S.equipment,S.hp,S.st])'),before);
  assert.equal(r('S.matchStats?.crafts||0'),0);
 }
});

test('two genuinely ready worn upgrades expose separate one-press results without consuming the other material',()=>{
 for(const [target,used,kept] of [['cloth_hat','cloth','feather'],['feather_hat','feather','cloth']]){
  const {run:r}=harness();
  r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
    S.place='工業区画';S.equipment={head:'hat'};S.bag=[{id:'cloth',count:1},{id:'feather',count:1}];syncInventory();showEquipment();`);
  assert.equal((r("$('modalBody').innerHTML").match(/data-equip-direct-craft="head"/g)||[]).length,2);
  assert.equal(r(`craftDirectWornUpgrade(quickWornCraftScreen?.ticket,'head','hat','${target}')`),true);
  assert.equal(r('S.matchStats.crafts'),1);
  assert.equal(r(`S.inventory['${target}']`),1);
  assert.equal(r(`S.inventory['${used}']||0`),0);
  assert.equal(r(`S.inventory['${kept}']`),1);
  assert.equal(r('!!S.equipment.head'),false);
  assert.match(r("$('modalBody').innerHTML"),/data-craft-equip/);
 }
});
test('three ready worn outcomes remain in the recipe list; a gone option cannot be triggered',()=>{
 const {run:r}=harness();
 r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
  S.place='工業区画';S.equipment={legs:'boots'};S.bag=[{id:'fur',count:1},{id:'feather',count:1},{id:'fish_scale',count:1}];syncInventory();showEquipment();`);
 const body=()=>r("$('modalBody').innerHTML");
 assert.match(body(),/data-equip-craft="legs"/);
 assert.doesNotMatch(body(),/data-equip-direct-craft="legs"/);
 assert.equal(r("craftDirectWornUpgrade(quickWornCraftScreen?.ticket,'legs','boots','fur_boots')"),false);
 assert.equal(r("S.matchStats?.crafts||0"),0);
 r("S.equipment={head:'hat'};S.bag=[{id:'cloth',count:1},{id:'feather',count:1}];syncInventory();showEquipment();takeFromBag('cloth',1);");
 assert.equal(r("craftDirectWornUpgrade(quickWornCraftScreen?.ticket,'head','hat','cloth_hat')"),false);
 assert.equal(r('S.equipment.head'),'hat');
 assert.equal(r('S.inventory.feather'),1);
});

test('two carried upgrade choices reach a 1-action craft without touching the worn copy',()=>{
 for(const [target,ingredient,other] of [['cloth_hat','cloth','feather'],['feather_hat','feather','cloth']]){
  const {run:r}=harness();r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
   S.place='工業区画';S.equipment={head:'hat'};S.bag=[{id:'hat',count:1},{id:'cloth',count:1},{id:'feather',count:1}];
   syncInventory();showBag(true);showItemStack(0,'gear');`);
  assert.match(r("$('modalBody').innerHTML"),/bp-carried-craft-pair/);
  assert.equal((r("$('modalBody').innerHTML").match(/data-bag-direct-craft/g)||[]).length,2);
  assert.equal(r(`craftDirectCarriedUpgrade(0,'hat','${target}')`),true);
  assert.equal(r('S.matchStats.crafts'),1);
  assert.equal(r("S.equipment.head"),'hat');
  assert.equal(r('S.inventory.hat||0'),0);
  assert.equal(r(`S.inventory['${ingredient}']||0`),0);
  assert.equal(r(`S.inventory['${other}']`),1);
  assert.equal(r(`S.inventory['${target}']`),1);
  assert.match(r("$('modalBody').innerHTML"),/data-craft-equip/);
 }
});
test('three ready carried options stay compact and a stale direct action does not consume equipment',()=>{
 const {run:r}=harness();r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
  S.place='工業区画';S.equipment={};S.bag=[{id:'boots',count:1},{id:'fur',count:1},{id:'feather',count:1},{id:'fish_scale',count:1}];syncInventory();showBag(true);showItemStack(0,'gear');`);
 assert.doesNotMatch(r("$('modalBody').innerHTML"),/data-bag-direct-craft/);
 assert.equal(r("craftDirectCarriedUpgrade(0,'boots','fur_boots')"),false);
 assert.equal(r('S.inventory.boots'),1);
 assert.equal(r('S.matchStats?.crafts||0'),0);
});

function craftedGoalFixture(){
 const {run:r}=harness();
 r(`startSelectedCharacter();matchClock.competitive=false;matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;matchClock.blocked=[];matchClock.nextBlocked=[];
   S.place='工業区画';S.busy=false;S.enemy=false;S.equipment.weapon='practice_hammer';S.bag=[{id:'wood_hammer',count:1},{id:'steel',count:1}];syncInventory();
   setCraftTarget('keraunos_hammer');requestCraft('steel_hammer','');
   var receipt=craftedEquipOffer,craftCount=S.matchStats.crafts;`);
 assert(r('receipt&&receipt.entry.id==="steel_hammer"&&S.craftTarget==="keraunos_hammer"&&S.equipment.weapon==="practice_hammer"'));
 return r;
}
test('a real intermediate weapon craft keeps its one-tap equip receipt after a render and a closure announcement',()=>{
 const r=craftedGoalFixture();
 assert.equal(r('craftCount'),1);
 r("renderCraftTarget();matchClock.nextBlocked=['海岸区画'];renderCraftTarget();");
 assert(r("craftedEquipOffer===receipt"));
 assert.match(r("$('craftTargetContent').innerHTML"),/data-craft-equip/);
 r('equipCraftedGear(receipt.ticket)');
 assert(r('S.equipment.weapon==="steel_hammer"&&S.inventory.practice_hammer===1&&!S.inventory.steel_hammer&&S.matchStats.crafts===craftCount'));
});
test('an expired receipt cannot equip a same-name replacement or survive moving to another area',()=>{
 for(const mutate of ["S.bag=S.bag.map(x=>({...x}));syncInventory()","S.actionToken=(S.actionToken||0)+1","S.place='森林区画'","S.craftTarget='bone_crusher'","S.locationVersion=(S.locationVersion||0)+1"]){
  const r=craftedGoalFixture();
  r(mutate+";renderCraftTarget();equipCraftedGear(receipt.ticket);");
  assert(r('S.equipment.weapon==="practice_hammer"&&S.inventory.steel_hammer===1&&S.matchStats.crafts===craftCount'),mutate);
 }
});

test('a ready worn upgrade still leaves unavailable branches one tap away from the equipment detail',()=>{
 const {run:r}=harness(),body=()=>r("$('modalBody').innerHTML");
 r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 matchClock.blocked=[];S.place='工業区画';S.equipment={head:'hat'};S.bag=[{id:'cloth',count:1}];syncInventory();showEquipment();`);
 assert.match(body(),/data-equip-direct-craft="head"/);assert.doesNotMatch(body(),/data-worn-branches/);
 r("showEquippedDetail('head','hat')");
 assert.match(body(),/data-equip-direct-craft="head"/);assert.match(body(),/data-worn-branches="head"/);
 const before=r('JSON.stringify([S.bag,S.equipment,S.hp,S.st,S.matchStats])');
 assert.equal(r("showWornBranches('head','hat')"),true);
 assert.match(body(),/data-recipe-id="cloth_hat"/);assert.match(body(),/data-recipe-id="feather_hat"/);
 assert.equal(r('JSON.stringify([S.bag,S.equipment,S.hp,S.st,S.matchStats])'),before);
 assert.equal(r("showWornBranches('head','hat')"),false,'stale details button cannot reopen elsewhere');
 r("showEquippedDetail('head','hat');S.equipment.head='cloth_hat';");
 assert.equal(r("showWornBranches('head','hat')"),false);
 r("S.equipment.head='hat';receive('feather',1);showEquippedDetail('head','hat')");
 assert.doesNotMatch(body(),/data-worn-branches/,'both recipes already have direct controls');
 assert.equal(r("craftDirectWornUpgrade(quickWornCraftScreen?.ticket,'head','hat','cloth_hat',true)"),true);
 assert.equal(r('S.matchStats.crafts'),1);assert.equal(r('S.inventory.feather'),1);
});

test('quick component return reveals a ready worn-gear recipe without spending another action',()=>{
 for(const mode of ['derived','lost-parent','manual','moved']){
  const {run:r}=harness();
  r("startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;matchClock.blocked=[];S.place='工業区画';S.bag=[];S.equipment.weapon='wood_hammer';syncInventory();receive('iron',2);showRecipesFor('wood_hammer',true);");
  assert.match(r("$('modalBody').innerHTML"),/data-craft-missing-maker/);
  r("showMaterialSource('steel','steel_hammer',"+(mode==='manual'?'false,false':'true,true')+")");
  if(mode==='manual')r("openMaterialRecipe('steel')");
  if(mode==='lost-parent')r("S.equipment.weapon='practice_hammer'");
  if(mode==='moved')r("S.locationVersion=(S.locationVersion||0)+1");
  r("requestCraft('steel','')");
  assert.equal(r("S.inventory.steel"),1);
  assert.equal(r("S.matchStats.crafts"),1);
  assert.equal(r("S.inventory.steel_hammer||0"),0);
  if(mode==='derived'){
   assert.equal(r("$('modalTitle').textContent"),'🔧 ウッドハンマーから製作');
   assert.equal(r('S.equipment.weapon'),'wood_hammer');
   assert.match(r("$('modalBody').innerHTML"),/data-request-craft="steel_hammer"[^>]*>🔧 装備中の.*を使って製作/);
   assert.equal(r('materialSourceReturn'),null);
  }else assert.match(r("$('modalTitle').textContent"),/^🔧 .*の製作$/);
 }
});

test('the worn bow always has both ready crafts in reach and shows a third action only when reload can run',()=>{
 for(const state of ['dry','full','ready']){
  const {run:r}=harness(),body=()=>r("$('modalBody').innerHTML");
  r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
    S.place='工業区画';S.equipment={weapon:'mighty_bow'};S.equipmentAmmo={weapon:${state==='full'?'weaponCapacity("mighty_bow",S)':0}};
    S.bag=[{id:'strong_bow',count:1,ammo:0},{id:'optical_sight',count:1}];syncInventory();
    if(${state!=='dry'})receive('arrows',3);showEquipment();`);
  const html=body();
  if(state==='ready'){
   assert.match(html,/data-equip-three/);assert.match(html,/data-equip-reload[^>]*>装填 <small aria-hidden="true">0→3/);
   assert.equal((html.match(/data-equip-direct-craft="weapon"/g)||[]).length,2);
   for(const pick of [...html.matchAll(/craftDirectWornUpgrade\(\d+,'weapon','mighty_bow','([^']+)'\)/g)].map(m=>m[1])){
    const h=harness(),run=h.run;
    run("startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;S.place='工業区画';S.equipment={weapon:'mighty_bow'};S.equipmentAmmo={weapon:0};S.bag=[{id:'strong_bow',count:1},{id:'optical_sight',count:1},{id:'arrows',count:3}];syncInventory();showEquipment()");
    assert.equal(run("craftDirectWornUpgrade(quickWornCraftScreen?.ticket,'weapon','mighty_bow','"+pick+"')"),true);
    assert.equal(run("S.inventory['"+pick+"']"),1);
    assert.equal(run('S.matchStats.crafts'),1);
    assert.equal(run('S.matchStats.reloads||0'),0);
   }
   r("reloadFromEquipment(quickWornCraftScreen.ticket)");
   assert.equal(r('S.equipmentAmmo.weapon'),3);
   assert.equal(r('S.matchStats.reloads'),1);assert.equal(r('S.matchStats.crafts||0'),0);
   assert.equal(r('S.equipment.weapon'),'mighty_bow');
   assert.doesNotMatch(body(),/data-equip-three/);
   continue;
  }
  assert.equal((html.match(/data-equip-direct-craft="weapon"/g)||[]).length,2);
  assert.doesNotMatch(html,/data-equip-reload/);
  r("showEquippedDetail('weapon','mighty_bow')");assert.match(body(),/data-equip-reload[^>]*disabled/);
  r("showEquipment()");const before=r('JSON.stringify([S.hp,S.st,matchClock.sectionEndsAt])');
  assert.equal(r("craftDirectWornUpgrade(quickWornCraftScreen?.ticket,'weapon','mighty_bow','unerring_bow')"),true);
  assert.equal(r('S.matchStats.crafts'),1);assert.equal(r('S.matchStats.reloads||0'),0);
  assert(r('S.inventory.unerring_bow===1&&S.inventory.strong_bow===1&&!S.equipment.weapon'));
  assert.equal(r('JSON.stringify([S.hp,S.st,matchClock.sectionEndsAt])'),before);
  assert.match(body(),/data-craft-equip/);
 }
});

function gearBagQuickScene(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='工業区画';S.equipment={weapon:'wood_hammer'};S.bag=[{id:'wood_hammer',count:1},{id:'steel',count:1}];
 syncInventory();showBag(true);`);
 return run;
}
test('gear bag offers a unique carried upgrade without opening comparison or equipping the result',()=>{
 const r=gearBagQuickScene(),body=()=>r("$('modalBody').innerHTML");
 assert.match(body(),/bp-bag-name-detail[^>]*data-bag-compare-return/);
 assert.match(body(),/data-bag-quick-upgrade[^>]*craftDirectBagUpgrade\(\d+,0,'wood_hammer','steel_hammer'\)/);
 assert.doesNotMatch(body(),/>比較<\/button>/);
 const first=r('quickBagCraftScreen.ticket');
 assert.equal(r(`craftDirectBagUpgrade(${first},0,'wood_hammer','steel_hammer')`),true);
 assert.equal(r('S.matchStats.crafts'),1);
 assert.equal(r('S.equipment.weapon'),'wood_hammer');
 assert.equal(r('S.inventory.wood_hammer||0'),0);
 assert.equal(r('S.inventory.steel||0'),0);assert.equal(r('S.inventory.steel_hammer'),1);
 assert.match(body(),/data-craft-equip/);
 assert.equal(r(`craftDirectBagUpgrade(${first},0,'wood_hammer','steel_hammer')`),false);
 assert.equal(r('S.matchStats.crafts'),1);
 assert(r('returnFromBagComparison()'));
 assert.match(r("$('modalTitle').textContent"),/所持品/);
});
test('gear bag upgrade checks the exact open snapshot, candidate, and live inputs',()=>{
 for(const tweak of ['showBag(true)','S.bag[0]={...S.bag[0]}','S.bag.reverse()', 'S.actionToken++',
   "takeFromBag('steel',1)",'S.enemy=true','showItemStack(0,"gear")','closeModal()']){
  const r=gearBagQuickScene(),ticket=r('quickBagCraftScreen.ticket');r(tweak);
  const before=r('JSON.stringify([S.bag,S.equipment,S.hp,S.st])');
  assert.equal(r(`craftDirectBagUpgrade(${ticket},0,'wood_hammer','steel_hammer')`),false,tweak);
  assert.equal(r('JSON.stringify([S.bag,S.equipment,S.hp,S.st])'),before,tweak);
  assert.equal(r('S.matchStats?.crafts||0'),0,tweak);
 }
 const r=gearBagQuickScene();r('showBag(false)');
 r("S.bag=[{id:'hat',count:1},{id:'hat',count:1},{id:'cloth',count:1},{id:'feather',count:1}];syncInventory();showBag(true)");
 assert.doesNotMatch(r("$('modalBody').innerHTML"),/data-bag-quick-upgrade/);
 assert.match(r("$('modalBody').innerHTML"),/class="bp-bag-name-detail"[^>]*data-armor-compare/);
});

test('ordinary bag exposes the same named one-tap upgrade without replacing the worn equipment',()=>{
 const r=gearBagQuickScene(),body=()=>r("$('modalBody').innerHTML");
 r('showBag(false)');
 const oldTicket=r('quickBagCraftScreen.ticket');
 assert.match(body(),/bp-bag-name-detail[^>]*data-bag-compare-return/);
 assert.match(body(),/data-bag-quick-upgrade[^>]*craftDirectBagUpgrade\(\d+,0,'wood_hammer','steel_hammer'\)/);
 assert(r("$('gearBagHeaderReturn').hidden"));
 r('showItemStack(0,true)');assert(r('returnFromBagComparison()'));
 assert(r('!quickBagCraftScreen.gearFirst'));
 assert.equal(r(`craftDirectBagUpgrade(${oldTicket},0,'wood_hammer','steel_hammer')`),false);
 const current=r('quickBagCraftScreen.ticket');
 const before=r('JSON.stringify([S.hp,S.st,matchClock.sectionEndsAt,S.equipment])');
 assert.equal(r(`craftDirectBagUpgrade(${current},0,'wood_hammer','steel_hammer')`),true);
 assert.equal(r('JSON.stringify([S.hp,S.st,matchClock.sectionEndsAt,S.equipment])'),before);
 assert(r('S.matchStats.crafts===1&&S.inventory.steel_hammer===1&&!S.inventory.wood_hammer&&!S.inventory.steel'));
 assert.match(body(),/data-craft-equip/);
 assert(r('returnFromBagComparison()'));
 assert(r("!quickBagCraftScreen.gearFirst&&$('gearBagHeaderReturn').hidden"));
});

function carriedBowPair(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
   S.place='工業区画';S.equipment={};S.bag=[{id:'mighty_bow',count:1},{id:'strong_bow',count:1},{id:'optical_sight',count:1}];syncInventory();showBag(true)`);
 return run;
}
test('two carried bow recipes are directly selectable and share no second craft action',()=>{
 const first=carriedBowPair(),html=first("$('modalBody').innerHTML");
 const picks=[...html.matchAll(/craftDirectBagUpgrade\(\d+,0,'mighty_bow','([^']+)'\)/g)].map(x=>x[1]);
 assert.equal(new Set(picks).size,2);
 assert.match(html,/class="bp-bag-actions bp-bag-craft-pair"/);
 for(const id of picks){
  const r=carriedBowPair(),ticket=r('quickBagCraftScreen.ticket');
  const time=r('JSON.stringify([S.hp,S.st,matchClock.sectionEndsAt])');
  assert.equal(r(`craftDirectBagUpgrade(${ticket},0,'mighty_bow','${id}')`),true,id);
  assert.equal(r('S.matchStats.crafts'),1);
  assert.equal(r(`S.inventory.${id}`),1);
  assert.equal(r('S.inventory.mighty_bow||0'),0);assert.equal(r('S.equipment.weapon'),undefined);
  assert.equal(r('JSON.stringify([S.hp,S.st,matchClock.sectionEndsAt])'),time);
  assert.equal(r(`craftDirectBagUpgrade(${ticket},0,'mighty_bow','${id}')`),false);
  assert.equal(r('S.matchStats.crafts'),1);
 }
 const r=carriedBowPair(),ticket=r('quickBagCraftScreen.ticket');
 r("takeFromBag('optical_sight',1)");
 assert.equal(r(`craftDirectBagUpgrade(${ticket},0,'mighty_bow','unerring_bow')`),false);
 assert.equal(r('S.matchStats?.crafts||0'),0);
});

test('new worn gear panels start at the available actions, without resetting a same-panel update',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;matchClock.blocked=[];S.place='工業区画';S.equipment.weapon='wood_hammer';S.bag=[{id:'steel',count:1}];syncInventory();showEquipment();
 var panel={scrollTop:96};document.querySelector=sel=>sel==='.modal'?panel:null;`);
 run("showEquippedDetail('weapon','wood_hammer')");
 assert.equal(run('panel.scrollTop'),0);
 assert.match(run("$('modalBody').innerHTML"),/data-equip-direct-craft="weapon"/);
 run("panel.scrollTop=73;showEquippedDetail('weapon','wood_hammer')");
 assert.equal(run('panel.scrollTop'),73);
 run("showRecipesFor('wood_hammer',true)");
 assert.equal(run('panel.scrollTop'),0);
 run("panel.scrollTop=81;returnToEquipmentHeader()");
 assert.equal(run('panel.scrollTop'),0);
 run("panel.scrollTop=55;showEquipment()");
 assert.equal(run('panel.scrollTop'),55);
 run("closeModal();showEquipment()");
 assert.equal(run('panel.scrollTop'),0);
 assert.equal(run("S.inventory.steel"),1);
 assert.equal(run("S.equipment.weapon"),'wood_hammer');
 assert.match(run("$('modalBody').innerHTML"),/data-equip-bag/);
});

test('entering the bag starts at its first action; same-mode refresh keeps the scroll',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;S.place='工業区画';
 S.equipment={weapon:'wood_hammer'};S.bag=[{id:'steel',count:1},{id:'hat',count:1}];syncInventory();showEquipment();
 var bagPanel={scrollTop:94};document.querySelector=sel=>sel==='.modal'?bagPanel:null;
 var before=JSON.stringify([S.hp,S.st,S.actionToken,S.bag,S.equipment]);showBag(true)`);
 assert.equal(run('bagPanel.scrollTop'),0);
 assert.match(run("$('modalBody').innerHTML"),/data-bag-stack="1"[\s\S]*?data-bag-equip/);
 run("bagPanel.scrollTop=81;S.bag.push({id:'cloth',count:1});syncInventory();showBag(true)");
 assert.equal(run('bagPanel.scrollTop'),81);
 run("S.bag.pop();syncInventory();showBag(false)");
 assert.equal(run('bagPanel.scrollTop'),0);
 run("closeModal();bagPanel.scrollTop=70;showBag(false)");
 assert.equal(run('bagPanel.scrollTop'),0);
 assert.equal(run("JSON.stringify([S.hp,S.st,S.actionToken,S.bag,S.equipment])===before"),true);
});

test('a queued worn craft cannot spend another copy after re-opening the same title',()=>{
 for(const detail of [false,true]){
  const {run:r}=harness();
  r(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;matchClock.blocked=[];
  S.place='工業区画';S.equipment={weapon:'wood_hammer'};S.bag=[{id:'steel',count:1}];syncInventory();
  S.equipmentEffects={weapon:equipmentInstanceEffects('wood_hammer',{durability:8})};
  var showWorn=()=>${detail?"showEquippedDetail('weapon','wood_hammer')":"showEquipment()"};showWorn();var old=quickWornCraftScreen.ticket;
  S.equipmentEffects.weapon=equipmentInstanceEffects('wood_hammer',{durability:5});`);
  assert.equal(r(`craftDirectWornUpgrade(old,'weapon','wood_hammer','steel_hammer',${detail})`),false);
  r('showWorn()');
  assert.equal(r(`craftDirectWornUpgrade(old,'weapon','wood_hammer','steel_hammer',${detail})`),false);
  r('var current=quickWornCraftScreen.ticket;S.locationVersion=(S.locationVersion||0)+1');
  assert.equal(r(`craftDirectWornUpgrade(current,'weapon','wood_hammer','steel_hammer',${detail})`),false);
  assert.equal(r("S.inventory.steel"),1);
  assert.equal(r('S.matchStats?.crafts||0'),0);
  r('showWorn();current=quickWornCraftScreen.ticket');
  assert.equal(r(`craftDirectWornUpgrade(current,'weapon','wood_hammer','steel_hammer',${detail})`),true);
  assert.equal(r('S.matchStats.crafts'),1);
  assert.equal(r('S.inventory.steel_hammer'),1);
  assert.match(r("$('modalBody').innerHTML"),/data-craft-equip/);
 }
});

test('ordinary carried gear puts comparison on the name, alongside equip and drop in one lane',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
  S.place='工業区画';S.equipment={body:'archangel_robe'};S.bag=[{id:'mad_doctor_gown',count:1},{id:'practice_bow',count:1,ammo:2},{id:'ration',count:1}];
  syncInventory();`);
 for(const gear of [false,true]){
  run(`showBag(${gear})`);
  const html=run("$('modalBody').innerHTML");
  const rows=html.split('data-bag-stack=');
  for(const [i,kind] of [[0,'armor'],[1,'weapon']]){
   const row=rows.find(r=>r.startsWith('"'+i+'"'));
   assert.match(row,new RegExp('class="bp-bag-name-detail"[^>]*data-'+kind+'-compare'));
   assert.match(row,/class="bp-bag-actions"[^>]*><button data-bag-equip[^>]*>装備<\/button><button [^>]*data-bag-drop/);
   assert.doesNotMatch(row,/>比較<\/button>|data-bag-quick-upgrade/);
   assert.equal((row.match(/data-bag-compare-return/g)||[]).length,1);
  }
  assert.match(rows.find(r=>r.startsWith('"1"')),/bp-bag-condition.*2\//s);
  assert.doesNotMatch(rows.find(r=>r.startsWith('"2"')),/bp-bag-name-detail|data-bag-equip/);
  const original=run('JSON.stringify([S.bag,S.equipment,S.matchStats,S.hp,S.st])');
  run(`showItemStack(0,${gear?"'gear'":"true"})`);
  assert.match(run("$('modalBody').innerHTML"),/装備比較/);
  assert.equal(run('returnFromBagComparison()'),true);
  assert.equal(run('JSON.stringify([S.bag,S.equipment,S.matchStats,S.hp,S.st])'),original);
 }
});

test('worn detail keeps a single return in the header; returning focuses the source card and performs no action',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;matchClock.blocked=[];
  S.place='工業区画';S.equipment={weapon:'wood_hammer'};S.bag=[{id:'steel',count:1}];syncInventory();showEquipment();
  var returned=[];var sourceTile={scrollIntoView:o=>returned.push(o.block),focus:o=>returned.push(o.preventScroll)};
  document.querySelector=sel=>sel==='[data-equip-detail="weapon"]'?sourceTile:null;
  var unchanged=JSON.stringify([S.equipment,S.bag,S.actionToken,S.hp,S.st,matchClock.sectionEndsAt,S.matchStats]);
  showEquippedDetail('weapon','wood_hammer')`);
 assert.equal(run("$('gearBagHeaderReturn').hidden"),false);
 assert.doesNotMatch(run("$('modalBody').innerHTML"),/装備欄へ<\/button>/);
 assert.match(run("$('modalBody').innerHTML"),/data-equip-direct-craft="weapon".*外す/s);
 assert.equal(run('returnToEquipmentHeader()'),true);
 assert.equal(run("$('modalTitle').textContent"),'🛡️ 装備・熟練度');
 assert.equal(run('JSON.stringify(returned)'),'["nearest",true]');
 assert.equal(run('JSON.stringify([S.equipment,S.bag,S.actionToken,S.hp,S.st,matchClock.sectionEndsAt,S.matchStats])'),run('unchanged'));
 assert.equal(run('returnToEquipmentHeader()'),false);
 run("showEquippedDetail('weapon','wood_hammer');S.locationVersion=(S.locationVersion||0)+1");
 assert.equal(run('returnToEquipmentHeader()'),false);
});

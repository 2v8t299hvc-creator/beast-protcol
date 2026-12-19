const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
const fixture=()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=1;matchClock.sectionEndsAt=gameNow()+900000;matchClock.competitive=false;matchClock.nextBlocked=[];
 S.place='山岳区画';comActors.length=0;
 S.bag=[{id:'practice_bow',count:1,ammo:3,effects:{id:'practice_bow',wearAttacks:34,durability:4}},
    ...['water','cloth','stone','egg','wire'].map(id=>({id,count:1}))];syncInventory();
 var initialBag=JSON.stringify(S.bag),a=regionObjects[S.place].find(x=>x.id==='wood'),b=regionObjects[S.place].find(x=>x.id==='feather');
 pushStock(a);paySearchCost(S,gameNow());recordExploration(S,gameNow());
 addFound(a);S.discoveryQueue=[b];showDiscovery();var token=discoveryChoiceToken(a);`);
 return {run,eq:(s,v)=>assert.equal(run(s),v,s)};
};
test('swap after a discovery without another search; conserve the exact item and continue the queue',()=>{
 const {run,eq}=fixture(),list=run("$('modalBody').innerHTML");
 assert.match(list,/<div class="bp-discovery-actions"><button[^>]*class="bp-discovery-take" data-discovery-exchange[^>]*>持ち物と入れ替える/);
 assert.doesNotMatch(list,/decideDiscoveredItem\(\d+,true\)/);
 assert.doesNotMatch(list,/バッグに空きがありません/);
 run('openDiscoveryExchange(token);var first=discoveryExchange.ticket, stamina=S.st, ticks=S.ticks;');
 assert.match(run("$('modalBody').innerHTML"),/練習用の弓.*〔3\/20〕.*耐久4/);
 run('showDiscovery();confirmDiscoveryExchange(first,0)');
 eq('JSON.stringify(S.bag)',run('initialBag'));eq('S.pendingFound===a',true);
 run(`openDiscoveryExchange(token);var second=discoveryExchange.ticket;confirmDiscoveryExchange(second,0);confirmDiscoveryExchange(second,0);`);
 eq("S.inventory.wood",run('a.count'));eq("S.inventory.practice_bow||0",0);eq("S.bag.length",6);eq("a.taken",true);
 eq("S.pendingFound===b",true);eq("S.discoveryQueue.length",0);eq('S.ticks',run('ticks'));eq('S.st',run('stamina'));
 eq("S.found[0].ammo",3);eq("S.found[0].effects.durability",4);eq("S.found[0].effects.wearAttacks",34);
 eq("regionObjects[S.place].filter(x=>x.uid===S.found[0].uid).length",1);
});
test('stale slot, changed location, and active combat cannot use a retained exchange choice',()=>{
 const {run,eq}=fixture();
 run(`openDiscoveryExchange(token);var t=discoveryExchange.ticket;
 S.bag[0]={id:'fur',count:1};syncInventory();confirmDiscoveryExchange(t,0);`);
 eq("S.inventory.fur",1);eq("S.pendingFound===a",true);
 run("S.enemy=true;confirmDiscoveryExchange(t,1)");eq("S.inventory.cloth",1);
 run("S.enemy=false;S.place='森林区画';confirmDiscoveryExchange(t,1)");eq("S.inventory.cloth",1);
});
test('exchanging is unavailable if removing one item still cannot fit the stack',()=>{
 const {run,eq}=fixture();
 run(`S.pendingFound={id:'arrows',count:AMMO_LIMITS.arrows+1,area:S.place};S.discoveryQueue=[];showDiscovery();
 openDiscoveryExchange(discoveryChoiceToken(S.pendingFound));`);
 eq('discoveryExchange',null);eq("S.bag.length",6);assert.doesNotMatch(run("$('modalBody').innerHTML"),/持ち物と入れ替える/);
 const blocked=run("$('modalBody').innerHTML");
 assert.match(blocked,/data-discovery-blocked disabled>弾薬の所持上限<\/button>/);
 assert.doesNotMatch(blocked,/✓ 取得|bp-discovery-warning|onclick="decideDiscoveredItem\(\d+,true\)"/);
 assert.match(blocked,/保留/);
 const original=run('JSON.stringify([S.bag,S.st,S.ticks])');
 run('decideDiscoveredItem(discoveryChoiceToken(S.pendingFound),false)');
 eq('S.pendingFound',null);eq('JSON.stringify([S.bag,S.st,S.ticks])',original);

});

test('pinned craft preview distinguishes preserving cloth from trading it for missing scrap',()=>{
 const {run,eq}=fixture();
 run(`var obj={id:'scrap',count:1,area:S.place,uid:null};S.pendingFound=obj;S.discoveryQueue=[];
 S.craftTarget='simple_armguard';showDiscovery();var token=discoveryChoiceToken(obj),snap=JSON.stringify([S.bag,S.inventory,S.found,S.st,S.ticks]);
 openDiscoveryExchange(token);`);
 eq('JSON.stringify([S.bag,S.inventory,S.found,S.st,S.ticks])',run('snap'));
 const html=run("$('modalBody').innerHTML");
 assert.match(html,/製作目標：簡易アームガード/);
 assert.match(html,/水.*?不足減：ガラクタ −1.*?基礎素材が揃う/s);
 const cloth=[...html.matchAll(/<button[^>]+data-discovery-swap="2".*?<\/button>/gs)][0][0];
 assert.match(cloth,/不足素材が入れ替わる/);
 assert.doesNotMatch(cloth,/不足減：ガラクタ/);
 assert.match(html,/<details><summary>不足素材の内訳.*?布 ×1.*?不足減：ガラクタ −1.*?不足増：布 ＋1/s);
 assert.ok(html.indexOf('data-discovery-exchange-back')<html.indexOf('<details>'));
 assert.doesNotMatch(cloth,/基礎素材が揃う/);
 run('confirmDiscoveryExchange(discoveryExchange.ticket,1)');
 eq('S.inventory.cloth',1);eq('S.inventory.scrap',1);eq('S.craftTarget','simple_armguard');eq('canCraft(craftTargetPlan().recipe)',true);
 eq('S.inventory.simple_armguard||0',0);
});

test('equipped ingredients count and the preview distinguishes a completed goal from later fabrication',()=>{
 const {run,eq}=fixture();
 run(`a={id:'scrap',count:1};S.craftTarget='steel_armguard';S.equipment.arm='iron_armguard';
 S.bag[0]={id:'steel',count:1};syncInventory();var base=craftTargetPlan();`);
 eq("exchangeCraftPreview(a,1,base)",'');
 assert.match(run('exchangeCraftPreview(a,0,base)'),/不足増/);
 run(`a={id:'simple_armguard',count:1};S.craftTarget='simple_armguard';S.equipment.arm=null;syncInventory();base=craftTargetPlan();`);
 assert.equal(run('exchangeCraftPreview(a,1,base)'),'所持できる：簡易アームガード');
 run(`S.bag[0]={id:'simple_armguard',count:1};a={id:'egg',count:1};syncInventory();base=craftTargetPlan();`);
 assert.equal(run('exchangeCraftPreview(a,0,base)'),'製作目標そのものを手放します');
});

function foundGear(){
 const {run:r}=harness();
 r(`startSelectedCharacter();matchClock.section=3;matchClock.competitive=false;matchClock.sectionEndsAt=gameNow()+50000;
  S.place='森林区画';S.equipment={weapon:'practice_bow'};S.equipmentAmmo={weapon:0};S.equipmentEffects={};
  S.bag=[];syncInventory();S.busy=false;
  var bow={id:'strong_bow',count:1,ammo:3,area:S.place,effects:{durability:7}}, stone={id:'stone',count:1,area:S.place};
  S.discoveryQueue=[stone];addFound(bow);var tok=discoveryChoiceToken(bow),stock=()=>JSON.stringify(S.found);
  var snap=()=>JSON.stringify([S.place,S.hp,S.st,S.bag,S.equipment,S.equipmentAmmo,stock()]);`);
 return r;
}
test('compare discovered weapon before pickup, then acquire exact ammo and wear without equipping',()=>{
 const r=foundGear();
 assert(r(`$('modalBody').innerHTML.includes('data-discovery-compare="'+tok+'"')`));
 const before=r('snap()');assert(r('openDiscoveryCompare(tok)'));assert.equal(r('snap()'),before);
 assert.match(r("$('modalBody').innerHTML"),/武器比較.*装填 3\//s);
 r('var t=discoveryCompare.ticket;finishDiscoveryCompare(t,false)');
 assert.equal(r('snap()'),before);assert.equal(r('discoveryChoices().length'),2);
 assert(r('openDiscoveryCompare(tok)'));assert.equal(r('finishDiscoveryCompare(t,true)'),false);
 assert(r('finishDiscoveryCompare(discoveryCompare.ticket,true)'));
 assert.equal(r('S.equipment.weapon'),'practice_bow');
 assert.equal(r('S.bag[0].id'),'strong_bow');assert.equal(r('S.bag[0].ammo'),3);assert.equal(r('S.bag[0].effects.durability'),7);
 assert.equal(r('S.pendingFound===stone'),true);assert.equal(r('finishDiscoveryCompare(t,true)'),false);
});
test('comparison for a full bag stays read-only and never reuses old choices',()=>{
 const r=foundGear();r(`for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);showDiscovery()`);
 assert(r('openDiscoveryCompare(tok)'));assert(r(`!$('modalBody').innerHTML.includes('data-discovery-compare-take')`));
 assert.equal(r('finishDiscoveryCompare(discoveryCompare.ticket,true)'),false);
 assert.equal(r('S.pendingFound===bow&&S.bag.length===6'),true);
 r(`openDiscoveryCompare(tok);var t=discoveryCompare.ticket;S.pendingFound=stone;S.discoveryQueue=[];`);
 assert.equal(r('finishDiscoveryCompare(t,true)'),false);assert.equal(r('S.bag.length'),6);
});

test('full-gear comparison can enter exchange once, without another search or changing the worn item',()=>{
 const r=foundGear();r(`for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);showDiscovery()`);
 assert(r('openDiscoveryCompare(tok)'));
 const before=r('snap()');
 assert.match(r("$('modalBody').innerHTML"),/data-discovery-compare-swap[^>]*>入れ替えて取る/);
 r('var compareTicket=discoveryCompare.ticket,oldTicks=S.ticks');
 assert(r("finishDiscoveryCompare(compareTicket,'swap')"));
 assert.equal(r('snap()'),before);assert.equal(r('S.ticks'),r('oldTicks'));
 assert.equal(r("finishDiscoveryCompare(compareTicket,'swap')"),false);
 r('confirmDiscoveryExchange(discoveryExchange.ticket,0)');
 assert.equal(r('S.inventory.strong_bow'),1);assert.equal(r('S.equipment.weapon'),'practice_bow');
 assert.equal(r('S.bag.find(x=>x.id==="strong_bow").ammo'),3);
 assert.equal(r('S.found[0].id'),'fur');assert.equal(r('S.ticks'),r('oldTicks'));
});

test('an exchange choice from a replaced panel cannot discard or collect an item',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=1;matchClock.competitive=false;matchClock.sectionEndsAt=gameNow()+300000;S.place='森林区画';
   S.bag=['fur','cloth','wire','wood','stone','steak'].map(id=>({id,count:1}));syncInventory();
   addFound({id:'handgun',area:S.place,ammo:3});var token=discoveryChoiceToken(S.pendingFound);
   openDiscoveryExchange(token);var t=discoveryExchange.ticket, keep=JSON.stringify([S.bag,S.found,S.pendingFound,S.ticks,S.st]);`);
 assert.match(run("$('modalBody').innerHTML"),/発見品へ戻る.*と交換/);
 run("showStock();confirmDiscoveryExchange(t,0)");
 assert.equal(run("JSON.stringify([S.bag,S.found,S.pendingFound,S.ticks,S.st])"),run("keep"));
});


test('returning from comparison focuses the same discovered card even if its display position changes',()=>{
 const r=foundGear();
 r(`var target='',focusOptions=null,scrollOptions=null;
 document.querySelector=s=>s.includes('[data-discovery-token=')?(target=s,
 {focus:x=>focusOptions=x,scrollIntoView:x=>scrollOptions=x}):null;
 openDiscoveryCompare(tok);var resume=discoveryCompare.ticket, before=snap();
 S.pendingFound=stone;S.discoveryQueue=[bow];`);
 assert(r('finishDiscoveryCompare(resume,false)'));assert.equal(r('snap()'),r('before'));
 assert.equal(r('target'),'[data-discovery-token="'+r('tok')+'"] [data-discovery-compare]');
 assert(r('focusOptions.preventScroll&&scrollOptions.block==="nearest"'));
 assert.equal(r('finishDiscoveryCompare(resume,false)'),false);
});
test('exchange return focuses the current direct acquisition control if the bag changed',()=>{
 const r=foundGear();
 r(`for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);showDiscovery();
 openDiscoveryExchange(tok);var resume=discoveryExchange.ticket;S.bag.pop();syncInventory();var before=snap(),focusTarget='';
 document.querySelector=s=>s.endsWith(' .bp-discovery-take:not(:disabled)')?{focus:()=>focusTarget=s,scrollIntoView(){}}:null;`);
 assert.equal(r('returnFromDiscoveryExchange(resume+1)'),false);
 assert(r('returnFromDiscoveryExchange(resume)'));assert.equal(r('snap()'),r('before'));
 assert.equal(r('focusTarget'),'[data-discovery-token="'+r('tok')+'"] .bp-discovery-take:not(:disabled)');
 assert.equal(r('S.pendingFound===bow&&S.discoveryQueue[0]===stone'),true);
 assert.equal(r('returnFromDiscoveryExchange(resume)'),false);
});

test('a found item can fill an empty equipment slot with one tap and no second search',()=>{
 const r=foundGear();r('S.equipment.weapon=null;showDiscovery(); bow.uid="test-bow";regionObjects[S.place].push(bow);var start=[S.st,S.hp,S.ticks].join();');
 assert.match(r("$('modalBody').innerHTML"),/data-discovery-equip-empty[^>]*>装備/);
 assert.doesNotMatch(r("$('modalBody').innerHTML"),/data-discovery-compare=/);
 assert.equal(r('equipEmptyDiscoveryGear(tok)'),true);
 assert.equal(r('S.equipment.weapon'), 'strong_bow');
 assert.equal(r('S.equipmentAmmo.weapon'),3);
 assert.equal(r('S.equipmentEffects.weapon.durability'),7);
 assert.equal(r('S.inventory.strong_bow||0'),0);
 assert.equal(r('bow.taken&&S.pendingFound===stone&&S.discoveryQueue.length===0'),true);
 assert.equal(r('[S.st,S.hp,S.ticks].join()'),r('start'));
 assert.equal(r('equipEmptyDiscoveryGear(tok)'),false);
});
test('direct discovery equip never replaces newly worn gear or bypasses combat or an old modal',()=>{
 for(const mutation of ["S.equipment.weapon='practice_bow'", "S.enemy=true", "S.busy=true",
  "$('back').classList.remove('on')"]){
  const r=foundGear();r('S.equipment.weapon=null;showDiscovery();'+mutation+';var prev=snap();');
  assert.equal(r('equipEmptyDiscoveryGear(tok)'),false);
  assert.equal(r('snap()'),r('prev'));assert.equal(r('S.pendingFound===bow&&!bow.taken'),true);
 }
});

test('equip the exact item straight from discovery comparison and keep replaced gear in the bag',()=>{
 const r=foundGear();
 r(`S.equipmentEffects.weapon=equipmentInstanceEffects('practice_bow',{durability:3});
 for(const id of ['fur','cloth','wire','wood','steak'])receive(id,1);
 var start=[S.st,S.hp,S.ticks].join();openDiscoveryCompare(tok);var ticket=discoveryCompare.ticket;`);
 assert.match(r("$('modalBody').innerHTML"),/data-discovery-compare-equip[^>]*今の装備はバッグへ[^>]*>装備して取る/);
 assert.equal(r('equipComparedDiscovery(ticket)'),true);
 assert.equal(r('S.equipment.weapon'),'strong_bow');
 assert.equal(r('S.equipmentAmmo.weapon'),3);assert.equal(r('S.equipmentEffects.weapon.durability'),7);
 assert.equal(r('S.bag.length'),6);
 assert.equal(r('S.bag.at(-1).id'),'practice_bow');
 assert.equal(r('S.bag.at(-1).effects.durability'),3);
 assert.equal(r('S.pendingFound===stone&&S.discoveryQueue.length===0'),true);
 assert.equal(r('[S.st,S.hp,S.ticks].join()'),r('start'));
 assert.equal(r('equipComparedDiscovery(ticket)'),false);
});
test('direct compare equip cannot use stale equipment, a full bag or an intervening encounter',()=>{
 for(const mutation of ["S.equipment.weapon='handgun'","S.equipmentAmmo.weapon=1", "S.enemy=true", "S.busy=true",
  "S.bag=['fur','cloth','wire','wood','stone','steak'].map(id=>({id,count:1}));syncInventory()","S.pendingFound=stone;S.discoveryQueue=[]"]){
  const r=foundGear();r('openDiscoveryCompare(tok);var t=discoveryCompare.ticket;'+mutation+';var prev=snap();');
  assert.equal(r('equipComparedDiscovery(t)'),false);
  assert.equal(r('snap()'),r('prev'));
  assert.equal(r('!!bow.taken'),false);
 }
 const r=foundGear();r("S.bag=['fur','cloth','wire','wood','stone','steak'].map(id=>({id,count:1}));syncInventory();openDiscoveryCompare(tok)");
 assert.doesNotMatch(r("$('modalBody').innerHTML"),/data-discovery-compare-equip/);
});


test('full-bag discovered gear fills an empty slot directly, without removing anything or advancing the next pick',()=>{
 const r=foundGear();
 r(`S.equipment.weapon=null;for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);
    bow.uid='test-bow';regionObjects[S.place].push(bow);showDiscovery();
    var beforeGround=JSON.stringify([S.bag,S.st,S.hp,S.ticks,S.found]);`);
 const html=r("$('modalBody').innerHTML");
 assert.match(html,/data-discovery-equip-empty[^>]*>装備/);
 assert.match(html,/持ち物と入れ替える/);
 assert(html.indexOf('data-discovery-equip-empty')<html.indexOf('入れ替える'));
 assert.equal(r('equipEmptyDiscoveryGear(tok)'),true);
 assert.equal(r('equipEmptyDiscoveryGear(tok)'),false);
 assert.equal(r('JSON.stringify([S.bag,S.st,S.hp,S.ticks,S.found])'),r('beforeGround'));
 assert(r("S.equipment.weapon==='strong_bow'&&S.equipmentAmmo.weapon===3&&S.equipmentEffects.weapon.durability===7"));
 assert(r('bow.taken&&S.pendingFound===stone&&S.discoveryQueue.length===0&&!stone.taken'));
 const shifted=foundGear();
 shifted(`S.equipment.weapon=null;for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);
   showDiscovery();S.equipment.weapon='practice_bow';`);
 assert.equal(shifted('equipEmptyDiscoveryGear(tok)'),false);
 assert(shifted("S.pendingFound===bow&&!bow.taken&&S.equipment.weapon==='practice_bow'&&S.bag.length===6"));
});

test('found replacement can be equipped in one tap when the old item can be stowed',()=>{
 const r=foundGear();
 r(`S.equipmentAmmo.weapon=4;S.equipmentEffects.weapon=equipmentInstanceEffects('practice_bow',{durability:3});
     for(const id of ['fur','cloth','wire','wood','steak'])receive(id,1);
     var start=[S.st,S.hp,S.ticks].join();showDiscovery();var wear=[...discoveryWear.keys()][0];`);
 const h=r("$('modalBody').innerHTML");
 assert.match(h,/data-discovery-wear[^>]*今の装備はバッグへ[^>]*>装備して取る/);
 assert.match(h,/data-discovery-compare/);
 assert(r('equipWornDiscoveryGear(wear)'));
 assert(r("S.equipment.weapon==='strong_bow'&&S.equipmentAmmo.weapon===3&&S.equipmentEffects.weapon.durability===7"));
 assert(r("S.bag.length===6&&S.bag.at(-1).id==='practice_bow'&&S.bag.at(-1).ammo===4&&S.bag.at(-1).effects.durability===3"));
 assert(r('S.pendingFound===stone&&!stone.taken&&S.discoveryQueue.length===0&&[S.st,S.hp,S.ticks].join()===start'));
 assert.equal(r('equipWornDiscoveryGear(wear)'),false);
});
test('replacement shortcut rejects a full bag, stale equipment, new panels or intervening combat',()=>{
 const extra="for(const id of ['fur','cloth','wire','wood','steak','egg'])receive(id,1);";
 for(const mutation of [extra,"S.equipmentAmmo.weapon=1","S.equipment.weapon='handgun'","S.enemy=true",
   "S.busy=true","showDiscovery()","openDiscoveryCompare(tok)","S.place='山岳区画'"]){
  const r=foundGear();r('var wear=[...discoveryWear.keys()][0];'+mutation+';var prev=snap();');
  assert.equal(r('equipWornDiscoveryGear(wear)'),false,mutation);
  assert.equal(r('snap()'),r('prev'));assert(r('S.pendingFound===bow&&!bow.taken'));
 }
 const r=foundGear();r(extra+'showDiscovery()');
 assert.doesNotMatch(r("$('modalBody').innerHTML"),/data-discovery-wear/);
});

test('discovered ranged weapons show their current rounds next to wear, before the one-tap decision',()=>{
 const r=foundGear();
 const html=()=>r("$('modalBody').innerHTML");
 assert.match(html(),/data-discovery-ammo="loaded">装填 3発<\/span> 〔耐久7\/10〕/);
 r('bow.ammo=0;showDiscovery()');assert.match(html(),/data-discovery-ammo="empty">装填 0発<\/span>/);
 assert(r('openDiscoveryCompare(tok)'));assert.match(html(),/装填 0\/20/);
 r('showDiscovery();delete bow.ammo;showDiscovery()');
 const capacity=r('equipmentDef(bow.id).capacity');
 assert.match(html(),new RegExp('data-discovery-ammo="loaded">装填 '+capacity+'発'));
 assert(r('openDiscoveryCompare(tok)'));assert.match(html(),new RegExp('装填 '+capacity+'/'));
 r('showDiscovery()');assert(r('equipWornDiscoveryGear([...discoveryWear.keys()][0])'));
 assert.equal(r('S.equipmentAmmo.weapon'),capacity);
 for(const id of ['stone','practice_knife','simple_armguard']){
  assert.equal(r('discoveryLoadedRounds({id:'+JSON.stringify(id)+'})'),null);
  assert.doesNotMatch(r('discoveryGearStatus({id:'+JSON.stringify(id)+'})'),/data-discovery-ammo/);
 }
});

test('full-bag exchange keeps the incoming weapon’s actual wear and rounds beside its name',()=>{
 for(const ammo of [3,0,null]){
  const r=foundGear(),expected=ammo??r("equipmentDef(bow.id).capacity");r(`for(const id of ['fur','cloth','wire','wood','steak','egg'])receive(id,1);
    ${ammo===null?'delete bow.ammo':'bow.ammo='+ammo};showDiscovery();var before=snap(),ticks=S.ticks;
    openDiscoveryExchange(tok);`);
  assert.equal(r('snap()'),r('before'));
  assert.match(r("$('modalBody').innerHTML"),new RegExp('data-exchange-intake><span data-discovery-ammo="'+(expected?'loaded':'empty')+'">装填 '+expected+'発</span> 〔耐久7/10〕'));
  r('var ticket=discoveryExchange.ticket;confirmDiscoveryExchange(ticket,0);confirmDiscoveryExchange(ticket,0)');
  assert.equal(r('S.bag.find(x=>x.id==="strong_bow").ammo'),expected);
  assert.equal(r('S.bag.find(x=>x.id==="strong_bow").effects.durability'),7);
  assert(r("S.bag.length===6&&S.equipment.weapon==='practice_bow'&&S.ticks===ticks"));
 }
 const {run}=fixture();run('openDiscoveryExchange(token)');
 assert.doesNotMatch(run("$('modalBody').innerHTML"),/data-exchange-intake/);
});

test('ordinary pickup identifies the pinned recipe material without adding steps or promising an exchange',()=>{
 const {run:r}=harness();
 r(`startSelectedCharacter();matchClock.section=3;matchClock.sectionEndsAt=gameNow()+50000;matchClock.competitive=false;S.place='山岳区画';
 S.craftTarget='simple_armguard';S.bag=[{id:'cloth',count:1}];syncInventory();S.busy=false;
 var leaf={id:'leaf',count:1,area:S.place},scrap={id:'scrap',count:1,area:S.place};
 S.pendingFound=leaf;S.discoveryQueue=[scrap];showDiscovery();var token=discoveryChoiceToken(scrap),before=S.st,ticks=S.ticks;
 var html=()=>$('modalBody').innerHTML;`);
 assert.match(r('html()'),/data-discovery-target-take aria-label="ガラクタ：素材を取る ×1"[^>]*>✓ 素材を取る ×1/);
 assert.equal((r('html()').match(/data-discovery-target-take/g)||[]).length,1);
 r('decideDiscoveredItem(token,true)');
 assert.equal(r('S.inventory.scrap'),1);assert.equal(r('S.pendingFound===leaf'),true);
 assert.equal(r('S.st'),r('before'));assert.equal(r('S.ticks'),r('ticks'));
 assert.equal(r('canCraft(craftTargetPlan().recipe)'),true);
 r('S.discoveryQueue=[{id:"scrap",count:1,area:S.place}];showDiscovery()');
 assert.doesNotMatch(r('html()'),/data-discovery-target-take/);
 r('S.bag=["cloth","stone","wood","water","egg","wire"].map(id=>({id,count:1}));syncInventory();showDiscovery()');
 assert.doesNotMatch(r('html()'),/data-discovery-target-take/);
 assert.match(r('html()'),/持ち物と入れ替える/);
 r('S.bag=[];syncInventory();S.discoveryQueue=[{id:"simple_armguard",count:1,area:S.place}];showDiscovery()');
 assert.match(r('html()'),/簡易アームガード：目標を取る/);
 r('S.craftTarget=null;showDiscovery()');assert.doesNotMatch(r('html()'),/data-discovery-target-take/);
});

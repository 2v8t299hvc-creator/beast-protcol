const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function open(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';S.busy=false;S.bag=[];syncInventory();S.equipment={weapon:'practice_bow'};S.equipmentAmmo={weapon:2};S.equipmentEffects={weapon:{}};S.masteryAttacks={bow:20,gun:0};
 var body=createCorpse('player','対戦相手',S.place,[{id:'wood',count:1},{id:'handgun',count:1,ammo:3,effects:{durability:7}},{id:'stone',count:2}]);
 openCorpse(body.id);var token=S.corpseVisit.token;`);
 return run;
}
test('weapon comparison is free, keeps its ammo and wear, and takes just that slot with no auto-equip',()=>{
 const r=open(), html=()=>r("$('modalBody').innerHTML");
 assert.match(html(),/compareCorpseGear\(1,/);
 r('compareCorpseGear(1,token)');assert.match(html(),/武器比較/);assert.match(html(),/戦利品の候補/);
 assert.match(html(),/装填 3\//);assert.equal(r('S.bag.length'),0);
 r('renderCorpse();confirmCorpseGear(1,token)');assert.equal(r('body.items.length'),3);
 r('compareCorpseGear(1,token);confirmCorpseGear(1,token);confirmCorpseGear(1,token)');assert.equal(r('body.items.length'),2);
 assert.equal(r('S.bag[0].id'), 'handgun');assert.equal(r('S.bag[0].ammo'),3);assert.equal(r('S.bag[0].effects.durability'),7);assert.equal(r('S.equipment.weapon'),'practice_bow');
});
test('an outdated compare or material button does not take a new item after COM alters visible slots',()=>{
 const r=open();
 r('compareCorpseGear(1,token);body.items.splice(0,1);confirmCorpseGear(1,token)');
 assert.equal(r('S.bag.length'),0);assert.equal(r('body.items.length'),2);
 assert.match(r("$('modalBody').innerHTML"),/compareCorpseGear\(0,/);
 r('body.items.splice(0,1);takeCorpseItem(1,token)');assert.equal(r('S.bag.length'),0);
 r('takeCorpseItem(0,token)');assert.equal(r('S.inventory.stone'),2);assert.equal(r('S.corpseVisit'),null);
});
test('the same confirmed instance goes to the local stock when the bag is full',()=>{
 const r=open();
 r(`for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);compareCorpseGear(1,token)`);
 assert.match(r("$('modalBody').innerHTML"),/戦利品をストックへ/);
 r('confirmCorpseGear(1,token)');
 assert.equal(r('S.bag.length'),6);assert.equal(r('body.items.length'),2);
 assert.equal(r("S.found.find(x=>x.id==='handgun')?.ammo"),3);
 assert.equal(r("S.found.find(x=>x.id==='handgun')?.effects.durability"),7);
});

test('one explicit exchange takes the selected corpse item without another search or auto-equip',()=>{
 const r=open();
 r(`receive('unerring_bow',1,{ammo:4,effects:{durability:6}});
 for(const id of ['fur','cloth','wire','wood','stone'])receive(id,1);
 var stamina=S.st,hp=S.hp,searches=S.searches,bag=S.bag.slice();
 compareCorpseGear(1,token);openCorpsePacking(1,token)`);
 const html=()=>r("$('modalBody').innerHTML");
 assert.equal(r("$('corpseCompareHeaderReturn').textContent"),'← 比較へ');assert.match(html(),/と交換/);
 r('confirmCorpseGear(1,token)');assert.equal(r('body.items.length'),3);
 r('compareCorpseGear(1,token);dropForCorpse(1,token,0)');
 assert.equal(r('S.bag.length'),6);
 r('openCorpsePacking(1,token);dropForCorpse(1,token,0);dropForCorpse(1,token,0)');
 assert.equal(r('S.bag.length'),6);assert.equal(r('body.items.length'),2);assert.equal(r('S.corpseVisit'),null);
 assert(r('S.found.some(x=>x.id==="unerring_bow"&&x.ammo===4&&x.effects.durability===6)'));
 assert.equal(r('S.equipment.weapon'),'practice_bow');
 assert(r('S.bag.some(x=>x.id==="handgun"&&x.ammo===3&&x.effects.durability===7)'));
 assert(r('S.st===stamina&&S.hp===hp&&S.searches===searches'));
});
test('moved corpse slot, changed bag stack, and expired visit cannot drop a stack',()=>{
 for(const change of ['body.items.splice(0,1)','S.bag[0]={...S.bag[0]}','corpses.splice(corpses.indexOf(body),1)']){
  const r=open();
  r(`for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);
  compareCorpseGear(1,token);openCorpsePacking(1,token);${change};dropForCorpse(1,token,0)`);
  assert.equal(r('S.bag.length'),6,change);assert.equal(r('S.found.length'),0,change);
 }
});

test('corpse gear can be taken in one press with the existing wear and ammo',()=>{
 const r=open(); const html=r('$("modalBody").innerHTML');
 assert.match(html,/data-loot-quick="1".*quickTakeCorpse\(1,\d+,true\)/);
 assert.match(html,/data-loot-compare="1"/);
 r('quickTakeCorpse(1,token,true);quickTakeCorpse(1,token,true)');
 assert.equal(r('body.items.length'),2);
 assert.equal(r('S.bag[0].ammo'),3);assert.equal(r('S.bag[0].effects.durability'),7);
 assert.equal(r('S.equipment.weapon'),'practice_bow');
});
test('a direct loot tap never silently changes the destination or claims a shifted slot',()=>{
 const r=open();
 r(`for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);quickTakeCorpse(1,token,true)`);
 assert.equal(r('body.items.length'),3);assert.equal(r('S.found.length'),0);
 assert.match(r('$("modalBody").innerHTML'),/data-loot-quick="1"[^>]+ストックへ[^>]+false/);
 r('body.items.splice(0,1);quickTakeCorpse(1,token,false)');assert.equal(r('body.items.length'),2);
 r('quickTakeCorpse(0,token,false)');assert.equal(r('body.items.length'),1);
 assert.equal(r("S.found.find(x=>x.id==='handgun')?.ammo"),3);
});

test('when the bag changes on the comparison screen, update destination before taking a slot',()=>{
 const r=open();
 r('compareCorpseGear(1,token);for(const id of ["fur","cloth","wire","wood","stone","steak"])receive(id,1);confirmCorpseGear(1,token)');
 assert.equal(r('body.items.length'),3);assert.equal(r('S.bag.length'),6);
 assert.match(r("$('modalBody').innerHTML"),/入れ替えて取る/);
});

test('returning from corpse comparison follows the same instance after a slot shifts, without taking it',()=>{
 const r=open();
 r('compareCorpseGear(1,token);body.items.splice(0,1)');
 r(`var locator='',restored=false,compared=body.items[0];
 document.querySelector=s=>s.startsWith('[data-loot-compare=')?(locator=s,
   {scrollIntoView:(o)=>restored=o.block==='nearest',focus:()=>{}}):null;`);
 assert.equal(r('returnFromCorpseComparison(token+1)'),false);
 assert.equal(r('returnFromCorpseComparison(token)'),true);
 assert.equal(r('locator'),'[data-loot-compare="0"]');assert.equal(r('restored'),true);
 assert.equal(r('S.bag.length'),0);assert(r('body.items[0]===compared'));
 assert.equal(r('returnFromCorpseComparison(token)'),false);
 r('quickTakeCorpse(0,token,true)');
 assert(r('S.bag[0].id==="handgun"&&S.bag[0].ammo===3&&S.bag[0].effects.durability===7'));
});
test('returning after another player took the compared instance opens the list without focus on a replacement',()=>{
 const r=open();
 r('compareCorpseGear(1,token);body.items.splice(1,1);var scrollBox={scrollTop:80},focusRequests=0;document.querySelector=s=>s===".modal"?scrollBox:(focusRequests++,null)');
 assert.equal(r('returnFromCorpseComparison(token)'),true);assert.equal(r('focusRequests'),0);
 assert.equal(r('scrollBox.scrollTop'),0);assert.equal(r('S.bag.length'),0);assert.equal(r('body.items.length'),2);
});
test('explicit take-and-equip uses the compared instance and stows the old one with one slot and no search',()=>{
 const r=open();
 r(`S.equipmentEffects.weapon={id:'practice_bow',durability:4};receive('handgun',1,{ammo:7,effects:{durability:8}});
  for(const id of ['fur','cloth','wire','wood']) receive(id,1);
  var hp=S.hp,st=S.st,searches=S.searches;compareCorpseGear(1,token);`);
 assert.match(r("$('modalBody').innerHTML"),/data-loot-equip.*装備して取る/);
 assert.equal(r('equipCorpseGear(1,token)'),true);
 assert.equal(r('equipCorpseGear(1,token)'),false);
 assert(r("S.equipment.weapon==='handgun'&&S.equipmentAmmo.weapon===3&&S.equipmentEffects.weapon.durability===7"));
 assert(r(`S.bag.length===6&&S.bag.some(x=>x.id==='practice_bow'&&x.ammo===2&&x.effects.durability===4)&&
  S.bag.some(x=>x.id==='handgun'&&x.ammo===7&&x.effects.durability===8)`));
 assert(r('body.items.length===2&&S.hp===hp&&S.st===st&&S.searches===searches&&S.corpseVisit===null'));
});
test('take-and-equip is not offered with a full bag and cannot claim changed or expired gear',()=>{
 for(const change of [
  `for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1)`,`S.equipment.weapon='slingshot'`,`S.bag=[{id:'handgun',count:0},{id:'wood',count:1}];syncInventory()`,
  `body.items.splice(0,1)`,`corpses.splice(corpses.indexOf(body),1)`,`S.busy=true`,`S.enemy=true`,`matchClock.ended=true`
 ]){
  const r=open();r('compareCorpseGear(1,token);'+change);
  const before=r('JSON.stringify([S.bag,S.equipment,S.equipmentAmmo,S.found,body.items])');
  assert.equal(r('equipCorpseGear(1,token)'),false,change);
  assert.equal(r('JSON.stringify([S.bag,S.equipment,S.equipmentAmmo,S.found,body.items])'),before,change);
 }
 const r=open();
 r(`for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);compareCorpseGear(1,token)`);
 assert.doesNotMatch(r("$('modalBody').innerHTML"),/data-loot-equip/);
});

test('empty equipment slots show one-tap equip beside the unchanged take action',()=>{
 const r=open(),html=()=>r("$('modalBody').innerHTML");
 r("S.equipment={};renderCorpse()");
 assert.match(html(),/data-loot-quick="1"[\s\S]*?data-loot-equip-empty[\s\S]*?equipEmptyCorpseGear\(1,/);
 assert.equal(r('equipEmptyCorpseGear(1,token,S.corpseVisit?.emptyWearView)'),true);
 assert.equal(r('equipEmptyCorpseGear(1,token,S.corpseVisit?.emptyWearView)'),false);
 assert.equal(r('S.equipment.weapon'),'handgun');
 assert.equal(r('S.equipmentAmmo.weapon'),3);
 assert.equal(r('S.equipmentEffects.weapon.durability'),7);
 assert.equal(r('body.items.length'),2);
 assert.equal(r('S.bag.length'),0);
 assert.equal(r('S.corpseVisit'),null);
});
test('occupied, stale and out-of-context direct clicks cannot swap or collect loot',()=>{
 for(const change of ["S.equipment.weapon='practice_bow'","body.items.shift()","compareCorpseGear(1,token)","S.enemy=true","S.locationVersion++;S.place='海岸区画'"]){
  const r=open();r("S.equipment={};renderCorpse();"+change);
  const n=r('body.items.length');
  assert.equal(!!r('equipEmptyCorpseGear(1,token,S.corpseVisit?.emptyWearView)'),false,change);
  assert.equal(r('body.items.length'),n,change);
  assert.notEqual(r('S.equipment.weapon'),'handgun',change);
  assert.equal(r('S.inventory.handgun||0'),0,change);
 }
});

test('the victory loot list keeps comparison and taking, but never shows an unusable equip button',()=>{
 const r=open();
 r("S.equipment={};matchClock.ended=true;matchClock.result='win';renderCorpse()");
 const html=()=>r("$('modalBody').innerHTML");
 assert.doesNotMatch(html(),/data-loot-equip-empty/);
 assert.match(html(),/compareCorpseGear\(1,/);
 assert.match(html(),/quickTakeCorpse\(1,/);
 assert.equal(r('equipEmptyCorpseGear(1,token,S.corpseVisit?.emptyWearView)'),false);
 r('compareCorpseGear(1,token)');
 assert.doesNotMatch(html(),/data-loot-equip/);
 assert.match(html(),/この装備を取る/);
 r('confirmCorpseGear(1,token)');
 assert.equal(r('body.items.length'),2);
 assert.equal(r('S.bag[0].id'),'handgun');
 assert.equal(r('S.equipment.weapon'),undefined);
});


test('at full capacity an empty slot can wear exact corpse gear without dropping or storing anything',()=>{
 const r=open();
 r(`S.equipment={};for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);
  var before=JSON.stringify([S.bag,S.hp,S.st,S.searches,S.found]);renderCorpse();`);
 const html=r("$('modalBody').innerHTML");
 assert.match(html,/data-loot-quick="1"[^>]*ストックへ/);
 assert.match(html,/data-loot-compare="1" data-loot-equip-empty/);
 assert.equal(r('equipEmptyCorpseGear(1,token,S.corpseVisit?.emptyWearView)'),true);
 assert.equal(r('equipEmptyCorpseGear(1,token,S.corpseVisit?.emptyWearView)'),false);
 assert.equal(r('JSON.stringify([S.bag,S.hp,S.st,S.searches,S.found])'),r('before'));
 assert(r("S.equipment.weapon==='handgun'&&S.equipmentAmmo.weapon===3&&S.equipmentEffects.weapon.durability===7"));
 assert(r("body.items.length===2&&body.items.map(x=>x.id).join(',')==='wood,stone'&&S.corpseVisit===null"));
 const occupied=open();
 occupied(`for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);renderCorpse();`);
 assert.doesNotMatch(occupied("$('modalBody').innerHTML"),/data-loot-equip-empty/);
 assert.equal(occupied('equipEmptyCorpseGear(1,token,S.corpseVisit?.emptyWearView)'),false);
});

test('a corpse replacement can be worn in one tap while its prior instance goes into the bag',()=>{
 const r=open(),html=()=>r("$('modalBody').innerHTML");
 r(`S.equipmentEffects.weapon=equipmentInstanceEffects('practice_bow',{durability:4});for(const id of ['fur','cloth','wire','stone','steak'])receive(id,1);
 renderCorpse();var ticket=[...S.corpseVisit.wearShortcuts.keys()][0],before=[S.st,S.hp,S.ticks].join();`);
 assert.match(html(),/data-loot-wear[^>]*今の装備はバッグへ[^>]*>装備/);
 assert.match(html(),/compareCorpseGear\(1,/);
 assert(r('equipWornCorpseGear(1,token,ticket)'));
 assert(r("S.equipment.weapon==='handgun'&&S.equipmentAmmo.weapon===3&&S.equipmentEffects.weapon.durability===7"));
 assert(r("S.bag.length===6&&S.bag.at(-1).id==='practice_bow'&&S.bag.at(-1).ammo===2&&S.bag.at(-1).effects.durability===4"));
 assert(r("body.items.map(x=>x.id).join()==='wood,stone'&&[S.st,S.hp,S.ticks].join()===before&&S.corpseVisit===null"));
 assert.equal(r('equipWornCorpseGear(1,token,ticket)'),false);
});
test('the corpse replacement shortcut cannot take a shifted instance, overwrite newly changed gear or work after victory',()=>{
 for(const k of ['body.items.shift()','S.equipmentAmmo.weapon=1','renderCorpse()','S.enemy=true','compareCorpseGear(1,token)',
  "matchClock.ended=true;matchClock.result='win'","for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1)"]){
  const r=open();r('var ticket=[...S.corpseVisit.wearShortcuts.keys()][0];'+k+';var before=JSON.stringify([S.equipment,S.bag,body.items]);');
  assert.equal(r('equipWornCorpseGear(1,token,ticket)'),false,k);
  assert.equal(r('JSON.stringify([S.equipment,S.bag,body.items])'),r('before'),k);
 }
 const r=open();r("matchClock.ended=true;matchClock.result='win';renderCorpse()");
 assert.doesNotMatch(r("$('modalBody').innerHTML"),/data-loot-wear/);
});

test('an explicit full bag corpse exchange can equip immediately, retaining the replaced instance in the bag',()=>{
 const r=open();
 r(`S.equipmentEffects.weapon=equipmentInstanceEffects('practice_bow',{durability:4});
  receive('unerring_bow',1,{ammo:4,effects:{durability:6}});
  for(const id of ['fur','cloth','wire','wood','stone'])receive(id,1);
  compareCorpseGear(1,token);var initial=JSON.stringify([S.bag,S.equipment,body.items,S.st,S.hp,S.searches]);`);
 assert.match(r("$('modalBody').innerHTML"),/data-loot-pack-wear[^>]*>入れ替えて装備/);
 r('openCorpsePacking(1,token,true)');
 assert.match(r("$('modalBody').innerHTML"),/今の装備はバッグへ/);
 r('dropForCorpse(1,token,0)'); // A stale ordinary pickup button cannot do this exchange.
 assert.equal(r('JSON.stringify([S.bag,S.equipment,body.items,S.st,S.hp,S.searches])'),r('initial'));
 r('var st=S.st,hp=S.hp,n=S.searches;dropForCorpse(1,token,0,true);dropForCorpse(1,token,0,true)');
 assert(r("S.equipment.weapon==='handgun'&&S.equipmentAmmo.weapon===3&&S.equipmentEffects.weapon.durability===7"));
 assert(r("S.bag.length===6&&S.bag.at(-1).id==='practice_bow'&&S.bag.at(-1).ammo===2&&S.bag.at(-1).effects.durability===4"));
 assert(r("S.found.filter(x=>x.id==='unerring_bow'&&x.ammo===4&&x.effects.durability===6).length===1"));
 assert(r("body.items.map(x=>x.id).join()==='wood,stone'&&S.st===st&&S.hp===hp&&S.searches===n"));
});
test('stale bag, gear, corpse and completed game cannot execute an armed wear exchange',()=>{
 for(const change of ['S.equipmentAmmo.weapon=1','S.bag[0]={...S.bag[0]}','body.items.shift()',"matchClock.ended=true;matchClock.result='win'"]){
  const r=open();
  r(`for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);
  compareCorpseGear(1,token);openCorpsePacking(1,token,true);${change};
  var old=JSON.stringify([S.bag,S.equipment,S.equipmentAmmo,body.items,S.found]);dropForCorpse(1,token,0,true)`);
  assert.equal(r('JSON.stringify([S.bag,S.equipment,S.equipmentAmmo,body.items,S.found])'),r('old'),change);
 }
});
test('a change to equipped ammo before opening the wear exchange refreshes comparison without arming it',()=>{
 const r=open();
 r(`for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);
  compareCorpseGear(1,token);S.equipmentAmmo.weapon=1;openCorpsePacking(1,token,true)`);
 assert.equal(r('S.corpseVisit.packingWear'),null);
 assert.doesNotMatch(r("$('modalBody').innerHTML"),/を置いて装備/);
 assert.equal(r('body.items.length'),3);
});

test('a long loot list surfaces the first late empty-slot equip without changing actual slot indexes',()=>{
 const r=open(),order=()=>[...r("$('modalBody').innerHTML").matchAll(/data-loot-quick="(\d+)"/g)].map(m=>+m[1]);
 r(`S.equipment={};body.items=[...Array.from({length:8},()=>({id:'wood',count:1})),{id:'handgun',count:1,ammo:3,effects:{durability:7}},{id:'stone',count:1}];
 for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);
 var before=JSON.stringify([S.bag,S.hp,S.st,S.searches,S.found]);renderCorpse();`);
 assert.deepEqual(order(),[8,0,1,2,3,4,5,6,7,9]);
 assert(r("S.corpseVisit.visibleSlots[8]===body.items[8]"));
 assert.equal(r('equipEmptyCorpseGear(8,token,S.corpseVisit?.emptyWearView)'),true);
 assert.equal(r('equipEmptyCorpseGear(8,token,S.corpseVisit?.emptyWearView)'),false);
 assert.equal(r('JSON.stringify([S.bag,S.hp,S.st,S.searches,S.found])'),r('before'));
 assert(r("S.equipment.weapon==='handgun'&&S.equipmentAmmo.weapon===3&&S.equipmentEffects.weapon.durability===7"));
 assert.equal(r('body.items.length'),9);

 const x=open(),xOrder=()=>[...x("$('modalBody').innerHTML").matchAll(/data-loot-quick="(\d+)"/g)].map(m=>+m[1]);
 x(`S.equipment={};body.items=Array.from({length:9},(_,i)=>({id:i===1||i===8?'handgun':'wood',count:1}));renderCorpse()`);
 assert.deepEqual(xOrder(),[0,1,2,3,4,5,6,7,8]);
 x("body.items[1]={id:'wood',count:1};matchClock.ended=true;matchClock.result='win';renderCorpse()");
 assert.deepEqual(xOrder(),[0,1,2,3,4,5,6,7,8]);
});

test('a late empty gear button is in the first row, and a stale tap after redrawing cannot pick a different instance',()=>{
 const r=open(),html=()=>r("$('modalBody').innerHTML"),order=()=>[...html().matchAll(/data-loot-quick="(\d+)"/g)].map(m=>+m[1]);
 r(`S.equipment={};body.items=[...Array.from({length:4},()=>({id:'wood',count:1})),
  {id:'handgun',count:1,ammo:3,effects:{durability:7}},{id:'handgun',count:1,ammo:1,effects:{durability:2}}];
  for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);
  renderCorpse();`);
 assert.deepEqual(order(),[4,0,1,2,3,5]);
 const call=()=>html().match(/equipEmptyCorpseGear\(4,[^)]+\)/)[0],stale=call();
 assert.match(stale,/\(4,\d+,\d+\)/);
 r('body.items.splice(4,1);renderCorpse()');
 assert.notEqual(call(),stale);
 const before=r('JSON.stringify([S.bag,S.equipment,S.hp,S.st,S.searches,body.items])');
 assert.equal(r(stale),false);
 assert.equal(r('JSON.stringify([S.bag,S.equipment,S.hp,S.st,S.searches,body.items])'),before);
 assert.equal(r(call()),true);
 assert(r("S.equipment.weapon==='handgun'&&S.equipmentAmmo.weapon===1&&S.equipmentEffects.weapon.durability===2"));
 assert.equal(r('body.items.length'),4);
});

test('the short first loot row exposes different empty slots, preserves order without a promotion, and takes only the chosen one',()=>{
 const r=open(),html=()=>r("$('modalBody').innerHTML"),order=()=>[...html().matchAll(/data-loot-quick="(\d+)"/g)].map(m=>+m[1]);
 r(`S.equipment={};body.items=[{id:'stone',count:1},{id:'wood',count:1},{id:'wire',count:1},
  {id:'handgun',count:1,ammo:3,effects:{durability:7}},{id:'handgun',count:1,ammo:1,effects:{durability:2}},
  {id:'goggles',count:1},{id:'fur',count:1},{id:'night_goggles',count:1}];
  for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);
  renderCorpse();var bagBefore=JSON.stringify(S.bag), hpBefore=S.hp, stBefore=S.st;`);
 assert.deepEqual(order(),[5,0,1,3,2,4,6,7]);
 const head=html().match(/equipEmptyCorpseGear\(5,[^)]+\)/)[0];
 const weapon=html().match(/equipEmptyCorpseGear\(3,[^)]+\)/)[0];
 assert.equal(r(head),true);assert.equal(r(weapon),false);
 assert(r("S.equipment.head==='goggles'&&!S.equipment.weapon&&S.corpseVisit===null"));
 assert.equal(r("body.items.filter(x=>x.id==='handgun').length"),2);
 assert.equal(r("body.items.filter(x=>x.id==='night_goggles').length"),1);
 assert(r("JSON.stringify(S.bag)===bagBefore&&S.hp===hpBefore&&S.st===stBefore"));
});

test('loot comparison keeps the return in the header without displacing paid actions or altering the clock',()=>{
 const r=open();
 assert.equal(r("$('corpseCompareHeaderReturn').hidden"),true);
 r("var clockBefore=JSON.stringify([S.hp,S.st,S.actionToken,S.searches,matchClock.sectionEndsAt,S.bag,body.items]);compareCorpseGear(1,token)");
 assert.equal(r("$('corpseCompareHeaderReturn').hidden"),false);
 assert.equal(r("typeof $('corpseCompareHeaderReturn').onclick"),'function');
 assert.match(r("$('modalBody').innerHTML"),/data-loot-take.*data-loot-equip/s);
 assert.doesNotMatch(r("$('modalBody').innerHTML"),/一覧へ戻る|data-loot-back/);
 assert.equal(r("$('corpseCompareHeaderReturn').onclick()"),true);
 assert.equal(r('$("corpseCompareHeaderReturn").hidden'),true);
 assert.equal(r('JSON.stringify([S.hp,S.st,S.actionToken,S.searches,matchClock.sectionEndsAt,S.bag,body.items])'),r('clockBefore'));
 r('compareCorpseGear(1,token);showBag();');
 assert.equal(r('returnFromCorpseComparison(token)'),false);
 r('renderCorpse();compareCorpseGear(1,token);closeModal();');
 assert.equal(r('$("corpseCompareHeaderReturn").hidden'),true);
});

test('full loot bag can return from the header without discarding, spending, or changing gear',()=>{
 for (const wear of [false,true]) {
  const r=open();
  r(`for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);
    compareCorpseGear(1,token);var priorReturn=$('corpseCompareHeaderReturn').onclick;
    var snapshot=JSON.stringify([S.bag,S.equipment,S.hp,S.st,S.actionToken,S.searches,matchClock.sectionEndsAt,body.items]);
    openCorpsePacking(1,token,${wear});var packReturn=$('corpseCompareHeaderReturn').onclick;`);
  assert.equal(r("$('corpseCompareHeaderReturn').textContent"),'← 比較へ');
  assert.doesNotMatch(r("$('modalBody').innerHTML"),/data-loot-pack-back/);
  assert.equal(r("$('modalBody').innerHTML.match(/data-loot-drop=/g).length"),6);
  assert.equal(r('priorReturn()'),false);assert.equal(r('packReturn()'),true);assert.equal(r('packReturn()'),false);
  assert.equal(r("$('corpseCompareHeaderReturn').textContent"),'← 一覧へ');
  assert.equal(r('JSON.stringify([S.bag,S.equipment,S.hp,S.st,S.actionToken,S.searches,matchClock.sectionEndsAt,body.items])'),r('snapshot'));
 }
});
test('returning from packing keeps the exact item after loot shifts, and no longer opens removed items',()=>{
 const r=open();
 r(`for(const id of ['fur','cloth','wire','wood','stone','steak'])receive(id,1);
  compareCorpseGear(1,token);openCorpsePacking(1,token,true);body.items.shift();`);
 assert.equal(r("$('corpseCompareHeaderReturn').onclick()"),true);
 assert(r("S.corpseVisit.comparison.index===0 && S.corpseVisit.comparison.item.id==='handgun'"));
 r('openCorpsePacking(0,token,false);body.items.shift()');
 assert.equal(r("$('corpseCompareHeaderReturn').onclick()"),true);
 assert.equal(r("$('corpseCompareHeaderReturn').hidden"),true);
 assert.equal(r('S.corpseVisit.comparison'),null);
 assert.equal(r('S.bag.length'),6);
});

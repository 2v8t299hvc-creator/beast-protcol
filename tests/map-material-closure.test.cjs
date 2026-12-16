const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function setup(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=4;matchClock.sectionEndsAt=gameNow()+45000;
 S.place='森林区画';S.bag=[];syncInventory();S.equipment={};
 setCraftTarget('medical_stone');var sources=craftTargetSources('cell').areas;
 matchClock.blocked=sources.slice(0,-1);matchClock.nextBlocked=sources.slice(-1);
 var notice=()=>craftMapLastMaterial(craftTargetPlan(),nextClosingAreas());`);
 return run;
}
test('map shows last normal source if a missing recipe input has nowhere open after the next closure',()=>{
 const r=setup();
 assert(r(`notice().some(x=>x.id==='cell'&&x.areas.join('')===sources.at(-1))`));
 r(`showMap(false);var html=$('modalBody').innerHTML`);
 assert(r(`html.includes('id="mapLastMaterial"')&&html.includes('在庫は不明')&&html.includes(sources.at(-1))`));
 assert(r(`html.includes('次の封鎖で探索候補を失う素材') &&
    /<details class="bp-map-guidance">/.test(html) &&
    html.indexOf('bp-map-urgent-short')<html.indexOf('<details class="bp-map-guidance">') &&
    html.indexOf('id="mapLastMaterial"')<html.indexOf('</details>')`));
 assert.equal(r(`(html.match(/onclick="move/g)||[]).length`),18);
 r(`var before=JSON.stringify([S.bag,S.hp,S.st,S.place,notice()]);for(const obj of Object.values(regionObjects).flat())obj.taken=true;showMap(false)`);
 assert(r(`before===JSON.stringify([S.bag,S.hp,S.st,S.place,notice()])&&html===$('modalBody').innerHTML`));
 r(`chooseMapMaterial('stone')`);
 assert(r(`!$('modalBody').innerHTML.includes('id="mapLastMaterial"')`));
 r(`chooseMapMaterial('cell')`);
 assert(r(`$('modalBody').innerHTML.includes('id="mapLastMaterial"')`));
});
test('holding the input, keeping an alternate source, or already losing them is not a last-chance warning',()=>{
 for(const change of [
  "receive('cell',1)","receive('kit',1)","matchClock.blocked=[]",
  "matchClock.blocked=sources;matchClock.nextBlocked=[]","matchClock.section=0","matchClock.ended=true"
 ]){
  const r=setup();r(change);
  assert(r(`!notice().some(x=>x.id==='cell')`),change);
 }
 const r=setup();
 assert.equal(r(`craftMapLastMaterial({owned:false,missing:{dragon_scale:1}},nextClosingAreas()).length`),0);
});

test('material route uses only observed depletion and gives a fair warning when the remaining source closes',()=>{
 const r=setup();
 r(`var nowClosing=sources.at(-1),dry=sources[0];
 matchClock.blocked=sources.slice(1,-1);matchClock.nextBlocked=[nowClosing];S.place=dry;`);
 assert(!r(`notice().some(x=>x.id==='cell')`));
 r(`observedDryAreas.add(dry)`);
 assert(r(`notice().some(x=>x.id==='cell'&&x.areas.join('')===nowClosing)`));
 assert(r(`orderedMaterialAreas('cell')[0].area===nowClosing`));
 r(`var snapshot=sourceAreasHTML('cell');for(const o of Object.values(regionObjects).flat())o.taken=true`);
 assert(r(`snapshot===sourceAreasHTML('cell')&&snapshot.includes('今の在庫は不明')&&snapshot.includes('探索で物資切れを確認')`));
 assert(r(`craftTargetSourceHTML('cell').includes('探索で物資切れを確認')`));
 r(`observedDryAreas.add(nowClosing)`);
 assert(!r(`notice().some(x=>x.id==='cell')`));
});

test('a pinned missing material opens a focused map without moving or exposing remaining stock',()=>{
 const r=setup();r("showCraftTarget();var before=JSON.stringify([S.place,S.hp,S.st,S.bag,S.craftTarget]);var list=$('modalBody').innerHTML");
 assert(r("list.includes(\"openCraftMaterialMap('cell','medical_stone')\")"));
 assert.equal(r("openCraftMaterialMap('cell','unknown')"),false);
 assert.equal(r("openCraftMaterialMap('dragon_scale','medical_stone')"),false);
 assert.equal(r("openCraftMaterialMap('cell','medical_stone')"),true);
 assert(r("$('modalBody').innerHTML.includes('<option value=\"cell\" selected>')&&$('mapCraftHeaderReturn').hidden===false"));
 assert(r("before===JSON.stringify([S.place,S.hp,S.st,S.bag,S.craftTarget])"));
 assert.equal(r("openCraftMaterialMap('cell','medical_stone')"),false);
 r("showCraftTarget();receive('cell',1);");
 assert.equal(r("openCraftMaterialMap('cell','medical_stone')"),false);
});

test('reveal button brings a closing last-source card back without moving or changing the material',()=>{
 const r=setup();
 r(`showMap(false);chooseMapMaterial('cell');var target=Object.keys(regionStock).indexOf(sources.at(-1));
  var card='data-map-index="'+target+'"', has=()=>$( 'modalBody').innerHTML.includes(card);
  var snapshot=()=>JSON.stringify([S.place,S.hp,S.st,S.bag,mapFocusedMaterial,S.craftTarget]);var before=snapshot();
  toggleMapNextOpen();`);
 assert(r(`!has()&&$('modalBody').innerHTML.includes('id="mapRevealClosingMaterial"')&&snapshot()===before`));
 assert.equal(r(`revealClosingMaterialAreas()`),true);
 assert(r(`has()&&!$('modalBody').innerHTML.includes('id="mapRevealClosingMaterial"')&&snapshot()===before`));
 assert.equal(r(`revealClosingMaterialAreas()`),false);
 r(`toggleMapNextOpen();observedDryAreas.add(sources.at(-1));showMap(false);`);
 assert(r(`!$('modalBody').innerHTML.includes('id="mapRevealClosingMaterial"')`));
 assert.equal(r(`revealClosingMaterialAreas()`),false);
});
test('a closing source cannot be revealed from a different modal or after the match',()=>{
 const r=setup();
 r(`showMap(false);chooseMapMaterial('cell');toggleMapNextOpen();matchClock.ended=true;`);
 assert.equal(r(`revealClosingMaterialAreas()`),false);
 r(`matchClock.ended=false;closeModal();`);
 assert.equal(r(`revealClosingMaterialAreas()`),false);
});

test('actual focused sources are first in the same grid without duplicates and never depend on live stock',()=>{
 const r=setup();
 r(`S.place=Object.keys(regionStock).find(a=>!sources.includes(a));var recent=sources[0];var closing=sources.at(-1);
 matchClock.blocked=sources.slice(1,-1);matchClock.nextBlocked=[closing];showMap(false);
 var h=()=>$('modalBody').innerHTML,ordered=()=>[...h().matchAll(/data-map-index="(\\d+)"/g)].map(m=>Object.keys(regionStock)[+m[1]]);
 var previous=JSON.stringify(ordered()),state0=JSON.stringify([S.place,S.hp,S.st,S.bag,S.craftTarget]);chooseMapMaterial('cell');`);
 assert.equal(r('ordered()[0]'),r('recent'));
 assert(r('ordered().length===18&&new Set(ordered()).size===18&&ordered()[0]!==closing'));
 r(`var before=h();for(const obj of Object.values(regionObjects).flat())obj.taken=true;showMap(false)`);
 assert(r('h()===before&&JSON.stringify([S.place,S.hp,S.st,S.bag,S.craftTarget])===state0'));
 r(`observedDryAreas.add(recent);showMap(false);`);
 assert(r('JSON.stringify(ordered())===previous&&h().includes("source-spent")'));
 r(`observedDryAreas.clear();showMap(false);toggleMapNextOpen();`);
 assert(r('ordered()[0]===recent&&!ordered().includes(closing)&&ordered().includes(S.place)'));
 r(`chooseMapMaterial("");toggleMapNextOpen();`);
 assert(r('JSON.stringify(ordered())===previous'));
});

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

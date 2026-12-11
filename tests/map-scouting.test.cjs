const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
test('only a successful search with no remaining discoverable object marks local scouting, not a random miss or COM action',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=1;matchClock.sectionEndsAt=gameNow()+40000;
 S.place='森林区画';var area=S.place;for(const c of comActors)c.place='商業区画';
 regionObjects[area].length=0;gameSetTimeout=cb=>cb();Math.random=()=>.95;primary();`);
 assert.equal(run(`observedDryAreas.size`),0);
 run(`Math.random=()=>.6;primary()`);
 assert(run(`observedDryAreas.has(area)`));
 assert.equal(run(`observedDryAreas.size`),1);
 run(`showMap(false)`);
 assert(run(`$('modalBody').innerHTML.includes('探索済み・素材切れを確認')`));
});
test('the scouted area leaves batch recommendations, but remains accessible and unchanged by hidden stock',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=3;matchClock.sectionEndsAt=gameNow()+40000;
 S.place='森林区画';var plan={missing:{wood:1,stone:1,branch:1,water:1}}, first=craftMapBatchAreas(plan), area=first[0].area;
 var before=JSON.stringify(first);for(const obj of Object.values(regionObjects).flat())obj.taken=true;`);
 assert(run(`before===JSON.stringify(craftMapBatchAreas(plan))`));
 run(`S.place=area;noteDrySearch();showMap(false)`);
 assert(run(`!craftMapBatchAreas(plan).some(x=>x.area===area)`));
 assert(run(`$('modalBody').innerHTML.includes(area)&&$('modalBody').innerHTML.includes('探索済み・素材切れを確認')`));
 run(`presentSearchBatch([{id:'wood',area,count:1,dropped:true,uid:'test-drop'}]);`);
 assert(run(`observedDryAreas.has(area)`));
 run(`presentSearchBatch([{id:'wood',area,count:1,dropped:false,uid:'test-normal'}]);`);
 assert(run(`!observedDryAreas.has(area)&&before===JSON.stringify(craftMapBatchAreas(plan))`));
});
test('known findings in the local stock do not create a new false dry mark',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();S.place='森林区画';S.found=[{id:'wood',area:S.place,taken:false}];noteDrySearch();`);
 assert.equal(run(`observedDryAreas.size`),0);
});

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
test('a focused material can be searched from the map filter, using exactly the regular search',()=>{
 const {run}=harness();
 const setup=`Math.random=()=>.61;startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+50000;
 setCraftTarget('medical_stone');S.place=craftTargetSources('cell').areas[0];
 matchClock.blocked=[];matchClock.nextBlocked=[];for(const a of comActors)a.place='待機所';S.st=20;S.hp=80;gameSetTimeout=()=>{};`;
 run(setup);
 run(`showMap(false);var current=Object.keys(regionStock).indexOf(S.place);`);
 assert(run(`$('modalBody').innerHTML.includes('data-map-search-current')`));
 run(`chooseMapMaterial('cell');var before=[S.place,S.hp,S.st],cost=searchStaminaCost(S);`);
 assert(run(`$('modalBody').innerHTML.includes('data-map-search-current')`));
 assert(run(`$('modalBody').innerHTML.includes('searchFocusedMap('+current+')')`));
 run(`searchFocusedMap(current);searchFocusedMap(current)`);
 assert(run(`S.st===before[2]-cost&&S.hp===before[1]&&S.place===before[0]&&S.busy`));
 assert(!run(`$('back').classList.contains('on')`));
 run(`S.busy=false;showMap(false);S.enemy=true;var blockedBefore=S.st;searchFocusedMap(current);`);
 assert(run(`S.enemy&&S.st===blockedBefore&&$('back').classList.contains('on')`));
 for(const blocked of ["S.st=0","matchClock.nextBlocked=[S.place]","observedDryAreas.add(S.place)","S.injuryUntil=gameNow()+5000","S.recoveryMode='stamina'"]){
   const q=harness().run;q(setup+`showMap(false);chooseMapMaterial('cell');`+blocked+`;showMap(false);`);
   assert(!q(`$('modalBody').innerHTML.includes('data-map-search-current')`),blocked);
 }
});
test('the unfiltered pinned-goal map can search a useful current area without extra material selection',()=>{
 const show=`Math.random=()=>.61;startSelectedCharacter();S.bag=[];syncInventory();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+50000;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place=craftTargetSources('cell').areas[0];for(const c of comActors)c.place='待機所';S.st=20;S.hp=80;gameSetTimeout=()=>{};setCraftTarget('medical_stone');showMap(false);
 var idx=Object.keys(regionStock).indexOf(S.place),cost=searchStaminaCost(S),place=S.place;`;
 const {run}=harness();run(show);
 assert(run(`!mapFocusedMaterial&&$('modalBody').innerHTML.includes('data-map-search-current')`));
 run(`searchFocusedMap(idx);searchFocusedMap(idx)`);
 assert(run(`S.st===20-cost&&S.place===place&&S.hp===80&&S.busy`));
 for(const block of [`S.pendingFound={id:'stone',count:1}`,`S.enemy=true`,`observedDryAreas.add(S.place)`,`matchClock.nextBlocked=[S.place]`,`clearCraftTarget()`]){
  const q=harness().run;q(show+block+`;showMap(false);searchFocusedMap(idx)`);
  assert(q(`S.st===20&&!$('modalBody').innerHTML.includes('searchFocusedMap(')`),block);
 }
});

test('urgent map refresh preserves expanded guide, scrolling and the same viable control',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=3;matchClock.sectionEndsAt=gameNow()+40000;
 S.place='森林区画';setCraftTarget('medical_stone');showMap(false);
 var oldGuide={open:true},newGuide={open:false},box={scrollTop:112},oldCard={dataset:{mapIndex:'5'}},newCard={disabled:false},focuses=[];
 var selectBody=$('modalBody'),phase=0;
 document.activeElement=oldCard;
 selectBody.querySelector=sel=>sel==='.bp-map-guidance'?(phase?newGuide:oldGuide):sel==='[data-map-index="5"]'?(phase?newCard:oldCard):null;
 document.querySelector=sel=>sel==='.modal'?box:null;
 newCard.focus=opts=>focuses.push(['card',opts.preventScroll]);$('modalCloseBtn').focus=opts=>focuses.push(['close',opts.preventScroll]);
 var renderMapOriginal=showMap;showMap=(sync)=>{if(sync!==false)throw Error('must not advance clock');renderMapOriginal(sync);phase=1;box.scrollTop=0;};refreshOpenMap();`);
 assert(run(`newGuide.open&&box.scrollTop===112&&JSON.stringify(focuses)==='[["card",true]]'`));
 run(`phase=0;newGuide.open=false;newCard.disabled=true;refreshOpenMap();`);
 assert(run(`newGuide.open&&box.scrollTop===112&&JSON.stringify(focuses)==='[["card",true],["close",true]]'`));
});

test('map repaint keeps a selected on-screen destination within the modal when legal exits reorder',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=3;S.place='森林区画';showMap(false);
 var moves=[],phase=0,top=60,after=-20,rect=(t,b)=>({top:t,bottom:b,height:b-t});
 var box={scrollTop:130,getBoundingClientRect:()=>rect(15,245)};
 var oldCard={dataset:{mapIndex:'5'},getBoundingClientRect:()=>rect(top,top+50)};
 var newCard={disabled:false,getBoundingClientRect:()=>rect(after,after+50),focus:o=>moves.push(o.preventScroll)};
 document.activeElement=oldCard;document.querySelector=sel=>sel==='.modal'?box:null;
 $('modalBody').querySelector=sel=>sel==='[data-map-index="5"]'?(phase?newCard:oldCard):null;
 var actual=showMap;showMap=(sync)=>{if(sync!==false)throw Error('clock advanced');actual(false);phase=1;box.scrollTop=0;};`);
 run('refreshOpenMap()');assert.equal(run('box.scrollTop'),93);assert.equal(run('moves.join()'),'true');
 run('phase=0;box.scrollTop=130;after=225;refreshOpenMap()');assert.equal(run('box.scrollTop'),162);
 run('phase=0;box.scrollTop=130;top=-4;refreshOpenMap()');assert.equal(run('box.scrollTop'),130);
 run('phase=0;box.scrollTop=130;top=60;after=25;refreshOpenMap()');assert.equal(run('box.scrollTop'),130);
 run('phase=0;box.scrollTop=130;after=225;newCard.disabled=true;refreshOpenMap()');assert.equal(run('box.scrollTop'),130);
 assert.equal(run("S.place==='森林区画'"),true);
});

test('without a pinned goal the ordinary map can explore the current area with one normal action',()=>{
 const setup=`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+50000;
 S.place='森林区画';S.st=20;S.hp=80;matchClock.blocked=[];matchClock.nextBlocked=[];
 gameSetTimeout=()=>{};showMap(false);var here=Object.keys(regionStock).indexOf(S.place),cost=searchStaminaCost(S),clock=matchClock.sectionEndsAt;`;
 const {run}=harness();run(setup);
 assert(run(`!S.craftTarget&&$('modalBody').innerHTML.includes('searchMapCurrent('+here+')')`));
 run('searchMapCurrent(here+1)');
 assert(run(`S.st===20&&!S.busy&&$('back').classList.contains('on')`));
 run('searchMapCurrent(here);searchMapCurrent(here)');
 assert(run(`S.st===20-cost&&S.place==='森林区画'&&S.hp===80&&S.busy&&matchClock.sectionEndsAt===clock&&!$('back').classList.contains('on')`));
 for(const [block,refresh] of [
  ['S.enemy=true',false],['S.pendingFound={id:"wood"}',true],[`var corpse=createCorpse('player','QA',S.place,[{id:'wood',count:1}]);S.corpseVisit={id:corpse.id,token:1}`,true],
  ['S.st=0',true],['S.injuryUntil=gameNow()+5000',true],['S.recoveryMode="stamina";S.recoveryTickAt=gameNow()',true],
  ['observedDryAreas.add(S.place)',true],['matchClock.nextBlocked=[S.place]',false],['matchClock.section=0',true],
  ['matchClock.ended=true',true],['setCraftTarget("medical_stone")',true]
 ]){
  const q=harness().run;q(setup+`var charge=S.st;`+block+`;var blockedCharge=S.st;`+(refresh?'showMap(false);':'')+'searchMapCurrent(here);');
  assert(q(`!S.busy&&S.st===blockedCharge`),block);
  if(refresh)assert(q(`!$('modalBody').innerHTML.includes('searchMapCurrent('+here+')')`),block);
 }
});

test('Explore labels previously observed dry stock without disabling or bundling the next action',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=1;matchClock.sectionEndsAt=gameNow()+40000;
 S.place='森林区画';S.st=100;S.hp=80;var area=S.place;
 for(const c of comActors)c.place='商業区画';
 regionObjects[area].length=0;gameSetTimeout=cb=>cb();Math.random=()=>.95;primary();refresh();`);
 assert.equal(run(`$('mainBtn').textContent`),'⌕ 探索');
 run(`Math.random=()=>.6;primary();refresh();`);
 assert.equal(run(`$('mainBtn').textContent`),'探索・素材切れ');
 assert.match(run(`combatPrimaryAttackLabel(S,false,null).label`),/落とし物や敵/);
 run(`var after=S.st;primary();refresh();`);
 assert(run(`S.place===area&&S.st===after-searchStaminaCost(S)&&!S.enemy`));
 assert.equal(run(`$('mainBtn').disabled`),false);
 for(const [setup,label] of [
  [`S.st=0;S.hp=80`,/HP−/],
  [`S.st=0;S.hp=1`,/脱落/],
  [`S.st=100;S.hp=80;S.injuryUntil=gameNow()+5000`,/HP−/],
  [`S.st=100;S.hp=80;S.injuryUntil=0;S.pendingFound={id:'wood'}`,/⌕ 探索/],
  [`S.pendingFound=null;S.place='商業区画'`,/⌕ 探索/],
  [`S.place=area;presentSearchBatch([{id:'wood',area,count:1,dropped:false,uid:'local-test'}])`,/⌕ 探索/]
 ]){run(setup+';refresh();');assert.match(run(`$('mainBtn').textContent`),label,setup);}
});

const ordinaryWithPin=`Math.random=()=>.61;startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+50000;
 matchClock.blocked=[];matchClock.nextBlocked=[];for(const a of comActors)a.place='待機所';
 S.bag=[];syncInventory();S.st=20;S.hp=80;gameSetTimeout=()=>{};
 setCraftTarget('medical_stone');var useful=craftTargetAreaNeeds();
 S.place=Object.keys(regionStock).find(area=>!useful[area]?.length);
 var here=Object.keys(regionStock).indexOf(S.place),place=S.place,cost=searchStaminaCost(S),clock=matchClock.sectionEndsAt;
 showMap(false);chooseMapMaterial('cell');`;
test('a pinned goal and a different filtered resource do not remove ordinary one-tap search',()=>{
 const {run}=harness();run(ordinaryWithPin);
 assert(run(`S.craftTarget==='medical_stone'&&mapFocusedMaterial==='cell'`));
 assert(run(`($('modalBody').innerHTML.match(/data-map-search-current/g)||[]).length===1&&$('modalBody').innerHTML.includes('現在地を通常探索')`));
 run(`searchMapCurrent(here,'medical_stone','cell');searchMapCurrent(here,'medical_stone','cell')`);
 assert(run(`S.busy&&S.st===20-cost&&S.hp===80&&S.place===place&&S.craftTarget==='medical_stone'&&matchClock.sectionEndsAt===clock`));
});
test('an outdated ordinary button cannot use a turn after a filter, goal, or legal action changes',()=>{
 for(const d of [
   'mapFocusedMaterial=null','clearCraftTarget()','S.enemy=true','S.busy=true',
   'matchClock.nextBlocked=[S.place]','observedDryAreas.add(S.place)','S.pendingFound={id:"wood",count:1}'
 ]){
  const {run}=harness();run(ordinaryWithPin+d+`;searchMapCurrent(here,'medical_stone','cell');`);
  assert(run(`S.st===20&&S.hp===80&&S.place===place&&matchClock.sectionEndsAt===clock`),d);
 }
});

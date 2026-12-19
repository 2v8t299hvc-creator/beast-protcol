const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function scene(){
 const {run}=harness();run(`selectedCharacter='kaito';startSelectedCharacter();initializeComActors(PLAYABLE_CHARACTERS.length-1);
 var a=comActors.find(x=>x.character==='raz'), d=drones.bird, now=gameNow(),home='森林区画';
 Object.assign(matchClock,{section:3,sectionEndsAt:now+120000,blocked:[],nextBlocked:[]});
 for(const x of comActors)x.place='待機所';
 Object.assign(a,{place:home,equipment:{weapon:'practice_gauntlet'},equipmentAmmo:{},equipmentEffects:{},bag:[],st:80,enemy:null,opponent:null,loot:null,leaveDanger:false,moveDecisionReadyAt:0});
 a.hp=actorMax(a,'hp'); S.place='待機所';syncInventory(a);
 var mark=createCorpse('player','先に印を付けた戦利品',home,[{id:'cloth',count:1}],now);
 SKILL_BEHAVIORS.death_scent.execute(a,now);
 var searches=matchStats(a).searches||0;
 Math.random=()=>.999;attackRoll=()=>-1;
 `);return run;
}
test('live drone encounter takes a single attack and leaves the marked corpse for later',()=>{
 const r=scene();r(`Object.assign(d,{spawned:true,area:home,generation:12,hp:1});
  a.enemy={kind:'bird',generation:12};stepCom(a,now);`);
 assert.equal(r('d.spawned'),false);
 assert.equal(r('matchStats(a).droneKills'),1);assert.equal(r('(matchStats(a).searches||0)-searches'),0);
 assert(r('a.scentCorpseIds.includes(mark.id)&&a.scentDiscoveryBoost'));
 assert.equal(r('mark.items.length'),1);
});
test('following through on flight moves once without using the local mark',()=>{
 const r=scene();r('a.leaveDanger=true;stepCom(a,now)');
 assert(r('a.place!==home'));assert.equal(r('matchStats(a).moves'),1);
 assert.equal(r('(matchStats(a).searches||0)-searches'),0);assert(r('a.scentCorpseIds.includes(mark.id)'));
});
test('free to search: Raz discovers the mark using a separate paid action',()=>{
 const r=scene();r('stepCom(a,now)');
 assert.equal(r('a.loot===mark.id'),true);assert.equal(r('(matchStats(a).searches||0)-searches'),1);
 assert.equal(r('matchStats(a).moves||0'),0);assert.equal(r('a.scentDiscoveryBoost'),false);
});

const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function setup(){
 const {run}=harness();run(`startSelectedCharacter();matchClock.section=4;matchClock.sectionEndsAt=gameNow()+50000;matchClock.competitive=true;matchClock.nextBlocked=[];
 var now=gameNow(), a=comActors[0],speaker=comActors[1],room='森林区画', loud='山岳区画', quiet='海岸区画';
 var closeExcept=(...areas)=>{matchClock.blocked=Object.keys(regionStock).filter(x=>![room,...areas].includes(x));};
 closeExcept(loud,quiet);
 Object.assign(a,{character:'bjorn',preferredWeaponType:'hammer',place:room,hp:50,st:80,equipment:{},equipmentAmmo:{},inventory:{},bag:[],visited:{},exhausted:{},dangerAreas:{},previousArea:null,moveDecisionReadyAt:0,leaveDanger:false});
 Object.assign(speaker,{place:loud,hp:50,equipment:{weapon:'practice_gun'}});
 var plan={id:null,missing:{},needed:{},crafts:[]};
 a.visited[quiet]=10; Math.random=()=>.1;
 var retreat=()=>comMove(a,now,'退避',plan,true);
 var emit=()=>emitCombatSound(speaker,'gun',now);
 `);return run;
}
test('fresh sound favors a quiet retreat without changing cost, visibility, or ordinary material routes',()=>{
 const normal=setup();normal('retreat()');assert.equal(normal('a.place'),normal('loud'));
 const heard=setup();heard('emit();retreat()');assert.equal(heard('a.place'),heard('quiet'));
 assert.equal(heard('a.st'),normal('a.st'));assert.equal(heard('a.opponent'),null);
 const ordinary=setup();ordinary("emit();comMove(a,now,'素材探し',plan)");assert.equal(ordinary('a.place'),ordinary('loud'));
});
test('stale, future and the sole remaining exit never keep COM in the danger zone',()=>{
 for(const action of ['emit();now+=12000','emit();now-=1','emit();closeExcept(loud)','emit();matchClock.nextBlocked=[quiet]','emit();a.dangerAreas[quiet]=now+5000']){
  const r=setup();r(action);assert(r('retreat()'),action);assert.equal(r('a.place'),r('loud'),action);
 }
 const r=setup();r('emit();matchClock.nextBlocked=[loud]');assert(r('retreat()'));assert.equal(r('a.place'),r('quiet'));
});

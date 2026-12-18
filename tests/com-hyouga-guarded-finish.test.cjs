const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function scene(){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=3;matchClock.sectionEndsAt=gameNow()+50000;matchClock.blocked=[];matchClock.nextBlocked=[];matchClock.competitive=true;
 var a=comActors[0],b=comActors[1],n=gameNow();a.character='snow_leopard';b.character='kaito';
 a.place=b.place='山岳区画';S.place='森林区画';a.hp=actorMax(a,'hp');a.st=actorMax(a,'stamina');
 a.bag=[];syncInventory(a);a.equipment={};a.characterSkillReadyAt=0;a.combatReadyAt=0;a.masteryAttacks={fist:30};
 b.equipment={arm:'silver_bracelet'};b.equipmentEffects={};b.bag=[];
 attackRoll=()=>-1;combatDamage=()=>20;Math.random=()=>.995;rollBodyInjury=()=>false;
 observeOpponent(a,b,n);var normal=weakestGuardedPvpHit(a,b,n),active=weakestGuardedPvpHit(a,b,n,{multiplier:1.1});
 b.hp=normal;`);
 return run;
}
test('Hyouga COM uses a reliably finishing normal attack where visible silver armour would stop the skill',()=>{
 const r=scene();assert.equal(r('normal'),10);assert.equal(r('active'),8);
 assert.equal(r("comCharacterSkill(a,n,b,'player')"),null);
 r(`var strikes=0,originalAttack=actorAttack;actorAttack=(...args)=>{if(args[0]===a)strikes++;return originalAttack(...args)};a.pvpAction={targetId:b.id,dueAt:n};comFightOpponent(a,n);`);
 assert.equal(r('b.hp'),0);assert.equal(r('a.characterSkillReadyAt'),0);
 assert.equal(r('strikes'),1);
 assert.equal(r('a.matchStats.recoveryItems||0'),0);
 assert.equal(r('a.combatReadyAt'),r('n+1000'));
 const control=scene();
 control(`var direct=actorAttack(a,b,n,false,'white_target');`);
 assert(control('direct.guarded&&direct.damage===active&&b.hp===normal-active&&a.characterSkillReadyAt>n'));
});
test('do not withhold the active by assuming guard, missing sight or an unknown lifeline',()=>{
 for(const change of ["b.equipment={}","b.hp=active","b.hp=normal+1","a.opponent=null","b.equipment.accessory='life_death_scales'"]){
  const r=scene();r(change);
  assert.equal(r("comCharacterSkill(a,n,b,'player')"),'white_target',change);
 }
 const r=scene();
 assert.equal(r("comCharacterSkill(a,n,b,'drone')"),'white_target');
 r(`Object.defineProperty(b,'characterSkillReadyAt',{get(){throw Error('hidden cooldown');}})`);
 assert.equal(r("comCharacterSkill(a,n,b,'player')"),null);
});

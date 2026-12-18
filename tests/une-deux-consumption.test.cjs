const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function setup(){const h=harness();h.run(`selectedCharacter='flugel';startSelectedCharacter();matchClock.section=1;matchClock.competitive=false;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';S.hp=100000;S.equipment={weapon:'practice_sword'};S.equipmentEffects={};S.masteryAttacks={slash:30};
 var a=comActors[0],third=comActors[1];for(const x of [a,third]){x.place=S.place;x.hp=100000;x.equipment={weapon:'practice_sword'};x.equipmentEffects={};x.masteryAttacks={slash:30}}
 var d=drones.bird;Object.assign(d,{spawned:true,hp:100000,area:S.place,generation:1});
 Math.random=()=>.5;attackRoll=()=>0;attackCritical=()=>false;rollCritical=()=>false;rollBodyInjury=()=>false;combatDamage=()=>20;damageToDrone=()=>20;
 `);return h;}
test('initial hit applies posture; only the first follow-up receives the bonus',()=>{
 const {run}=setup();run("var initial=actorAttack(S,a,1000,false,'une_deux')");assert.equal(run('initial.damage'),15);assert(run('postureBonus(S,a,1001)'));
 assert.equal(run('a.postureBreaks[S.id]'),7000);assert(run('attackCriticalChance(S,\'slash\',null,a,1001)>=.25'));
 run('var first=actorAttack(S,a,2000),second=actorAttack(S,a,3000)');assert.equal(run('first.damage'),34);assert.equal(run('second.damage'),20);assert(!run('postureBonus(S,a,3000)'));
 assert(run('attackCriticalChance(S,\'slash\',null,a,3000)<.25'));
});
test('guarded follow-ups and third-party attacks clear all posture sources',()=>{
 const {run}=setup();run("actorAttack(S,a,1000,false,'une_deux');actorAccuracyBonus=()=>-100;var guarded=actorAttack(S,a,2000)");assert(run('guarded.guarded'));assert(!run('postureBonus(S,a,2001)'));
 run("actorAccuracyBonus=()=>0;S.characterSkillReadyAt=0;actorAttack(S,a,3000,false,'une_deux');a.postureBreaks.extra=9000;var other=actorAttack(third,a,4000)");assert.equal(run('other.damage'),20);assert.equal(run('Object.keys(a.postureBreaks).length'),0);
});
test('drone targets consume posture after the boosted hit; time expiry remains six seconds',()=>{
 const {run}=setup();run("var initial=strikeDrone(S,d,1000,'une_deux')");assert.equal(run('initial.damage'),15);assert(run('postureBonus(S,d,1001)'));
 run('var boosted=strikeDrone(S,d,2000),normal=strikeDrone(S,d,3000)');assert.equal(run('boosted.damage'),34);assert.equal(run('normal.damage'),20);
 run("S.characterSkillReadyAt=0;actorAttack(S,a,4000,false,'une_deux')");assert(run('postureBonus(S,a,9999)'));assert(!run('postureBonus(S,a,10000)'));
 run('var expired=actorAttack(S,a,10000)');assert.equal(run('expired.damage'),20);
});
test('drone counters remove posture but poison decay and exploration costs do not',()=>{
 const {run}=setup();run('S.postureBreaks={[a.id]:9000};var counter=droneCounterDamage(DRONE_DEFS.bird,S,1000)');assert(run('counter>0'));assert.equal(run('Object.keys(S.postureBreaks).length'),0);
 run("S.postureBreaks={[a.id]:9000};applyStatus('purplePoison',1000,S);updateStatusEffects(2000,S);paySearchCost(S,2000)");assert(run('postureBonus(a,S,2001)'));
});
test('in a multi-shot attack, only one projectile benefits and the description states the limit',()=>{
 const {run}=setup();run("actorAttack(S,a,1000,false,'une_deux');S.character='bat';S.equipment.weapon='practice_gun';S.equipmentAmmo.weapon=3;S.characterSkillReadyAt=0;var volley=executeDanse(S,a,2000)");
 assert.equal(run('volley.shots.length'),3);assert(run('volley.shots[0].damage>volley.shots[1].damage'));assert.equal(run('volley.shots[1].damage'),run('volley.shots[2].damage'));
 assert(run("CHARACTER_SKILL_BY_ID.une_deux.description.includes('攻撃を1回受けると解除')"));
});

test('Flugel COM preserves the weaker opening when a normal hit can finish, but follows up when useful',()=>{
 const {run}=harness();
 run(`selectedCharacter='kaito';startSelectedCharacter();matchClock.section=3;matchClock.competitive=true;matchClock.sectionEndsAt=1000000;
 matchClock.blocked=[];matchClock.nextBlocked=[];
 var n=1000, actor=comActors[0],target=comActors[1];
 actor.character='flugel';target.character='kaito';actor.place=target.place='山岳区画';
 actor.hp=actorMax(actor,'hp');actor.st=actorMax(actor,'stamina');actor.equipment={};target.equipment={};
 actor.characterSkillReadyAt=0;actor.combatReadyAt=0;target.hp=19;
 attackRoll=()=>0;combatDamage=()=>20;Math.random=()=>.5;
 observeOpponent(actor,target,n);`);
 assert.equal(run("comCharacterSkill(actor,n,target,'player')"),null);
 assert.equal(run("playerCombatRound(actor,target,n,false,comCharacterSkill(actor,n,target,'player')).first.dealt"),19);
 assert.equal(run('target.hp'),0);assert.equal(run('actor.characterSkillReadyAt'),0);
 run('target.hp=46;actor.combatReadyAt=0;observeOpponent(actor,target,n+1000)');
 assert.equal(run("comCharacterSkill(actor,n+1000,target,'player')"),'une_deux');
 const opening=run("playerCombatRound(actor,target,n+1000,false,comCharacterSkill(actor,n+1000,target,'player')).first");
 assert.equal(opening.dealt,15);assert.equal(run('postureBonus(actor,target,n+2001)'),true);
 run('observeOpponent(actor,target,n+4200)');
 assert.equal(run("playerCombatRound(actor,target,n+4200,false,comCharacterSkill(actor,n+4200,target,'player')).first.dealt"),31);
 assert.equal(run('target.hp'),0);
});
test('COM keeps the opener when too little time or stamina remains or another mark is active',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=3;matchClock.competitive=true;matchClock.sectionEndsAt=5000;
 var n=1000,actor=comActors[0],target=comActors[1];
 actor.character='flugel';actor.place=target.place='山岳区画';actor.equipment={};target.equipment={};actor.characterSkillReadyAt=0;
 actor.hp=actorMax(actor,'hp');actor.st=80;target.hp=40;combatDamage=()=>20;
 observeOpponent(actor,target,n);`);
 const pick=()=>run("comCharacterSkill(actor,n,target,'player')");
 assert.equal(pick(),'une_deux');
 run('actor.st=0');assert.equal(pick(),null);run('actor.st=80;matchClock.nextBlocked=[actor.place];matchClock.sectionEndsAt=2500');assert.equal(pick(),null);
 run('matchClock.sectionEndsAt=10000;target.postureBreaks={[actor.id]:n+2000}');assert.equal(pick(),null);
 run('target.postureBreaks={};actor.opponent=null');assert.equal(pick(),null);
 assert.equal(run("comCharacterSkill(actor,n,drones.bird,'drone')"),'une_deux');
});
test('against a discovered drone, COM saves Une-deux only for the weakest guarded one-hit finish',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=4;matchClock.blocked=[];matchClock.nextBlocked=[];
 var n=1000,a=comActors[0],d=drones.dog;
 a.character='flugel';a.place='森林区画';a.equipment={weapon:'practice_sword'};a.hp=150;a.st=80;a.characterSkillReadyAt=0;
 Object.assign(d,{spawned:true,area:a.place,hp:10,generation:1});
 a.enemy={kind:d.kind,generation:1};
 damageToDrone=()=>20;attackRoll=()=>-1;Math.random=()=>.995;rollBodyInjury=()=>false;
 `);
 assert.equal(run("comCharacterSkill(a,n,d,'drone')"),null);
 run("d.hp=11");assert.equal(run("comCharacterSkill(a,n,d,'drone')"),'une_deux');
 run("d.hp=10;d.diamondMantle=true");assert.equal(run("comCharacterSkill(a,n,d,'drone')"),'une_deux');
 run("d.diamondMantle=false;a.enemy.generation=2");assert.equal(run("comCharacterSkill(a,n,d,'drone')"),'une_deux');
 run("a.enemy.generation=1;var result=strikeDrone(a,d,n,comCharacterSkill(a,n,d,'drone'))");
 assert(run("result.guarded&&result.damage===10&&result.defeated&&a.characterSkillReadyAt===0"));
});

test('Flugel skips the setup in the last seconds of the match, even without a local evacuation warning',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=FINAL_SECTION-1;matchClock.competitive=true;matchClock.sectionEndsAt=2200;
 matchClock.blocked=[];matchClock.nextBlocked=[];
 var n=1000,actor=comActors[0],target=comActors[1];
 actor.character='flugel';actor.place=target.place='山岳区画';actor.equipment={};target.equipment={};actor.characterSkillReadyAt=0;
 actor.hp=actorMax(actor,'hp');actor.st=80;target.hp=40;combatDamage=()=>20;attackRoll=()=>0;Math.random=()=>.5;
 observeOpponent(actor,target,n);`);
 const choose=()=>run("comCharacterSkill(actor,n,target,'player')");
 assert.equal(choose(),null);
 run('matchClock.sectionEndsAt=15000');assert.equal(choose(),'une_deux');
 run('matchClock.section=3;matchClock.sectionEndsAt=2200');assert.equal(choose(),'une_deux');
 run('matchClock.section=FINAL_SECTION-1;var before=actor.st;var strike=playerCombatRound(actor,target,n,false,comCharacterSkill(actor,n,target,"player")).first;');
 assert(run('strike.damage===20&&target.hp===20&&actor.characterSkillReadyAt===0'));
 assert(run('!postureBonus(actor,target,n)&&actor.st===before&&(actor.matchStats.recoveryItems||0)===0'));
});

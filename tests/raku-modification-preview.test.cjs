const {test}=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function setup(){
 const {run}=harness();run(`selectedCharacter='raku';startSelectedCharacter();var now=gameNow();Date.now=()=>now;matchClock.section=2;matchClock.sectionEndsAt=now+999999;
  matchClock.nextBlocked=[];matchClock.blocked=[];for(const a of comActors)a.nextActionAt=now+999999;
  S.place='山岳区画';S.equipment={weapon:'practice_gun'};S.equipmentAmmo={weapon:20};S.equipmentEffects={weapon:equipmentInstanceEffects('practice_gun',{durability:2,wearAttacks:41})};
  S.modificationStacks=1;S.characterFieldReadyAt=0;S.recoveryMode='stamina';S.st=30;S.recoveryTickAt=now+1000;
  var calls=0;Math.random=()=>{calls++;return 0};`);return run;
}
test('view all possible guns without drawing, stopping rest, or touching the old gun; close is a choice',()=>{
 const run=setup();run('useCharacterFieldSkill()');
 assert.equal(run('$("modalTitle").textContent'),'改造：候補を比較');
 for(const exp of ['ハンドガン','ライフル','耐久2/10','耐久10/10','今の武器を残す','等確率'])assert(run('$("modalBody").innerHTML').includes(exp),exp);
 assert.equal(run('calls'),0);assert.equal(run('S.characterFieldReadyAt'),0);assert.equal(run('S.recoveryMode'),'stamina');
 run('var old=modificationPreview.serial;closeModal();confirmWeaponModification(old)');
 assert.equal(run('calls'),0);assert.equal(run('S.equipment.weapon'),'practice_gun');assert.equal(run('S.recoveryMode'),'stamina');
});
test('confirm once uses the existing uniform pool with the previewed cap and fresh durability',()=>{
 for(const [choice,id] of [[0,'handgun'],[.999,'rifle']]){
  const run=setup();run(`Math.random=()=>{calls++;return ${choice}};useCharacterFieldSkill();var old=modificationPreview.serial;confirmWeaponModification(old);confirmWeaponModification(old)`);
  assert.equal(run('S.equipment.weapon'),id);assert.equal(run('calls'),1);
  assert.equal(run('S.equipmentAmmo.weapon'),run('Math.min(20,weaponCapacity(S.equipment.weapon))'));
  assert.equal(run('equipmentState(S,"weapon").durability'),10);assert.equal(run('S.modificationStacks'),1);
  assert.equal(run('S.characterFieldReadyAt'),run('now+90000'));assert.equal(run('S.recoveryMode'),null);
 }
});
test('a moved, cooled, replaced, depleted, or covered preview cannot spend the skill',()=>{
 for(const patch of ['S.equipmentAmmo.weapon=2','S.equipmentEffects.weapon=equipmentInstanceEffects("practice_gun")','S.modificationStacks=0',
  'S.place="森林区画"','S.actionToken++','S.characterFieldReadyAt=now+10','S.enemy=true','modal("別画面","")']){
  const run=setup();run('useCharacterFieldSkill();var old=modificationPreview.serial;'+patch+';confirmWeaponModification(old)');
  assert.equal(run('calls'),0,patch);assert.equal(run('S.equipment.weapon'),'practice_gun',patch);
 }
});
test('modification displays both choices together before optional details without hiding the loss of the original',()=>{
 const r=setup();r('useCharacterFieldSkill()');const m=r('$("modalBody").innerHTML');
 assert.match(m,/元の武器・個体強化は引き継ぎません/);
 assert(m.indexOf('元の武器・個体強化は引き継ぎません')<m.indexOf('data-modification-confirm'));
 assert(m.indexOf('data-modification-confirm')<m.indexOf('data-modification-candidate'));
 assert(m.indexOf('data-modification-confirm')<m.indexOf('<details class="bp-mod-extra">'));
 assert.match(m,/装填済みの残弾/);assert.match(m,/累積スタック/);
 assert.equal(r('calls'),0);
});

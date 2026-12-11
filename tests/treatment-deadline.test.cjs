const {harness}=require('./helpers/game-harness.cjs');
const assert=require('node:assert/strict'),test=require('node:test');
test('only imminent closure at the current location compares exact injury recovery duration',()=>{
 const {run}=harness();
 run("startSelectedCharacter();S.place='山岳区画';S.equipment={};S.bodyInjuries={hand:{at:gameNow()}};var now=gameNow();matchClock.section=2;matchClock.sectionEndsAt=now+10000;matchClock.nextBlocked=[S.place];var oldHp=S.hp;");
 assert.equal(run('treatmentDeadline(now).urgent'),true);
 assert.match(run('treatmentDeadline(now).text'),/10秒.*移動を優先/);
 assert.equal(run('treatmentDeadline(now-1).urgent'),false);
 assert.match(run('treatmentDeadline(now-1).text'),/1秒未満/);
 run("var improved=Object.keys(EQUIPMENT_SPECIAL_EFFECTS).find(id=>EQUIPMENT_SPECIAL_EFFECTS[id].injuryTreatmentReduction===9000);S.equipment.body=improved;");
 assert.equal(run('bodyTreatmentDuration(S)'),1000);assert.match(run('treatmentDeadline(now).text'),/約9秒/);
 assert.match(run('treatmentDeadlineHTML()'),/移動先を確認/);
 assert.equal(run('S.hp===oldHp&&!S.bodyTreatment'),true);
 run("matchClock.nextBlocked=['工業区画'];");
 assert.equal(run('treatmentDeadline(now)'),null);
 assert.match(run('treatmentDeadlineHTML()'),/treatmentEscapeMap[^>]*hidden/);
});

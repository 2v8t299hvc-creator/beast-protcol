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

test('treatment buttons identify the part and begin exactly that treatment without changing HP or ST',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();closeModal();comActors.length=0;matchClock.competitive=false;matchClock.section=2;matchClock.blocked=[];matchClock.nextBlocked=[];matchClock.sectionEndsAt=gameNow()+60000;
 S.place='山岳区画';S.equipment={};S.enemy=false;S.busy=false;S.bodyInjuries=Object.fromEntries(Object.keys(BODY_INJURIES).map(x=>[x,{at:gameNow()}]));S.hp=88;S.st=47;skill();`);
 const html=run("$('modalBody').innerHTML");
 assert.equal((html.match(/data-treatment-part=/g)||[]).length,4);
 assert.match(html,/1か所 10秒/);
 assert.match(html,/足の怪我を10秒で治療/);
 assert.match(html,/消費スタミナ＋1/);
 assert.equal(run('!!S.bodyTreatment'),false);
 run("treatBodyInjury('leg')");
 assert.equal(run('S.bodyTreatment.part'),'leg');
 assert.equal(run('S.hp'),88);assert.equal(run('S.st'),47);
 run('updateBodyTreatment(S,S.bodyTreatment.dueAt)');
 assert.equal(run("hasBodyInjury(S,'leg')"),false);assert.equal(run("hasBodyInjury(S,'hand')"),true);
});

const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
test('all-zone closure reports a match draw even after the player has already lost',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();var now=gameNow();matchClock.section=FINAL_SECTION-1;
 matchClock.sectionEndsAt=now;matchClock.nextBlocked=Object.keys(regionStock);
 eliminatePlayer('試験：先に脱落');syncMatchClock(now);`);
 assert(run('matchClock.ended'));assert.equal(run('matchClock.result'),'eliminated');
 assert(run('matchClock.record.terminalDraw'));assert(run('playJournal.terminalDraw'));
 assert.equal(run('playJournal.events.at(-1).data.terminalDraw'),true);
 assert.match(run("$('modalTitle').textContent"),/引き分け/);
 assert.match(run("$('modalBody').innerHTML"),/あなたは途中で脱落/);
 run('showMatchReport()');assert.match(run("$('modalBody').innerHTML"),/引き分け/);
});
test('a real surviving COM winner and a player who reached the deadline remain distinct',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;S.hp=0;matchClock.result='eliminated';
 comActors.forEach((a,i)=>{a.hp=i===0?15:0});checkVictory();`);
 assert(run('matchClock.winnerId'));assert(!run('matchClock.record.terminalDraw'));
 assert.match(run("$('modalTitle').textContent"),/の勝利/);
 const b=harness().run;b('startSelectedCharacter();S.place="山岳区画";finishMatch()');
 assert.equal(b('matchClock.result'),'draw');assert.doesNotMatch(b("$('modalBody').innerHTML"),/あなたは途中で脱落/);
});

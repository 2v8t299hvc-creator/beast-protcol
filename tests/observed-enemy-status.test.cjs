const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
test('inspection lists only last-observed enemy wounds and current effects, with no action cost',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';S.busy=false;var enemy=comActors[0];enemy.place=S.place;
 enemy.bodyInjuries={head:{at:gameNow()},torso:{at:gameNow()}};
 enemy.slowUntil=gameNow()+2500;enemy.slowActionDelayMs=500;enemy.frozenUntil=gameNow()+1500;
 discoverOpponent(enemy);var before=[S.hp,S.st,S.enemyPlayerId,S.actionToken].join(':');
 enemy.bodyInjuries={leg:{at:gameNow()}};enemy.slowUntil=0;showEnemyStatus();`);
 const text=run("$('modalBody').innerHTML");
 assert.match(text,/頭の怪我：命中率－10%/);assert.match(text,/胴の怪我：被ダメージ＋10%/);
 assert.match(text,/凍結：回復アイテムを使えない/);assert.match(text,/減速：行動間隔＋0.5秒/);assert.doesNotMatch(text,/足の怪我/);
 assert.equal(run('[S.hp,S.st,S.enemyPlayerId,S.actionToken].join(":")===before'),true);
 run("clearPlayerEncounter();renderCombat();$('modalBody').innerHTML='';showEnemyStatus()");
 assert.equal(run("$('enemyStatusBtn').disabled"),true);assert.equal(run("$('modalBody').innerHTML"),'');
});
test('expired effects do not appear in status inspection, and drone injuries use the same visible labels',()=>{
 const {run}=harness();
 assert.equal(run("observedEnemyEffects({frozenUntil:99,slowUntil:100,slowActionDelayMs:500,bodyInjuries:{}},100).length"),0);
 assert.match(run("observedEnemyEffects({bodyInjuries:{hand:{at:30}}},100)[0]"),/手の怪我：攻撃力－5%/);
});

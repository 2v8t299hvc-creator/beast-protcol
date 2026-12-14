const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
test('recovery menus preview effective points against caps, bonuses and cooldown without consuming supplies',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.hp=actorMax(S,'hp')-8;S.st=actorMax(S,'stamina')-3;
 S.bag=[];syncInventory();S.equipment={};receive('ration',2);receive('drink',2);
 var now=gameNow(),before=S.hp;var option=recoveryButtonHTML('ration','使用');`);
 assert.match(run('option'),/使用 HP＋8/);
 assert.match(run('option'),/上限を超える分は回復しません/);
 assert.equal(run("recoveryItemPreview('drink').gain"),3);
 assert.equal(run('S.hp'),run('before'));
 assert.equal(run('S.inventory.ration'),2);
 assert.equal(run("recoverActor(S,'ration',now)"),true);
 assert.equal(run('S.hp-before'),8);
 assert.equal(run("recoveryButtonState('ration','使用',now).text"),'あと 5.0秒');
 assert.equal(run("recoveryButtonState('ration','使用',now+5000).text"),'HP満タン');
 assert.equal(run("recoveryButtonState('ration','使用',now+5000).disabled"),true);
 run("S.hp=1; const withBonus=Object.keys(EQUIPMENT_SPECIAL_EFFECTS).find(x=>EQUIPMENT_SPECIAL_EFFECTS[x].recoveryBonus>0);S.equipment.accessory=withBonus;");
 assert(run("recoveryItemPreview('ration').possible>RECOVERY_ITEMS.ration.amount"));
});
test('counters distinguish frozen time and the group cooldown, and only warn during live injury treatment',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 var now=gameNow();S.bag=[];syncInventory();S.equipment={};S.hp=maxHp()-8;S.st=maxSt()-10;
 receive('ration',2);receive('drink',2);S.recoveryReadyAt.hp=now+4000;S.frozenUntil=now+2000;
 S.bodyInjuries={hand:{at:now}};beginBodyTreatment(S,'hand',now);`);
 assert.equal(run("recoveryButtonState('ration','使用',now).text"),'あと 4.0秒');
 assert.equal(run("recoveryButtonState('drink','使用',now).text"),'凍結 2.0秒');
 assert.match(run('recoveryContextNotice(now)'),/凍結解除まで 2\.0秒。.*治療.*中断/);
 assert.doesNotMatch(run('recoveryContextNotice(now+2000)'),/凍結/);
 assert.doesNotMatch(run('recoveryContextNotice(S.bodyTreatment.dueAt)'),/治療/);
 assert.equal(run("recoverActor(S,'ration',now)"),false);
 run("S.recoveryReadyAt.hp=0;S.frozenUntil=0");
 assert.equal(run("recoverActor(S,'ration',now+1000)"),true);
 assert.equal(run('S.bodyTreatment'),null);assert.equal(run('S.inventory.ration'),1);
});
test('battle recovery takes one action; frozen, stale, or lost encounters cannot spend items',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='山岳区画';closeModal();comActors.length=0;S.bag=[];syncInventory();
 receive('ration',2);receive('drink',2);
 S.enemy=true;S.enemyKind='bird';S.enemyPlayerId=null;S.hp=maxHp()-8;S.st=maxSt()-10;
 var before=S.hp,turnTimers=[];syncMatchClock=()=>{};gameSetTimeout=(fn,delay)=>turnTimers.push({fn,delay});`);
 assert.equal(run('rest()'),true);
 assert.equal(run('S.inventory.ration'),2);
 assert.match(run("$('modalBody').innerHTML"),/HP回復.*ション ×2<\/strong> <span data-recovery-status>HP＋8/);
 assert.match(run("$('modalBody').innerHTML"),/スタミナ回復/);
 run('S.frozenUntil=gameNow()+12000;');
 assert.equal(run("useCombatRecovery('ration')"),undefined);
 assert.equal(run('S.inventory.ration'),2);
 run('S.frozenUntil=0;S.actionToken++;');
 assert.equal(run("useCombatRecovery('ration')"),false);
 assert.equal(run('S.hp'),run('before'));
 assert.equal(run('rest()'),true);
 assert.equal(run("useCombatRecovery('ration')"),true);
 assert.equal(run('S.hp-before'),8);
 assert.equal(run('S.inventory.ration'),1);
 assert.equal(run('S.enemy'),true);
 assert.equal(run('S.busy'),true);
 assert.equal(run("useItem('drink')"),false);
 assert.equal(run('S.inventory.drink'),2);
 assert.equal(run("useCombatRecovery('ration')"),false);
 assert.equal(run('turnTimers[0].delay'),1000);assert.equal(run('S.busy'),true);
 run('turnTimers.shift().fn()');assert.equal(run('S.busy'),false);assert.equal(run('S.enemy'),true);
 assert.equal(run("useItem('drink')"),true);
 assert.equal(run('S.inventory.drink'),1);
 run('turnTimers.shift().fn()');
 run("S.enemy=false;S.recoveryMode=null;S.st=maxSt()-2;");
 assert.equal(run('canOpenCombatRecovery()'),false);
 run('rest();');assert.equal(run("S.recoveryMode"),'stamina');
});

test('combat recovery puts both groups first and keeps the item name visible during a lock',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='山岳区画';closeModal();comActors.length=0;S.bag=[];S.equipment={};syncInventory();
 receive('ration',2);receive('drink',2);S.enemy=true;S.enemyKind='bird';S.enemyPlayerId=null;S.hp=maxHp()-8;S.st=maxSt()-10;S.frozenUntil=gameNow()+4000;`);
 assert.equal(run('showCombatRecovery()'),true);
 const html=run("$('modalBody').innerHTML");
 assert.match(html,/<strong>レーション ×2<\/strong> <span data-recovery-status>凍結 4\.0秒<\/span>/);
 assert.match(html,/disabled/);
 assert(html.indexOf('data-recovery-item="ration"')<html.indexOf('回復は1行動'));
 assert(html.indexOf('data-recovery-item="drink"')<html.indexOf('recoveryContextNotice'));
 assert.equal(run('S.inventory.ration'),2);
 assert.equal(run('S.busy'),false);
});

test('battle recovery shows the best effective points first, with no item consumed until the tap',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='山岳区画';closeModal();comActors.length=0;S.bag=[];S.equipment={};syncInventory();
 const hpOptions=Object.keys(RECOVERY_ITEMS).filter(id=>RECOVERY_ITEMS[id].group==='hp')
  .sort((a,b)=>recoveryAmount(S,a)-recoveryAmount(S,b));
 var weak=hpOptions[0], strong=hpOptions.at(-1), m=actorMax(S,'hp'), ord=()=>Array.from($('modalBody').innerHTML.matchAll(/data-recovery-item="([^"]+)"/g),r=>r[1]).join(',');
 receive(weak,1);receive(strong,1);receive('drink',1);
 S.enemy=true;S.enemyKind='bird';S.enemyPlayerId=null;S.hp=1;S.st=maxSt()-10;
 var before=S.hp;`);
 assert(run('showCombatRecovery()'));
 assert.equal(run('ord()'),run("[strong,weak,'drink'].join(',')"));
 assert.equal(run('S.hp'),run('before'));
 assert.equal(run('S.inventory[strong]'),1);
 // Incoming damage/healing only updates the displayed number; no buttons jump.
 run('S.hp=m-1;renderRecoveryCooldowns();');
 assert.equal(run('ord()'),run("[strong,weak,'drink'].join(',')"));
 assert(run('showCombatRecovery()'));
 assert.equal(run('ord()'),run("[weak,strong,'drink'].join(',')"));
 assert.equal(run('S.inventory[weak]'),1);
 assert.equal(run('S.busy'),false);
});

test('the named combat shortcut uses a lone recovery type in one click and preserves the turn lock',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='山岳区画';closeModal();comActors.length=0;S.bag=[];syncInventory();
 receive('ration',2);S.enemy=true;S.enemyKind='bird';S.enemyPlayerId=null;S.hp=maxHp()-8;
 var before=S.hp,turnTimers=[];syncMatchClock=()=>renderRecoveryMode();gameSetTimeout=(fn,delay)=>turnTimers.push({fn,delay});renderRecoveryMode();`);
 assert.match(run("$('restBtn').innerHTML"),/data-quick-recovery-status>HP\+8<.*bp-quick-recovery-name">レーション/);
 assert.equal(run('rest()'),true);
 assert.equal(run('S.hp-before'),8);assert.equal(run('S.inventory.ration'),1);
 assert.equal(run("$('back').classList.contains('on')"),false);assert.equal(run('S.busy'),true);
 assert.equal(run('rest()'),false);assert.equal(run('S.inventory.ration'),1);
 assert.equal(run('turnTimers[0].delay'),1000);
 run('turnTimers[0].fn()');
 assert.equal(run('S.busy'),false);assert.equal(run("$('restBtn').disabled"),true);
});
test('stale direct use never spends anything; multiple types still open the recovery menu',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='山岳区画';closeModal();comActors.length=0;S.bag=[];syncInventory();receive('ration',2);
 S.enemy=true;S.enemyKind='bird';S.enemyPlayerId=null;S.hp=maxHp()-8;renderRecoveryMode();`);
 run('S.actionToken++;');assert.equal(run('rest()'),false);assert.equal(run('S.inventory.ration'),2);
 run('receive("drink",1);S.st-=8;renderRecoveryMode()');
 assert.equal(run('rest()'),true);assert.equal(run('S.inventory.ration'),2);
 assert.match(run("$('modalBody').innerHTML"),/HP回復.*スタミナ回復/s);
});

test('the lone recovery exposes usable amount or frozen wait before the item name',()=>{
 const {run}=harness();
 run("startSelectedCharacter();matchClock.section=2;S.place='山岳区画';closeModal();comActors.length=0;S.bag=[];syncInventory();receive('fried_garlic',2);S.enemy=true;S.enemyKind='bird';S.hp=maxHp()-47;renderRecoveryMode();");
 assert.match(run("$('restBtn').innerHTML"),/data-quick-recovery-status>HP\+25<.*フライドガーリック/);
 assert.match(run("$('restBtn').title"),/^フライドガーリック：/);
 run("S.frozenUntil=gameNow()+5000;renderRecoveryMode();");
 assert.match(run("$('restBtn').innerHTML"),/data-quick-recovery-status>凍結5秒/);
 assert.equal(run("$('restBtn').disabled"),true);
 assert.equal(run("S.inventory.fried_garlic"),2);
});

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
 assert.equal(run("recoveryButtonState('ration','使用',now).text"),'HP満タン');
 assert.match(run("recoveryButtonState('ration','使用',now).tip"),/再使用待ち/);
 run('S.hp-=2;');
 assert.equal(run("recoveryButtonState('ration','使用',now).text"),'あと 5.0秒');
 assert.equal(run("recoveryButtonState('ration','使用',now+5000).text"),'使用 HP＋2');
 run('S.hp+=2;');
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

test('main combat button previews ready recovery groups without choosing, locking or consuming',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='山岳区画';closeModal();comActors.length=0;S.bag=[];S.equipment={};syncInventory();
 receive('ration',2);receive('fried_garlic',2);receive('drink',2,99);
 S.enemy=true;S.enemyKind='bird';S.hp=maxHp()-14;S.st=maxSt()-7;var n=gameNow(), ids=combatRecoveryEntries(); $('restBtn').dataset={};
 renderRecoveryMode();`);
 assert.equal(run('combatRecoveryMenuStatus(ids,n)'),'HP+14 / ST+7');
 assert.match(run("$('restBtn').innerHTML"),/回復<\/strong><small class="bp-recovery-menu-status">HP\+14\nST\+7<\/small>/);
 run('S.recoveryReadyAt.hp=n+2001');
 assert.equal(run('combatRecoveryMenuStatus(ids,n)'),'ST+7');
 run('S.recoveryReadyAt.stamina=n+4001');
 assert.equal(run('combatRecoveryMenuStatus(ids,n)'),'HP 3秒');
 run('S.frozenUntil=n+5000');
 assert.equal(run('combatRecoveryMenuStatus(ids,n)'),'凍結5秒');
 run('S.hp=maxHp();S.st=maxSt();');
 assert.equal(run('combatRecoveryMenuStatus(ids,n)'),'満タン');
 assert.equal(run('rest()'),true);
 assert.equal(run('S.busy'),false);
 assert.equal(run('S.inventory.ration'),2);
 assert.equal(run('S.inventory.fried_garlic'),2);
 assert.equal(run('S.inventory.drink'),2);
 run('S.enemy=false;renderRecoveryMode();');
 assert.equal(run("$('restBtn').dataset.recoveryMenu"),undefined);
});

test('when only stamina is usable, the combat sheet leads with it without moving buttons mid-fight',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='山岳区画';closeModal();comActors.length=0;S.bag=[];S.equipment={};syncInventory();
 var hpItems=Object.keys(RECOVERY_ITEMS).filter(x=>RECOVERY_ITEMS[x].group==='hp').slice(0,3);
 hpItems.forEach(i=>receive(i,1));receive('drink',1);
 S.enemy=true;S.enemyKind='bird';S.enemyPlayerId=null;S.hp=maxHp();S.st=maxSt()-20;
 var body=()=>$('modalBody').innerHTML;var order=()=>body().indexOf('data-recovery-item="drink"')<body().indexOf('data-recovery-item="'+hpItems[0]+'"');`);
 assert(run('showCombatRecovery()'));assert(run('order()'));
 assert.match(run('body()'),/data-dense="hp"><section[^>]*><h3>スタミナ回復/);
 assert.equal(run('S.inventory.drink'),1);assert.equal(run('S.busy'),false);
 run('S.hp=maxHp()-3;renderRecoveryCooldowns()');assert(run('order()'));
 assert(run('showCombatRecovery()'));assert(!run('order()'));
 assert.match(run('body()'),/data-dense="hp" data-dense-first><section[^>]*data-wide/);
 run('S.recoveryReadyAt.hp=gameNow()+4000;');
 assert(run('showCombatRecovery()'));assert(run('order()'));
 assert.equal(run('S.inventory.drink'),1);
});

test('a recovery sheet for a finished or replaced contact closes without another tap or consuming an item',()=>{
 for(const mutate of ['clearPlayerEncounter()','S.actionToken++','S.locationVersion=(S.locationVersion||0)+1','S.enemyKind="fish"','S.enemyPlayerId="elsewhere"','S.place="港湾区画"','matchClock.ended=true']){
  const {run}=harness();
  run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
   S.place='山岳区画';closeModal();comActors.length=0;S.bag=[];syncInventory();
   receive('ration',2);receive('drink',2);S.enemy=true;S.enemyKind='bird';S.hp=maxHp()-8;S.st=maxSt()-10;
   var before=JSON.stringify([S.hp,S.st,S.bag,matchClock.sectionEndsAt]);showCombatRecovery();`);
  assert(run('combatRecoverySheetVisible()'));
  run(mutate+';S.pendingFound={id:"water",count:1};renderRecoveryCooldowns()');
  assert.equal(run('S.pendingFound.id'),'water',mutate);
  assert.equal(run("useCombatRecovery('ration')"),false,mutate);
  assert.equal(run('combatRecoverySheetVisible()'),false,mutate);
  assert.equal(run('combatRecoveryContext'),null,mutate);
  assert(run('JSON.stringify([S.hp,S.st,S.bag,matchClock.sectionEndsAt])===before'),mutate);
 }
});
test('a temporary freeze or cooldown leaves the genuine recovery menu in place and never closes another sheet',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
  S.place='山岳区画';closeModal();comActors.length=0;S.bag=[];syncInventory();
  receive('ration',2);receive('drink',2);S.enemy=true;S.enemyKind='bird';S.hp=maxHp()-8;S.st=maxSt()-10;
  showCombatRecovery();S.frozenUntil=gameNow()+5000;S.recoveryReadyAt.hp=gameNow()+6000;renderRecoveryCooldowns();`);
 assert(run('combatRecoverySheetVisible()'));
 run("modal('別の画面','維持');clearPlayerEncounter();renderRecoveryCooldowns();");
 assert(run("$('back').classList.contains('on')"));
 assert.equal(run("$('modalBody').innerHTML"),'維持');
});

function fullGaugeFight(group){
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='山岳区画';closeModal();comActors.length=0;S.bag=[];S.equipment={};syncInventory();
 receive('ration',2);receive('drink',2);S.enemy=true;S.enemyKind='bird';S.enemyPlayerId=null;
 S.hp=maxHp()-${group==='hp'?8:0};S.st=maxSt()-${group==='hp'?0:7};$('restBtn').dataset={};
 var turnTimers=[],oldHP=S.hp,oldST=S.st,deadline=matchClock.sectionEndsAt;
 syncMatchClock=()=>renderRecoveryMode();gameSetTimeout=(fn,delay)=>turnTimers.push({fn,delay});renderRecoveryMode();`);
 return run;
}
test('only the item that can restore a non-full gauge uses one tap, exactly one combat action',()=>{
 for(const [group,item,other,label] of [['hp','ration','drink','HP+8'],['stamina','drink','ration','ST+7']]){
  const r=fullGaugeFight(group);
  assert.equal(r('combatRecoveryShortcut?.id'),item);
  assert.equal(r("$('restBtn').dataset.recoveryMenu"),undefined);
  assert(r("$('restBtn').innerHTML").includes(label));
  assert.equal(r('rest()'),true);
  assert.equal(r(`S.inventory.${item}`),1);assert.equal(r(`S.inventory.${other}`),2);
  assert.equal(r("S.hp===maxHp()&&S.st===maxSt()"),true);
  assert.equal(r("$('back').classList.contains('on')"),false);
  assert.equal(r('S.busy'),true);
  assert.equal(r('turnTimers.length'),1);assert.equal(r('turnTimers[0].delay'),1000);
  assert.equal(r('matchClock.sectionEndsAt'),r('deadline'));
  r('rest()');assert.equal(r(`S.inventory.${item}`),1);
  r('turnTimers[0].fn()');assert.equal(r('S.busy'),false);
 }
});
test('a cooldown never silently picks another item; stale direct prompts cannot spend',()=>{
 const r=fullGaugeFight('stamina');
 r("S.hp=maxHp()-20;S.recoveryReadyAt.hp=gameNow()+2000");
 assert.equal(r('rest()'),false);
 assert.equal(r('S.inventory.drink'),2);
 r('renderRecoveryMode()');assert.equal(r('combatRecoveryShortcut'),null);
 assert.equal(r("$('restBtn').dataset.recoveryMenu"),'true');
 assert.equal(r('rest()'),true);
 assert.match(r("$('modalBody').innerHTML"),/スタミナ回復.*HP回復/s);
 assert.equal(r('S.inventory.drink'),2);
 const another=fullGaugeFight('hp');
 another("S.hp=maxHp()-100;receive('fried_garlic',1);renderRecoveryMode()");assert.equal(another('combatRecoveryShortcut'),null);
 assert.equal(another('rest()'),true);assert.equal(another('S.inventory.ration'),2);
 const wait=fullGaugeFight('stamina');
 wait("S.frozenUntil=gameNow()+3000;renderRecoveryMode()");
 assert.equal(wait('combatRecoveryShortcut?.id'),'drink');assert.equal(wait("$('restBtn').disabled"),true);
 assert.equal(wait('rest()'),false);assert.equal(wait('S.inventory.drink'),2);
});

test('five recovery items give the group with three a wider row without changing any action',()=>{
 for(const [hp,st,wide] of [[3,2,'hp'],[2,3,'stamina'],[4,1,'hp']]){
  const {run}=harness();
  run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
   S.place='山岳区画';comActors.length=0;S.bag=[];syncInventory();
   syncMatchClock=()=>{};
   const take=(group,count)=>Object.keys(RECOVERY_ITEMS).filter(x=>RECOVERY_ITEMS[x].group===group).slice(0,count);
   const h=take('hp',${hp}), st=take('stamina',${st});[...h,...st].forEach(i=>receive(i,1));
   S.enemy=true;S.enemyKind='bird';S.hp=maxHp()-30;S.st=maxSt()-30;
   const before=S.hp;showCombatRecovery();`);
  const html=run("$('modalBody').innerHTML");
  assert(html.includes('data-dense="'+wide+'"'));
  assert.equal(html.includes('data-dense-pair'),hp!==4);
  assert.equal((html.match(/data-recovery-item=/g)||[]).length,5);
  assert.equal(run('matchStats(S).recoveryItems||0'),0);
  assert(run('useCombatRecovery(h[0])'));
  assert(run('S.hp>before&&S.enemy'));
  assert.equal(run('matchStats(S).recoveryItems'),1);
 }
});

test('six recovery choices preserve separate HP and stamina groups and each remains one paid action',()=>{
 for(const [hp,st,startSt] of [[3,3,false],[4,2,true],[2,4,false],[5,1,false]]){
  const {run}=harness();
  run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
   S.place='山岳区画';comActors.length=0;S.bag=[];syncInventory();
   syncMatchClock=()=>{};var timers=[];gameSetTimeout=(fn,delay)=>timers.push({fn,delay});
   var take=(group,n)=>Object.keys(RECOVERY_ITEMS).filter(x=>RECOVERY_ITEMS[x].group===group).slice(0,n);
   var h=take('hp',${hp}),st=take('stamina',${st});[...h,...st].forEach(i=>receive(i,1));
   S.enemy=true;S.enemyKind='bird';S.hp=maxHp()-30;S.st=maxSt()-30;
   if(${startSt})S.recoveryReadyAt.hp=gameNow()+4000;
   var deadline=matchClock.sectionEndsAt;showCombatRecovery();`);
  const html=run("$('modalBody').innerHTML");
  assert.equal(html.includes('data-six-split'),hp<=4);
  assert.equal((html.match(/data-recovery-item=/g)||[]).length,6);
  if(hp<=4)assert.match(html,new RegExp('data-recovery-size="'+(startSt?st:hp)+'"[^>]*><h3>'+(startSt?'スタミナ回復':'HP回復')));
  assert.equal(run('matchStats(S).recoveryItems||0'),0);
  assert(run(startSt?'useCombatRecovery(st[0])':'useCombatRecovery(h[0])'));
  assert(run('S.enemy&&S.busy&&timers.length===1&&timers[0].delay===1000&&matchClock.sectionEndsAt===deadline'));
  assert.equal(run('matchStats(S).recoveryItems'),1);
 }
});

test('equivalent capped doses reveal the smaller item and spend exactly one combat action',()=>{
 const r=fullGaugeFight('hp');
 r("receive('fried_garlic',1);renderRecoveryMode();");
 assert.equal(r('combatRecoveryShortcut?.id'),'ration');
 assert.match(r("$('restBtn').innerHTML"),/HP\+8.*レーション/);
 assert.equal(r('rest()'),true);
 assert.equal(r('S.inventory.ration'),1);assert.equal(r('S.inventory.fried_garlic'),1);assert.equal(r('S.inventory.drink'),2);
 assert.equal(r('S.hp'),r('maxHp()'));assert.equal(r('turnTimers.length'),1);
 assert(r('S.busy&&S.enemy&&matchClock.sectionEndsAt===deadline'));
 assert.equal(r("$('back').classList.contains('on')"),false);
 assert.equal(r('rest()'),false);assert.equal(r('S.inventory.ration'),1);
});
test('damage that makes doses unequal prevents stale taps and restores manual choice',()=>{
 const r=fullGaugeFight('hp');
 r("receive('fried_garlic',1);renderRecoveryMode();S.hp=maxHp()-100;");
 assert.equal(r('rest()'),false);assert.equal(r('S.inventory.ration'),2);
 r('renderRecoveryMode()');assert.equal(r('combatRecoveryShortcut'),null);
 assert.equal(r('rest()'),true);assert.match(r("$('modalBody').innerHTML"),/フライドガーリック.*レーション/s);
 assert.equal(r('S.busy'),false);
 const q=fullGaugeFight('hp');
 q("receive('fried_garlic',1);S.recoveryReadyAt.hp=gameNow()+5000;renderRecoveryMode();");
 assert.equal(q('combatRecoveryShortcut?.id'),'ration');assert.equal(q("$('restBtn').disabled"),true);
 assert.equal(q('rest()'),false);assert.equal(q('S.inventory.ration'),2);
});

test('equal combat recovery preserves the last ingredient of a pinned recipe in one named tap',()=>{
 const r=fullGaugeFight('hp');
 r("takeFromBag('ration',1);receive('fried_garlic',1);S.craftTarget='medium_ration';renderRecoveryMode();");
 assert.equal(r('combatRecoveryShortcut?.id'),'fried_garlic');
 assert.match(r("$('restBtn').innerHTML"),/HP\+8.*フライドガーリック/);
 assert.equal(r('rest()'),true);assert.equal(r('S.hp'),r('maxHp()'));
 assert.equal(r('S.inventory.ration'),1);assert.equal(r('S.inventory.fried_garlic||0'),0);
 assert.equal(r('S.craftTarget'),'medium_ration');assert.equal(r('turnTimers.length'),1);
 assert(r("S.busy&&S.enemy&&!$('back').classList.contains('on')&&matchClock.sectionEndsAt===deadline"));
 assert.equal(r('rest()'),false);
});
test('surplus keeps the smaller dose, and equal reserved materials leave the choice manual',()=>{
 const surplus=fullGaugeFight('hp');
 surplus("receive('fried_garlic',1);S.craftTarget='medium_ration';renderRecoveryMode();");
 assert.equal(surplus('combatRecoveryShortcut?.id'),'ration');
 assert.equal(surplus('rest()'),true);assert.equal(surplus('S.inventory.ration'),1);
 const both=fullGaugeFight('hp');
 both("takeFromBag('ration',1);receive('egg',1);S.craftTarget='medium_ration';renderRecoveryMode();");
 assert.equal(both('combatRecoveryShortcut'),null);
 assert.equal(both('rest()'),true);assert.match(both("$('modalBody').innerHTML"),/data-recovery-item="egg"/);
 assert.equal(both('S.inventory.egg'),1);assert.equal(both('S.inventory.ration'),1);assert.equal(both('S.busy'),false);
});
test('when the pinned recipe changes, a stale shortcut cannot spend its new last ingredient',()=>{
 const r=fullGaugeFight('hp');
 r("takeFromBag('ration',1);receive('fried_garlic',1);renderRecoveryMode();");
 assert.equal(r('combatRecoveryShortcut?.id'),'ration');
 r("S.craftTarget='medium_ration';");
 assert.equal(r('rest()'),false);assert.equal(r('S.inventory.ration'),1);
 assert.equal(r('S.inventory.fried_garlic'),1);assert.equal(r('S.busy'),false);
 r('renderRecoveryMode()');
 assert.equal(r('combatRecoveryShortcut?.id'),'fried_garlic');
});

test('with both gauges usable, the recovery menu offers a free ingredient first only for equal healing',()=>{
 const r=fullGaugeFight('hp'),order=()=>r("Array.from($('modalBody').innerHTML.matchAll(/data-recovery-item=\"([^\"]+)\"/g),m=>m[1]).join(',')");
 r("S.st=maxSt()-10;takeFromBag('ration',1);receive('fried_garlic',1);S.craftTarget='medium_ration';renderRecoveryMode();");
 assert.equal(r('combatRecoveryShortcut'),null);
 assert(r('rest()'));assert.equal(order(),'fried_garlic,ration,drink');
 assert.equal(r('S.inventory.ration'),1);assert.equal(r('S.inventory.fried_garlic'),1);assert.equal(r('turnTimers.length'),0);
 r("S.craftTarget=null;renderRecoveryCooldowns();");assert.equal(order(),'fried_garlic,ration,drink');
 assert(r('showCombatRecovery()'));assert.equal(order(),'ration,fried_garlic,drink');
 r("S.craftTarget='medium_ration';S.hp=maxHp()-8;showCombatRecovery();");
 assert(r("useCombatRecovery('fried_garlic')"));assert.equal(r('S.inventory.ration'),1);assert.equal(r('S.inventory.fried_garlic||0'),0);
 assert.equal(r('S.st'),r('maxSt()-10'));assert.equal(r('turnTimers.length'),1);
 assert(r("S.busy&&S.enemy&&matchClock.sectionEndsAt===deadline"));
 assert(!r("useCombatRecovery('ration')"));
});

test('a bag recovery stays one action; old bag and detail buttons cannot heal a different encounter or stack',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.sectionEndsAt=gameNow()+60000;
 S.place='山岳区画';closeModal();comActors.length=0;S.bag=[];syncInventory();receive('ration',2);receive('drink',2);
 S.hp=maxHp()-8;S.st=maxSt()-10;S.enemy=true;S.enemyKind='bird';S.enemyPlayerId=null;
 var hp=S.hp,timers=[];syncMatchClock=()=>{};gameSetTimeout=(fn,delay)=>timers.push({fn,delay});
 showBag();var first=bagRecoveryView.id;`);
 assert.match(run("$('modalBody').innerHTML"),/useBagRecovery\(\d+,0\)/);
 run('showItemStack(0,true); var detail=bagRecoveryView.id;');
 assert.equal(run('useBagRecovery(first,0)'),false);
 run("S.enemyKind='wolf';");
 assert.equal(run('useBagRecovery(detail,0)'),false);
 assert.equal(run('S.hp'),run('hp'));
 run("S.enemyKind='bird';showBag();var ticket=bagRecoveryView.id;S.bag[0]={...S.bag[0]};");
 assert.equal(run('useBagRecovery(ticket,0)'),false);
 assert.equal(run('S.inventory.ration'),2);
 run('showBag();ticket=bagRecoveryView.id');
 assert.equal(run('useBagRecovery(ticket,0)'),true);
 assert.equal(run('S.hp'),run('hp+8'));
 assert.equal(run('S.inventory.ration'),1);
 assert.equal(run('timers.length'),1);
 assert.equal(run('timers[0].delay'),1000);
 assert.equal(run('useBagRecovery(ticket,1)'),false);
 assert.equal(run('S.inventory.drink'),2);
});

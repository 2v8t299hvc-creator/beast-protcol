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

test('only real local hits by the inspected opponent are displayed, without predicting the next hit',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';S.hp=120;S.equipment={};S.busy=false;var enemy=comActors[0];enemy.place=S.place;
 var other=comActors[1];other.place=S.place;enemy.equipment={};enemy.character='kaito';enemy.st=100;
 enemy.hp=160;enemy.characterSkillReadyAt=0;var n=gameNow();Math.random=()=>.5;
 discoverOpponent(enemy);showEnemyStatus();`);
 assert.doesNotMatch(run("$('modalBody').innerHTML"),/直近に受けた攻撃/);
 run(`var result=playerCombatRound(enemy,S,n,true,'step_break').first;showEnemyStatus();`);
 const damage=run('result.dealt');
 assert.ok(damage>0);
 assert.match(run("$('modalBody').innerHTML"),new RegExp('HP −'+damage));
 assert.match(run("$('modalBody').innerHTML"),/ステップブレイク/);
 assert.match(run("$('modalBody').innerHTML"),/予測ではありません/);
 run('S.hp=result.dealt;showEnemyStatus()');
 assert.match(run("$('modalBody').innerHTML"),/同じダメージを受けると脱落/);
 assert.equal(run('observedEnemyHit(other,n)'), '');
 assert.equal(run('observedEnemyHit(enemy,n-1)'), '');
 assert.equal(run('observedEnemyHit(enemy,n+20000)'), '');
 assert.match(run('observedEnemyHit(enemy,n+19999)'), /直近に受けた攻撃/);
 run('invalidateLocationSight(S)');
 assert.equal(run('observedEnemyHit(enemy,n+1)'), '');
});

test('recontact shows actual outgoing and incoming damage only for the same opponent and visit',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';S.hp=160;S.character='kaito';S.st=100;S.equipment={};S.busy=false;S.characterSkillReadyAt=0;
 var enemy=comActors[0],other=comActors[1];enemy.place=other.place=S.place;enemy.hp=160;enemy.equipment={};
 var n=gameNow();Math.random=()=>.5;discoverOpponent(enemy);
 var hit=playerCombatRound(S,enemy,n,false,'step_break').first;
 var reply=playerCombatRound(enemy,S,n,true).first;
 clearPlayerEncounter();discoverOpponent(enemy);showEnemyStatus();`);
 assert.ok(run('hit.dealt')>0);assert.ok(run('reply.dealt')>0);
 const html=run("$('modalBody').innerHTML");
 assert.match(html,new RegExp('相手のHP −'+run('hit.dealt')));
 assert.match(html,/直近に与えた攻撃.*ステップブレイク/);
 assert.match(html,new RegExp('直近に受けた攻撃：<b>HP −'+run('reply.dealt')));
 assert.equal(run('observedOwnHit(other,n)'), '');
 assert.equal(run('observedOwnHit(enemy,n-1)'), '');
 assert.equal(run('observedOwnHit(enemy,n+20000)'), '');
 assert.match(run('observedOwnHit(enemy,n+19999)'), /直近に与えた攻撃/);
 run('invalidateLocationSight(S)');
 assert.equal(run('observedOwnHit(enemy,n+1)'), '');
});

test('an open inspection expires observations and clears on loss of contact, without exposing later hidden injuries',()=>{
 const {run,context}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';S.hp=120;S.busy=false;var enemy=comActors[0];enemy.place=S.place;
 var n=gameNow();enemy.frozenUntil=n+2000;enemy.bodyInjuries={hand:{at:n}};
 discoverOpponent(enemy);showEnemyStatus();`);
 const hits={innerHTML:'',querySelector(){return null;}},effects={innerHTML:''};
 const panel={lost:'',querySelector:s=>s==='[data-observed-hits]'?hits:effects,
  get innerHTML(){return this.lost||hits.innerHTML+effects.innerHTML;},set innerHTML(x){this.lost=x;}};
 context.document.querySelector=s=>s==='#modalBody #observedCombatDetails'?panel:null;
 run(`enemy.bodyInjuries={leg:{at:n}};S.receivedHits={[enemy.id]:{area:S.place,visit:S.locationVersion||0,at:n,damage:30}};refreshEnemyStatus(n+1000);`);
 assert.match(panel.innerHTML,/凍結.*1秒/);assert.match(panel.innerHTML,/手の怪我/);
 assert.doesNotMatch(panel.innerHTML,/足の怪我/);assert.match(panel.innerHTML,/HP −30/);
 run('S.hp=30;refreshEnemyStatus(n+2000)');
 assert.match(panel.innerHTML,/同じダメージを受けると脱落/);assert.doesNotMatch(panel.innerHTML,/凍結/);
 run('refreshEnemyStatus(n+20000)');
 assert.doesNotMatch(panel.innerHTML,/直近に受けた攻撃/);
 run('clearPlayerEncounter();refreshEnemyStatus(n+20001);');
 assert.match(panel.innerHTML,/接敵が切れました/);assert.doesNotMatch(panel.innerHTML,/手の怪我/);
});

test('a recent ordinary hit is compared only with the current observed snapshot and the same weapon',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';S.hp=120;S.equipment={};S.busy=false;var enemy=comActors[0];enemy.place=S.place;
 enemy.equipment={};enemy.hp=150;var n=gameNow();Math.random=()=>.5;
 discoverOpponent(enemy);var hit=playerCombatRound(S,enemy,n,false).first;
 clearPlayerEncounter();enemy.hp=hit.dealt;discoverOpponent(enemy);enemy.hp=90;showEnemyStatus();`);
 const html=()=>run("$('modalBody').innerHTML");
 assert.match(html(),new RegExp('残りHP：'+run('hit.dealt')+'。'));
 assert.match(html(),/前回と同じダメージなら、相手の残りHPに届きます/);
 assert.match(html(),/ダメージの予測ではありません/);
 assert.doesNotMatch(run('observedOwnHit(enemy,n)'),/残りHP：/,'live actor cannot leak current HP');
 run('clearPlayerEncounter();enemy.hp=hit.dealt+3;discoverOpponent(enemy);showEnemyStatus();');
 assert.match(html(),/HP 3が残ります/);
 run("S.equipment.weapon='practice_hammer';showEnemyStatus();");
 assert.doesNotMatch(html(),/残りHP：/);assert.match(html(),/直近に与えた攻撃/);
 run("S.equipment={};S.dealtHits[enemy.id].observedBasic=false;showEnemyStatus();");
 assert.doesNotMatch(html(),/残りHP：/);
 run("S.dealtHits[enemy.id].observedBasic=true;invalidateLocationSight(S);");
 assert.equal(run('observedOwnHit(enemy,n+1)'), '');
});

test('effect ticks update only status text, preserving the same damage comparison and its focus',()=>{
 const {run,context}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';S.hp=120;S.equipment={};S.busy=false;var enemy=comActors[0];enemy.place=S.place;
 var n=gameNow();enemy.frozenUntil=n+2000;discoverOpponent(enemy);
 S.dealtHits={[enemy.id]:{area:S.place,visit:S.locationVersion||0,at:n,damage:10,observedBasic:true,weapon:null,type:actorWeaponType(S)}};
 showEnemyStatus();`);
 const html=run("$('modalBody').innerHTML");
 assert.match(html,/直近に与えた攻撃.*?<details class="bp-observed-note" data-observed-note>/s);
 assert.doesNotMatch(html,/<details class="bp-observed-note"[^>]*\bopen\b/);
 let hitsWrites=0,effectWrites=0,value='';
 const summary={focus(){context.document.activeElement=this;}}, mark={open:true,querySelector:()=>summary};
 const hits={set innerHTML(x){hitsWrites++;assert.match(x,/HP −11/);},querySelector:()=>mark};
 const effects={set innerHTML(x){effectWrites++;value=x;}};
 const panel={innerHTML:'',querySelector:s=>s==='[data-observed-hits]'?hits:effects};
 context.document.querySelector=s=>s==='#modalBody #observedCombatDetails'?panel:null;
 context.document.activeElement=summary;
 run('refreshEnemyStatus(n+1000);');assert.equal(mark.open,true);assert.equal(hitsWrites,0);assert.equal(effectWrites,1);
 run('refreshEnemyStatus(n+1000);');assert.equal(effectWrites,1);
 run('refreshEnemyStatus(n+2000);');assert.equal(mark.open,true);assert.equal(hitsWrites,0);assert.equal(effectWrites,2);assert.doesNotMatch(value,/凍結/);
 assert.equal(context.document.activeElement,summary);
 run('S.dealtHits[enemy.id].damage=11;refreshEnemyStatus(n+2001);');
 assert.equal(hitsWrites,1);assert.equal(effectWrites,2);assert.equal(mark.open,true);assert.equal(context.document.activeElement,summary);
 run('clearPlayerEncounter();refreshEnemyStatus(n+2100);');assert.match(panel.innerHTML,/接敵が切れました/);assert.doesNotMatch(panel.innerHTML,/残りHP/);
});

test('equipment peek shows only relevant numbers and the observed passive without spending an action',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';S.busy=false;var enemy=comActors[0];enemy.place=S.place;
 enemy.equipment={weapon:'azusa_bow',head:'hat',arm:null,body:'rubber_suit',legs:'boots',accessory:'telescope'};
 discoverOpponent(enemy);var before=[S.hp,S.st,S.enemyPlayerId,S.actionToken,matchClock.startedAt,matchClock.sectionEndsAt,gamePausedAt].join(':');`);
 const view=slot=>{run("showOpponentEquipment('"+slot+"')");return run("$('modalBody').innerHTML");};
 const headline=h=>h.match(/<p class="bp-opponent-quick">([\s\S]*?)<\/p>/)?.[1]||'';
 let weapon=headline(view('weapon'));
 assert.match(weapon,/攻撃 <b>\d+<\/b>/);assert.doesNotMatch(weapon,/防御 <b>0<\/b>/);
 const body=headline(view('body'));
 assert.match(body,/防御 <b>\d+<\/b>/);assert.doesNotMatch(body,/攻撃 <b>0<\/b>/);
 const accessory=headline(view('accessory'));
 for(const name of [weapon,body,accessory])assert.doesNotMatch(name,/攻撃 <b>0<\/b>|防御 <b>0<\/b>/);
 assert.match(view('weapon'),/<details class="bp-item-more"><summary>詳しい説明/);
 run("enemy.equipment.weapon='practice_hammer'");
 assert.equal(headline(view('weapon')),weapon);
 run("enemy.equipment.weapon='plasma';enemy.equipment.body='charged_suit';S.encounterSnapshot=captureEncounter(enemy)");
 assert.match(headline(view('weapon')),/攻撃 <b>46<\/b> ・ <span class="bp-opponent-power">固有効果：<b>迸る電撃/);
 assert.match(headline(view('body')),/防御 <b>46<\/b> ・ <span class="bp-opponent-power">固有効果：<b>帯電/);
 assert.equal(run('[S.hp,S.st,S.enemyPlayerId,S.actionToken,matchClock.startedAt,matchClock.sectionEndsAt,gamePausedAt].join(":")===before'),true);
 run("clearPlayerEncounter();$('modalBody').innerHTML='';showOpponentEquipment('weapon')");
 assert.equal(run("$('modalBody').innerHTML"),'');
});

test('switches directly between already observed equipment without another action or leaking live equipment',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';S.busy=false;var enemy=comActors[0];enemy.place=S.place;
 enemy.equipment={weapon:'azusa_bow',head:'hat',body:'rubber_suit'};
 discoverOpponent(enemy);var prior=[S.hp,S.st,S.actionToken,matchClock.sectionEndsAt].join(':');
 showOpponentEquipment('weapon');`);
 const modal=()=>run("$('modalBody').innerHTML");
 assert.equal(run("($('enemyEquipment').innerHTML.match(/bp-enemy-slot/g)||[]).length"),6);
 assert.match(modal(),/aria-label="相手の装備を切り替える"/);
 assert.match(modal(),/data-opponent-slot="weapon" aria-pressed="true"/);
 assert.equal((modal().match(/data-opponent-slot/g)||[]).length,3);
 run("enemy.equipment.body='archangel_robe';showOpponentEquipment('body',String(enemy.id));");
 assert.match(modal(),/data-opponent-slot="body" aria-pressed="true"/);
 assert.equal(run("$('modalBody').innerHTML.includes(names.rubber_suit)"),true);
 assert.equal(run("$('modalBody').innerHTML.includes(names.archangel_robe)"),false);
 const current=modal();
 run("showOpponentEquipment('arm',String(enemy.id));showOpponentEquipment('head','old-opponent');");
 assert.equal(modal(),current);
 assert.equal(run("[S.hp,S.st,S.actionToken,matchClock.sectionEndsAt].join(':')"),run('prior'));
 run("clearPlayerEncounter();showOpponentEquipment('head',String(enemy.id));");
 assert.equal(modal(),current);
});

test('no gear switch is drawn for a solitary observed item',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';var enemy=comActors[0];enemy.place=S.place;enemy.equipment={weapon:'azusa_bow'};
 discoverOpponent(enemy);showOpponentEquipment('weapon');`);
 assert.doesNotMatch(run("$('modalBody').innerHTML"),/bp-opponent-switch/);
});

test('open equipment tabs invalidate on contact loss or a replaced observation of the same rival',()=>{
 const {run,context}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';S.busy=false;var enemy=comActors[0];enemy.place=S.place;enemy.equipment={weapon:'azusa_bow',head:'hat'};
 discoverOpponent(enemy);showOpponentEquipment('weapon');`);
 const contents={innerHTML:''};
 context.document.querySelector=sel=>sel==='#modalBody .bp-opponent-detail'?contents:null;
 const original=run("$('modalBody').innerHTML");
 run("enemy.equipment.head='cap';S.encounterSnapshot=captureEncounter(enemy);showOpponentEquipment('head',String(enemy.id));");
 assert.equal(run("$('modalBody').innerHTML"),original);
 run('refreshOpponentEquipmentView()');
 assert.match(contents.innerHTML,/接敵情報が変わりました/);
 run("showOpponentEquipment('weapon');");contents.innerHTML='';
 assert(run('currentOpponentEquipmentView()'));
 run('clearPlayerEncounter();refreshOpponentEquipmentView()');
 assert.match(contents.innerHTML,/開き直せます/);
 assert.equal(run('currentOpponentEquipmentView()'),false);
});


test('compact enemy equipment count uses the observed snapshot and changes only when observation changes',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';S.busy=false;var enemy=comActors[0];enemy.place=S.place;enemy.equipment={weapon:'azusa_bow'};
 discoverOpponent(enemy);var prior=JSON.stringify([S.hp,S.st,S.actionToken,matchClock.sectionEndsAt]);`);
 const has=c=>run("$("+JSON.stringify("enemy")+").classList.contains("+JSON.stringify(c)+")");
 assert(has('gear-single'));
 run("enemy.equipment.body='rubber_suit';renderCombat()");
 assert(has('gear-single'));assert.doesNotMatch(run("$('enemyEquipment').innerHTML"),/ラバースーツ/);
 run("S.encounterSnapshot=captureEncounter(enemy);renderCombat()");assert(!has('gear-single'));assert(has('gear-tray-one'));
 run("enemy.equipment={};S.encounterSnapshot=captureEncounter(enemy);renderCombat()");assert(has('gear-empty'));
 assert.match(run("$('enemyEquipment').innerHTML"),/bp-no-observed-gear[^>]*>装備なし/);
 assert.equal(run("JSON.stringify([S.hp,S.st,S.actionToken,matchClock.sectionEndsAt])===prior"),true);
 run("clearPlayerEncounter();renderCombat()");assert.equal(run("$('enemyEquipment').hidden"),true);assert(!has('gear-empty'));
});

test('opponent weapon detail shows the observed load only, without claiming an empty unobserved weapon',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';var enemy=comActors[0];enemy.place=S.place;enemy.equipment={weapon:'azusa_bow',head:'hat'};
 enemy.equipmentAmmo={weapon:0};discoverOpponent(enemy);
 var seen=S.encounterSnapshot,cap=weaponCapacity('azusa_bow',seen);
 var before=JSON.stringify([S.hp,S.st,S.actionToken,matchClock.sectionEndsAt,S.contactExpiresAt]);
 enemy.equipmentAmmo.weapon=2;showOpponentEquipment('weapon');`);
 const detail=()=>run("$('modalBody').innerHTML"),cap=run('cap');
 assert.match(detail(),new RegExp('data-observed-ammo[^>]*>観察時の装填 <b>0/'+cap+'</b>'));
 assert.doesNotMatch(detail(),/現在.*装填|2\//);
 run("showOpponentEquipment('head',String(enemy.id))");assert.doesNotMatch(detail(),/data-observed-ammo/);
 run("showOpponentEquipment('weapon',String(enemy.id))");assert.match(detail(),/観察時の装填 <b>0\//);
 assert.equal(run("JSON.stringify([S.hp,S.st,S.actionToken,matchClock.sectionEndsAt,S.contactExpiresAt])"),run('before'));
 for(const contents of ['{}','{weapon:null}','{weapon:-1}','{weapon:999}']){
  run(`S.encounterSnapshot={...seen,equipmentAmmo:${contents}};showOpponentEquipment('weapon');`);
  assert.doesNotMatch(detail(),/data-observed-ammo/);
 }
 run("S.encounterSnapshot=captureEncounter(enemy);showOpponentEquipment('weapon')");
 assert.match(detail(),new RegExp('観察時の装填 <b>2/'+cap+'</b>'));
 run("S.encounterSnapshot={...seen,equipment:{weapon:'practice_gauntlet'}};showOpponentEquipment('weapon')");
 assert.doesNotMatch(detail(),/data-observed-ammo/);
});

test('only the observed low weapon durability earns a compact warning',()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=2;matchClock.competitive=true;matchClock.blocked=[];matchClock.nextBlocked=[];
 S.place='山岳区画';var enemy=comActors[0];enemy.place=S.place;enemy.equipment={weapon:'azusa_bow',head:'hat'};
 enemy.equipmentAmmo={weapon:0};enemy.equipmentEffects={weapon:{id:'azusa_bow',durability:3,wearAttacks:12}};
 discoverOpponent(enemy);var seen=S.encounterSnapshot,t0=S.actionToken,ready=matchClock.sectionEndsAt;
 enemy.equipmentEffects.weapon.durability=9;showOpponentEquipment('weapon');`);
 const html=()=>run("$('modalBody').innerHTML");
 assert.match(html(),/data-observed-wear[^>]*>観察時：破損注意 <b>3\//);
 assert.match(html(),/data-observed-ammo/);
 assert.doesNotMatch(html(),/wearAttacks/);
 run("showOpponentEquipment('head',String(enemy.id));");assert.doesNotMatch(html(),/data-observed-wear/);
 for(const view of ['{}','{weapon:{id:"practice_gun",durability:1}}','{weapon:{id:"azusa_bow",durability:0}}','{weapon:{id:"azusa_bow",durability:999}}','{weapon:{id:"azusa_bow",durability:null}}']){
  run(`S.encounterSnapshot={...seen,equipmentEffects:${view}};showOpponentEquipment('weapon');`);
  assert.doesNotMatch(html(),/data-observed-wear/,view);
 }
 run("S.encounterSnapshot=captureEncounter(enemy);showOpponentEquipment('weapon');");
 assert.doesNotMatch(html(),/data-observed-wear/);
 assert(run('S.actionToken===t0&&matchClock.sectionEndsAt===ready'));
});

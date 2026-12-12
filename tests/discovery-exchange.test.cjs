const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
const fixture=()=>{
 const {run}=harness();
 run(`startSelectedCharacter();matchClock.section=1;matchClock.sectionEndsAt=gameNow()+900000;matchClock.competitive=false;matchClock.nextBlocked=[];
 S.place='山岳区画';comActors.length=0;
 S.bag=[{id:'practice_bow',count:1,ammo:3,effects:{id:'practice_bow',wearAttacks:34,durability:4}},
    ...['water','cloth','stone','egg','wire'].map(id=>({id,count:1}))];syncInventory();
 var initialBag=JSON.stringify(S.bag),a=regionObjects[S.place].find(x=>x.id==='wood'),b=regionObjects[S.place].find(x=>x.id==='feather');
 pushStock(a);paySearchCost(S,gameNow());recordExploration(S,gameNow());
 addFound(a);S.discoveryQueue=[b];showDiscovery();var token=discoveryChoiceToken(a);`);
 return {run,eq:(s,v)=>assert.equal(run(s),v,s)};
};
test('swap after a discovery without another search; conserve the exact item and continue the queue',()=>{
 const {run,eq}=fixture();assert.match(run("$('modalBody').innerHTML"),/持ち物と入れ替える/);
 run('openDiscoveryExchange(token);var first=discoveryExchange.ticket, stamina=S.st, ticks=S.ticks;');
 assert.match(run("$('modalBody').innerHTML"),/練習用の弓.*〔3\/20〕.*耐久4/);
 run('showDiscovery();confirmDiscoveryExchange(first,0)');
 eq('JSON.stringify(S.bag)',run('initialBag'));eq('S.pendingFound===a',true);
 run(`openDiscoveryExchange(token);var second=discoveryExchange.ticket;confirmDiscoveryExchange(second,0);confirmDiscoveryExchange(second,0);`);
 eq("S.inventory.wood",run('a.count'));eq("S.inventory.practice_bow||0",0);eq("S.bag.length",6);eq("a.taken",true);
 eq("S.pendingFound===b",true);eq("S.discoveryQueue.length",0);eq('S.ticks',run('ticks'));eq('S.st',run('stamina'));
 eq("S.found[0].ammo",3);eq("S.found[0].effects.durability",4);eq("S.found[0].effects.wearAttacks",34);
 eq("regionObjects[S.place].filter(x=>x.uid===S.found[0].uid).length",1);
});
test('stale slot, changed location, and active combat cannot use a retained exchange choice',()=>{
 const {run,eq}=fixture();
 run(`openDiscoveryExchange(token);var t=discoveryExchange.ticket;
 S.bag[0]={id:'fur',count:1};syncInventory();confirmDiscoveryExchange(t,0);`);
 eq("S.inventory.fur",1);eq("S.pendingFound===a",true);
 run("S.enemy=true;confirmDiscoveryExchange(t,1)");eq("S.inventory.cloth",1);
 run("S.enemy=false;S.place='森林区画';confirmDiscoveryExchange(t,1)");eq("S.inventory.cloth",1);
});
test('exchanging is unavailable if removing one item still cannot fit the stack',()=>{
 const {run,eq}=fixture();
 run(`S.pendingFound={id:'arrows',count:AMMO_LIMITS.arrows+1,area:S.place};S.discoveryQueue=[];showDiscovery();
 openDiscoveryExchange(discoveryChoiceToken(S.pendingFound));`);
 eq('discoveryExchange',null);eq("S.bag.length",6);assert.doesNotMatch(run("$('modalBody').innerHTML"),/持ち物と入れ替える/);
});

test('pinned craft preview distinguishes preserving cloth from trading it for missing scrap',()=>{
 const {run,eq}=fixture();
 run(`var obj={id:'scrap',count:1,area:S.place,uid:null};S.pendingFound=obj;S.discoveryQueue=[];
 S.craftTarget='simple_armguard';showDiscovery();var token=discoveryChoiceToken(obj),snap=JSON.stringify([S.bag,S.inventory,S.found,S.st,S.ticks]);
 openDiscoveryExchange(token);`);
 eq('JSON.stringify([S.bag,S.inventory,S.found,S.st,S.ticks])',run('snap'));
 const html=run("$('modalBody').innerHTML");
 assert.match(html,/製作目標：簡易アームガード/);
 assert.match(html,/水.*?不足減：ガラクタ −1.*?基礎素材が揃う/s);
 const cloth=[...html.matchAll(/<button[^>]+data-discovery-swap="2".*?<\/button>/gs)][0][0];
 assert.match(cloth,/不足減：ガラクタ −1.*不足増：布 ＋1/);
 assert.doesNotMatch(cloth,/基礎素材が揃う/);
 run('confirmDiscoveryExchange(discoveryExchange.ticket,1)');
 eq('S.inventory.cloth',1);eq('S.inventory.scrap',1);eq('S.craftTarget','simple_armguard');eq('canCraft(craftTargetPlan().recipe)',true);
 eq('S.inventory.simple_armguard||0',0);
});

test('equipped ingredients count and the preview distinguishes a completed goal from later fabrication',()=>{
 const {run,eq}=fixture();
 run(`a={id:'scrap',count:1};S.craftTarget='steel_armguard';S.equipment.arm='iron_armguard';
 S.bag[0]={id:'steel',count:1};syncInventory();var base=craftTargetPlan();`);
 eq("exchangeCraftPreview(a,1,base)",'');
 assert.match(run('exchangeCraftPreview(a,0,base)'),/不足増/);
 run(`a={id:'simple_armguard',count:1};S.craftTarget='simple_armguard';S.equipment.arm=null;syncInventory();base=craftTargetPlan();`);
 assert.equal(run('exchangeCraftPreview(a,1,base)'),'所持できる：簡易アームガード');
 run(`S.bag[0]={id:'simple_armguard',count:1};a={id:'egg',count:1};syncInventory();base=craftTargetPlan();`);
 assert.equal(run('exchangeCraftPreview(a,0,base)'),'製作目標そのものを手放します');
});

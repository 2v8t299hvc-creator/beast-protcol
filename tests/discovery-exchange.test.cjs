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

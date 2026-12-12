const test=require('node:test'),assert=require('node:assert/strict');
const {harness}=require('./helpers/game-harness.cjs');
function scene(transform){
 const {run}=harness(false,transform);
 run(`startSelectedCharacter();matchClock.competitive=true;matchClock.section=4;matchClock.sectionEndsAt=gameNow()+9000000;matchClock.blocked=[];matchClock.nextBlocked=[];
 var a=comActors[0], now=gameNow();S.place='山岳区画';a.place=S.place;
 Object.assign(a,{character:'hyouga',level:15,hp:12,st:100,preferredWeaponType:'gun',equipment:{weapon:'practice_gun'},equipmentAmmo:{weapon:0},equipmentEffects:{weapon:{id:'practice_gun',durability:3}},bag:[],masteryAttacks:{fist:0,gun:220},recoveryReadyAt:{},bodyInjuries:{}});
 Object.assign(S,{character:'kaito',level:8,hp:1,equipment:{},equipmentAmmo:{},equipmentEffects:{},st:70,bodyInjuries:{}});
 receive('bullets',4,null,a);syncInventory(a);observeOpponent(a,S,now);`);
 return run;
}
test('an empty weapon cannot bypass survival checks just because the projected hit would finish',()=>{
 const before=scene(s=>s.replace('(!finite||loaded>0)&&target.hp<=perHit*.85','target.hp<=perHit*.85').replace('(!finite||loaded>0)&&target.hp<=perHit*0.85','target.hp<=perHit*0.85'));
 const after=scene();
 assert.equal(before("evaluateCombat(a,S,now,'player').action"),'reload');
 assert.equal(after("evaluateCombat(a,S,now,'player').action"),'retreat');
 assert.equal(after("handleComCombatDecision(a,S,now,'player')"),true);
 assert.notEqual(after('a.place'),after('S.place'));
 assert.equal(after('a.equipmentAmmo.weapon'),0);
 assert.equal(after('a.inventory.bullets'),4);
 assert.equal(after('S.hp'),1);
});
test('a ready finishing shot or healthy reload still works as before',()=>{
 const loaded=scene();loaded('a.equipmentAmmo.weapon=1');
 assert.equal(loaded("evaluateCombat(a,S,now,'player').action"),'attack');
 const healthy=scene();healthy('a.hp=180');
 assert.equal(healthy("evaluateCombat(a,S,now,'player').action"),'reload');
 assert.equal(healthy("handleComCombatDecision(a,S,now,'player')"),true);
 assert.equal(healthy('a.place'),healthy('S.place'));
 assert.equal(healthy('a.equipmentAmmo.weapon'),4);
});

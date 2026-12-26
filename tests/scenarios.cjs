const vm=require('node:vm');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const script=new vm.Script(fs.readFileSync('../dist/model.js','utf8')+'\nKvitka');
let data={},t=+new Date(2026,1,1,20,0);
class DemoDate extends Date{
 constructor(...args){if(args.length)super(...args);else super(t)}
 static now(){return t}
}
const window={matchMedia:()=>({matches:false})};
const localStorage={getItem(key){return data[key]},setItem(key,v){data[key]=v}};
function player(storage=localStorage){return script.runInNewContext({window,localStorage:storage,Date:DemoDate})}
const info={seconds:12,mode:'Demo',quality:98};
let k=player(),k2=player();
assert.equal(k.balance(),2480);
assert.equal(k.streak(),7);
assert.equal(k.levelXP(),750);
assert.equal(k.picks().length,4);
assert.ok(k.locked(k.mission('sew')));
assert.equal(k.complete('bike',info),null);
assert.equal(k.complete('coffee',info),null);
assert.ok(k.complete('dishes',info));
assert.equal(k2.complete('dishes',info),null);
assert.equal(k2.balance(),2600);
const b=k2.complete('chop',info);
assert(b.bonus);
assert.equal(b.unlocks[0].id,'sew');
assert.equal(b.badges[0].id,'chest');
assert.equal(k2.level(),6);
assert.equal(k2.levelXP(),0);
assert.equal(k2.balance(),2920);
assert.equal(k.complete('plant',info).bonus,false);
assert.equal(k.balance(),3000);
assert.equal(k.today().length,4);
assert.equal(k.withdraw(0,'card'),undefined);
assert.equal(k.withdraw(499,'bank'),undefined);
assert.equal(k.withdraw(3001,'bank'),undefined);
assert.equal(k.withdraw(-420,'bank'),undefined);
assert.equal(k.withdraw(750,'nonsense'),undefined);
assert.equal(k.withdraw(500.05,'card'),undefined);
assert.equal(k.withdraw(3000,'card').tokens,-3000);
assert.equal(k.balance(),0);
k2.sync();assert.equal(k2.balance(),0);
console.log('PASS No duplicate awards, threshold and unlock logic, multi-tab refresh, minimum and maximum cashouts.');
const first=k.picks().map(m=>m.id).join(',');
t=+new Date(2026,1,2,0,1);
assert.equal(k.today().length,0);
assert.equal(k.streak(),7);
assert.notEqual(first,k.picks().map(m=>m.id).join(','));
assert.ok(k.complete('dishes',info));
assert.equal(k.streak(),8);
assert.equal(k.balance(),120);
t=+new Date(2026,1,4,0,1);
assert.equal(k.streak(),0);
assert.ok(k.complete('dishes',info));
assert.equal(k.streak(),1);
assert.equal(k.streak(true),8);
for(let m of k.catalog)if(!k.locked(m)&&!k.done(m.id))k.complete(m.id,info);
assert.ok(k.level()>=7);
assert.ok(!k.locked(k.mission('bike')));
assert.equal(k.user.log.filter(r=>r.day===k.day()&&r.kind==='bonus').length,1);
assert.ok(k.unlocked().some(b=>b.id==='gem'));
assert.ok(k.unlocked().some(b=>b.id==='trophy'));
console.log('PASS Daily rotation, new-day mission eligibility, consecutive streak, missed-day reset and full-game progression.');
const denied=player({getItem(){throw Error()},setItem(){throw Error()}});
assert.equal(denied.persistent,false);
denied.complete('dishes',info);
assert.equal(denied.balance(),2600);
console.log('PASS Storage denied still yields a functional session.');
for(const date of [[2026,11,31],[2028,1,28],[2026,2,28],[2026,9,24],[2026,4,9]]){
 t=+new Date(...date,19,30);
 data={};
 k=player();assert.equal(k.streak(),7);
 const next=new Date(t);next.setDate(next.getDate()+1);t=+next;
 assert.equal(k.streak(),7);
 k.complete('plant',info);
 assert.equal(k.streak(),8);
}
console.log('PASS Month, leap day, calendar year and seasonal clock boundaries.');

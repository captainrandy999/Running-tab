const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const bills=require('../bills.js');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const item={id:'a',person:'Gas Co.',direction:'i_owe',cents:12450,reason:'December',date:'2026-11-28',dueDate:'2026-12-12'};
test('only outstanding Money entries with real due dates show in To-Do, without modifying the entry',()=>{
 const money=[item,{...item,id:'b',dueDate:''},{...item,id:'c',dueDate:'2026-02-31'},
  {...item,id:'d',settled:true},{...item,id:'e',direction:'to_me',cents:null},item];
 const before=JSON.stringify(money);
 const [pay,collect]=bills.project(money);
 assert.equal(bills.project(money).length,2);
 assert.equal(pay.id,'money-due:a');
 assert.equal(pay.due,'2026-12-12');
 assert.equal(pay.notify,false);
 assert.match(pay.title,/^Pay Gas Co\. · \$124\.50 · December$/);
 assert.match(collect.title,/^Follow up with Gas Co\. · \$ TBD/);
 assert.equal(JSON.stringify(money),before);
});
test('editable alert fields are optional, and a removed due date also removes its alert',()=>{
 assert.equal(bills.fields('2026-02-29','08:00'),null);
 assert.deepEqual(bills.fields('2028-02-29','14:27'),{dueDate:'2028-02-29',billAlertTime:'14:27'});
 assert.deepEqual(bills.fields('','08:00'),{dueDate:'',billAlertTime:''});
 assert.equal(bills.fields('2026-12-12','24:00'),null);
 assert.equal(bills.project([{...item,billAlertTime:'08:00'}])[0].notify,true);
});
test('snapshot reuses the original debt ID across edits and removes it after settlement or deletion',()=>{
 const todo='[{"id":"real","done":false}]';
 const payload=money=>JSON.parse(bills.snapshot(todo,JSON.stringify(money)));
 assert.equal(payload([item]).length,2);
 const edit={...item,dueDate:'2026-12-13',billAlertTime:'10:30'};
 const [normal,bill]=payload([edit]);
 assert.deepEqual(normal,{id:'real',done:false});
 assert.equal(bill.id,payload([item])[1].id);
 assert.equal(bill.due,'2026-12-13');
 assert.equal(bill.remindTime,'10:30');
 assert.equal(bill.bill,true);
 assert.deepEqual(payload([{...edit,settled:true}]),[normal]);
 assert.deepEqual(payload([]),[normal]);
});
test('Android routes bill alerts to the Money entry rather than marking a debt paid',()=>{
 const dir='android/app/src/main/java/ca/runningtab/widget/';
 assert.match(read(dir+'MainActivity.java'),/MyDayBills\?\.snapshot\(todo,money\)/);
 assert.match(read(dir+'ReminderManager.java'),/if \(bill\) open.putExtra\(MainActivity.EXTRA_ITEM_KEY, id\)/);
 assert.match(read(dir+'ReminderManager.java'),/if \(!bill\) builder.addAction[\s\S]*?"Done"/);
 assert.match(read('view.js'),/billId[\s\S]*?if\(billId\)name='money'/);
});

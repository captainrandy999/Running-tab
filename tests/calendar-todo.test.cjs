const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const {group,windowFor}=require('../calendar-todo.js');
const now=new Date(2026,11,9,13);
const timed=(id,day,h,link)=>({id:String(id),title:'Event',start:+new Date(2026,11,day,h),end:+new Date(2026,11,day,h+1),link});
test('past events never go overdue; today and the next 21 days are distinct',()=>{
 const result=group([timed(1,8,12),timed(2,9,8),timed(3,30,8),timed(4,31,8)],now);
 assert.deepEqual(result.today.map(e=>e.id),['2']);
 assert.deepEqual(result.upcoming.map(e=>e.id),['3']);
 assert.deepEqual(windowFor(now),[+new Date(2026,11,9),+new Date(2026,11,31)]);
});
test('all-day boundaries use the calendar date, not the local offset',()=>{
 const event={id:'5',title:'School event',allDay:true,start:Date.UTC(2026,11,9),end:Date.UTC(2026,11,10)};
 assert.equal(group([event],now).today[0].day,'2026-12-09');
 assert.equal(group([event],new Date(2026,11,10)).today.length,0);
});
test('acknowledging one occurrence leaves the next; undo and a reschedule restore visibility',()=>{
 const first=timed(8,9,10),next=timed(8,16,10),moved=timed(8,9,11);
 const ack={['8@'+first.start]:now.getTime()};
 const filtered=group([first,next],now,ack);
 assert.equal(filtered.today.length,0);
 assert.equal(filtered.upcoming.length,1);
 assert.equal(group([first,next],now,{}).today.length,1);
 assert.equal(group([moved],now,ack).today.length,1);
});
test('only exact MyDay links are deduplicated, not titles',()=>{
 const event=timed(10,9,10,'abc@2026-12-09'),sameTitle=timed(11,9,10);
 assert.deepEqual(group([event,sameTitle,sameTitle],now,{},new Set(['abc@2026-12-09'])).today.map(e=>e.id),['11']);
});
test('calendar acknowledgement is separate from task and backup state',()=>{
 const module=read('calendar-todo.js');
 assert.match(module,/myday-calendar-acknowledged-v1/);
 assert.doesNotMatch(module,/running-tab-todo-v1|runningtab:todo-changed/);
 for(const file of ['backup.js','web-drive-sync.js'])assert.doesNotMatch(read(file),/myday-calendar-acknowledged/);
});

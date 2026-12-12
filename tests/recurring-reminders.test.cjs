const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const Repeat=require('../repeat.js');

function parser(DateClass=Date){
 const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
 const start=html.indexOf('const TodoParser=(()=>{'),end=html.indexOf('\nconst money=',start);
 assert.ok(start>=0&&end>start);
 const sandbox={window:{MyDayRepeat:Repeat},Date:DateClass};
 vm.runInNewContext(html.slice(start,end)+'\nglobalThis.parsed=TodoParser;',sandbox);
 return sandbox.parsed;
}

test('actual To-Do parser turns spoken recurrence into a dated task',()=>{
 const p=parser();
 const friday=p.interpret('Remind me every Friday at 4 PM to submit my hours');
 assert.equal(friday.title,'Submit my hours');
 assert.equal(friday.remindTime,'16:00');
 assert.equal(friday.repeat.type,'weekly');
 assert.equal(friday.repeat.weekday,5);
 const fridayEvening=p.interpret('Remind me every Friday evening at 10 to call the supplier');
 assert.equal(fridayEvening.remindTime,'22:00');
 assert.equal(fridayEvening.repeat.weekday,5);
 assert.equal(fridayEvening.title,'Call the supplier');
 assert.equal(friday.dueType,'day');
 const monthly=p.interpret('Remind me on the first Monday of every month about the firefighters meeting');
 assert.equal(monthly.repeat.type,'monthly-weekday');
 assert.equal(monthly.repeat.weekday,1);
 assert.equal(monthly.repeat.week,1);
 const quarter=p.interpret('Remind me every three months to change the furnace filter');
 assert.equal(quarter.repeat.interval,3);
 assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(quarter.due));
 const oneTime=p.interpret('Remind me tomorrow to order supplies');
 assert.equal(oneTime.repeat,null);
});

test('spoken every-five-minutes-until-stopped means automatic reminders, not title text',()=>{
 const p=parser();
 const result=p.interpret('remind me to turn off my reminders every 5 minutes until I turn off my reminders');
 assert.equal(result.title,'Turn off my reminders');
 assert.equal(result.repeat.type,'minutes');
 assert.equal(result.repeat.interval,5);
 assert.equal(result.dueType,'day');
 assert.ok(/^([01]\d|2[0-3]):[0-5]\d$/.test(result.remindTime));
 const target=new Date(result.due+'T'+result.remindTime);
 assert.ok(target.getTime()>Date.now()&&target.getTime()-Date.now()<7*60*1000);
});

test('minute interval starts in five minutes and Done stops the nagging cycle',()=>{
 const start=Repeat.firstMinuteAlert(5,new Date(2026,10,20,11,35,20));
 assert.deepEqual(start,{due:'2026-11-20',time:'11:41'});
 const result=Repeat.complete({done:false,repeat:{type:'minutes',interval:5},due:start.due,remindTime:start.time},new Date(2026,10,20,11,41));
 assert.equal(result.done,true);
});

test('parses normal spoken recurrence schedules',()=>{
 const weekly=Repeat.extract('Remind me every Friday at 4 PM to submit my hours');
 assert.deepEqual(weekly.repeat,{type:'weekly',weekday:5});
 assert.equal(weekly.text,'Remind me at 4 PM to submit my hours');
 const monthly=Repeat.extract('Remind me on the first Monday of every month about the firefighters meeting');
 assert.deepEqual(monthly.repeat,{type:'monthly-weekday',week:1,weekday:1});
 const quarterly=Repeat.extract('Remind me every three months to change the furnace filter');
 assert.deepEqual(quarterly.repeat,{type:'months',interval:3});
});

test('weekly reminder today still schedules today if the time is in the future',()=>{
 assert.equal(Repeat.firstDue({type:'weekly',weekday:5},'16:00',new Date(2026,10,20,9,30)),'2026-11-20');
 assert.equal(Repeat.firstDue({type:'weekly',weekday:5},'08:00',new Date(2026,10,20,9,30)),'2026-11-27');
});

test('first Monday of each month honors actual weekday and month boundaries',()=>{
 const repeat={type:'monthly-weekday',week:1,weekday:1};
 assert.equal(Repeat.firstDue(repeat,'19:00',new Date(2026,10,20,10)),'2026-12-07');
 assert.equal(Repeat.next({repeat,due:'2026-12-07',remindTime:'19:00'},new Date(2026,11,7,19)),'2027-01-04');
});

test('three-month reminders preserve anchor date and do not drift in short months',()=>{
 const repeat={type:'months',interval:3,day:31};
 assert.equal(Repeat.firstDue(repeat,'08:00',new Date(2026,10,30,11)),'2027-02-28');
 assert.equal(Repeat.next({repeat,due:'2027-02-28',remindTime:'08:00'},new Date(2027,1,28,8)),'2027-05-31');
});

test('finishing a repeating occurrence does not mark future instances completed',()=>{
 const before={id:'1',title:'Change filter',repeat:{type:'weekly',weekday:5},dueType:'day',due:'2026-11-20',remindTime:'08:00',notify:true,done:false};
 const after=Repeat.complete(before,new Date(2026,10,20,12));
 assert.equal(after.due,'2026-11-27');
 assert.equal(after.done,false);
 assert.equal(after.completedOccurrences,1);
 assert.equal(before.due,'2026-11-20');
 const plain=Repeat.complete({...before,repeat:null},new Date(2026,10,20,12));
 assert.equal(plain.done,true);
});

test('late completion skips past occurrences, does not create many queued alerts',()=>{
 const prior={repeat:{type:'daily'},due:'2026-11-01',remindTime:'08:00'};
 assert.equal(Repeat.next(prior,new Date(2026,10,20,11)),'2026-11-21');
});

test('an ignored daily notification still has a next occurrence without tapping Done',()=>{
 const daily={done:false,repeat:{type:'daily'},dueType:'day',due:'2026-11-20',remindTime:'17:00'};
 assert.equal(Repeat.currentOrNext(daily,new Date(2026,10,20,16)),'2026-11-20');
 assert.equal(Repeat.currentOrNext(daily,new Date(2026,10,20,18)),'2026-11-21');
 assert.equal(Repeat.currentOrNext(daily,new Date(2026,10,21,18)),'2026-11-22');
 assert.equal(daily.due,'2026-11-20','the saved schedule anchor remains intact');
 const acknowledged=Repeat.complete(daily,new Date(2026,10,20,18));
 assert.equal(acknowledged.done,false);
 assert.equal(acknowledged.due,'2026-11-21');
});

test('unacknowledged weekly and monthly reminders display their next valid dates',()=>{
 const weekly={done:false,repeat:{type:'weekly',weekday:5},dueType:'day',due:'2026-11-20',remindTime:'17:00'};
 assert.equal(Repeat.currentOrNext(weekly,new Date(2026,10,20,18)),'2026-11-27');
 const monthly={done:false,repeat:{type:'monthly-weekday',week:1,weekday:1},dueType:'day',due:'2026-11-02',remindTime:'17:00'};
 assert.equal(Repeat.currentOrNext(monthly,new Date(2026,10,20,18)),'2026-12-07');
});


test('spoken reminder wording does not become part of the task title',()=>{
 const p=parser();
 const examples=[
  ['Remind me to pull the batteries from the boat','Pull the batteries from the boat'],
  ['remind me to: pull the batteries from the boat','Pull the batteries from the boat'],
  ['remind me to to pull the batteries from the boat','Pull the batteries from the boat'],
  ['remind me tomorrow to pull the batteries from the boat','Pull the batteries from the boat'],
  ['Remind me to pull the batteries from the boat tomorrow','Pull the batteries from the boat'],
  ['Remind me in 2 days to pull the batteries from the boat','Pull the batteries from the boat'],
  ['Remind me that I need to pull the batteries from the boat','Pull the batteries from the boat'],
  ['Remind me to ask about the roof','Ask about the roof'],
  ['Remind me to take medication every day','Take medication'],
  ['Remind me every Friday at 4 PM to submit my hours','Submit my hours']
 ];
 for(const [phrase,expected] of examples)assert.equal(p.interpret(phrase).title,expected,phrase);
 const daily=p.interpret('Remind me to take medication every day');
 assert.equal(daily.repeat.type,'daily');
 const weekly=p.interpret('Remind me every Friday at 4 PM to submit my hours');
 assert.equal(weekly.repeat.type,'weekly');
});

test('spoken time defaults infer AM or PM but explicit phrasing wins',()=>{
 const p=parser();
 const cases=[["Remind me tomorrow at 3 to call the Mountain Store","15:00"],["Remind me tomorrow at 3 o’clock to call the Mountain Store","15:00"],["Remind me tomorrow at 3 o'clock to call the Mountain Store","15:00"],["Remind me tomorrow at 3:00 to call the Mountain Store","15:00"],["Remind me tomorrow at 8 to call the Mountain Store","08:00"],["Remind me tomorrow at 8 oclock to call the Mountain Store","08:00"],["Remind me tomorrow at 8:30 to call the Mountain Store","08:30"],["Remind me tomorrow at 6 to call the Mountain Store","18:00"],["Remind me tomorrow at 7 to call the Mountain Store","07:00"],["Remind me tomorrow at 12 to call the Mountain Store","12:00"],["Remind me tomorrow at 3 AM to call the Mountain Store","03:00"],["Remind me tomorrow at 8 PM to call the Mountain Store","20:00"],["Remind me tomorrow at 3 in the morning to call the Mountain Store","03:00"],["Remind me tomorrow afternoon at 3 to call the Mountain Store","15:00"],["Remind me tomorrow at 9 in the evening to call the Mountain Store","21:00"],["Remind me tomorrow at 03:00 to call the Mountain Store","03:00"],["Remind me tomorrow at 15:00 to call the Mountain Store","15:00"],["Remind me tomorrow at noon to call the Mountain Store","12:00"],["Remind me tomorrow at midnight to call the Mountain Store","00:00"]];
 for(const [phrase,expected] of cases){
  const result=p.interpret(phrase);
  assert.equal(result.remindTime,expected,phrase);
  assert.equal(result.dueType,'day',phrase);
  assert.equal(result.title,'Call the Mountain Store',phrase);
 }
});

test('today without an explicit time defaults to one hour ahead, including midnight rollover',()=>{
 function frozen(y,m,d,h,min){
  const instant=new Date(y,m,d,h,min).getTime();
  return class extends Date{
   constructor(...args){super(...(args.length?args:[instant]));}
   static now(){return instant;}
  };
 }
 const p=parser(frozen(2026,10,30,12,34));
 for(const phrase of ['Remind me today to call the supplier','Remind me to call the supplier today','Today remind me to call the supplier']){
  const r=p.interpret(phrase);assert.equal(r.due,'2026-11-30',phrase);assert.equal(r.remindTime,'13:34',phrase);assert.equal(r.title,'Call the supplier',phrase);
 }
 assert.equal(p.interpret('Remind me today at 3 PM to call').remindTime,'15:00');
 assert.equal(p.interpret('Remind me today at 8 AM to call').remindTime,'08:00');
 assert.equal(p.interpret('Remind me tomorrow to call').remindTime,null);
 const late=parser(frozen(2026,10,30,23,35)).interpret('Remind me today to call');
 assert.equal(late.due,'2026-12-01');assert.equal(late.remindTime,'00:35');
});

test('Android reminder puts Tomorrow directly on the notification and keeps the three short options',()=>{
 const path=require('node:path');
 const read=file=>fs.readFileSync(path.join(__dirname,'../android/app/src/main/java/ca/runningtab/widget',file),'utf8');
 const manager=read('ReminderManager.java');
 const receiver=read('ReminderReceiver.java');
 const post=manager.slice(manager.indexOf('private static void postNotification'));
 assert.match(post,/\.addAction\([^\n]+, "Done",/);
 assert.match(post,/\.addAction\([^\n]+, "Remind me again",/);
 assert.match(post,/\.addAction\([^\n]+, "Tomorrow",\s*snoozeActionPending\(context, id, ReminderSnoozeTime\.TOMORROW, source\)/);
 assert.match(receiver,/ReminderManager\.snooze\(context, parts\.get\(0\), parts\.get\(1\), source\)/);
 const short=manager.slice(manager.indexOf('static void showSnoozeOptions'),manager.indexOf('private static void postNotification'));
 for(const choice of ['15','60','240']) assert.ok(short.includes('snoozeActionPending(context, id, "'+choice+'", source)'));
 const snooze=manager.slice(manager.indexOf('static void snooze('),manager.indexOf('static void deliverSnoozed'));
 assert.match(snooze,/scheduledTime\(task\) != source/);
 assert.match(snooze,/writeSnoozes\(context, snoozes\)/);
 assert.doesNotMatch(snooze,/task\.put\(/);
});

test('time-only spoken reminders use the current local date without rolling over',()=>{
 const instant=new Date(2026,11,12,12,15).getTime();
 const p=parser(class extends Date{
  constructor(...args){super(...(args.length?args:[instant]));}
  static now(){return instant;}
 });
 for(const [phrase,date,time] of [
  ['Remind me to call the supplier at 10:00','2026-12-12','10:00'],
  ['Remind me at 10 PM to call the supplier','2026-12-12','22:00'],
  ['Remind me to call the supplier tomorrow at 10:00','2026-12-13','10:00'],
  ['Remind me at 10:00 on Monday to call the supplier','2026-12-14','10:00']
 ]){
  const result=p.interpret(phrase);
  assert.equal(result.title,'Call the supplier',phrase);
  assert.equal(result.dueType,'day',phrase);
  assert.equal(result.due,date,phrase);
  assert.equal(result.remindTime,time,phrase);
 }
 assert.equal(p.interpret('Remind me to call the supplier').dueType,'none');
 const unknown=p.interpret('Remind me to call the supplier on 2026-02-30 at 10:00');
 assert.equal(unknown.unrecognized,true);
 assert.equal(unknown.dueType,'none');
});

test('timed reminders distinguish everyday wording, spoken dayparts, and explicit days',()=>{
 const instant=new Date(2026,11,12,9,15).getTime();
 const p=parser(class extends Date{
  constructor(...args){super(...(args.length?args:[instant]));}
  static now(){return instant;}
 });
 for(const [phrase,title,date,time] of [
  ['Please remind me to call the supplier at 10:00','Call the supplier','2026-12-12','10:00'],
  ['Remind me to check on the delivery at 10:00','Check on the delivery','2026-12-12','10:00'],
  ['Remind me to check in with Bonnie at 10:00','Check in with Bonnie','2026-12-12','10:00'],
  ['Remind me to call Bonnie about the evening shift at 10:00','Call Bonnie about the evening shift','2026-12-12','10:00'],
  ['Remind me to call Bonnie at 10:00 in the evening','Call Bonnie','2026-12-12','22:00'],
  ['Remind me tomorrow afternoon at 4 to call Bonnie','Call Bonnie','2026-12-13','16:00'],
  ['Remind me at 10:00 tomorrow evening to call Bonnie','Call Bonnie','2026-12-13','22:00'],
  ['Remind me Monday evening at 10 to call Bonnie','Call Bonnie','2026-12-14','22:00'],
  ['Remind me to call Bonnie at 10:00 Monday evening','Call Bonnie','2026-12-14','22:00'],
  ['Remind me to call Bonnie at 10:00 Friday','Call Bonnie','2026-12-18','10:00'],
  ['Remind me to call Bonnie at 10:00 December 14','Call Bonnie','2026-12-14','10:00'],
  ['Remind me to call Bonnie at 10:00 on December 14','Call Bonnie','2026-12-14','10:00']
 ]){
  const result=p.interpret(phrase);
  assert.equal(result.title,title,phrase);
  assert.equal(result.dueType,'day',phrase);
  assert.equal(result.due,date,phrase);
  assert.equal(result.remindTime,time,phrase);
  assert.equal(result.unrecognized,false,phrase);
 }
 for(const phrase of ['Remind me to call at 10 on February 30','Remind me to call at 10 February 30','Remind me to call at 10 on 2027-02-30']){
  const result=p.interpret(phrase);
  assert.equal(result.unrecognized,true,phrase);
  assert.equal(result.dueType,'none',phrase);
 }
});

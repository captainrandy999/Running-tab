/* A dated Money entry is the source of truth. To-Do and Android snapshots
   project it without writing a second task to storage, Drive or backups. */
((root,factory)=>{
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.MyDayBills=api;
})(globalThis,()=>{
 'use strict';
 const STORE='running-tab-simple-v1';
 const PREFIX='money-due:';
 const money=new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'});
 function validDay(day){
  if(typeof day!=='string'||!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(day))return false;
  const d=new Date(day+'T12:00:00Z');
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===day;
 }
 const validTime=time=>typeof time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(time);
 function fields(day,time){
  if(!day)return {dueDate:'',billAlertTime:''};
  if(!validDay(day)||time&&!validTime(time))return null;
  return {dueDate:day,billAlertTime:time||''};
 }
 function project(entries){
  if(!Array.isArray(entries))return [];
  const seen=new Set();
  return entries.flatMap(r=>{
   if(!r||r.settled===true||!validDay(r.dueDate)||typeof r.id!=='string'||!r.id||
      seen.has(r.id)||typeof r.person!=='string'||!r.person.trim()||
      !['i_owe','to_me'].includes(r.direction))return [];
   seen.add(r.id);
   const paid=r.direction==='i_owe';
   const title=(paid?'Pay ':'Follow up with ')+r.person.trim();
   const amount=Number.isSafeInteger(r.cents)&&r.cents>0?money.format(r.cents/100):'$ TBD';
   const reason=typeof r.reason==='string'&&r.reason.trim()?r.reason.trim():null;
   return [{id:PREFIX+r.id,moneyId:r.id,bill:true,title: title+' · '+amount+
     (reason?' · '+reason:''),dueType:'day',due:r.dueDate,
     remindTime:validTime(r.billAlertTime)?r.billAlertTime:'08:00',
     notify:validTime(r.billAlertTime),done:false,created:r.created||''}];
  });
 }
 function read(storage){
  try{return project(JSON.parse(storage.getItem(STORE)||'[]'));}catch(e){return [];}
 }
 function snapshot(todos,moneyRecords){
  try{
   const tasks=JSON.parse(todos),entries=project(JSON.parse(moneyRecords));
   if(!Array.isArray(tasks)||!entries.length)return todos;
   const ids=new Set(tasks.map(t=>t?.id));
   return JSON.stringify(tasks.concat(entries.filter(t=>!ids.has(t.id))));
  }catch(e){return todos;}
 }
 return {STORE,PREFIX,validDay,validTime,fields,project,read,snapshot};
});

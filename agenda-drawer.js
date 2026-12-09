/* Read-only calendar overlay. It never changes a task or writes to a calendar. */
(()=>{
'use strict';
const $=id=>document.getElementById(id), model=window.MyDayAgendaModel;
const handle=$('agendaHandle'), drawer=$('agendaDrawer');
if(!handle||!drawer||!model)return;
const modes=['today','week','month'];
const content=$('agendaContent'), permission=$('agendaAccess'), permissionText=$('agendaAccessText'), connect=$('agendaConnect');
const bridge=()=>window.MyDayCalendarBridge;
const today=()=>model.key(new Date());
const format=(day,options)=>model.date(day).toLocaleDateString('en-CA',options);
let mode='today',selected=today(),events=[],sequence=0,rangeKey='',access='';
let savedFocus=null;
const make=(tag,text,cls)=>{const el=document.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el;};
function tasks(){
 try{const list=JSON.parse(localStorage.getItem('running-tab-todo-v1')||'[]');return Array.isArray(list)?list:[];}catch{return [];}
}
function row(item,overdue=false){
 const el=make('div','','agenda-row');
 if(item.type==='task'){
  const button=make('button',item.title);button.type='button';
  button.addEventListener('click',()=>{close(false);window.RunningTabView?.openItem?.('todo',item.id);});
  el.append(button,make('span',overdue?'Due '+format(item.day,{month:'short',day:'numeric'}):item.monthOnly?'Due this month':'Task','agenda-meta'));
 }else{
  const time=item.allDay?'All day':item.time===null?'Continues':new Date(item.time).toLocaleTimeString('en-CA',{hour:'numeric',minute:'2-digit'});
  el.append(make('span',time,'agenda-meta'),make('strong',item.title));
 }
 return el;
}
function dayList(day,rows,always=false){
 if(!rows.length&&!always)return;
 const box=make('section','','agenda-days');
 box.append(make('h3',format(day,{weekday:'short',month:'short',day:'numeric'})));
 if(rows.length)box.append(...rows.map(x=>row(x)));
 else box.append(make('p','Nothing scheduled.','agenda-empty'));
 content.append(box);
}
function paint(){
 if(!drawer.open)return;
 const [start,end]=model.bounds(mode,selected);
 const midnight=model.date(today());midnight.setHours(0,0,0,0);
 const beforeToday=new Date(midnight.getTime()-1);
 const {byDay,overdue}=model.build(tasks(),events,[start,end],today(),
  t=>window.MyDayRepeat?.currentOrNext(t,beforeToday)||t.due,
  (t,day)=>{const endOfDay=model.date(day);endOfDay.setHours(23,59,59,999);return window.MyDayRepeat?.next(t,endOfDay);});
 content.replaceChildren();
 $('agendaNavigation').hidden=mode==='today';
 $('agendaPeriod').textContent=mode==='month'?format(selected,{month:'long',year:'numeric'}):
  format(start,{month:'short',day:'numeric'})+' – '+format(model.shift(end,-1),{month:'short',day:'numeric'});
 drawer.querySelectorAll('[data-agenda-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.agendaMode===mode)));
 permission.hidden=access==='ok';
 connect.hidden=access!=='permission';
 permissionText.textContent=access==='permission'?'Allow read-only access to see calendars synced to your phone.':
  access==='loading'?'Loading calendar events…':access==='error'?'Couldn’t read device calendars. Your tasks are still here.':
  access==='limited'?'Showing the first 400 calendar events in this period.':
  access==='unsupported'?'Device calendar events need the updated MyDay Android app.':'';
 if(overdue.length){
  const box=make('section','','agenda-overdue');
  box.append(make('h3','Overdue · '+overdue.length),...overdue.map(x=>row(x,true)));
  content.append(box);
 }
 if(mode==='today'){dayList(start,byDay[start]||[],true);return;}
 if(mode==='week'){
  for(let d=start;d<end;d=model.shift(d,1))dayList(d,byDay[d]||[]);
  if(!Object.keys(byDay).length)content.append(make('p','Nothing scheduled this week.','agenda-empty'));
  return;
 }
 const grid=make('div','','agenda-month');
 for(const d of ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'])grid.append(make('span',d));
 for(let i=0;i<model.date(start).getDay();i++)grid.append(make('span'));
 for(let d=start;d<end;d=model.shift(d,1)){
  const rows=byDay[d]||[];
  const b=make('button',String(model.date(d).getDate()));b.type='button';
  b.setAttribute('aria-pressed',String(d===selected));
  if(d===today())b.setAttribute('aria-current','date');
  const nt=rows.filter(x=>x.type==='task').length,ne=rows.length-nt;
  if(rows.length)b.append(make('small',String(rows.length)));
  b.setAttribute('aria-label',format(d,{weekday:'long',month:'long',day:'numeric'})+(rows.length?', '+ne+' events, '+nt+' tasks':''));
  b.addEventListener('click',()=>{selected=d;paint();content.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});});
  grid.append(b);
 }
 content.append(grid);
 dayList(selected,byDay[selected]||[],true);
}
function refresh(force=false){
 if(!drawer.open)return;
 const [start,end]=model.bounds(mode,selected), nextKey=start+'|'+end;
 if(!bridge()?.postMessage){events=[];access='unsupported';paint();return;}
 if(!force&&rangeKey===nextKey){paint();return;}
 if(rangeKey!==nextKey)events=[];
 rangeKey=nextKey;
 access='loading';paint();
 const id=++sequence;
 try{
  const midnight=s=>{const d=model.date(s);d.setHours(0,0,0,0);return d.getTime();};
  const timeout=setTimeout(()=>{if(id===sequence&&access==='loading'){access='error';paint();}},8000);
  bridge().onmessage=e=>{
   let result;try{result=JSON.parse(e.data);}catch{return;}
   if(result.id!==sequence||result.id!==id)return;
   clearTimeout(timeout);
   events=Array.isArray(result.events)?result.events:[];
   access=['ok','permission','limited'].includes(result.status)?result.status:'error';
   paint();
  };
  bridge().postMessage(JSON.stringify({cmd:'read',id,start:midnight(start),end:midnight(end)}));
 }catch{access='error';paint();}
}
function open(){
 if(drawer.open)return;
 savedFocus=document.activeElement;
 mode='today';selected=today();rangeKey='';
 drawer.showModal();handle.setAttribute('aria-expanded','true');
 refresh();
}
function close(restore=true){
 if(!drawer.open)return;
 drawer.close();++sequence;rangeKey='';events=[];
 handle.setAttribute('aria-expanded','false');
 if(restore)(savedFocus===document.body?handle:savedFocus)?.focus({preventScroll:true});
}
function setMode(value){
 if(!modes.includes(value)||mode===value)return;
 mode=value;if(mode==='today')selected=today();
 content.scrollTop=0;refresh();
}
function step(n){
 if(mode==='week')selected=model.shift(selected,n*7);
 if(mode==='month'){
  const d=model.date(selected),want=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);
  const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  d.setDate(Math.min(last,want));selected=model.key(d);
 }
 content.scrollTop=0;refresh();
}
function gesture(el,action){
 let start=null;
 el.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'&&e.isPrimary)start={id:e.pointerId,x:e.clientX,y:e.clientY};});
 el.addEventListener('pointercancel',()=>{start=null;});
 el.addEventListener('pointerup',e=>{
  if(!start||e.pointerId!==start.id)return;
  const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;
  action(dx,dy);
 });
}
handle.addEventListener('click',open);
gesture(handle,(x,y)=>{if(y < -36&&Math.abs(y)>Math.abs(x)){open();return true;}return false;});
gesture(drawer,(x,y)=>{
 if(Math.abs(x)>55&&Math.abs(x)>Math.abs(y)*1.4){setMode(modes[modes.indexOf(mode)+(x<0?1:-1)]);return true;}
 return false;
});
gesture(drawer.querySelector('.agenda-header'),(x,y)=>{
 if(y>45&&y>Math.abs(x)*1.4){close();return true;}return false;
});
$('agendaClose').addEventListener('click',()=>close());
drawer.addEventListener('cancel',e=>{e.preventDefault();close();});
drawer.addEventListener('click',e=>{if(e.target===drawer&&e.clientY<drawer.getBoundingClientRect().top)close();});
drawer.querySelectorAll('[data-agenda-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.agendaMode)));
$('agendaPrev').addEventListener('click',()=>step(-1));$('agendaNext').addEventListener('click',()=>step(1));
connect.addEventListener('click',()=>{try{bridge()?.postMessage(JSON.stringify({cmd:'permission'}));}catch{}});
window.MyDayAgenda={open,close,isOpen:()=>drawer.open};
window.addEventListener('runningtab:todo-changed',paint);
window.addEventListener('myday:calendar-refresh',()=>refresh(true));
})();

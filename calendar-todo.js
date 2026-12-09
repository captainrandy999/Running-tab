/* Android-only, opt-in calendar rows. Event details never enter task records or sync. */
(function(root) {
'use strict';
const DAY=86400000, KEY='myday-calendar-acknowledged-v1';
const dateKey=(date,utc=false)=>[
 utc?date.getUTCFullYear():date.getFullYear(),
 String((utc?date.getUTCMonth():date.getMonth())+1).padStart(2,'0'),
 String(utc?date.getUTCDate():date.getDate()).padStart(2,'0')
].join('-');
const addDays=(date,n)=>new Date(date.getFullYear(),date.getMonth(),date.getDate()+n);
function windowFor(now) { return [addDays(now,0).getTime(),addDays(now,22).getTime()]; }
function group(events,now,ack={},links=new Set()) {
 const today=dateKey(now),last=dateKey(addDays(now,21));
 const result={today:[],upcoming:[]},seen=new Set();
 for(const e of events) {
  if(!e || !/^\d{1,19}$/.test(e.id) || !Number.isFinite(e.start) || !Number.isFinite(e.end))continue;
  const id=e.id+'@'+e.start;
  const first=dateKey(new Date(e.start),e.allDay);
  const lastDay=dateKey(new Date(Math.max(e.start,e.end-1)),e.allDay);
  if(seen.has(id)||ack[id]||links.has(e.link)||first>last||lastDay<today)continue;
  seen.add(id);
  const day=first<today?today:first;
  result[day===today?'today':'upcoming'].push({...e,day,key:id});
 }
 for(const list of Object.values(result)) list.sort((a,b)=>a.day.localeCompare(b.day)||
  Number(b.allDay)-Number(a.allDay)||a.start-b.start||a.key.localeCompare(b.key));
 return result;
}
if(typeof module==='object' && module.exports) module.exports={group,windowFor,dateKey};
if(!root?.document)return;
const bridge=root.MyDayDeviceCalendar,doc=root.document;
const get=id=>doc.getElementById(id);
if(!bridge || !get('todoCalendarSettings'))return;
let requestId=0,pending=false,calendarRows=[],lastUndo=null,undoTimer=null,links=new Set(),calendarDay='';
let ack={};
try{ack=JSON.parse(localStorage.getItem(KEY)||'{}')||{};if(Array.isArray(ack)||typeof ack!=='object')ack={};}catch(e){}
function saveAck(next) {
 try{
  Object.keys(next).forEach(k=>{if(!Number.isFinite(next[k])||next[k]<Date.now()-31*DAY)delete next[k];});
  localStorage.setItem(KEY,JSON.stringify(next));ack=next;return true;
 }catch(e){notice('Could not save on this device.');return false;}
}
function notice(message,canUndo=false) {
 clearTimeout(undoTimer);
 const el=get('todoCalendarNotice');
 el.hidden=false;
 el.querySelector('span').textContent=message;
 el.querySelector('button').hidden=!canUndo;
 undoTimer=setTimeout(()=>{el.hidden=true;lastUndo=null;},7000);
}
function request(action='read',selection,force=false) {
 if(action==='read' && pending&&!force)return;
 const now=new Date(),[start,end]=windowFor(now);
 if(action==='disable') {calendarRows=[];render();get('todoCalendarChoices').replaceChildren();delete get('todoCalendarChoices').dataset.stamp;}
 if(action==='enable'||action==='disable') get('todoCalendarEnabled').disabled=true;
 if(action==='select') get('todoCalendarChoices').disabled=true;
 pending=true;
 try {bridge.postMessage(JSON.stringify({action,selection,id:++requestId,start,end}));}
 catch(e){pending=false;get('todoCalendarEnabled').disabled=false;get('todoCalendarChoices').disabled=false;notice('Calendar is unavailable on this device.');}
}
function updateSettings(payload) {
 const toggle=get('todoCalendarEnabled'),choices=get('todoCalendarChoices'),status=get('todoCalendarStatus');
 toggle.checked=payload.enabled===true;toggle.disabled=false;choices.disabled=false;

 choices.hidden=!payload.enabled||!Array.isArray(payload.calendars)||!payload.calendars.length;
 get('todoCalendarAllow').hidden=!payload.enabled||payload.allowed!==false;
 status.hidden=false;
 if(!payload.enabled)status.textContent='Off';
 else if(payload.status==='error')status.textContent='Could not read your calendar. Try reopening MyDay.';
 else if(!payload.allowed)status.textContent='Allow calendar access to see events here.';
 else if(!payload.calendars?.length)status.textContent='No visible calendars found on this phone.';
 else if(payload.status==='limited')status.textContent='Only the first 400 events are shown. Choose fewer calendars to narrow the list.';
 else status.hidden=true;
 const stamp=JSON.stringify(payload.calendars||[]);
 if(choices.dataset.stamp===stamp)return;
 const openId=doc.activeElement?.dataset?.calendarChoice;
 choices.replaceChildren();choices.dataset.stamp=stamp;
 for(const item of payload.calendars||[]) {
  const input=doc.createElement('input'), label=doc.createElement('label');
  input.type='checkbox';input.checked=item.selected===true;input.dataset.calendarChoice=item.id;
  label.className='reminder-check';label.append(input,doc.createTextNode(' '+item.name));choices.append(label);
  if(openId===item.id)input.focus({preventScroll:true});
 }
}
function eventRow(e,today) {
 const row=doc.createElement('div'),input=doc.createElement('input'),main=doc.createElement('div');
 const title=doc.createElement('strong'),date=doc.createElement('small');
 row.className='task todo-item myday-calendar-row';input.type='checkbox';
 title.textContent=e.title||'Calendar event';
 input.setAttribute('aria-label','Acknowledge '+title.textContent+' in MyDay');
 const parts=[];
 if(!today)parts.push(new Date(e.day+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}));
 parts.push(e.allDay?'All day':dateKey(new Date(e.start))<e.day?'Ongoing':new Date(e.start).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}));
 date.textContent='Calendar · '+parts.join(' · ');
 main.append(title,date);row.append(input,main);
 input.addEventListener('change',()=>{
  if(!input.checked)return;
  if(!saveAck({...ack,[e.key]:Math.max(e.start,e.end,Date.now())})){input.checked=false;return;}
  lastUndo=e.key;render();
  notice('Hidden from To-Do. Still on your calendar.',true);
  get('todoCalendarNotice').querySelector('button').focus({preventScroll:true});
 });
 return row;
}
function render(taskLinks) {
 if(taskLinks)links=taskLinks;
 const today=get('todoCalendarToday'),upcoming=get('todoCalendarUpcoming');
 if(!today||!upcoming)return;
 const groups=group(calendarRows,new Date(),ack,links);
 const upcomingList=upcoming.querySelector('div');
 // Do not replace calendar controls on a refresh unless their contents changed.
 for(const [element,rows,now] of [[today,groups.today,true],[upcomingList,groups.upcoming,false]]) {
  const stamp=JSON.stringify(rows);
  if(element.dataset.calendarStamp!==stamp){element.replaceChildren(...rows.map(e=>eventRow(e,now)));element.dataset.calendarStamp=stamp;}
 }
 today.hidden=!groups.today.length;upcoming.hidden=!groups.upcoming.length;
 upcoming.querySelector('summary').textContent='Upcoming calendar events ('+groups.upcoming.length+')';
 const empty=get('todoNothingOutstanding'),heading=get('todoUrgentHeading');
 if(empty)empty.hidden=Boolean(groups.today.length||groups.upcoming.length);
 if(heading)heading.hidden=!groups.today.length&&heading.dataset.tasks!=='yes';
}
bridge.onmessage=event=>{
 let data;
 try{data=JSON.parse(event.data);}catch(e){return;}
 if(data.id!==requestId)return;
 pending=false;calendarRows=Array.isArray(data.events)&&data.enabled&&data.allowed?data.events:[];
 calendarDay=dateKey(new Date());
 updateSettings(data);render();
};
get('todoCalendarSettings').hidden=false;
get('todoCalendarEnabled').addEventListener('change',e=>request(e.target.checked?'enable':'disable'));
get('todoCalendarAllow').addEventListener('click',()=>request('enable'));
get('todoCalendarChoices').addEventListener('change',()=>{
 request('select',[...get('todoCalendarChoices').querySelectorAll('input:checked')].map(el=>el.dataset.calendarChoice));
});
get('todoCalendarNotice').querySelector('button').addEventListener('click',()=>{
 if(!lastUndo)return;
 const next={...ack};delete next[lastUndo];
 if(saveAck(next)){lastUndo=null;render();notice('Restored to To-Do.');}
});
root.MyDayCalendarTodo={render,refresh:force=>request('read',undefined,force===true)};
doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)request();});
root.addEventListener('focus',()=>request());
setInterval(()=>{if(!doc.hidden){if(calendarDay!==dateKey(new Date()))render();request();}},60000);
request();
})(typeof window==='undefined'?null:window);

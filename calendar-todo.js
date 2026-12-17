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
function windowFor(now,daysAhead=21) { return [addDays(now,0).getTime(),addDays(now,daysAhead+1).getTime()]; }
function order(day,time) { return day+'T'+String(time).padStart(4,'0'); }
function sortEvent(e) {
 const start=new Date(e.start);
 return order(e.day,e.allDay||dateKey(start)<e.day?0:1+start.getHours()*60+start.getMinutes());
}
function taskOrder(day,time) {
 const m=/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(time||'')?time.split(':').map(Number):null;
 return order(day,m?1+m[0]*60+m[1]:1441);
}
// A calendar app may omit MyDay's link when saving an event. Only fold an
// unlinked timed event into a single matching visible To-Do. Never merge records.
function displayMatches(events,tasks,links) {
 const key=(title,day)=>typeof title==='string'&&title.trim()&&day
  ?day+'\n'+title.trim().replace(/\s+/g,' ').toLowerCase():'';
 const byEvent=new Map(),byTask=new Map(),seen=new Set(),linkedDays=new Set();
 for(const e of events){
  if(!e||!/^\d{1,19}$/.test(e.id)||!Number.isFinite(e.start)||!Number.isFinite(e.end))continue;
  const id=e.id+'@'+e.start;
  if(seen.has(id))continue;
  seen.add(id);
  if(!e.allDay&&new Date(e.start).getTime()!==e.start)continue;
  const k=key(e.title,dateKey(new Date(e.start),e.allDay));
  if(!k)continue;
  if(links.has(e.link))linkedDays.add(e.link);
  byEvent.set(k,[...(byEvent.get(k)||[]),e]);
 }
 for(const t of tasks){
  const k=key(t.title,t.day);
  if(k)byTask.set(k,[...(byTask.get(k)||[]),t]);
 }
 const matches=new Map();
 for(const [k,list] of byEvent){
  const candidates=byTask.get(k);
  if(list.length!==1||candidates?.length!==1)continue;
  const [e]=list,[t]=candidates,start=new Date(e.start);
  if(e.allDay||e.link||t.repeat||linkedDays.has(t.id+'@'+t.day))continue;
  const time=String(start.getHours()).padStart(2,'0')+':'+String(start.getMinutes()).padStart(2,'0');
  if(t.time&&t.time!==time)continue;
  matches.set(e.id+'@'+e.start,{taskId:t.id,start:e.start});
 }
 return matches;
}
function group(events,now,ack={},links=new Set(),daysAhead=21,hiddenRows=new Map()) {
 const today=dateKey(now),tomorrow=dateKey(addDays(now,1)),cutoff=dateKey(addDays(now,21)),last=dateKey(addDays(now,daysAhead));
 const result={today:[],tomorrow:[],upcoming:[],later:[]},seen=new Set();
 for(const e of events) {
  if(!e || !/^\d{1,19}$/.test(e.id) || !Number.isFinite(e.start) || !Number.isFinite(e.end))continue;
  const id=e.id+'@'+e.start;
  const first=dateKey(new Date(e.start),e.allDay);
  const lastDay=dateKey(new Date(Math.max(e.start,e.end-1)),e.allDay);
  if(seen.has(id)||hiddenRows.has(id)||ack[id]||links.has(e.link)||first>last||lastDay<today)continue;
  seen.add(id);
  const day=first<today?today:first;
  result[day===today?'today':day===tomorrow?'tomorrow':day>cutoff?'later':'upcoming'].push({...e,day,key:id});
 }
 for(const list of Object.values(result)) list.sort((a,b)=>sortEvent(a).localeCompare(sortEvent(b))||a.start-b.start||a.key.localeCompare(b.key));
 return result;
}
if(typeof module==='object' && module.exports) module.exports={group,windowFor,dateKey,sortEvent,taskOrder,displayMatches};
if(!root?.document)return;
const bridge=root.MyDayDeviceCalendar,doc=root.document;
const get=id=>doc.getElementById(id);
const shortcut=get('toggleTodoCalendar');
if(!bridge || !get('todoCalendarSettings'))return;
let enabled=false,visibilityPending=false,hasSeparateDefault=false;
const weekLayout=get('widgetWeekColumns'), rollingWeek=get('widgetRollingWeek'), openingMode=get('widgetCalendarDefault');
let weekLayoutSaved=false, rollingWeekSaved=false, openingModeSaved='', weekLayoutWait;
function requestWeekLayout(columns,rolling,mode) {
 if(!weekLayout)return;
 const setting=get('widgetSettingsDetail');
 weekLayout.disabled=true;
 if(rollingWeek)rollingWeek.disabled=true;
 if(openingMode)openingMode.disabled=true;
 clearTimeout(weekLayoutWait);
 weekLayoutWait=setTimeout(()=>{
  weekLayout.checked=weekLayoutSaved;
  if(rollingWeek){rollingWeek.checked=rollingWeekSaved;rollingWeek.disabled=get('widgetRollingWeekRow').hidden;}
  weekLayout.disabled=false;
  if(openingMode&&openingModeSaved){openingMode.value=openingModeSaved;openingMode.disabled=false;openingMode.dispatchEvent(new Event('myday:setting-render'));}
  if(!setting.hidden)notice('Could not change the widget layout. Try again.');
 },2500);
 try{bridge.postMessage(JSON.stringify({action:'widgetWeekLayout',columns,rolling,openingMode:mode}));}catch(e){}
}
let requestId=0,pending=false,calendarRows=[],lastUndo=null,undoTimer=null,links=new Set(),matchableTasks=[],calendarDay='',daysAhead=21;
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
function paintVisibility() {
 const toggle=get('todoCalendarEnabled');
 toggle.disabled=visibilityPending;
 if(!shortcut)return;
 shortcut.hidden=root.RunningTabView?.current?.()!=='todo';
 shortcut.setAttribute('aria-pressed',String(enabled));
 shortcut.setAttribute('aria-disabled',String(visibilityPending));
 shortcut.title=enabled?'Hide calendar events in To-Do':'Show calendar events in To-Do';
}
function request(action='read',selection,force=false) {
 if(action==='read' && pending&&!force)return;
 const now=new Date(),[start,end]=windowFor(now,daysAhead);
 if(['enable','disable','showForSession','hideForSession','allow'].includes(action)) {visibilityPending=true;paintVisibility();}
 if(action==='select') get('todoCalendarChoices').disabled=true;
 pending=true;
 try {bridge.postMessage(JSON.stringify({action,selection,id:++requestId,start,end}));}
 catch(e){pending=false;visibilityPending=false;paintVisibility();get('todoCalendarChoices').disabled=false;notice('Calendar is unavailable on this device.');}
}
function updateSettings(payload) {
 const choices=get('todoCalendarChoices'),status=get('todoCalendarStatus');
 enabled=payload.enabled===true;visibilityPending=false;
 hasSeparateDefault=typeof payload.defaultEnabled==='boolean';
 get('todoCalendarEnabled').checked=hasSeparateDefault?payload.defaultEnabled:enabled;
 get('todoCalendarDefaultSuffix').hidden=!hasSeparateDefault;
 get('todoCalendarHelp').textContent=hasSeparateDefault
  ?'The top calendar button changes this for this app session. This setting does not change the widget.'
  :'This changes the To-Do list in the app, not the widget. The calendar button beside Settings is the same switch.';
 paintVisibility();choices.disabled=false;

 choices.hidden=!payload.enabled||!Array.isArray(payload.calendars)||!payload.calendars.length;
 get('todoCalendarAllow').hidden=!payload.enabled||payload.allowed!==false;
 status.hidden=false;
 if(!payload.enabled)status.textContent=hasSeparateDefault?'Hidden in To-Do right now.':'Off';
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
function eventRow(e,today,group) {
 const row=doc.createElement('div'),input=doc.createElement('input'),main=doc.createElement('div');
 const title=doc.createElement('div'),meta=doc.createElement('div'),date=doc.createElement('span');
 const icon=doc.createElementNS('http://www.w3.org/2000/svg','svg');
 const line=doc.createElementNS(icon.namespaceURI,'path');
 icon.setAttribute('viewBox','0 0 16 16');icon.setAttribute('class','myday-calendar-icon');
 icon.setAttribute('role','img');icon.setAttribute('aria-label','Calendar only');
 line.setAttribute('d','M3 3.5h10a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1ZM2 7h12M5 2v3m6-3v3');
 icon.append(line);
 row.className='task todo-item myday-calendar-row'+(today?' todo-item--today':' todo-item--open');
 row.dataset.calendarRow=e.key;
 row.dataset.todoGroup=group;
 input.type='checkbox';
 const name=e.title||'Calendar event';
 title.className='task-name';title.append(doc.createTextNode(name),icon);
 input.setAttribute('aria-label','Acknowledge '+name+' in MyDay');
 const parts=[new Date(e.day+'T12:00:00').toLocaleDateString('en-CA',{weekday:'short',month:'short',day:'numeric',year:'numeric'})];
 parts.push(e.allDay?'All day':dateKey(new Date(e.start))<e.day?'Ongoing':new Date(e.start).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}));
 date.className='task-date-label';date.textContent=parts.join(' · ');
 if(today){
  const badge=doc.createElement('span');
  badge.className='task-status-pill task-status-pill--today';badge.textContent='Today';meta.append(badge);
 }
 meta.className='task-meta';meta.append(date);
 main.className='task-main';main.append(title,meta);row.append(input,main);
 input.addEventListener('change',()=>{
  if(!input.checked)return;
  if(!saveAck({...ack,[e.key]:Math.max(e.start,e.end,Date.now())})){input.checked=false;return;}
  lastUndo=e.key;render();
  notice('Hidden from To-Do. Still on your calendar.',true);
  get('todoCalendarNotice').querySelector('button').focus({preventScroll:true});
 });
 return row;
}
function render(taskLinks,visibleTasks) {
 if(taskLinks)links=taskLinks;
 if(visibleTasks)matchableTasks=visibleTasks;
 const matches=displayMatches(calendarRows,matchableTasks,links);
 const groups=group(calendarRows,new Date(),ack,links,daysAhead,matches);
 const times=new Map([...matches.values()].map(m=>[m.taskId,m.start]));
 for(const row of get('pending').querySelectorAll('[data-entry-id]')){
  const start=times.get(row.dataset.entryId);
  const old=row.querySelector('[data-matched-event-time]');
  if(start===undefined){old?.remove();continue;}
  const meta=row.querySelector('.task-date-label');
  if(!meta)continue;
  const el=old||doc.createElement('span');
  el.dataset.matchedEventTime='';
  el.textContent=' · Calendar '+new Date(start).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
  if(!old)meta.append(el);
 }
 for(const [name,events,keyGroup] of [['Urgent',groups.today,'urgent'],['Tomorrow',groups.tomorrow,'tomorrow'],['Upcoming',groups.upcoming,'upcoming'],['Later',groups.later,'later']]) {
  const list=get('todo'+name+'Rows'),heading=get(name==='Later'?'todoLater':'todo'+name+'Heading');
  if(!list||!heading)continue;
  const tasks=[...list.children].filter(el=>!el.dataset.calendarRow);
  const stamp=JSON.stringify(events);
  if(list.dataset.calendarStamp!==stamp) {
   const old=new Map([...list.querySelectorAll(':scope > [data-calendar-row]')].map(el=>[el.dataset.calendarRow,el]));
   let i=0;
   for(const event of events) {
    const signature=JSON.stringify(event);
    let row=old.get(event.key);
    old.delete(event.key);
    if(!row||row.dataset.calendarSignature!==signature) {
     row?.remove();row=eventRow(event,keyGroup==='urgent',keyGroup);row.dataset.calendarSignature=signature;
    }
    const key=sortEvent(event);
    while(i<tasks.length && tasks[i].dataset.todoOrder<=key)i++;
    if(row.parentNode!==list||row.nextElementSibling!==tasks[i]) list.insertBefore(row,tasks[i]||null);
   }
   for(const row of old.values())row.remove();
   list.dataset.calendarStamp=stamp;
  }
  heading.hidden=!tasks.length&&!events.length;
  if(name==='Later'){
   heading.querySelector('.todo-later-count').textContent=tasks.length+events.length;
  }
 }
 const empty=get('todoNothingOutstanding');
 if(empty)empty.hidden=Object.values(groups).some(list=>list.length);
}
bridge.onmessage=event=>{
 let data;
 try{data=JSON.parse(event.data);}catch(e){return;}
 if(typeof data?.widgetWeekColumns==='boolean'&&weekLayout) {
  clearTimeout(weekLayoutWait);
  weekLayout.checked=weekLayoutSaved=data.widgetWeekColumns;
  weekLayout.disabled=false;
  if(rollingWeek&&typeof data.widgetRollingWeek==='boolean'){
   rollingWeek.checked=rollingWeekSaved=data.widgetRollingWeek;
   rollingWeek.disabled=false;
   get('widgetRollingWeekRow').hidden=false;
  }
  if(openingMode&&[...openingMode.options].some(option=>option.value===data.widgetCalendarDefault)){
   openingMode.value=openingModeSaved=data.widgetCalendarDefault;
   openingMode.disabled=false;get('widgetCalendarDefaultRow').hidden=false;
   openingMode.dispatchEvent(new Event('myday:setting-render'));
  }
  get('widgetSettingsDetail').hidden=false;
  return;
 }
 if(data?.id!==requestId)return;
 pending=false;calendarRows=Array.isArray(data.events)&&data.enabled&&data.allowed?data.events:[];
 calendarDay=dateKey(new Date());
 updateSettings(data);render();
 if(data.enabled&&data.allowed&&data.daysAhead===90&&daysAhead!==90){daysAhead=90;request();}

};
get('todoCalendarSettings').hidden=false;
weekLayout?.addEventListener('change',()=>requestWeekLayout(weekLayout.checked));
rollingWeek?.addEventListener('change',()=>requestWeekLayout(undefined,rollingWeek.checked));
openingMode?.addEventListener('change',()=>requestWeekLayout(undefined,undefined,openingMode.value));
requestWeekLayout();
function setVisible(next) {
 if(visibilityPending)return;
 request(next?'enable':'disable');
}
visibilityPending=true;
paintVisibility();
shortcut?.addEventListener('click',()=>{
 if(visibilityPending)return;
 if(hasSeparateDefault)request(enabled?'hideForSession':'showForSession');
 else setVisible(!enabled);
});
root.addEventListener('runningtab:view-changed',paintVisibility);
get('todoCalendarEnabled').addEventListener('change',e=>setVisible(e.target.checked));
get('todoCalendarAllow').addEventListener('click',()=>hasSeparateDefault?request('allow'):setVisible(true));
get('todoCalendarChoices').addEventListener('change',()=>{
 request('select',[...get('todoCalendarChoices').querySelectorAll('input:checked')].map(el=>el.dataset.calendarChoice));
});
get('todoCalendarNotice').querySelector('button').addEventListener('click',()=>{
 if(!lastUndo)return;
 const next={...ack};delete next[lastUndo];
 if(saveAck(next)){lastUndo=null;render();notice('Restored to To-Do.');}
});
root.MyDayCalendarTodo={render,taskOrder,refresh:force=>request('read',undefined,force===true)};
doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)request();});
root.addEventListener('focus',()=>request());
setInterval(()=>{if(!doc.hidden){if(calendarDay!==dateKey(new Date()))render();request();}},60000);
request();
})(typeof window==='undefined'?null:window);

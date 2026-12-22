/* To-Do list lives inside the Money/To-Do sliding view; records use the existing independent localStorage key. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const STORE='running-tab-todo-v1';
const HIDE_STORE='myday-todo-hidden-until-v1';
const HIDE_DAY=24*60*60*1000;
// A private view preference, not a change to the task or its alert schedule.
function hiddenUntil(now=Date.now()){
 try{
  const entries=JSON.parse(localStorage.getItem(HIDE_STORE)||'[]');
  return new Map(Array.isArray(entries)?entries.filter(x=>Array.isArray(x)&&typeof x[0]==='string'&&Number.isFinite(x[1])&&x[1]>now):[]);
 }catch(e){return new Map();}
}
let nextHiddenExpiry=Infinity,hideRefreshPending=false;
function setHidden(id,days){
 const task=tasks.find(t=>t.id===id&&!t.done);
 if(!task||![0,1,7].includes(days))return;
 const now=Date.now(),hidden=hiddenUntil(now);
 if(days)hidden.set(id,now+days*HIDE_DAY);else hidden.delete(id);
 try{localStorage.setItem(HIDE_STORE,JSON.stringify([...hidden]));}
 catch(e){status('Could not save the visibility change on this device.',true);return;}
 render();
 if(days)$('todoHiddenDetails').querySelector('summary').focus({preventScroll:true});
 else [...$('pending').querySelectorAll('[data-entry-id]')].find(row=>row.dataset.entryId===id)?.querySelector('summary')?.focus({preventScroll:true});
 status(days?'Hidden for '+(days===1?'1 day.':'1 week.'):'Back on your list.');
}
function hiddenRows(items,hidden){
 return items.sort((a,b)=>hidden.get(a.id)-hidden.get(b.id)).map(t=>{
  const until=new Date(hidden.get(t.id)).toLocaleString('en-CA',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
  return '<div class="todo-hidden-row"><div><strong>'+esc(t.title)+'</strong><small>Returns '+esc(until)+'</small></div>'+
   '<button type="button" class="secondary small" data-show-hidden="'+esc(t.id)+'">Show now</button></div>';
 }).join('');
}
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const repeat=()=>window.MyDayRepeat;
function repeatEditor(t){
 const r=t.repeat||{},type=r.type||'none',selected=v=>type===v?' selected':'';
 const weekday=Number.isInteger(r.weekday)?r.weekday:new Date((t.dueType==='day'?t.due:'2026-01-01')+'T12:00').getDay();
 return '<label>Repeat<select data-reminder-repeat>'
  +'<option value="none"'+selected('none')+'>Does not repeat</option><option value="daily"'+selected('daily')+'>Every day</option>'
  +'<option value="weekly"'+selected('weekly')+'>Every week</option><option value="monthly-day"'+selected('monthly-day')+'>Every month (same day)</option>'
  +'<option value="monthly-weekday"'+selected('monthly-weekday')+'>Monthly on a weekday</option><option value="months"'+selected('months')+'>Every few months</option>'
  +'<option value="minutes"'+selected('minutes')+'>Every few minutes (until stopped)</option></select></label>'
  +'<label data-repeat-minutes-row'+(type!=='minutes'?' hidden':'')+'>Every how many minutes?<input type="number" inputmode="numeric" min="1" max="1440" step="1" data-repeat-minutes value="'+esc(r.interval||5)+'"></label>'
  +'<label data-repeat-weekday-row'+(!['weekly','monthly-weekday'].includes(type)?' hidden':'')+'>Weekday<select data-repeat-weekday>'
  +repeat().DAYS.map((d,i)=>'<option value="'+i+'"'+(weekday===i?' selected':'')+'>'+d[0].toUpperCase()+d.slice(1)+'</option>').join('')+'</select></label>'
  +'<label data-repeat-week-row'+(type!=='monthly-weekday'?' hidden':'')+'>Week of month<select data-repeat-week>'
  +[[1,'First'],[2,'Second'],[3,'Third'],[4,'Fourth'],[-1,'Last']].map(([n,name])=>'<option value="'+n+'"'+((r.week||1)===n?' selected':'')+'>'+name+'</option>').join('')+'</select></label>'
  +'<label data-repeat-months-row'+(type!=='months'?' hidden':'')+'>Every how many months?<input type="number" inputmode="numeric" min="1" max="120" step="1" data-repeat-months value="'+esc(r.interval||3)+'"></label>';
}
let tasks=[];
try{const r=JSON.parse(localStorage.getItem(STORE)||'[]');if(Array.isArray(r))tasks=r.filter(x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&['day','month','none'].includes(x.dueType));}catch(e){}
function label(t){
 if(t.dueType==='none')return 'No date';
 if(t.dueType==='month'){const mm=Number(String(t.due).slice(5,7));return (months[mm-1]||'Unknown month')+' '+String(t.due).slice(0,4)+' (no specific day)';}
 const d=new Date((repeat().currentOrNext(t)||t.due)+'T12:00:00');
 return Number.isNaN(d.getTime())?'Check date':d.toLocaleDateString('en-CA',{weekday:'short',month:'short',day:'numeric',year:'numeric'});
}
let statusTimer=null;
function status(message,bad=false){
 const el=$('todoStatus');if(!el)return;
 clearTimeout(statusTimer);statusTimer=null;
 el.textContent=message;el.className=message?'notice'+(bad?' bad':''):'';
 if(bad&&message)window.MyDayErrors?.show('todo',message);else window.MyDayErrors?.clear('todo');
 if(message&&!bad)statusTimer=setTimeout(()=>{
  if(el.textContent===message){el.textContent='';el.className='';}
  statusTimer=null;
 },4000);
}
function persist(next){try{localStorage.setItem(STORE,JSON.stringify(next));tasks=next;return true;}catch(e){status('Could not save the change on this device.',true);return false;}}
const cleanup=()=>window.MyDayTodoCleanup;
function retention(){
 let saved=null;try{saved=localStorage.getItem(cleanup().KEY);}catch(e){}
 return cleanup().normalize(saved===null?cleanup().DEFAULT:saved);
}
const GRACE_KEY='myday-completed-todo-cleanup-activated-v1';
function firstEnabled(){
 try{
  const previous=Number(localStorage.getItem(GRACE_KEY));
  if(Number.isFinite(previous)&&previous>0)return previous;
  const start=Date.now();localStorage.setItem(GRACE_KEY,String(start));return start;
 }catch(e){return Date.now();} // storage unavailable: never bulk-delete old history
}
function pruneCompleted(){
 const {keep,removed}=cleanup().prune(tasks,retention(),Date.now(),firstEnabled());
 if(!removed.length)return 0;
 return persist(keep)?removed.length:0;
}
function notifyChange(){window.dispatchEvent(new Event('runningtab:todo-changed'));}
function sortKey(t,reference=new Date()){return t.dueType==='none'?'9999-12-31':t.dueType==='month'?t.due+'-32':repeat().currentOrNext(t,reference)||'9999-12-31';}
function localDay(reference=new Date()){return [reference.getFullYear(),String(reference.getMonth()+1).padStart(2,'0'),String(reference.getDate()).padStart(2,'0')].join('-');}
function dueGroup(t,today,tomorrow,cutoff,key){
 if(t.kind==='note')return 'notes';
 if(t.dueType==='none'||key==='9999-12-31')return 'undated';
 if(t.dueType==='month'){
  const month=String(t.due);
  if(month<today.slice(0,7))return 'urgent';
  return month+'-01'>cutoff?'later':'upcoming';
 }
 if((t.repeat?.type==='minutes'&&!t.repeatPaused)||key<=today)return 'urgent';
 if(key===tomorrow)return 'tomorrow';
 return key>cutoff?'later':'upcoming';
}
function groupedRows(items,expandedNoteId,reference,keepLaterOpen=false){
 const today=localDay(reference),nextDay=new Date(reference),ahead=new Date(reference);
 nextDay.setDate(nextDay.getDate()+1);
 const tomorrow=localDay(nextDay);
 ahead.setDate(ahead.getDate()+21);
 const cutoff=localDay(ahead),groups={urgent:[],tomorrow:[],upcoming:[],undated:[],notes:[],later:[]};
 for(const t of items)groups[dueGroup(t,today,tomorrow,cutoff,sortKey(t,reference))].push(t);
 const cal=window.MyDayCalendarTodo;
 const tie=t=>cal.taskOrder(sortKey(t,reference),t.dueType==='day'&&t.notify&&!t.repeatPaused?(t.remindTime||'08:00'):null);
 const content=(group,key)=>cal?rows([...group].sort((a,b)=>tie(a).localeCompare(tie(b))),false,expandedNoteId,tie,key):
  rows(group,false,expandedNoteId,null,key);
 const main=[['urgent','Today & overdue','Urgent'],['tomorrow','Tomorrow','Tomorrow'],['upcoming','Upcoming','Upcoming'],['undated','Undated',null],['notes','Notes',null]].filter(([key])=>key!=='notes').map(([key,heading,id])=>{
  const hasTasks=!!groups[key].length;
  if(cal&&id)return '<h3 class="todo-date-heading todo-date-heading--'+key+'" id="todo'+id+'Heading"'+
   (hasTasks?'':' hidden')+'>'+heading+'</h3><div id="todo'+id+'Rows">'+content(groups[key],key)+'</div>';
  return hasTasks?'<h3 class="todo-date-heading todo-date-heading--'+key+'">'+heading+'</h3>'+content(groups[key],key):'';
 }).join('');
 const later=groups.later;
 if(!cal&&!later.length)return main;
 const open=keepLaterOpen||later.some(t=>t.id===expandedNoteId);
 return main+'<details id="todoLater"'+(open?' open':'')+(!later.length?' hidden':'')+
  '><summary><span>Later</span> <span class="todo-later-count">'+later.length+'</span></summary>'+
  (cal?'<div id="todoLaterRows">'+content(later,'later')+'</div>':content(later,'later'))+'</details>';
}
let lastRenderedDay='';
function taskAppearance(t){
 if(t.done)return {tone:'complete',text:'Completed'};
 if(t.kind==='note')return {tone:'note',text:'Note'};
 if(t.dueType==='day'){
  const now=new Date();
  const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  if(t.repeat?.type==='minutes')return {tone:'today',text:'Repeating'};
  const due=repeat().currentOrNext(t);
  if(due<today)return {tone:'overdue',text:'Overdue'};
  if(due===today)return {tone:'today',text:'Due today'};
 }
 return {tone:'open',text:'To do'};
}
// Only To-Do bullets become checkable sub-tasks. Notes retain their text.
const reliability=window.MyDayReliability;
const subtaskUndo=reliability.journal(localStorage,'myday-subtask-undo-v1:');
const noteDrafts=reliability.journal(localStorage,'myday-note-edit-v1:');
function editorIsOpen(){return !!document.querySelector('.entry-note-dialog[open]');}
const longDrafts=reliability.journal(localStorage,'myday-long-note-draft-v1:');
function finishNoteEditor(id){noteDrafts.delete(id);longDrafts.delete(id);}
function editorConflict(conflicts){
 return !conflicts.length||confirm('This item changed on another device. Save your edited '+conflicts.join(' and ')+' over the newer version? Other changes will be preserved.');
}
function bodyMarkup(t,body){
 const undo=subtaskUndo.get(t.id);
 const canUndo=undo&&undo.after===body&&!t.done&&t.kind!=='note';
 const parts=t.kind!=='note'&&!t.done?window.MyDayLongNote?.thoughtParagraphs(body):null;
 const hasChecklist=parts?.some(p=>p.bullet);
 const content=hasChecklist?parts.map(p=>p.bullet
  ?'<label class="todo-subtask"><input type="checkbox" data-subtask="'+p.index+'"><span>'+esc(p.text)+'</span></label>'
  :'<div class="todo-subtask-prose">'+esc(p.text)+'</div>').join('')
  :esc(window.MyDayNoteEditor.compactBullets(body));
 return '<div class="'+(body?'note-body':'note-empty')+(hasChecklist?' todo-subtasks':'')+'" data-note-body>'+content
  +(canUndo?'<button type="button" class="secondary small todo-subtask-undo" data-subtask-undo>↶ Undo last thought</button>':'')+'</div>';
}
function changeSubtask(id,expected,index,undo=false){
 try{
  const latest=JSON.parse(localStorage.getItem(STORE)||'[]');
  const task=Array.isArray(latest)?latest.find(t=>t.id===id):null;
  if(!task||task.done||task.kind==='note')return false;
  const before=String(task.body??'');
  if(before!==expected){status('This task has changed. Reopen it before removing a thought.',true);return false;}
  const previous=subtaskUndo.get(id);
  const after=undo?(previous?.after===before?previous.before:null):window.MyDayLongNote.removeThought(before,index);
  if(after===null)return false;
  // Journal the removed thought before saving the changed task. If storage
  // is full, do not remove a thought without a durable recovery record.
  if(!undo&&!subtaskUndo.set(id,{before,after})){
   if(previous)subtaskUndo.set(id,previous);else subtaskUndo.delete(id);
   status('Could not store Undo history. Thought was not removed.',true);return false;
  }
  if(!persist(latest.map(t=>t.id===id?{...t,body:after,updatedAt:new Date().toISOString()}:t))){
   if(!undo){if(previous)subtaskUndo.set(id,previous);else subtaskUndo.delete(id);}
   return false;
  }
  if(undo)subtaskUndo.delete(id);
  notifyChange();render(id);
  status(undo?'Thought restored.':'Thought completed.');
  return true;
 }catch(e){status('Could not update this thought.',true);return false;}
}
function checkMarkup(task,check,linked=false){
 const attrs=' data-parent-check="'+esc(task.id)+'" data-check-id="'+esc(check.id)+'"';
 return '<div class="entry-check-line'+(check.done?' is-done':'')+'"><input type="checkbox"'+attrs+
  (check.done?' checked':'')+' aria-label="'+(check.done?'Uncheck ':'Complete ')+esc(check.text)+'">'+
  (linked?'<button type="button" class="entry-check-link" data-jump-check="'+esc(check.id)+'" data-parent-id="'+esc(task.id)+'">'+esc(check.text)+'<small>From: '+esc(task.title)+'</small></button>':
   '<span>'+esc(check.text)+(check.due?'<small>'+esc(label({due:check.due,dueType:'day'}))+'</small>':'')+'</span>')+'</div>';
}
function latestEntries(){
 const fresh=JSON.parse(localStorage.getItem(STORE)||'[]');
 if(!Array.isArray(fresh))throw Error('Invalid To-Do records');
 return fresh;
}
function changeCheck(parentId,checkId,done){
 try{
  const latest=latestEntries(),task=latest.find(t=>t.id===parentId);
  const entries=window.MyDayNoteEditor.checks(task);
  if(!entries.some(c=>c.id===checkId)){status('This checklist item no longer exists.',true);return false;}
  const checks=entries.map(c=>c.id===checkId?{...c,done}:c);
  if(!persist(latest.map(t=>t.id===parentId?{...t,checks,updatedAt:new Date().toISOString()}:t)))return false;
  notifyChange();render(parentId);status(done?'Checklist item completed.':'Checklist item reopened.');return true;
 }catch(e){status('Could not update the checklist item.',true);return false;}
}
function reveal(id){
 if(window.RunningTabView?.requireSection('todo')===false)return;
 window.RunningTabView?.show('todo');render(id);
 const row=[...document.querySelectorAll('[data-entry-id]')].find(el=>el.dataset.entryId===id);
 if(!row&&hiddenUntil().has(id)){
  const section=$('todoHiddenDetails');section.open=true;
  [...section.querySelectorAll('[data-show-hidden]')].find(el=>el.dataset.showHidden===id)?.scrollIntoView({block:'nearest'});
 }
 if(row){
  const outer=row.closest('#todoCompletedDetails');if(outer)outer.open=true;
  if(!window.RunningTabView?.revealNoteRow(row))row.scrollIntoView({block:'nearest'});
 }
}
function openEntry(id,options={}){
 if(window.RunningTabView?.requireSection('todo')===false)return false;
 window.RunningTabView?.show('todo');
 try{
  const task=id?latestEntries().find(t=>t.id===id):null;
  if(id&&!task){status('That item is no longer available.',true);return false;}
  const prior=id?noteDrafts.get(id):null;
  const long=id?longDrafts.get(id):null;
  const kind=id&&task.kind!=='note'?'todo':'note', checks=window.MyDayNoteEditor.checks(task);
  let legacy;
  if(prior||long){
   const base={title:prior?.base?.title??task.title,body:prior?.base?.body??task.body??'',kind,checks};
   const title=long?.edit?.title??prior?.values?.title??task.title;
   const text=long?.edit?.body??prior?.values?.body??task.body??'';
   const body=long?.thoughts?.length?window.MyDayLongNote.append(text,long.thoughts):text;
   legacy={base,values:{title,body,kind,checks}};
  }
  return window.MyDayNoteEditor.open(task,{...options,legacy});
 }catch(e){status('Could not open this item.',true);return false;}
}
function saveEntry(id,base,values){
 try{
  const latest=latestEntries(),now=new Date().toISOString();
  const kind=values.kind==='note'?'note':'todo';
  if(!values.title||values.title.length>300||values.body.length>12000)return {ok:false,message:'Use a title under 300 characters and details under 12,000.'};
  if(!id){
   id=crypto.randomUUID?.()||Date.now()+'-'+Math.random();
   const task={id,...values,kind,dueType:'none',due:'',done:false,notify:false,created:now};
   if(!persist([...latest,task]))return {ok:false,message:'Could not save. Your draft is still here.'};
  }else{
   const current=latest.find(t=>t.id===id);
   if(!current)return {ok:false,message:'This item was removed elsewhere. Your draft is still here.'};
   const compare={...reliability.noteFields(current),kind:current.kind==='note'?'note':'todo',checks:JSON.stringify(window.MyDayNoteEditor.checks(current))};
   const merged=reliability.mergeFields({...base,checks:JSON.stringify(base.checks)},{...values,kind,checks:JSON.stringify(values.checks)},compare);
   if(!editorConflict(merged.conflicts))return {ok:false,message:'Not saved. Your draft is still here.'};
   const next={...current,...merged.result,updatedAt:now};
   if(values.kind===base.kind){
    if(current.kind===undefined)delete next.kind;else next.kind=current.kind;
   }
   if(current.checks!==undefined||values.checks.length||base.checks.length)next.checks=JSON.parse(next.checks);
   else delete next.checks;
   if(!persist(latest.map(t=>t.id===id?next:t)))return {ok:false,message:'Could not save. Your draft is still here.'};
  }
  finishNoteEditor(id);notifyChange();status('Saved.');return {ok:true,id};
 }catch(e){return {ok:false,message:'Could not save. Your draft is still here.'};}
}
function rows(items,completed=false,expandedNoteId=null,sortOrder=null,group=completed?'completed':null){
 const groupAttr=group?' data-todo-group="'+esc(group)+'"':'';
 return items.map(t=>{
  if(t.check)return '<div class="task todo-item todo-item--'+taskAppearance(t).tone+' entry-check-projection"'+groupAttr+
   (sortOrder?' data-todo-order="'+esc(sortOrder(t))+'"':'')+'>'+checkMarkup(t.parent,t.check,true)+'</div>';
  const isNote=t.kind==='note';
  const hasBody=typeof t.body==='string'&&t.body.trim().length>0;
  const body=hasBody?t.body:'';
  const title=esc(t.title);
  const appearance=taskAppearance(t);
  // Ordinary To-Do, completed, and undated states are already clear from context.
  const statusTone=!isNote&&['today','overdue'].includes(appearance.tone)?appearance.tone:null;
  const badge=statusTone?'<span class="task-status-pill task-status-pill--'+statusTone+'">'+esc(appearance.text)+'</span>':'';
  const details=[];
  if(t.bill)details.push('Money');
  if(t.dueType!=='none')details.push(esc(label(t)));
  if(t.dueType==='day'&&t.notify&&!t.repeatPaused)details.push('🔔 '+esc(t.remindTime||'08:00'));
  if(t.repeat)details.push('🔁 '+esc(repeat().describe(t.repeat))+(t.repeatPaused?' (paused)':''));
  const meta=badge||details.length?'<div class="task-meta">'+badge+(details.length?'<span class="task-date-label">'+details.join(' · ')+'</span>':'')+'</div>':'';
  if(t.bill)return '<div class="task todo-item todo-item--'+appearance.tone+' bill-todo-row"'+groupAttr+
    (sortOrder?' data-todo-order="'+esc(sortOrder(t))+'"':'')+
    '><div class="task-main"><button type="button" class="bill-todo-link task-name" data-open-bill="'+esc(t.id)+'">'+title+'</button>'+meta+'</div></div>';
  // All entries expand. A normal To-Do retains its title and remains a To-Do
  // when a note is attached, instead of becoming a separate Note.
  const content=
   '<details class="note-details todo-details"'+(expandedNoteId===t.id?' open':'')+'>'
   +'<summary class="task-name">'+title+'</summary>'
   +bodyMarkup(t,body)
   +window.MyDayNoteEditor.checks(t).map(c=>checkMarkup(t,c)).join('')
   +'</details>'+meta
   +(!t.done?(t.repeat?'<div class="task-repeat-actions"><button type="button" class="secondary small" data-repeat-pause="'+esc(t.id)+'">'+(t.repeatPaused?'▶ Resume repeating':'⏸ Pause reminders')+'</button>'
       +'<button type="button" class="secondary small" data-repeat-stop="'+esc(t.id)+'">⏹ Stop repeating</button></div>':'')
     +'<form class="task-reminder-form" id="todo-date-'+esc(t.id)+'" data-reminder-form="'+esc(t.id)+'" hidden>'
     +'<label>Due date<input type="date" data-reminder-date required value="'+(t.dueType==='day'?esc(repeat().currentOrNext(t)):'' )+'"></label>'
     +'<label>Time<input type="time" data-reminder-time required value="'+esc(t.remindTime||'08:00')+'"></label>'
     +'<label class="reminder-check"><input type="checkbox" data-reminder-notify '+(t.notify?'checked':'')+'> Phone notification</label>'
     +repeatEditor(t)
     +(t.dueType==='day'?'<div class="task-calendar-action"><button type="button" class="secondary small" data-calendar="'+esc(t.id)+'">📅 Add to calendar</button><p data-calendar-feedback role="status" hidden></p></div>':'')
     +'<div class="task-reminder-actions"><button type="submit" class="primary small">Save date & alert</button>'
     +'<button type="button" class="secondary small" data-reminder-cancel="'+esc(t.id)+'">Cancel</button></div></form>'
     +'<div class="todo-hide-options" id="todo-hide-'+esc(t.id)+'" hidden>'+
       '<button type="button" class="secondary small" data-hide-days="1">1 day</button>'+
       '<button type="button" class="secondary small" data-hide-days="7">1 week</button></div>':'')
   +'<div class="todo-item-edit-actions task-quick-actions">'
   +(!t.done?'<button type="button" class="secondary small" data-reminder-edit="'+esc(t.id)+'" aria-expanded="false" aria-controls="todo-date-'+esc(t.id)+'"><span class="task-date-icon" aria-hidden="true">🔔 </span>Date & alert</button>':'')
   +'<button type="button" class="secondary small note-edit-trigger" data-edit-note="'+esc(t.id)+'">Edit</button>'
   +(!t.done?'<button type="button" class="secondary small" data-hide-menu aria-expanded="false" aria-controls="todo-hide-'+esc(t.id)+'">Hide</button>':'')
   +'<button type="button" class="danger small" data-remove="'+esc(t.id)+'">Delete</button></div>';

  return '<div data-entry-id="'+esc(t.id)+'" class="task todo-item todo-item--'+appearance.tone+(t.done?' done':'')+' note-task'+(isNote?' saved-note':'')+'"'+groupAttr+(sortOrder?' data-todo-order="'+esc(sortOrder(t))+'"':'')+'>'
   +(isNote&&!t.done?'':'<input type="checkbox" data-toggle="'+esc(t.id)+'" '+(t.done?'checked':'')+' aria-label="Mark '+title+(t.done?' not done':' complete')+'">')
   +'<div class="task-main">'+content+'</div></div>';
 }).join('');
}
function render(expandedNoteId=null){
 const reference=new Date();
 lastRenderedDay=localDay(reference);
 const bills=window.RunningTabView?.isEnabled?.('money')===false?[]:(window.MyDayBills?.read(localStorage)||[]);
 const hidden=hiddenUntil(+reference);
 const hiddenTasks=tasks.filter(t=>!t.done&&hidden.has(t.id));
 const visibleTasks=tasks.filter(t=>!t.done&&!hidden.has(t.id));
 nextHiddenExpiry=hiddenTasks.reduce((next,t)=>Math.min(next,hidden.get(t.id)),Infinity);
 hideRefreshPending=false;
 $('todoHiddenDetails').hidden=!hiddenTasks.length;
 $('todoHiddenSummary').textContent='Hidden ('+hiddenTasks.length+')';
 $('todoHiddenRows').innerHTML=hiddenRows(hiddenTasks,hidden);
 const open=[...visibleTasks.filter(t=>t.kind!=='note'),...bills,...window.MyDayNoteEditor.projections(visibleTasks)].sort((a,b)=>sortKey(a,reference).localeCompare(sortKey(b,reference))||String(a.created).localeCompare(String(b.created)));
 const notes=visibleTasks.filter(t=>t.kind==='note').sort((a,b)=>String(a.created).localeCompare(String(b.created)));
 const notesList=$('myDayNotesRows'), notesScroll=notesList.scrollTop;
 const openNotes=new Set([...notesList.querySelectorAll('details.note-details[open]')].map(el=>el.closest('[data-entry-id]')?.dataset.entryId));
 notesList.innerHTML=notes.length?rows(notes,false,expandedNoteId,null,'notes'):'';
 for(const el of notesList.querySelectorAll('details.note-details')){
  if(openNotes.has(el.closest('[data-entry-id]')?.dataset.entryId))el.open=true;
 }
 notesList.scrollTop=notesScroll;
 notesList.hidden=!notes.length;
 $('myDayNotesCount').textContent='Notes ('+notes.length+')';
 const notesToggle=$('myDayNotesToggle');
 notesToggle.disabled=!notes.length;
 if(!notes.length)notesToggle.setAttribute('aria-expanded','false');
 const done=tasks.filter(t=>t.done).sort((a,b)=>String(b.completedAt||'').localeCompare(String(a.completedAt||'')));
 $('count').textContent=open.length+' remaining';
 $('doneCount').textContent='Completed ('+done.length+')';
 $('todoCompletedDetails').hidden=done.length===0;
 $('todoClearCompleted').hidden=done.length===0;
 $('todoClearCompleted').textContent='Clear all ('+done.length+')';
 const cal=window.MyDayCalendarTodo;
 $('pending').innerHTML=(open.length||cal?groupedRows(open,expandedNoteId,reference,$('todoLater')?.open):'')+
  (open.length?'':'<p id="todoNothingOutstanding" class="empty">'+(hiddenTasks.length?'No visible items.':'Nothing outstanding.')+'</p>');
 if(cal){
  const links=new Set();
  for(const task of tasks){
   if(task.kind==='note'||task.dueType!=='day')continue;
   const day=repeat().currentOrNext(task,reference)||task.due;
   if(day)links.add(task.id+'@'+day);
  }
  cal.render(links,visibleTasks.filter(t=>t.kind!=='note'&&t.dueType==='day').map(t=>({
   id:t.id,title:t.title,day:repeat().currentOrNext(t,reference)||t.due,
   repeat:!!t.repeat,time:t.notify?(t.remindTime||'08:00'):null
  })));
 }
 $('completed').innerHTML=done.length?rows(done,true,expandedNoteId):'<p class="info">No completed items.</p>';
 for(const root of ['pending','myDayNotesRows','completed']){
  $(root).querySelectorAll('[data-subtask]').forEach(el=>{
    const id=el.closest('.todo-item')?.querySelector('[data-toggle]')?.dataset.toggle;
    const expected=String(tasks.find(t=>t.id===id)?.body??'');
    el.addEventListener('change',()=>{
      if(!el.checked)return;
      if(!changeSubtask(id,expected,Number(el.dataset.subtask)))el.checked=false;
    });
  });
  $(root).querySelectorAll('[data-subtask-undo]').forEach(el=>{
    const id=el.closest('.todo-item')?.querySelector('[data-toggle]')?.dataset.toggle;
    const expected=String(tasks.find(t=>t.id===id)?.body??'');
    el.addEventListener('click',()=>changeSubtask(id,expected,0,true));
  });
  $(root).querySelectorAll('[data-edit-note]').forEach(el=>el.addEventListener('click',()=>openEntry(el.dataset.editNote)));
  $(root).querySelectorAll('[data-parent-check]').forEach(el=>el.addEventListener('change',()=>{
   if(!changeCheck(el.dataset.parentCheck,el.dataset.checkId,el.checked))el.checked=!el.checked;
  }));
  $(root).querySelectorAll('[data-jump-check]').forEach(el=>el.addEventListener('click',()=>{
   openEntry(el.dataset.parentId,{checkId:el.dataset.jumpCheck});
  }));
  $(root).querySelectorAll('[data-toggle]').forEach(el=>el.addEventListener('change',()=>{
    const original=tasks.find(t=>t.id===el.dataset.toggle);
    const next=tasks.map(t=>t.id===el.dataset.toggle?(el.checked?repeat().complete(t):{...t,done:false,completedAt:null}):t);
    if(persist(next)){render();status(el.checked?(original?.repeat?'Occurrence completed; next date scheduled.':'Completed.'):'Moved back to the To-Do list.');window.dispatchEvent(new Event('runningtab:todo-changed'));}
    else el.checked=!el.checked;
  }));
  $(root).querySelectorAll('[data-remove]').forEach(el=>el.addEventListener('click',()=>{
    const task=tasks.find(t=>t.id===el.dataset.remove);
    if(!task||!confirm('Delete "'+task.title+'"?'))return;
    if(persist(tasks.filter(t=>t.id!==task.id))){finishNoteEditor(task.id);subtaskUndo.delete(task.id);render();status(task.kind==='note'?'Note deleted.':'To-Do deleted.');notifyChange();}
  }));
 }
}
function deleteEverything(){
 if(!tasks.length){status('There is nothing to delete.');return;}
 const notes=tasks.filter(t=>t.kind==='note').length;
 if(!confirm('Permanently delete ALL '+tasks.length+' To-Dos and Notes'+(notes?' (including '+notes+' saved Notes)':'')+' on this device? These deletions will also sync to Google Drive when connected.'))return;
 if(persist([])){render();status('All To-Dos and Notes deleted.');notifyChange();}
}
$('todoReset').addEventListener('click',deleteEverything);
$('todoClearCompleted').addEventListener('click',()=>{
 const finished=tasks.filter(t=>t.done);
 if(!finished.length)return;
 const notes=finished.filter(t=>t.kind==='note').length;
 if(!confirm('Permanently delete '+finished.length+' completed items'+(notes?' including '+notes+' saved Notes':'')+'? Deletions will sync to Google Drive when connected.'))return;
 if(persist(tasks.filter(t=>!t.done))){render();status('Completed items cleared.');notifyChange();}
});
const retentionSelect=$('todoRetentionDays');
if(retentionSelect){
 retentionSelect.value=retention();
 retentionSelect.addEventListener('change',()=>{
  const value=cleanup().normalize(retentionSelect.value);
  try{localStorage.setItem(cleanup().KEY,value);}
  catch(e){status('Could not save cleanup setting.',true);retentionSelect.value=retention();return;}
  const count=pruneCompleted();
  render();
  status(value==='off'?'Automatic cleanup turned off.':'Completed To-Dos will be removed after '+value+' days.'+
   (count?' '+count+' older To-Do'+(count===1?' was':'s were')+' removed.':''));
 });
}
$('todoHiddenRows').addEventListener('click',e=>{
 const b=e.target.closest('[data-show-hidden]');
 if(b)setHidden(b.dataset.showHidden,0);
});
$('pending').addEventListener('click',e=>{
 const menu=e.target.closest('[data-hide-menu]');
 if(menu){
  const options=$(menu.getAttribute('aria-controls'));
  options.hidden=!options.hidden;
  menu.setAttribute('aria-expanded',String(!options.hidden));
  return;
 }
 const hide=e.target.closest('[data-hide-days]');
 if(hide){setHidden(hide.closest('[data-entry-id]')?.dataset.entryId,Number(hide.dataset.hideDays));return;}
 const bill=e.target.closest('[data-open-bill]');
 if(bill)window.RunningTabView?.openItem('todo',bill.dataset.openBill);
});
const expandedTodoId=()=>document.querySelector('#pending .note-details[open]')?.closest('[data-entry-id]')?.dataset.entryId||null;
const refreshBills=()=>{
 if(!(editorIsOpen()||document.querySelector('.task-reminder-form:not([hidden])'))){
  const expanded=expandedTodoId();
  render(expanded);
 }
};
window.addEventListener('runningtab:sections-changed',refreshBills);
window.addEventListener('runningtab:local-money-changed',refreshBills);
window.addEventListener('runningtab:money-changed',refreshBills);
window.addEventListener('storage',e=>{
 if(e.key===STORE)refreshFromStorage();
 else if(e.key===HIDE_STORE){hideRefreshPending=true;refreshBills();}
 else if(e.key===window.MyDayBills?.STORE)refreshBills();
});
function refreshFromStorage(force=false,expandedId=null){
 try {
  const found=JSON.parse(localStorage.getItem(STORE)||'[]');
  if(Array.isArray(found)){
   tasks=found.filter(x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&['day','month','none'].includes(x.dueType));
   // Refresh the data model, but never replace a live editor during a sync.
   // Its original values are retained separately for conflict detection.
   if(!force&&(editorIsOpen()||document.querySelector('.task-reminder-form:not([hidden])')))return;
   const expanded=expandedTodoId();
   pruneCompleted();
   render(expandedId||expanded);
  }
 } catch(e){status('Could not refresh reminders from local storage.',true);}
}
window.addEventListener('runningtab:todo-changed',()=>refreshFromStorage());
document.addEventListener('visibilitychange',()=>{
 if(document.hidden || (editorIsOpen()||document.querySelector('.task-reminder-form:not([hidden])')))return;
 const expanded=expandedTodoId();
 pruneCompleted();
 render(expanded);
});
window.addEventListener('focus',()=>{
 if((editorIsOpen()||document.querySelector('.task-reminder-form:not([hidden])')))return;
 const removed=pruneCompleted();
 if(removed||hideRefreshPending||Date.now()>=nextHiddenExpiry||lastRenderedDay!==localDay()){
  const expanded=expandedTodoId();
  render(expanded);
 }
});
setInterval(()=>{
 if(document.hidden||(editorIsOpen()||document.querySelector('.task-reminder-form:not([hidden])')))return;
 if(hideRefreshPending||Date.now()>=nextHiddenExpiry||lastRenderedDay!==localDay()){
  const expanded=expandedTodoId();
  render(expanded);
 }
},60*1000);
setInterval(()=>{if(!document.hidden&&!(editorIsOpen()||document.querySelector('.task-reminder-form:not([hidden])'))&&pruneCompleted())render();},60*60*1000);
$('myDayNewNote').onclick=()=>openEntry(null);
window.MyDayEntries={open:openEntry,save:saveEntry,reveal,runCommand(raw){
 const command=window.MyDayNoteEditor.command(raw);
 if(!command)return false;
 if(window.RunningTabView?.requireSection('todo')===false)return true;
 if(command.mode==='new'){openEntry(null,{title:command.title});return true;}
 try{
  const entries=latestEntries(),editor=window.MyDayNoteEditor;
  if(command.mode==='browse'){
   window.RunningTabView?.show('todo');
   const recent=t=>Date.parse(t.updatedAt||t.created)||0;
   editor.choose(editor.activeNotes(entries).sort((a,b)=>recent(b)-recent(a)||a.title.localeCompare(b.title)),{allowNew:true});
   return true;
  }
  const matches=editor.matchNotes(entries,command.title);
  if(matches.length===1)openEntry(matches[0].id);
  else if(matches.length)window.MyDayNoteEditor.choose(matches);
  else return 'No note matched "'+command.title+'".';
 }catch(e){return 'Could not look up that note.';}
 return true;
}};
pruneCompleted();
render();
})();

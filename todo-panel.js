/* To-Do list lives inside the Money/To-Do sliding view; records use the existing independent localStorage key. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const STORE='running-tab-todo-v1';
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
 const main=[['urgent','Today & overdue','Urgent'],['tomorrow','Tomorrow','Tomorrow'],['upcoming','Upcoming','Upcoming'],['undated','Undated',null],['notes','Notes',null]].map(([key,heading,id])=>{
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
const editorBase=new WeakMap();
function openNoteEditor(form,task,focus=true){
 if(!form||!task)return;
 const saved=noteDrafts.get(task.id);
 const base=saved?.base||reliability.noteFields(task);
 const values=saved?.values||base;
 editorBase.set(form,base);
 form.querySelector('[data-note-title]').value=values.title;
 form.querySelector('[data-note-editor]').value=values.body;
 const detail=form.closest('.note-details');
 detail.open=true;
 detail.querySelector('[data-note-body]').hidden=true;
 detail.querySelector('[data-edit-note]').hidden=true;
 form.hidden=false;
 if(focus)form.querySelector('[data-note-title]').focus();
}
function keepNoteDraft(form){
 const base=editorBase.get(form);
 if(!base)return;
 const values={title:form.querySelector('[data-note-title]').value,body:form.querySelector('[data-note-editor]').value};
 const id=form.dataset.noteEditForm;
 if(values.title===base.title&&values.body===base.body){noteDrafts.delete(id);return;}
 if(!noteDrafts.set(id,{base,values}))status('Draft could not be stored permanently. Save before closing.',true);
}
function activeEditors(){return [...document.querySelectorAll('.note-edit-form:not([hidden])')];}
function finishNoteEditor(id){
 noteDrafts.delete(id);
 for(const form of activeEditors())if(form.dataset.noteEditForm===id)form.hidden=true;
}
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
  :esc(body);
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
function rows(items,completed=false,expandedNoteId=null,sortOrder=null,group=completed?'completed':null){
 const groupAttr=group?' data-todo-group="'+esc(group)+'"':'';
 return items.map(t=>{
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
   +'<div class="todo-item-edit-actions"><button type="button" class="secondary small note-edit-trigger" data-edit-note="'+esc(t.id)+'">'+'Edit'+'</button>'
   +'<button type="button" class="secondary small" data-long-note="'+esc(t.id)+'">Long Note</button>'
   +'<button type="button" class="danger small" data-remove="'+esc(t.id)+'">Delete</button></div>'
   +'<form class="note-edit-form" data-note-edit-form="'+esc(t.id)+'" hidden>'
   +'<label class="note-title-field">Title<input type="text" data-note-title maxlength="300" required value="'+title+'"></label>'
   +'<label>Note details<textarea maxlength="12000" data-note-editor aria-label="Edit note for '+title+'" placeholder="Add details, follow-up information, or updates…">'+esc(body)+'</textarea></label>'
   +'<div class="note-edit-actions"><button type="button" class="secondary small" data-note-dictate>🎤 Dictate</button>'
   +'<button type="submit" class="primary small">Save changes</button>'
   +'<button type="button" class="secondary small" data-cancel-note="'+esc(t.id)+'">Cancel</button></div>'
   +'<div class="edit-dictation-status" data-edit-dictation-status role="status" aria-live="polite" hidden></div></form>'
   +'</details>'+meta
   +(!t.done?'<div class="task-reminder-actions task-quick-actions'+(t.dueType==='day'?' has-calendar':'')+'">'
     +'<button type="button" class="secondary small" data-reminder-edit="'+esc(t.id)+'">🔔 Date & alert</button>'
     +(t.dueType==='day'?'<button type="button" class="secondary small" data-calendar="'+esc(t.id)+'">📅 Add to calendar</button>':'')
     +'</div>'
     +(t.repeat?'<div class="task-repeat-actions"><button type="button" class="secondary small" data-repeat-pause="'+esc(t.id)+'">'+(t.repeatPaused?'▶ Resume repeating':'⏸ Pause reminders')+'</button>'
       +'<button type="button" class="secondary small" data-repeat-stop="'+esc(t.id)+'">⏹ Stop repeating</button></div>':'')
     +'<form class="task-reminder-form" data-reminder-form="'+esc(t.id)+'" hidden>'
     +'<label>Due date<input type="date" data-reminder-date required value="'+(t.dueType==='day'?esc(repeat().currentOrNext(t)):'' )+'"></label>'
     +'<label>Time<input type="time" data-reminder-time required value="'+esc(t.remindTime||'08:00')+'"></label>'
     +'<label class="reminder-check"><input type="checkbox" data-reminder-notify '+(t.notify?'checked':'')+'> Phone notification</label>'
     +repeatEditor(t)
     +'<div class="task-reminder-actions"><button type="submit" class="primary small">Save date & alert</button>'
     +'<button type="button" class="secondary small" data-reminder-cancel="'+esc(t.id)+'">Cancel</button></div></form>':'');
  
  return '<div class="task todo-item todo-item--'+appearance.tone+(t.done?' done':'')+' note-task'+(isNote?' saved-note':'')+'"'+groupAttr+(sortOrder?' data-todo-order="'+esc(sortOrder(t))+'"':'')+'><input type="checkbox" data-toggle="'+esc(t.id)+'" '+(t.done?'checked':'')+' aria-label="Mark '+title+(t.done?' not done':' complete')+'"><div class="task-main">'+content+'</div>'+'</div>';
 }).join('');
}
function render(expandedNoteId=null){
 const editingIds=activeEditors().map(form=>{keepNoteDraft(form);return form.dataset.noteEditForm;});
 const reference=new Date();
 lastRenderedDay=localDay(reference);
 const bills=window.RunningTabView?.isEnabled?.('money')===false?[]:(window.MyDayBills?.read(localStorage)||[]);
 const open=[...tasks.filter(t=>!t.done),...bills].sort((a,b)=>sortKey(a,reference).localeCompare(sortKey(b,reference))||String(a.created).localeCompare(String(b.created)));
 const done=tasks.filter(t=>t.done).sort((a,b)=>String(b.completedAt||'').localeCompare(String(a.completedAt||'')));
 $('count').textContent=open.length+' remaining';
 $('doneCount').textContent='Completed ('+done.length+')';
 $('todoCompletedDetails').hidden=done.length===0;
 $('todoClearCompleted').hidden=done.length===0;
 $('todoClearCompleted').textContent='Clear all ('+done.length+')';
 const cal=window.MyDayCalendarTodo;
 $('pending').innerHTML=(open.length||cal?groupedRows(open,expandedNoteId,reference,$('todoLater')?.open):'')+
  (open.length?'':'<p id="todoNothingOutstanding" class="empty">Nothing outstanding.</p>');
 if(cal){
  const links=new Set();
  for(const task of tasks){
   if(task.kind==='note'||task.dueType!=='day')continue;
   const day=repeat().currentOrNext(task,reference)||task.due;
   if(day)links.add(task.id+'@'+day);
  }
  cal.render(links);
 }
 $('completed').innerHTML=done.length?rows(done,true,expandedNoteId):'<p class="info">No completed items.</p>';
 for(const root of ['pending','completed']){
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
  $(root).querySelectorAll('[data-edit-note]').forEach(el=>el.addEventListener('click',()=>{
    const detail=el.closest('.note-details');
    if(!detail)return;
    const form=detail.querySelector('[data-note-edit-form]');
    openNoteEditor(form,tasks.find(t=>t.id===el.dataset.editNote));
  }));
  $(root).querySelectorAll('[data-long-note]').forEach(el=>el.addEventListener('click',()=>{
    const task=tasks.find(t=>t.id===el.dataset.longNote);
    if(!task)return;
    const form=el.closest('.note-details')?.querySelector('[data-note-edit-form]');
    if(form&&!form.hidden){form.querySelector('[data-note-dictate]').click();return;}
    const saved=noteDrafts.get(task.id);
    if(saved){
     openNoteEditor(form,task,false);
     form.querySelector('[data-note-dictate]').click();
     return;
    }
    window.MyDayLongNote?.open(task,saveLongNote,{autoStart:true});
  }));
  $(root).querySelectorAll('[data-note-dictate]').forEach(el=>el.addEventListener('click',()=>{
    const form=el.closest('[data-note-edit-form]');
    const field=form?.querySelector('[data-note-editor]');
    const task=tasks.find(t=>t.id===form?.dataset.noteEditForm);
    const title=form?.querySelector('[data-note-title]')?.value.trim();
    if(!task||!field)return;
    if(!title||title.length>300){status('Enter a title (300 characters maximum).',true);return;}
    keepNoteDraft(form);
    const base=editorBase.get(form)||reliability.noteFields(task);
    window.MyDayLongNote?.open(task,saveLongNote,{
      autoStart:true,edit:{original:base.body,body:field.value,originalTitle:base.title,title}
    });
  }));
  $(root).querySelectorAll('[data-cancel-note]').forEach(el=>el.addEventListener('click',()=>{
    const detail=el.closest('.note-details');
    if(!detail)return;
    finishNoteEditor(el.dataset.cancelNote);
    refreshFromStorage(true,el.dataset.cancelNote);
    status('Changes discarded.');
  }));
  $(root).querySelectorAll('[data-note-edit-form]').forEach(el=>{
   el.addEventListener('input',()=>keepNoteDraft(el));
   if(editingIds.includes(el.dataset.noteEditForm))openNoteEditor(el,tasks.find(t=>t.id===el.dataset.noteEditForm),false);
   el.addEventListener('submit',event=>{
    event.preventDefault();
    const id=el.dataset.noteEditForm;
    const base=editorBase.get(el);
    if(!base){status('Reopen this item before saving.',true);return;}
    keepNoteDraft(el);
    const title=el.querySelector('[data-note-title]').value.trim();
    const body=el.querySelector('[data-note-editor]').value.trim();
    if(!title||title.length>300){status('Enter a title (300 characters maximum).',true);return;}
    if(body.length>12000){status('Keep the note under 12,000 characters.',true);return;}
    try{
      const latest=JSON.parse(localStorage.getItem(STORE)||'[]');
      const current=Array.isArray(latest)?latest.find(t=>t.id===id):null;
      if(!current){status('This item was removed on another device. Your draft is still here; copy it before closing or cancelling.',true);return;}
      const merged=reliability.mergeFields(base,{title,body},reliability.noteFields(current));
      if(!editorConflict(merged.conflicts))return;
      if(persist(latest.map(t=>t.id===id?{...t,...merged.result,updatedAt:new Date().toISOString()}:t))){
        finishNoteEditor(id);notifyChange();render(id);status('Changes saved.');
      }
    }catch(e){status('Could not save changes.',true);}
   });
  });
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
function saveLongNote(id,thoughts,edit){
 try{
  const latest=JSON.parse(localStorage.getItem(STORE)||'[]');
  if(!Array.isArray(latest))throw Error('Invalid tasks');
  const task=latest.find(t=>t.id===id);
  if(!task){status('This item no longer exists.',true);return false;}
  const current=reliability.noteFields(task);
  const base=edit?{title:edit.originalTitle??current.title,body:edit.original}:current;
  const proposed=edit?{title:edit.title??base.title,body:edit.body}:current;
  const merged=reliability.mergeFields(base,proposed,current);
  const title=merged.result.title.trim();
  if(!title||title.length>300){status('Enter a title (300 characters maximum).',true);return false;}
  const body=window.MyDayLongNote.append(merged.result.body,thoughts);
  if(body.length>12000){status('Keep the combined note under 12,000 characters.',true);return false;}
  if(!editorConflict(merged.conflicts))return false;
  if(!persist(latest.map(t=>t.id===id?{...t,title,body,updatedAt:new Date().toISOString()}:t)))return false;
  finishNoteEditor(id);notifyChange();render(id);status('Thoughts saved.');return true;
 }catch(e){status('Could not save the note.',true);return false;}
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
$('pending').addEventListener('click',e=>{
 const bill=e.target.closest('[data-open-bill]');
 if(bill)window.RunningTabView?.openItem('todo',bill.dataset.openBill);
});
const refreshBills=()=>{
 if(!document.querySelector('.note-edit-form:not([hidden]), .task-reminder-form:not([hidden])')){
  const expanded=document.querySelector('#pending .note-details[open] [data-edit-note]');
  render(expanded?.dataset.editNote||null);
 }
};
window.addEventListener('runningtab:sections-changed',refreshBills);
window.addEventListener('runningtab:local-money-changed',refreshBills);
window.addEventListener('runningtab:money-changed',refreshBills);
window.addEventListener('storage',e=>{
 if(e.key===STORE)refreshFromStorage();
 else if(e.key===window.MyDayBills?.STORE)refreshBills();
});
function refreshFromStorage(force=false,expandedId=null){
 try {
  const found=JSON.parse(localStorage.getItem(STORE)||'[]');
  if(Array.isArray(found)){
   tasks=found.filter(x=>x&&typeof x.id==='string'&&typeof x.title==='string'&&['day','month','none'].includes(x.dueType));
   // Refresh the data model, but never replace a live editor during a sync.
   // Its original values are retained separately for conflict detection.
   if(!force&&document.querySelector('.note-edit-form:not([hidden]), .task-reminder-form:not([hidden])'))return;
   const expanded=document.querySelector('#pending .note-details[open] [data-edit-note]');
   pruneCompleted();
   render(expandedId||expanded?.dataset.editNote||null);
  }
 } catch(e){status('Could not refresh reminders from local storage.',true);}
}
window.addEventListener('runningtab:todo-changed',()=>refreshFromStorage());
document.addEventListener('visibilitychange',()=>{
 if(document.hidden || document.querySelector('.note-edit-form:not([hidden]), .task-reminder-form:not([hidden])'))return;
 const expanded=document.querySelector('#pending .note-details[open] [data-edit-note]');
 pruneCompleted();
 render(expanded?.dataset.editNote||null);
});
window.addEventListener('focus',()=>{
 if(document.querySelector('.note-edit-form:not([hidden]), .task-reminder-form:not([hidden])'))return;
 const removed=pruneCompleted();
 if(removed||lastRenderedDay!==localDay()){
  const expanded=document.querySelector('#pending .note-details[open] [data-edit-note]');
  render(expanded?.dataset.editNote||null);
 }
});
setInterval(()=>{
 if(document.hidden||document.querySelector('.note-edit-form:not([hidden]), .task-reminder-form:not([hidden])'))return;
 if(lastRenderedDay!==localDay()){
  const expanded=document.querySelector('#pending .note-details[open] [data-edit-note]');
  render(expanded?.dataset.editNote||null);
 }
},60*1000);
setInterval(()=>{if(!document.hidden&&!document.querySelector('.note-edit-form:not([hidden]), .task-reminder-form:not([hidden])')&&pruneCompleted())render();},60*60*1000);
pruneCompleted();
render();
})();

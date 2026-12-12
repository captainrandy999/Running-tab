/* One local editor for Notes and To-Dos. Checklist data is additive. */
(function(root){
'use strict';
const day=value=>{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return '';
 const date=new Date(value+'T00:00:00Z');
 return !Number.isNaN(+date)&&date.toISOString().slice(0,10)===value?value:'';
};
const checks=record=>{
 const seen=new Set();
 return (Array.isArray(record?.checks)?record.checks:[]).filter(x=>{
  if(!x||typeof x.id!=='string'||!x.id||seen.has(x.id)||typeof x.text!=='string'||!x.text.trim())return false;
  seen.add(x.id);return true;
 }).map(x=>({...x,text:x.text.trim(),due:day(x.due),done:x.done===true}));
};
const key=value=>String(value??'').trim().replace(/[“”"]/g,'').replace(/\s+/g,' ').toLocaleLowerCase();
function command(value){
 const text=String(value??'').trim().replace(/[.!?]+$/,'').trim();
 if(/^(?:please\s+)?(?:edit|open)\s+(?:a\s+)?(?:long\s+)?note$/i.test(text))return {mode:'browse'};
 const create=text.match(/^(?:please\s+)?(?:start|create|open|make)\s+(?:a\s+)?(?:new\s+note|long\s+note|new\s+long\s+note)(?:\s+(?:about|called|titled|named)\s+(.+))?$/i);
 if(create)return {mode:'new',title:unquote(create[1]||'')};
 let edit=text.match(/^(?:please\s+)?edit\s+(?:(?:my|the)\s+)?(.+?)\s+(?:long\s+)?note$/i);
 if(!edit)edit=text.match(/^(?:please\s+)?edit\s+(?:(?:my|the)\s+)?(?:long\s+)?note\s+(?:(?:called|titled|named|about)\s+)?(.+)$/i);
 return edit?{mode:'edit',title:unquote(edit[1])}:null;
}
function unquote(s){return s.trim().replace(/^[“"]|[”"]$/g,'').trim();}
const activeNotes=items=>items.filter(t=>!t.done&&!t.bill&&t.kind==='note');
function matchNotes(items,title){
 const normalized=key(title);
 const notes=activeNotes(items);
 const exact=notes.filter(t=>key(t.title)===normalized);
 return exact.length?exact:notes.filter(t=>normalized&&key(t.title).includes(normalized));
}
function projections(items){
 return items.filter(x=>!x.done&&!x.bill).flatMap(parent=>checks(parent).filter(c=>!c.done&&c.due).map(check=>({
  id:'check:'+JSON.stringify([parent.id,check.id]),title:check.text,due:check.due,dueType:'day',
  created:parent.created,check,parent
 })));
}
const api={day,checks,command,activeNotes,matchNotes,projections};
if(typeof module==='object'&&module.exports){module.exports=api;return;}
const doc=root.document;
const uid=()=>root.crypto?.randomUUID?.()||Date.now()+'-'+Math.random();
const dialog=doc.createElement('dialog');
dialog.className='entry-note-dialog';
dialog.setAttribute('aria-labelledby','entryNoteHeading');
dialog.innerHTML='<form class="entry-note-form"><header><h2 id="entryNoteHeading" tabindex="-1">Note</h2><button type="button" class="secondary small" data-editor-close aria-label="Close and keep draft">×</button></header>'+
 '<label>Title<input name="title" maxlength="300" required></label>'+
 '<label>Details<textarea name="body" rows="6" maxlength="12000"></textarea></label>'+
 '<div class="entry-note-actions"><button type="button" class="secondary small" data-editor-dictate>🎤 Dictate</button><button type="button" class="secondary small" data-editor-bullet>Bullet</button><button type="button" class="secondary small" data-editor-check>+ Checklist item</button></div>'+
 '<p data-editor-dictate-status role="status" hidden></p>'+
 '<div data-editor-checks></div>'+
 '<details class="entry-note-options"><summary>More options</summary><label>Show as<select name="kind"><option value="note">Note</option><option value="todo">To-Do</option></select></label></details>'+
 '<p data-editor-status role="status" hidden></p>'+
 '<div class="entry-note-actions"><button type="submit" class="primary">Save</button><button type="button" class="secondary" data-editor-close>Close</button></div></form>'+
 '<section class="entry-note-choices" hidden><h2 id="entryNoteChoices">Which note?</h2><button type="button" class="note-create" data-create-from-picker hidden>+ New note</button><div data-editor-choices></div><button type="button" class="secondary" data-editor-close>Cancel</button></section>';
doc.body.append(dialog);
const $=s=>dialog.querySelector(s), form=$('form'), list=$('[data-editor-checks]'), title=$('[name=title]'), body=$('[name=body]'), kind=$('[name=kind]');
const drafts=root.MyDayReliability.journal(localStorage,'myday-entry-editor-v1:');
let session=null;
function status(message){
 const line=$('[data-editor-status]');line.textContent=message;line.hidden=!message;
}
function values(){
 return {title:title.value,body:body.value,kind:kind.value,checks:[...list.children].map(row=>({
  id:row.dataset.checkId,text:row.querySelector('.entry-check-text').value,
  due:row.querySelector('[type=date]').value,done:row.querySelector('[type=checkbox]').checked
 }))};
}
function keep(){
 if(!session)return;
 const changed=values();
 if(JSON.stringify(changed)===JSON.stringify(session.base)&&!session.legacy){drafts.delete(session.key);return;}
 if(!drafts.set(session.key,{values:changed,base:session.base,legacy:session.legacy}))status('Draft could not be stored. Save before closing.');
}
function addRow(item={},focus=false){
 const row=doc.createElement('div');row.className='entry-check-edit';row.dataset.checkId=item.id||uid();
 row.innerHTML='<div class="entry-check-main"><input type="checkbox" aria-label="Mark checklist item done"><input class="entry-check-text" maxlength="500" placeholder="Checklist item" aria-label="Checklist item"><button type="button" class="secondary small" aria-label="Remove checklist item">×</button></div>'+
 '<details class="entry-check-date"><summary>Due date</summary><input type="date" aria-label="Checklist item due date"></details>';
 const field=row.querySelector('.entry-check-text'),date=row.querySelector('[type=date]'),summary=row.querySelector('summary');
 field.value=item.text||'';row.querySelector('[type=checkbox]').checked=!!item.done;date.value=item.due||'';
 const display=()=>summary.textContent=date.value?'Due '+new Date(date.value+'T12:00:00').toLocaleDateString('en-CA',{month:'short',day:'numeric'}):'+ Due date';
 display(); date.addEventListener('input',display);
 row.querySelector('button').onclick=()=>{row.remove();keep();};
 list.append(row);if(focus)field.focus();
}
function open(task,options={}){
 if(session||dialog.open)return false;
 const id=task?.id||null, draftKey=id||'new-'+(options.title?key(options.title):'note');
 const base={title:task?.title||'',body:task?.body||'',kind:id&&task.kind!=='note'?'todo':'note',checks:checks(task)};
 const saved=drafts.get(draftKey),old=options.legacy;
 const initial=saved?.values||old?.values||{...base,title:id?base.title:options.title||''};
 session={id,key:draftKey,base:saved?.base||old?.base||base,legacy:saved?.legacy||!!old};
 dialog.setAttribute('aria-labelledby','entryNoteHeading');form.hidden=false;$('.entry-note-choices').hidden=true;
 title.value=initial.title;body.value=initial.body;kind.value=initial.kind;
 list.replaceChildren();for(const c of initial.checks||[])addRow(c);
 $('.entry-note-options').open=false;
 $('[data-editor-dictate-status]').hidden=true;
 const heading=$('#entryNoteHeading');
 heading.textContent=id?(base.kind==='note'?'Edit note':'Edit To-Do'):'New note';
 // Let the dialog land on its heading rather than summoning the mobile keyboard.
 heading.toggleAttribute('autofocus',!id);
 status(saved?'Draft restored.':'');
 dialog.showModal();
 if(options.checkId){
  const row=[...list.children].find(x=>x.dataset.checkId===options.checkId);
  if(row){row.classList.add('entry-check-focus');row.querySelector('[type=checkbox]').focus({preventScroll:true});row.scrollIntoView({block:'center'});}
 }else if(id){body.focus({preventScroll:true});body.setSelectionRange(body.value.length,body.value.length);}
 return true;
}
function choose(matches,{allowNew=false}={}){
 if(dialog.open)return false;
 const box=$('[data-editor-choices]');box.replaceChildren();
 $('#entryNoteChoices').textContent=allowNew?'Choose a note':'Which note?';
 $('[data-create-from-picker]').hidden=!allowNew;
 if(!matches.length){const empty=doc.createElement('p');empty.textContent='No active notes yet.';box.append(empty);}

 for(const task of matches){
  const b=doc.createElement('button');b.type='button';b.className='secondary';b.textContent=task.title;
  if(matches.some(x=>x!==task&&x.title===task.title)){
   const summary=String(task.body||checks(task)[0]?.text||'').trim().slice(0,65);
   if(summary)b.textContent+=' · '+summary;
   else if(task.created)b.textContent+=' · '+new Date(task.created).toLocaleString();
   else b.textContent+=' · '+(matches.indexOf(task)+1);
  }
  b.onclick=()=>{dialog.close();root.MyDayEntries.open(task.id);};box.append(b);
 }
 form.hidden=true;$('.entry-note-choices').hidden=false;dialog.setAttribute('aria-labelledby','entryNoteChoices');dialog.showModal();return true;
}

function close(){
 if(session){keep();session=null;}
 root.RunningTabFlow?.cancelEditorDictation();
 dialog.close();
}
dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
dialog.querySelectorAll('[data-editor-close]').forEach(b=>b.onclick=close);
$('[data-create-from-picker]').onclick=()=>{dialog.close();root.MyDayEntries.open(null);};
form.addEventListener('input',keep);
$('[data-editor-check]').onclick=()=>{addRow({},true);keep();};
$('[data-editor-bullet]').onclick=()=>{
 const s=body.selectionStart, start=body.value.lastIndexOf('\n',s-1)+1;
 if(!/^- /.test(body.value.slice(start)))body.setRangeText('- ',start,start,'preserve');
 body.focus();keep();
};
$('[data-editor-dictate]').onclick=()=>{
 body.focus({preventScroll:true});
 root.RunningTabFlow?.dictateInto(body,$('[data-editor-dictate-status]'),{atCursor:true});
};
form.addEventListener('submit',event=>{
 event.preventDefault();if(!session)return;
 const data=values();data.title=data.title.trim();data.checks=checks(data);
 if(!data.title){title.focus();return;}
 const saved=root.MyDayEntries.save(session.id,session.base,data);
 if(!saved.ok){status(saved.message);return;}
 drafts.delete(session.key);
 session=null;root.RunningTabFlow?.cancelEditorDictation();dialog.close();
 root.MyDayEntries.reveal(saved.id);
});
root.MyDayNoteEditor={...api,open,choose};
})(typeof window!=='undefined'?window:globalThis);

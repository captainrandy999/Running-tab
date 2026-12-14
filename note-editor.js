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
const bullet=/^ ?(?:•|-|\*)[ \t]+(\S.*)$/;
function compactBullets(value){
 const lines=String(value??'').split('\n'), out=[];
 let inBullet=false, blank=[];
 for(const line of lines){
  if(!line.trim()){blank.push(line);continue;}
  const isBullet=bullet.test(line);
  if(!(isBullet&&inBullet))out.push(...blank);
  blank=[];out.push(line);
  inBullet=isBullet||(inBullet&&/^[ \t]+\S/.test(line));
 }
 return out.concat(blank).join('\n');
}
function splitBullets(value){
 const lines=String(value??'').split('\n'), kept=[], items=[];
 for(let n=0;n<lines.length;n++){
  const match=lines[n].match(bullet);
  if(!match){kept.push(lines[n]);continue;}
  let item=match[1];
  while(n+1<lines.length){
   let k=n+1;
   while(k<lines.length&&!lines[k].trim())k++;
   if(k===lines.length||!/^(?: {2,}|\t)\S/.test(lines[k]))break;
   item+='\n'.repeat(k-n)+lines[k].replace(/^(?: {2}|\t)/,'');
   n=k;
  }
  items.push(item);kept.push(null);
 }
 const prose=[];
 for(let i=0;i<kept.length;){
  if(kept[i]?.trim()){prose.push(kept[i++]);continue;}
  const gap=[];
  while(i<kept.length&&!kept[i]?.trim())gap.push(kept[i++]);
  if(!gap.includes(null))prose.push(...gap);
  else if(gap.some(x=>x!==null)&&prose.length&&i<kept.length)prose.push('');
 }
 return {body:prose.join('\n'),items};
}
function bulletInsertion(text,cursor){
 const end=text.indexOf('\n',cursor), at=end<0?text.length:end;
 const start=at===0?0:text.lastIndexOf('\n',at-1)+1;
 const line=text.slice(start,at);
 if(/^\s*(?:-|\*|•)\s*$/.test(line))return {start:at,end:at,text:'',cursor:at};
 if(!line.trim())return {start,end:at,text:'- ',cursor:start+2};
 return {start:at,end:at,text:'\n- ',cursor:at+3};
}
// Only an explicit cue at the start of an editor dictation is a command.
function editorSpeech(value){
 const speech=String(value??'').trim();
 const first=speech.match(/^(?:(?:please\s+)?(?:add\s+(?:a\s+)?)?(check[ -]?list[\s,;:.!?]+item|check[ -]?box|bullet(?:\s+point)?))(?=\s|[,;:.!?]|$)[\s,;:.!?]*/i);
 if(!first)return null;
 const mode=/^bullet/i.test(first[1])?'bullet':'check';
 const content=speech.slice(first[0].length).trim();
 if(!content)return {mode,items:[]};
 // Bare “item” can be part of the text. Require a repeatable explicit cue.
 const breaks=mode==='check'
  ? /(?:\s+|[,;:.!?]+\s*)(?:next\s+(?:check[ -]?list\s+)?item|check[ -]?list[\s,;:.!?]+item|check[ -]?box)(?=\s|[,;:.!?]|$)[\s,;:.!?]*/gi
  : /(?:\s+|[,;:.!?]+\s*)(?:next\s+bullet(?:\s+point)?)(?=\s|[,;:.!?]|$)[\s,;:.!?]*/gi;
 return {mode,items:content.split(breaks).map(item=>item.trim().replace(/[,;:.!?]+$/,'').trim()).filter(Boolean)};
}
const api={day,checks,command,activeNotes,matchNotes,projections,compactBullets,splitBullets,bulletInsertion,editorSpeech};
if(typeof module==='object'&&module.exports){module.exports=api;return;}
const doc=root.document;
const uid=()=>root.crypto?.randomUUID?.()||Date.now()+'-'+Math.random();
const dialog=doc.createElement('dialog');
dialog.className='entry-note-dialog';
dialog.setAttribute('aria-labelledby','entryNoteHeading');
dialog.innerHTML='<form class="entry-note-form"><header><h2 id="entryNoteHeading" tabindex="-1">Note</h2><button type="button" class="secondary small" data-editor-close aria-label="Close and keep draft">×</button></header>'+
 '<label>Title<input name="title" maxlength="300" required></label>'+
 '<label>Details<textarea name="body" rows="6" maxlength="12000"></textarea></label>'+
 '<div class="entry-note-actions entry-dictation-controls" role="group" aria-label="Dictation">'+
 '<button type="button" class="secondary small" data-editor-dictate="text">Dictate Note</button>'+
 '<button type="button" class="secondary small" data-editor-dictate="bullet">Dictate Bullet</button>'+
 '<button type="button" class="secondary small" data-editor-dictate="check">Dictate To-Do Item</button></div>'+
 '<div class="entry-note-actions"><button type="button" class="secondary small" data-editor-bullet>Bullet</button><button type="button" class="secondary small" data-editor-check>+ Checklist item</button><button type="button" class="secondary small" data-convert-bullets hidden>Make bullets checkable</button></div>'+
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
 let field=row.querySelector('.entry-check-text');
 if(item.text?.includes('\n')){
  const multiline=doc.createElement('textarea');multiline.className=field.className;
  multiline.rows=3;multiline.setAttribute('aria-label','Checklist item');field.replaceWith(multiline);field=multiline;
 }
 field.maxLength=Math.max(500,item.text?.length||0);
 const date=row.querySelector('[type=date]'),summary=row.querySelector('summary');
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
 title.value=initial.title;body.value=initial.body;kind.value=initial.kind;updateBullets();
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
function updateBullets(){
 $('[data-convert-bullets]').hidden=!body.value.split('\n').some(line=>bullet.test(line));
}
form.addEventListener('input',event=>{if(event.target===body)updateBullets();keep();});
$('[data-editor-check]').onclick=()=>{addRow({},true);keep();};
$('[data-editor-bullet]').onclick=()=>{
 const edit=bulletInsertion(body.value,body.selectionEnd);
 body.setRangeText(edit.text,edit.start,edit.end,'end');
 body.focus();body.setSelectionRange(edit.cursor,edit.cursor);updateBullets();keep();
};
$('[data-convert-bullets]').onclick=()=>{
 const converted=splitBullets(body.value);
 if(!converted.items.length)return;
 body.value=converted.body;
 for(const text of converted.items)addRow({text});
 updateBullets();keep();
 list.lastElementChild?.querySelector('.entry-check-text')?.scrollIntoView({block:'nearest'});
};
function applyEditorSpeech(words,mode){
 if(!session||!dialog.open)return {error:'The editor is closed.'};
 const command=editorSpeech(words);
 const action=mode==='text'?command:command?.mode===mode?command:{mode,items:[words]};
 if(!action)return null; // Leave normal text insertion to the existing flow.
 if(!action.items.length)return {error:action.mode==='check'?'Say “checklist item” followed by the item.':'Say “bullet” followed by the text.'};
 if(action.mode==='check'){
  if(action.items.some(text=>text.length>500))return {error:'Keep each checklist item under 500 characters.'};
  for(const text of action.items)addRow({text});
  keep();
  list.lastElementChild?.scrollIntoView({block:'nearest'});
  return {message:action.items.length===1?'Checklist item added.':action.items.length+' checklist items added.'};
 }
 const edit=bulletInsertion(body.value,body.selectionEnd);
 const prefix=edit.text||(/\s$/.test(body.value.slice(0,edit.start))?'':' ');
 const added=prefix+action.items.join('\n- ');
 if(body.value.length-(edit.end-edit.start)+added.length>body.maxLength)return {error:'That addition would exceed the note length limit.'};
 body.setRangeText(added,edit.start,edit.end,'end');updateBullets();keep();
 return {message:action.items.length===1?'Bullet added.':action.items.length+' bullets added.'};
}
dialog.querySelectorAll('[data-editor-dictate]').forEach(button=>{
 button.onclick=()=>{
  const mode=button.dataset.editorDictate;
  root.RunningTabFlow?.dictateInto(body,$('[data-editor-dictate-status]'),{atCursor:true,handleWords:words=>applyEditorSpeech(words,mode)});
 };
});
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

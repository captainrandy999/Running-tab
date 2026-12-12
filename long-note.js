/* Long Note: draft thoughts stay local until explicitly saved. */
(function(root){
'use strict';
const clean=s=>String(s??'').trim();
const join=(a,b)=>[clean(a),clean(b)].filter(Boolean).join(' ');
// A completed recognition pass is a sentence boundary. Preserve punctuation
// already returned by the recognizer (including questions and exclamations).
const capitalize=s=>s.replace(/^([\s"'“‘(\[]*)(\p{Ll})/u,(_,lead,letter)=>lead+letter.toUpperCase());
const sentenceEnd=s=>{
 s=clean(s);
 if(!s||/[.!?…](?:["'”’)\]]*)$/u.test(s))return s;
 return s.replace(/([,;:]?)(["'”’)\]]*)$/u,(_,separator,closing)=>'.'+closing);
};
const sentenceJoin=(a,b,final=true)=>{
 const previous=clean(a),spoken=capitalize(clean(b));
 if(!spoken)return previous;
 return [sentenceEnd(previous),final?sentenceEnd(spoken):spoken].filter(Boolean).join(' ');
};
// Indent continuation paragraphs in a thought. This keeps the plain-text
// storage format compatible with existing backups and older clients.
const format=thoughts=>thoughts.map(clean).filter(Boolean).map(s=>'• '+s.replace(/\r?\n[ \t]*\r?\n[ \t]*/g,'\n\n  ')).join('\n\n');
const append=(body,thoughts)=>[clean(body),format(thoughts)].filter(Boolean).join('\n\n');
// Existing Long Note bullets are stored as text, so they work on older
// clients and through the existing backups/sync. Never convert plain prose.
const paragraphParts=body=>String(body??'').split(/(\r?\n[ \t]*\r?\n(?:[ \t]*\r?\n)*|\r?\n(?= ?•[ \t]+\S))/);
const thoughtParagraphs=body=>{
 const parts=paragraphParts(body),out=[];
 for(let i=0;i<parts.length;i+=2){
  const part=parts[i];if(!part.trim())continue;
  const match=part.match(/^[ \t]*•[ \t]+([\s\S]+)$/);
  const previous=out[out.length-1];
  if(previous?.bullet&&/^(?: {2,}|\t)/.test(part)){
   previous.text+=parts[i-1]+part.replace(/^(?: {2}|\t)/,'');
   previous.end=i;
  }else out.push({index:i,end:i,text:match?match[1].trim():part,bullet:!!match});
 }
 return out;
};
const removeThought=(body,index)=>{
 const parts=paragraphParts(body);
 const thought=thoughtParagraphs(body).find(p=>p.index===index&&p.bullet);
 if(!thought)return null;
 const end=thought.end;
 if(end+1<parts.length)parts.splice(index,end-index+2);
 else if(index>0)parts.splice(index-1,end-index+2);
 else parts.splice(index,end-index+1);
 return parts.join('').trim();
};
const api={join,format,append,sentenceEnd,sentenceJoin,thoughtParagraphs,removeThought};
if(typeof module==='object'&&module.exports){module.exports=api;return;}
const doc=root.document;
const KEY='myday-long-note-draft-v1:';
const LIMIT=12000;
let session=null,active=null,serial=0,rec=null,stopTimer=null,undo=null,saveAfter=false;
const overlay=doc.createElement('section');
overlay.className='long-note-overlay';overlay.hidden=true;
overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-labelledby','longNoteTitle');
overlay.innerHTML='<header><h2 id="longNoteTitle">Long Note</h2><button type="button" class="outline small" data-ln="close" aria-label="Close and keep draft">×</button></header>'+
 '<div class="long-note-topic"></div><div class="long-note-scroll"><div class="long-note-existing" hidden></div><div class="long-note-thoughts"></div></div>'+
 '<footer><div class="long-note-mic-state" data-state="idle" role="status" aria-live="polite"><span class="long-note-mic-dot" aria-hidden="true"></span><span class="long-note-mic-label">Mic off</span></div><div class="long-note-status" role="status" aria-live="polite"></div>'+
 '<div class="long-note-controls"><button type="button" class="secondary" data-ln="continue">🎤 Dictate</button><button type="button" class="secondary" data-ln="restart">↻ Restart</button><button type="button" class="secondary" data-ln="new">+ New thought</button></div>'+
 '<div class="long-note-controls"><button type="button" class="secondary" data-ln="pause">Ⅱ Pause</button><button type="button" class="secondary" data-ln="undo">Undo</button><button type="button" class="primary" data-ln="save">Save</button></div></footer>';
doc.body.append(overlay);
const $=s=>overlay.querySelector(s),button=x=>$('[data-ln="'+x+'"]');
const list=$('.long-note-thoughts'),status=$('.long-note-status'),scroller=$('.long-note-scroll');
const showStatus=(s,bad=false)=>{status.textContent=s;status.classList.toggle('error',bad);status.hidden=!s;};
function micState(state){
 const el=$('.long-note-mic-state');
 el.dataset.state=state;
 el.querySelector('.long-note-mic-label').textContent=({idle:'Mic off',opening:'Starting microphone…',recording:'Recording',processing:'Finishing…'})[state];
 button('continue').classList.toggle('recording',state==='recording');
 button('continue').setAttribute('aria-pressed',String(state==='recording'));
}
function draft(){
 if(!session)return;
 const thoughts=session.thoughts.slice();
 if(active&&active.partial)thoughts[active.index]=sentenceJoin(active.base,active.partial);
 try{localStorage.setItem(KEY+session.id,JSON.stringify({thoughts,index:session.index,undo,edit:session.edit}));}
 catch(e){showStatus('Draft could not be stored on this device. Save before closing.',true);}
}
function controls(){
 const listening=!!active;
 for(const x of ['continue','restart','new','undo'])button(x).disabled=listening||(x==='undo'&&!undo);
 button('pause').disabled=!listening||active.stopping;
 button('save').disabled=saveAfter;
 button('continue').textContent='🎤 Dictate';
 for(const el of list.querySelectorAll('textarea,button'))el.disabled=listening;
}
function select(index){if(!session||active)return;session.index=index;draft();render(false);}
function render(scroll=false){
 if(!session)return;
 list.replaceChildren();
 session.thoughts.forEach((value,i)=>{
  const row=doc.createElement('div');row.className='long-note-thought'+(i===session.index?' current':'');
  const top=doc.createElement('div');top.className='long-note-thought-top';
  const label=doc.createElement('button');label.type='button';label.className='long-note-select';label.textContent='Thought '+(i+1)+(i===session.index?' · Current':'');label.onclick=()=>select(i);
  const del=doc.createElement('button');del.type='button';del.className='long-note-delete';del.textContent='×';del.setAttribute('aria-label','Delete thought '+(i+1));del.onclick=()=>{undo={thoughts:session.thoughts.slice(),index:session.index};session.thoughts.splice(i,1);if(!session.thoughts.length)session.thoughts.push('');session.index=Math.min(session.index>i?session.index-1:session.index,session.thoughts.length-1);draft();render();};
  top.append(label,del);
  const area=doc.createElement('textarea');area.rows=Math.min(6,Math.max(2,Math.ceil(value.length/42)));area.maxLength=LIMIT;area.value=value;area.placeholder='Dictate or type a thought';area.setAttribute('aria-label','Thought '+(i+1));area.addEventListener('focus',()=>{if(active)return;session.index=i;list.querySelectorAll('.long-note-thought').forEach((node,n)=>{node.classList.toggle('current',n===i);node.querySelector('.long-note-select').textContent='Thought '+(n+1)+(n===i?' · Current':'');});draft();});
  area.addEventListener('input',()=>{session.thoughts[i]=area.value;draft();});
  row.append(top,area);list.append(row);
 });
 controls();if(scroll)scroller.scrollTop=scroller.scrollHeight;
}
function open(task,onSave,options={}){
 if(session)return false;
 let saved=null;try{saved=JSON.parse(localStorage.getItem(KEY+task.id)||'null');}catch(e){}
 const restored=Array.isArray(saved?.thoughts)&&saved.thoughts.every(x=>typeof x==='string');
 const thoughts=restored&&saved.thoughts.length?saved.thoughts:[''];
 const currentEdit=options.edit;
 const savedEdit=restored&&saved.edit&&typeof saved.edit.original==='string'&&typeof saved.edit.body==='string'?saved.edit:null;
 const edit=currentEdit&&(currentEdit.body!==currentEdit.original||currentEdit.title!==currentEdit.originalTitle)?currentEdit:savedEdit;
 session={id:task.id,thoughts,index:Math.max(0,Math.min(restored&&Number.isInteger(saved.index)?saved.index:thoughts.length-1,thoughts.length-1)),onSave,edit};
 undo=restored&&saved.undo&&Array.isArray(saved.undo.thoughts)?saved.undo:null;
 saveAfter=false;
 $('.long-note-topic').textContent=edit?.title??task.title;
 const existing=$('.long-note-existing');existing.textContent=clean(edit?edit.body:task.body);existing.hidden=!existing.textContent;
 overlay.hidden=false;doc.body.classList.add('long-note-open');
 micState('idle');showStatus(restored?'Draft restored.':'');render(true);draft();
 if(options.autoStart!==false)start('continue');
 return true;
}
function finish(id,value,error){
 if(!active||active.id!==id||!session)return;
 const a=active;active=null;clearTimeout(stopTimer);stopTimer=null;rec=null;
 const words=clean(value)||clean(a.partial);
 if(words)session.thoughts[a.index]=sentenceJoin(a.base,words);
 else if(a.mode==='restart'){session.thoughts[a.index]=a.previous;}
 draft();render();
 micState('idle');showStatus(error|| (words?'':'No speech captured. Tap Dictate to try again.'),!!error);
 const save=saveAfter;saveAfter=false;controls();if(save)saveNote();
}
function nativeEvent(id,type,value){
 if(!active||active.id!==id)return;
 if(type==='ready'){if(!active.stopping&&!active.processing){micState('recording');showStatus('');}}
 else if(type==='processing'){active.processing=true;micState('processing');showStatus('');}
 else if(type==='partial'){active.partial=clean(value);const area=list.querySelectorAll('textarea')[active.index];if(area)area.value=sentenceJoin(active.base,active.partial,false);draft();if(!active.stopping&&!active.processing){micState('recording');showStatus('');}}
 else if(type==='final')finish(id,value,'');
 else if(type==='error')finish(id,'',value||'Dictation stopped.');
}
function start(mode){
 if(!session||active)return;
 if(mode==='new'&&clean(session.thoughts[session.index])){session.thoughts.push('');session.index=session.thoughts.length-1;}
 const index=session.index,previous=session.thoughts[index];
 if(mode==='restart'){undo={thoughts:session.thoughts.slice(),index};session.thoughts[index]='';}
 const id=++serial;
 active={id,index,previous,base:session.thoughts[index],partial:'',mode,stopping:false,native:typeof root.RunningTabAndroid?.startThought==='function'};
 doc.activeElement?.blur();render(mode==='new');draft();micState('opening');showStatus('');
 try{
  if(active.native){root.RunningTabAndroid.startThought(id);return;}
  const Speech=root.SpeechRecognition||root.webkitSpeechRecognition;
  if(!Speech||!root.isSecureContext){finish(id,'','In-app dictation requires the updated Android APK or a compatible browser. You can still type.');return;}
  rec=new Speech();rec.lang='en-CA';rec.continuous=false;rec.interimResults=true;
  rec.onstart=()=>nativeEvent(id,'ready','');
  rec.onaudioend=()=>nativeEvent(id,'processing','');
  rec.onresult=e=>nativeEvent(id,'partial',Array.from(e.results).map(x=>x[0]?.transcript||'').join(' '));
  rec.onerror=e=>finish(id,'',e.error==='no-speech'?'No speech detected.':'Dictation stopped: '+e.error);
  rec.onend=()=>finish(id,'','');rec.start();
 }catch(e){finish(id,'','Could not start the microphone.');}
}
function pause(){
 if(!active||active.stopping)return;
 const a=active;a.stopping=true;controls();micState('processing');showStatus('');
 try{if(a.native)root.RunningTabAndroid.stopThought(a.id);else rec?.stop();}catch(e){finish(a.id,'','');return;}
 if(active?.id===a.id)stopTimer=setTimeout(()=>{try{if(a.native)root.RunningTabAndroid.cancelThought(a.id);else rec?.abort();}catch(e){}finish(a.id,'','');},5000);
}
function close(){
 if(!session)return;
 if(active){const a=active;try{if(a.native)root.RunningTabAndroid.cancelThought(a.id);else rec?.abort();}catch(e){}finish(a.id,'','');}
 if(!session)return;
 draft();session=null;undo=null;saveAfter=false;overlay.hidden=true;doc.body.classList.remove('long-note-open');
}
function saveNote(){
 if(!session)return;
 if(active){saveAfter=true;pause();controls();return;}
 const result=format(session.thoughts);
 if(!result){showStatus('Add a thought before saving.',true);return;}
 if(result.length>LIMIT){showStatus('Keep the note under 12,000 characters.',true);return;}
 if(!session.onSave(session.id,session.thoughts,session.edit)){showStatus('Could not save. Your draft is still here.',true);return;}
 try{localStorage.removeItem(KEY+session.id);}catch(e){}
 session=null;undo=null;saveAfter=false;overlay.hidden=true;doc.body.classList.remove('long-note-open');
}
overlay.addEventListener('click',e=>{
 const action=e.target.closest('[data-ln]')?.dataset.ln;
 if(['continue','restart','new'].includes(action))start(action);
 else if(action==='pause')pause();
 else if(action==='close'){saveAfter=false;close();}
 else if(action==='undo'&&undo&&!active){session.thoughts=undo.thoughts;session.index=undo.index;undo=null;draft();render();showStatus('Thought restored.');}
 else if(action==='save')saveNote();
});
doc.addEventListener('visibilitychange',()=>{if(doc.hidden&&session)draft();});
root.MyDayLongNote={...api,open,nativeEvent,close,isOpen:()=>!!session};
})(typeof window!=='undefined'?window:globalThis);

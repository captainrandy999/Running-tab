const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const R=require('../reliability.js');
const Long=require('../long-note.js');
function storage(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
test('drafts and Undo survive a new journal instance and clear on save',()=>{
 const disk=storage();
 const draft={base:{title:'Old',body:'Old text'},values:{title:'New',body:'New text'}};
 R.journal(disk,'draft:').set('task',draft);
 R.journal(disk,'undo:').set('task',{before:'• One',after:''});
 assert.deepEqual(R.journal(disk,'draft:').get('task'),draft);
 assert.deepEqual(R.journal(disk,'undo:').get('task'),{before:'• One',after:''});
 R.journal(disk,'draft:').delete('task');
 assert.equal(R.journal(disk,'draft:').get('task'),null);
});
test('journal reports disk failures and retains a draft in memory',()=>{
 const j=R.journal({getItem:()=>null,setItem:()=>{throw Error('full')},removeItem:()=>{}},'draft:');
 assert.equal(j.set('a',{body:'unsaved'}),false);
 assert.deepEqual(j.get('a'),{body:'unsaved'});
});
test('field-level merge preserves remote changes and reports same-field conflicts',()=>{
 const base={title:'Old',body:'Old text'};
 assert.deepEqual(R.mergeFields(base,{title:'New',body:'Old text'},{title:'Old',body:'Remote text'}),{result:{title:'New',body:'Remote text'},conflicts:[]});
 assert.deepEqual(R.mergeFields(base,{title:'New',body:'Old text'},{title:'Remote title',body:'Remote text'}),{result:{title:'New',body:'Remote text'},conflicts:['title']});
 assert.deepEqual(R.mergeFields(base,{title:'New',body:'Old text'},{title:'New',body:'Remote text'}).conflicts,[]);
});
test('saved multi-paragraph thought remains a single removable bullet',()=>{
 const body=Long.append('Original prose',['First paragraph.\n\nSecond paragraph.\n\nThird paragraph.','Next thought.']);
 const thoughts=Long.thoughtParagraphs(body);
 assert.deepEqual(thoughts.map(t=>t.bullet),[false,true,true]);
 assert.equal(thoughts[1].text,'First paragraph.\n\nSecond paragraph.\n\nThird paragraph.');
 assert.equal(Long.removeThought(body,thoughts[1].index),'Original prose\n\n• Next thought.');
 assert.equal(Long.removeThought(body,thoughts[2].index),'Original prose\n\n• First paragraph.\n\n  Second paragraph.\n\n  Third paragraph.');
});
test('sync refresh retains open editors and durable Undo is written before removing a thought',()=>{
 const todo=fs.readFileSync(path.join(__dirname,'../todo-panel.js'),'utf8');
 assert.match(todo,/if\(!force&&document\.querySelector\('\.note-edit-form:not\(\[hidden\]\), \.task-reminder-form:not\(\[hidden\]\)'\)\)return/);
 assert.match(todo,/el\.addEventListener\('input',\(\)=>keepNoteDraft\(el\)\)/);
 assert.ok(todo.indexOf('if(!undo&&!subtaskUndo.set')<todo.indexOf('body:after,updatedAt'));
});
test('offline navigation uses the cached page, but a missing script never receives HTML',async()=>{
 const listeners={},scope='https://example.com/app/';
 const page={ok:true,headers:{get:()=> 'text/html'},clone(){return this;}};
 const cache={match:async req=>req==='./index.html'?page:undefined,put:async()=>{}};
 const self={registration:{scope},location:{origin:'https://example.com'},addEventListener:(k,v)=>listeners[k]=v};
 const context={self,URL,caches:{open:async()=>cache},fetch:async()=>{throw Error('offline')},Response:{error:()=>({error:true})}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../service-worker.js'),'utf8'),context);
 const run=(url,mode)=>{let p;listeners.fetch({request:{url,mode,method:'GET'},respondWith:v=>p=v});return p;};
 assert.equal(await run(scope+'index.html?v=91','navigate'),page);
 assert.equal((await run(scope+'long-note.js?v=90','cors')).error,true);
});
test('all regression suites are required for Android publishing',()=>{
 const wf=fs.readFileSync(path.join(__dirname,'../.github/workflows/android-widget.yml'),'utf8');
 assert.match(wf,/node --test tests\/\*\.test\.cjs/);
});

test('continuation paragraphs can contain a literal bullet without becoming a separate thought',()=>{
 const body=Long.format(['First paragraph.\n\n• A nested bullet.','Second thought.']);
 const items=Long.thoughtParagraphs(body);
 assert.equal(items.length,2);
 assert.equal(items[0].text,'First paragraph.\n\n• A nested bullet.');
 assert.equal(Long.removeThought(body,items[0].index),'• Second thought.');
});
test('successful reminder save closes editor before refresh and cancellation releases deferred refresh',()=>{
 const reminders=fs.readFileSync(path.join(__dirname,'../reminders.js'),'utf8');
 assert.match(reminders,/beforeNotify\?\.\(\);\s*window\.dispatchEvent/);
 assert.match(reminders,/if\(!storeTasks\(all,\(\)=>\{[\s\S]*?form\.hidden=true/);
 assert.match(reminders,/if\(cancel\)\{[\s\S]*?form\.hidden=true[\s\S]*?window\.dispatchEvent/);
});

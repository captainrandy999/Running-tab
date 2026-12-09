const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const Long=require('../long-note.js');
test('thoughts append cleanly without changing earlier notes',()=>{
 assert.equal(Long.join('First part','second part'),'First part second part');
 assert.equal(Long.format(['first','  ','second']),'• first\n\n• second');
 assert.equal(Long.append('Original text',['first','second']),'Original text\n\n• first\n\n• second');
});
test('native widget microphone is below the list and read-only message removed',()=>{
 const layout=fs.readFileSync(path.join(__dirname,'../android/app/src/main/res/layout/widget_running_tab.xml'),'utf8');
 assert.ok(layout.indexOf('id="@+id/widgetMic"')>layout.indexOf('id="@+id/widgetList"'));
 assert.match(layout,/widgetMic"[^>]*android:layout_gravity="start\|bottom"/);
 assert.doesNotMatch(layout,/Read only|widgetFooter/);
});
test('long note is connected to existing To-Do and note records',()=>{
 const todo=fs.readFileSync(path.join(__dirname,'../todo-panel.js'),'utf8');
 assert.match(todo,/data-long-note/);
 assert.match(todo,/MyDayLongNote\?\.open\(task,saveLongNote,\{autoStart:true\}\)/);
 assert.match(todo,/MyDayLongNote\.append\(merged\.result\.body,thoughts\)/);
});

test('editor microphone launches Long Note directly and preserves unsaved edits',()=>{
 const todo=fs.readFileSync(path.join(__dirname,'../todo-panel.js'),'utf8');
 const long=fs.readFileSync(path.join(__dirname,'../long-note.js'),'utf8');
 assert.match(todo,/autoStart:true,edit:\{original:base\.body,body:field\.value,originalTitle:base\.title,title\}/);
 assert.match(long,/if\(options\.autoStart!==false\)start\('continue'\)/);
 assert.match(long,/session\.onSave\(session\.id,session\.thoughts,session\.edit\)/);
 assert.match(todo,/reliability\.mergeFields\(base,proposed,current\)/);
});
test('microphone state follows recognizer events rather than a button press',()=>{
 const long=fs.readFileSync(path.join(__dirname,'../long-note.js'),'utf8');
 assert.match(long,/Mic off/);
 assert.match(long,/recording:'Recording'/);
 assert.match(long,/if\(type==='ready'\).*micState\('recording'\)/);
 assert.match(long,/else if\(type==='processing'\).*micState\('processing'\)/);
 assert.match(long,/micState\('idle'\);showStatus\(error/);
 assert.doesNotMatch(long,/🎤 Continue/);
});

test('completed dictation passes add a sentence boundary, and preserve existing punctuation',()=>{
 assert.equal(Long.sentenceJoin('','this is my first thought'),'This is my first thought.');
 assert.equal(Long.sentenceJoin('This is my first thought','this is me adding to it'),'This is my first thought. This is me adding to it.');
 assert.equal(Long.sentenceJoin('Is this ready?','yes!'),'Is this ready? Yes!');
 assert.equal(Long.sentenceJoin('Finished.','next part',false),'Finished. Next part');
 assert.equal(Long.sentenceJoin('Finished.',''),'Finished.');
 assert.equal(Long.sentenceJoin('Finished.','next part.'),'Finished. Next part.');
 assert.equal(Long.sentenceEnd('He said "done"'),'He said "done."');
});
test('Android navigates to a versioned web app page',()=>{
 const java=fs.readFileSync(path.join(__dirname,'../android/app/src/main/java/ca/runningtab/widget/MainActivity.java'),'utf8');
 assert.match(java,/index\.html\?v=\d+/);
});

test('check off only the selected thought and preserve normal note paragraphs',()=>{
 const body='Original prose\n\n• First thought.\n\n• Second thought.\n\nExtra information';
 const items=Long.thoughtParagraphs(body);
 assert.deepEqual(items.map(p=>p.bullet),[false,true,true,false]);
 assert.equal(Long.removeThought(body,items[1].index),'Original prose\n\n• Second thought.\n\nExtra information');
 assert.equal(Long.removeThought(body,items[0].index),null);
 assert.equal(Long.removeThought('• One thought.',0),'');
 assert.equal(Long.removeThought('• One.\n\n• Two.',2),'• One.');
 assert.equal(Long.removeThought('• One.\n\n• Two.',0),'• Two.');
 assert.equal(Long.removeThought('• First line\nsecond line\n\nPlain text',0),'Plain text');
});
test('To-Do, Shopping, Money order matches tabs, swipe panels and widget',()=>{
 const base=path.join(__dirname,'..');
 const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
 const view=fs.readFileSync(path.join(base,'view.js'),'utf8');
 const widget=fs.readFileSync(path.join(base,'android/app/src/main/res/layout/widget_running_tab.xml'),'utf8');
 const native=fs.readFileSync(path.join(base,'android/app/src/main/java/ca/runningtab/widget/RunningTabWidget.java'),'utf8');
 const ordered=(s,keys)=>keys.every((k,i)=>s.includes(k)&&(i===0||s.indexOf(keys[i-1])<s.indexOf(k)));
 assert.ok(ordered(html,['id="tabTodo"','id="tabShopping"','id="tabMoney"']));
 assert.ok(ordered(html,['id="todoPanel"','id="shoppingPanel"','id="moneyPanel"']));
 assert.match(view,/const order=\['todo','shopping','money'\]/);
 assert.ok(ordered(widget,['id="@+id/widgetTodo"','id="@+id/widgetShopping"','id="@+id/widgetMoney"']));
 assert.match(native,/SnapshotStore.TODO, SnapshotStore.SHOPPING, SnapshotStore.MONEY/);
});
test('only pending To-Dos get a checklist; completion edits body not parent status',()=>{
 const todo=fs.readFileSync(path.join(__dirname,'../todo-panel.js'),'utf8');
 assert.match(todo,/t\.kind!=='note'&&!t\.done\?window\.MyDayLongNote\?\.thoughtParagraphs/);
 assert.match(todo,/data-subtask-undo/);
 assert.match(todo,/if\(undo\)subtaskUndo\.delete\(id\)/);
});

test('fresh launch defaults to To-Do but explicit section links are preserved',()=>{
 const base=path.join(__dirname,'..');
 const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
 const view=fs.readFileSync(path.join(base,'view.js'),'utf8');
 const java=fs.readFileSync(path.join(base,'android/app/src/main/java/ca/runningtab/widget/MainActivity.java'),'utf8');
 assert.match(html,/class="tab-switch active" data-view="todo"/);
 assert.match(html,/id="moneyPanel"[^>]+aria-hidden="true" inert/);
 assert.match(view,/let active='todo'/);
 assert.match(view,/show\(order.includes\(fromHash\)\?fromHash:'todo'/);
 assert.match(view,/name==='todo'\?'':'#'\+name/);
 assert.match(java,/return "money"\.equals\(tab\) \|\| "shopping"\.equals\(tab\) \? tab : "todo";/);
 assert.match(java,/web\.loadUrl\(APP_URL \+ "#" \+ section\)/);
 assert.match(java,/else selectSection\(section\)/);
});

test('generic widget launch opens To-Do independently of its selected tab',()=>{
 const dir=path.join(__dirname,'../android/app/src/main/java/ca/runningtab/widget');
 const widget=fs.readFileSync(path.join(dir,'RunningTabWidget.java'),'utf8');
 const receiver=fs.readFileSync(path.join(dir,'ReminderReceiver.java'),'utf8');
 assert.match(widget,/private static PendingIntent openAppIntent[\s\S]*?i\.putExtra\(MainActivity\.EXTRA_SECTION, SnapshotStore\.TODO\)/);
 assert.match(widget,/R\.id\.widgetOpenApp, openAppIntent\(context, widgetId\)/);
 assert.match(widget,/R\.id\.widgetTitle, openAppIntent\(context, widgetId\)/);
 assert.match(widget,/R\.id\.widgetMic, activityIntent\(context, widgetId, selected, true, false\)/);
 assert.match(widget,/setPendingIntentTemplate\(R\.id\.widgetList,\s*calendar \? calendarIntent\(context, widgetId, "pick"\)\s*:\s*activityIntent\(context, widgetId, selected, false, true\)/);
 assert.match(receiver,/if\(Intent\.ACTION_MY_PACKAGE_REPLACED\.equals\(action\)\) \{[\s\S]*?RunningTabWidget\.refreshAll\(context\)/);
});

test('existing note and task editor supports title changes and cancel',()=>{
 const todo=fs.readFileSync(path.join(__dirname,'../todo-panel.js'),'utf8');
 const long=fs.readFileSync(path.join(__dirname,'../long-note.js'),'utf8');
 assert.match(todo,/data-note-title maxlength="300" required/);
 assert.match(todo,/querySelector\('\[data-note-title\]'\)\.value=values\.title/);
 assert.match(todo,/latest\.map\(t=>t\.id===id\?\{\.\.\.t,title,body,updatedAt:/);
 assert.match(todo,/editorConflict\(merged\.conflicts\)/);
 assert.match(long,/currentEdit\.title!==currentEdit\.originalTitle/);
 assert.match(long,/textContent=edit\?\.title\?\?task\.title/);
});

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
 assert.match(layout,/layout_gravity="center_horizontal"/);
 assert.doesNotMatch(layout,/Read only|widgetFooter/);
});
test('long note is connected to existing To-Do and note records',()=>{
 const todo=fs.readFileSync(path.join(__dirname,'../todo-panel.js'),'utf8');
 assert.match(todo,/data-long-note/);
 assert.match(todo,/MyDayLongNote\?\.open\(task,saveLongNote\)/);
 assert.match(todo,/MyDayLongNote\.append\(edit\?edit\.body:task\.body,thoughts\)/);
});

test('editor microphone launches Long Note directly and preserves unsaved edits',()=>{
 const todo=fs.readFileSync(path.join(__dirname,'../todo-panel.js'),'utf8');
 const long=fs.readFileSync(path.join(__dirname,'../long-note.js'),'utf8');
 assert.match(todo,/autoStart:true,edit:\{original:String\(task\.body\?\?''\),body:field\.value\}/);
 assert.match(long,/if\(options\.autoStart\)start\('continue'\)/);
 assert.match(long,/session\.onSave\(session\.id,session\.thoughts,session\.edit\)/);
 assert.match(todo,/String\(task\.body\?\?''\)!==edit\.original/);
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

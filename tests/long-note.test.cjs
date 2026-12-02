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
 assert.match(todo,/MyDayLongNote\?\.open\(task,saveLongNote,\{autoStart:true\}\)/);
 assert.match(todo,/MyDayLongNote\.append\(edit\?edit\.body:task\.body,thoughts\)/);
});

test('editor microphone launches Long Note directly and preserves unsaved edits',()=>{
 const todo=fs.readFileSync(path.join(__dirname,'../todo-panel.js'),'utf8');
 const long=fs.readFileSync(path.join(__dirname,'../long-note.js'),'utf8');
 assert.match(todo,/autoStart:true,edit:\{original:String\(task\.body\?\?''\),body:field\.value\}/);
 assert.match(long,/if\(options\.autoStart!==false\)start\('continue'\)/);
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
 assert.match(java,/index\.html\?v=82/);
});

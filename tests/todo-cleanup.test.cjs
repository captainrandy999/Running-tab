const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const policy=require('../todo-cleanup.js');
const now=Date.parse('2026-11-22T12:00:00.000Z');
const age=days=>new Date(now-days*86400000).toISOString();
test('seven-day cleanup removes only eligible completed items',()=>{
 const data=[
  {id:'old',title:'Old completed task',done:true,completedAt:age(8)},
  {id:'new',title:'Recent completed task',done:true,completedAt:age(2)},
  {id:'pending',title:'Unfinished task',done:false,completedAt:age(20)},
  {id:'note',kind:'note',title:'Archived note',done:true,completedAt:age(60)},
  {id:'repeat',title:'Recurring reminder',done:true,repeat:{type:'daily'},completedAt:age(30)},
  {id:'minutes',title:'Stopped interval',done:true,repeat:{type:'minutes'},completedAt:age(20)},
  {id:'legacy',title:'Old task without timestamp',done:true}
 ];
 const {keep,removed}=policy.prune(data,'7',now);
 assert.deepEqual(removed.map(x=>x.id),['old','minutes']);
 assert.deepEqual(keep.map(x=>x.id),['new','pending','note','repeat','legacy']);
});
test('off and alternate periods work',()=>{
 const data=[{id:'1',done:true,completedAt:age(15)}];
 assert.equal(policy.prune(data,'off',now).removed.length,0);
 assert.equal(policy.prune(data,'7',now).removed.length,1);
 assert.equal(policy.prune(data,'14',now).removed.length,1);
 assert.equal(policy.prune(data,'30',now).removed.length,0);
 assert.equal(policy.normalize('invalid'),'7');
});
test('completed records without a timestamp stay intact',()=>{
 assert.equal(policy.prune([{id:'x',done:true,created:age(100),due:'2025-01-01'}],'7',now).removed.length,0);
});
test('To-Do and Shopping notices dismiss and list actions exist',()=>{
 const todo=fs.readFileSync(path.join(__dirname,'../todo-panel.js'),'utf8');
 const shop=fs.readFileSync(path.join(__dirname,'../shopping-panel.js'),'utf8');
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 assert.match(todo,/statusTimer=setTimeout/);
 assert.match(shop,/statusTimer=setTimeout/);
 assert.match(html,/id="todoClearCompleted"/);
 // Bulk deletion was moved out of the task list and into Settings.
 assert.doesNotMatch(html,/id="todoDeleteAll"/);
 assert.match(html,/id="todoReset"/);
 assert.match(todo,/\$\('todoReset'\)\.addEventListener\('click',deleteEverything\)/);
 assert.match(html,/id="todoRetentionDays"/);
 assert.match(todo,/data-remove/);
});
test('older completed history receives a first-install grace period',()=>{
 const old=[{id:'prior',done:true,completedAt:age(60)}];
 const installed=now;
 assert.equal(policy.prune(old,'7',now,installed).removed.length,0);
 assert.equal(policy.prune(old,'7',now+8*86400000,installed).removed.length,1);
});

test('Notes use a separate last group in both web and Android widget; errors have a fixed toast',()=>{
 const root=path.join(__dirname,'..');
 const todo=fs.readFileSync(path.join(root,'todo-panel.js'),'utf8');
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const css=fs.readFileSync(path.join(root,'app.css'),'utf8');
 const widget=fs.readFileSync(path.join(root,'android/app/src/main/java/ca/runningtab/widget/WidgetData.java'),'utf8');
 const service=fs.readFileSync(path.join(root,'android/app/src/main/java/ca/runningtab/widget/WidgetListService.java'),'utf8');
 assert.match(todo,/if\(t\.kind==='note'\)return 'notes'/);
 assert.match(todo,/\['undated','Undated',null\],\['notes','Notes',null\]/);
 assert.match(widget,/if \("note"\.equals\(r\.optString\("kind"\)\)\) return NOTES/);
 assert.match(widget,/"TOMORROW", "UPCOMING", "UNDATED", "NOTES"/);
 assert.match(service,/WidgetData.TODO_HEADINGS/);
 assert.match(html,/id="mydayErrorToast"/);
 assert.match(css,/\.myday-error-toast\{\s*position:fixed/);
});

test('compact interface removes redundant labels without removing actions',()=>{
 const base=path.join(__dirname,'..');
 const todo=fs.readFileSync(path.join(base,'todo-panel.js'),'utf8');
 const shop=fs.readFileSync(path.join(base,'shopping-panel.js'),'utf8');
 const html=fs.readFileSync(path.join(base,'index.html'),'utf8');
 const css=fs.readFileSync(path.join(base,'app.css'),'utf8');
 assert.match(todo,/const statusTone=!isNote&&/);
 assert.match(todo,/data-reminder-edit/);
 assert.match(todo,/data-calendar/);
 assert.match(todo,/data-edit-note/);
 assert.match(html,/id="myDayNewNote"/);
 assert.match(css,/\.todo-details:not\(\[open\]\) ~ \.task-quick-actions/);
 assert.match(shop,/tagText\?'<div class="shop-tag-summary">/);
 assert.match(shop,/data-shop-edit-tags/);
 assert.doesNotMatch(html,/Tap to see entries|Tap to collapse|No note added yet/);
 assert.match(html,/money-person-chevron/);
 assert.match(html,/data-money-edit="note"/);
 assert.match(html,/id="mydayErrorToast"/);
});
test('widget removes unhelpful counts and default subtitles, while preserving item links',()=>{
 const base=path.join(__dirname,'../android/app/src/main');
 const data=fs.readFileSync(path.join(base,'java/ca/runningtab/widget/WidgetData.java'),'utf8');
 const service=fs.readFileSync(path.join(base,'java/ca/runningtab/widget/WidgetListService.java'),'utf8');
 const layout=fs.readFileSync(path.join(base,'res/layout/widget_running_tab.xml'),'utf8');
 assert.doesNotMatch(layout,/widgetCount/);
 assert.doesNotMatch(data,/"📝 Note · "|"No deadline"|"Any store"/);
 assert.match(service,/setViewVisibility\(R\.id\.rowSubtitle/);
 assert.match(service,/fillIn\.putExtra\(MainActivity\.EXTRA_ITEM_KEY, item\.itemKey\)/);
});

test('note edit and money delete use readable dark-mode colours',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../app.css'),'utf8');
 assert.match(css,/html\[data-theme="dark"\] #todoPanel \.todo-item--note \.note-edit-trigger\{\s*background:#2c4253!important;\s*color:#e5f1f8!important;/);
 assert.match(css,/html\[data-theme="dark"\] \.money-record-actions button\.danger\{background:transparent!important;color:#ffc1c3!important;/);
 assert.doesNotMatch(css,/\.money-record-actions button\.danger\{[^}]*background:#fff!important/);
});

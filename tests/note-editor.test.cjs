const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const N=require('../note-editor.js');
test('note voice shortcuts preserve the quick-note parser and resolve names safely',()=>{
 for(const phrase of ['Edit my "Chin" long note','edit my chin note','edit note called Chin']){
  assert.deepEqual(N.command(phrase),{mode:'edit',title:phrase===phrase.toLowerCase()?'chin':'Chin'});
 }
 assert.deepEqual(N.command('Start a long note about the roof inspection.'),{mode:'new',title:'the roof inspection'});
 assert.equal(N.command('Take a note that the roof leaks'),null);
 const items=[{title:'Chin',kind:'note'},{title:'Chin follow-up',kind:'note'},{title:'Chin',kind:'todo'}];
 assert.deepEqual(N.matchNotes(items,'CHIN'),[items[0]]);
 assert.deepEqual(N.matchNotes([...items,{title:'Chin',kind:'note'}],'Chin').length,2);
 assert.deepEqual(N.matchNotes(items,'missing'),[]);
});
test('only open dated checklist items appear, with a durable path back to the parent',()=>{
 const parent={id:'n',title:'Chin',kind:'note',body:'Old note\n\n• An old bullet',checks:[
  {id:'a',text:'Call physio',due:'2026-12-12',done:false},
  {id:'b',text:'Book dentist',due:'2026-12-16',done:false},
  {id:'c',text:'Read article',due:'',done:false},
  {id:'d',text:'Done item',due:'2026-12-12',done:true},
  {id:'e',text:'Bad date',due:'2026-02-29',done:false}
 ]};
 const base=JSON.stringify(parent), rows=N.projections([parent]);
 assert.deepEqual(rows.map(r=>[r.parent.id,r.check.id,r.title,r.due]),[
  ['n','a','Call physio','2026-12-12'],['n','b','Book dentist','2026-12-16']
 ]);
 assert.equal(JSON.stringify(parent),base);
 assert.deepEqual(N.projections([{...parent,done:true}]),[]);
 assert.deepEqual(N.checks({body:parent.body}),[]);
});
test('existing backup validation and Drive merge retain additive fields',()=>{
 const base={id:'n',title:'Chin',kind:'note',body:'Original prose',dueType:'none',due:'',done:false};
 const updated={...base,checks:[{id:'a',text:'Call physio',due:'2026-12-12',done:false}]};
 const backup=fs.readFileSync(require.resolve('../backup.js'),'utf8');
 const b=vm.runInNewContext(backup.slice(backup.indexOf(' const validMoney'),backup.indexOf(' function readList'))+'\nvalidate;');
 assert.deepEqual(b('todos',JSON.parse(JSON.stringify([updated]))),[updated]);
 const source=fs.readFileSync(require.resolve('../web-drive-sync.js'),'utf8');
 const names=source.slice(source.indexOf(' const NAMES='),source.indexOf('\n',source.indexOf(' const NAMES=')));
 const blank=source.slice(source.indexOf(' const blank='),source.indexOf('\n',source.indexOf(' const blank=')));
 const merge=vm.runInNewContext(source.match(/ const KEYS=.+;/)[0]+'\n'+names+'\n'+blank+'\n'+source.slice(source.indexOf(' function canonical'),source.indexOf(' function readLocal'))+source.slice(source.indexOf(' function merge('),source.indexOf(' // A conflict'))+'\nmerge;');
 const list=todos=>({money:[],todos,shopping:[],stores:[]});
 const out=merge(list([base]),list([base]),list([updated]));
 assert.deepEqual(JSON.parse(JSON.stringify(out.output.todos)),[updated]);
 const other={...updated,title:'Updated title'};
 const subsequent=merge(list([updated]),list([other]),list([updated]));
 assert.deepEqual(JSON.parse(JSON.stringify(subsequent.output.todos)),[other]);
 const conflict=merge(list([base]),list([{...base,body:'Older client edited'}]),list([updated]));
 assert.equal(conflict.conflicts.length,1);
 assert.deepEqual(JSON.parse(JSON.stringify(conflict.conflicts[0].theirs)),updated);
});

test('name lookup excludes archived (completed) notes before exact and partial matching',()=>{
 const archived={id:'a',title:'Chin',kind:'note',done:true};
 const active={id:'b',title:'Chin',kind:'note',done:false};
 const related={id:'c',title:'Chin follow-up',kind:'note',done:false};
 assert.deepEqual(N.matchNotes([archived,active,related],'Chin'),[active]);
 assert.deepEqual(N.matchNotes([archived,related],'Chin'),[related]);
 assert.deepEqual(N.matchNotes([archived],'Chin'),[]);
});

test('generic note voice command opens the active-note picker',()=>{
 assert.deepEqual(N.command('Edit a note.'),{mode:'browse'});
 assert.deepEqual(N.command('Open a note'),{mode:'browse'});
 assert.deepEqual(N.command('Edit my Chin note'),{mode:'edit',title:'Chin'});
 assert.deepEqual(N.activeNotes([{kind:'note',done:true},{kind:'note',done:false},{kind:'todo'}]),[{kind:'note',done:false}]);
});

test('tighten bullet spacing at display only and keep prose paragraph breaks',()=>{
 const body='Intro\n\n• First\n\n• Second\n\n  More detail\n\n• Third\n\nEnd';
 assert.equal(N.compactBullets(body),'Intro\n\n• First\n• Second\n\n  More detail\n• Third\n\nEnd');
 assert.deepEqual(N.splitBullets(body),{body:'Intro\n\nEnd',items:['First','Second\n\nMore detail','Third']});
 assert.deepEqual(N.splitBullets('Keep here\n- Action\nAnother paragraph\n* Second action'),{body:'Keep here\nAnother paragraph',items:['Action','Second action']});
});
test('Bullet inserts a fresh line without modifying earlier text',()=>{
 const add=(text,pos)=>{const x=N.bulletInsertion(text,pos);return [text.slice(0,x.start)+x.text+text.slice(x.end),x.cursor];};
 assert.deepEqual(add('First',2),['First\n- ',8]);
 assert.deepEqual(add('First\nSecond',2),['First\n- \nSecond',8]);
 assert.deepEqual(add('First\n',6),['First\n- ',8]);
 assert.deepEqual(add('\nSecond',0),['- \nSecond',2]);
 assert.deepEqual(add('First\n- ',8),['First\n- ',8]);
});

test('note editor dictation uses explicit checklist cues, even with recognizer punctuation',()=>{
 assert.deepEqual(N.editorSpeech('Checklist, item door levers.'),{mode:'check',items:['door levers']});
 assert.deepEqual(N.editorSpeech('Checklist item door levers, next item hinges. Checklist item deadbolts.'),{mode:'check',items:['door levers','hinges','deadbolts']});
 assert.deepEqual(N.editorSpeech('Add a checkbox blind corner, with cabinet pull'),{mode:'check',items:['blind corner, with cabinet pull']});
 assert.deepEqual(N.editorSpeech('Checklist item'),{mode:'check',items:[]});
 assert.deepEqual(N.editorSpeech('Bullet confirm sizes, next bullet ask supplier.'),{mode:'bullet',items:['confirm sizes','ask supplier']});
 assert.equal(N.editorSpeech('We need a checklist item for door levers'),null);
 assert.equal(N.editorSpeech('Checklist items arrived today'),null);
 assert.equal(N.editorSpeech('Confirm sizes, then ask the supplier.'),null);
});

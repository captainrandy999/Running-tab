const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('const NoteParser=(()=>{');
const end=html.indexOf('\nfunction isShopping(',start);
const parser=new Function(html.slice(start,end)+'\nreturn NoteParser;')();
test('named notes can be created with only a title, without guessing where the body begins',()=>{
 for(const [phrase,title] of [
 ['make a note called 229 chin','229 chin'],
 ['create a note named Roof Inspection','Roof Inspection'],
 ['note titled this is a longer property inspection title','This is a longer property inspection title'],
 ['make a note called Note for Tuesday','Note for Tuesday']]){
  assert.deepEqual(parser.interpret(phrase),{title,body:''});
 }
});
test('explicit title and body delimiters still work',()=>{
 assert.deepEqual(parser.interpret('make a note called Roof Inspection that the shingles need replacing'),{title:'Roof Inspection',body:'the shingles need replacing'});
 assert.deepEqual(parser.interpret('note titled 229 Chin: check the fascia'),{title:'229 Chin',body:'check the fascia'});
});
test('unnamed notes still need content and named notes need a title',()=>{
 assert.ok(parser.interpret('make a note').error);
 assert.ok(parser.interpret('make a note called').error);
 assert.ok(parser.interpret('make a note called '+ 'x'.repeat(301)).error);
 assert.equal(parser.interpret('take a note that the shingles need replacing').body,'the shingles need replacing');
});
test('empty body is allowed by creation and editing forms',()=>{
 const todo=fs.readFileSync(path.join(__dirname,'../todo-panel.js'),'utf8');
 assert.match(html,/\$\('noteBody'\)\.required=false/);
 assert.match(html,/if\(kind==='note'&&body.length>12000\)/);
 assert.doesNotMatch(todo,/current\.kind==='note'&&!merged\.result\.body\.trim/);
 assert.match(html,/if\(kind==='note'\)\{task\.kind='note';task\.body=body;\}/);
});

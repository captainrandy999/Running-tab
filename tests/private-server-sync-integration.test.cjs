const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('latest long-note UI remains wired into the synchronized MyDay build',()=>{
  const index=read('index.html');
  assert.match(index,/long-note\.js\?v=90/);
  assert.match(index,/todo-panel\.js\?v=91/);
  assert.match(index,/private-server-sync\.js\?v=92/);
  const sync=read('private-server-sync.js');
  assert.match(sync,/running-tab-todo-v1/);
  assert.match(sync,/\/api\/sync/);
  assert.match(sync,/myday-server-sync-base-v1/);
});

test('server sync is restricted to the existing private origin',()=>{
  const sync=read('private-server-sync.js');
  assert.match(sync,/location\.hostname!=='harry-server\.tail620f94\.ts\.net'/);
  assert.match(sync,/location\.port!=='8443'/);
  const index=read('index.html');
  assert.match(index,/location\.hostname==='harry-server\.tail620f94\.ts\.net'&&location\.port==='8443'/);
  assert.match(index,/window\.RunningTabWebAuthConfig=\{clientId:''\}/);
  assert.match(index,/web-drive-sync\.js\?v=56/);
});

test('offline app shell includes matching private sync module',()=>{
  const worker=read('service-worker.js');
  assert.match(worker,/private-server-sync\.js\?v=92/);
  assert.match(worker,/myday-private-sync-v92/);
});

test('original v3.16 features remain available in integration branch',()=>{
  const longNote=read('long-note.js');
  const todo=read('todo-panel.js');
  assert.match(longNote,/const LIMIT=12000/);
  assert.match(todo,/data-long-note/);
  assert.match(todo,/autoStart:true/);
});

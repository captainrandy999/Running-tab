const {test}=require('node:test');
const assert=require('node:assert/strict');
const {arrange,reorder}=require('../shopping-panel.js');
const item=(id,more={})=>({id,name:id,done:false,...more});
const ids=list=>list.map(x=>x.id);
test('filtered drag reorders only visible slots and keeps purchased items and tags',()=>{
 const initial=[item('bread',{storeIds:['grocer']}),item('paint'),item('bought',{done:true}),item('milk',{storeIds:['grocer','market']}),item('eggs',{storeIds:['grocer']})];
 const next=reorder(initial,['bread','milk','eggs'],0,2);
 assert.deepEqual(ids(next),['milk','paint','bought','eggs','bread']);
 assert.deepEqual(next[0].storeIds,['grocer','market']);
 assert.equal(next[2],initial[2]);
 assert.equal(initial[0].shopOrder,undefined);
 assert.deepEqual(ids(arrange(JSON.parse(JSON.stringify(next)))),ids(next));
});
test('ranked items keep their order across Drive array changes, new items append',()=>{
 const ordered=reorder([item('a'),item('b'),item('c')],['a','b','c'],2,0);
 assert.deepEqual(ids(arrange([item('new'),...ordered.reverse()])),['c','a','b','new']);
});
test('an invalid or stale drag does not save',()=>{
 const rows=[item('a'),item('b'),item('c')];
 assert.equal(reorder(rows,['b','a'],1,0),null);
 assert.equal(reorder(rows,['a','a'],0,1),null);
 assert.equal(reorder(rows,['a','b'],0,0),null);
 assert.equal(reorder(rows,['a','b'],0,2),null);
});
test('drag targets use resting centres and shift only the rows crossed',()=>{
 const {dropIndex,shiftFor}=require('../shopping-panel.js');
 assert.equal(dropIndex([20,72,135,195],1,111),1);
 assert.equal(dropIndex([20,72,135,195],1,160),2);
 assert.equal(dropIndex([20,72,135,195],1,200),3);
 assert.equal(dropIndex([20,72,135,195],1,18),0);
 assert.deepEqual([0,1,2,3].map(i=>shiftFor(i,1,3,54)),[0,0,-54,-54]);
 assert.deepEqual([0,1,2,3].map(i=>shiftFor(i,3,1,60)),[0,60,60,0]);
});

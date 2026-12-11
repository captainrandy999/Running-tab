/* One master Shopping list. Store tags are filters, not separate copies. */
(()=>{
'use strict';
const rank=item=>Number.isSafeInteger(item.shopOrder)&&item.shopOrder>=0?item.shopOrder:Infinity;
function arrange(items){
 const pending=items.filter(item=>!item.done).sort((a,b)=>{
  const left=rank(a),right=rank(b);
  return left===right?0:left<right?-1:1;
 });
 let i=0;
 return items.map(item=>item.done?item:pending[i++]);
}
function reorder(items,visibleIds,from,to){
 if(from===to||from<0||to<0||from>=visibleIds.length||to>=visibleIds.length)return null;
 const current=arrange(items),visible=new Set(visibleIds);
 if(visible.size!==visibleIds.length)return null;
 const selected=current.filter(item=>!item.done&&visible.has(item.id));
 if(selected.length!==visibleIds.length||selected.some((item,i)=>item.id!==visibleIds[i]))return null;
 selected.splice(to,0,selected.splice(from,1)[0]);
 let selectedIndex=0, position=0;
 return current.map(item=>{
  if(item.done)return item;
  const next=visible.has(item.id)?selected[selectedIndex++]:item;
  const shopOrder=position++;
  return next.shopOrder===shopOrder?next:{...next,shopOrder};
 });
}
if(typeof module==='object'&&module.exports){module.exports={arrange,reorder};return;}
window.MyDayShoppingOrder={arrange};
const $=id=>document.getElementById(id),api=()=>window.MyDayStores;
const KEY='running-tab-shopping-v1';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let rows=[],filter='all',drag=null,openOrder='',ignoreClickUntil=0;
let statusTimer=null;
const status=(message,bad=false)=>{
 const x=$('shopStatus');if(!x)return;
 clearTimeout(statusTimer);statusTimer=null;
 x.textContent=message;x.className=message?'notice'+(bad?' bad':''):'';
 if(bad&&message)window.MyDayErrors?.show('shopping',message);else window.MyDayErrors?.clear('shopping');
 if(message&&!bad)statusTimer=setTimeout(()=>{
  if(x.textContent===message){x.textContent='';x.className='';}
  statusTimer=null;
 },4000);
};
function read(){
 try{const x=JSON.parse(localStorage.getItem(KEY)||'[]');
  return Array.isArray(x)?x.filter(v=>v&&typeof v.id==='string'&&typeof v.name==='string'&&typeof v.done==='boolean'):[];
 }catch(e){status('Unable to read Shopping items.',true);return [];}
}
function save(value){
 try{
  localStorage.setItem(KEY,JSON.stringify(value));
  rows=value;
  window.dispatchEvent(new Event('runningtab:shopping-changed'));
  return true;
 }catch(e){status('Could not save shopping changes.',true);return false;}
}
function matches(item){
 const tags=api().tags(item);
 return filter==='all'||(filter==='anywhere'?!tags.length:tags.includes(filter));
}
function tagSummary(item){
 const ids=api().tags(item),stores=api().read();
 const names=ids.map(id=>stores.find(x=>x.id===id)?.name).filter(Boolean);
 return names.length?'🏷 '+names.join(' · '):'';
}
function itemRow(item,position=0,visible=[]){
 const key=esc(item.id),tagText=tagSummary(item);
 const canMove=!item.done&&visible.length>1, menu=canMove&&openOrder===item.id;
 const handle=canMove?'<button type="button" class="shop-drag-handle" data-shop-grip data-no-page-swipe aria-expanded="'+menu+
  '" aria-label="Reorder '+esc(item.name)+'" title="Drag to reorder or tap to move"><span aria-hidden="true">⠿</span></button>':'';
 const moves=menu?'<div class="shop-order-actions" aria-label="Move '+esc(item.name)+'">'+
  '<button type="button" class="secondary small" data-shop-move="-1"'+(position===0?' disabled':'')+'>Move up</button>'+
  '<button type="button" class="secondary small" data-shop-move="1"'+(position===visible.length-1?' disabled':'')+'>Move down</button></div>':'';
 return '<div class="shop-master-item" data-shop-entry-id="'+key+'">'+
  '<div class="task shop-item shop-item--'+(item.done?'purchased done':'needed')+'">'+
  '<input type="checkbox" data-shop-toggle="'+key+'" '+(item.done?'checked ':'')+
  'aria-label="'+esc(item.done?'Mark '+item.name+' needed again':'Mark '+item.name+' purchased')+'">'+
  '<div class="task-main"><div class="task-name">'+esc(item.name)+'</div>'+
  (tagText?'<div class="shop-tag-summary">'+esc(tagText)+'</div>':'')+'</div>'+
  '<button type="button" class="secondary small" data-shop-edit-tags="'+key+
  '" aria-label="Choose store tags for '+esc(item.name)+'">Tags</button>'+handle+'</div>'+moves+'</div>';
}
function storeTools(store){
 const key=esc(store.id);
 return '<div class="shop-tag-management-row" data-store-id="'+key+'">'+
  '<span>🏷 '+esc(store.name)+'</span>'+
  '<button type="button" class="danger small" data-store-delete="'+key+'">Delete</button></div>';
}
function filterButton(label,value,count){
 return '<button type="button" class="shop-filter-option'+(filter===value?' active':'')+
 '" data-shop-filter="'+esc(value)+'" aria-pressed="'+String(filter===value)+'">'+esc(label)+
 ' <span>'+count+'</span></button>';
}
function render(){
 cancelDrag();
 const stores=api().read();
 if(filter!=='all'&&filter!=='anywhere'&&!stores.some(x=>x.id===filter))filter='all';
 const pending=arrange(rows).filter(x=>!x.done),finished=rows.filter(x=>x.done);
 $('shopCount').textContent=pending.length+' to buy';
 const visible=pending.filter(matches);
 const visibleDone=finished.filter(matches);
 let chips=filterButton('All','all',pending.length);
 const untagged=pending.filter(x=>api().tags(x).length===0).length;
 if(untagged>0||filter==='anywhere')chips+=filterButton('Untagged','anywhere',untagged);
 for(const store of stores){
  const count=pending.filter(x=>api().tags(x).includes(store.id)).length;
  if(count>0||filter===store.id)chips+=filterButton(store.name,store.id,count);
 }
 $('shopFilters').innerHTML=chips;
 $('shopPending').innerHTML=visible.length?visible.map(itemRow).join(''):
  '<p class="task-empty">No unpurchased items in this view.</p>';
 $('shopCompleted').innerHTML=visibleDone.length?visibleDone.map(itemRow).join(''):
  '<p class="info">No purchased items in this view.</p>';
 $('shopDoneCount').textContent='Purchased ('+visibleDone.length+')';
 $('shopPurchasedDetails').hidden=visibleDone.length===0;
 $('shopClearChecked').hidden=finished.length===0;
 $('shopClearChecked').textContent='Clear all purchased ('+finished.length+')';
 $('shopStoreSettings').innerHTML=stores.length?stores.map(storeTools).join(''):
  '<p class="info">No store tags yet. Add one above.</p>';
 window.RunningTabView?.adjust?.();
}
function refresh(){rows=read();render();}
function selectFilter(next){filter=next;openOrder='';render();}
function openStore(id){
 selectFilter(id||'anywhere');
 return [...document.querySelectorAll('#shopFilters [data-shop-filter]')].find(x=>x.dataset.shopFilter===filter)||null;
}
$('shopFilters').addEventListener('click',event=>{
 const b=event.target.closest('[data-shop-filter]');if(b)selectFilter(b.dataset.shopFilter);
});
const list=$('shopPending');
const pendingElements=()=>[...list.querySelectorAll(':scope > [data-shop-entry-id]')];
function focusGrip(id){
 pendingElements().find(el=>el.dataset.shopEntryId===id)?.querySelector('[data-shop-grip]')?.focus({preventScroll:true});
}
function commitMove(ids,from,to){
 if(from===to)return false;
 const current=read(),visible=arrange(current).filter(item=>!item.done&&matches(item)).map(item=>item.id);
 if(visible.length!==ids.length||visible.some((id,i)=>id!==ids[i])){
  rows=current;render();status('The shopping list changed. Try moving the item again.',true);return false;
 }
 const next=reorder(current,ids,from,to);
 if(!next||!save(next))return false;
 status('Moved to position '+(to+1)+' of '+ids.length+'.');
 focusGrip(ids[from]);
 return true;
}
function cancelDrag(){
 if(!drag)return;
 const current=drag;
 drag=null;
 cancelAnimationFrame(current.frame);
 current.source.classList.remove('shop-being-moved');
 current.target?.classList.remove('shop-drop-before','shop-drop-after');
 if(current.grip.hasPointerCapture(current.pointer))current.grip.releasePointerCapture(current.pointer);
}
function previewDrop(){
 if(!drag?.active)return;
 const others=drag.elements.filter(el=>el!==drag.source);
 let to=others.findIndex(el=>{const box=el.getBoundingClientRect();return drag.y<box.top+box.height/2;});
 if(to<0)to=others.length;
 const target=others[to]||others.at(-1),after=to===others.length;
 if(target!==drag.target||after!==drag.after){
  drag.target?.classList.remove('shop-drop-before','shop-drop-after');
  drag.target=target;drag.after=after;
 }
 drag.to=to;
 if(to===drag.from)target?.classList.remove('shop-drop-before','shop-drop-after');
 else target?.classList.add(after?'shop-drop-after':'shop-drop-before');
}
function autoscroll(){
 if(!drag?.active)return;
 const edge=105,bounds=list.getBoundingClientRect();
 const top=drag.y<edge&&bounds.top<edge,bottom=drag.y>innerHeight-edge&&bounds.bottom>innerHeight-edge;
 if(top||bottom){
  const delta=top?-Math.min(15,(edge-drag.y)/5):Math.min(15,(drag.y-innerHeight+edge)/5);
  window.scrollBy(0,delta);previewDrop();
 }
 drag.frame=requestAnimationFrame(autoscroll);
}
list.addEventListener('pointerdown',e=>{
 const grip=e.target.closest('[data-shop-grip]');
 if(!grip||!e.isPrimary||e.button!==0||drag)return;
 const source=grip.closest('[data-shop-entry-id]'),elements=pendingElements(),from=elements.indexOf(source);
 if(from<0||elements.length<2)return;
 drag={pointer:e.pointerId,grip,source,elements,from,to:from,y:e.clientY,startY:e.clientY,active:false};
 grip.setPointerCapture(e.pointerId);
});
list.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.pointer)return;
 drag.y=e.clientY;
 if(!drag.active&&Math.abs(drag.y-drag.startY)>=6){
  drag.active=true;drag.source.classList.add('shop-being-moved');drag.frame=requestAnimationFrame(autoscroll);
 }
 previewDrop();
});
list.addEventListener('pointerup',e=>{
 if(!drag||e.pointerId!==drag.pointer)return;
 const {active,elements,from,to}=drag;
 cancelDrag();
 if(!active)return;
 ignoreClickUntil=Date.now()+350;
 openOrder='';
 commitMove(elements.map(el=>el.dataset.shopEntryId),from,to);
});
list.addEventListener('pointercancel',e=>{if(drag?.pointer===e.pointerId)cancelDrag();});
list.addEventListener('lostpointercapture',e=>{if(drag?.pointer===e.pointerId)cancelDrag();});
list.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&drag){cancelDrag();return;}
 if(!e.target.closest('[data-shop-grip]')||!['ArrowUp','ArrowDown'].includes(e.key))return;
 const ids=pendingElements().map(el=>el.dataset.shopEntryId);
 const from=ids.indexOf(e.target.closest('[data-shop-entry-id]').dataset.shopEntryId);
 e.preventDefault();
 commitMove(ids,from,from+(e.key==='ArrowUp'?-1:1));
});
window.addEventListener('runningtab:view-changed',cancelDrag);
function onItemClick(event){
 const b=event.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-shop-grip')||b.hasAttribute('data-shop-move')){
  if(Date.now()<ignoreClickUntil)return;
  const key=b.closest('[data-shop-entry-id]').dataset.shopEntryId;
  if(b.hasAttribute('data-shop-grip')){
   openOrder=openOrder===key?'':key;render();focusGrip(key);
  }else{
   const ids=pendingElements().map(el=>el.dataset.shopEntryId);
   const from=ids.indexOf(key);
   commitMove(ids,from,from+Number(b.dataset.shopMove));
  }
  return;
 }
 const id=b.dataset.shopEditTags,item=rows.find(x=>x.id===id);
 if(!id||!item)return;
 window.MyDayTagPicker?.open({
  title:'Tags · '+item.name,
  choices:api().read().map(s=>({value:s.id,label:s.name})),
  selected:api().tags(item),
  onToggle:(storeId,on)=>{
   const current=rows.find(x=>x.id===id);if(!current)return false;
   const currentTags=api().tags(current);
   const next=on?[...currentTags,storeId]:currentTags.filter(x=>x!==storeId);
   return save(rows.map(x=>x.id===id?api().setTags(x,next):x));
  },
  onDelete:()=>{
   const current=rows.find(x=>x.id===id);
   if(current&&confirm('Delete '+current.name+'?'))save(rows.filter(x=>x.id!==id));
  }
 });
}
function onItemChange(event){
 const el=event.target;
 const id=el.dataset.shopToggle;
 if(!id)return;
 const item=rows.find(x=>x.id===id);if(!item)return;
 if(el.hasAttribute('data-shop-toggle')){
  const now=new Date().toISOString();
  save(rows.map(x=>x.id===id?{...x,done:el.checked,completedAt:el.checked?now:null,updatedAt:now}:x));
  return;
 }

}
for(const id of ['shopPending','shopCompleted']){
 $(id).addEventListener('click',onItemClick);
 $(id).addEventListener('change',onItemChange);
}
$('shopStoreSettings').addEventListener('click',event=>{
 const b=event.target.closest('[data-store-delete]');
 if(!b)return;
 api().remove(b.dataset.storeDelete);
});
$('shopCreateStore').addEventListener('click',()=>{
 const value=$('shopNewStore').value.trim();
 if(!value||value.length>100){status('Enter a store name.',true);return;}
 const store=api().ensure(value);
 $('shopNewStore').value='';
 render();status(store.name+' tag is available for shopping items.');
});
$('shopClearChecked').addEventListener('click',()=>{
 const n=rows.filter(x=>x.done).length;
 if(n&&confirm('Remove '+n+' purchased shopping items from the master list?'))save(rows.filter(x=>!x.done));
});
$('shopReset').addEventListener('click',()=>{
 if(rows.length&&confirm('Delete every shopping item? Your store tags will be kept.'))save([]);
});
window.RunningTabShopping={selectedStore:()=>filter,openStore,refresh};
window.addEventListener('runningtab:shopping-changed',refresh);
window.addEventListener('runningtab:stores-changed',refresh);
window.addEventListener('storage',e=>{if([KEY,'running-tab-stores-v1'].includes(e.key))refresh();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
refresh();
})();
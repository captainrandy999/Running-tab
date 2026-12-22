/* MyDay view controller: shared entry with swipeable Money, To-Do, Shopping lists. */
(()=>{
'use strict';
const viewport=document.getElementById('viewViewport');
const track=document.getElementById('viewTrack');
const order=['todo','shopping','money'];
const panels=Object.fromEntries(order.map(name=>[name,document.getElementById(name+'Panel')]));
const tabs=[...document.querySelectorAll('.tab-switch')];
if(!viewport||!track||order.some(key=>!panels[key])||tabs.length!==3)return;
const preferencesKey='running-tab-enabled-sections-v1';
const labels={todo:'To-Do',shopping:'Shopping',money:'Money'};
const app=document.getElementById('runningTabApp');
const entry=document.getElementById('entry');
const dock=document.getElementById('sectionDock');
const notesDock=document.getElementById('myDayNotesDock');
const notesToggle=document.getElementById('myDayNotesToggle');
function setNotesExpanded(expanded){
 notesToggle?.setAttribute('aria-expanded',String(expanded));
}
notesToggle?.addEventListener('click',()=>setNotesExpanded(notesToggle.getAttribute('aria-expanded')!=='true'));
const empty=document.getElementById('sectionsOff');
const switches=[...document.querySelectorAll('[data-app-section]')];
function readPreferences(){
 try{return JSON.parse(localStorage.getItem(preferencesKey)||'{}')||{};}catch(e){return {};}
}
let preferences=readPreferences();
let active='todo',scheduled=false,navigationSequence=0;
const isEnabled=name=>order.includes(name)&&preferences[name]!==false;
const enabledOrder=()=>order.filter(isEnabled);
function requireSection(name){
 if(isEnabled(name))return true;
 if(labels[name])window.MyDayErrors?.show('section',labels[name]+' is off. Turn it on in Settings → App sections.');
 return false;
}
function adjust(){
 if(scheduled)return;
 scheduled=true;
 requestAnimationFrame(()=>{
  scheduled=false;
  if(active)viewport.style.height=Math.ceil(panels[active].scrollHeight)+'px';
 });
}
function show(name,opts={}){
 if(name!=null&&!order.includes(name))return;
 const enabled=enabledOrder();
 if(!isEnabled(name))name=isEnabled(active)?active:(enabled[0]||null);
 navigationSequence++;
 active=name;
 const idx=Math.max(0,order.indexOf(name));
 if(app)app.dataset.sectionsCount=String(enabled.length);
 if(entry)entry.hidden=!active;
 if(dock)dock.hidden=enabled.length<2;
 if(empty)empty.hidden=!!active;
 viewport.hidden=!active;
 window.MyDayErrors?.clear('section');
 // The carousel must never retain a hidden horizontal scroll offset.
 // Such an offset combines with the translated track and leaves tabs half-shown.
 viewport.scrollLeft=0;
 track.style.transform='translate3d(-'+(idx*100)+'%,0,0)';
 for(const key of order){
  const selected=key===name;
  panels[key].inert=!selected;
  panels[key].setAttribute('aria-hidden',String(!selected));
 }
 for(const tab of tabs){
  const selected=tab.dataset.view===name;
  tab.hidden=!isEnabled(tab.dataset.view);
  tab.classList.toggle('active',selected);
  tab.setAttribute('aria-selected',String(selected));
  tab.tabIndex=selected?0:-1;
 }
 if(opts.updateUrl!==false){
  history.replaceState(null,'',location.pathname+location.search+(!name||name==='todo'?'':'#'+name));
 }
 adjust();
 window.dispatchEvent(new CustomEvent('runningtab:view-changed',{detail:{view:name}}));
}
// Scroll a docked note inside Notes, without jumping the To-Do page behind it.
function revealNoteRow(row){
 const list=row?.closest('#myDayNotesRows');
 if(!list)return false;
 setNotesExpanded(true);
 const bounds=list.getBoundingClientRect(), rect=row.getBoundingClientRect();
 if(rect.top<bounds.top||rect.height>bounds.height)list.scrollTop+=rect.top-bounds.top;
 else if(rect.bottom>bounds.bottom)list.scrollTop+=rect.bottom-bounds.bottom;
 return true;
}
function measureNotes(){
 if(!notesDock)return;
 const height=notesDock.getBoundingClientRect().height;
 document.documentElement.style.setProperty('--myday-notes-height',Math.ceil(height)+'px');
}
if(notesDock&&'ResizeObserver' in window)new ResizeObserver(measureNotes).observe(notesDock);
else window.addEventListener('resize',measureNotes);
window.addEventListener('runningtab:view-changed',measureNotes);
window.addEventListener('load',measureNotes);
// Android widget rows carry the saved item's identity, not just its tab.
// Reveal its entry after switching tabs; retry briefly if a list is still rendering.
function openItem(name,itemKey){
 if(!order.includes(name))return;
 const key=String(itemKey||'');
 const billId=(name==='todo'&&key.startsWith('money-due:'))?key.slice('money-due:'.length):'';
 if(billId)name='money';
 if(!requireSection(name))return;
 show(name);
 if(!key)return;
 const thisNavigation=navigationSequence;
 const personKey=value=>String(value||'').trim()
  .replace(/\b(cordi|cordy)\b/gi,'Cody').replace(/\s+/g,' ').toLocaleLowerCase();
 let attempts=0;
 const reveal=()=>{
  if(thisNavigation!==navigationSequence)return;
  let item=null;
  if(name==='money'){
   if(billId){
    item=[...document.querySelectorAll('#personList .money-record')].find(el=>el.dataset.moneyId===billId);
    if(item){const group=item.closest('.money-person');if(group)group.open=true;item.open=true;}
   }else{
   item=[...document.querySelectorAll('#personList > details.person')]
    .find(el=>el.dataset.personKey===personKey(key));
   if(item)item.open=true;
   }
  }else if(name==='todo'){
   item=[...document.querySelectorAll('#todoPanel [data-entry-id]')]
    .find(el=>el.dataset.entryId===key)||[...document.querySelectorAll('#myDayNotesRows [data-entry-id]')]
    .find(el=>el.dataset.entryId===key);
   if(item){
    const details=item?.querySelector('details.note-details');
    if(details)details.open=true;
    const later=item?.closest('#todoLater');
    if(later)later.open=true;
    const completedGroup=item?.closest('#completed');
    if(completedGroup)document.querySelector('#todoPanel #doneCount')?.closest('details')?.setAttribute('open','');
   }
  }else{
   if(key.startsWith('store:'))item=window.RunningTabShopping?.openStore(key.slice(6)==='general'?'':key.slice(6));
   if(!key.startsWith('store:'))window.RunningTabShopping?.openStore('all');
   const checkbox=[...document.querySelectorAll('#shoppingPanel input[data-shop-toggle]')]
    .find(el=>el.dataset.shopToggle===key);
   if(checkbox){
    item=checkbox.closest('.shop-item');
    const itemStore=window.MyDayStores?.tags?.(window.MyDayStores?.items?.()?.find(x=>x.id===key))||[];
    if(itemStore.length&&window.RunningTabShopping?.selectedStore?.()!=='all')window.RunningTabShopping?.openStore('all');
    if(item.closest('#shopCompleted'))document.querySelector('#shoppingPanel #shopDoneCount')?.closest('details')?.setAttribute('open','');
   }
  }
  if(!item){if(attempts++<12)setTimeout(reveal,200);return;}
  item.classList.add('widget-jump-highlight');
  adjust();
  // scrollIntoView can also scroll the horizontally clipped carousel, causing
  // a lasting sideways offset. Move the document vertically only instead.
  setTimeout(()=>{
   if(thisNavigation!==navigationSequence||!item.isConnected)return;
   viewport.scrollLeft=0;
   if(revealNoteRow(item))return;
   const rect=item.getBoundingClientRect();
   const visibleHeight=Math.min(rect.height,window.innerHeight);
   const top=window.scrollY+rect.top-(window.innerHeight-visibleHeight)/2;
   window.scrollTo({left:0,top:Math.max(0,top),behavior:'smooth'});
  },320); // Wait for the expanded panel's height transition to settle.
  setTimeout(()=>item.classList.remove('widget-jump-highlight'),4500);
 };
 reveal();
}
tabs.forEach(tab=>{
 tab.addEventListener('click',()=>show(tab.dataset.view));
 tab.addEventListener('keydown',event=>{
  if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
  event.preventDefault();
  const enabled=enabledOrder();
  const idx=enabled.indexOf(active)+(event.key==='ArrowRight'?1:-1);
  if(idx>=0&&idx<enabled.length){
   show(enabled[idx]);
   tabs.find(t=>t.dataset.view===enabled[idx])?.focus();
  }
 });
});
// Swiping store chips is horizontal SCROLL, not a request to switch app sections.
// Also keep active tag sheets, their controls, and future nested scroll areas safe.
let start=null;
function handlesOwnHorizontalGesture(target){
 if(window.MyDayTagPicker?.isOpen?.())return true;
 if(!(target instanceof Element))return false;
 if(target.closest('#shopFilters, #shoppingTagOptions, .myday-tag-sheet, [data-no-page-swipe]'))return true;
 for(let el=target;el&&el!==viewport;el=el.parentElement){
  if(el.scrollWidth>el.clientWidth+3){
   const style=getComputedStyle(el);
   if(['auto','scroll'].includes(style.overflowX))return true;
  }
 }
 return false;
}
viewport.addEventListener('touchstart',event=>{
 if(event.touches.length!==1||handlesOwnHorizontalGesture(event.target)){start=null;return;}
 const touch=event.touches[0];start={x:touch.clientX,y:touch.clientY};
},{passive:true});
viewport.addEventListener('touchcancel',()=>{start=null;},{passive:true});
viewport.addEventListener('touchend',event=>{
 if(!start||event.changedTouches.length!==1||handlesOwnHorizontalGesture(event.target)){start=null;return;}
 const t=event.changedTouches[0],dx=t.clientX-start.x,dy=t.clientY-start.y;
 start=null;
 if(Math.abs(dx)>75&&Math.abs(dx)>Math.abs(dy)*1.5){
  const enabled=enabledOrder();
  const idx=enabled.indexOf(active)+(dx<0?1:-1);
  if(idx>=0&&idx<enabled.length)show(enabled[idx]);
 }
},{passive:true});
if('ResizeObserver' in window){
 const observer=new ResizeObserver(adjust);
 order.forEach(name=>observer.observe(panels[name]));
}else window.addEventListener('resize',adjust);
window.addEventListener('hashchange',()=>{
 const hash=location.hash.slice(1);
 if(hash===''||order.includes(hash))show(hash||'todo',{updateUrl:false});
});
window.addEventListener('load',adjust);
function refreshSwitches(){
 for(const input of switches)input.checked=isEnabled(input.dataset.appSection);
}
function announceSections(){
 window.dispatchEvent(new Event('runningtab:sections-changed'));
}
for(const input of switches)input.addEventListener('change',()=>{
 const next={...preferences,[input.dataset.appSection]:input.checked};
 try{localStorage.setItem(preferencesKey,JSON.stringify(next));}catch(e){
  refreshSwitches();
  window.MyDayErrors?.show('section','Could not save your App sections settings.');
  return;
 }
 preferences=next;
 show(active);
 announceSections();
});
window.addEventListener('storage',event=>{
 if(event.key!==preferencesKey)return;
 preferences=readPreferences();
 refreshSwitches();
 show(active);
 announceSections();
});
window.RunningTabView={show,openItem,adjust,revealNoteRow,isEnabled,requireSection,current:()=>active};
const fromHash=location.hash.slice(1);
refreshSwitches();
show(order.includes(fromHash)?fromHash:'todo',{updateUrl:false});
if(enabledOrder().length!==order.length)announceSections();
})();

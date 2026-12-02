/* Local-only draft/undo records and field-level conflict checks. */
(function(root){
'use strict';
function journal(storage,prefix){
 const memory=new Map();
 const key=id=>prefix+encodeURIComponent(id);
 return {
  get(id){if(memory.has(id))return memory.get(id);try{const raw=storage.getItem(key(id));return raw?JSON.parse(raw):null;}catch(e){return null;}},
  set(id,value){memory.set(id,value);try{storage.setItem(key(id),JSON.stringify(value));return true;}catch(e){return false;}},
  delete(id){memory.set(id,null);try{storage.removeItem(key(id));return true;}catch(e){return false;}}
 };
}
function noteFields(record){return {title:String(record.title??''),body:String(record.body??'')};}
function mergeFields(base,proposed,current){
 const result={...current},conflicts=[];
 for(const key of Object.keys(proposed)){
  if(proposed[key]===base[key])continue;
  if(current[key]!==base[key]&&current[key]!==proposed[key])conflicts.push(key);
  result[key]=proposed[key];
 }
 return {result,conflicts};
}
const api={journal,noteFields,mergeFields};
if(typeof module==='object'&&module.exports)module.exports=api;else root.MyDayReliability=api;
})(typeof window!=='undefined'?window:globalThis);

const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const read=f=>readFileSync(join(__dirname,'..',f),'utf8');
const groups=['urgent','tomorrow','upcoming','undated','notes','later','completed'];
const css=read('app.css');
const android='android/app/src/main/java/ca/runningtab/widget/';
const palette=read(android+'WidgetPalette.java');
const list=read(android+'WidgetListService.java');
const luminance=hex=>{
 const [r,g,b]=hex.match(/../g).map(s=>parseInt(s,16)/255).map(n=>n<=0.04045?n/12.92:((n+0.055)/1.055)**2.4);
 return .2126*r+.7152*g+.0722*b;
};
function ratio(a,b){
 const x=luminance(a),y=luminance(b);
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
test('app heading colours are distinct and readable, and each card uses its section ink',()=>{
 for(const [i,mode] of ['DAY','NIGHT'].entries()){
  const web=groups.map(key=>[...css.matchAll(new RegExp('--todo-heading-'+key+':#([a-f0-9]{6})','g'))][i][1]);
  assert.equal(new Set(web).size,groups.length);
  const backgrounds=i ? ['1b2c39','111b27','112f3b','392944','222429','192e27','38251e'] : ['ffffff','fffefa','f6faf1','fff7ee'];
  for(const bg of backgrounds)for(const ink of web)
   assert.ok(ratio(ink,bg)>=4.5,ink+' on '+bg+' needs at least 4.5:1 contrast');
 }
 for(const group of groups)assert.ok(css.includes('[data-todo-group="'+group+'"]{--todo-card-ink:var(--todo-heading-'+group+')}'));
 assert.doesNotMatch(palette+list,/todoHeadingColor|rowDateHeadingAccent/);
});

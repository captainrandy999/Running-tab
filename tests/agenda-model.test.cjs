const {test}=require('node:test');
const assert=require('node:assert/strict');
const {build,mark,bounds}=require('../agenda-model');
const day='2026-12-09',week=bounds('week',day),month=bounds('month',day);
const task=(id,due,more={})=>({id,due,title:'Same name',dueType:'day',...more});
const local=(s)=>new Date(s).getTime();
const event=(id,s,e,more={})=>({id,title:'Same name',start:local(s),end:local(e),...more});
test('shows overdue and due tasks without exporting them',()=>{
 const x=build([task('late','2026-12-08'),task('today',day),task('future','2026-12-10'),task('done',day,{done:true}),task('note',day,{kind:'note'}),task('month','2026-12',{dueType:'month'})],[],month,day);
 assert.deepEqual(x.overdue.map(t=>t.id),['late']);
 assert.deepEqual(x.byDay[day].map(t=>t.id),['today']);
 assert.equal(x.byDay['2026-12-10'][0].id,'future');
 assert.equal(x.byDay['2026-12-31'][0].monthOnly,true);
});
test('uses tracked identity, not a title or a cancelled draft',()=>{
 const list=[task('linked',day),task('unlinked',day),task('draft',day)];
 const a=event('1',day+'T11:00',day+'T12:00',{link:mark('linked',day)});
 const b=event('2',day+'T14:00',day+'T15:00');
 const r=build(list,[a,a,b],week,day);
 assert.deepEqual(r.byDay[day].map(x=>x.id),['1','2','unlinked','draft']);
});
test('link follows a moved event without merging a new occurrence',()=>{
 const list=[task('series',day),task('series','2026-12-10')];
 const a=event('7','2026-12-11T11:00','2026-12-11T12:00',{link:mark('series',day)});
 const r=build(list,[a],week,day);
 assert.equal(r.byDay[day],undefined);
 assert.equal(r.byDay['2026-12-10'][0].id,'series');
 assert.equal(r.byDay['2026-12-11'][0].id,'7');
});
test('all-day and spanning events land on each covered day, exclusive of end',()=>{
 const a=event('A','2026-12-09T00:00Z','2026-12-11T00:00Z',{allDay:true});
 const b=event('B','2026-12-09T23:00','2026-12-10T00:00');
 const r=build([], [a,b],week,day);
 assert.deepEqual(r.byDay[day].map(x=>x.id),['A','B']);
 assert.deepEqual(r.byDay['2026-12-10'].map(x=>x.id),['A']);
 assert.equal(r.byDay['2026-12-11'],undefined);
});
test('dates use local weeks and December moves into next year',()=>{
 assert.deepEqual(week,['2026-12-06','2026-12-13']);
 assert.deepEqual(month,['2026-12-01','2027-01-01']);
 assert.equal(mark('x','2026-02-31'),'');
});
test('future occurrences stay separate from a matching event',()=>{
 const t=task('repeat',day,{repeat:{type:'weekly',weekday:3}});
 const r=build([t],[event('1',day+'T09:00',day+'T10:00',{link:mark(t.id,day)})],
  month,day,x=>x.due,(x,d)=>require('../repeat').next(x,new Date(d+'T23:59:59')));
 assert.equal(r.byDay[day].length,1);
 assert.equal(r.byDay['2026-12-16'][0].id,'repeat');
});

test('Android import is read-only and limited to MyDay’s main page',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
 const manifest=read('android/app/src/main/AndroidManifest.xml');
 const activity=read('android/app/src/main/java/ca/runningtab/widget/MainActivity.java');
 const workflow=read('.github/workflows/android-widget.yml');
 assert.match(manifest,/android.permission.READ_CALENDAR/);
 assert.doesNotMatch(manifest,/android.permission.WRITE_CALENDAR/);
 assert.match(activity,/if \(!mainFrame \|\| !isTrusted/);
 assert.match(activity,/Collections.singleton\(calendarOrigin\(\)\)/);
 assert.match(workflow,/if: github.ref == 'refs\/heads\/main'/);
 assert.match(workflow,/Signing certificate mismatch/);
});
test('widget calendar tap uses a distinct route and handles cold and warm starts',()=>{
 const fs=require('node:fs');
 const read=file=>fs.readFileSync(require('node:path').join(__dirname,'..',file),'utf8');
 const main=read('android/app/src/main/java/ca/runningtab/widget/MainActivity.java');
 const widget=read('android/app/src/main/java/ca/runningtab/widget/RunningTabWidget.java');
 const layout=read('android/app/src/main/res/layout/widget_running_tab.xml');
 assert.match(layout,/widgetCalendar[\s\S]*Open MyDay calendar/);
 assert.match(widget,/setOnClickPendingIntent\(R.id.widgetCalendar, openCalendarIntent/);
 assert.match(widget,/runningtab:\/\/widget\/calendar\//);
 assert.match(main,/pendingOpenCalendar = !existingPage \|\| !loaded/);
 assert.match(main,/if \(!pendingOpenCalendar\) openWidgetCalendar/);
 assert.match(main,/if \(pendingOpenCalendar\) \{\s*pendingOpenCalendar = false;\s*openWidgetCalendar\(\)/);
 assert.match(main,/RunningTabView\?\.show\('todo'\);window.MyDayAgenda\?\.open\(\)/);
 assert.match(read('agenda-drawer.js'),/window.MyDayAgenda=\{open,close,/);
});

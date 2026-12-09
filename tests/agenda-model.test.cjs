const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const android='android/app/src/main/';
const java=android+'java/ca/runningtab/widget/';
test('widget calendar never opens the app or exposes calendar data to the WebView',()=>{
 const main=read(java+'MainActivity.java');
 const widget=read(java+'RunningTabWidget.java');
 const layout=read(android+'res/layout/widget_running_tab.xml');
 assert.match(layout,/widgetCalendar[\s\S]*Show calendar in widget/);
 assert.match(widget,/setOnClickPendingIntent\(R.id.widgetCalendar, calendarIntent\(context, widgetId, "toggle"\)\)/);
 assert.match(widget,/calendarIntent[\s\S]*?getBroadcast/);
 assert.match(widget,/setPendingIntentTemplate\(R.id.widgetList,\s*calendar \? calendarIntent/);
 assert.doesNotMatch(main,/OPEN_CALENDAR|MyDayCalendarBridge|CalendarContract|DeviceCalendar/);
 assert.doesNotMatch(read('index.html'),/agendaDrawer|agendaHandle|agenda-drawer/);
 assert.doesNotMatch(read('service-worker.js'),/agenda-drawer/);
});
test('widget date tabs and month cells each have in-widget controls',()=>{
 const layout=read(android+'res/layout/widget_running_tab.xml');
 for(const mode of ['Today','Week','Month']) assert.match(layout,new RegExp('widget'+mode));
 const rows=read(java+'WidgetListService.java');
 assert.match(rows,/WidgetAgenda\.load/);
 assert.match(rows,/setOnClickFillInIntent\(cell, new Intent\(\).putExtra\("calendarPickDay"/);
 assert.match(rows,/OVERDUE TASKS/);
});
test('calendar permission is read-only and optional',()=>{
 const manifest=read(android+'AndroidManifest.xml');
 assert.match(manifest,/android.permission.READ_CALENDAR/);
 assert.doesNotMatch(manifest,/android.permission.WRITE_CALENDAR/);
 assert.match(manifest,/WidgetCalendarPermission" android:exported="false"/);
 assert.match(read(java+'DeviceCalendar.java'),/visible = 1/);
 assert.match(read('reminders.js'),/\[MyDay link: /);
 const workflow=read('.github/workflows/android-widget.yml');
 assert.match(workflow,/if: github.ref == 'refs\/heads\/main'/);
 assert.match(workflow,/Signing certificate mismatch/);
});

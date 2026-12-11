const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const android='android/app/src/main/';
const java=android+'java/ca/runningtab/widget/';
test('widget calendar never opens the app; there is no in-app calendar grid',()=>{
 const main=read(java+'MainActivity.java');
 const widget=read(java+'RunningTabWidget.java');
 const layout=read(android+'res/layout/widget_running_tab.xml');
 assert.match(layout,/widgetCalendar[\s\S]*Show calendar in widget/);
 assert.match(widget,/setOnClickPendingIntent\(R.id.widgetCalendar, calendarIntent\(context, widgetId, "toggle"\)\)/);
 assert.match(widget,/calendarIntent[\s\S]*?getBroadcast/);
 assert.match(widget,/setPendingIntentTemplate\(R.id.widgetList,\s*calendar \? calendarIntent/);
 assert.doesNotMatch(main,/OPEN_CALENDAR|MyDayCalendarBridge|CalendarContract/);
 assert.match(main,/WebViewCompat.addWebMessageListener\(web, "MyDayDeviceCalendar"/);
 assert.match(main,/mainFrame && url != null && isTrusted/);
 assert.match(main,/if \(enabled && allowed\)/);
 assert.doesNotMatch(read('index.html'),/agendaDrawer|agendaHandle|agenda-drawer/);
 assert.doesNotMatch(read('service-worker.js'),/agenda-drawer/);
});
test('widget date tabs and month cells each have in-widget controls',()=>{
 const layout=read(android+'res/layout/widget_running_tab.xml');
 for(const mode of ['Today','Week','Month']) assert.match(layout,new RegExp('widget'+mode));
 const rows=read(java+'WidgetListService.java');
 assert.match(rows,/WidgetAgenda\.load/);
 assert.match(rows,/setOnClickFillInIntent\(cell,[^;]*"calendarPickDay"/);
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
test('mic and calendar anchor to opposite sides of the bottom footer on every view',()=>{
 const layout=read(android+'res/layout/widget_running_tab.xml');
 const footer=layout.match(/<FrameLayout android:id="@\+id\/widgetQuickControls"[\s\S]*?<\/FrameLayout>/)?.[0];
 assert.ok(footer && layout.indexOf(footer)>layout.indexOf('id="@+id/widgetList"'));
 assert.match(footer,/widgetMic"[^>]*android:layout_gravity="start\|bottom"/);
 assert.match(footer,/widgetCalendar"[^>]*android:layout_gravity="end\|bottom"/);
 assert.doesNotMatch(footer,/widget(?:Mic|Calendar)"[^>]*android:visibility="gone"/);
 assert.equal((layout.match(/id="@\+id\/widgetCalendar"/g)||[]).length,1);
 assert.doesNotMatch(read(java+'RunningTabWidget.java'),/setViewVisibility\(R.id.widgetMic/);
});
test('Month opens a day inside the widget and Week still shows all seven dates',()=>{
 const widget=read(java+'RunningTabWidget.java');
 const rows=read(java+'WidgetListService.java');
 const monthTap=widget.slice(widget.indexOf('} else if (WidgetAgenda.MONTH.equals(mode) &&'),widget.indexOf('SnapshotStore.setCalendar(context, id'));
 assert.match(monthTap,/selectCalendarDay/);
 assert.match(monthTap,/update\(context, AppWidgetManager/);
 assert.doesNotMatch(monthTap,/WidgetAgenda\.TODAY/);
 assert.match(rows,/if \(selectedDay != null\) \{\s*addDay\(selectedDay, false\)/);
 assert.match(rows,/day\.isBefore\(agenda\.end\); day = day\.plusDays\(1\)\)\s*addDay\(day, true\)/);
 assert.match(rows,/heading \+ " · No items"/);
});

test('month uses a title grid without instructions or an overdue roll-up',()=>{
 const rows=read(java+'WidgetListService.java');
 const month=rows.slice(rows.indexOf('if (WidgetAgenda.MONTH.equals(mode))'),rows.indexOf('} else if (WidgetAgenda.WEEK.equals(mode))'));
 assert.doesNotMatch(month,/addOverdue|Tap a date/);
 assert.match(rows,/entry.title/);
 assert.match(rows,/count - n\) \+ " more"/);
 assert.match(rows,/Integer.toString\(date.getDayOfMonth\(\)\)/);
 const layout=read(android+'res/layout/widget_calendar_week.xml');
 for(let n=0;n<7;n++) for(const part of ['Cell','Date','First','Second','Third']) assert.match(layout,new RegExp('calendar'+part+n));
 const widget=read(java+'RunningTabWidget.java');
 assert.match(widget,/Back to " \+ agenda.label/);
});

test('the bottom switches between calendar and regular tabs and restores branding on exit',()=>{
 const layout=read(android+'res/layout/widget_running_tab.xml');
 const footer=layout.slice(layout.indexOf('id="@+id/widgetQuickControls"'));
 const expected=['Mic','RegularTabs','Todo','Shopping','Money','CalendarTabs','Today','Week','Month','Calendar']
  .map(name=>'widget'+name);
 const ids=[...footer.matchAll(/android:id="@\+id\/(widget\w+)"/g)].map(m=>m[1]);
 assert.deepEqual(ids, expected);
 for(const name of expected) assert.equal(layout.split('id="@+id/'+name+'"').length-1,1);
 for(const name of ['RegularTabs','CalendarTabs']) {
  const row=footer.match(new RegExp('<LinearLayout android:id="@\\+id/widget'+name+'"[^>]*>'))?.[0];
  assert.ok(row);
  assert.match(row,/android:layout_marginStart="46dp" android:layout_marginEnd="46dp"/);
 }
 const widget=read(java+'RunningTabWidget.java');
 for(const name of ['widgetBrand','widgetRegularTabs'])
   assert.match(widget,new RegExp('setViewVisibility\\(R.id.'+name+', calendar \\? View.GONE : View.VISIBLE'));
 assert.match(widget,/setViewVisibility\(R.id.widgetCalendarTabs, calendar \? View.VISIBLE : View.GONE/);
 assert.match(widget,/mode = mode == null \? SnapshotStore.defaultCalendarMode\(context\) : null/);
 const toggle=widget.slice(widget.indexOf('if ("toggle".equals(action))'),widget.indexOf('} else if (WidgetAgenda.isMode(action)'));
 assert.doesNotMatch(toggle,/setTab/);
 assert.match(widget,/String selected = SnapshotStore.tab\(context, widgetId\)/);
});

test('date arrows and period label are directly above the unchanged bottom controls',()=>{
 const layout=read(android+'res/layout/widget_running_tab.xml');
 const dateRow=layout.match(/<LinearLayout android:id="@\+id\/widgetCalendarNavigation"[\s\S]*?<\/LinearLayout>/)?.[0];
 assert.ok(dateRow);
 assert.ok(layout.indexOf('id="@+id/widgetList"')<layout.indexOf(dateRow));
 assert.match(layout.slice(layout.indexOf(dateRow)+dateRow.length),/^\s*<FrameLayout android:id="@\+id\/widgetQuickControls"/);
 for(const id of ['widgetCalendarPrevious','widgetCalendarPeriod','widgetCalendarNext'])
   assert.ok(dateRow.includes('id="@+id/'+id+'"'));
 const widget=read(java+'RunningTabWidget.java');
 assert.match(widget,/setViewVisibility\(R.id.widgetCalendarNavigation, calendar \? View.VISIBLE : View.GONE/);
 assert.match(widget,/setOnClickPendingIntent\(R.id.widgetCalendarPrevious, calendarIntent\(context, widgetId, "previous"\)\)/);
 assert.match(widget,/setOnClickPendingIntent\(R.id.widgetCalendarNext, calendarIntent\(context, widgetId, "next"\)\)/);
});

test('optional week shortcuts stay fixed above the full list and jump to exact rows',()=>{
 const layout=read(android+'res/layout/widget_week_columns.xml');
 assert.equal((layout.match(/android:id="@id\/calendarCell[0-6]"/g)||[]).length,7);
 assert.match(layout,/android:orientation="horizontal"/);
 const widget=read(java+'RunningTabWidget.java');
 assert.match(widget,/WidgetAgenda.WEEK.equals\(mode\) && SnapshotStore.weekColumns\(context\)/);
 assert.match(widget,/sourceMode != null && !mode.equals\(sourceMode\)/);
 const store=read(java+'SnapshotStore.java');
 assert.match(store,/getBoolean\("widget_week_columns", false\)/);
 assert.match(store,/putBoolean\("widget_week_columns", columns\)[\s\S]*?refreshAll\(context\)/);
 const rows=read(java+'WidgetListService.java');
 assert.match(widget,/setScrollPosition\(R.id.widgetList, row\)/);
 assert.match(widget,/week.weekRowFor\(day, firstRow\)/);
 assert.match(widget,/dayIndicators\(day\)/);
 assert.match(widget,/week.start.toString\(\).equals\(intent.getStringExtra\("weekStart"\)\)/);
 const root=read(android+'res/layout/widget_running_tab.xml');
 assert.ok(root.indexOf('widgetWeekShortcuts') < root.indexOf('id="@+id/widgetList"'));
 assert.equal((root.match(/widgetWeekShortcuts/g)||[]).length,1);
 const week=rows.split('} else if (WidgetAgenda.WEEK.equals(mode)) {')[1].split('addOverdue();')[0];
 assert.match(week,/if \(weekColumns\) RunningTabWidget.updateWeekShortcuts/);
 assert.match(week,/for \(LocalDate day = agenda.start/);
});

test('rolling week is independent of the optional jump strip',()=>{
 const store=read(java+'SnapshotStore.java');
 assert.match(store,/getBoolean\("widget_rolling_week", false\)/);
 const widget=read(java+'RunningTabWidget.java');
 assert.match(widget,/rolling && WidgetAgenda.WEEK.equals\(mode\)\) date = null/);
 assert.match(widget,/service.putExtra\("rollingWeek", rollingWeek\)/);
 const rows=read(java+'WidgetListService.java');
 assert.match(rows,/WidgetAgenda.load\(context, mode, WidgetAgenda.widgetDay\(date\), rollingWeek\)/);
 assert.match(read('index.html'),/id="widgetRollingWeek"/);
});

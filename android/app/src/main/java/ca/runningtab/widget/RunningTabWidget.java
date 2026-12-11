package ca.runningtab.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDate;

public class RunningTabWidget extends AppWidgetProvider {
    private static final String SWITCH = "ca.runningtab.widget.SWITCH_TAB";
    private static final String TOGGLE_NIGHT = "ca.runningtab.widget.TOGGLE_NIGHT";
    private static final String CALENDAR = "ca.runningtab.widget.CALENDAR_VIEW";
    private static final int[][] WEEK_SHORTCUT = {
        {R.id.calendarCell0, R.id.calendarFirst0, R.id.calendarDate0, R.id.calendarSecond0},
        {R.id.calendarCell1, R.id.calendarFirst1, R.id.calendarDate1, R.id.calendarSecond1},
        {R.id.calendarCell2, R.id.calendarFirst2, R.id.calendarDate2, R.id.calendarSecond2},
        {R.id.calendarCell3, R.id.calendarFirst3, R.id.calendarDate3, R.id.calendarSecond3},
        {R.id.calendarCell4, R.id.calendarFirst4, R.id.calendarDate4, R.id.calendarSecond4},
        {R.id.calendarCell5, R.id.calendarFirst5, R.id.calendarDate5, R.id.calendarSecond5},
        {R.id.calendarCell6, R.id.calendarFirst6, R.id.calendarDate6, R.id.calendarSecond6}
    };
    private static final int[] CALENDAR_BUTTONS = {R.id.widgetToday, R.id.widgetWeek, R.id.widgetMonth};
    private static final String[] TABS = {
        SnapshotStore.TODO, SnapshotStore.SHOPPING, SnapshotStore.MONEY
    };
    private static final int[] BUTTONS = {R.id.widgetTodo, R.id.widgetShopping, R.id.widgetMoney};

    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) update(context, manager, id);
    }

    @Override public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (CALENDAR.equals(intent.getAction())) {
            int id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
            if (id == AppWidgetManager.INVALID_APPWIDGET_ID) return;
            String mode = SnapshotStore.calendarMode(context, id);
            String date = SnapshotStore.calendarDay(context, id);
            String action = intent.getStringExtra("calendarNavigation");
            boolean rolling = SnapshotStore.rollingWeek(context);
            if ("weekJump".equals(action)) {
                if (!WidgetAgenda.WEEK.equals(mode) || !SnapshotStore.weekColumns(context)) return;
                WidgetAgenda week = new WidgetAgenda(mode, WidgetAgenda.widgetDay(date), LocalDate.now(), rolling);
                int row = intent.getIntExtra("weekRow", -1);
                if (!week.start.toString().equals(intent.getStringExtra("weekStart")) || row < 0) return;
                RemoteViews scroll = new RemoteViews(context.getPackageName(), R.layout.widget_running_tab);
                scroll.setScrollPosition(R.id.widgetList, row);
                AppWidgetManager.getInstance(context).partiallyUpdateAppWidget(id, scroll);
                return;
            }
            if ("toggle".equals(action)) {
                mode = mode == null ? SnapshotStore.defaultCalendarMode(context) : null;
                date = null;
            } else if (WidgetAgenda.isMode(action) && mode != null) {
                mode = action;
                if (WidgetAgenda.TODAY.equals(mode) || rolling && WidgetAgenda.WEEK.equals(mode)) date = null;
            } else if (("previous".equals(action) || "next".equals(action)) && mode != null) {
                LocalDate day = WidgetAgenda.widgetDay(date);
                int delta = "previous".equals(action) ? -1 : 1;
                date = (WidgetAgenda.MONTH.equals(mode) ? day.withDayOfMonth(1).plusMonths(delta)
                      : day.plusDays(WidgetAgenda.WEEK.equals(mode) ? delta * 7 : delta)).toString();
                if (rolling && WidgetAgenda.WEEK.equals(mode) && LocalDate.now().toString().equals(date))
                    date = null;
            } else if (WidgetAgenda.MONTH.equals(mode) && (action == null || "pick".equals(action))) {
                String sourceMode = intent.getStringExtra("calendarPickMode");
                if (sourceMode != null && !mode.equals(sourceMode)) return;
                LocalDate now = LocalDate.now();
                LocalDate day = new WidgetAgenda(mode, WidgetAgenda.widgetDay(date), now)
                        .selectedDay(intent.getStringExtra("calendarPickDay"));
                if (day == null) return;
                String previous = SnapshotStore.calendarSelection(context, id);
                SnapshotStore.selectCalendarDay(context, id,
                        day.toString().equals(previous) ? null : day.toString());
                update(context, AppWidgetManager.getInstance(context), id);
                return;
            } else return;
            SnapshotStore.setCalendar(context, id, mode, date);
            update(context, AppWidgetManager.getInstance(context), id);
        } else if (TOGGLE_NIGHT.equals(intent.getAction())) {
            int id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,
                    AppWidgetManager.INVALID_APPWIDGET_ID);
            if (id != AppWidgetManager.INVALID_APPWIDGET_ID) {
                SnapshotStore.toggleDark(context, id);
                update(context, AppWidgetManager.getInstance(context), id);
            }
        } else if (SWITCH.equals(intent.getAction())) {
            int id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
            String tab = intent.getStringExtra("tab");
            if (id != AppWidgetManager.INVALID_APPWIDGET_ID
                    && (SnapshotStore.MONEY.equals(tab) || SnapshotStore.TODO.equals(tab) || SnapshotStore.SHOPPING.equals(tab))) {
                SnapshotStore.setTab(context, id, tab);
                update(context, AppWidgetManager.getInstance(context), id);
            }
        }
    }

    @Override public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager,
                                                      int widgetId, android.os.Bundle options) {
        update(context, manager, widgetId);
    }

    @Override public void onDeleted(Context context, int[] ids) {
        for (int id : ids) SnapshotStore.forgetTab(context, id);
    }

    static void refreshAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, RunningTabWidget.class));
        for (int id : ids) update(context, manager, id);
    }

    private static PendingIntent toggleThemeIntent(Context context, int widgetId) {
        Intent intent = new Intent(context, RunningTabWidget.class);
        intent.setAction(TOGGLE_NIGHT);
        intent.setData(Uri.parse("runningtab://widget/night/" + widgetId));
        intent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        return PendingIntent.getBroadcast(context, widgetId * 10 + 7, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent switchIntent(Context context, int widgetId, int index) {
        Intent i = new Intent(context, RunningTabWidget.class);
        i.setAction(SWITCH);
        i.setData(Uri.parse("runningtab://widget/tab/" + widgetId + "/" + index));
        i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        i.putExtra("tab", TABS[index]);
        return PendingIntent.getBroadcast(context, widgetId * 10 + index, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent activityIntent(Context context, int widgetId, String tab,
                                                boolean dictate, boolean collectionTemplate) {
        Intent i = new Intent(context, MainActivity.class);
        i.setAction("ca.runningtab.widget.OPEN");
        i.setData(Uri.parse("runningtab://widget/open/" + widgetId + "/" + tab + "/" + dictate));
        i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        i.putExtra(MainActivity.EXTRA_SECTION, tab);
        if (dictate) i.putExtra(MainActivity.EXTRA_DICTATE, true);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT
                | (collectionTemplate ? PendingIntent.FLAG_MUTABLE : PendingIntent.FLAG_IMMUTABLE);
        return PendingIntent.getActivity(context, widgetId * 10 + (dictate ? 9 : 8), i, flags);
    }

    // Generic app entry is distinct from a list row or dictation shortcut.
    private static PendingIntent openAppIntent(Context context, int widgetId) {
        Intent i = new Intent(context, MainActivity.class);
        i.setAction("ca.runningtab.widget.OPEN_APP");
        i.setData(Uri.parse("runningtab://widget/app/" + widgetId));
        i.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        i.putExtra(MainActivity.EXTRA_SECTION, SnapshotStore.TODO);
        return PendingIntent.getActivity(context, widgetId * 10 + 6, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent calendarIntent(Context context, int widgetId, String action) {
        Intent i = new Intent(context, RunningTabWidget.class).setAction(CALENDAR);
        i.setData(Uri.parse("runningtab://widget/agenda/" + widgetId + "/" + action));
        i.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        i.putExtra("calendarNavigation", action);
        int flags = "pick".equals(action) ? PendingIntent.FLAG_MUTABLE : PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(context, widgetId, i, PendingIntent.FLAG_UPDATE_CURRENT | flags);
    }

    private static PendingIntent permissionIntent(Context context, int widgetId) {
        Intent intent = new Intent(context, WidgetCalendarPermission.class);
        return PendingIntent.getActivity(context, widgetId, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    // The factory owns the list row order. Use that exact order for each shortcut.
    static void updateWeekShortcuts(Context context, int widgetId, WidgetAgenda populated, int firstRow) {
        if (widgetId < 0 || !WidgetAgenda.WEEK.equals(SnapshotStore.calendarMode(context, widgetId))
                || !SnapshotStore.weekColumns(context)) return;
        WidgetAgenda current = new WidgetAgenda(WidgetAgenda.WEEK,
                WidgetAgenda.widgetDay(SnapshotStore.calendarDay(context, widgetId)), LocalDate.now(), SnapshotStore.rollingWeek(context));
        if (!current.start.equals(populated.start)) return;
        RemoteViews header = new RemoteViews(context.getPackageName(), R.layout.widget_running_tab);
        paintWeekShortcuts(context, header, widgetId, populated, SnapshotStore.palette(context, widgetId), firstRow);
        long token = android.os.Binder.clearCallingIdentity();
        try {
            AppWidgetManager.getInstance(context).partiallyUpdateAppWidget(widgetId, header);
        } finally {
            android.os.Binder.restoreCallingIdentity(token);
        }
    }

    private static void paintWeekShortcuts(Context context, RemoteViews view, int widgetId,
                                          WidgetAgenda week, WidgetPalette palette, int firstRow) {
        for (int i = 0; i < WEEK_SHORTCUT.length; i++) {
            int[] ids = WEEK_SHORTCUT[i];
            LocalDate day = week.start.plusDays(i);
            boolean today = week.today.equals(day);
            int ink = today ? palette.activeText : palette.text;
            view.setInt(ids[0], "setBackgroundResource", today ? palette.active : palette.idle);
            view.setTextViewText(ids[1], day.getDayOfWeek().getDisplayName(
                    java.time.format.TextStyle.SHORT, java.util.Locale.getDefault()));
            view.setTextViewText(ids[2], Integer.toString(day.getDayOfMonth()));
            String marks = week.dayIndicators(day);
            view.setTextViewText(ids[3], marks);
            for (int n = 1; n < ids.length; n++) view.setTextColor(ids[n], ink);
            view.setContentDescription(ids[0], "Jump to " + week.heading(day)
                    + (marks.contains("●") ? ", calendar events" : "")
                    + (marks.contains("✓") ? ", due tasks" : ""));
            if (firstRow < 0) continue;
            Intent jump = new Intent(context, RunningTabWidget.class).setAction(CALENDAR)
                    .setData(Uri.parse("runningtab://widget/week-jump/" + widgetId + "/" + day));
            jump.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
            jump.putExtra("calendarNavigation", "weekJump");
            jump.putExtra("weekStart", week.start.toString());
            jump.putExtra("weekRow", week.weekRowFor(day, firstRow));
            view.setOnClickPendingIntent(ids[0], PendingIntent.getBroadcast(context, widgetId, jump,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        }
    }

    static void update(Context context, AppWidgetManager manager, int widgetId) {
        String selected = SnapshotStore.tab(context, widgetId);
        String mode = SnapshotStore.calendarMode(context, widgetId);
        boolean calendar = mode != null;
        boolean rollingWeek = WidgetAgenda.WEEK.equals(mode) && SnapshotStore.rollingWeek(context);
        boolean weekColumns = WidgetAgenda.WEEK.equals(mode) && SnapshotStore.weekColumns(context);
        String picked = WidgetAgenda.MONTH.equals(mode) ? SnapshotStore.calendarSelection(context, widgetId) : null;
        String storedDate = calendar ? SnapshotStore.calendarDay(context, widgetId) : null;
        LocalDate date = WidgetAgenda.widgetDay(storedDate);
        WidgetPalette palette = SnapshotStore.palette(context, widgetId);
        boolean dark = palette.dark;
        boolean override = SnapshotStore.paletteOverridden(context, widgetId);
        RemoteViews view = new RemoteViews(context.getPackageName(), R.layout.widget_running_tab);
        int text = palette.text;
        int muted = palette.muted;
        int secondary = palette.secondary;
        int idleBackground = palette.idle;
        int activeBackground = palette.active;
        view.setInt(R.id.widgetRoot, "setBackgroundResource", palette.panel);
        view.setTextColor(R.id.widgetTitle, text);
        view.setTextColor(R.id.widgetMic, text);
        view.setInt(R.id.widgetMic, "setBackgroundResource", idleBackground);
        view.setTextViewText(R.id.widgetTheme, override ? "↺" : dark ? "☀" : "☾");
        view.setTextColor(R.id.widgetTheme, text);
        view.setInt(R.id.widgetTheme, "setBackgroundResource", idleBackground);
        view.setContentDescription(R.id.widgetTheme,
                override ? "Follow the MyDay app theme" : dark ? "Use daytime mode for this widget" : "Use night mode for this widget");
        view.setInt(R.id.widgetCalendar, "setBackgroundResource", calendar ? activeBackground : idleBackground);
        view.setImageViewResource(R.id.widgetCalendar, (calendar ? palette.usesLightActiveInk() : dark) ? R.drawable.widget_calendar_dark : R.drawable.widget_calendar);
        view.setOnClickPendingIntent(R.id.widgetCalendar, calendarIntent(context, widgetId, "toggle"));
        view.setContentDescription(R.id.widgetCalendar, calendar ? "Return to MyDay lists" : "Show calendar in widget");
        view.setViewVisibility(R.id.widgetRegularTabs, calendar ? View.GONE : View.VISIBLE);
        view.setViewVisibility(R.id.widgetBrand, calendar ? View.GONE : View.VISIBLE);
        view.setViewVisibility(R.id.widgetCalendarTabs, calendar ? View.VISIBLE : View.GONE);
        view.setViewVisibility(R.id.widgetCalendarNavigation, calendar ? View.VISIBLE : View.GONE);
        view.setViewVisibility(R.id.widgetCalendarAccess,
                calendar && !DeviceCalendar.allowed(context) ? View.VISIBLE : View.GONE);
        view.setViewVisibility(R.id.widgetWeekShortcuts, weekColumns ? View.VISIBLE : View.GONE);
        if (weekColumns)
            paintWeekShortcuts(context, view, widgetId,
                    new WidgetAgenda(mode, date, LocalDate.now(), rollingWeek), palette, -1);
        if (calendar) {
            view.setTextColor(R.id.widgetCalendarPeriod, text);
            WidgetAgenda agenda = new WidgetAgenda(mode, date, LocalDate.now(), rollingWeek);
            LocalDate dayPreview = WidgetAgenda.MONTH.equals(mode) ? agenda.selectedDay(picked) : null;
            view.setTextViewText(R.id.widgetCalendarPeriod, dayPreview == null
                    ? agenda.label(mode) : "‹  " + WidgetAgenda.dayLabel(dayPreview) + "  ·  Month");
            view.setContentDescription(R.id.widgetCalendarPeriod,
                    dayPreview == null ? agenda.label(mode) : "Back to " + agenda.label(mode));
            view.setOnClickPendingIntent(R.id.widgetCalendarPeriod, dayPreview == null
                    ? null : calendarIntent(context, widgetId, WidgetAgenda.MONTH));
            view.setTextColor(R.id.widgetCalendarAccess, text);
            view.setInt(R.id.widgetCalendarAccess, "setBackgroundResource", idleBackground);
            view.setOnClickPendingIntent(R.id.widgetCalendarAccess, permissionIntent(context, widgetId));
            view.setTextColor(R.id.widgetCalendarPrevious, text);
            view.setTextColor(R.id.widgetCalendarNext, text);
            view.setOnClickPendingIntent(R.id.widgetCalendarPrevious, calendarIntent(context, widgetId, "previous"));
            view.setOnClickPendingIntent(R.id.widgetCalendarNext, calendarIntent(context, widgetId, "next"));
            for (int n = 0; n < CALENDAR_BUTTONS.length; n++) {
                String tab = WidgetAgenda.MODES[n];
                boolean active = tab.equals(mode);
                view.setInt(CALENDAR_BUTTONS[n], "setBackgroundResource", active ? activeBackground : idleBackground);
                view.setTextColor(CALENDAR_BUTTONS[n], active ? palette.activeText : secondary);
                view.setOnClickPendingIntent(CALENDAR_BUTTONS[n], calendarIntent(context, widgetId, tab));
            }
        }
        view.setOnClickPendingIntent(R.id.widgetTheme, toggleThemeIntent(context, widgetId));

        view.setTextColor(R.id.widgetEmpty, muted);
        view.setTextColor(R.id.widgetOwed,
                dark ? Color.rgb(98, 232, 182) : Color.rgb(10, 118, 95));
        view.setTextColor(R.id.widgetIOwe,
                dark ? Color.rgb(255, 157, 170) : Color.rgb(163, 59, 67));
        for (int n = 0; n < BUTTONS.length; n++) {
            boolean active = TABS[n].equals(selected);
            view.setInt(BUTTONS[n], "setBackgroundResource",
                    active ? activeBackground : idleBackground);
            view.setTextColor(BUTTONS[n], active ? palette.activeText : secondary);
            view.setOnClickPendingIntent(BUTTONS[n], switchIntent(context, widgetId, n));
        }
        view.setOnClickPendingIntent(R.id.widgetMic, activityIntent(context, widgetId, selected, true, false));
        view.setOnClickPendingIntent(R.id.widgetOpenApp, openAppIntent(context, widgetId));
        view.setOnClickPendingIntent(R.id.widgetTitle, openAppIntent(context, widgetId));

        WidgetData.Summary money = WidgetData.moneySummary(context);
        view.setViewVisibility(R.id.widgetTotals,
                !calendar && SnapshotStore.MONEY.equals(selected) ? View.VISIBLE : View.GONE);
        view.setTextViewText(R.id.widgetOwed, "Owed to you\n" + WidgetData.dollars(money.owedToMe));
        view.setTextViewText(R.id.widgetIOwe, "You owe\n" + WidgetData.dollars(money.iOwe));
        view.setTextViewText(R.id.widgetEmpty,
                calendar ? "No events or tasks" : "No " + (SnapshotStore.MONEY.equals(selected) ? "money entries"
                    : SnapshotStore.TODO.equals(selected) ? "reminders" : "shopping items") + " yet");

        Intent service = new Intent(context, WidgetListService.class);
        service.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        service.putExtra("tab", selected);
        service.putExtra("palette", palette.id);
        if (calendar) {
            service.putExtra("mode", mode);
            service.putExtra("date", storedDate);
            service.putExtra("picked", picked);
            service.putExtra("weekColumns", weekColumns);
            service.putExtra("rollingWeek", rollingWeek);
            service.putExtra("weekWidgetId", widgetId);
        }
        String route = calendar ? mode + "/" + date : selected;
        service.setData(Uri.parse("runningtab://widget/list/" + widgetId + "/" + route + (weekColumns ? "/columns" : "") + (rollingWeek ? "/rolling" : "")
                + "/" + palette.id + (picked == null ? "" : "/" + picked)));
        view.setRemoteAdapter(R.id.widgetList, service);
        view.setEmptyView(R.id.widgetList, R.id.widgetEmpty);
        view.setPendingIntentTemplate(R.id.widgetList,
                calendar ? calendarIntent(context, widgetId, "pick")
                         : activityIntent(context, widgetId, selected, false, true));
        manager.updateAppWidget(widgetId, view);
        manager.notifyAppWidgetViewDataChanged(widgetId, R.id.widgetList);
    }
}

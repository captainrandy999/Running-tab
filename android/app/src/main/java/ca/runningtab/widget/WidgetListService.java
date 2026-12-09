package ca.runningtab.widget;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.List;
import java.time.LocalDate;
import android.util.TypedValue;
import android.view.View;

public class WidgetListService extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent intent) {
        String mode = intent.getStringExtra("mode");
        if (WidgetAgenda.isMode(mode)) return new CalendarRows(getApplicationContext(),
                intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID), mode,
                intent.getStringExtra("date"), intent.getBooleanExtra("dark", false));
        return new Rows(getApplicationContext(), intent.getStringExtra("tab"), intent.getBooleanExtra("dark", false));
    }

    private static final class CalendarRows implements RemoteViewsFactory {
        private static final int[] CELLS = {R.id.calendarCell0, R.id.calendarCell1, R.id.calendarCell2,
            R.id.calendarCell3, R.id.calendarCell4, R.id.calendarCell5, R.id.calendarCell6};
        private final Context context;
        private final String mode, date;
        private final int widgetId;
        private final boolean dark;
        private final List<CalendarRow> items = new ArrayList<>();

        private static final class CalendarRow {
            final String title, detail, heading;
            final LocalDate week;
            CalendarRow(String title, String detail, String heading, LocalDate week) {
                this.title = title; this.detail = detail; this.heading = heading; this.week = week;
            }
        }

        private WidgetAgenda agenda;
        private LocalDate selectedDay;
        CalendarRows(Context context, int widgetId, String mode, String date, boolean dark) {
            this.context = context; this.widgetId = widgetId; this.mode = mode; this.date = date; this.dark = dark;
        }

        @Override public void onCreate() {}
        @Override public void onDataSetChanged() {
            agenda = WidgetAgenda.load(context, mode, WidgetAgenda.widgetDay(date));
            items.clear();
            if ("error".equals(agenda.status))
                items.add(new CalendarRow("Calendar events unavailable", "Try switching views to refresh", "", null));
            if ("limited".equals(agenda.status))
                items.add(new CalendarRow("Some calendar events aren’t shown", "Switch to a shorter date range", "", null));
            if (WidgetAgenda.MONTH.equals(mode)) {
                selectedDay = agenda.selectedDay(SnapshotStore.monthSelection(context, widgetId));
                items.add(new CalendarRow("weekdays", "", "", null));
                for (LocalDate w = agenda.start.minusDays(agenda.start.getDayOfWeek().getValue() % 7);
                     w.isBefore(agenda.end); w = w.plusDays(7))
                    items.add(new CalendarRow("", "", "", w));
                if (selectedDay != null) addDay(selectedDay, true);
                else items.add(new CalendarRow("Tap a date to see its events and tasks", "", "", null));
                addOverdue();
            } else if (WidgetAgenda.WEEK.equals(mode)) {
                for (LocalDate day = agenda.start; day.isBefore(agenda.end); day = day.plusDays(1))
                    addDay(day, true);
                addOverdue();
            } else {
                addOverdue();
                addDay(agenda.start, false);
            }
        }

        private void addDay(LocalDate day, boolean dated) {
            List<WidgetAgenda.Entry> entries = agenda.entries(day);
            String heading = dated ? agenda.heading(day) : "";
            if (entries.isEmpty()) {
                if (dated) items.add(new CalendarRow("", "", heading + " · No items", null));
                else items.add(new CalendarRow("Nothing scheduled", "No events or tasks for this day", "", null));
                return;
            }
            for (WidgetAgenda.Entry e : entries) {
                items.add(new CalendarRow(e.title, e.detail, heading, null));
                heading = "";
            }
        }

        private void addOverdue() {
            boolean first = true;
            for (WidgetAgenda.Entry e : agenda.overdue) {
                items.add(new CalendarRow(e.title, WidgetAgenda.dayLabel(e.date),
                        first ? "OVERDUE TASKS" : "", null));
                first = false;
            }
        }

        @Override public void onDestroy() { items.clear(); }
        @Override public int getCount() { return items.size(); }
        @Override public RemoteViews getViewAt(int position) {
            if (position < 0 || position >= items.size()) return null;
            CalendarRow item = items.get(position);
            if (item.week != null || "weekdays".equals(item.title) && item.detail.isEmpty())
                return grid(item.week);
            RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_row);
            row.setViewVisibility(R.id.rowDateHeading, item.heading.isEmpty()
                    ? android.view.View.GONE : android.view.View.VISIBLE);
            int head = "OVERDUE TASKS".equals(item.heading)
                    ? (dark ? 0xfff0d19a : 0xff885b19)
                    : (dark ? 0xffb4ddfa : 0xff2d6489);
            row.setTextViewText(R.id.rowDateHeadingText, item.heading);
            row.setTextViewTextSize(R.id.rowDateHeadingText, TypedValue.COMPLEX_UNIT_SP, 12f);
            row.setViewVisibility(R.id.rowRoot, item.title.isEmpty() ? View.GONE : View.VISIBLE);
            row.setViewVisibility(R.id.rowSubtitle, item.detail.isEmpty() ? View.GONE : View.VISIBLE);
            row.setTextColor(R.id.rowDateHeadingText, head);
            row.setInt(R.id.rowDateHeadingLine, "setBackgroundColor", (head & 0xffffff) | 0x66000000);
            row.setInt(R.id.rowRoot, "setBackgroundResource", idle());
            row.setTextColor(R.id.rowTitle, dark ? 0xffedf4fa : 0xff203348);
            row.setTextColor(R.id.rowSubtitle, dark ? 0xffa9bccf : 0xff536c7d);
            row.setTextViewText(R.id.rowTitle, item.title);
            row.setTextViewText(R.id.rowSubtitle, item.detail);
            return row;
        }

        private int idle() { return dark ? R.drawable.widget_tab_dark_idle : R.drawable.widget_tab_idle; }

        private RemoteViews grid(LocalDate first) {
            RemoteViews view = new RemoteViews(context.getPackageName(), R.layout.widget_calendar_week);
            for (int i = 0; i < CELLS.length; i++) {
                int cell = CELLS[i];
                view.setTextColor(cell, dark ? 0xffedf4fa : 0xff203348);
                if (first == null) {
                    view.setTextViewText(cell, new String[]{"Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"}[i]);
                    continue;
                }
                LocalDate date = first.plusDays(i);
                if (date.isBefore(agenda.start) || !date.isBefore(agenda.end)) continue;
                int count = agenda.entries(date).size();
                boolean today = date.equals(agenda.today);
                view.setTextViewText(cell, date.getDayOfMonth() + (count == 0 ? "" : " •"));
                boolean selected = date.equals(selectedDay);
                view.setContentDescription(cell, agenda.heading(date) + ", " + count + " scheduled"
                        + (selected ? ", selected. Tap to close day preview" : ""));
                view.setInt(cell, "setBackgroundResource", selected
                        ? (dark ? R.drawable.widget_tab_dark_active : R.drawable.widget_tab_active) : idle());
                if (selected) view.setTextColor(cell, 0xffffffff);
                else if (today) view.setTextColor(cell, dark ? 0xffa0d8ff : 0xff1b6598);
                view.setOnClickFillInIntent(cell, new Intent().putExtra("calendarPickDay", date.toString()));
            }
            return view;
        }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 2; }
        @Override public long getItemId(int position) { return position; }
        @Override public boolean hasStableIds() { return false; }
    }

    private static final class Rows implements RemoteViewsFactory {
        private final Context context;
        private final String tab;
        private final boolean dark;
        private List<WidgetData.Row> items = new ArrayList<>();

        Rows(Context context, String tab, boolean dark) {
            this.context = context;
            this.tab = tab == null ? SnapshotStore.MONEY : tab;
            this.dark = dark;
        }
        @Override public void onCreate() { onDataSetChanged(); }
        @Override public void onDataSetChanged() { items = WidgetData.rows(context, tab); }
        @Override public void onDestroy() { items.clear(); }
        @Override public int getCount() { return items.size(); }
        @Override public RemoteViews getViewAt(int position) {
            if (position < 0 || position >= items.size()) return null;
            WidgetData.Row item = items.get(position);
            RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_row);
            row.setViewVisibility(R.id.rowDateHeading, item.dateGroup >= 0 ? android.view.View.VISIBLE : android.view.View.GONE);
            if (item.dateGroup >= 0) {
                String[] headings = {"TODAY & OVERDUE", "UPCOMING", "UNDATED", "NOTES"};
                int[] colors = dark ? new int[]{0xfff0d19a, 0xffb4ddfa, 0xffaebdca, 0xffe8d8fa}
                        : new int[]{0xff885b19, 0xff2d6489, 0xff607386, 0xff67508a};
                int color = colors[item.dateGroup];
                row.setTextViewText(R.id.rowDateHeadingText, headings[item.dateGroup]);
                row.setTextColor(R.id.rowDateHeadingText, color);
                row.setInt(R.id.rowDateHeadingLine, "setBackgroundColor", (color & 0x00ffffff) | 0x66000000);
            }
            row.setInt(R.id.rowRoot, "setBackgroundResource",
                    dark ? R.drawable.widget_tab_dark_idle : R.drawable.widget_tab_idle);
            row.setTextColor(R.id.rowTitle, dark
                    ? android.graphics.Color.rgb(237, 244, 250)
                    : android.graphics.Color.rgb(32, 51, 72));
            row.setTextColor(R.id.rowSubtitle, dark
                    ? android.graphics.Color.rgb(169, 188, 207)
                    : android.graphics.Color.rgb(83, 108, 125));
            row.setTextViewText(R.id.rowTitle, item.title);
            row.setTextViewText(R.id.rowSubtitle, item.subtitle);
            row.setViewVisibility(R.id.rowSubtitle, item.subtitle == null || item.subtitle.trim().isEmpty()
                    ? android.view.View.GONE : android.view.View.VISIBLE);
            Intent fillIn = new Intent();
            fillIn.putExtra(MainActivity.EXTRA_SECTION, tab);
            fillIn.putExtra(MainActivity.EXTRA_ITEM_KEY, item.itemKey);
            row.setOnClickFillInIntent(R.id.rowRoot, fillIn);
            return row;
        }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int position) { return position; }
        @Override public boolean hasStableIds() { return false; }
    }
}

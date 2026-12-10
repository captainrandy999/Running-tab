package ca.runningtab.widget;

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
        WidgetPalette palette = WidgetPalette.resolve(intent.getStringExtra("palette"), intent.getBooleanExtra("dark", false));
        if (WidgetAgenda.isMode(mode)) return new CalendarRows(getApplicationContext(),
                mode, intent.getStringExtra("date"), intent.getStringExtra("picked"), palette,
                intent.getBooleanExtra("weekColumns", false));
        return new Rows(getApplicationContext(), intent.getStringExtra("tab"), palette);
    }

    private static final class CalendarRows implements RemoteViewsFactory {
        private static final int[] CELLS = {R.id.calendarCell0, R.id.calendarCell1, R.id.calendarCell2,
            R.id.calendarCell3, R.id.calendarCell4, R.id.calendarCell5, R.id.calendarCell6};
        private static final int[] DATES = {R.id.calendarDate0, R.id.calendarDate1, R.id.calendarDate2, R.id.calendarDate3, R.id.calendarDate4, R.id.calendarDate5, R.id.calendarDate6};
        private static final int[] CHIPS = {R.id.calendarChips0, R.id.calendarChips1, R.id.calendarChips2, R.id.calendarChips3, R.id.calendarChips4, R.id.calendarChips5, R.id.calendarChips6};
        private static final int[][] TITLES = {
            {R.id.calendarFirst0, R.id.calendarFirst1, R.id.calendarFirst2, R.id.calendarFirst3, R.id.calendarFirst4, R.id.calendarFirst5, R.id.calendarFirst6},
            {R.id.calendarSecond0, R.id.calendarSecond1, R.id.calendarSecond2, R.id.calendarSecond3, R.id.calendarSecond4, R.id.calendarSecond5, R.id.calendarSecond6},
            {R.id.calendarThird0, R.id.calendarThird1, R.id.calendarThird2, R.id.calendarThird3, R.id.calendarThird4, R.id.calendarThird5, R.id.calendarThird6}};
        private final Context context;
        private final String mode, date, picked;
        private final boolean weekColumns;
        private final boolean dark;
        private final WidgetPalette palette;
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
        CalendarRows(Context context, String mode, String date, String picked, WidgetPalette palette, boolean weekColumns) {
            this.context = context; this.mode = mode; this.date = date; this.picked = picked; this.weekColumns = weekColumns; this.palette = palette; this.dark = palette.dark;
        }

        @Override public void onCreate() {}
        @Override public void onDataSetChanged() {
            agenda = WidgetAgenda.load(context, mode, WidgetAgenda.widgetDay(date));
            items.clear();
            if (weekColumns) items.add(new CalendarRow("", "", "", agenda.start));
            if ("error".equals(agenda.status))
                items.add(new CalendarRow("Calendar events unavailable", "", "", null));
            if ("limited".equals(agenda.status))
                items.add(new CalendarRow("Some calendar events aren’t shown", "", "", null));
            if (WidgetAgenda.MONTH.equals(mode)) {
                selectedDay = agenda.selectedDay(picked);
                if (selectedDay != null) {
                    addDay(selectedDay, false);
                } else {
                    items.add(new CalendarRow("weekdays", "", "", null));
                    for (LocalDate w = agenda.start.minusDays(agenda.start.getDayOfWeek().getValue() % 7);
                         w.isBefore(agenda.end); w = w.plusDays(7))
                        items.add(new CalendarRow("", "", "", w));
                }
            } else if (WidgetAgenda.WEEK.equals(mode)) {
                if (weekColumns) {
                    LocalDate day = agenda.weekPreviewDay(picked);
                    if (agenda.entries(day).isEmpty()) {
                        items.add(new CalendarRow("Nothing scheduled", "", agenda.heading(day), null));
                    } else {
                        addDay(day, true);
                    }
                } else {
                    for (LocalDate day = agenda.start; day.isBefore(agenda.end); day = day.plusDays(1))
                        addDay(day, true);
                }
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
                return weekColumns ? weekGrid() : grid(item.week);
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
            row.setInt(R.id.rowRoot, "setBackgroundResource", palette.idle);
            row.setTextColor(R.id.rowTitle, palette.text);
            row.setTextColor(R.id.rowSubtitle, palette.muted);
            row.setTextViewText(R.id.rowTitle, item.title);
            row.setTextViewText(R.id.rowSubtitle, item.detail);
            return row;
        }

        private RemoteViews weekGrid() {
            RemoteViews view = new RemoteViews(context.getPackageName(), R.layout.widget_week_columns);
            LocalDate selected = agenda.weekPreviewDay(picked);
            for (int i = 0; i < CELLS.length; i++) {
                LocalDate day = agenda.start.plusDays(i);
                boolean active = day.equals(selected);
                boolean today = day.equals(agenda.today);
                int ink = active ? palette.activeText : palette.text;
                view.setInt(CELLS[i], "setBackgroundResource", active ? palette.active : palette.idle);
                view.setTextViewText(TITLES[0][i], day.getDayOfWeek().getDisplayName(
                        java.time.format.TextStyle.SHORT, java.util.Locale.getDefault()));
                view.setTextColor(TITLES[0][i], ink);
                if (today && !active) {
                    view.setInt(DATES[i], "setBackgroundResource", palette.active);
                    view.setTextColor(DATES[i], palette.activeText);
                } else {
                    view.setTextColor(DATES[i], ink);
                }
                view.setTextViewText(DATES[i], Integer.toString(day.getDayOfMonth()));
                String marks = agenda.dayIndicators(day);
                view.setTextViewText(TITLES[1][i], marks);
                view.setTextColor(TITLES[1][i], ink);
                String description = agenda.heading(day)
                        + (marks.contains("●") ? ", calendar events" : "")
                        + (marks.contains("✓") ? ", due tasks" : "")
                        + (marks.isEmpty() ? ", no scheduled items" : "")
                        + (active ? ", selected" : "");
                view.setContentDescription(CELLS[i], description);
                view.setOnClickFillInIntent(CELLS[i], new Intent().putExtra("calendarPickMode", WidgetAgenda.WEEK).putExtra("calendarPickDay", day.toString()));
            }
            return view;
        }

        private RemoteViews grid(LocalDate first) {
            RemoteViews view = new RemoteViews(context.getPackageName(), R.layout.widget_calendar_week);
            int normal = palette.text;
            int muted = palette.muted;
            for (int i = 0; i < CELLS.length; i++) {
                int cell = CELLS[i];
                int number = DATES[i];
                view.setViewVisibility(CHIPS[i], first == null ? View.GONE : View.VISIBLE);
                if (first == null) {
                    view.setTextViewText(number, new String[]{"S", "M", "T", "W", "T", "F", "S"}[i]);
                    view.setTextColor(number, muted);
                    continue;
                }
                LocalDate date = first.plusDays(i);
                boolean inMonth = agenda.selectedDay(date.toString()) != null;
                List<WidgetAgenda.Entry> entries = inMonth ? agenda.entries(date) : java.util.Collections.emptyList();
                int count = entries.size();
                boolean today = date.equals(agenda.today);
                view.setTextViewText(number, Integer.toString(date.getDayOfMonth()));
                view.setTextColor(number, !inMonth ? (dark ? 0xff708294 : 0xff778897)
                        : today ? palette.activeText : i == 0 ? (dark ? 0xffffa7a7 : 0xffa23d45) : normal);
                if (today && inMonth) {
                    view.setInt(number, "setBackgroundResource",
                            palette.active);
                }
                for (int n = 0; n < TITLES.length; n++) {
                    int title = TITLES[n][i];
                    if (n >= count) {
                        view.setViewVisibility(title, View.INVISIBLE);
                        continue;
                    }
                    WidgetAgenda.Entry entry = entries.get(n);
                    boolean overflow = n == TITLES.length - 1 && count > TITLES.length;
                    view.setViewVisibility(title, View.VISIBLE);
                    view.setTextViewText(title, overflow ? "+" + (count - n) + " more" : entry.title);
                    view.setTextColor(title, overflow ? muted : chipText(entry.category));
                    if (!overflow) view.setInt(title, "setBackgroundColor", chipBackground(entry.category));
                }
                if (inMonth) {
                    view.setContentDescription(cell, agenda.heading(date) + ", " + count + " items");
                    view.setOnClickFillInIntent(cell, new Intent().putExtra("calendarPickMode", WidgetAgenda.MONTH).putExtra("calendarPickDay", date.toString()));
                }
            }
            return view;
        }
        // All-day events, timed events and to-dos have distinct but subdued category colors.
        private int chipText(int category) {
            if (category == 0) return dark ? 0xffb8efd8 : 0xff15543d;
            if (category == 1) return dark ? 0xffc0dafa : 0xff204b75;
            return dark ? 0xfff3dbab : 0xff6e4c18;
        }

        private int chipBackground(int category) {
            if (category == 0) return dark ? 0xff194738 : 0xffd9efe4;
            if (category == 1) return dark ? 0xff253e58 : 0xffe0edf9;
            return dark ? 0xff4c3e27 : 0xfff4ead6;
        }

        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 3; }
        @Override public long getItemId(int position) { return position; }
        @Override public boolean hasStableIds() { return false; }
    }

    private static final class Rows implements RemoteViewsFactory {
        private final Context context;
        private final String tab;
        private final boolean dark;
        private final WidgetPalette palette;
        private List<WidgetData.Row> items = new ArrayList<>();

        Rows(Context context, String tab, WidgetPalette palette) {
            this.context = context;
            this.tab = tab == null ? SnapshotStore.MONEY : tab;
            this.palette = palette; this.dark = palette.dark;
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
            row.setInt(R.id.rowRoot, "setBackgroundResource", palette.idle);
            row.setTextColor(R.id.rowTitle, palette.text);
            row.setTextColor(R.id.rowSubtitle, palette.muted);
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

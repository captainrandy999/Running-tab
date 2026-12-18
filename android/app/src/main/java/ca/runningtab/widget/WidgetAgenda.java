package ca.runningtab.widget;

import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/** A native, read-only view of widget tasks and visible device calendars. */
final class WidgetAgenda {
    static final String TODAY = "today", WEEK = "week", MONTH = "month";
    static final String[] MODES = {TODAY, WEEK, MONTH};
    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("EEE, MMM d", Locale.getDefault());
    private static final DateTimeFormatter FULL_DAY = DateTimeFormatter.ofPattern("EEEE, MMM d", Locale.getDefault());
    private static final DateTimeFormatter SHORT = DateTimeFormatter.ofPattern("MMM d", Locale.getDefault());
    private static final DateTimeFormatter MONTH_NAME = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.getDefault());
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("h:mm a", Locale.getDefault());
    private static final DateTimeFormatter MATCH_TIME = DateTimeFormatter.ofPattern("HH:mm", Locale.ROOT);
    final LocalDate start, end, today;
    final boolean month;
    final Map<LocalDate, List<Entry>> days = new HashMap<>();
    final List<Entry> overdue = new ArrayList<>();
    String status = "ok";

    static final class Entry {
        final String title, detail;
        final LocalDate date;
        final int category;
        final long time;
        Entry(String title, String detail, LocalDate date, int category, long time) {
            this.title = title; this.detail = detail; this.date = date;
            this.category = category; this.time = time;
        }
    }

    private static String matchKey(String title, LocalDate date) {
        // Avoid Pattern's (?U): Android's regex engine does not support that Java flag.
        StringBuilder normalized = new StringBuilder(title.length());
        boolean space = false;
        for (int i = 0; i < title.length(); i++) {
            char c = title.charAt(i);
            if (Character.isWhitespace(c) || Character.isSpaceChar(c) || c == '\u0085' || c == '\uFEFF') {
                space = normalized.length() > 0;
            } else {
                if (space) normalized.append(' ');
                normalized.append(c);
                space = false;
            }
        }
        String clean = normalized.toString().toLowerCase(Locale.ROOT);
        return clean.isEmpty() ? "" : date + "\n" + clean;
    }

    static boolean isMode(String mode) {
        return TODAY.equals(mode) || WEEK.equals(mode) || MONTH.equals(mode);
    }

    static String openingMode(String preference) {
        return isMode(preference) ? preference : MONTH;
    }

    static LocalDate parse(String s, LocalDate fallback) {
        try { return LocalDate.parse(s); } catch (Exception e) { return fallback; }
    }

    static LocalDate widgetDay(String s) {
        LocalDate now = LocalDate.now(), candidate = parse(s, now);
        return candidate.isBefore(now.minusYears(9)) || candidate.isAfter(now.plusYears(9)) ? now : candidate;
    }

    static String dayLabel(LocalDate day) { return day.format(DATE); }

    String heading(LocalDate day) {
        return (day.equals(today) ? "Today · " : "") + day.format(FULL_DAY);
    }

    LocalDate selectedDay(String value) {
        LocalDate date = parse(value, null);
        return date != null && !date.isBefore(start) && date.isBefore(end) ? date : null;
    }

    int weekRowFor(LocalDate day, int firstRow) {
        if (day == null || day.isBefore(start) || !day.isBefore(end)) return -1;
        int row = firstRow;
        for (LocalDate prev = start; prev.isBefore(day); prev = prev.plusDays(1))
            row += Math.max(1, entries(prev).size());
        return row;
    }

    String dayIndicators(LocalDate day) {
        boolean event = false, task = false;
        for (Entry entry : entries(day)) {
            if (entry.category == 2) task = true;
            else event = true;
        }
        return (event ? "●" : "") + (event && task ? " " : "") + (task ? "✓" : "");
    }

    List<Entry> entries(LocalDate date) { return days.getOrDefault(date, java.util.Collections.emptyList()); }

    WidgetAgenda(String mode, LocalDate selected, LocalDate today) {
        this(mode, selected, today, false);
    }

    WidgetAgenda(String mode, LocalDate selected, LocalDate today, boolean rollingWeek) {
        this.today = today;
        this.month = MONTH.equals(mode);
        if (WEEK.equals(mode)) {
            start = rollingWeek ? selected : selected.minusDays(selected.getDayOfWeek().getValue() % 7);
            end = start.plusDays(7);
        } else if (MONTH.equals(mode)) {
            start = selected.withDayOfMonth(1);
            end = start.plusMonths(1);
        } else {
            start = selected;
            end = start.plusDays(1);
        }
    }

    String label(String mode) {
        if (MONTH.equals(mode)) return start.format(MONTH_NAME);
        if (WEEK.equals(mode)) return start.format(SHORT) + " – " + end.minusDays(1).format(SHORT);
        return (today.equals(start) ? "Today · " : "") + start.format(DATE);
    }

    static WidgetAgenda load(Context context, String mode, LocalDate selected, boolean rollingWeek) {
        ZoneId zone = ZoneId.systemDefault();
        WidgetAgenda agenda = new WidgetAgenda(mode, selected, LocalDate.now(zone), rollingWeek);
        long from = agenda.start.atStartOfDay(zone).toInstant().toEpochMilli();
        long to = agenda.end.atStartOfDay(zone).toInstant().toEpochMilli();
        try {
            JSONObject response = new JSONObject(DeviceCalendar.read(context, 0, from, to));
            agenda.status = response.optString("status");
            agenda.populate(SnapshotStore.read(context, SnapshotStore.TODO), response.optJSONArray("events"), zone);
        } catch (Exception ignored) { agenda.status = "error"; }
        return agenda;
    }

    void populate(JSONArray tasks, JSONArray events, ZoneId zone) {
        Set<String> linked = new HashSet<>(), seen = new HashSet<>();
        Map<String, List<JSONObject>> eventMatches = new HashMap<>();
        Map<String, Integer> taskCounts = new HashMap<>();
        List<Entry> pending = new ArrayList<>();
        Map<Entry, String> matchable = new HashMap<>();
        for (int i = 0; events != null && i < events.length(); i++) {
            JSONObject e = events.optJSONObject(i);
            if (e == null) continue;
            long first = e.optLong("start"), last = Math.max(first, e.optLong("end") - 1);
            if (!seen.add(e.optString("id") + ":" + first)) continue;
            boolean allDay = e.optBoolean("allDay");
            ZoneId eventZone = allDay ? ZoneOffset.UTC : zone;
            LocalDate eStart = Instant.ofEpochMilli(first).atZone(eventZone).toLocalDate();
            LocalDate eEnd = Instant.ofEpochMilli(last).atZone(eventZone).toLocalDate();
            String key = matchKey(e.optString("title"), eStart);
            if (!key.isEmpty() && !eStart.isBefore(start) && eStart.isBefore(end))
                eventMatches.computeIfAbsent(key, unused -> new ArrayList<>()).add(e);
            if (eStart.isBefore(end) && !eEnd.isBefore(start)) linked.add(e.optString("link", ""));
            for (LocalDate date = eStart.isBefore(start) ? start : eStart;
                 date.isBefore(end) && !date.isAfter(eEnd); date = date.plusDays(1)) {
                String label = allDay ? "All day" : date.equals(eStart)
                        ? Instant.ofEpochMilli(first).atZone(zone).format(TIME) : "Continues";
                String title = e.optString("title").trim();
                add(new Entry(title.isEmpty() ? "Untitled event" : title, label, date, allDay ? 0 : 1, first));
            }
        }
        for (int i = 0; i < tasks.length(); i++) {
            JSONObject t = tasks.optJSONObject(i);
            if (t == null || t.optBoolean("done") || "note".equals(t.optString("kind"))) continue;
            String type = t.optString("dueType"), due = t.optString("due");
            boolean monthOnly = "month".equals(type);
            LocalDate day;
            if (monthOnly) {
                try { day = YearMonth.parse(due).atEndOfMonth(); } catch (Exception ex) { continue; }
            } else if ("day".equals(type)) {
                day = parse(due, null);
            } else continue;
            if (day == null) continue;
            JSONObject repeat = t.optJSONObject("repeat");
            boolean recurs = !monthOnly && repeat != null && !"minutes".equals(repeat.optString("type"))
                    && !t.optBoolean("repeatPaused") && !t.optBoolean("repeatStopped");
            if (recurs && day.isBefore(today)) day = after(t, today.minusDays(1), zone, day);
            for (int n = 0; day != null && (n == 0 || day.isBefore(end)) && n < 34; n++) {
                String title = t.optString("title", "").trim();
                String key = matchKey(title, day);
                if (!key.isEmpty()) taskCounts.merge(key, 1, Integer::sum);
                if (!linked.contains(t.optString("id") + "@" + day)) {
                    Entry entry = new Entry(title.isEmpty() ? "Untitled task" : title,
                            monthOnly ? "Task · due this month" : "Task", day, 2, 0L);
                    pending.add(entry);
                    if (!monthOnly && repeat == null && !key.isEmpty()) {
                        String time = t.optString("remindTime");
                        matchable.put(entry, !t.optBoolean("notify") ? "" : time.isEmpty() ? "08:00" : time);
                    }
                }
                if (!recurs) break;
                LocalDate next = after(t, day, zone, null);
                if (next == null || !next.isAfter(day)) break;
                day = next;
            }
        }
        for (Entry entry : pending) {
            LocalDate day = entry.date;
            String reminderTime = matchable.get(entry);
            if ("ok".equals(status) && reminderTime != null) {
                String key = matchKey(entry.title, day);
                List<JSONObject> matches = eventMatches.get(key);
                if (matches != null && matches.size() == 1 && taskCounts.getOrDefault(key, 0) == 1) {
                    JSONObject event = matches.get(0);
                    // Keep the timed calendar row; this only changes the display.
                    if (!event.optBoolean("allDay") && event.optString("link").isEmpty()
                            && (reminderTime.isEmpty() || reminderTime.equals(
                                    Instant.ofEpochMilli(event.optLong("start")).atZone(zone).format(MATCH_TIME))))
                        continue;
                }
            }
            if (day.isBefore(today)) overdue.add(entry);
            // Month shows an overdue task on its original date, never as a second roll-up.
            if ((!day.isBefore(today) || month) && !day.isBefore(start) && day.isBefore(end)) add(entry);
        }
        overdue.sort(Comparator.comparing(e -> e.date));
        for (List<Entry> entries : days.values())
            entries.sort(Comparator.comparingInt((Entry e) -> e.category).thenComparingLong(e -> e.time));
    }

    private void add(Entry entry) { days.computeIfAbsent(entry.date, k -> new ArrayList<>()).add(entry); }

    private static LocalDate after(JSONObject t, LocalDate date, ZoneId zone, LocalDate fallback) {
        long bound = date.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli() - 1;
        long result = ReminderManager.nextCalendarAlarm(t, bound);
        return result <= bound ? fallback : Instant.ofEpochMilli(result).atZone(zone).toLocalDate();
    }
}

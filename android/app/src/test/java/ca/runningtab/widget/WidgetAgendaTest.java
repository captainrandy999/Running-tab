package ca.runningtab.widget;

import static org.junit.Assert.*;
import org.junit.Test;
import org.json.JSONArray;
import org.json.JSONObject;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

public final class WidgetAgendaTest {
    @Test public void widgetCalendarOpensToMonthUnlessConfigured() {
        assertEquals(WidgetAgenda.MONTH, WidgetAgenda.openingMode(null));
        assertEquals(WidgetAgenda.MONTH, WidgetAgenda.openingMode("invalid"));
        assertEquals(WidgetAgenda.TODAY, WidgetAgenda.openingMode("today"));
        assertEquals(WidgetAgenda.WEEK, WidgetAgenda.openingMode("week"));
        assertEquals(WidgetAgenda.MONTH, WidgetAgenda.openingMode("month"));
    }

    private final LocalDate now = LocalDate.parse("2026-12-09");
    private final ZoneId zone = ZoneId.of("America/Edmonton");

    private JSONObject task(String id, String date) throws Exception {
        return new JSONObject().put("id", id).put("title", id).put("dueType", "day").put("due", date);
    }

    private JSONObject event(String id, String start, String end, boolean allDay) throws Exception {
        return new JSONObject().put("id", id).put("title", id)
                .put("start", Instant.parse(start).toEpochMilli())
                .put("end", Instant.parse(end).toEpochMilli()).put("allDay", allDay);
    }

    @Test public void linkedEventShownOnceWithoutHidingUnlinkedTasks() throws Exception {
        WidgetAgenda agenda = new WidgetAgenda(WidgetAgenda.TODAY, now, now);
        JSONObject linked = event("device", "2026-12-09T17:00:00Z", "2026-12-09T18:00:00Z", false)
                .put("link", "myday@2026-12-09");
        JSONArray tasks = new JSONArray().put(task("myday", now.toString()))
                .put(task("still due", now.toString()))
                .put(task("overdue", "2026-12-08"))
                .put(task("done", now.toString()).put("done", true))
                .put(task("note", now.toString()).put("kind", "note"))
                .put(task("undated", "").put("dueType", "none"));
        agenda.populate(tasks, new JSONArray().put(linked).put(linked), zone);
        assertEquals(2, agenda.days.get(now).size());
        assertEquals("device", agenda.days.get(now).get(0).title);
        assertEquals("still due", agenda.days.get(now).get(1).title);
        assertEquals("overdue", agenda.overdue.get(0).title);
    }

    @Test public void unlinkedAppointmentShownOnceInMonthDayPreviewAndOtherViews() throws Exception {
        JSONObject appointment = event("device", "2026-12-09T16:10:00Z", "2026-12-09T17:10:00Z", false)
                .put("title", "  Checkup\u00A0\u202Fappointment ");
        JSONObject todo = task("todo", now.toString()).put("title", "checkup appointment");
        JSONArray tasks = new JSONArray().put(todo).put(task("same name tomorrow", now.plusDays(1).toString())
                .put("title", "checkup appointment"));
        JSONArray events = new JSONArray().put(appointment).put(appointment);
        String savedTasks = tasks.toString(), savedEvents = events.toString();
        for (String mode : WidgetAgenda.MODES) {
            WidgetAgenda agenda = new WidgetAgenda(mode, now, now);
            agenda.populate(tasks, events, zone);
            assertEquals(1, agenda.entries(now).size());
            assertEquals(1, agenda.entries(now).get(0).category);
            assertEquals(Instant.parse("2026-12-09T16:10:00Z").toEpochMilli(), agenda.entries(now).get(0).time);
            if (!WidgetAgenda.TODAY.equals(mode)) assertEquals(1, agenda.entries(now.plusDays(1)).size());
        }
        assertEquals(savedTasks, tasks.toString());
        assertEquals(savedEvents, events.toString());
    }

    @Test public void distinctAndAmbiguousAppointmentsStaySeparate() throws Exception {
        JSONObject appointment = event("one", "2026-12-09T16:10:00Z", "2026-12-09T17:10:00Z", false)
                .put("title", "Checkup");
        JSONObject todo = task("todo", now.toString()).put("title", "Checkup");
        JSONObject differentTime = task("todo", now.toString()).put("title", "Checkup")
                .put("notify", true).put("remindTime", "15:00");
        String eventTime = Instant.ofEpochMilli(appointment.optLong("start")).atZone(zone)
                .format(java.time.format.DateTimeFormatter.ofPattern("HH:mm", java.util.Locale.ROOT));
        JSONObject sameTime = new JSONObject(differentTime.toString()).put("remindTime", eventTime);
        JSONObject repeat = task("todo", now.toString()).put("title", "Checkup")
                .put("repeat", new JSONObject().put("type", "minutes"));
        JSONObject other = event("two", "2026-12-09T20:00:00Z", "2026-12-09T21:00:00Z", false)
                .put("title", "Checkup");
        JSONObject allDay = event("three", "2026-12-09T00:00:00Z", "2026-12-10T00:00:00Z", true)
                .put("title", "Checkup");
        JSONObject linkedToOther = new JSONObject(appointment.toString()).put("link", "other@2026-12-09");
        assertAgendaCount(2, new JSONArray().put(differentTime), new JSONArray().put(appointment), "ok");
        assertAgendaCount(1, new JSONArray().put(sameTime), new JSONArray().put(appointment), "ok");
        assertAgendaCount(2, new JSONArray().put(repeat), new JSONArray().put(appointment), "ok");
        assertAgendaCount(3, new JSONArray().put(todo), new JSONArray().put(appointment).put(other), "ok");
        assertAgendaCount(3, new JSONArray().put(todo).put(todo), new JSONArray().put(appointment), "ok");
        assertAgendaCount(2, new JSONArray().put(todo), new JSONArray().put(allDay), "ok");
        assertAgendaCount(2, new JSONArray().put(todo), new JSONArray().put(linkedToOther), "ok");
        assertAgendaCount(2, new JSONArray().put(todo), new JSONArray().put(appointment), "limited");
    }

    private void assertAgendaCount(int expected, JSONArray tasks, JSONArray events, String status) {
        WidgetAgenda agenda = new WidgetAgenda(WidgetAgenda.MONTH, now, now);
        agenda.status = status;
        agenda.populate(tasks, events, zone);
        assertEquals(expected, agenda.entries(now).size());
    }

    @Test public void monthUsesLocalDatesButAllDayEventsUseUtcDates() throws Exception {
        WidgetAgenda agenda = new WidgetAgenda(WidgetAgenda.MONTH, now, now);
        agenda.populate(new JSONArray().put(task("end of month", "2026-12").put("dueType", "month")),
                new JSONArray().put(event("all day", "2026-12-09T00:00:00Z", "2026-12-11T00:00:00Z", true))
                        .put(event("late", "2026-12-10T05:30:00Z", "2026-12-10T07:30:00Z", false)), zone);
        assertEquals(LocalDate.parse("2026-12-01"), agenda.start);
        assertEquals(LocalDate.parse("2027-01-01"), agenda.end);
        assertFalse(agenda.days.containsKey(now.minusDays(1)));
        assertEquals(2, agenda.days.get(now).size());
        assertEquals("Continues", agenda.days.get(now.plusDays(1)).get(1).detail);
        assertFalse(agenda.days.containsKey(now.plusDays(2)));
        assertEquals("end of month", agenda.days.get(agenda.end.minusDays(1)).get(0).title);
    }

    @Test public void futureRepeatOccurrencesAndOverdueRemainIndependent() throws Exception {
        WidgetAgenda week = new WidgetAgenda(WidgetAgenda.WEEK, now, now);
        assertEquals(LocalDate.parse("2026-12-06"), week.start);
        assertEquals(LocalDate.parse("2026-12-13"), week.end);
        JSONObject repeat = task("series", now.toString()).put("remindTime", "10:00")
                .put("repeat", new JSONObject().put("type", "weekly").put("weekday", 3));
        WidgetAgenda month = new WidgetAgenda(WidgetAgenda.MONTH, now, now);
        month.populate(new JSONArray().put(repeat), new JSONArray(), ZoneId.systemDefault());
        assertEquals("series", month.days.get(now).get(0).title);
        assertEquals("series", month.days.get(now.plusWeeks(1)).get(0).title);
        assertTrue(month.overdue.isEmpty());
        WidgetAgenda past = new WidgetAgenda(WidgetAgenda.TODAY, now.minusWeeks(1), now);
        past.populate(new JSONArray().put(task("missed", now.minusDays(1).toString())), new JSONArray(), zone);
        assertEquals("missed", past.overdue.get(0).title);
    }

    @Test public void monthPreviewUsesOnlyThePickedDayAndLeavesPeriodIntact() throws Exception {
        WidgetAgenda month = new WidgetAgenda(WidgetAgenda.MONTH, now, now);
        LocalDate selected = now.plusDays(1);
        month.populate(new JSONArray().put(task("today task", now.toString()))
                .put(task("tomorrow task", selected.toString())),
                new JSONArray().put(event("tomorrow event", "2026-12-10T17:00:00Z",
                        "2026-12-10T18:00:00Z", false)), zone);
        assertEquals(selected, month.selectedDay(selected.toString()));
        assertNull(month.selectedDay("2027-01-01"));
        assertNull(month.selectedDay(null));
        assertEquals(2, month.entries(selected).size());
        assertEquals("tomorrow event", month.entries(selected).get(0).title);
        assertEquals("tomorrow task", month.entries(selected).get(1).title);
        assertEquals("today task", month.entries(now).get(0).title);
        assertTrue(month.entries(now.plusDays(2)).isEmpty());
        assertEquals(LocalDate.parse("2026-12-01"), month.start);
        WidgetAgenda week = new WidgetAgenda(WidgetAgenda.WEEK, now, now);
        assertTrue(week.heading(now).startsWith("Today · "));
        assertEquals(7, java.time.temporal.ChronoUnit.DAYS.between(week.start, week.end));
    }
    @Test public void monthShowsDatedOverdueTasksInTheirCellWhileWeekKeepsItsRollup() throws Exception {
        LocalDate yesterday = now.minusDays(1);
        JSONArray tasks = new JSONArray().put(task("outstanding", yesterday.toString()))
                .put(task("prior month", "2026-11-30"));
        WidgetAgenda month = new WidgetAgenda(WidgetAgenda.MONTH, now, now);
        month.populate(tasks, new JSONArray(), zone);
        assertEquals("outstanding", month.entries(yesterday).get(0).title);
        assertTrue(month.entries(LocalDate.parse("2026-11-30")).isEmpty());
        WidgetAgenda week = new WidgetAgenda(WidgetAgenda.WEEK, now, now);
        week.populate(tasks, new JSONArray(), zone);
        assertTrue(week.entries(yesterday).isEmpty());
        assertEquals(2, week.overdue.size());
    }
    @Test public void weekShortcutsUseFullListPositionsWithEmptyDatesAndStatusRows() throws Exception {
        WidgetAgenda week = new WidgetAgenda(WidgetAgenda.WEEK, now, now);
        LocalDate tomorrow = now.plusDays(1);
        week.populate(new JSONArray().put(task("overdue", "2026-12-08"))
                    .put(task("task only", now.toString())).put(task("both", tomorrow.toString())),
                new JSONArray().put(event("event", "2026-12-10T17:00:00Z", "2026-12-12T18:00:00Z", false)), zone);
        assertEquals(1, week.weekRowFor(week.start, 1));
        assertEquals(1 + 3, week.weekRowFor(now, 1));
        assertEquals(1 + 4, week.weekRowFor(tomorrow, 1));
        assertEquals(1 + 6, week.weekRowFor(tomorrow.plusDays(1), 1));
        assertEquals(-1, week.weekRowFor(week.end, 1));
        assertEquals("", week.dayIndicators(now.minusDays(1)));
        assertEquals(1, week.overdue.size());
        assertEquals("✓", week.dayIndicators(now));
        assertEquals("● ✓", week.dayIndicators(tomorrow));
        assertEquals("●", week.dayIndicators(tomorrow.plusDays(1)));
    }
    @Test public void rollingSevenDaysCrossYearAndKeepTheirJumpPositions() throws Exception {
        LocalDate anchor = LocalDate.parse("2026-12-30");
        WidgetAgenda classic = new WidgetAgenda(WidgetAgenda.WEEK, anchor, anchor, false);
        WidgetAgenda rolling = new WidgetAgenda(WidgetAgenda.WEEK, anchor, anchor, true);
        assertEquals(LocalDate.parse("2026-12-27"), classic.start);
        assertEquals(anchor, rolling.start);
        assertEquals(LocalDate.parse("2027-01-06"), rolling.end);
        rolling.populate(new JSONArray().put(task("before", "2026-12-29"))
                    .put(task("last date", "2027-01-05")).put(task("next range", "2027-01-06")),
                new JSONArray(), zone);
        assertEquals("before", rolling.overdue.get(0).title);
        assertEquals("last date", rolling.entries(anchor.plusDays(6)).get(0).title);
        assertEquals(6, rolling.weekRowFor(anchor.plusDays(6), 0));
        assertEquals(-1, rolling.weekRowFor(anchor.plusDays(7), 0));
        WidgetAgenda next = new WidgetAgenda(WidgetAgenda.WEEK, anchor.plusWeeks(1), anchor, true);
        assertEquals(rolling.end, next.start);
        WidgetAgenda month = new WidgetAgenda(WidgetAgenda.MONTH, anchor, anchor, true);
        assertEquals(LocalDate.parse("2026-12-01"), month.start);
    }
}

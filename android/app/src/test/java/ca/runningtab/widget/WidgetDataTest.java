package ca.runningtab.widget;

import static org.junit.Assert.*;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

public final class WidgetDataTest {
    // Dec 31 local, even though the UTC date is already Jan 1.
    private final long now = Instant.parse("2027-01-01T04:00:00Z").toEpochMilli();
    private final ZoneId zone = ZoneId.of("America/Edmonton");

    private JSONObject task(String id, String due) throws Exception {
        return new JSONObject().put("title", id).put("id", id)
                .put("dueType", "day").put("due", due);
    }

    @Test public void tomorrowHeadsOneGroupForTasksAndMoney() throws Exception {
        JSONArray snapshot = new JSONArray().put(task("upcoming", "2027-01-02"))
                .put(task("pay", "2027-01-01").put("bill", true))
                .put(task("overdue", "2026-12-30")).put(task("today", "2026-12-31"))
                .put(task("tomorrow", "2027-01-01").put("created", "a"))
                .put(task("complete", "2027-01-01").put("done", true))
                .put(task("note", "2027-01-01").put("kind", "note"))
                .put(task("undated", "").put("dueType", "none"));
        List<WidgetData.Row> rows = WidgetData.todoRows(snapshot, now, zone);
        assertEquals(7, rows.size());
        assertEquals(WidgetData.URGENT, rows.get(0).dateGroup);
        assertEquals("today", rows.get(1).itemKey);
        assertEquals(WidgetData.TOMORROW, rows.get(2).dateGroup);
        assertTrue(rows.get(2).subtitle.startsWith("Money"));
        assertEquals("TOMORROW", WidgetData.TODO_HEADINGS[rows.get(2).dateGroup]);
        assertEquals("tomorrow", rows.get(3).itemKey);
        assertEquals(-1, rows.get(3).dateGroup);
        assertEquals(WidgetData.UPCOMING, rows.get(4).dateGroup);
        assertEquals(WidgetData.UNDATED, rows.get(5).dateGroup);
        assertEquals(WidgetData.NOTES, rows.get(6).dateGroup);
    }

    @Test public void emptyTomorrowProducesNoHeading() throws Exception {
        List<WidgetData.Row> rows = WidgetData.todoRows(
                new JSONArray().put(task("later", "2027-01-02")), now, zone);
        assertEquals(1, rows.size());
        assertEquals(WidgetData.UPCOMING, rows.get(0).dateGroup);
    }
}

package ca.runningtab.widget;

import java.time.ZoneId;
import java.time.ZonedDateTime;
import org.junit.Test;
import static org.junit.Assert.assertEquals;

public class ReminderSnoozeTimeTest {
    private final ZoneId zone = ZoneId.of("America/Edmonton");

    private long at(String time) {
        return ZonedDateTime.of(java.time.LocalDateTime.parse(time), zone).toInstant().toEpochMilli();
    }

    @Test public void tomorrowAlwaysMeansNextDateEvenBeforeEight() {
        assertEquals(at("2026-12-10T08:00"), ReminderSnoozeTime.triggerAt("tomorrow", at("2026-12-09T06:02"), zone));
        assertEquals(at("2026-12-10T08:00"), ReminderSnoozeTime.triggerAt("tomorrow", at("2026-12-09T23:59:59"), zone));
    }

    @Test public void springAndFallClockChangesKeepEightLocal() {
        ZoneId eastern = ZoneId.of("America/New_York");
        long spring = ZonedDateTime.of(2026, 3, 7, 8, 0, 0, 0, eastern).toInstant().toEpochMilli();
        long fall = ZonedDateTime.of(2026, 10, 31, 8, 0, 0, 0, eastern).toInstant().toEpochMilli();
        assertEquals(spring + 23 * 3_600_000L, ReminderSnoozeTime.triggerAt("tomorrow", spring, eastern));
        assertEquals(fall + 25 * 3_600_000L, ReminderSnoozeTime.triggerAt("tomorrow", fall, eastern));
    }

    @Test public void nextDateCanFallInNewYear() {
        assertEquals(at("2027-01-01T08:00"), ReminderSnoozeTime.triggerAt("tomorrow", at("2026-12-31T18:00"), zone));
        ZoneId cet = ZoneId.of("Europe/Berlin");
        long expected = ZonedDateTime.of(2027, 1, 1, 8, 0, 0, 0, cet).toInstant().toEpochMilli();
        assertEquals(expected, ReminderSnoozeTime.triggerAt("tomorrow", at("2026-12-31T09:00"), cet));
    }

    @Test public void preservesShortSnoozesAndRejectsUnknownChoices() {
        long now = at("2026-12-09T18:00");
        for (int minutes : new int[]{15, 60, 240}) {
            assertEquals(now + minutes * 60_000L, ReminderSnoozeTime.triggerAt(Integer.toString(minutes), now, zone));
        }
        assertEquals(-1, ReminderSnoozeTime.triggerAt("0", now, zone));
        assertEquals(-1, ReminderSnoozeTime.triggerAt(null, now, zone));
    }
}

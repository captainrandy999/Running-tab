package ca.runningtab.widget;

import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;

/** Resolve snoozes relative to the tap, not to the reminder's original due date. */
final class ReminderSnoozeTime {
    static final String TOMORROW = "tomorrow";

    static long triggerAt(String choice, long now, ZoneId zone) {
        if (choice == null) return -1;
        switch (choice) {
            case "15": return now + 15 * 60_000L;
            case "60": return now + 60 * 60_000L;
            case "240": return now + 240 * 60_000L;
            case TOMORROW:
                return Instant.ofEpochMilli(now).atZone(zone).toLocalDate().plusDays(1)
                        .atTime(LocalTime.of(8, 0)).atZone(zone).toInstant().toEpochMilli();
            default: return -1;
        }
    }

    private ReminderSnoozeTime() {}
}

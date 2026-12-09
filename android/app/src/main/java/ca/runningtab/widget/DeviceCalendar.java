package ca.runningtab.widget;

import android.Manifest;
import android.content.ContentUris;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract.Instances;
import android.provider.CalendarContract.Calendars;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Queries only the visible device calendars, on demand. No writes or event storage. */
final class DeviceCalendar {
    private static final long DAY = 86_400_000L;
    private static final int LIMIT = 400;
    private static final Pattern LINK = Pattern.compile(
            "(?m)^\\[MyDay link: ([a-zA-Z0-9_.-]{1,120}@[0-9]{4}-[0-9]{2}-[0-9]{2})\\]\\s*$");

    static boolean allowed(Context context) {
        return context.checkSelfPermission(Manifest.permission.READ_CALENDAR)
                == PackageManager.PERMISSION_GRANTED;
    }

    static String read(Context context, int requestId, long start, long end) {
        return read(context, requestId, start, end, null);
    }

    static String read(Context context, int requestId, long start, long end, Set<String> selected) {
        String status = "ok";
        JSONArray events = new JSONArray();
        long now = System.currentTimeMillis();
        if (!allowed(context)) return result(requestId, "permission", events);
        if (start < now - 3660 * DAY || start > now + 3660 * DAY ||
                end <= start || end > start + (selected == null ? 33 : 92) * DAY) return result(requestId, "error", events);
        Uri.Builder uri = Instances.CONTENT_URI.buildUpon();
        // A UTC all-day event can fall outside local midnight boundaries.
        ContentUris.appendId(uri, start - DAY);
        ContentUris.appendId(uri, end + DAY);
        String[] columns = {Instances.EVENT_ID, Instances.BEGIN, Instances.END,
                Instances.ALL_DAY, Instances.TITLE, Instances.DESCRIPTION, Instances.CALENDAR_ID};
        try (Cursor cursor = context.getContentResolver().query(uri.build(), columns,
                "visible = 1 AND (eventStatus IS NULL OR eventStatus != 2)",
                null, Instances.BEGIN + " ASC")) {
            if (cursor == null) return result(requestId, "error", events);
            while (cursor.moveToNext()) {
                if (selected != null && !selected.contains(cursor.getString(6))) continue;
                long begins = cursor.getLong(1), ends = cursor.getLong(2);
                boolean allDay = cursor.getInt(3) == 1;
                // Keep timed rows to the actual local window to avoid retrieving adjacent details.
                if (!allDay && (begins >= end || Math.max(begins, ends - 1) < start)) continue;
                if (events.length() >= LIMIT) { status = "limited"; break; }
                String title = cursor.getString(4), description = cursor.getString(5);
                JSONObject event = new JSONObject();
                event.put("id", Long.toString(cursor.getLong(0)));
                event.put("start", begins);
                event.put("end", ends);
                event.put("allDay", allDay);
                if (title != null) event.put("title", title.substring(0, Math.min(240, title.length())));
                // No calendar notes, guests, locations, or account information leave this method.
                if (description != null) {
                    Matcher match = LINK.matcher(description);
                    if (match.find()) event.put("link", match.group(1));
                }
                events.put(event);
            }
        } catch (SecurityException e) {
            return result(requestId, "permission", new JSONArray());
        } catch (Exception e) {
            return result(requestId, "error", new JSONArray());
        }
        return result(requestId, status, events);
    }

    static JSONArray calendars(Context context) throws JSONException {
        JSONArray entries = new JSONArray();
        if (!allowed(context)) return entries;
        String[] fields = {Calendars._ID, Calendars.CALENDAR_DISPLAY_NAME};
        try (Cursor cursor = context.getContentResolver().query(Calendars.CONTENT_URI, fields,
                Calendars.VISIBLE + " = 1", null, Calendars.CALENDAR_DISPLAY_NAME + " COLLATE NOCASE")) {
            if (cursor == null) throw new IllegalStateException("Calendar provider unavailable");
            while (cursor.moveToNext()) {
                String name = cursor.getString(1);
                entries.put(new JSONObject().put("id", cursor.getString(0)).put("name", name == null || name.trim().isEmpty()
                        ? "Calendar" : name.substring(0, Math.min(name.length(), 180))));
            }
        }
        return entries;
    }

    private static String result(int id, String status, JSONArray events) {
        try {
            return new JSONObject().put("id", id).put("status", status).put("events", events).toString();
        } catch (JSONException impossible) {
            return "{}";
        }
    }

    private DeviceCalendar() {}
}

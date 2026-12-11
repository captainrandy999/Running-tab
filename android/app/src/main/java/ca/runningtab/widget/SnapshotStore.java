package ca.runningtab.widget;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONException;

final class SnapshotStore {
    static final String PREFS = "running_tab_widget_data";
    static final String MONEY = "money";
    static final String TODO = "todo";
    static final String SHOPPING = "shopping";
    static final String STORES = "stores";
    private SnapshotStore() {}

    static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static JSONArray read(Context context, String key) {
        try { return new JSONArray(prefs(context).getString(key, "[]")); }
        catch (JSONException ex) { return new JSONArray(); }
    }

    static void save(Context context, String money, String todo, String shopping) {
        try {
            // Reject malformed snapshots rather than blanking a list.
            new JSONArray(money); new JSONArray(todo); new JSONArray(shopping);
        } catch (Exception ex) { return; }
        SharedPreferences p = prefs(context);
        if (money.equals(p.getString(MONEY, "[]"))
                && todo.equals(p.getString(TODO, "[]"))
                && shopping.equals(p.getString(SHOPPING, "[]"))) return;
        p.edit().putString(MONEY, money).putString(TODO, todo)
                .putString(SHOPPING, shopping).apply();
        RunningTabWidget.refreshAll(context);
    }

    static void saveStores(Context context,String json){
        try{new JSONArray(json);}catch(Exception ex){return;}
        if(json.equals(prefs(context).getString(STORES,"[]")))return;
        prefs(context).edit().putString(STORES,json).apply();
        RunningTabWidget.refreshAll(context);
    }

    private static final String APP_PALETTE = "app_palette";
    private static final String WIDGET_OVERRIDE = "palette_override_";

    static WidgetPalette palette(Context context, int widgetId) {
        SharedPreferences p = prefs(context);
        WidgetPalette override = WidgetPalette.find(p.getString(WIDGET_OVERRIDE + widgetId, null));
        if (override != null) return override;
        return WidgetPalette.resolve(p.getString(APP_PALETTE, null), p.getBoolean("dark_" + widgetId, false));
    }

    static boolean paletteOverridden(Context context, int widgetId) {
        return prefs(context).contains(WIDGET_OVERRIDE + widgetId);
    }

    static void setAppPalette(Context context, String requested) {
        WidgetPalette palette = WidgetPalette.find(requested);
        if (palette == null) return;
        SharedPreferences p = prefs(context);
        if (palette.id.equals(p.getString(APP_PALETTE, null))) return;
        SharedPreferences.Editor edit = p.edit().putString(APP_PALETTE, palette.id);
        for (String key : p.getAll().keySet()) if (key.startsWith(WIDGET_OVERRIDE)) edit.remove(key);
        edit.apply();
        RunningTabWidget.refreshAll(context);
    }

    static void toggleDark(Context context, int widgetId) {
        SharedPreferences p = prefs(context);
        String key = WIDGET_OVERRIDE + widgetId;
        WidgetPalette appPalette = WidgetPalette.find(p.getString(APP_PALETTE, null));
        if (appPalette == null) {
            p.edit().putBoolean("dark_" + widgetId, !palette(context, widgetId).dark).apply();
        } else if (p.contains(key)) {
            p.edit().remove(key).apply();
        } else {
            p.edit().putString(key, appPalette.oppositeMode().id).apply();
        }
    }

    static String tab(Context context, int widgetId) {
        String saved = prefs(context).getString("tab_" + widgetId, MONEY);
        return MONEY.equals(saved) || TODO.equals(saved) || SHOPPING.equals(saved) ? saved : MONEY;
    }

    static void setTab(Context context, int widgetId, String tab) {
        if (MONEY.equals(tab) || TODO.equals(tab) || SHOPPING.equals(tab))
            prefs(context).edit().putString("tab_" + widgetId, tab).apply();
    }

    static String calendarMode(Context context, int id) {
        String mode = prefs(context).getString("calendar_mode_" + id, null);
        return WidgetAgenda.isMode(mode) ? mode : null;
    }

    static String defaultCalendarMode(Context context) {
        return WidgetAgenda.openingMode(prefs(context).getString("widget_calendar_default", null));
    }

    static void setDefaultCalendarMode(Context context, String mode) {
        if (WidgetAgenda.isMode(mode))
            prefs(context).edit().putString("widget_calendar_default", mode).apply();
    }

    static String calendarDay(Context context, int id) {
        return prefs(context).getString("calendar_day_" + id, null);
    }

    static boolean rollingWeek(Context context) {
        return prefs(context).getBoolean("widget_rolling_week", false);
    }

    static void setRollingWeek(Context context, boolean rolling) {
        if (rollingWeek(context) == rolling) return;
        var preferences = prefs(context);
        var editor = preferences.edit().putBoolean("widget_rolling_week", rolling);
        for (var entry : preferences.getAll().entrySet()) {
            String key = entry.getKey();
            if (key.startsWith("calendar_mode_") && WidgetAgenda.WEEK.equals(entry.getValue()))
                editor.remove("calendar_day_" + key.substring("calendar_mode_".length()));
        }
        editor.apply();
        RunningTabWidget.refreshAll(context);
    }

    static boolean weekColumns(Context context) {
        return prefs(context).getBoolean("widget_week_columns", false);
    }

    static void setWeekColumns(Context context, boolean columns) {
        prefs(context).edit().putBoolean("widget_week_columns", columns).apply();
        RunningTabWidget.refreshAll(context);
    }

    static String calendarSelection(Context context, int id) {
        return prefs(context).getString("calendar_pick_" + id, null);
    }

    static void selectCalendarDay(Context context, int id, String day) {
        prefs(context).edit().putString("calendar_pick_" + id, day).apply();
    }

    static void setCalendar(Context context, int id, String mode, String date) {
        prefs(context).edit().putString("calendar_mode_" + id, mode)
                .putString("calendar_day_" + id, date).remove("calendar_pick_" + id).apply();
    }

    static void forgetTab(Context context, int widgetId) {
        prefs(context).edit().remove("tab_" + widgetId).remove("dark_" + widgetId).remove(WIDGET_OVERRIDE + widgetId)
                .remove("calendar_mode_" + widgetId).remove("calendar_day_" + widgetId).remove("calendar_pick_" + widgetId).apply();
    }
}

package ca.runningtab.widget;

import android.app.Activity;
import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.content.IntentSender;
import android.app.AlertDialog;
import android.content.Context;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.inputmethod.InputMethodManager;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.RecognitionListener;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.auth.api.identity.RevokeAccessRequest;
import com.google.android.gms.common.api.Scope;
import com.google.android.gms.common.api.ApiException;
import java.util.Arrays;
import java.util.List;
import android.widget.Toast;
import org.json.JSONObject;
import org.json.JSONArray;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import androidx.webkit.WebMessageCompat;
import androidx.webkit.JavaScriptReplyProxy;
import java.util.Set;
import java.util.Collections;
import java.util.HashSet;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import java.util.ArrayList;
import java.io.OutputStream;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
    public static final String EXTRA_SECTION = "section";
    public static final String EXTRA_DICTATE = "dictate";
    public static final String EXTRA_ITEM_KEY = "widget_item_key";
    public static final String EXTRA_COMPLETE_TODO_ID = "complete_todo_id";
    public static final String EXTRA_COMPLETE_SOURCE = "complete_todo_source";
    private static final int FILE_PICKER = 2001;
    private static final int SPEECH_PICKER = 2002;
    private static final int BACKUP_PICKER = 2003;
    private static final int RESTORE_PICKER = 2004;
    private static final int GOOGLE_AUTH_PICKER = 2005;
    private static final int ALERT_PERMISSION = 2006;
    private static final int THOUGHT_PERMISSION = 2007;
    private static final int TODO_CALENDAR_PERMISSION = 2008;
    private static final String TODO_CALENDAR_ENABLED = "todo_calendar_enabled";
    private static final String TODO_CALENDAR_SELECTION = "todo_calendar_selection";
    private static final String GOOGLE_AUTH_PREF = "google_drive_connected";
    private static final List<Scope> GOOGLE_SCOPES = Arrays.asList(
        new Scope("openid"), new Scope("email"),
        new Scope("https://www.googleapis.com/auth/drive.appdata")
    );
    private static final int MAX_BACKUP_BYTES = 15000000;
    private static final String APP_URL = "https://captainrandy999.github.io/Running-tab/index.html?v=130";

    private WebView web;
    private final ExecutorService calendarQueries = Executors.newSingleThreadExecutor();
    private boolean todoCalendarPermissionPending;
    private Boolean todoCalendarSessionVisibility;
    private ValueCallback<Uri[]> fileCallback;
    private boolean loaded = false;
    private boolean dictateOnLoad = false;
    private String pendingWidgetItemKey = null;
    private String pendingWidgetSection = null;
    private String pendingCompleteTodoId = null;
    private long pendingCompleteSource = -1;
    private boolean googleAuthBusy = false;
    private boolean googleConsentPending = false;
    private String backupToSave = null;
    private String backupName = null;
    private SpeechRecognizer thoughtRecognizer;
    private int thoughtId = -1, pendingThoughtId = -1;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        LegacyStoreLocationCleanup.disable(this);
        getWindow().setStatusBarColor(Color.rgb(22, 59, 89));
        getWindow().setNavigationBarColor(Color.rgb(245, 248, 250));

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(245, 248, 250));
        setContentView(web);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSafeBrowsingEnabled(true);
        web.addJavascriptInterface(new BrowserBridge(), "RunningTabAndroid");
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "MyDayDeviceCalendar",
                    Collections.singleton("https://captainrandy999.github.io"),
                    (view, message, origin, mainFrame, reply) -> {
                        String url = view.getUrl();
                        if (mainFrame && url != null && isTrusted(Uri.parse(url))
                                && message.getType() == WebMessageCompat.TYPE_STRING) {
                            handleTodoCalendar(message.getData(), reply);
                        }
                    });
        }

        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                Uri url = request.getUrl();
                if (isTrusted(url)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, url)); }
                catch (Exception ex) { Toast.makeText(MainActivity.this, "Cannot open link.", Toast.LENGTH_SHORT).show(); }
                return true;
            }
            @Override public void onPageFinished(WebView view, String url) {
                if (!isTrusted(Uri.parse(url))) return;
                loaded = true;
                injectBridge();
                if (pendingCompleteTodoId != null) {
                    String id = pendingCompleteTodoId;
                    long source = pendingCompleteSource;
                    pendingCompleteTodoId = null;
                    pendingCompleteSource = -1;
                    web.postDelayed(() -> completeTodoFromNotification(id, source), 260);
                }
                // Explicitly select the requested launch section even if a cached
                // web shell has a different default tab.
                if (pendingWidgetSection != null) {
                    String key = pendingWidgetItemKey;
                    String section = pendingWidgetSection;
                    pendingWidgetItemKey = null;
                    pendingWidgetSection = null;
                    if (key != null) web.postDelayed(() -> openWidgetItem(section, key), 200);
                    else selectSection(section);
                }
                if (getPreferences(MODE_PRIVATE).getBoolean(GOOGLE_AUTH_PREF, false)) {
                    web.postDelayed(() -> authorizeGoogle(false), 350);
                }
                if (dictateOnLoad) {
                    dictateOnLoad = false;
                    web.postDelayed(MainActivity.this::startDictation, 400);
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view,
                    ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                pick.setType("*/*");
                pick.addCategory(Intent.CATEGORY_OPENABLE);
                try { startActivityForResult(pick, FILE_PICKER); }
                catch (Exception ex) {
                    fileCallback = null;
                    callback.onReceiveValue(null);
                    Toast.makeText(MainActivity.this, "No file picker available.", Toast.LENGTH_LONG).show();
                }
                return true;
            }
        });

        handleLaunchIntent(getIntent(), false);
        String section = getSection(getIntent());
        web.loadUrl(APP_URL + "#" + section);

        if (!getPreferences(MODE_PRIVATE).getBoolean("intro_seen", false)) {
            getPreferences(MODE_PRIVATE).edit().putBoolean("intro_seen", true).apply();
            new AlertDialog.Builder(this)
                .setTitle("Welcome to MyDay")
                .setMessage("To bring over your current entries, open the older Running Tab web app in Chrome, choose Data & backup → Download backup. Then open Data & backup → Restore backup here and select that file. After importing, this Android version keeps the home-screen widget updated.")
                .setPositiveButton("Got it", (dialog, which) -> {})
                .show();
        }
    }

    private boolean isTrusted(Uri url) {
        return url != null && "https".equalsIgnoreCase(url.getScheme())
                && "captainrandy999.github.io".equalsIgnoreCase(url.getHost())
                && url.getPath() != null && url.getPath().startsWith("/Running-tab/");
    }

    private String getSection(Intent i) {
        String tab = i == null ? null : i.getStringExtra(EXTRA_SECTION);
        return "money".equals(tab) || "shopping".equals(tab) ? tab : "todo";
    }

    private void handleLaunchIntent(Intent i, boolean existingPage) {
        if (i == null) return;
        String section = getSection(i);
        String itemKey = i.getStringExtra(EXTRA_ITEM_KEY);
        String completedId = i.getStringExtra(EXTRA_COMPLETE_TODO_ID);
        long completedSource = i.getLongExtra(EXTRA_COMPLETE_SOURCE, -1);
        if (i.getBooleanExtra(EXTRA_DICTATE, false)) {
            if (existingPage && loaded) startDictation();
            else dictateOnLoad = true;
        }
        if (existingPage && loaded) {
            if (completedId != null && !completedId.isEmpty()) completeTodoFromNotification(completedId, completedSource);
            else if (itemKey != null && !itemKey.isEmpty()) openWidgetItem(section, itemKey);
            else selectSection(section);
        } else {
            pendingCompleteTodoId = completedId == null || completedId.isEmpty() ? null : completedId;
            pendingCompleteSource = completedSource;
            pendingWidgetSection = section;
            pendingWidgetItemKey = itemKey == null || itemKey.isEmpty() ? null : itemKey;
        }
    }

    private void selectSection(String section) {
        if (web == null || !loaded) return;
        web.evaluateJavascript("window.RunningTabView?.show(" + JSONObject.quote(section) + ");", null);
    }

    private void openWidgetItem(String section, String itemKey) {
        if (web == null || !loaded) return;
        web.evaluateJavascript("window.RunningTabView?.openItem(" +
                JSONObject.quote(section) + "," + JSONObject.quote(itemKey) + ");", null);
    }

    private void completeTodoFromNotification(String id, long source) {
        if (web == null || !loaded || id == null || id.isEmpty()) return;
        // Completing via a notification opens MyDay, updates the same local
        // To-Do store as the list checkbox, and then triggers widget/Drive sync.
        String js = "(function(){const done=window.MyDayRepeat?.completeId(" + JSONObject.quote(id) + "," + source
            + ");window.RunningTabView?.show('todo');return Boolean(done);})()";
        web.evaluateJavascript(js, result -> {
            if ("true".equals(result)) ReminderManager.dismiss(MainActivity.this, id);
        });
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleLaunchIntent(intent, true);
    }

    @Override protected void onResume() {
        super.onResume();
        if (loaded && web != null) {
            web.evaluateJavascript("window.__rtWidgetSnapshot?.();window.RunningTabShopping?.refresh?.();window.MyDayCalendarTodo?.refresh();", null);
            if (getPreferences(MODE_PRIVATE).getBoolean(GOOGLE_AUTH_PREF, false))
                web.postDelayed(() -> authorizeGoogle(false), 400);
        }
    }

    private void askForNotifications() {
        if (Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, ALERT_PERMISSION);
            return;
        }
        ReminderManager.restore(this);
        alertPermissionChanged();
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == TODO_CALENDAR_PERMISSION) {
            todoCalendarPermissionPending = false;
            if (web != null && web.getUrl() != null && isTrusted(Uri.parse(web.getUrl())))
                web.evaluateJavascript("window.MyDayCalendarTodo?.refresh(true);", null);
            return;
        }
        if (requestCode == THOUGHT_PERMISSION) {
            int id = pendingThoughtId; pendingThoughtId = -1;
            if (id >= 0) {
                if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) startThought(id);
                else thoughtEvent(id, "error", "Microphone permission denied.");
            }
            return;
        }
        if (requestCode != ALERT_PERMISSION) return;
        if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            ReminderManager.restore(this);
            Toast.makeText(this, "MyDay notifications enabled.", Toast.LENGTH_SHORT).show();
        } else {
            Toast.makeText(this, "Phone alerts are off. You can enable them in Android Settings → Apps → MyDay → Notifications.", Toast.LENGTH_LONG).show();
        }
        alertPermissionChanged();
    }

    private void alertPermissionChanged() {
        if (web != null && loaded) {
            web.evaluateJavascript("window.RunningTabReminders?.onPermissionChanged();", null);
        }
    }

    private void handleTodoCalendar(String raw, JavaScriptReplyProxy reply) {
        if (raw == null || raw.length() > 8000 || calendarQueries.isShutdown()) return;
        try {
            JSONObject req = new JSONObject(raw);
            if ("widgetWeekLayout".equals(req.optString("action"))) {
                if (req.opt("columns") instanceof Boolean)
                    SnapshotStore.setWeekColumns(this, req.optBoolean("columns"));
                if (req.opt("rolling") instanceof Boolean)
                    SnapshotStore.setRollingWeek(this, req.optBoolean("rolling"));
                if (req.opt("openingMode") instanceof String)
                    SnapshotStore.setDefaultCalendarMode(this, req.optString("openingMode"));
                reply.postMessage(new JSONObject()
                        .put("widgetCalendarDefault", SnapshotStore.defaultCalendarMode(this))
                        .put("widgetWeekColumns", SnapshotStore.weekColumns(this))
                        .put("widgetRollingWeek", SnapshotStore.rollingWeek(this)).toString());
                return;
            }
            var prefs = getPreferences(MODE_PRIVATE);
            String action = req.optString("action");
            switch (action) {
                case "enable", "disable" -> {
                    prefs.edit().putBoolean(TODO_CALENDAR_ENABLED, "enable".equals(action)).apply();
                    todoCalendarSessionVisibility = null;
                }
                case "showForSession", "hideForSession" ->
                    todoCalendarSessionVisibility = "showForSession".equals(action);
                case "allow" -> {}
                case "select" -> {
                    JSONArray ids = req.getJSONArray("selection");
                    Set<String> clean = new HashSet<>();
                    for (int i = 0; i < ids.length() && i < 400; i++) {
                        String value = ids.optString(i);
                        if (value.matches("[0-9]{1,19}")) clean.add(value);
                    }
                    prefs.edit().putStringSet(TODO_CALENDAR_SELECTION, clean).apply();
                }
                case "read" -> {}
                default -> { return; }
            }
            boolean defaultEnabled = prefs.getBoolean(TODO_CALENDAR_ENABLED, false);
            boolean enabled = todoCalendarSessionVisibility == null
                    ? defaultEnabled : todoCalendarSessionVisibility;
            if (enabled && ("enable".equals(action) || "showForSession".equals(action) || "allow".equals(action))
                    && !DeviceCalendar.allowed(this) && !todoCalendarPermissionPending) {
                todoCalendarPermissionPending = true;
                requestPermissions(new String[]{Manifest.permission.READ_CALENDAR}, TODO_CALENDAR_PERMISSION);
            }
            Set<String> chosen = prefs.getStringSet(TODO_CALENDAR_SELECTION, null);
            int requestId = req.optInt("id");
            long start = req.optLong("start"), end = req.optLong("end");
            long now = System.currentTimeMillis(), day = 86_400_000L;
            boolean validRange = start >= now - 2 * day && start <= now + day
                    && end > start && end <= start + 92 * day;
            calendarQueries.execute(() -> {
                String payload;
                try {
                    boolean allowed = DeviceCalendar.allowed(this);
                    JSONObject result = new JSONObject().put("id", requestId).put("enabled", enabled)
                            .put("defaultEnabled", defaultEnabled).put("allowed", allowed).put("daysAhead", 90);
                    if (enabled && allowed) {
                        JSONArray available = DeviceCalendar.calendars(this);
                        Set<String> selected = new HashSet<>();
                        for (int i = 0; i < available.length(); i++) {
                            JSONObject entry = available.getJSONObject(i);
                            String id = entry.getString("id");
                            boolean use = chosen == null || chosen.contains(id);
                            entry.put("selected", use);
                            if (use) selected.add(id);
                        }
                        result.put("calendars", available);
                        if (validRange && !selected.isEmpty()) {
                            JSONObject events = new JSONObject(DeviceCalendar.read(this, requestId, start, end, selected));
                            result.put("events", events.optJSONArray("events")).put("status", events.optString("status"));
                        }
                    }
                    payload = result.toString();
                } catch (Exception ex) {
                    payload = "{\"id\":" + requestId + ",\"status\":\"error\",\"enabled\":" + enabled + ",\"defaultEnabled\":" + defaultEnabled + "}";
                }
                String response = payload;
                runOnUiThread(() -> {
                    if (web != null && web.getUrl() != null && isTrusted(Uri.parse(web.getUrl()))) {
                        try { reply.postMessage(response); } catch (RuntimeException ignored) {}
                    }
                });
            });
        } catch (Exception ignored) {}
    }

    private final class BrowserBridge {
        @JavascriptInterface public void setWidgetPalette(String name) {
            runOnUiThread(() -> {
                if (web != null && web.getUrl() != null && isTrusted(Uri.parse(web.getUrl())))
                    SnapshotStore.setAppPalette(MainActivity.this, name);
            });
        }
        @JavascriptInterface public void snapshot(String money, String todo, String shopping) {
            runOnUiThread(() -> {
                SnapshotStore.save(MainActivity.this, money, todo, shopping);
                ReminderManager.sync(MainActivity.this, todo);
            });
        }
        // Keep the bridge signature for older cached web pages; the widget
        // still needs store names, but location data is never processed.
        @JavascriptInterface public void shoppingStores(String stores,String unusedShopping,boolean unusedAlerts){
            runOnUiThread(()->SnapshotStore.saveStores(MainActivity.this,stores));
        }
        @JavascriptInterface public void startThought(int id) { runOnUiThread(() -> MainActivity.this.startThought(id)); }
        @JavascriptInterface public void stopThought(int id) { runOnUiThread(() -> {
            if (thoughtId == id && thoughtRecognizer != null) {
                try { thoughtRecognizer.stopListening(); } catch (Exception e) { finishThought(id, "error", "Could not stop dictation."); }
            } else if (pendingThoughtId == id) { pendingThoughtId = -1; thoughtEvent(id, "final", ""); }
        }); }
        @JavascriptInterface public void cancelThought(int id) { runOnUiThread(() -> {
            if (pendingThoughtId == id) pendingThoughtId = -1;
            if (thoughtId == id) releaseThought();
        }); }
        @JavascriptInterface public void dictate() {
            runOnUiThread(MainActivity.this::startDictation);
        }
        @JavascriptInterface public void exportBackup(String json, String filename) {
            runOnUiThread(() -> beginBackupExport(json, filename));
        }
        @JavascriptInterface public void importBackup() {
            runOnUiThread(MainActivity.this::beginBackupImport);
        }
        @JavascriptInterface public void connectGoogle() {
            runOnUiThread(() -> authorizeGoogle(true));
        }
        @JavascriptInterface public void refreshGoogle() {
            runOnUiThread(() -> authorizeGoogle(false));
        }
        @JavascriptInterface public void disconnectGoogle() {
            runOnUiThread(MainActivity.this::disconnectGoogle);
        }
        @JavascriptInterface public boolean supportsBillReminders() { return true; }
        @JavascriptInterface public boolean notificationPermissionGranted() {
            return ReminderManager.canNotify(MainActivity.this);
        }
        @JavascriptInterface public boolean remindersEnabled() {
            return ReminderManager.remindersEnabled(MainActivity.this);
        }
        @JavascriptInterface public void setRemindersEnabled(boolean enabled) {
            runOnUiThread(() -> {
                ReminderManager.setRemindersEnabled(MainActivity.this, enabled);
                alertPermissionChanged();
            });
        }
        @JavascriptInterface public void enableNotifications() {
            runOnUiThread(MainActivity.this::askForNotifications);
        }
        @JavascriptInterface public void addCalendarEvent(String title, String due, String time, String body) {
            runOnUiThread(() -> ReminderManager.openCalendar(MainActivity.this, title, due, time, body));
        }
    }

    private void injectBridge() {
        // MyDay stays a regular, updatable GitHub Pages app in this WebView.
        // Native storage snapshots update the widget without using location services.
        String script = """
            (function(){
             document.getElementById('agendaHandle')?.remove();
             document.getElementById('agendaDrawer')?.remove();
             if (!window.RunningTabAndroid || window.__rtBridgeReady) {
               window.__rtWidgetSnapshot?.(); return;
             }
             window.__rtBridgeReady=true;
             const palette = window.MyDayTheme?.current?.();
             if (palette) window.RunningTabAndroid.setWidgetPalette(palette);
             const keys=['running-tab-simple-v1','running-tab-todo-v1','running-tab-shopping-v1','running-tab-stores-v1'];
             const sync=()=>{
               try {
                 const money=localStorage.getItem(keys[0])||'[]';
                 const todo=localStorage.getItem(keys[1])||'[]';
                 window.RunningTabAndroid.snapshot(money,
                   window.MyDayBills?.snapshot(todo,money)??todo,
                   localStorage.getItem(keys[2])||'[]');
                 window.RunningTabAndroid.shoppingStores(
                   localStorage.getItem(keys[3])||'[]',
                   localStorage.getItem(keys[2])||'[]',
                   false);
               } catch(e){}
             };
             window.__rtWidgetSnapshot=sync;
             const set=Storage.prototype.setItem;
             Storage.prototype.setItem=function(k,v){
               const result=set.call(this,k,v);
               if(keys.includes(k))queueMicrotask(sync);
               return result;
             };
             const remove=Storage.prototype.removeItem;
             Storage.prototype.removeItem=function(k){
               const result=remove.call(this,k);
               if(keys.includes(k))queueMicrotask(sync);
               return result;
             };
             window.addEventListener('runningtab:todo-changed',sync);
             window.addEventListener('runningtab:shopping-changed',sync);
             window.addEventListener('pageshow',sync);
             document.addEventListener('visibilitychange',()=>{
               if(!document.hidden)sync();
             });
             setInterval(sync,5000);
             const mic=document.getElementById('mic');
             if(mic){
               mic.disabled=false;
               mic.textContent='🎤 Dictate';
               window.RunningTabFlow?.updateNextAction();
               const status=document.getElementById('micStatus');
               if(status)status.textContent='';
               mic.addEventListener('click',function(e){
                 e.preventDefault();
                 e.stopImmediatePropagation();
                 window.RunningTabAndroid.dictate();
               },true);
             }
             sync();
            })();
            """;
        web.evaluateJavascript(script, null);
    }

    // Android WebView cannot reliably download blob: URLs. Instead use Android's
    // document picker so the user chooses a file location and the app writes JSON.
    private void beginBackupExport(String json, String filename) {
        if (backupToSave != null) {
            notifyBackup(false, "A backup save is already in progress.");
            return;
        }
        if (json == null || json.isEmpty() || json.length() > 15000000) {
            notifyBackup(false, "Backup is empty or too large.");
            return;
        }
        try {
            JSONObject parsed = new JSONObject(json);
            if (!"running-tab-backup".equals(parsed.optString("format"))) {
                notifyBackup(false, "Invalid MyDay backup format.");
                return;
            }
            backupToSave = json;
            String cleanName = filename == null ? "running-tab-backup.json"
                    : filename.replaceAll("[^A-Za-z0-9._-]", "_");
            backupName = cleanName.endsWith(".json") ? cleanName : cleanName + ".json";
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("application/json");
            intent.putExtra(Intent.EXTRA_TITLE, backupName);
            startActivityForResult(intent, BACKUP_PICKER);
        } catch (Exception ex) {
            backupToSave = null;
            backupName = null;
            notifyBackup(false, "Could not open the Android Save As picker.");
        }
    }

    private void finishBackupExport(int resultCode, Intent data) {
        String payload = backupToSave;
        String name = backupName;
        backupToSave = null;
        backupName = null;
        if (payload == null) return;
        if (resultCode != RESULT_OK || data == null || data.getData() == null) {
            notifyBackup(false, "Save cancelled. No backup file was created.");
            return;
        }
        Uri uri = data.getData();
        try {
            byte[] bytes = payload.getBytes(StandardCharsets.UTF_8);
            try (OutputStream output = getContentResolver().openOutputStream(uri, "wt")) {
                if (output == null) throw new IllegalStateException("No output stream available");
                output.write(bytes);
                output.flush();
            }
            notifyBackup(true, name == null ? "JSON backup file" : name);
        } catch (Exception ex) {
            notifyBackup(false, "Android couldn't write the selected file: " + ex.getMessage());
        }
    }

    private void notifyBackup(boolean success, String message) {
        if (web != null) {
            web.evaluateJavascript(
                    "window.RunningTabBackup?.onNativeExportResult("
                    + success + "," + JSONObject.quote(message) + ");", null);
        }
        Toast.makeText(this, success ? "Backup saved to selected folder." : message,
                Toast.LENGTH_LONG).show();
    }

    // Read the chosen JSON with Android's Storage Access Framework. This avoids
    // WebView's file-input/provider restrictions and needs no broad storage access.
    private void beginBackupImport() {
        try {
            Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            pick.addCategory(Intent.CATEGORY_OPENABLE);
            // Samsung and Drive providers may report JSON as application/octet-stream.
            pick.setType("*/*");
            startActivityForResult(pick, RESTORE_PICKER);
        } catch (Exception ex) {
            notifyImportError("Could not open the Android document picker.");
        }
    }

    private void finishBackupImport(int resultCode, Intent data) {
        if (resultCode != RESULT_OK || data == null || data.getData() == null) {
            notifyImportError("File selection cancelled; no entries changed.");
            return;
        }
        final Uri uri = data.getData();
        // Cloud-provider reads can be slow; never block the main Android UI thread.
        new Thread(() -> {
            try (InputStream stream = getContentResolver().openInputStream(uri);
                 ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                if (stream == null) throw new IllegalStateException("Cannot open selected file.");
                byte[] buffer = new byte[8192];
                int n;
                while ((n = stream.read(buffer)) != -1) {
                    if (output.size() + n > MAX_BACKUP_BYTES)
                        throw new IllegalArgumentException("File is too large (15 MB maximum).");
                    output.write(buffer, 0, n);
                }
                byte[] bytes = output.toByteArray();
                if (bytes.length >= 2 && bytes[0] == 0x50 && bytes[1] == 0x4b)
                    throw new IllegalArgumentException("That's an APK or ZIP, not a MyDay JSON backup.");
                String json = new String(bytes, StandardCharsets.UTF_8);
                if (!json.isEmpty() && json.charAt(0) == '\uFEFF') json = json.substring(1);
                JSONObject parsed;
                try { parsed = new JSONObject(json); }
                catch (Exception e) { throw new IllegalArgumentException("The selected file is not valid JSON."); }
                if (!"running-tab-backup".equals(parsed.optString("format")))
                    throw new IllegalArgumentException("This file isn't a MyDay data backup.");
                final String contents = json;
                runOnUiThread(() -> sendImportToWeb(contents, 0, true));
            } catch (Exception ex) {
                String error = ex.getMessage() == null ? "Cannot read the selected backup." : ex.getMessage();
                runOnUiThread(() -> notifyImportError(error));
            }
        }, "RunningTabRestore").start();
    }

    private void sendImportToWeb(String json, int offset, boolean begin) {
        if (web == null) return;
        if (begin) {
            web.evaluateJavascript("window.RunningTabBackup?.onNativeImportBegin();",
                    ignored -> sendImportToWeb(json, offset, false));
            return;
        }
        if (offset >= json.length()) {
            web.evaluateJavascript("window.RunningTabBackup?.onNativeImportEnd();", null);
            return;
        }
        // Bridge the data in ordered, acknowledged chunks to avoid WebView's
        // JavaScript/IPC payload limits for lengthy notes and many entries.
        int end = Math.min(offset + 16384, json.length());
        String js = "window.RunningTabBackup?.onNativeImportChunk("
                + JSONObject.quote(json.substring(offset, end)) + ");";
        web.evaluateJavascript(js, ignored -> sendImportToWeb(json, end, false));
    }

    private void notifyImportError(String message) {
        if (web != null) {
            web.evaluateJavascript("window.RunningTabBackup?.onNativeImportError("
                    + JSONObject.quote(message) + ");", null);
        }
        Toast.makeText(this, "Restore failed: " + message, Toast.LENGTH_LONG).show();
    }

    // Native account selection, authorization, and consent happen in Play
    // Services, outside the embedded browser. No token is stored on disk.
    private void authorizeGoogle(boolean userInitiated) {
        if (web == null || !loaded || !isTrusted(Uri.parse(web.getUrl()))) return;
        if (googleAuthBusy || googleConsentPending) return;
        if (!userInitiated && !getPreferences(MODE_PRIVATE)
                .getBoolean(GOOGLE_AUTH_PREF, false)) return;
        googleAuthBusy = true;
        notifyGoogleStatus("Connecting to Google Drive…");
        try {
            AuthorizationRequest request = AuthorizationRequest.builder()
                .setRequestedScopes(GOOGLE_SCOPES)
                .build();
            Identity.getAuthorizationClient(this).authorize(request)
                .addOnSuccessListener(auth -> {
                    googleAuthBusy = false;
                    if (auth.hasResolution()) {
                        if (!userInitiated) {
                            notifyGoogleStatus("Google permission needs renewal. Tap Connect Google.");
                            return;
                        }
                        try {
                            googleConsentPending = true;
                            startIntentSenderForResult(
                                auth.getPendingIntent().getIntentSender(),
                                GOOGLE_AUTH_PICKER, null, 0, 0, 0);
                        } catch (IntentSender.SendIntentException e) {
                            googleConsentPending = false;
                            notifyGoogleStatus("Could not open Google consent. Try again.");
                        }
                    } else {
                        acceptGoogleAuthorization(auth);
                    }
                })
                .addOnFailureListener(error -> {
                    googleAuthBusy = false;
                    notifyGoogleStatus("Google sign-in unavailable: "
                        + (error.getMessage() == null ? "Try again online." : error.getMessage()));
                });
        } catch (Exception e) {
            googleAuthBusy = false;
            notifyGoogleStatus("Google authorization could not start: " + e.getMessage());
        }
    }

    private void acceptGoogleAuthorization(AuthorizationResult result) {
        String token = result == null ? null : result.getAccessToken();
        List<String> scopes = result == null ? null : result.getGrantedScopes();
        if (token == null || token.isEmpty() || scopes == null
                || !scopes.contains("https://www.googleapis.com/auth/drive.appdata")
                || !scopes.contains("openid")
                || !scopes.contains("email")) {
            notifyGoogleStatus("Google did not grant all needed permissions. Tap Connect Google.");
            return;
        }
        getPreferences(MODE_PRIVATE).edit().putBoolean(GOOGLE_AUTH_PREF, true).apply();
        if (web != null && isTrusted(Uri.parse(web.getUrl()))) {
            web.evaluateJavascript(
                "window.RunningTabNativeAuth?.onToken(" + JSONObject.quote(token) + ");", null);
        }
    }

    private void notifyGoogleStatus(String message) {
        if (web != null && isTrusted(Uri.parse(web.getUrl()))) {
            web.evaluateJavascript("window.RunningTabNativeAuth?.onStatus("
                    + JSONObject.quote(message) + ");", null);
        }
    }

    private void disconnectGoogle() {
        // Disconnect never erases locally saved entries or sync baselines.
        getPreferences(MODE_PRIVATE).edit().putBoolean(GOOGLE_AUTH_PREF, false).apply();
        googleAuthBusy = false;
        googleConsentPending = false;
        if (web != null && isTrusted(Uri.parse(web.getUrl()))) {
            web.evaluateJavascript(
                "window.RunningTabNativeAuth?.onDisconnected('Google disconnected; local data kept.');",
                null);
        }
        try {
            RevokeAccessRequest revoke = RevokeAccessRequest.builder()
                .setScopes(GOOGLE_SCOPES)
                .build();
            Identity.getAuthorizationClient(this).revokeAccess(revoke)
                .addOnFailureListener(error ->
                    notifyGoogleStatus("Disconnected locally. Google permission revocation may need retry."));
        } catch (Exception e) {
            notifyGoogleStatus("Disconnected locally. Google permission revocation may need retry.");
        }
    }

    private void startDictation() {
        try {
            if (web != null) {
                web.clearFocus();
                InputMethodManager keyboard =
                    (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
                if (keyboard != null) {
                    keyboard.hideSoftInputFromWindow(web.getWindowToken(), 0);
                }
            }
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-CA");
            intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Tell MyDay");
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            startActivityForResult(intent, SPEECH_PICKER);
        } catch (ActivityNotFoundException ex) {
            if (web != null) web.evaluateJavascript(
                "window.RunningTabFlow?.cancelEditorDictation();", null);
            Toast.makeText(this, "No speech recognizer found. Use your Samsung keyboard microphone.", Toast.LENGTH_LONG).show();
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent result) {
        super.onActivityResult(requestCode, resultCode, result);
        if (requestCode == BACKUP_PICKER) {
            finishBackupExport(resultCode, result);
        } else if (requestCode == RESTORE_PICKER) {
            finishBackupImport(resultCode, result);
        } else if (requestCode == GOOGLE_AUTH_PICKER) {
            googleConsentPending = false;
            if (resultCode == RESULT_OK && result != null) {
                try {
                    AuthorizationResult authorization =
                        Identity.getAuthorizationClient(this).getAuthorizationResultFromIntent(result);
                    acceptGoogleAuthorization(authorization);
                } catch (ApiException error) {
                    notifyGoogleStatus("Google authorization failed: " + error.getStatusCode());
                }
            } else {
                notifyGoogleStatus("Google permission not granted. Local data remains available.");
            }
        } else if (requestCode == FILE_PICKER) {
            if (fileCallback != null) {
                Uri[] picked = resultCode == RESULT_OK && result != null && result.getData() != null
                        ? new Uri[]{result.getData()} : null;
                fileCallback.onReceiveValue(picked);
                fileCallback = null;
            }
        } else if (requestCode == SPEECH_PICKER) {
            ArrayList<String> words = resultCode == RESULT_OK && result != null
                ? result.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS) : null;
            if (web != null) {
                if (words != null && !words.isEmpty()) {
                    String safe = JSONObject.quote(words.get(0));
                    web.evaluateJavascript(
                            "window.RunningTabFlow?.acceptDictation(" + safe + ");", null);
                } else {
                    web.evaluateJavascript("window.RunningTabFlow?.cancelEditorDictation();", null);
                }
            }
        }
    }

    private void thoughtEvent(int id, String type, String value) {
        if (web != null && loaded && isTrusted(Uri.parse(web.getUrl()))) web.evaluateJavascript(
            "window.MyDayLongNote?.nativeEvent(" + id + "," + JSONObject.quote(type) + "," + JSONObject.quote(value) + ");", null);
    }

    private void releaseThought() {
        SpeechRecognizer old = thoughtRecognizer;
        thoughtRecognizer = null; thoughtId = -1;
        if (old != null) {
            try { old.cancel(); } catch (Exception ignored) {}
            try { old.destroy(); } catch (Exception ignored) {}
        }
    }

    private void finishThought(int id, String type, String text) {
        if (thoughtId != id) return;
        releaseThought(); thoughtEvent(id, type, text);
    }

    private static String thoughtText(Bundle result) {
        ArrayList<String> words = result == null ? null : result.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return words == null || words.isEmpty() || words.get(0) == null ? "" : words.get(0);
    }

    private void startThought(int id) {
        if (web == null || !loaded || !isTrusted(Uri.parse(web.getUrl()))) return;
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            pendingThoughtId = id;
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, THOUGHT_PERMISSION);
            return;
        }
        if (thoughtRecognizer != null) releaseThought();
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            thoughtEvent(id, "error", "No speech recognition service is available."); return;
        }
        thoughtId = id;
        try {
            thoughtRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
            thoughtRecognizer.setRecognitionListener(new RecognitionListener() {
                public void onReadyForSpeech(Bundle params) { if (thoughtId == id) thoughtEvent(id, "ready", ""); }
                public void onBeginningOfSpeech() {}
                public void onRmsChanged(float rmsdB) {}
                public void onBufferReceived(byte[] buffer) {}
                public void onEndOfSpeech() { if (thoughtId == id) thoughtEvent(id, "processing", ""); }
                public void onError(int error) {
                    if (error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT)
                        finishThought(id, "final", "");
                    else finishThought(id, "error", "Dictation stopped (" + error + "). Try Dictate.");
                }
                public void onResults(Bundle results) { finishThought(id, "final", thoughtText(results)); }
                public void onPartialResults(Bundle partial) { if (thoughtId == id) thoughtEvent(id, "partial", thoughtText(partial)); }
                public void onEvent(int type, Bundle params) {}
            });
            Intent request = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            request.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            request.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-CA");
            request.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
            request.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            thoughtRecognizer.startListening(request);
        } catch (Exception e) { finishThought(id, "error", "Could not start speech recognition."); }
    }

    @Override protected void onStop() {
        if (thoughtId >= 0) finishThought(thoughtId, "final", "");
        super.onStop();
    }

    @Override public void onBackPressed() {
        if (web != null && loaded) {
            web.evaluateJavascript("window.MyDayLongNote?.isOpen() ? (window.MyDayLongNote.close(), true) : false", value -> {
                if ("true".equals(value)) return;
                if (web != null && web.canGoBack()) web.goBack();
                else MainActivity.super.onBackPressed();
            });
        } else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        calendarQueries.shutdownNow();
        releaseThought(); pendingThoughtId = -1;
        backupToSave = null;
        backupName = null;
        if (fileCallback != null) { fileCallback.onReceiveValue(null); fileCallback = null; }
        if (web != null) {
            web.removeJavascriptInterface("RunningTabAndroid");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}

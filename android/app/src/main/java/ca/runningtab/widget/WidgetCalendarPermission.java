package ca.runningtab.widget;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.provider.Settings;
import android.net.Uri;
import android.app.AlertDialog;

/** Only the system permission flow can open a screen from the widget calendar. */
public final class WidgetCalendarPermission extends Activity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (DeviceCalendar.allowed(this)) { refreshAndFinish(); return; }
        if (state != null) return;
        requestPermissions(new String[]{Manifest.permission.READ_CALENDAR}, 1);
    }

    @Override public void onRequestPermissionsResult(int id, String[] permissions, int[] grants) {
        super.onRequestPermissionsResult(id, permissions, grants);
        if (DeviceCalendar.allowed(this) || grants.length == 0 ||
                shouldShowRequestPermissionRationale(Manifest.permission.READ_CALENDAR)) {
            refreshAndFinish();
            return;
        }
        new AlertDialog.Builder(this)
                .setMessage("Allow Calendar in Android settings to show your events in the MyDay widget.")
                .setNegativeButton("Not now", (dialog, which) -> refreshAndFinish())
                .setPositiveButton("Settings", (dialog, which) -> {
                    startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.fromParts("package", getPackageName(), null)));
                    refreshAndFinish();
                })
                .setOnCancelListener(dialog -> refreshAndFinish()).show();
    }

    private void refreshAndFinish() {
        RunningTabWidget.refreshAll(this);
        finish();
    }
}

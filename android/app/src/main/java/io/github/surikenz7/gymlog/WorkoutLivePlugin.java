package io.github.surikenz7.gymlog;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** Bridge for src/native/live.ts: the workout on the lock screen + the rest-over alarm. */
@CapacitorPlugin(
    name = "WorkoutLive",
    permissions = { @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications") }
)
public class WorkoutLivePlugin extends Plugin {

    private boolean openPending = false;

    @Override
    public void load() {
        Intent i = getActivity().getIntent();
        if (i != null && WorkoutNotifications.ACTION_OPEN.equals(i.getAction())) openPending = true;
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (WorkoutNotifications.ACTION_OPEN.equals(intent.getAction())) notifyListeners("open", new JSObject(), true);
    }

    /** true once if the app was started by tapping the workout notification */
    @PluginMethod
    public void wasOpened(PluginCall call) {
        JSObject r = new JSObject();
        r.put("opened", openPending);
        openPending = false;
        call.resolve(r);
    }

    @PluginMethod
    public void requestNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) {
            granted(call);
            return;
        }
        requestPermissionForAlias("notifications", call, "onPermission");
    }

    @PermissionCallback
    private void onPermission(PluginCall call) {
        granted(call);
    }

    private void granted(PluginCall call) {
        JSObject r = new JSObject();
        r.put("granted", Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED);
        call.resolve(r);
    }

    /**
     * { title, text, startAt, restEndAt?, alarm?, doneTitle, doneText, afterText, sound,
     *   chLive, chRest, chRestSilent }
     */
    @PluginMethod
    public void update(PluginCall call) {
        Context c = getContext();
        WorkoutNotifications.channels(c, call.getString("chLive", "Workout"), call.getString("chRest", "Rest timer"), call.getString("chRestSilent", "Rest timer (silent)"));
        String title = call.getString("title", "");
        long startAt = num(call, "startAt");
        long restEndAt = num(call, "restEndAt");
        WorkoutNotifications.postLive(c, title, call.getString("text", ""), startAt, restEndAt);
        if (Boolean.TRUE.equals(call.getBoolean("alarm", false)) && restEndAt > System.currentTimeMillis()) {
            Bundle x = new Bundle();
            x.putString("title", title);
            x.putString("doneTitle", call.getString("doneTitle", ""));
            x.putString("doneText", call.getString("doneText", ""));
            x.putString("afterText", call.getString("afterText", ""));
            x.putLong("startAt", startAt);
            x.putBoolean("sound", Boolean.TRUE.equals(call.getBoolean("sound", true)));
            WorkoutNotifications.scheduleRestAlarm(c, restEndAt, x);
        }
        call.resolve();
    }

    /** Android 12+: "Alarms & reminders" allowed? Without it the rest alert can come up to a minute late. */
    @PluginMethod
    public void exactAlarms(PluginCall call) {
        JSObject r = new JSObject();
        r.put("allowed", Build.VERSION.SDK_INT < 31 || getContext().getSystemService(android.app.AlarmManager.class).canScheduleExactAlarms());
        call.resolve(r);
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 31) {
            Intent i = new Intent(android.provider.Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, android.net.Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
        }
        call.resolve();
    }

    /** The app is open again (it beeps itself) or the rest was skipped. */
    @PluginMethod
    public void cancelAlarm(PluginCall call) {
        WorkoutNotifications.cancelRestAlarm(getContext());
        WorkoutNotifications.cancel(getContext(), WorkoutNotifications.ID_REST);
        call.resolve();
    }

    /** Workout finished or discarded. */
    @PluginMethod
    public void clear(PluginCall call) {
        WorkoutNotifications.cancelRestAlarm(getContext());
        WorkoutNotifications.cancel(getContext(), WorkoutNotifications.ID_REST);
        WorkoutNotifications.cancel(getContext(), WorkoutNotifications.ID_LIVE);
        call.resolve();
    }

    /** Timestamps arrive as Long (too big for getInt, and getDouble skips Longs). */
    private static long num(PluginCall call, String key) {
        return (long) call.getData().optDouble(key, 0);
    }
}

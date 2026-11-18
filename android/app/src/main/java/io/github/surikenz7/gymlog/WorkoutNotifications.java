package io.github.surikenz7.gymlog;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.Bundle;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

/**
 * The running workout on the lock screen (Android 16: a "Live Update" with a timer chip in the
 * status bar) and the "rest is over" alert, which an alarm posts even when the app is asleep.
 * All texts come from the web app (already translated).
 */
final class WorkoutNotifications {

    static final String CH_LIVE = "workout";
    static final String CH_REST = "rest_done";
    static final String CH_REST_SILENT = "rest_done_silent";
    static final int ID_LIVE = 1001;
    static final int ID_REST = 1002;
    static final String ACTION_OPEN = "io.github.surikenz7.gymlog.OPEN_WORKOUT";
    private static final int ACCENT = 0xFFE5262D;

    private WorkoutNotifications() {}

    static void channels(Context c, String live, String rest, String restSilent) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        // first test builds used a "low" channel, which Android files under "Silent" and won't promote
        nm.deleteNotificationChannel("workout_live");
        // default importance (top of the shade, Live Update on Android 16) but never a sound or buzz
        NotificationChannel l = new NotificationChannel(CH_LIVE, live, NotificationManager.IMPORTANCE_DEFAULT);
        l.setSound(null, null);
        l.enableVibration(false);
        l.setShowBadge(false);
        l.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(l);

        long[] buzz = { 0, 250, 150, 250 };
        NotificationChannel r = new NotificationChannel(CH_REST, rest, NotificationManager.IMPORTANCE_HIGH);
        r.enableVibration(true);
        r.setVibrationPattern(buzz);
        r.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        r.setSound(
            RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
            new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT).build()
        );
        nm.createNotificationChannel(r);

        NotificationChannel s = new NotificationChannel(CH_REST_SILENT, restSilent, NotificationManager.IMPORTANCE_HIGH);
        s.enableVibration(true);
        s.setVibrationPattern(buzz);
        s.setSound(null, null);
        s.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(s);
    }

    static PendingIntent openIntent(Context c) {
        Intent i = new Intent(c, MainActivity.class).setAction(ACTION_OPEN).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, 1, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** title, text, startAt (ms), restEndAt (ms, 0 = not resting) */
    static void postLive(Context c, String title, String text, long startAt, long restEndAt) {
        boolean resting = restEndAt > System.currentTimeMillis();
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CH_LIVE)
            .setSmallIcon(R.drawable.ic_stat_gymlog)
            .setColor(ACCENT)
            .setContentTitle(title)
            .setContentText(text)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory("workout")
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openIntent(c))
            .setShowWhen(true)
            .setUsesChronometer(true)
            .setWhen(resting ? restEndAt : startAt)
            .setChronometerCountDown(resting)
            // Android 16+: shown as a Live Update (lock screen card + status bar chip)
            .setRequestPromotedOngoing(true);
        notify(c, ID_LIVE, b.build());
    }

    static void postRestDone(Context c, String title, String text, boolean sound) {
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, sound ? CH_REST : CH_REST_SILENT)
            .setSmallIcon(R.drawable.ic_stat_gymlog)
            .setColor(ACCENT)
            .setContentTitle(title)
            .setContentText(text)
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openIntent(c))
            .setTimeoutAfter(3 * 60 * 1000);
        if (Build.VERSION.SDK_INT < 26) b.setDefaults(sound ? Notification.DEFAULT_ALL : Notification.DEFAULT_VIBRATE);
        notify(c, ID_REST, b.build());
    }

    private static void notify(Context c, int id, Notification n) {
        try {
            NotificationManagerCompat.from(c).notify(id, n);
        } catch (SecurityException e) {
            // notifications not allowed: nothing to show
        }
    }

    static boolean liveShowing(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        for (android.service.notification.StatusBarNotification n : nm.getActiveNotifications()) if (n.getId() == ID_LIVE) return true;
        return false;
    }

    static void cancel(Context c, int id) {
        NotificationManagerCompat.from(c).cancel(id);
    }

    // ---------------------------------------------------------------- rest alarm

    private static PendingIntent alarmIntent(Context c, Bundle extras, int flags) {
        Intent i = new Intent(c, RestAlarmReceiver.class);
        if (extras != null) i.putExtras(extras);
        return PendingIntent.getBroadcast(c, 7, i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static void scheduleRestAlarm(Context c, long at, Bundle extras) {
        AlarmManager am = c.getSystemService(AlarmManager.class);
        PendingIntent pi = alarmIntent(c, extras, PendingIntent.FLAG_UPDATE_CURRENT);
        // exact when allowed ("Alarms & reminders"), otherwise as close as Android lets us
        if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
        else am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    }

    static void cancelRestAlarm(Context c) {
        PendingIntent pi = alarmIntent(c, null, PendingIntent.FLAG_NO_CREATE);
        if (pi == null) return;
        c.getSystemService(AlarmManager.class).cancel(pi);
        pi.cancel();
    }
}

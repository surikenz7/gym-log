package io.github.surikenz7.gymlog;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;

/** The rest timer ran out while the app was in the background: alert, and switch the live notification back to the workout clock. */
public class RestAlarmReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context c, Intent intent) {
        Bundle x = intent.getExtras();
        if (x == null) return;
        WorkoutNotifications.postRestDone(c, x.getString("doneTitle", ""), x.getString("doneText", ""), x.getBoolean("sound", true));
        if (WorkoutNotifications.liveShowing(c)) {
            WorkoutNotifications.postLive(c, x.getString("title", ""), x.getString("afterText", ""), x.getLong("startAt", System.currentTimeMillis()), 0);
        }
    }
}

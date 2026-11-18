package io.github.surikenz7.gymlog;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // the app's own plugins (src/native/*.ts)
        registerPlugin(WorkoutLivePlugin.class);
        super.onCreate(savedInstanceState);
    }
}

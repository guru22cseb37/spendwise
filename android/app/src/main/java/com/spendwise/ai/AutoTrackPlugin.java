package com.spendwise.ai;

import android.Manifest;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.provider.Settings;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
        name = "AutoTrack",
        permissions = {
                @Permission(
                        alias = "sms",
                        strings = {
                                Manifest.permission.RECEIVE_SMS,
                                Manifest.permission.READ_SMS,
                                Manifest.permission.POST_NOTIFICATIONS
                        }
                )
        }
)
public class AutoTrackPlugin extends Plugin {

    @PluginMethod
    public void configure(PluginCall call) {
        String userId = call.getString("userId", "");
        String webhookUrl = call.getString("webhookUrl", "");
        String webhookSecret = call.getString("webhookSecret", "");
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", true));

        SpendWiseSyncConfig.configure(getContext(), userId, webhookUrl, webhookSecret, enabled);

        JSObject res = new JSObject();
        res.put("ok", true);
        call.resolve(res);
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        boolean smsGranted = ContextCompat.checkSelfPermission(
                getContext(),
                Manifest.permission.RECEIVE_SMS
        ) == PackageManager.PERMISSION_GRANTED;

        boolean notifGranted = isNotificationServiceEnabled();

        JSObject res = new JSObject();
        res.put("smsPermission", smsGranted);
        res.put("notificationPermission", notifGranted);
        res.put("enabled", SpendWiseSyncConfig.isEnabled(getContext()));
        res.put("pendingCount", SpendWiseSyncConfig.getPendingQueue(getContext()).length());
        res.put("webhookUrl", SpendWiseSyncConfig.getWebhookUrl(getContext()));
        call.resolve(res);
    }

    @PluginMethod
    public void requestPermissions(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) {
            JSObject res = new JSObject();
            res.put("smsPermission", true);
            call.resolve(res);
            return;
        }
        requestPermissionForAlias("sms", call, "smsPermissionCallback");
    }

    @PermissionCallback
    private void smsPermissionCallback(PluginCall call) {
        boolean granted = ContextCompat.checkSelfPermission(
                getContext(),
                Manifest.permission.RECEIVE_SMS
        ) == PackageManager.PERMISSION_GRANTED;
        JSObject res = new JSObject();
        res.put("smsPermission", granted);
        call.resolve(res);
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void flushPendingQueue(PluginCall call) {
        new Thread(() -> {
            int[] result = TransactionSyncHelper.flushQueueSync(getContext());
            JSObject res = new JSObject();
            res.put("flushed", result[0]);
            res.put("remaining", result[1]);
            call.resolve(res);
        }).start();
    }

    private boolean isNotificationServiceEnabled() {
        String pkgName = getContext().getPackageName();
        String flat = Settings.Secure.getString(
                getContext().getContentResolver(),
                "enabled_notification_listeners"
        );
        if (flat == null || flat.isEmpty()) return false;
        String[] names = flat.split(":");
        for (String name : names) {
            ComponentName cn = ComponentName.unflattenFromString(name);
            if (cn != null && pkgName.equals(cn.getPackageName())) {
                return true;
            }
        }
        return false;
    }
}

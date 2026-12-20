package com.spendwise.ai;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

public class PaymentNotificationListener extends NotificationListenerService {
    private static final Set<String> PAYMENT_AND_SMS_PACKAGES = new HashSet<>(Arrays.asList(
            // UPI & Payment Apps
            "com.google.android.apps.nbu.paisa.user", // Google Pay (GPay)
            "com.phonepe.app",                        // PhonePe
            "net.one97.paytm",                        // Paytm
            "in.org.npci.upiapp",                     // BHIM
            "in.amazon.mShop.android.shopping",       // Amazon Pay
            "com.dreamplug.androidapp",               // CRED
            // SMS Apps
            "com.google.android.apps.messaging",
            "com.android.mms",
            "com.samsung.android.messaging",
            "com.coloros.mms",
            "com.oplus.mms",
            "com.oneplus.mms",
            "com.vivo.mms",
            "com.miui.mms"
    ));

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;
        String pkg = sbn.getPackageName();
        if (pkg == null || getPackageName().equals(pkg)) return;

        // Allow known payment/SMS apps OR any package containing "bank"/"upi"/"pay"
        String lowerPkg = pkg.toLowerCase();
        boolean isAllowed = PAYMENT_AND_SMS_PACKAGES.contains(pkg)
                || lowerPkg.contains("bank")
                || lowerPkg.contains("upi")
                || lowerPkg.contains("kvb");
        if (!isAllowed) return;

        Notification notification = sbn.getNotification();
        if (notification == null || notification.extras == null) return;

        Bundle extras = notification.extras;
        CharSequence titleCs = extras.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence textCs = extras.getCharSequence(Notification.EXTRA_TEXT);
        CharSequence bigTextCs = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);

        String title = titleCs != null ? titleCs.toString() : "";
        String body = bigTextCs != null ? bigTextCs.toString() : (textCs != null ? textCs.toString() : "");
        String combined = (title + " " + body).trim();

        if (!combined.isEmpty()) {
            TransactionSyncHelper.handleIncomingMessage(getApplicationContext(), combined, "android-notif:" + pkg);
        }
    }
}

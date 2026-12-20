package com.spendwise.ai;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.util.Log;

import androidx.core.app.NotificationCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class TransactionSyncHelper {
    private static final String TAG = "SpendWiseAutoSync";
    private static final String CHANNEL_ID = "spendwise_tx_alerts";
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    private static final Pattern OTP_PATTERN = Pattern.compile(
            "\\b(otp|one time password|verification code|do not share|valid for \\d+ min)\\b",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern VERB_PATTERN = Pattern.compile(
            "\\b(debited|credited|paid|sent|received|spent|withdrawn|deposited|transferred)\\b",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern AMOUNT_PATTERN = Pattern.compile(
            "(?:rs\\.?|inr|₹)\\s*([\\d,]+(?:\\.\\d{1,2})?)|([\\d,]+(?:\\.\\d{1,2})?)\\s*(?:rs\\.?|inr|₹)",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern INCOME_PATTERN = Pattern.compile(
            "\\b(credited|received|deposited|refund|cashback)\\b",
            Pattern.CASE_INSENSITIVE
    );
    private static final Pattern EXPENSE_PATTERN = Pattern.compile(
            "\\b(debited|paid|sent|spent|withdrawn)\\b",
            Pattern.CASE_INSENSITIVE
    );

    private TransactionSyncHelper() {}

    public static void handleIncomingMessage(final Context ctx, final String rawText, final String source) {
        if (rawText == null) return;
        final String text = rawText.replaceAll("\\s+", " ").trim();
        if (text.length() < 8) return;

        // Ignore OTPs, login alerts, and non-transaction messages
        if (OTP_PATTERN.matcher(text).find()) return;
        if (!VERB_PATTERN.matcher(text).find()) return;

        Matcher amountMatcher = AMOUNT_PATTERN.matcher(text);
        if (!amountMatcher.find()) return;

        String rawAmount = amountMatcher.group(1) != null ? amountMatcher.group(1) : amountMatcher.group(2);
        if (rawAmount == null) return;
        final String cleanAmount = rawAmount.replace(",", "");

        boolean isIncome = INCOME_PATTERN.matcher(text).find() && !EXPENSE_PATTERN.matcher(text).find();
        final String direction = isIncome ? "income" : "expense";
        final String fingerprint = direction + ":" + cleanAmount;

        // Skip duplicate SMS + GPay banner for the same payment within 2 minutes
        if (SpendWiseSyncConfig.isDuplicateAndMark(ctx, fingerprint)) {
            Log.d(TAG, "Skipped duplicate transaction event: " + fingerprint);
            return;
        }

        if (!SpendWiseSyncConfig.isReady(ctx)) {
            Log.d(TAG, "Auto-sync not configured yet; queueing locally.");
            try {
                JSONObject pending = new JSONObject();
                pending.put("text", text);
                pending.put("source", source);
                pending.put("amountLabel", (isIncome ? "+₹" : "-₹") + cleanAmount);
                SpendWiseSyncConfig.enqueuePending(ctx, pending);
            } catch (Exception ignored) {}
            return;
        }

        final JSONObject payload = new JSONObject();
        try {
            payload.put("text", text);
            payload.put("user_id", SpendWiseSyncConfig.getUserId(ctx));
            payload.put("source", source);
        } catch (Exception e) {
            return;
        }

        final String amountLabel = (isIncome ? "+₹" : "-₹") + cleanAmount;
        EXECUTOR.execute(() -> {
            boolean sent = postToWebhook(ctx, payload);
            if (!sent) {
                SpendWiseSyncConfig.enqueuePending(ctx, payload);
                showQuietNotification(ctx, "Queued " + amountLabel, "Will sync to SpendWise when back online.");
            } else {
                showQuietNotification(ctx, "Logged " + amountLabel, "Tap to view or edit category in SpendWise AI.");
            }
        });
    }

    public static int[] flushQueueSync(Context ctx) {
        if (!SpendWiseSyncConfig.isReady(ctx)) {
            return new int[]{0, SpendWiseSyncConfig.getPendingQueue(ctx).length()};
        }
        JSONArray queue = SpendWiseSyncConfig.getPendingQueue(ctx);
        JSONArray remaining = new JSONArray();
        int flushed = 0;

        for (int i = 0; i < queue.length(); i++) {
            JSONObject item = queue.optJSONObject(i);
            if (item == null) continue;
            try {
                if (!item.has("user_id") || item.optString("user_id").isEmpty()) {
                    item.put("user_id", SpendWiseSyncConfig.getUserId(ctx));
                }
            } catch (Exception ignored) {}

            if (postToWebhook(ctx, item)) {
                flushed++;
            } else {
                remaining.put(item);
            }
        }
        SpendWiseSyncConfig.setPendingQueue(ctx, remaining);
        return new int[]{flushed, remaining.length()};
    }

    private static boolean postToWebhook(Context ctx, JSONObject payload) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(SpendWiseSyncConfig.getWebhookUrl(ctx));
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(10_000);
            conn.setReadTimeout(10_000);
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setRequestProperty("x-webhook-secret", SpendWiseSyncConfig.getWebhookSecret(ctx));

            byte[] bytes = payload.toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = conn.getOutputStream()) {
                os.write(bytes);
            }
            int code = conn.getResponseCode();
            return code >= 200 && code < 300;
        } catch (Exception e) {
            Log.w(TAG, "Webhook post failed: " + e.getMessage());
            return false;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private static void showQuietNotification(Context ctx, String title, String message) {
        try {
            NotificationManager manager = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null) return;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel channel = new NotificationChannel(
                        CHANNEL_ID,
                        "SpendWise Auto-Logged Transactions",
                        NotificationManager.IMPORTANCE_LOW
                );
                channel.setDescription("Quiet confirmation when SpendWise logs a bank SMS or UPI alert.");
                manager.createNotificationChannel(channel);
            }

            Intent openIntent = new Intent(ctx, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pendingIntent = PendingIntent.getActivity(ctx, 0, openIntent, flags);

            NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, CHANNEL_ID)
                    .setSmallIcon(android.R.drawable.stat_notify_sync)
                    .setContentTitle(title)
                    .setContentText(message)
                    .setAutoCancel(true)
                    .setPriority(NotificationCompat.PRIORITY_LOW)
                    .setContentIntent(pendingIntent);

            manager.notify((int) (System.currentTimeMillis() & 0x7fffffff), builder.build());
        } catch (Exception ignored) {}
    }
}

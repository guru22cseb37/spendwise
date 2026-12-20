package com.spendwise.ai;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Iterator;

public final class SpendWiseSyncConfig {
    private static final String PREFS_NAME = "spendwise_auto_sync";
    private static final String KEY_USER_ID = "user_id";
    private static final String KEY_WEBHOOK_URL = "webhook_url";
    private static final String KEY_WEBHOOK_SECRET = "webhook_secret";
    private static final String KEY_ENABLED = "enabled";
    private static final String KEY_PENDING_QUEUE = "pending_queue";
    private static final String KEY_RECENT_HASHES = "recent_hashes";
    private static final long DEDUPE_WINDOW_MS = 120_000L; // 2 minutes

    private SpendWiseSyncConfig() {}

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static void configure(Context ctx, String userId, String webhookUrl, String secret, boolean enabled) {
        SharedPreferences.Editor ed = prefs(ctx).edit();
        ed.putString(KEY_USER_ID, userId != null ? userId.trim() : "");
        ed.putString(KEY_WEBHOOK_URL, webhookUrl != null ? webhookUrl.trim() : "");
        ed.putString(KEY_WEBHOOK_SECRET, secret != null ? secret.trim() : "");
        ed.putBoolean(KEY_ENABLED, enabled);
        ed.apply();
    }

    public static String getUserId(Context ctx) {
        return prefs(ctx).getString(KEY_USER_ID, "");
    }

    public static String getWebhookUrl(Context ctx) {
        return prefs(ctx).getString(KEY_WEBHOOK_URL, "");
    }

    public static String getWebhookSecret(Context ctx) {
        return prefs(ctx).getString(KEY_WEBHOOK_SECRET, "");
    }

    public static boolean isEnabled(Context ctx) {
        return prefs(ctx).getBoolean(KEY_ENABLED, false);
    }

    public static boolean isReady(Context ctx) {
        return isEnabled(ctx)
                && !getUserId(ctx).isEmpty()
                && !getWebhookUrl(ctx).isEmpty()
                && !getWebhookSecret(ctx).isEmpty();
    }

    /**
     * Prevents duplicate logging when BOTH a bank SMS (e.g. JK-KVBUP1-S) and a
     * GPay/PhonePe notification fire for the exact same payment within 2 minutes.
     */
    public static synchronized boolean isDuplicateAndMark(Context ctx, String fingerprint) {
        long now = System.currentTimeMillis();
        JSONObject recent;
        try {
            recent = new JSONObject(prefs(ctx).getString(KEY_RECENT_HASHES, "{}"));
        } catch (Exception e) {
            recent = new JSONObject();
        }

        // Prune expired entries
        Iterator<String> keys = recent.keys();
        JSONObject cleaned = new JSONObject();
        while (keys.hasNext()) {
            String k = keys.next();
            long ts = recent.optLong(k, 0L);
            if (now - ts < DEDUPE_WINDOW_MS) {
                try { cleaned.put(k, ts); } catch (Exception ignored) {}
            }
        }

        if (cleaned.has(fingerprint)) {
            return true;
        }

        try { cleaned.put(fingerprint, now); } catch (Exception ignored) {}
        prefs(ctx).edit().putString(KEY_RECENT_HASHES, cleaned.toString()).apply();
        return false;
    }

    public static synchronized void enqueuePending(Context ctx, JSONObject payload) {
        JSONArray queue = getPendingQueue(ctx);
        queue.put(payload);
        // Cap queue at 100 entries
        while (queue.length() > 100) {
            queue.remove(0);
        }
        prefs(ctx).edit().putString(KEY_PENDING_QUEUE, queue.toString()).apply();
    }

    public static synchronized JSONArray getPendingQueue(Context ctx) {
        try {
            return new JSONArray(prefs(ctx).getString(KEY_PENDING_QUEUE, "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    public static synchronized void setPendingQueue(Context ctx, JSONArray queue) {
        prefs(ctx).edit().putString(KEY_PENDING_QUEUE, queue.toString()).apply();
    }
}

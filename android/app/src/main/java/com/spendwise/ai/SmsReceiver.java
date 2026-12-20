package com.spendwise.ai;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.provider.Telephony;
import android.telephony.SmsMessage;

public class SmsReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) {
            return;
        }
        try {
            SmsMessage[] messages = Telephony.Sms.Intents.getMessagesFromIntent(intent);
            if (messages == null || messages.length == 0) return;

            StringBuilder fullBody = new StringBuilder();
            String sender = "";
            for (SmsMessage msg : messages) {
                if (msg == null) continue;
                if (sender.isEmpty() && msg.getOriginatingAddress() != null) {
                    sender = msg.getOriginatingAddress();
                }
                if (msg.getMessageBody() != null) {
                    fullBody.append(msg.getMessageBody()).append(" ");
                }
            }

            String combined = (sender + " " + fullBody).trim();
            TransactionSyncHelper.handleIncomingMessage(context.getApplicationContext(), combined, "android-sms");
        } catch (Exception ignored) {
            Bundle extras = intent.getExtras();
            if (extras != null) {
                Object[] pdus = (Object[]) extras.get("pdus");
                if (pdus != null) {
                    StringBuilder sb = new StringBuilder();
                    for (Object pdu : pdus) {
                        SmsMessage msg = SmsMessage.createFromPdu((byte[]) pdu);
                        if (msg != null && msg.getMessageBody() != null) {
                            sb.append(msg.getMessageBody()).append(" ");
                        }
                    }
                    TransactionSyncHelper.handleIncomingMessage(context.getApplicationContext(), sb.toString(), "android-sms");
                }
            }
        }
    }
}

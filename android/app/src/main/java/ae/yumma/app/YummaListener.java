package ae.yumma.app;

import android.app.Notification;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Checks each new WhatsApp, Messages or Gmail notification with Yumma, once the person has allowed
 * notification access. The text is sent to the person's own Yumma, checked and dropped; nothing is stored.
 * If it needs attention, Yumma shows its own alert; tapping it opens the full check with the hologram.
 */
public class YummaListener extends NotificationListenerService {
    private final ExecutorService pool = Executors.newSingleThreadExecutor();
    private final Map<String, Long> recent = new LinkedHashMap<String, Long>(64, 0.75f, true) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Long> eldest) {
            return size() > 64;
        }
    };

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            if (!Prefs.watching(this) || sbn == null) return;
            String pkg = sbn.getPackageName();
            String app = Prefs.label(pkg);
            if (app == null) return;
            if (!Prefs.channelOn(this, pkg)) return;
            Notification n = sbn.getNotification();
            if (n == null || n.extras == null) return;
            if ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
            Bundle ex = n.extras;

            String sender = text(ex.getCharSequence(Notification.EXTRA_TITLE));
            String message = null;
            Parcelable[] msgs = ex.getParcelableArray(Notification.EXTRA_MESSAGES);
            if (msgs != null && msgs.length > 0 && msgs[msgs.length - 1] instanceof Bundle) {
                Bundle last = (Bundle) msgs[msgs.length - 1];
                message = text(last.getCharSequence("text"));
                String who = text(last.getCharSequence("sender"));
                if (!who.isEmpty()) sender = who;
            }
            if (message == null || message.isEmpty()) message = text(ex.getCharSequence(Notification.EXTRA_BIG_TEXT));
            if (message.isEmpty()) message = text(ex.getCharSequence(Notification.EXTRA_TEXT));
            message = message.trim();
            if (message.length() < 6) return;
            String lower = message.toLowerCase();
            if (lower.matches("^\\d+ new messages?.*") || lower.startsWith("checking for new messages") || lower.contains("messages from ")) return;

            String key = pkg + "|" + sender + "|" + message;
            long now = System.currentTimeMillis();
            synchronized (recent) {
                Long seen = recent.get(key);
                if (seen != null && now - seen < 10 * 60 * 1000L) return;
                recent.put(key, now);
            }
            final String fMessage = message;
            final String fSender = sender.isEmpty() ? app : sender;
            final String fApp = app;
            pool.execute(() -> check(fMessage, fSender, fApp));
        } catch (Throwable ignored) {
            // A notification Yumma cannot read is simply skipped.
        }
    }

    private void check(String message, String sender, String app) {
        HttpURLConnection c = null;
        try {
            URL url = new URL(Prefs.base(this) + "/api/device/check");
            c = (HttpURLConnection) url.openConnection();
            c.setConnectTimeout(8000);
            c.setReadTimeout(10000);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            String cookie = Prefs.cookie(this);
            if (!cookie.isEmpty()) c.setRequestProperty("Cookie", cookie);

            JSONObject body = new JSONObject();
            body.put("message", message);
            body.put("from", sender);
            body.put("app", app);
            byte[] out = body.toString().getBytes(StandardCharsets.UTF_8);
            try (OutputStream os = c.getOutputStream()) {
                os.write(out);
            }

            int code = c.getResponseCode();
            if (code == 401) {
                Alerts.setupNeeded(this);
                return;
            }
            if (code != 200) return;
            JSONObject verdict = new JSONObject(read(c.getInputStream()));
            String posture = verdict.optString("posture");
            if ("PAUSE_AND_PROTECT".equals(posture) || "VERIFY".equals(posture)) {
                Alerts.warn(this, message, sender, app, verdict);
            }
        } catch (Throwable ignored) {
            // No network or no answer: Yumma stays quiet rather than guessing.
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static String text(CharSequence cs) {
        return cs == null ? "" : cs.toString();
    }

    private static String read(InputStream in) throws Exception {
        try (InputStream is = in; ByteArrayOutputStream bos = new ByteArrayOutputStream()) {
            byte[] buf = new byte[4096];
            int n;
            while ((n = is.read(buf)) > 0) bos.write(buf, 0, n);
            return bos.toString("UTF-8");
        }
    }
}

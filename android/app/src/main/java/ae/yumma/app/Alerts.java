package ae.yumma.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

import org.json.JSONObject;

/** Yumma's own alerts: shown when a message on the phone needs a pause. */
final class Alerts {
    static final String CHANNEL = "yumma_alerts";
    static final String ACTION_CHECK = "ae.yumma.app.CHECK";

    private Alerts() {}

    static void ensureChannel(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Yumma warnings", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("When a message on this phone looks like pressure or a scam");
        ch.enableVibration(true);
        nm.createNotificationChannel(ch);
    }

    private static int nextId() {
        return (int) (System.currentTimeMillis() & 0x0fffffff);
    }

    static void warn(Context c, String message, String sender, String app, JSONObject verdict) {
        ensureChannel(c);
        boolean pause = "PAUSE_AND_PROTECT".equals(verdict.optString("posture"));
        String title = pause ? "Yumma: pause before you act" : "Yumma: check this first";
        String reason = verdict.optString("reason", "");
        if (reason.isEmpty()) reason = "This message has warning signs.";
        String body = reason + " (" + sender + ", " + app + ")";

        Intent open = new Intent(c, MainActivity.class)
            .setAction(ACTION_CHECK)
            .putExtra("message", message)
            .putExtra("from", sender + " · " + app)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int id = nextId();
        PendingIntent pi = PendingIntent.getActivity(c, id, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);

        Notification n = new Notification.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_yumma)
            .setColor(0xFFD6B263)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new Notification.BigTextStyle().bigText(body + "\nTap to hear your promise and the family question."))
            .setCategory(Notification.CATEGORY_MESSAGE)
            .setContentIntent(pi)
            .setAutoCancel(true)
            .build();
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.notify(id, n);
    }

    static void setupNeeded(Context c) {
        ensureChannel(c);
        Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(c, 1, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new Notification.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_yumma)
            .setColor(0xFFD6B263)
            .setContentTitle("Open Yumma once to finish setup")
            .setContentText("Yumma needs you to open the app so it can keep checking your messages.")
            .setContentIntent(pi)
            .setAutoCancel(true)
            .build();
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm != null) nm.notify(1, n);
    }
}

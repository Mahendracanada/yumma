package ae.yumma.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.provider.Settings;

/** Small settings store: which Yumma server, the judge access code, the session cookie and the on/off switch. */
final class Prefs {
    static final String DEFAULT_BASE = BuildConfig.YUMMA_URL;

    /** Apps whose new-message notifications Yumma checks. */
    static final String[][] APPS = {
        {"com.whatsapp", "WhatsApp"},
        {"com.whatsapp.w4b", "WhatsApp Business"},
        {"com.google.android.apps.messaging", "Messages"},
        {"com.samsung.android.messaging", "Messages"},
        {"com.android.mms", "Messages"},
        {"com.google.android.gm", "Gmail"},
        {"org.telegram.messenger", "Telegram"},
        {"com.facebook.orca", "Messenger"},
        {"com.instagram.android", "Instagram"}
    };

    private Prefs() {}

    private static SharedPreferences p(Context c) {
        return c.getSharedPreferences("yumma", Context.MODE_PRIVATE);
    }

    static String base(Context c) { return p(c).getString("base", DEFAULT_BASE); }
    static String code(Context c) { return p(c).getString("code", ""); }
    static boolean configured(Context c) { return p(c).getBoolean("configured", false); }
    static String cookie(Context c) { return p(c).getString("cookie", ""); }
    static boolean watching(Context c) { return p(c).getBoolean("watching", true); }

    static void save(Context c, String base, String code) {
        p(c).edit().putString("base", base).putString("code", code).putString("cookie", "").putBoolean("configured", true).apply();
    }
    static void saveCookie(Context c, String cookie) { p(c).edit().putString("cookie", cookie == null ? "" : cookie).apply(); }
    static void setWatching(Context c, boolean on) { p(c).edit().putBoolean("watching", on).apply(); }

    /** Which channel each watched app belongs to, matching the channels chosen at Activate. */
    static final String[][] CHANNEL_OF = {
        {"com.whatsapp", "whatsapp"},
        {"com.whatsapp.w4b", "whatsapp"},
        {"com.google.android.apps.messaging", "sms"},
        {"com.samsung.android.messaging", "sms"},
        {"com.android.mms", "sms"},
        {"com.google.android.gm", "email"},
        {"org.telegram.messenger", "telegram"},
        {"com.facebook.orca", "messenger"},
        {"com.instagram.android", "instagram"}
    };
    static String channels(Context c) { return p(c).getString("channels", ""); }
    static void setChannels(Context c, String csv) { p(c).edit().putString("channels", csv == null ? "" : csv).apply(); }

    /** True when the person kept this app's channel switched on (all channels are on until they choose). */
    static boolean channelOn(Context c, String pkg) {
        String csv = channels(c);
        if (csv.isEmpty()) return true;
        for (String[] a : CHANNEL_OF) {
            if (a[0].equals(pkg)) return ("," + csv + ",").contains("," + a[1] + ",");
        }
        return true;
    }

    static String label(String pkg) {
        for (String[] a : APPS) if (a[0].equals(pkg)) return a[1];
        return null;
    }

    /** True once the person has allowed notification access for Yumma in Android settings. */
    static boolean listenerEnabled(Context c) {
        String flat = Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners");
        if (flat == null) return false;
        String me = new ComponentName(c, YummaListener.class).flattenToString();
        for (String part : flat.split(":")) {
            if (part.equals(me) || part.startsWith(c.getPackageName() + "/")) return true;
        }
        return false;
    }
}

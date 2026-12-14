package ae.yumma.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONObject;

import java.util.Locale;
import java.util.Set;

/**
 * The Yumma app: the same Yumma as the judge link (hologram, voice, promise, family question),
 * plus Android's own voice, "Share to Yumma" and checking of new messages once the person allows it.
 */
public class MainActivity extends Activity {
    private static final int EMERALD = 0xFF06140F;
    private static final int GOLD = 0xFFD6B263;
    private static final int TEXT = 0xFFEEF3EF;
    private static final int MUTED = 0xFFA9BDB4;

    private WebView web;
    private TextToSpeech tts;
    private boolean ttsReady;
    private boolean pageReady;
    private boolean onPermissionScreen;
    private String pendingMessage;
    private String pendingFrom;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(EMERALD);
        getWindow().setNavigationBarColor(0xFF061511);
        Alerts.ensureChannel(this);
        askRuntimePermissions();
        tts = new TextToSpeech(this, status -> {
            ttsReady = status == TextToSpeech.SUCCESS;
            if (ttsReady) {
                chooseVoice(false);
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { }
                    @Override public void onDone(String id) { speechDone(id); }
                    @Override public void onError(String id) { speechDone(id); }
                    @Override public void onStop(String id, boolean interrupted) { speechDone(id); }
                    @Override public void onRangeStart(String id, int start, int end, int frame) {
                        js("window.__yummaSpeechWord && window.__yummaSpeechWord(" + JSONObject.quote(id) + "," + start + ")");
                    }
                });
            }
        });
        takeIntent(getIntent());
        if (!Prefs.configured(this)) showSetup();
        else if (!Prefs.listenerEnabled(this)) showPermission();
        else showApp();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        takeIntent(intent);
        deliverPending();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (onPermissionScreen && Prefs.listenerEnabled(this)) showApp();
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        if (tts != null) tts.shutdown();
        super.onDestroy();
    }

    // ------------------------------------------------------------------ incoming messages
    private void takeIntent(Intent intent) {
        if (intent == null) return;
        if (Intent.ACTION_SEND.equals(intent.getAction())) {
            CharSequence shared = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if (shared != null && shared.length() > 0) {
                pendingMessage = shared.toString();
                pendingFrom = "Shared with Yumma";
            }
        } else if (Alerts.ACTION_CHECK.equals(intent.getAction())) {
            pendingMessage = intent.getStringExtra("message");
            pendingFrom = intent.getStringExtra("from");
        }
    }

    private void deliverPending() {
        if (web == null || !pageReady || pendingMessage == null) return;
        final String script = "window.yummaIncoming && window.yummaIncoming(" + JSONObject.quote(pendingMessage) + ","
            + JSONObject.quote(pendingFrom == null ? "Unknown sender" : pendingFrom) + ")";
        pendingMessage = null;
        pendingFrom = null;
        web.postDelayed(() -> web.evaluateJavascript(script, null), 900);
    }

    // ------------------------------------------------------------------ screens
    private void showSetup() {
        onPermissionScreen = false;
        LinearLayout col = column();
        col.addView(title("Yumma"));
        col.addView(body("A pre-commitment AI agent that protects a family the way a mother does."));
        col.addView(body("Paste your Yumma link to connect this phone. For the championship, this is the judge link."));
        final EditText link = new EditText(this);
        link.setHint("https://yumma-judge.onrender.com/?access=…");
        link.setTextColor(TEXT);
        link.setHintTextColor(MUTED);
        link.setSingleLine(true);
        col.addView(link, matchWrap());
        Button connect = button("Connect");
        connect.setOnClickListener(v -> {
            String s = link.getText().toString().trim();
            String base = Prefs.DEFAULT_BASE;
            String code = s;
            if (s.startsWith("http")) {
                Uri u = Uri.parse(s);
                base = u.getScheme() + "://" + u.getHost() + (u.getPort() > 0 ? ":" + u.getPort() : "");
                String a = u.getQueryParameter("access");
                code = a == null ? "" : a;
            }
            Prefs.save(this, base, code);
            if (Prefs.listenerEnabled(this)) showApp(); else showPermission();
        });
        col.addView(connect, matchWrap());
        setContentView(scroll(col));
    }

    private void showPermission() {
        onPermissionScreen = true;
        LinearLayout col = column();
        col.addView(title("Let Yumma watch for pressure"));
        col.addView(body("Yumma can check new WhatsApp, Messages and Gmail notifications on this phone as they arrive. When one looks like a scam, she steps in with your promise and the family question."));
        col.addView(body("Each message is checked and then dropped: only a fingerprint of each decision is kept. You can pause Yumma at any time from her home screen."));
        Button allow = button("Allow notification access");
        allow.setOnClickListener(v -> startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)));
        col.addView(allow, matchWrap());
        Button later = button("Not now");
        later.setBackgroundColor(0xFF0C2B24);
        later.setTextColor(GOLD);
        later.setOnClickListener(v -> showApp());
        col.addView(later, matchWrap());
        setContentView(scroll(col));
    }

    private void showApp() {
        onPermissionScreen = false;
        if (web != null) {
            setContentView(web);
            deliverPending();
            return;
        }
        web = new WebView(this);
        web.setBackgroundColor(EMERALD);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.addJavascriptInterface(new Bridge(), "YummaNative");
        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, false);

        final String base = Prefs.base(this);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                if (u != null && u.toString().startsWith(base)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                String cookie = CookieManager.getInstance().getCookie(base);
                if (cookie != null && cookie.contains("yumma_judge=")) Prefs.saveCookie(MainActivity.this, cookie);
                CookieManager.getInstance().flush();
                pageReady = true;
                deliverPending();
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                    } else {
                        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 2);
                        request.deny();
                    }
                });
            }
        });
        setContentView(web);

        String existing = cm.getCookie(base);
        String code = Prefs.code(this);
        boolean signedIn = existing != null && existing.contains("yumma_judge=");
        web.loadUrl(!signedIn && !code.isEmpty() ? base + "/?access=" + Uri.encode(code) : base + "/");
    }

    // ------------------------------------------------------------------ Yumma's voice
    private void chooseVoice(boolean arabic) {
        if (tts == null) return;
        try {
            if (arabic) {
                tts.setLanguage(Locale.forLanguageTag("ar"));
                return;
            }
            tts.setLanguage(Locale.UK);
            Set<Voice> voices = tts.getVoices();
            if (voices == null) return;
            String[] female = {"en-gb-x-gba", "en-gb-x-gbc", "en-gb-x-gbg", "en-us-x-sfg", "en-us-x-tpc", "en-us-x-tpf", "en-us-x-iob"};
            for (String want : female) {
                for (Voice v : voices) {
                    if (v.getName().toLowerCase(Locale.ROOT).startsWith(want) && !v.isNetworkConnectionRequired()) {
                        tts.setVoice(v);
                        return;
                    }
                }
            }
        } catch (Exception ignored) {
            // Keep the phone's default voice.
        }
    }

    private void speechDone(String id) {
        js("window.__yummaSpeechDone && window.__yummaSpeechDone(" + JSONObject.quote(id) + ")");
    }

    private void js(final String script) {
        if (web == null) return;
        web.post(() -> web.evaluateJavascript(script, null));
    }

    /** Called from Yumma's web page inside the app. */
    public final class Bridge {
        @JavascriptInterface
        public void speak(String text, String id) {
            if (!ttsReady || tts == null) { speechDone(id); return; }
            boolean arabic = text != null && text.matches("(?s).*[\\u0600-\\u06FF].*");
            chooseVoice(arabic);
            tts.setPitch(1.05f);
            tts.setSpeechRate(0.95f);
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id);
        }

        @JavascriptInterface
        public void stop() {
            if (tts != null) tts.stop();
        }

        @JavascriptInterface
        public boolean listenerEnabled() {
            return Prefs.listenerEnabled(MainActivity.this);
        }

        @JavascriptInterface
        public boolean isWatching() {
            return Prefs.watching(MainActivity.this);
        }

        @JavascriptInterface
        public void setWatching(boolean on) {
            Prefs.setWatching(MainActivity.this, on);
        }

        @JavascriptInterface
        public void setChannels(String csv) {
            Prefs.setChannels(MainActivity.this, csv);
        }

        @JavascriptInterface
        public void openListenerSettings() {
            runOnUiThread(() -> startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)));
        }
    }

    // ------------------------------------------------------------------ permissions and small UI helpers
    private void askRuntimePermissions() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS, Manifest.permission.RECORD_AUDIO}, 1);
            }
        } else if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 1);
        }
    }

    private LinearLayout column() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        int pad = dp(28);
        l.setPadding(pad, dp(56), pad, pad);
        l.setBackgroundColor(EMERALD);
        return l;
    }

    private ScrollView scroll(View v) {
        ScrollView s = new ScrollView(this);
        s.setBackgroundColor(EMERALD);
        s.setFillViewport(true);
        s.addView(v);
        return s;
    }

    private TextView title(String t) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextColor(GOLD);
        v.setTextSize(30);
        v.setTypeface(Typeface.SERIF);
        v.setPadding(0, 0, 0, dp(16));
        return v;
    }

    private TextView body(String t) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextColor(TEXT);
        v.setTextSize(16);
        v.setLineSpacing(dp(3), 1f);
        v.setPadding(0, 0, 0, dp(14));
        return v;
    }

    private Button button(String t) {
        Button b = new Button(this);
        b.setText(t);
        b.setAllCaps(false);
        b.setTextColor(0xFF1A1205);
        b.setBackgroundColor(GOLD);
        b.setGravity(Gravity.CENTER);
        return b;
    }

    private LinearLayout.LayoutParams matchWrap() {
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(12);
        return lp;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}

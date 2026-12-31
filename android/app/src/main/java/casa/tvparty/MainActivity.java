package casa.tvparty;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONObject;

/** Un navegador a pantalla completa que ya sabe dónde está el juego. */
public class MainActivity extends Activity {
    private static final String HOME = "file:///android_asset/inicio.html";
    /** La casa del juego: la que se prueba cuando no contesta nadie más. */
    static final String OWN = "https://sofarra.com";
    private WebView web;
    private boolean tv, asleep;
    private String server = "", origin = "";
    /** Solo la pantalla de inicio, que va dentro de la app, puede buscar en la red o cambiar de servidor. */
    private volatile boolean local;
    private volatile boolean searching;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        tv = getResources().getBoolean(R.bool.tele);
        origin = Stamp.read(getApplicationInfo().sourceDir);
        SharedPreferences kept = getPreferences(MODE_PRIVATE);
        server = kept.getString("servidor", origin);
        // Una app recién descargada manda sobre la dirección que recordaba la anterior.
        if (!origin.isEmpty() && !origin.equals(kept.getString("sello", ""))) { server = origin; kept.edit().putString("sello", origin).putString("servidor", origin).apply(); }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        build();
        if (state == null && link(getIntent())) return;
        if (server.isEmpty()) setup(false); else enter("");
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void build() {
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#ECEEF2"));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + (tv ? " TVPartyTele" : " TVPartyMando"));
        web.addJavascriptInterface(new Bridge(), "TVApp");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (!r.isForMainFrame() || inside(r.getUrl())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception e) { /* nadie lo abre */ }
                return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame() && !local) setup(true); }
            /** El servidor se está reiniciando y contesta quien está delante de él. */
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) { if (r.isForMainFrame() && !local && e.getStatusCode() >= 500) MainActivity.this.setup(true); }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
        });
        setContentView(web);
        web.requestFocus();
    }

    /** El mismo sitio, aunque pase de http a https. Y la casa del juego, si el servidor manda allí. */
    private boolean inside(Uri u) {
        if (u.toString().startsWith(HOME)) return true;
        String host = u.getHost(); Address mine = Address.parse(server);
        return host != null && mine != null && (host.equalsIgnoreCase(mine.host) || u.toString().startsWith(OWN + "/"));
    }
    private void setup(boolean failed) { local = true; web.loadUrl(HOME + (failed ? "?fallo" : "")); }
    private void enter(String page) { local = false; web.loadUrl(server + (tv ? "/tv" : page.isEmpty() ? "/jugar" : page)); }
    /** Un enlace del QR, abierto desde la cámara o desde la web. A un servidor que no se conoce solo se va preguntando. */
    private boolean link(Intent i) {
        String text = i == null || tv || !Intent.ACTION_VIEW.equals(i.getAction()) || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0 ? null : i.getDataString();
        Address a = text == null ? null : Address.parse(text);
        if (a == null) return false;
        if (server.isEmpty() || a.origin.equals(server) || a.origin.equals(origin) || a.origin.equals(OWN)) return go(text);
        new AlertDialog.Builder(this).setTitle(R.string.app).setMessage("¿Entrar en " + a.origin.replaceFirst("^https?://", "") + "?").setPositiveButton("Entrar", (d, n) -> go(text)).setNegativeButton("No", null).show();
        return false;
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); link(i); }
    private boolean go(String text) {
        Address a = Address.parse(text);
        if (a == null) return false;
        server = a.origin;
        getPreferences(MODE_PRIVATE).edit().putString("servidor", server).apply();
        enter(a.page);
        return true;
    }
    private void call(String fn, String arg) { runOnUiThread(() -> { if (local && !isDestroyed()) web.evaluateJavascript(fn + "(" + JSONObject.quote(arg) + ")", null); }); }

    /** Lo que la página puede pedir a la app. */
    private final class Bridge {
        @JavascriptInterface public String use() { return tv ? "tv" : "mando"; }
        @JavascriptInterface public String saved() { return local ? server : ""; }
        @JavascriptInterface public void open(String text) { if (local) runOnUiThread(() -> { if (!go(text)) call("no", "Esa dirección no es válida"); }); }
        @JavascriptInterface public void search() {
            if (!local || searching) return;
            searching = true;
            new Thread(() -> { try { Finder.search(new String[]{server, origin}, o -> call("found", o)); } finally { searching = false; call("searched", ""); } }).start();
        }
        @JavascriptInterface public void scan() { runOnUiThread(() -> Scanner.open(MainActivity.this)); }
        @JavascriptInterface public void setup() { runOnUiThread(() -> MainActivity.this.setup(false)); }
        /** Vibra con un ritmo «ms, pausa, ms…», también si la página acaba de recargarse y nadie la ha tocado aún. */
        @JavascriptInterface public void buzz(String beat) {
            if (tv) return;
            try {
                String[] p = beat.split(","); long[] t = new long[Math.min(p.length, 20) + 1];
                for (int i = 1; i < t.length; i++) t[i] = Math.max(0, Math.min(1000, Long.parseLong(p[i - 1].trim())));
                Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(t, -1)); else v.vibrate(t, -1);
            } catch (Exception e) { /* ritmo raro */ }
        }
        /** La barra de arriba se pinta del color de quien juega. */
        @JavascriptInterface public void tint(String color) { runOnUiThread(() -> { try { int c = Color.parseColor(color); getWindow().setStatusBarColor(c); getWindow().setNavigationBarColor(c); } catch (Exception e) { /* color raro */ } }); }
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        String text = Scanner.read(request, result, data);
        if (text != null && !go(text) && local) call("no", "Ese QR no es de Sofarra");
    }

    @Override public void onBackPressed() {
        if (local) { super.onBackPressed(); return; }
        new AlertDialog.Builder(this).setTitle(R.string.app).setItems(new String[]{"Seguir jugando", "Cambiar de servidor", "Salir"}, (d, i) -> { if (i == 1) setup(false); else if (i == 2) finish(); }).show();
    }
    /** Al salir, la tele se calla; al volver, retoma la misma sala. */
    @Override protected void onStop() { super.onStop(); if (tv && !local) { asleep = true; web.loadUrl("about:blank"); } }
    @Override protected void onStart() { super.onStart(); if (asleep) { asleep = false; enter(""); } }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
    @Override public void onWindowFocusChanged(boolean on) {
        super.onWindowFocusChanged(on);
        int light = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (on) getWindow().getDecorView().setSystemUiVisibility(!tv ? light : View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }
}

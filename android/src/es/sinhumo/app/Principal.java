package es.sinhumo.app;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ClipData;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.util.Collections;

/** Muestra la app web guardada dentro del móvil y le presta avisos y el menú de compartir. */
public class Principal extends Activity {
    WebView web;
    Web archivos;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        archivos = new Web(this);
        web = new WebView(this);
        web.setBackgroundColor(0xFFF7F3F0);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        // Con la letra del móvil muy grande, la app se descuadraría.
        s.setTextZoom(Math.min(s.getTextZoom(), 115));
        web.setWebViewClient(new Cliente());
        web.addJavascriptInterface(new Puente(), "Movil");
        setContentView(web);
        web.loadUrl(Web.BASE);
        new Thread(new Runnable() { @Override public void run() { archivos.actualizar(); } }).start();
    }

    class Cliente extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            WebResourceResponse x = archivos.responder(r.getUrl());
            // Nada más se carga de internet dentro de la app.
            return x != null ? x : new WebResourceResponse("text/plain", "utf-8", 404, "No", Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (u.toString().equals(Web.BASE)) return false;
            String e = u.getScheme();
            if ("https".equals(e) || "tel".equals(e)) abrir(new Intent("tel".equals(e) ? Intent.ACTION_DIAL : Intent.ACTION_VIEW, u));
            return true;
        }
    }

    void abrir(Intent i) { try { startActivity(i); } catch (RuntimeException x) { /* No hay app que lo abra. */ } }

    @Override public void onBackPressed() {
        web.evaluateJavascript("typeof atrasMovil === 'function' && atrasMovil()", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) finish(); }
        });
    }

    @Override protected void onResume() { super.onResume(); refrescar(); }
    void refrescar() { web.evaluateJavascript("typeof avisoCambiado === 'function' && avisoCambiado()", null); }

    boolean permitido() { return ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).areNotificationsEnabled(); }

    void pedirPermiso() {
        if (permitido()) return;
        SharedPreferences p = Aviso.datos(this);
        if (Build.VERSION.SDK_INT >= 33 && (!p.getBoolean("pedido", false) || shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) {
            p.edit().putBoolean("pedido", true).apply();
            requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, 1);
        } else {
            // Ya dijo que no: Android solo deja cambiarlo en sus ajustes.
            abrir(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()).putExtra("app_package", getPackageName()).putExtra("app_uid", getApplicationInfo().uid));
        }
    }

    @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) { refrescar(); }

    /** Lo que la web puede pedirle al móvil. */
    class Puente {
        /** Pone el aviso a esa hora; con 0 lo quita. */
        @JavascriptInterface public void aviso(final int hora) {
            runOnUiThread(new Runnable() { @Override public void run() {
                int h = hora >= 1 && hora <= 23 ? hora : 0;
                Aviso.datos(Principal.this).edit().putInt("hora", h).apply();
                Aviso.programar(Principal.this);
                if (h > 0) pedirPermiso();
                refrescar();
            } });
        }
        /** Hora del aviso, 0 si no hay y -1 si Android tiene bloqueadas las notificaciones. */
        @JavascriptInterface public int estadoAviso() {
            int h = Aviso.datos(Principal.this).getInt("hora", 0);
            return h == 0 ? 0 : permitido() ? h : -1;
        }
        /** Último día marcado: ese día ya no hace falta avisar. */
        @JavascriptInterface public void marcado(String fecha) { Aviso.datos(Principal.this).edit().putString("marcado", fecha).apply(); }
        @JavascriptInterface public void compartir(final String png, final String texto) {
            runOnUiThread(new Runnable() { @Override public void run() { enviar(png, texto); } });
        }
    }

    void enviar(String png, String texto) {
        try {
            FileOutputStream o = new FileOutputStream(new File(getCacheDir(), Imagen.NOMBRE));
            try { o.write(Base64.decode(png, Base64.DEFAULT)); } finally { o.close(); }
        } catch (Exception x) { return; }
        Intent i = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, Imagen.URI).putExtra(Intent.EXTRA_TEXT, texto).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(ClipData.newRawUri("", Imagen.URI));
        abrir(Intent.createChooser(i, "Enviar"));
    }
}

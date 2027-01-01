package es.sinhumo.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Iterator;
import org.json.JSONObject;

/**
 * Archivos de la app web. Vienen dentro del APK; si hay una versión nueva publicada, se baja entera,
 * se comprueba con sus huellas y se usa la próxima vez que se abra la app.
 */
class Web {
    static final String BASE = "https://bayonajorge26-beep.github.io/Logros-App/dejar-de-fumar/";
    static final int TOPE = 5 << 20;
    final Context c;
    final File dir; // null: los del APK

    Web(Context c) {
        this.c = c.getApplicationContext();
        SharedPreferences p = datos();
        long apk = 0;
        try { apk = this.c.getPackageManager().getPackageInfo(this.c.getPackageName(), 0).lastUpdateTime; } catch (Exception x) { /* Se queda en 0. */ }
        // Con un APK nuevo se vuelve a sus archivos.
        if (p.getLong("apk", -1) != apk) p.edit().clear().putLong("apk", apk).apply();
        String n = p.getString("web", "");
        File d = new File(this.c.getFilesDir(), n);
        dir = n.startsWith("web-") && new File(d, "version.json").isFile() ? d : null;
        File[] todo = this.c.getFilesDir().listFiles();
        if (todo != null) for (File f : todo) if (f.getName().startsWith("web-") && !f.equals(dir)) borrar(f);
    }

    SharedPreferences datos() { return c.getSharedPreferences("web", Context.MODE_PRIVATE); }

    static void borrar(File d) {
        File[] todo = d.listFiles();
        if (todo != null) for (File f : todo) f.delete();
        d.delete();
    }

    static boolean nombreBueno(String n) { return n.matches("[a-z0-9][a-z0-9-]*\\.(html|js|css|webp|png|woff2|json|webmanifest)"); }

    InputStream abrir(String n) throws IOException { return dir != null ? new FileInputStream(new File(dir, n)) : c.getAssets().open("web/" + n); }

    WebResourceResponse responder(Uri u) {
        String s = u.toString();
        if (!s.startsWith(BASE) || u.getPath() == null) return null;
        String n = s.substring(BASE.length()).replaceAll("[?#].*", "");
        if (n.isEmpty()) n = "index.html";
        if (!nombreBueno(n)) return null;
        try { return new WebResourceResponse(tipo(n), n.matches(".*\\.(html|js|css|json|webmanifest)") ? "utf-8" : null, abrir(n)); } catch (IOException x) { return null; }
    }

    static String tipo(String n) {
        String e = n.substring(n.lastIndexOf('.') + 1);
        return e.equals("html") ? "text/html" : e.equals("js") ? "text/javascript" : e.equals("css") ? "text/css" : e.equals("webp") ? "image/webp" : e.equals("png") ? "image/png" : e.equals("woff2") ? "font/woff2" : "application/json";
    }

    static byte[] leer(InputStream i) throws IOException {
        try {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            for (int k; (k = i.read(b)) > 0; ) { o.write(b, 0, k); if (o.size() > TOPE) throw new IOException("demasiado grande"); }
            return o.toByteArray();
        } finally { i.close(); }
    }

    static String huella(byte[] b) throws Exception {
        StringBuilder s = new StringBuilder();
        for (byte x : MessageDigest.getInstance("SHA-256").digest(b)) s.append(String.format("%02x", x & 255));
        return s.toString();
    }

    byte[] bajar(String n, String sello) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(BASE + n + "?" + sello).openConnection();
        h.setConnectTimeout(10000); h.setReadTimeout(20000); h.setUseCaches(false); h.setInstanceFollowRedirects(false);
        try {
            if (h.getResponseCode() != 200) throw new IOException("no está");
            return leer(h.getInputStream());
        } finally { h.disconnect(); }
    }

    /** Devuelve true si ha dejado lista una versión nueva. Si algo falla, se sigue con la que hay. */
    boolean actualizar() {
        File d = null;
        try {
            byte[] nueva = bajar("version.json", "t=" + System.currentTimeMillis());
            String sello = huella(nueva);
            if (sello.equals(huella(leer(abrir("version.json"))))) return false;
            JSONObject v = new JSONObject(new String(nueva, "UTF-8")), antes = new JSONObject(new String(leer(abrir("version.json")), "UTF-8"));
            // Si la web llega a necesitar algo que este APK no tiene, no se cambia.
            if (v.getInt("apk") > 1 || !v.getJSONObject("archivos").has("index.html")) return false;
            d = new File(c.getFilesDir(), "web-" + sello.substring(0, 16));
            if (!d.isDirectory() && !d.mkdirs()) return false;
            JSONObject a = v.getJSONObject("archivos");
            for (Iterator<String> k = a.keys(); k.hasNext(); ) {
                String n = k.next(), h = a.getString(n);
                if (!nombreBueno(n)) throw new IOException("nombre raro");
                byte[] b = h.equals(antes.getJSONObject("archivos").optString(n)) ? leer(abrir(n)) : bajar(n, h);
                if (!h.equals(huella(b))) throw new IOException("no coincide");
                escribir(new File(d, n), b);
            }
            escribir(new File(d, "version.json"), nueva);
            datos().edit().putString("web", d.getName()).apply();
            return true;
        } catch (Exception x) {
            if (d != null) borrar(d);
            return false;
        }
    }

    static void escribir(File f, byte[] b) throws IOException {
        FileOutputStream o = new FileOutputStream(f);
        try { o.write(b); o.getFD().sync(); } finally { o.close(); }
    }
}

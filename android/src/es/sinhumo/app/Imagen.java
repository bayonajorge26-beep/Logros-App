package es.sinhumo.app;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Presta a otra app, solo para leer, la imagen que se va a compartir. */
public class Imagen extends ContentProvider {
    static final String NOMBRE = "sin-humo.png";
    static final Uri URI = Uri.parse("content://es.sinhumo.app.imagen/" + NOMBRE);

    File archivo() { return new File(getContext().getCacheDir(), NOMBRE); }
    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return "image/png"; }
    @Override public ParcelFileDescriptor openFile(Uri u, String modo) throws FileNotFoundException {
        if (!URI.equals(u) || !"r".equals(modo)) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(archivo(), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri u, String[] p, String s, String[] a, String o) {
        String[] k = p != null ? p : new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE };
        Object[] v = new Object[k.length];
        for (int i = 0; i < k.length; i++) v[i] = OpenableColumns.DISPLAY_NAME.equals(k[i]) ? NOMBRE : OpenableColumns.SIZE.equals(k[i]) ? (Object) archivo().length() : null;
        MatrixCursor c = new MatrixCursor(k, 1);
        c.addRow(v);
        return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}

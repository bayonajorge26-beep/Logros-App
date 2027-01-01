package es.sinhumo.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.Locale;

/** Aviso diario hecho por el propio móvil, sin servidor. También lo repone al reiniciar o cambiar la hora. */
public class Aviso extends BroadcastReceiver {
    static final String SONAR = "es.sinhumo.app.SONAR";

    static SharedPreferences datos(Context c) { return c.getSharedPreferences("aviso", Context.MODE_PRIVATE); }

    @Override public void onReceive(Context c, Intent i) {
        if (SONAR.equals(i.getAction())) {
            String hoy = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
            if (datos(c).getInt("hora", 0) > 0 && !hoy.equals(datos(c).getString("marcado", ""))) avisar(c);
        }
        programar(c);
    }

    static long siguiente(long ahora, int hora) {
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(ahora);
        k.set(Calendar.HOUR_OF_DAY, hora); k.set(Calendar.MINUTE, 0); k.set(Calendar.SECOND, 0); k.set(Calendar.MILLISECOND, 0);
        if (k.getTimeInMillis() <= ahora) k.add(Calendar.DAY_OF_MONTH, 1);
        return k.getTimeInMillis();
    }

    static void programar(Context c) {
        AlarmManager a = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent p = PendingIntent.getBroadcast(c, 1, new Intent(c, Aviso.class).setAction(SONAR), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        int hora = datos(c).getInt("hora", 0);
        a.cancel(p);
        // Sin permiso de alarma exacta: puede sonar unos minutos tarde.
        if (hora > 0) a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, siguiente(System.currentTimeMillis(), hora), p);
    }

    static void avisar(Context c) {
        NotificationManager n = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            n.createNotificationChannel(new NotificationChannel("diario", "Aviso diario", NotificationManager.IMPORTANCE_HIGH));
            b = new Notification.Builder(c, "diario");
        } else b = new Notification.Builder(c).setDefaults(Notification.DEFAULT_ALL);
        PendingIntent p = PendingIntent.getActivity(c, 2, new Intent(c, Principal.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        n.notify(1, b.setSmallIcon(R.drawable.aviso).setColor(0xFFB93C0B).setContentTitle("¿Hoy sin fumar?").setContentText("Entra y márcalo. No pierdas tu racha.").setContentIntent(p).setAutoCancel(true).build());
    }
}

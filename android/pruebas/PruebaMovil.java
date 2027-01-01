package es.sinhumo.app;
import static org.junit.Assert.*;
import android.app.*;import android.content.*;import android.net.Uri;import android.util.Base64;import android.webkit.*;
import java.io.*;import java.util.*;import org.json.JSONObject;import org.junit.Test;import org.junit.runner.RunWith;
import org.robolectric.*;import org.robolectric.annotation.Config;import org.robolectric.shadows.*;
@RunWith(RobolectricTestRunner.class) @Config(sdk=27,manifest=Config.NONE)
public class PruebaMovil {
  Context c=RuntimeEnvironment.application;
  ShadowAlarmManager al(){return Shadows.shadowOf((AlarmManager)c.getSystemService(Context.ALARM_SERVICE));}
  int notis(){return Shadows.shadowOf((NotificationManager)c.getSystemService(Context.NOTIFICATION_SERVICE)).size();}
  @Test public void horas(){Calendar k=Calendar.getInstance();k.set(2027,2,27,21,0,0);k.set(Calendar.MILLISECOND,0);Calendar r=Calendar.getInstance();r.setTimeInMillis(Aviso.siguiente(k.getTimeInMillis(),21));assertEquals(28,r.get(Calendar.DAY_OF_MONTH));assertEquals(21,r.get(Calendar.HOUR_OF_DAY));r.setTimeInMillis(Aviso.siguiente(k.getTimeInMillis()-1,21));assertEquals(27,r.get(Calendar.DAY_OF_MONTH));}
  @Test public void avisoSuenaYSeRepone(){Aviso.datos(c).edit().putInt("hora",21).apply();Aviso.programar(c);assertEquals(1,al().getScheduledAlarms().size());
    Intent i=new Intent(c,Aviso.class).setAction(Aviso.SONAR);new Aviso().onReceive(c,i);assertEquals(1,notis());assertEquals(1,al().getScheduledAlarms().size());assertTrue(al().getNextScheduledAlarm().triggerAtTime>System.currentTimeMillis());}
  @Test public void noAvisaSiYaMarco(){String h=new java.text.SimpleDateFormat("yyyy-MM-dd",Locale.US).format(new Date());Aviso.datos(c).edit().putInt("hora",21).putString("marcado",h).apply();new Aviso().onReceive(c,new Intent(Aviso.SONAR));assertEquals(0,notis());assertEquals(1,al().getScheduledAlarms().size());}
  @Test public void reinicioRepone(){Aviso.datos(c).edit().putInt("hora",9).apply();new Aviso().onReceive(c,new Intent(Intent.ACTION_BOOT_COMPLETED));assertEquals(0,notis());assertEquals(1,al().getScheduledAlarms().size());Aviso.datos(c).edit().putInt("hora",0).apply();Aviso.programar(c);assertEquals(0,al().getScheduledAlarms().size());}
  @Test public void pantalla()throws Exception{Principal p=Robolectric.buildActivity(Principal.class).create().start().resume().get();ShadowWebView w=Shadows.shadowOf(p.web);assertEquals(Web.BASE,w.getLastLoadedUrl());Principal.Puente u=(Principal.Puente)w.getJavascriptInterface("Movil");
    u.aviso(21);assertEquals(21,u.estadoAviso());assertEquals(1,al().getScheduledAlarms().size());u.aviso(0);assertEquals(0,u.estadoAviso());
    while(Shadows.shadowOf(p).getNextStartedActivity()!=null);
    u.compartir(Base64.encodeToString(new byte[]{1,2,3},0),"Llevo 1 día");Intent s=Shadows.shadowOf(p).getNextStartedActivity();assertEquals(Intent.ACTION_CHOOSER,s.getAction());Intent d=s.getParcelableExtra(Intent.EXTRA_INTENT);assertEquals("image/png",d.getType());assertEquals(Imagen.URI,d.getParcelableExtra(Intent.EXTRA_STREAM));
    Imagen im=Robolectric.setupContentProvider(Imagen.class);InputStream f=new FileInputStream(im.openFile(Imagen.URI,"r").getFileDescriptor());assertEquals(1,f.read());try{im.openFile(Imagen.URI,"w");fail();}catch(FileNotFoundException x){}try{im.openFile(Uri.parse("content://es.sinhumo.app.imagen/otro"),"r");fail();}catch(FileNotFoundException x){}}
  static class Falsa extends Web{final Map<String,byte[]> red=new HashMap<String,byte[]>();final Map<String,byte[]> apk=new HashMap<String,byte[]>();List<String> ped=new ArrayList<String>();Falsa(Context c){super(c);}
    byte[] bajar(String n,String s)throws IOException{ped.add(n);if(!red.containsKey(n))throw new IOException();return red.get(n);}
    InputStream abrir(String n)throws IOException{return dir!=null?super.abrir(n):new ByteArrayInputStream(apk.get(n));}}
  static byte[] ver(String... a)throws Exception{JSONObject o=new JSONObject();for(int i=0;i<a.length;i+=2)o.put(a[i],Web.huella(a[i+1].getBytes("UTF-8")));return new JSONObject().put("apk",1).put("archivos",o).toString().getBytes("UTF-8");}
  @Test public void actualiza()throws Exception{Falsa w=new Falsa(c);w.apk.put("version.json",ver("index.html","a","app.js","uno"));w.apk.put("index.html","a".getBytes());w.apk.put("app.js","uno".getBytes());
    w.red.put("version.json",w.apk.get("version.json"));assertFalse(w.actualizar());
    w.red.put("version.json",ver("index.html","a","app.js","dos"));w.red.put("app.js","mal".getBytes());assertFalse(w.actualizar());assertNull(new Falsa(c).dir);
    w.red.put("app.js","dos".getBytes());w.ped.clear();assertTrue(w.actualizar());assertEquals(Arrays.asList("version.json","app.js"),w.ped);
    Falsa x=new Falsa(c);assertNotNull(x.dir);assertEquals("dos",new String(Web.leer(x.abrir("app.js"))));assertEquals("a",new String(Web.leer(x.responder(Uri.parse(Web.BASE)).getData())));assertNull(x.responder(Uri.parse("https://ejemplo.com/")));assertNull(x.responder(Uri.parse(Web.BASE+"../x.js")));
    x.red.put("version.json",w.red.get("version.json"));assertFalse(x.actualizar());x.red.clear();assertFalse(x.actualizar());assertNotNull(new Falsa(c).dir);
    byte[] futura=new JSONObject(new String(ver("index.html","z"))).put("apk",2).toString().getBytes();x.red.put("version.json",futura);assertFalse(x.actualizar());
    x.red.put("version.json",ver("index.html","a","../x.js","q"));assertFalse(x.actualizar());}
}

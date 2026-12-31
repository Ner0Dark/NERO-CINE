package br.cine.nero;

import android.app.*;
import android.content.*;
import android.os.*;
import android.media.session.MediaSession;

/** Keep the Wi-Fi stream alive while this app's playback session owns the TV. */
public final class CastService extends Service {
    private PowerManager.WakeLock wake;
    private static final String CHANNEL="nero_playback";
    @Override public IBinder onBind(Intent intent){return null;}

    @Override public void onCreate(){
        super.onCreate();
        if(Build.VERSION.SDK_INT>=26){
            NotificationManager nm=getSystemService(NotificationManager.class);
            nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Transmissão para TV",NotificationManager.IMPORTANCE_LOW));
        }
        wake=getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"NeroCine:DLNA");
        wake.setReferenceCounted(false);
        wake.acquire(6*60*60*1000L);
    }
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        MediaSession.Token token=intent.getParcelableExtra("session");
        Intent open=new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
        Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
        startForeground(47,b.setSmallIcon(android.R.drawable.ic_media_play)
            .setCategory(Notification.CATEGORY_TRANSPORT).setContentTitle("Nero Cine")
            .setContentText(intent.getStringExtra("tv")).setOngoing(true)
            .setContentIntent(PendingIntent.getActivity(this,0,open,PendingIntent.FLAG_IMMUTABLE))
            .setStyle(new Notification.MediaStyle().setMediaSession(token)).build());
        return START_NOT_STICKY;
    }
    @Override public void onDestroy(){
        if(wake!=null&&wake.isHeld())wake.release();
        super.onDestroy();
    }
}

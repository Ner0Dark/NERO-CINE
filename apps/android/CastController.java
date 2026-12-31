package br.cine.nero;

import android.app.*;
import android.os.*;
import android.content.Intent;
import android.media.*;
import android.media.session.*;
import org.json.JSONObject;
import android.net.Uri;
import android.util.Log;
import android.webkit.*;
import android.widget.Toast;
import java.net.URI;
import java.util.*;
import java.util.concurrent.*;

final class CastController {
    private static final String TAG="NeroDLNA";
    private final Activity activity;
    private final WebView web;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private WebMessagePort port;
    private Dlna active;
    private volatile LocalMedia relay;
    private synchronized void release(){
        if(relay!=null)relay.close();
        relay=null;
    }
    private boolean busy;
    private AlertDialog dialog;
    private int generation;

    CastController(Activity activity,WebView web){this.activity=activity;this.web=web;}

    // Bind exclusively to the first-party top frame. No native interface in embedded players.
    void attach(String host){
        detach();
        final int id=generation;
        WebMessagePort[] channel=web.createWebMessageChannel();
        port=channel[0];
        port.setWebMessageCallback(new WebMessagePort.WebMessageCallback(){
            @Override public void onMessage(WebMessagePort p,WebMessage m){
                if(id!=generation)return;
                String url=m.getData();
                if(url!=null && url.startsWith("source:")){LocalMedia r=relay;if(r!=null)r.source(url);return;}
                if(url!=null && url.startsWith("part:")){
                    LocalMedia r=relay;if(r!=null)r.receive(url);return;
                }
                if("unavailable".equals(url)){waiting=false;notice("Próximo episódio indisponível.");return;}
                if(url==null||url.length()>18000)return;
                try{
                    JSONObject data=new JSONObject(url);
                    if(!valid(data.getString("url"))){notice("Sinal incompatível.");return;}
                    if("episode".equals(data.getString("type"))){
                        if(waiting && active!=null){waiting=false;send(active,data);}
                    }else if(activity.hasWindowFocus()&&!busy){
                        if(active!=null)controls(data);else discover(data);
                    }
                }catch(org.json.JSONException invalid){Log.i(TAG,"invalid request");}
            }
        });
        int raw=activity.getResources().getIdentifier("cast","raw",activity.getPackageName());
        String script;
        try(Scanner input=new Scanner(activity.getResources().openRawResource(raw),"UTF-8")){
            script=input.useDelimiter("\\A").next();
        }
        web.evaluateJavascript(script,ignored->{
            if(id==generation)web.postWebMessage(new WebMessage("nero-dlna",new WebMessagePort[]{channel[1]}),Uri.parse("https://"+host));
        });
    }

    static boolean valid(String url){
        if(url==null||url.length()>8192)return false;
        try{
            URI uri=URI.create(url);
            String h=uri.getHost();
            return "https".equals(uri.getScheme()) && uri.getRawUserInfo()==null && (uri.getPort()==-1||uri.getPort()==443)
                && h!=null && h.matches("(?i)[a-z0-9.-]+[.][a-z]{2,}") && !h.matches("(?i).*[.](local|internal|localhost|lan|home)");
        }catch(IllegalArgumentException invalid){return false;}
    }

    void detach(){
        generation++;busy=false;finishCast();
        if(dialog!=null){dialog.dismiss();dialog=null;}
        if(port!=null){port.close();port=null;}
    }
    void destroy(){detach();worker.shutdownNow();}
    private void notice(String msg){Toast.makeText(activity,msg,Toast.LENGTH_SHORT).show();}
    private void run(Callable<Runnable> task){
        final int id=generation;busy=true;
        worker.execute(()->{
            Runnable result;
            try{result=task.call();}
            catch(Exception error){
                String msg=error.getMessage();
                String code=msg!=null && msg.matches("UPnP [0-9]{3}")?msg:error.getClass().getSimpleName();
                Log.i(TAG,"falha "+code);
                result=()->{if(active==null)finishCast();notice("UPnP 716".equals(code)?"A TV recusou este vídeo (716). Tente outro sinal ou qualidade no mesmo player.":"Não foi possível conectar. Verifique o Wi-Fi e a fonte. ("+code+")");};
            }
            final Runnable done=result;
            activity.runOnUiThread(()->{
                if(id!=generation||activity.isFinishing()||activity.isDestroyed())return;
                busy=false;done.run();
            });
        });
    }
    private void discover(JSONObject data){
        notice("Buscando TVs no Wi-Fi…");
        run(()->{
            List<Dlna> devices=Dlna.find(activity);
            Log.i(TAG,"dispositivos="+devices.size());
            return ()->{
                if(devices.isEmpty()){notice("Nenhuma TV DLNA encontrada neste Wi-Fi.");return;}
                String[] names=new String[devices.size()];
                for(int i=0;i<names.length;i++)names[i]=devices.get(i).name;
                dialog=new AlertDialog.Builder(activity).setTitle("Transmitir")
                    .setItems(names,(d,i)->send(devices.get(i),data))
                    .setNegativeButton("Cancelar",null).show();
            };
        });
    }
    private MediaSession session;
    private VolumeProvider volume;
    private boolean waiting,hasNext;
    private int duration,position,misses;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private final Runnable update=this::poll;
    boolean casting(){return session!=null;}

    private void finishCast(){
        ui.removeCallbacks(update);waiting=false;
        if(session!=null){
            session.release();session=null;
            activity.stopService(new Intent(activity,CastService.class));
        }
        volume=null;active=null;release();
    }

    private void begin(Dlna device,String resolution){
        session=new MediaSession(activity,"Nero TV");
        session.setCallback(new MediaSession.Callback(){
            @Override public void onPlay(){command("play",0);}
            @Override public void onPause(){command("pause",0);}
            @Override public void onStop(){command("stop",0);}
            @Override public void onSeekTo(long ms){command("seek",(int)(ms/1000));}
            @Override public void onFastForward(){command("move",10);}
            @Override public void onRewind(){command("move",-10);}
            @Override public void onSkipToNext(){next();}
            @Override public void onCustomAction(String name,Bundle extras){
                if("back30".equals(name))command("move",-30);
                if("ahead30".equals(name))command("move",30);
            }
        },ui);
        session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,"Nero Cine")
            .putString(MediaMetadata.METADATA_KEY_ARTIST,device.name+" · "+resolution)
            .putLong(MediaMetadata.METADATA_KEY_DURATION,1000L*duration).build());
        if(device.hasVolume()){
            volume=new VolumeProvider(VolumeProvider.VOLUME_CONTROL_RELATIVE,100,0){
                @Override public void onAdjustVolume(int direction){
                    if(Math.abs(direction)==1)ui.post(()->command("volume",direction));
                }
            };
            session.setPlaybackToRemote(volume);
        }
        session.setActive(true);
        state(PlaybackState.STATE_BUFFERING,position);
        Intent s=new Intent(activity,CastService.class).putExtra("session",session.getSessionToken()).putExtra("tv",device.name);
        if(Build.VERSION.SDK_INT>=26)activity.startForegroundService(s);else activity.startService(s);
    }

    private void state(int code,int seconds){
        if(session==null)return;
        if(seconds>=0)position=seconds;
        long actions=PlaybackState.ACTION_PLAY|PlaybackState.ACTION_PAUSE|PlaybackState.ACTION_PLAY_PAUSE|
            PlaybackState.ACTION_STOP|PlaybackState.ACTION_SEEK_TO|PlaybackState.ACTION_FAST_FORWARD|PlaybackState.ACTION_REWIND;
        if(hasNext)actions|=PlaybackState.ACTION_SKIP_TO_NEXT;
        session.setPlaybackState(new PlaybackState.Builder().setActions(actions)
            .addCustomAction("back30","Voltar 30 s",android.R.drawable.ic_media_rew)
            .addCustomAction("ahead30","Avançar 30 s",android.R.drawable.ic_media_ff)
            .setState(code,1000L*position,code==PlaybackState.STATE_PLAYING?1f:0f).build());
    }

    private void command(String name,int value){
        Dlna device=active;
        if(device==null||busy||waiting)return;
        run(()->{
            switch(name){
                case "play":device.play();break;
                case "pause":device.pause();break;
                case "stop":device.stop();return this::finishCast;
                case "volume":
                    int v=device.changeVolume(value);
                    return ()->{if(volume!=null)volume.setCurrentVolume(v);notice("Volume da TV · "+v);};
                case "move":case "seek":
                    int t="move".equals(name)?Math.max(0,device.position())+value:value;
                    device.seek(Math.max(0,duration>0?Math.min(duration-1,t):t));break;
            }
            return ()->{ui.removeCallbacks(update);ui.postDelayed(update,450);};
        });
    }

    private void next(){
        if(busy||waiting||!hasNext||active==null)return;
        waiting=true;
        port.postMessage(new WebMessage("next"));
        ui.postDelayed(()->{if(waiting){waiting=false;notice("O episódio não carregou.");}},50000);
    }

    private void poll(){
        Dlna device=active;
        if(device==null)return;
        if(busy||waiting){ui.postDelayed(update,1500);return;}
        MediaSession owner=session;
        worker.execute(()->{
            try{
                String status=device.state();
                int time=device.position();
                ui.post(()->{
                    if(owner!=session||device!=active)return;
                    if(status.equals("STOPPED")||status.equals("NO_MEDIA_PRESENT")){finishCast();return;}
                    misses=0;
                    if(relay!=null)relay.keepAlive();
                    int code=status.equals("PLAYING")?PlaybackState.STATE_PLAYING:
                        status.startsWith("PAUSED")?PlaybackState.STATE_PAUSED:PlaybackState.STATE_BUFFERING;
                    state(code,time);
                    if(time>=0&&port!=null)port.postMessage(new WebMessage("sync:"+time));
                    ui.removeCallbacks(update);ui.postDelayed(update,3000);
                });
            }catch(Exception disconnected){
                ui.post(()->{
                    if(owner!=session)return;
                    if(++misses>=4)finishCast();else ui.postDelayed(update,3000);
                });
            }
        });
    }

    private void send(Dlna device,JSONObject data){
        String url=data.optString("url");
        final boolean hls=data.optBoolean("hls",false);
        Dlna previous=active;
        finishCast();
        int width=data.optInt("width"),height=data.optInt("height");
        duration=Math.max(0,data.optInt("duration"));
        position=Math.max(0,data.optInt("time"));
        if(duration>0 && position>=duration-2)position=0;
        hasNext=data.optBoolean("next");misses=0;
        String resolution=width>0&&height>0?width+"×"+height:"Original";
        Log.i(TAG,"source "+resolution+" resume="+position+" next="+hasNext);
        begin(device,resolution);
        notice("Conectando à TV…");
        final int resume=position;
        final WebMessagePort channel=port;
        run(()->{
            if(previous!=null)try{previous.stop();}catch(Exception ignored){}
            String source=null;
            long length=0;
            try{
                if(!hls){
                LocalMedia local=new LocalMedia(channel,device);
                relay=local;
                source=local.open();
                length=local.length();
                Log.i(TAG,"MP4 confirmado");
                }
            }catch(java.io.IOException unavailable){
                release();
                Log.i(TAG,"MP4 local indisponivel");
            }
            device.start(source==null?url:source,length,duration,width,height,hls);
            int last=-1;
            boolean sought=resume<2;
            long deadline=SystemClock.elapsedRealtime()+60000;
            for(int i=0;SystemClock.elapsedRealtime()<deadline;i++){
                Thread.sleep(1000);
                String status;
                int time;
                try{
                    status=device.state();
                    time="PLAYING".equals(status)?device.position():-1;
                }catch(java.net.SocketTimeoutException slow){
                    Log.i(TAG,"TV ocupada, mantendo envio");
                    continue;
                }
                if("PLAYING".equals(status)){
                    if(time<0)continue;
                    if(!sought){
                        sought=true;
                        try{device.seek(resume);}catch(Exception unsupported){ui.post(()->notice("A TV não aceitou retomar a posição."));}
                        continue;
                    }
                    Log.i(TAG,"PLAYING "+time);
                    if(last>=0 && time>last){
                        int level=-1;
                        if(device.hasVolume())try{level=device.volume();}catch(Exception ignored){}
                        int current=level;
                        return ()->{
                            active=device;
                            if(volume!=null&&current>=0)volume.setCurrentVolume(current);
                            if(port!=null)port.postMessage(new WebMessage("pause"));
                            state(PlaybackState.STATE_PLAYING,time);ui.postDelayed(update,2000);
                            notice("Transmitindo para "+device.name);
                        };
                    }
                    last=time;
                }else if(i>3 && "STOPPED".equals(status))break;
            }
            return ()->{finishCast();notice("A TV não confirmou o início do vídeo.");};
        });
    }
    private void controls(JSONObject data){
        List<String> names=new ArrayList<>(Arrays.asList("Pausar","Continuar","Voltar 10 s","Avançar 10 s","Voltar 30 s","Avançar 30 s"));
        if(active.hasVolume()){names.add("Volume −");names.add("Volume +");}
        if(hasNext)names.add("Próximo episódio");
        names.add("Encerrar transmissão");names.add("Escolher dispositivo");
        dialog=new AlertDialog.Builder(activity).setTitle(active.name+" · "+Dlna.clock(position))
            .setItems(names.toArray(new String[0]),(d,i)->{
                switch(names.get(i)){
                    case "Pausar":command("pause",0);break;
                    case "Continuar":command("play",0);break;
                    case "Encerrar transmissão":command("stop",0);break;
                    case "Volume −":command("volume",-1);break;
                    case "Volume +":command("volume",1);break;
                    case "Próximo episódio":next();break;
                    case "Escolher dispositivo":discover(data);break;
                    default:command("move",new int[]{-10,10,-30,30}[i-2]);
                }
            }).setNegativeButton("Cancelar",null).show();
    }
}

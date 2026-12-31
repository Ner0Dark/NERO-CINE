package br.cine.nero;

import android.os.*;
import android.util.*;
import android.webkit.*;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLong;
import java.util.regex.*;

/** Serve only the selected CORS-readable MP4, only to the chosen renderer on its Wi-Fi interface. */
final class LocalMedia implements Closeable {
    private final WebMessagePort port;
    private final Handler main=new Handler(Looper.getMainLooper());
    private final Map<String,ArrayBlockingQueue<String>> pending=new ConcurrentHashMap<>();
    private final Set<Socket> clients=Collections.newSetFromMap(new ConcurrentHashMap<Socket,Boolean>());
    private final String path="/"+UUID.randomUUID()+".mp4";
    private final ServerSocket server=new ServerSocket();
    private final ThreadPoolExecutor pool=new ThreadPoolExecutor(0,4,10,TimeUnit.SECONDS,new SynchronousQueue<Runnable>());
    private static final AtomicLong serial=new AtomicLong();
    private final InetAddress renderer;
    private volatile long size, touched=SystemClock.elapsedRealtime();
    private volatile boolean closed,independent;
    private volatile String resolved;
    private final android.net.Network wifi;
    private final Set<HttpURLConnection> downloads=Collections.newSetFromMap(new ConcurrentHashMap<HttpURLConnection,Boolean>());
    private final AtomicLong count=new AtomicLong();
    void source(String message){
        int split=message.indexOf(':',7);
        if(split<0||!pending.containsKey(message.substring(7,split))||resolved!=null)return;
        String url=message.substring(split+1);
        if(CastController.valid(url))resolved=url;
    }

    // Only use the exact HTTPS response that the browser has already played or validated.
    // Reject redirects, private addresses, mismatched bytes and non-MP4 responses.
    private byte[] fetchRange(long start,long end)throws IOException{
        ByteArrayOutputStream probe=new ByteArrayOutputStream();
        streamRange(start,end,probe,new long[]{start});
        return probe.toByteArray();
    }
    private void streamRange(long start,long end,OutputStream out,long[] cursor)throws IOException{
        if(closed||resolved==null)throw new IOException("closed");
        URL url=new URL(resolved);
        for(InetAddress a:wifi.getAllByName(url.getHost())){
            if(a.isLoopbackAddress()||a.isLinkLocalAddress()||a.isSiteLocalAddress()||a.isMulticastAddress()||
               a.isAnyLocalAddress()||(a instanceof Inet6Address&&(a.getAddress()[0]&254)==252))throw new IOException("host");
        }
        HttpURLConnection request=(HttpURLConnection)wifi.openConnection(url);
        downloads.add(request);
        try{
            request.setInstanceFollowRedirects(false);
            request.setUseCaches(false);
            request.setRequestProperty("Range","bytes="+start+"-"+end);
            request.setRequestProperty("Accept-Encoding","identity");
            request.setConnectTimeout(5000);request.setReadTimeout(10000);
            int status=request.getResponseCode();
            if(status!=206||!("bytes "+start+"-"+end+"/"+size).equals(request.getHeaderField("Content-Range"))||
                request.getContentType()==null||!request.getContentType().toLowerCase(Locale.ROOT).startsWith("video/mp4")){
                Log.i("NeroDLNA","MP4 HTTP "+status);
                throw new IOException("range");
            }
            byte[] buffer=new byte[32768];
            try(InputStream stream=request.getInputStream()){
                while(!closed && cursor[0]<=end){
                    int n=stream.read(buffer,0,(int)Math.min(buffer.length,end-cursor[0]+1));
                    if(n<0)throw new EOFException();
                    out.write(buffer,0,n);
                    cursor[0]+=n;
                    touched=SystemClock.elapsedRealtime();
                }
                if(closed)throw new IOException("closed");
            }
        }finally{downloads.remove(request);request.disconnect();}
    }
    private static final Pattern RANGE=Pattern.compile("(?i)bytes=([0-9]*)-([0-9]*)");

    LocalMedia(WebMessagePort port,Dlna device)throws IOException{
        this.port=port;renderer=device.address;wifi=device.network;
        try(DatagramSocket route=new DatagramSocket()){
            device.network.bindSocket(route);
            route.connect(renderer,1900);
            InetAddress local=route.getLocalAddress();
            if(!local.isSiteLocalAddress())throw new IOException("Wi-Fi");
            server.bind(new InetSocketAddress(local,0),4);
        }
    }
    void keepAlive(){touched=SystemClock.elapsedRealtime();}
    long length(){return size;}
    String open()throws Exception{
        byte[] header=read(0,1023);
        if(!"ftyp".equals(new String(header,4,4,"US-ASCII")))throw new IOException("Not MP4");
        try{independent=Arrays.equals(header,fetchRange(0,1023));}
        catch(IOException error){Log.i("NeroDLNA","probe "+error.getClass().getSimpleName());}
        Log.i("NeroDLNA","native="+independent);
        server.setSoTimeout(5000);
        new Thread(()->{
            try{
                while(!closed && SystemClock.elapsedRealtime()-touched<180000){
                    try{
                        Socket s=server.accept();
                        if(!s.getInetAddress().equals(renderer)){s.close();continue;}
                        clients.add(s);
                        try{pool.execute(()->serve(s));}
                        catch(RejectedExecutionException full){clients.remove(s);s.close();}
                    }catch(SocketTimeoutException idle){}
                }
            }catch(IOException ignored){}finally{close();}
        },"NeroMedia").start();
        return "http://"+server.getInetAddress().getHostAddress()+":"+server.getLocalPort()+path;
    }
    void receive(String msg){
        int colon=msg.indexOf(':',5);
        if(colon<0)return;
        ArrayBlockingQueue<String> q=pending.get(msg.substring(5,colon));
        if(q!=null)q.offer(msg.substring(colon+1));
    }
    private byte[] read(long start,long end)throws Exception{
        if(closed)throw new IOException("closed");
        String key=Long.toString(serial.incrementAndGet());
        ArrayBlockingQueue<String> q=new ArrayBlockingQueue<>(1);
        pending.put(key,q);
        try{
            main.post(()->{if(!closed)port.postMessage(new WebMessage(key+":"+start+":"+end));});
            String msg=q.poll(17,TimeUnit.SECONDS);
            if(msg==null)throw new SocketTimeoutException();
            int split=msg.indexOf(':');
            long total=Long.parseLong(msg.substring(0,split));
            if(total<=end || (size!=0&&size!=total))throw new IOException("MP4");
            size=total;
            byte[] data=android.util.Base64.decode(msg.substring(split+1),android.util.Base64.DEFAULT);
            if(data.length!=end-start+1)throw new IOException("Incomplete MP4");
            return data;
        }finally{pending.remove(key);}
    }
    private void serve(Socket socket){
        try(Socket s=socket){
            s.setSoTimeout(7000);
            InputStream in=new BufferedInputStream(s.getInputStream());
            String request=Dlna.line(in).trim().replaceAll(" +"," ");
            Log.i("NeroDLNA",request.startsWith("GET ")?"GET recebido":"consulta recebida");
            boolean head=request.startsWith("HEAD ");
            if(!request.equals((head?"HEAD ":"GET ")+path+" HTTP/1.1")&&!request.equals((head?"HEAD ":"GET ")+path+" HTTP/1.0"))return;
            String range=null;
            for(int i=0;i<60;i++){
                String h=Dlna.line(in);
                if(h.isEmpty())break;
                if(i==59)return;
                if(h.regionMatches(true,0,"Range:",0,6))range=h.substring(6).replace(" ","");
            }
            long from=0,to=size-1;
            OutputStream out=s.getOutputStream();
            if(range!=null){
                Matcher m=RANGE.matcher(range);
                if(!m.matches()){Log.i("NeroDLNA","range invalido");return;}
                if(m.group(1).isEmpty())from=Math.max(0,size-Long.parseLong(m.group(2)));
                else{
                    from=Long.parseLong(m.group(1));
                    if(!m.group(2).isEmpty())to=Math.min(to,Long.parseLong(m.group(2)));
                }
                if(from>to){
                    out.write(("HTTP/1.1 416 Range Not Satisfiable\r\nContent-Range: bytes */"+size+"\r\nContent-Length: 0\r\n\r\n").getBytes("US-ASCII"));return;
                }
            }
            touched=SystemClock.elapsedRealtime();
            Log.i("NeroDLNA",head?"TV HEAD":"TV GET "+from);
            String response="HTTP/1.1 "+(range==null?"200 OK":"206 Partial Content")+"\r\nContent-Type: video/mp4\r\nAccept-Ranges: bytes\r\nContent-Length: "+(to-from+1)
                +"\r\ntransferMode.dlna.org: Streaming\r\n"
                +(range==null?"":"Content-Range: bytes "+from+"-"+to+"/"+size+"\r\n")+"Connection: close\r\n\r\n";
            out.write(response.getBytes("US-ASCII"));out.flush();
            if(head)return;
            long[] cursor={from};
            int retries=0;
            while(cursor[0]<=to&&!closed){
                long start=cursor[0];
                if(independent){
                    try{
                        streamRange(start,Math.min(to,start+8388607),out,cursor);
                        retries=0;
                    }catch(SocketTimeoutException|EOFException slow){
                        if(closed||++retries>2)throw slow;
                        Log.i("NeroDLNA","retomando no byte "+cursor[0]);
                        continue;
                    }
                }else{
                    long end=Math.min(to,start+524287);
                    out.write(read(start,end));cursor[0]=end+1;
                }
                if(count.incrementAndGet()<=4||count.get()%12==0)Log.i("NeroDLNA","entregue ate "+cursor[0]);
                touched=SystemClock.elapsedRealtime();
            }
        }catch(Exception e){
            if(!closed)Log.i("NeroDLNA","fim de trecho "+e.getClass().getSimpleName());
        }finally{clients.remove(socket);}
    }
    @Override public synchronized void close(){
        if(closed)return;closed=true;
        try{server.close();}catch(IOException ignored){}
        for(Socket s:clients)try{s.close();}catch(IOException ignored){}
        pool.shutdownNow();
        if(!downloads.isEmpty())new Thread(()->{for(HttpURLConnection req:downloads)req.disconnect();},"NeroStop").start();
        main.post(()->{try{port.postMessage(new WebMessage("end"));}catch(IllegalStateException ignored){}});
    }
}

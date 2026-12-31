package br.cine.nero;

import android.content.Context;
import android.net.*;
import android.util.Xml;
import org.xmlpull.v1.XmlPullParser;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.*;

/** SSDP discovery and AVTransport. Only use a renderer's own LAN address for HTTP. */
final class Dlna {
    private static final String TYPE="urn:schemas-upnp-org:service:AVTransport:1";
    private static final Pattern LOCATION=Pattern.compile("(?im)^location:[ \\t]*(\\S+)");
    private static final int LIMIT=256*1024;
    final String name;
    private static final String RENDER="urn:schemas-upnp-org:service:RenderingControl:1";
    private final URI control;
    private URI audio;
    static final String FEATURES="DLNA.ORG_OP=01;DLNA.ORG_CI=0;DLNA.ORG_FLAGS=01700000000000000000000000000000";
    final InetAddress address;
    final Network network;

    private Dlna(Network network,InetAddress address,String name,URI control){
        this.network=network; this.address=address; this.name=name; this.control=control;
    }

    static List<Dlna> find(Context context) throws Exception {
        ConnectivityManager cm=(ConnectivityManager)context.getSystemService(Context.CONNECTIVITY_SERVICE);
        Network net=cm.getActiveNetwork();
        NetworkCapabilities caps=cm.getNetworkCapabilities(net);
        if(caps==null||!caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI))throw new IOException("Wi-Fi");
        LinkProperties links=cm.getLinkProperties(net);
        if(links==null)throw new IOException("Wi-Fi");
        Map<InetAddress,URI> found=new LinkedHashMap<>();
        try(DatagramSocket socket=new DatagramSocket()){
            net.bindSocket(socket);
            byte[] request=("M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 1\r\nST: urn:schemas-upnp-org:device:MediaRenderer:1\r\n\r\n").getBytes("US-ASCII");
            DatagramPacket search=new DatagramPacket(request,request.length,InetAddress.getByName("239.255.255.250"),1900);
            byte[] buffer=new byte[8192];
            for(int attempt=0;attempt<2;attempt++){
                socket.send(search);
                long end=android.os.SystemClock.elapsedRealtime()+1300;
                while(found.size()<12){
                    long left=end-android.os.SystemClock.elapsedRealtime();
                    if(left<=0)break;
                    socket.setSoTimeout((int)left);
                    DatagramPacket p=new DatagramPacket(buffer,buffer.length);
                    try{socket.receive(p);}catch(SocketTimeoutException done){break;}
                    InetAddress host=p.getAddress();
                    if(!(host instanceof Inet4Address)||!host.isSiteLocalAddress())continue;
                    boolean local=false;
                    for(RouteInfo route:links.getRoutes()){
                        if(!route.hasGateway() && route.getDestination().getPrefixLength()>0 && route.matches(host))local=true;
                    }
                    if(!local)continue;
                    Matcher m=LOCATION.matcher(new String(buffer,0,p.getLength(),"US-ASCII"));
                    if(m.find())try{
                        URI uri=URI.create(m.group(1));
                        if(safe(uri,host))found.put(host,uri);
                    }catch(IllegalArgumentException ignored){}
                }
            }
        }
        List<Dlna> result=new ArrayList<>();
        for(Map.Entry<InetAddress,URI> entry:found.entrySet())try{
            URI base=entry.getValue();
            String description=http(net,entry.getKey(),base,null,null);
            String name=element(description,"friendlyName");
            XmlPullParser xml=parser(description);
            String type=""; URI av=null,volume=null;
            String path=null;
            for(int ev=xml.next();ev!=XmlPullParser.END_DOCUMENT;ev=xml.next()){
                String tag=xml.getName();
                if(ev==XmlPullParser.START_TAG){
                    if("service".equals(tag)){type="";path=null;}
                    if("serviceType".equals(tag))type=xml.nextText().trim();
                    if("controlURL".equals(tag))path=xml.nextText().trim();
                }else if(ev==XmlPullParser.END_TAG && "service".equals(tag) && path!=null){
                    URI control=base.resolve(path);
                    if(safe(control,entry.getKey())){
                        if(TYPE.equals(type))av=control;
                        if(RENDER.equals(type))volume=control;
                    }
                }
            }
            if(av!=null&&!name.isEmpty()){
                Dlna device=new Dlna(net,entry.getKey(),name.substring(0,Math.min(80,name.length())),av);
                device.audio=volume;
                result.add(device);
            }
        }catch(Exception invalid){android.util.Log.i("NeroDLNA","description "+invalid.getClass().getSimpleName());}
        return result;
    }

    static boolean safe(URI u,InetAddress host){
        return "http".equalsIgnoreCase(u.getScheme()) && host.getHostAddress().equals(u.getHost())
            && u.getRawUserInfo()==null && u.getRawFragment()==null && u.getPort()!=0 && u.getPort()<=65535;
    }
    private static XmlPullParser parser(String text)throws Exception{
        if(text.toUpperCase(Locale.ROOT).contains("<!DOCTYPE"))throw new IOException("DTD");
        XmlPullParser p=Xml.newPullParser();
        p.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES,true);
        p.setInput(new StringReader(text));
        return p;
    }
    private static String element(String text,String key)throws Exception{
        XmlPullParser p=parser(text);
        while(p.next()!=XmlPullParser.END_DOCUMENT){
            if(p.getEventType()==XmlPullParser.START_TAG && key.equals(p.getName()))return p.nextText().trim();
        }
        return "";
    }

    // UPnP uses local HTTP. Keep Android's cleartext ban for the WebView and all internet traffic.
    private static String http(Network net,InetAddress host,URI uri,String action,String xml)throws Exception{
        if(!safe(uri,host))throw new IOException("Renderer");
        int port=uri.getPort()==-1?80:uri.getPort();
        try(Socket socket=net.getSocketFactory().createSocket()){
            socket.connect(new InetSocketAddress(host,port),action==null?2000:5000);
            socket.setSoTimeout(action!=null&&action.endsWith("#Play")?18000:6000);
            String path=uri.getRawPath().isEmpty()?"/":uri.getRawPath();
            if(uri.getRawQuery()!=null)path+="?"+uri.getRawQuery();
            byte[] body=xml==null?new byte[0]:xml.getBytes(StandardCharsets.UTF_8);
            String headers=(action==null?"GET ":"POST ")+path+" HTTP/1.1\r\nHost: "+host.getHostAddress()+":"+port+"\r\nConnection: close\r\n";
            if(action!=null)headers+="Content-Type: text/xml; charset=\"utf-8\"\r\nSOAPAction: \""+action+"\"\r\nContent-Length: "+body.length+"\r\n";
            OutputStream out=socket.getOutputStream();
            out.write((headers+"\r\n").getBytes("US-ASCII"));out.write(body);out.flush();
            InputStream in=new BufferedInputStream(socket.getInputStream());
            String status=line(in);
            int length=-1;
            boolean chunks=false;
            for(int i=0;i<100;i++){
                String h=line(in).toLowerCase(Locale.ROOT);
                if(h.isEmpty())break;
                if(i==99)throw new IOException("headers");
                if(h.startsWith("content-length:"))length=Integer.parseInt(h.substring(15).trim());
                if(h.startsWith("transfer-encoding:")&&h.contains("chunked"))chunks=true;
            }
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();
            if(chunks){
                while(true){
                    int size=Integer.parseInt(line(in).split(";",2)[0].trim(),16);
                    if(size==0)break;
                    if(size<0)throw new IOException("chunk");
                    copy(in,bytes,size);if(!line(in).isEmpty())throw new IOException("chunk");
                }
            }else copy(in,bytes,length);
            String response=bytes.toString("UTF-8");
            if(!status.matches("HTTP/1\\.[01] 2\\d\\d.*")){
                String code=element(response,"errorCode");
                throw new IOException(code.matches("[0-9]{3}")?"UPnP "+code:"HTTP");
            }
            return response;
        }
    }
    static String line(InputStream in)throws IOException{
        StringBuilder s=new StringBuilder();
        while(s.length()<8192){
            int c=in.read();if(c<0)throw new EOFException();
            if(c==10)return s.toString();
            if(c!=13)s.append((char)c);
        }
        throw new IOException("line");
    }
    private static void copy(InputStream in,ByteArrayOutputStream dest,int length)throws IOException{
        if(length>LIMIT-dest.size())throw new IOException("size");
        byte[] block=new byte[4096];
        while(length!=0){
            int count=in.read(block,0,length<0?block.length:Math.min(length,block.length));
            if(count<0){if(length<0)return;throw new EOFException();}
            if(dest.size()+count>LIMIT)throw new IOException("size");
            dest.write(block,0,count);
            if(length>0)length-=count;
        }
    }
    private String action(String method,String args)throws Exception{
        boolean sound=method.endsWith("Volume");
        String service=sound?RENDER:TYPE;
        if(sound&&audio==null)throw new IOException("volume");
        String xml="<?xml version=\"1.0\" encoding=\"utf-8\"?><s:Envelope xmlns:s=\"http://schemas.xmlsoap.org/soap/envelope/\" s:encodingStyle=\"http://schemas.xmlsoap.org/soap/encoding/\"><s:Body><u:"+method+" xmlns:u=\""+service+"\"><InstanceID>0</InstanceID>"+args+"</u:"+method+"></s:Body></s:Envelope>";
        return http(network,address,sound?audio:control,service+"#"+method,xml);
    }
    // Never stop a different sender or interrupt a playing session.
    private boolean recoverPending(String url)throws Exception{
        if(!url.startsWith("http://")||!state().endsWith("TRANSITIONING"))return false;
        String info=action("GetMediaInfo","");
        String stale=element(info,"CurrentURI");
        if(!element(info,"CurrentURIMetaData").contains("Nero Cine")||
            !stale.startsWith("http://"+URI.create(url).getHost()+":")||
            !stale.matches("http://[0-9.]+:[0-9]+/[a-f0-9-]{36}[.]mp4")||
            !element(action("GetCurrentTransportActions",""),"Actions").equalsIgnoreCase("Stop"))return false;
        if(!stale.equals(element(action("GetMediaInfo",""),"CurrentURI")))return false;
        stop();
        for(int i=0;i<6;i++){
            String status=state();
            if("STOPPED".equals(status)||"NO_MEDIA_PRESENT".equals(status))return true;
            Thread.sleep(350);
        }
        return false;
    }
    void start(String url,long size,int duration,int width,int height,boolean hls)throws Exception{
        String escaped=android.text.TextUtils.htmlEncode(url);
        String metadata="";
        if(hls || url.startsWith("http://")){
            String attrs=(duration>0?" duration='"+clock(duration)+"'":"")+
                (width>0&&height>0?" resolution='"+width+"x"+height+"'":"");
            metadata="<DIDL-Lite xmlns='urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/' xmlns:dc='http://purl.org/dc/elements/1.1/' xmlns:upnp='urn:schemas-upnp-org:metadata-1-0/upnp/'>"
                +"<item id='1' parentID='0' restricted='1'><dc:title>Nero Cine</dc:title><upnp:class>object.item.videoItem</upnp:class>"
                +"<res"+(size>0?" size='"+size+"'":"")+attrs+" protocolInfo='http-get:*:"+
                    (hls?"application/vnd.apple.mpegurl:*":"video/mp4:"+FEATURES)+"'>"+escaped+"</res></item></DIDL-Lite>";
            metadata=android.text.TextUtils.htmlEncode(metadata.replace((char)39,(char)34));
        }
        try{
            action("SetAVTransportURI","<CurrentURI>"+escaped+"</CurrentURI><CurrentURIMetaData>"+metadata+"</CurrentURIMetaData>");
        }catch(IOException error){
            if("UPnP 701".equals(error.getMessage())&&recoverPending(url)){
                android.util.Log.i("NeroDLNA","sessao anterior liberada");
                action("SetAVTransportURI","<CurrentURI>"+escaped+"</CurrentURI><CurrentURIMetaData>"+metadata+"</CurrentURIMetaData>");
            }else{
            if(metadata.isEmpty()||!"UPnP 716".equals(error.getMessage()))throw error;
            action("SetAVTransportURI","<CurrentURI>"+escaped+"</CurrentURI><CurrentURIMetaData></CurrentURIMetaData>");
            }
        }
        android.util.Log.i("NeroDLNA","endereco aceito");
        try{play();}catch(SocketTimeoutException slow){android.util.Log.i("NeroDLNA","Play pendente");}
    }
    void play()throws Exception{action("Play","<Speed>1</Speed>");}
    void pause()throws Exception{action("Pause","");}
    void stop()throws Exception{action("Stop","");}
    String state()throws Exception{return element(action("GetTransportInfo",""),"CurrentTransportState");}
    static String clock(int secs){
        return String.format(Locale.US,"%02d:%02d:%02d",secs/3600,(secs/60)%60,secs%60);
    }
    static int seconds(String clock){
        if(!clock.matches("[0-9]{1,3}:[0-5][0-9]:[0-5][0-9]([.][0-9]+)?"))return -1;
        String[] fields=clock.split("[:.]");
        return Integer.parseInt(fields[0])*3600+Integer.parseInt(fields[1])*60+Integer.parseInt(fields[2]);
    }
    int position()throws Exception{return seconds(element(action("GetPositionInfo",""),"RelTime"));}
    void seek(int pos)throws Exception{
        action("Seek","<Unit>REL_TIME</Unit><Target>"+clock(Math.max(0,pos))+"</Target>");
        android.util.Log.i("NeroDLNA","Seek "+pos);
    }
    boolean hasVolume(){return audio!=null;}
    int volume()throws Exception{
        return Integer.parseInt(element(action("GetVolume","<Channel>Master</Channel>"),"CurrentVolume"));
    }
    int changeVolume(int delta)throws Exception{
        int level=Math.min(100,Math.max(0,volume()+delta));
        action("SetVolume","<Channel>Master</Channel><DesiredVolume>"+level+"</DesiredVolume>");
        return volume();
    }
}

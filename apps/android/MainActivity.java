package br.cine.nero;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.*;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;

public final class MainActivity extends Activity {
    private static final String HOST = "nero-cine.onrender.com";
    private WebView web;
    private FrameLayout root;
    private boolean tv;
    private int previousOrientation;
    private CastController cast;
    private View full;
    private WebChromeClient.CustomViewCallback closeFull;
    private ValueCallback<Uri[]> choose;
    private String home() {return "https://"+HOST+(tv?"/?device=tv":"/?device=android");}
    private boolean trusted(Uri u) {
        return u!=null && "https".equals(u.getScheme()) && HOST.equals(u.getHost()) &&
          (u.getPort()==-1 || u.getPort()==443) && u.getUserInfo()==null;
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        tv=getPackageName().endsWith(".tv") ||
          ((UiModeManager)getSystemService(UI_MODE_SERVICE)).getCurrentModeType()==Configuration.UI_MODE_TYPE_TELEVISION;
        root=new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(9,9,16));
        root.setFitsSystemWindows(true);
        web=new WebView(this);
        web.setBackgroundColor(Color.rgb(9,9,16));
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        setContentView(root);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setSupportMultipleWindows(true);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        try {
            String version=getPackageManager().getPackageInfo(getPackageName(),0).versionName;
            s.setUserAgentString(s.getUserAgentString()+(getPackageName().endsWith(".tv")?" NeroTV/":" NeroAndroid/")+version);
        } catch(android.content.pm.PackageManager.NameNotFoundException ignored) {}
        web.setDownloadListener((url,ua,disposition,mime,length)->{
            Uri link=Uri.parse(url);
            String target=getPackageName().endsWith(".tv")?"AndroidTV":"Android";
            if(!trusted(link)||link.getEncodedPath()==null||
               !link.getEncodedPath().matches("/pacotes/Nero-Cine-"+target+"-[0-9]+[.][0-9]+[.][0-9]+[.]apk")||
               link.getQuery()!=null||link.getFragment()!=null)return;
            try { startActivity(new Intent(Intent.ACTION_VIEW,link)); }
            catch(ActivityNotFoundException ignored){
                Toast.makeText(this,"Abra nero-cine.onrender.com/downloads/ no navegador.",Toast.LENGTH_LONG).show();
            }
        });
        if(tv) getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        if(!tv)cast=new CastController(this,web);
        web.setWebViewClient(new WebViewClient(){
            @Override public void onPageStarted(WebView w,String url,android.graphics.Bitmap icon){
                if(cast!=null)cast.detach();
            }
            @Override public void onPageFinished(WebView w,String url){
                if(cast!=null && trusted(Uri.parse(url)))cast.attach(HOST);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest req) {
                if(!req.isForMainFrame() || trusted(req.getUrl()))return false;
                if(req.hasGesture() && "https".equals(req.getUrl().getScheme())) {
                    try {startActivity(new Intent(Intent.ACTION_VIEW,req.getUrl()));}
                    catch(ActivityNotFoundException ignored){}
                }
                return true;
            }
            @Override public void onReceivedHttpError(WebView w, WebResourceRequest req, WebResourceResponse res){
                if(req.getRequestHeaders().containsKey("Range"))
                    android.util.Log.w("NeroMedia","HTTP "+res.getStatusCode());
            }
            @Override public void onReceivedError(WebView w, WebResourceRequest req, WebResourceError error){
                if(!req.isForMainFrame())return;
                Button retry=new Button(MainActivity.this);
                retry.setText("Sem conexão. Tentar novamente");
                retry.setOnClickListener(v->{root.removeView(retry); web.loadUrl(home());});
                root.addView(retry,new FrameLayout.LayoutParams(-2,-2,Gravity.CENTER));
                retry.requestFocus();
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public void onShowCustomView(View view, CustomViewCallback callback){
                if(full!=null){callback.onCustomViewHidden();return;}
                full=view; closeFull=callback;
                previousOrientation=getRequestedOrientation();
                if(!tv)setRequestedOrientation(android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
                root.setFitsSystemWindows(false);
                root.setPadding(0,0,0,0);
                if(android.os.Build.VERSION.SDK_INT>=28){
                    WindowManager.LayoutParams a=getWindow().getAttributes();
                    a.layoutInDisplayCutoutMode=WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                    getWindow().setAttributes(a);
                }
                root.addView(view,new FrameLayout.LayoutParams(-1,-1));
                view.requestFocus();
                getWindow().getDecorView().setSystemUiVisibility(5894);
                if(android.os.Build.VERSION.SDK_INT>=30){
                    WindowInsetsController bars=getWindow().getInsetsController();
                    if(bars!=null){
                        bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                        bars.hide(WindowInsets.Type.systemBars());
                    }
                }
                root.requestApplyInsets();
            }
            @Override public void onHideCustomView(){exitFull();}
            @Override public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(choose!=null)choose.onReceiveValue(null);
                choose=cb;
                Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE);
                try {startActivityForResult(pick,42);}
                catch(ActivityNotFoundException e){choose=null;cb.onReceiveValue(null);}
                return true;
            }
        });
        web.loadUrl(home()); web.requestFocus();
    }
    private void exitFull(){
        if(full==null)return;
        root.removeView(full);full=null;
        if(!tv)setRequestedOrientation(previousOrientation);
        root.setFitsSystemWindows(true);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
        if(android.os.Build.VERSION.SDK_INT>=30 && !tv && getWindow().getInsetsController()!=null)
            getWindow().getInsetsController().show(WindowInsets.Type.systemBars());
        root.requestApplyInsets();
        closeFull.onCustomViewHidden();web.requestFocus();
    }
    @Override protected void onActivityResult(int req,int result,Intent data){
        super.onActivityResult(req,result,data);
        if(req==42 && choose!=null) {
            Uri uri=data==null?null:data.getData();
            choose.onReceiveValue(result==RESULT_OK && uri!=null && "content".equals(uri.getScheme())?new Uri[]{uri}:null);
            choose=null;
        }
    }
    @Override public void onBackPressed(){
        if(full!=null){exitFull();return;}
        web.evaluateJavascript("!window.dispatchEvent(new KeyboardEvent('keydown',{key:'BrowserBack',cancelable:true}))",
            value->{if(!"true".equals(value))finish();});
    }
    @Override protected void onPause(){if(cast==null||!cast.casting())web.onPause();super.onPause();}
    @Override protected void onResume(){super.onResume();web.onResume();}
    @Override protected void onDestroy(){if(cast!=null)cast.destroy();root.removeView(web);web.destroy();super.onDestroy();}
}

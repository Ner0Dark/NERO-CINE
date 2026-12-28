using System;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: System.Reflection.AssemblyVersion("0.3.0.0")]
internal sealed class NeroCine : Form {
    private readonly WebView2 page = new WebView2();
    private const string HomeUrl = "https://nero-cine.onrender.com/";
    private bool full;
    private FormWindowState previous;
    private Rectangle bounds;
    [STAThread] static void Main() {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new NeroCine());
    }
    private NeroCine() {
        Text="Nero Cine";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(9,9,16);
        StartPosition=FormStartPosition.CenterScreen;
        Size=new Size(1366,820);
        MinimumSize=new Size(660,480);
        WindowState=FormWindowState.Maximized;
        page.Dock=DockStyle.Fill;
        page.DefaultBackgroundColor=BackColor;
        Controls.Add(page);
        Shown+=Ready;
    }
    private void ScreenMode(bool active) {
        if(full==active)return;
        full=active;
        if(full) {
            previous=WindowState;
            bounds=WindowState==FormWindowState.Normal?Bounds:RestoreBounds;
            Rectangle area=Screen.FromControl(this).Bounds;
            WindowState=FormWindowState.Normal;
            FormBorderStyle=FormBorderStyle.None;
            Bounds=area;
        } else {
            FormBorderStyle=FormBorderStyle.Sizable;
            Bounds=bounds;
            WindowState=previous;
        }
    }
    private async void Ready(object sender, EventArgs e) {
        try {
            string profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"NeroCine","Aplicativo");
            var options=new CoreWebView2EnvironmentOptions();
            options.AdditionalBrowserArguments="--autoplay-policy=no-user-gesture-required";
            var runtime=await CoreWebView2Environment.CreateAsync(null,profile,options);
            await page.EnsureCoreWebView2Async(runtime);
            var core=page.CoreWebView2;
            core.PermissionRequested+=(s,args)=>{
                Uri u;
                if(args.PermissionKind==CoreWebView2PermissionKind.Autoplay &&
                    Uri.TryCreate(args.Uri,UriKind.Absolute,out u) && u.GetLeftPart(UriPartial.Authority)=="https://nero-cine.onrender.com"){
                    args.SavesInProfile=false;
                    args.State=CoreWebView2PermissionState.Allow;
                }
            };
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsWebMessageEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.NavigationStarting+=(s,args)=>{
                Uri u;
                args.Cancel=!Uri.TryCreate(args.Uri,UriKind.Absolute,out u) || u.GetLeftPart(UriPartial.Authority)!="https://nero-cine.onrender.com";
            };
            core.NewWindowRequested+=(s,args)=>args.Handled=true;
            core.Settings.UserAgent+=" NeroWindows/"+typeof(NeroCine).Assembly.GetName().Version.ToString(3);
            core.DownloadStarting+=(s,args)=>{
                if(!System.Text.RegularExpressions.Regex.IsMatch(args.DownloadOperation.Uri,
                    @"^https://nero-cine[.]onrender[.]com/pacotes/Nero-Cine-Windows-[0-9]+[.][0-9]+[.][0-9]+-x64[.]zip$"))
                    args.Cancel=true;
            };
            core.ContainsFullScreenElementChanged+=(s,args)=>ScreenMode(core.ContainsFullScreenElement);
            page.KeyDown+=(s,key)=>{
                if(key.KeyCode==Keys.F11){ScreenMode(!full);key.Handled=true;}
                if(key.KeyCode==Keys.Escape && full && !core.ContainsFullScreenElement)ScreenMode(false);
            };
            core.Navigate(HomeUrl+"?device=windows");
        } catch(Exception ex) {
            MessageBox.Show("Não foi possível iniciar. Confira o Microsoft Edge WebView2 Runtime. "+ex.Message,"Nero Cine");
            Close();
        }
    }
}

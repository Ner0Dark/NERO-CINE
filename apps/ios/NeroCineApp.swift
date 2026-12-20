import SwiftUI
import WebKit

@main struct NeroCineApp: App {
    var body: some Scene {
        WindowGroup {
            ZStack {
                Color(red: 0.035, green: 0.035, blue: 0.063).ignoresSafeArea()
                CinemaView()
            }.preferredColorScheme(.dark)
        }
    }
}

struct CinemaView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.allowsPictureInPictureMediaPlayback = true
        config.websiteDataStore = .default()
        config.applicationNameForUserAgent = "NeroCineIOS/0.1"
        let view = WKWebView(frame: .zero, configuration: config)
        view.isOpaque = false
        view.backgroundColor = .clear
        view.navigationDelegate = context.coordinator
        view.allowsBackForwardNavigationGestures = true
        view.load(URLRequest(url: URL(string:"https://nero-cine.onrender.com/?device=ios")!))
        return view
    }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
    final class Coordinator: NSObject, WKNavigationDelegate {
        func webView(_ webView: WKWebView, decidePolicyFor nav: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = nav.request.url else { decisionHandler(.cancel); return }
            if nav.targetFrame?.isMainFrame == false {
                decisionHandler(.allow); return
            }
            if url.scheme == "https", url.host == "nero-cine.onrender.com",
               url.port == nil || url.port == 443 {
                decisionHandler(.allow); return
            }
            if nav.navigationType == .linkActivated && url.scheme == "https" {
                UIApplication.shared.open(url)
            }
            decisionHandler(.cancel)
        }
    }
}

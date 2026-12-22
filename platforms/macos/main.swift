import Cocoa
import WebKit

// The desktop edition ships the exact same offline book as the HTML edition.
// There are no external navigation targets and the script bridge only toggles full screen.
@MainActor
final class BookApp: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    private var window: NSWindow!
    private var view: WKWebView!
    private let gameTitle = "从前有张贴纸 · Once Upon a Sticker"
    private var loaded = false
    func applicationDidFinishLaunching(_ notification: Notification) {
        let cfg = WKWebViewConfiguration()
        cfg.preferences.javaScriptCanOpenWindowsAutomatically = false
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.userContentController.add(self, name: "readerScreen")
        #if VERIFY
        cfg.websiteDataStore = .nonPersistent()
        let target = CGSize(width: 1280, height: 720)
        #else
        cfg.applicationNameForUserAgent = "StickerMac/1"
        let available = NSScreen.main?.visibleFrame.size ?? CGSize(width: 1440, height: 900)
        let w = min(1600, floor(min(available.width * 0.96, (available.height - 50) * 16 / 9)))
        let target = CGSize(width: w, height: floor(w * 9 / 16))
        #endif
        let rect = NSRect(origin: .zero, size: target)
        window = NSWindow(contentRect: rect, styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = gameTitle
        window.contentMinSize = NSSize(width: 800, height: 450)
        window.contentAspectRatio = NSSize(width: 16, height: 9)
        window.isReleasedWhenClosed = false
        window.collectionBehavior = [.fullScreenPrimary]
        window.appearance = NSAppearance(named: .aqua)
        window.backgroundColor = NSColor(calibratedRed: 0.25, green: 0.30, blue: 0.38, alpha: 1)
        view = WKWebView(frame: rect, configuration: cfg)
        view.navigationDelegate = self
        view.allowsBackForwardNavigationGestures = false
        view.allowsMagnification = false
        window.contentView = view
        window.center()
        setMenu()
        guard let local = Bundle.main.url(forResource: "Folio", withExtension: "html") else {
            NSLog("Missing bundled book")
            NSApp.terminate(nil)
            return
        }
        #if VERIFY
        window.alphaValue = 0
        window.orderBack(nil)
        DispatchQueue.main.asyncAfter(deadline: .now() + 50) { exit(70) }
        #else
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        #endif
        view.loadFileURL(local, allowingReadAccessTo: local)
    }
    func setMenu() {
        let bar = NSMenu()
        let head = bar.addItem(withTitle: gameTitle, action: nil, keyEquivalent: "")
        let book = NSMenu(title: gameTitle)
        book.addItem(withTitle: "关于" + gameTitle, action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        book.addItem(.separator())
        book.addItem(withTitle: "隐藏" + gameTitle, action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        book.addItem(withTitle: "退出" + gameTitle, action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        head.submenu = book
        let mode = bar.addItem(withTitle: "窗口", action: nil, keyEquivalent: "")
        let settings = NSMenu(title: "窗口")
        let full = settings.addItem(withTitle: "切换全屏", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        full.keyEquivalentModifierMask = [.control, .command]
        settings.addItem(withTitle: "最小化", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        settings.addItem(withTitle: "关闭", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        mode.submenu = settings
        NSApp.mainMenu = bar
    }
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "readerScreen", message.frameInfo.isMainFrame, message.body as? String == "toggle" {
            window.toggleFullScreen(nil)
        }
    }
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(navigationAction.request.url?.isFileURL == true ? .allow : .cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { return true }
    #if VERIFY
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        if loaded { return }
        loaded = true
        Task { await verify() }
    }
    func verify() async {
        do {
            let dir = URL(fileURLWithPath: ProcessInfo.processInfo.arguments[1], isDirectory: true)
            let input = try String(contentsOf: dir.appendingPathComponent("wk-case.js"), encoding: .utf8)
            for (i, step) in input.components(separatedBy: "// NEXT").enumerated() {
                let val = try await view.callAsyncJavaScript(step, arguments: [:], in: nil, contentWorld: .page)
                print("WK[\(i)] \(String(describing: val))")
                let shot = try await view.takeSnapshot(configuration: nil)
                if let data = shot.tiffRepresentation, let bits = NSBitmapImageRep(data: data), let png = bits.representation(using: .png, properties: [:]) {
                    try png.write(to: dir.appendingPathComponent("wk-\(i).png"))
                }
            }
            exit(0)
        } catch {
            print("WK errors", error as NSError, (error as NSError).userInfo)
            exit(1)
        }
    }
    #endif
}
@main
@MainActor
struct OnceUponASticker {
static func main() {
let app = NSApplication.shared
let delegate = BookApp()
app.delegate = delegate
#if VERIFY
app.setActivationPolicy(.accessory)
#else
app.setActivationPolicy(.regular)
#endif
withExtendedLifetime(delegate) { app.run() }
}
}

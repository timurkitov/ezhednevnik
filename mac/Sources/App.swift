// Ежедневник — нативная оболочка macOS для ежедневника по методике «Тайм-драйв».
// Окно AppKit с WKWebView, данные в ~/Library/Application Support/Ezhednevnik,
// напоминания через системные уведомления macOS.

import Cocoa
import WebKit
import UserNotifications
import UniformTypeIdentifiers

let appTitle = "Ежедневник"
let supportDir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    .appendingPathComponent("Ezhednevnik", isDirectory: true)
let dataURL = supportDir.appendingPathComponent("data.json")
let backupDir = supportDir.appendingPathComponent("backups", isDirectory: true)

func dayStamp(_ d: Date = Date()) -> String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.dateFormat = "yyyy-MM-dd"
    return f.string(from: d)
}

@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate,
    WKScriptMessageHandler, WKUIDelegate, WKNavigationDelegate, UNUserNotificationCenterDelegate {

    var window: NSWindow!
    var web: WKWebView!

    func applicationDidFinishLaunching(_ notification: Notification) {
        try? FileManager.default.createDirectory(at: backupDir, withIntermediateDirectories: true)
        buildMenu()

        // Загружаем сохранённые данные и передаём их странице до её запуска.
        var initial = "null"
        if let data = try? Data(contentsOf: dataURL),
           (try? JSONSerialization.jsonObject(with: data)) != nil,
           let text = String(data: data, encoding: .utf8) {
            initial = text
        }
        let controller = WKUserContentController()
        controller.addUserScript(WKUserScript(
            source: "window.__TD_DATA = \(initial);",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        for name in ["store", "reminders", "export", "notifyTest"] {
            controller.add(self, name: name)
        }
        let config = WKWebViewConfiguration()
        config.userContentController = controller

        web = WKWebView(frame: .zero, configuration: config)
        web.uiDelegate = self
        web.navigationDelegate = self

        window = NSWindow(
            contentRect: NSRect(x: 0, y: 0, width: 1200, height: 860),
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered, defer: false)
        window.title = appTitle
        window.minSize = NSSize(width: 420, height: 520)
        window.contentView = web
        window.delegate = self
        window.isReleasedWhenClosed = false
        window.center()
        window.setFrameAutosaveName("MainWindow")
        window.makeKeyAndOrderFront(nil)

        if let url = Bundle.main.url(forResource: "index", withExtension: "html") {
            web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }

        let center = UNUserNotificationCenter.current()
        center.delegate = self
        center.requestAuthorization(options: [.alert, .sound, .badge]) { _, _ in }

        NSApp.activate(ignoringOtherApps: true)
    }

    // Окно закрыто — приложение остаётся в Dock, клик по иконке открывает его снова.
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if !flag { window.makeKeyAndOrderFront(nil) }
        return true
    }

    // Страница сохраняет с задержкой 300 мс — перед выходом просим дописать немедленно.
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        web.evaluateJavaScript("window.tdFlush&&tdFlush()") { _, _ in
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
                NSApp.reply(toApplicationShouldTerminate: true)
            }
        }
        return .terminateLater
    }

    func windowWillClose(_ notification: Notification) { js("window.tdFlush&&tdFlush()") }

    // MARK: Сообщения от страницы

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        switch message.name {
        case "store":
            guard let text = message.body as? String, let data = text.data(using: .utf8) else { return }
            try? data.write(to: dataURL, options: .atomic)
            writeDailyBackup(data)
        case "reminders":
            scheduleReminders(message.body as? [[String: Any]] ?? [])
        case "export":
            guard let text = message.body as? String else { return }
            exportData(text)
        case "notifyTest":
            sendTestNotification()
        default:
            break
        }
    }

    func writeDailyBackup(_ data: Data) {
        let fm = FileManager.default
        let file = backupDir.appendingPathComponent("\(dayStamp()).json")
        try? data.write(to: file, options: .atomic)
        // Храним копии за последние 30 дней.
        if let files = try? fm.contentsOfDirectory(at: backupDir, includingPropertiesForKeys: nil) {
            let sorted = files.filter { $0.pathExtension == "json" }
                .sorted { $0.lastPathComponent > $1.lastPathComponent }
            for old in sorted.dropFirst(30) { try? fm.removeItem(at: old) }
        }
    }

    func exportData(_ text: String) {
        let panel = NSSavePanel()
        panel.nameFieldStringValue = "ezhednevnik-\(dayStamp()).json"
        panel.allowedContentTypes = [.json]
        panel.beginSheetModal(for: window) { response in
            if response == .OK, let url = panel.url {
                try? text.write(to: url, atomically: true, encoding: .utf8)
            }
        }
    }

    // MARK: Напоминания

    func scheduleReminders(_ items: [[String: Any]]) {
        let center = UNUserNotificationCenter.current()
        center.removeAllPendingNotificationRequests()
        let parser = DateFormatter()
        parser.locale = Locale(identifier: "en_US_POSIX")
        parser.dateFormat = "yyyy-MM-dd HH:mm"
        let now = Date()
        for (index, item) in items.prefix(60).enumerated() {
            guard let at = item["at"] as? String, let date = parser.date(from: at), date > now else { continue }
            let content = UNMutableNotificationContent()
            content.title = item["title"] as? String ?? appTitle
            content.body = item["body"] as? String ?? ""
            content.sound = .default
            let parts = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: date)
            let trigger = UNCalendarNotificationTrigger(dateMatching: parts, repeats: false)
            center.add(UNNotificationRequest(identifier: "td-\(index)", content: content, trigger: trigger))
        }
    }

    func sendTestNotification() {
        let center = UNUserNotificationCenter.current()
        center.getNotificationSettings { settings in
            let allowed = settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional
            Task { @MainActor in
                if !allowed {
                    let alert = NSAlert()
                    alert.messageText = "Уведомления выключены"
                    alert.informativeText = "Разрешите их: Системные настройки → Уведомления → Ежедневник."
                    alert.addButton(withTitle: "Открыть настройки")
                    alert.addButton(withTitle: "Позже")
                    if alert.runModal() == .alertFirstButtonReturn,
                       let url = URL(string: "x-apple.systempreferences:com.apple.preference.notifications") {
                        NSWorkspace.shared.open(url)
                    }
                    return
                }
                let content = UNMutableNotificationContent()
                content.title = "Ежедневник"
                content.body = "Так будут выглядеть напоминания о встречах."
                content.sound = .default
                let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 2, repeats: false)
                center.add(UNNotificationRequest(identifier: "td-test", content: content, trigger: trigger))
            }
        }
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter,
                                            willPresent notification: UNNotification,
                                            withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .sound, .list])
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter,
                                            didReceive response: UNNotificationResponse,
                                            withCompletionHandler completionHandler: @escaping () -> Void) {
        Task { @MainActor in
            NSApp.activate(ignoringOtherApps: true)
            self.window.makeKeyAndOrderFront(nil)
            self.js("tdGo('today')")
        }
        completionHandler()
    }

    // MARK: WebView

    // Выбор файла для «Восстановить» на вкладке «Данные».
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = false
        panel.allowedContentTypes = [.json]
        panel.beginSheetModal(for: window) { response in
            completionHandler(response == .OK ? panel.urls : nil)
        }
    }

    // Внешние ссылки открываем в браузере.
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = navigationAction.request.url, let scheme = url.scheme,
           ["http", "https", "mailto"].contains(scheme) {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    func js(_ code: String) { web.evaluateJavaScript(code, completionHandler: nil) }

    // MARK: Меню

    @objc func goToday() { js("tdGo('today')") }
    @objc func prevDay() { js("tdGoDay(-1)") }
    @objc func nextDay() { js("tdGoDay(1)") }
    @objc func openTab(_ sender: NSMenuItem) {
        if let tab = sender.representedObject as? String { js("tdGo('\(tab)')") }
    }
    @objc func exportMenu() { js("tdExport()") }
    @objc func showDataFolder() { NSWorkspace.shared.activateFileViewerSelecting([dataURL]) }

    func buildMenu() {
        let main = NSMenu()

        let appItem = NSMenuItem()
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "О программе «\(appTitle)»",
                        action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Скрыть «\(appTitle)»", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        let others = appMenu.addItem(withTitle: "Скрыть остальные",
                                     action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
        others.keyEquivalentModifierMask = [.command, .option]
        appMenu.addItem(withTitle: "Показать все", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "Завершить «\(appTitle)»", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu
        main.addItem(appItem)

        let fileItem = NSMenuItem()
        let fileMenu = NSMenu(title: "Файл")
        fileMenu.addItem(withTitle: "Экспортировать копию…", action: #selector(exportMenu), keyEquivalent: "e")
        fileMenu.addItem(withTitle: "Показать папку с данными", action: #selector(showDataFolder), keyEquivalent: "")
        fileMenu.addItem(.separator())
        fileMenu.addItem(withTitle: "Закрыть окно", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        fileItem.submenu = fileMenu
        main.addItem(fileItem)

        // Без меню «Правка» в WKWebView не работают ⌘C / ⌘V / ⌘Z.
        let editItem = NSMenuItem()
        let editMenu = NSMenu(title: "Правка")
        editMenu.addItem(withTitle: "Отменить", action: Selector(("undo:")), keyEquivalent: "z")
        let redo = editMenu.addItem(withTitle: "Повторить", action: Selector(("redo:")), keyEquivalent: "z")
        redo.keyEquivalentModifierMask = [.command, .shift]
        editMenu.addItem(.separator())
        editMenu.addItem(withTitle: "Вырезать", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "Копировать", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "Вставить", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "Выбрать все", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = editMenu
        main.addItem(editItem)

        let goItem = NSMenuItem()
        let goMenu = NSMenu(title: "Переход")
        goMenu.addItem(withTitle: "Сегодня", action: #selector(goToday), keyEquivalent: "t")
        let prev = goMenu.addItem(withTitle: "Предыдущий день", action: #selector(prevDay), keyEquivalent: "[")
        prev.keyEquivalentModifierMask = [.command]
        let next = goMenu.addItem(withTitle: "Следующий день", action: #selector(nextDay), keyEquivalent: "]")
        next.keyEquivalentModifierMask = [.command]
        goMenu.addItem(.separator())
        let tabs = [("День", "day"), ("Неделя", "week"), ("Контексты", "ctx"), ("Слоны", "goals"),
                    ("Картонка", "card"), ("Мемуарник", "memo"), ("Данные", "data")]
        for (i, (title, tab)) in tabs.enumerated() {
            let item = goMenu.addItem(withTitle: title, action: #selector(openTab(_:)), keyEquivalent: "\(i + 1)")
            item.representedObject = tab
        }
        goItem.submenu = goMenu
        main.addItem(goItem)

        let windowItem = NSMenuItem()
        let windowMenu = NSMenu(title: "Окно")
        windowMenu.addItem(withTitle: "Свернуть", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windowMenu.addItem(withTitle: "Изменить масштаб", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        windowItem.submenu = windowMenu
        main.addItem(windowItem)
        NSApp.windowsMenu = windowMenu

        NSApp.mainMenu = main
    }
}

@main
struct EzhednevnikApp {
    @MainActor
    static func main() {
        let app = NSApplication.shared
        let delegate = AppDelegate()
        app.delegate = delegate
        app.setActivationPolicy(.regular)
        app.run()
    }
}

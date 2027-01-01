import Cocoa
import QuartzCore
import Darwin
import CoreText

private enum Typography {
    static let regularName = "HarmonyOS_Sans_SC"
    static let boldName = "HarmonyOS_Sans_SC_Bold"
    static let fontFamily = "HarmonyOS Sans SC"

    /// 注册安装器包内自带的 HarmonyOS Sans SC 字体（不写入系统字体表，仅本进程可见）。
    static func registerBundledFonts() {
        for name in [regularName, boldName] {
            guard let url = Bundle.main.url(forResource: name, withExtension: "ttf") else { continue }
            CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }
    }

    /// 安装器界面统一字体：与 Web/桌面端共用 HarmonyOS Sans SC，缺字/注册失败时才回落系统字体。
    static func font(size: CGFloat, weight: NSFont.Weight) -> NSFont {
        let name = weight.rawValue >= NSFont.Weight.semibold.rawValue ? boldName : regularName
        return NSFont(name: name, size: size) ?? NSFont.systemFont(ofSize: size, weight: weight)
    }
}

private enum Palette {
    private static func dynamic(light: NSColor, dark: NSColor) -> NSColor {
        NSColor(name: nil) { appearance in
            let match = appearance.bestMatch(from: [.darkAqua, .aqua])
            return match == .darkAqua ? dark : light
        }
    }

    static let background = dynamic(
        light: NSColor(calibratedRed: 0.988, green: 0.989, blue: 0.994, alpha: 1),
        dark: NSColor(calibratedRed: 0.105, green: 0.107, blue: 0.118, alpha: 1)
    )
    static let title = dynamic(
        light: NSColor(calibratedWhite: 0.07, alpha: 1),
        dark: NSColor(calibratedWhite: 0.96, alpha: 1)
    )
    static let subtitle = dynamic(
        light: NSColor(calibratedWhite: 0.42, alpha: 1),
        dark: NSColor(calibratedWhite: 0.68, alpha: 1)
    )
    static let tertiary = dynamic(
        light: NSColor(calibratedWhite: 0.58, alpha: 1),
        dark: NSColor(calibratedWhite: 0.50, alpha: 1)
    )
    static let blue = dynamic(
        light: NSColor(calibratedRed: 0.24, green: 0.49, blue: 1.0, alpha: 1),
        dark: NSColor(calibratedRed: 0.32, green: 0.56, blue: 1.0, alpha: 1)
    )
    static let blueHover = dynamic(
        light: NSColor(calibratedRed: 0.18, green: 0.42, blue: 0.93, alpha: 1),
        dark: NSColor(calibratedRed: 0.42, green: 0.64, blue: 1.0, alpha: 1)
    )
    static let blueDisabled = dynamic(
        light: NSColor(calibratedRed: 0.52, green: 0.67, blue: 1.0, alpha: 1),
        dark: NSColor(calibratedRed: 0.30, green: 0.40, blue: 0.58, alpha: 1)
    )
    static let error = dynamic(
        light: NSColor(calibratedRed: 0.84, green: 0.20, blue: 0.18, alpha: 1),
        dark: NSColor(calibratedRed: 1.0, green: 0.42, blue: 0.38, alpha: 1)
    )
}

private final class InstallButton: NSButton {
    var fillColor: NSColor = Palette.blue {
        didSet { updateBackground() }
    }
    var hoverColor: NSColor = Palette.blueHover
    private var isHovered = false

    override init(frame frameRect: NSRect) {
        super.init(frame: frameRect)
        isBordered = false
        wantsLayer = true
        layer?.cornerRadius = 24
        layer?.masksToBounds = true
        focusRingType = .none
        let tracking = NSTrackingArea(
            rect: .zero,
            options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect],
            owner: self,
            userInfo: nil
        )
        addTrackingArea(tracking)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        for area in trackingAreas {
            removeTrackingArea(area)
        }
        let tracking = NSTrackingArea(
            rect: .zero,
            options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect],
            owner: self,
            userInfo: nil
        )
        addTrackingArea(tracking)
    }

    override func mouseEntered(with event: NSEvent) {
        isHovered = true
        updateBackground()
    }

    override func mouseExited(with event: NSEvent) {
        isHovered = false
        updateBackground()
    }

    private func updateBackground() {
        guard let layer = layer else { return }
        CATransaction.begin()
        CATransaction.setAnimationDuration(0.12)
        layer.backgroundColor = ((isEnabled && isHovered) ? hoverColor : fillColor).cgColor
        CATransaction.commit()
    }
}

private final class RootView: NSView {
    override var isFlipped: Bool { true }
    var onAppearanceChange: (() -> Void)?

    override func draw(_ dirtyRect: NSRect) {
        Palette.background.setFill()
        dirtyRect.fill()
    }

    override func viewDidChangeEffectiveAppearance() {
        super.viewDidChangeEffectiveAppearance()
        needsDisplay = true
        onAppearanceChange?()
    }
}

final class InstallerViewController: NSViewController {
    static let windowSize = NSSize(width: 460, height: 420)

    private var rootView: RootView!
    private var iconView: NSImageView!
    private var iconShadowView: NSView!
    private var titleLabel: NSTextField!
    private var subtitleLabel: NSTextField!
    private var versionLabel: NSTextField!
    private var installButton: InstallButton!
    private var progressIndicator: NSProgressIndicator!
    private var footerLabel: NSTextField!
    private var errorLabel: NSTextField!

    private enum State {
        case installing
        case success
        case failed(String)
    }

    private var state: State = .installing {
        didSet { applyState() }
    }

    private var didStart = false
    private let productName = "智汇AI"
    private var appVersion = "1.40.9"

    override func loadView() {
        rootView = RootView(frame: NSRect(origin: .zero, size: Self.windowSize))
        self.view = rootView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        loadVersion()
        buildUI()
        rootView.onAppearanceChange = { [weak self] in
            self?.refreshAppearance()
        }
        applyState()
    }

    private func refreshAppearance() {
        let isDark = view.effectiveAppearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
        iconShadowView.layer?.shadowOpacity = isDark ? 0.38 : 0.15
        installButton.hoverColor = Palette.blueHover
        rootView.needsDisplay = true
        applyState()
    }

    override func viewDidAppear() {
        super.viewDidAppear()
        beginInstallIfNeeded()
    }

    func beginInstallIfNeeded() {
        guard !didStart else { return }
        didStart = true
        startInstall()
    }

    private func loadVersion() {
        guard let resourceURL = Bundle.main.resourceURL else { return }
        let payloadPlist = resourceURL
            .appendingPathComponent("Payload")
            .appendingPathComponent("智汇AI.app")
            .appendingPathComponent("Contents")
            .appendingPathComponent("Info.plist")
        if let data = try? Data(contentsOf: payloadPlist),
           let plist = try? PropertyListSerialization.propertyList(from: data, format: nil) as? [String: Any],
           let version = plist["CFBundleShortVersionString"] as? String, !version.isEmpty {
            appVersion = version
        }
    }

    private func buildUI() {
        let width = Self.windowSize.width
        let height = Self.windowSize.height

        // Icon with soft shadow container
        let iconSize: CGFloat = 94
        iconShadowView = NSView(frame: NSRect(x: (width - iconSize) / 2, y: 46, width: iconSize, height: iconSize))
        iconShadowView.wantsLayer = true
        iconShadowView.layer?.shadowColor = NSColor.black.cgColor
        iconShadowView.layer?.shadowOpacity = 0.15
        iconShadowView.layer?.shadowRadius = 12
        iconShadowView.layer?.shadowOffset = CGSize(width: 0, height: -4)
        iconShadowView.layer?.masksToBounds = false
        rootView.addSubview(iconShadowView)

        iconView = NSImageView(frame: NSRect(x: 0, y: 0, width: iconSize, height: iconSize))
        iconView.imageScaling = .scaleProportionallyUpOrDown
        iconView.imageAlignment = .alignCenter
        iconView.wantsLayer = true
        iconView.layer?.cornerRadius = 21
        iconView.layer?.masksToBounds = true
        if let iconURL = Bundle.main.url(forResource: "icon", withExtension: "png") {
            iconView.image = NSImage(contentsOf: iconURL)
        }
        iconShadowView.addSubview(iconView)

        titleLabel = makeLabel("智汇AI", font: Typography.font(size: 26, weight: .bold), color: Palette.title)
        titleLabel.frame = NSRect(x: 0, y: 158, width: width, height: 34)
        rootView.addSubview(titleLabel)

        subtitleLabel = makeLabel("你的 AI 超级工作台", font: Typography.font(size: 14.5, weight: .regular), color: Palette.subtitle)
        subtitleLabel.frame = NSRect(x: 0, y: 198, width: width, height: 20)
        rootView.addSubview(subtitleLabel)

        versionLabel = makeLabel(appVersion, font: Typography.font(size: 12, weight: .regular), color: Palette.tertiary)
        versionLabel.frame = NSRect(x: 0, y: 226, width: width, height: 16)
        rootView.addSubview(versionLabel)

        installButton = InstallButton(frame: NSRect(x: (width - 280) / 2, y: 264, width: 280, height: 48))
        installButton.target = self
        installButton.action = #selector(installButtonClicked)
        installButton.keyEquivalent = "\r"
        installButton.setAccessibilityLabel("安装")
        rootView.addSubview(installButton)

        progressIndicator = NSProgressIndicator(frame: NSRect(x: 78, y: 16, width: 16, height: 16))
        progressIndicator.style = .spinning
        progressIndicator.controlSize = .small
        progressIndicator.isDisplayedWhenStopped = false
        installButton.addSubview(progressIndicator)

        errorLabel = makeLabel("", font: Typography.font(size: 11, weight: .regular), color: Palette.error)
        errorLabel.frame = NSRect(x: 24, y: 322, width: width - 48, height: 16)
        errorLabel.maximumNumberOfLines = 1
        errorLabel.lineBreakMode = .byTruncatingTail
        errorLabel.isHidden = true
        rootView.addSubview(errorLabel)

        footerLabel = makeLabel("适用于 macOS 11.0 或更高版本", font: Typography.font(size: 11.5, weight: .regular), color: Palette.tertiary)
        footerLabel.frame = NSRect(x: 0, y: height - 34, width: width, height: 16)
        rootView.addSubview(footerLabel)
    }

    private func makeLabel(_ text: String, font: NSFont, color: NSColor) -> NSTextField {
        let label = NSTextField(labelWithString: text)
        label.font = font
        label.textColor = color
        label.alignment = .center
        label.isEditable = false
        label.isSelectable = false
        label.isBordered = false
        label.drawsBackground = false
        label.lineBreakMode = .byTruncatingTail
        return label
    }

    private func setButtonTitle(_ text: String, enabled: Bool, background: NSColor) {
        let paragraph = NSMutableParagraphStyle()
        paragraph.alignment = .center
        let attrs: [NSAttributedString.Key: Any] = [
            .font: Typography.font(size: 16.5, weight: .semibold),
            .foregroundColor: NSColor.white,
            .paragraphStyle: paragraph,
        ]
        installButton.attributedTitle = NSAttributedString(string: text, attributes: attrs)
        installButton.isEnabled = enabled
        installButton.fillColor = background
        installButton.setAccessibilityLabel(text)
    }

    private func applyState() {
        guard isViewLoaded else { return }
        switch state {
        case .installing:
            errorLabel.isHidden = true
            progressIndicator.startAnimation(nil)
            installButton.keyEquivalent = ""
            setButtonTitle("正在安装…", enabled: false, background: Palette.blueDisabled)
            installButton.setAccessibilityLabel("正在安装智汇AI")
        case .success:
            errorLabel.isHidden = true
            progressIndicator.stopAnimation(nil)
            installButton.keyEquivalent = ""
            setButtonTitle("✓ 安装成功", enabled: false, background: Palette.blue)
            installButton.toolTip = "正在打开\(productName)"
            installButton.setAccessibilityLabel("安装成功，正在打开智汇AI")
        case .failed(let message):
            progressIndicator.stopAnimation(nil)
            errorLabel.stringValue = message
            errorLabel.isHidden = false
            installButton.keyEquivalent = "\r"
            setButtonTitle("重试安装", enabled: true, background: Palette.blue)
        }
    }

    @objc private func installButtonClicked() {
        if case .failed = state {
            startInstall()
        }
    }

    private func openInstalledApp() {
        guard let destination = InstallLogic.resolveDestination() else { return }
        let url = destination.appendingPathComponent("\(productName).app")
        NSWorkspace.shared.open(url)
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) {
            NSApp.terminate(nil)
        }
    }

    private func startInstall() {
        state = .installing
        DispatchQueue.global(qos: .userInitiated).async { [weak self] in
            let result = InstallLogic.performInstall(productName: self?.productName ?? "智汇AI")
            DispatchQueue.main.async {
                guard let self = self else { return }
                switch result {
                case .success:
                    self.state = .success
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.75) {
                        self.openInstalledApp()
                    }
                case .failure(let error):
                    self.state = .failed(error.errorDescription ?? "安装失败，请重试")
                }
            }
        }
    }
}

enum InstallError: LocalizedError {
    case message(String)
    var errorDescription: String? {
        switch self {
        case .message(let text): return text
        }
    }
}

enum InstallLogic {
    static func resolveDestination() -> URL? {
        let fm = FileManager.default
        let systemApplications = URL(fileURLWithPath: "/Applications", isDirectory: true)
        if fm.isWritableFile(atPath: systemApplications.path) {
            return systemApplications
        }
        let userApplications = fm.homeDirectoryForCurrentUser.appendingPathComponent("Applications", isDirectory: true)
        try? fm.createDirectory(at: userApplications, withIntermediateDirectories: true)
        if fm.isWritableFile(atPath: userApplications.path) {
            return userApplications
        }
        return nil
    }

    static func performInstall(productName: String) -> Result<Void, InstallError> {
        let fm = FileManager.default
        guard let resourceURL = Bundle.main.resourceURL else {
            return .failure(.message("安装器资源缺失"))
        }
        let payload = resourceURL
            .appendingPathComponent("Payload")
            .appendingPathComponent("\(productName).app")
        guard fm.fileExists(atPath: payload.path) else {
            return .failure(.message("未找到应用安装包"))
        }
        guard let destDir = resolveDestination() else {
            return .failure(.message("没有写入「应用程序」的权限"))
        }
        let destination = destDir.appendingPathComponent("\(productName).app")

        terminateRunningApp()

        if fm.fileExists(atPath: destination.path) {
            do {
                try fm.trashItem(at: destination, resultingItemURL: nil)
            } catch {
                do {
                    try fm.removeItem(at: destination)
                } catch {
                    // A copy installed from the older PKG is owned by root and
                    // needs a one-time administrator authorization to replace.
                    let authorized = installWithAuthorization(payload: payload, destination: destination)
                    switch authorized {
                    case .success:
                        return .success(())
                    case .failure(let err):
                        return .failure(err)
                    }
                }
            }
        }

        let ditto = Process()
        ditto.executableURL = URL(fileURLWithPath: "/usr/bin/ditto")
        ditto.arguments = [payload.path, destination.path]
        let errPipe = Pipe()
        ditto.standardError = errPipe
        do {
            try ditto.run()
            ditto.waitUntilExit()
        } catch {
            return .failure(.message("复制应用失败，请重试"))
        }
        if ditto.terminationStatus != 0 {
            let data = errPipe.fileHandleForReading.readDataToEndOfFile()
            let detail = String(data: data, encoding: .utf8) ?? ""
            if detail.contains("Permission") || detail.contains("denied") {
                let authorized = installWithAuthorization(payload: payload, destination: destination)
                switch authorized {
                case .success:
                    return .success(())
                case .failure(let err):
                    return .failure(err)
                }
            }
            return .failure(.message("安装失败，请重试"))
        }

        clearQuarantine(at: destination)
        guard fm.fileExists(atPath: destination.path) else {
            return .failure(.message("安装失败，请重试"))
        }
        return .success(())
    }

    private static func clearQuarantine(at destination: URL) {
        let xattr = Process()
        xattr.executableURL = URL(fileURLWithPath: "/usr/bin/xattr")
        xattr.arguments = ["-dr", "com.apple.quarantine", destination.path]
        xattr.standardOutput = FileHandle.nullDevice
        xattr.standardError = FileHandle.nullDevice
        try? xattr.run()
        xattr.waitUntilExit()
    }

    private static func shellQuote(_ value: String) -> String {
        "'" + value.replacingOccurrences(of: "'", with: "'\\''") + "'"
    }

    private static func installWithAuthorization(payload: URL, destination: URL) -> Result<Void, InstallError> {
        let command = [
            "/bin/rm -rf \(shellQuote(destination.path))",
            "/usr/bin/ditto \(shellQuote(payload.path)) \(shellQuote(destination.path))",
            "/usr/sbin/chown -R \(getuid()):\(getgid()) \(shellQuote(destination.path))",
            "/usr/bin/xattr -dr com.apple.quarantine \(shellQuote(destination.path))",
        ].joined(separator: "; ")
        let escaped = command
            .replacingOccurrences(of: "\\", with: "\\\\")
            .replacingOccurrences(of: "\"", with: "\\\"")
        let source = "do shell script \"\(escaped)\" with administrator privileges"

        let osascript = Process()
        osascript.executableURL = URL(fileURLWithPath: "/usr/bin/osascript")
        osascript.arguments = ["-e", source]
        let errPipe = Pipe()
        osascript.standardError = errPipe
        osascript.standardOutput = FileHandle.nullDevice
        do {
            try osascript.run()
            osascript.waitUntilExit()
        } catch {
            return .failure(.message("需要管理员授权才能替换旧版本"))
        }
        if osascript.terminationStatus != 0 {
            let detail = String(data: errPipe.fileHandleForReading.readDataToEndOfFile(), encoding: .utf8) ?? ""
            if detail.contains("User canceled") || detail.contains("-128") {
                return .failure(.message("已取消安装，请重试"))
            }
            return .failure(.message("需要管理员授权才能替换旧版本"))
        }
        guard FileManager.default.fileExists(atPath: destination.path) else {
            return .failure(.message("安装失败，请重试"))
        }
        return .success(())
    }

    private static func terminateRunningApp() {
        let running = NSRunningApplication.runningApplications(withBundleIdentifier: "com.ihui.desktop")
        guard !running.isEmpty else { return }
        for app in running {
            app.terminate()
        }
        let deadline = Date().addingTimeInterval(1.5)
        while Date() < deadline && running.contains(where: { !$0.isTerminated }) {
            RunLoop.current.run(until: Date().addingTimeInterval(0.05))
        }
        for app in running where !app.isTerminated {
            app.forceTerminate()
        }
    }
}

final class InstallerWindow: NSWindow {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { true }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    private var window: InstallerWindow!
    private var controller: InstallerViewController!

    func applicationDidFinishLaunching(_ notification: Notification) {
        Typography.registerBundledFonts()
        buildMenu()
        let size = InstallerViewController.windowSize
        let rect = NSRect(x: 0, y: 0, width: size.width, height: size.height)
        window = InstallerWindow(
            contentRect: rect,
            styleMask: [.titled, .closable, .miniaturizable, .fullSizeContentView],
            backing: .buffered,
            defer: false
        )
        window.title = "智汇AI 安装器"
        window.titleVisibility = .hidden
        window.titlebarAppearsTransparent = true
        window.isMovableByWindowBackground = true
        window.isReleasedWhenClosed = false
        window.backgroundColor = Palette.background
        window.hasShadow = true
        window.isOpaque = true
        window.center()
        controller = InstallerViewController()
        window.contentViewController = controller
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        controller.beginInstallIfNeeded()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    private func buildMenu() {
        let mainMenu = NSMenu()
        let appMenuItem = NSMenuItem()
        mainMenu.addItem(appMenuItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "退出智汇AI 安装器", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appMenuItem.submenu = appMenu

        let windowMenuItem = NSMenuItem()
        mainMenu.addItem(windowMenuItem)
        let windowMenu = NSMenu(title: "窗口")
        windowMenu.addItem(withTitle: "关闭", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        windowMenu.addItem(withTitle: "最小化", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windowMenuItem.submenu = windowMenu
        NSApp.mainMenu = mainMenu
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
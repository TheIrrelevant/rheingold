// ---metadata---
// @file Sources/TouchbarPlatform/ScreenshotWatcher.swift
// @description Detects screenshot UI on screen (cmd-shift-3 thumbnail, 4 crosshair, 5 toolbar, 6) from window owners only (no titles or contents, so no Screen Recording permission); polls while active and reports changes.
// @layer external
// @depends AppKit (CoreGraphics window list)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.2)
// ---metadata---

import AppKit

public final class ScreenshotWatcher {
    private static let apps: Set<String> = ["com.apple.screencaptureui", "com.apple.screencapture", "com.apple.Screenshot"]

    private var timer: Timer?
    private var last = false
    private var onChange: ((Bool) -> Void)?

    public init() {}

    deinit { timer?.invalidate() }

    /// Starts polling every `interval` seconds; `onChange(true)` when screenshot UI appears, false when it leaves.
    public func start(interval: TimeInterval = 0.5, onChange: @escaping (Bool) -> Void) {
        self.onChange = onChange
        setActive(true, interval: interval)
    }

    /// Stops the poll while it is not needed (for example while the user has hidden the bar).
    public func setActive(_ active: Bool, interval: TimeInterval = 0.5) {
        if !active {
            timer?.invalidate()
            timer = nil
            return
        }
        guard timer == nil else { return }
        let t = Timer(timeInterval: interval, repeats: true) { [weak self] _ in self?.check() }
        RunLoop.main.add(t, forMode: .common)
        timer = t
    }

    /// One synchronous check, for callers that must not wait for the next poll.
    public func checkNow() -> Bool {
        check()
        return last
    }

    private func check() {
        let on = Self.isOnScreen()
        guard on != last else { return }
        last = on
        onChange?(on)
    }

    public static func isOnScreen() -> Bool {
        let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
        guard let list = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] else { return false }
        return list.contains { w in
            let name = (w[kCGWindowOwnerName as String] as? String ?? "").lowercased()
            if name.contains("screencapture") || name == "screenshot" { return true }
            guard let pid = w[kCGWindowOwnerPID as String] as? pid_t else { return false }
            return apps.contains(NSRunningApplication(processIdentifier: pid)?.bundleIdentifier ?? "")
        }
    }
}

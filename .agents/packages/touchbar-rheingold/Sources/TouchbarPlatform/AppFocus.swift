// ---metadata---
// @file Sources/TouchbarPlatform/AppFocus.swift
// @description Brings the app that hosts a session to the front: walks up from the first live recorded pid to the nearest regular GUI app, else uses the recorded bundle id.
// @layer external
// @depends AppKit, Darwin (sysctl)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.1)
// ---metadata---

import AppKit

public enum AppFocus {
    /// Returns false when no app could be found.
    @discardableResult
    public static func activate(bundleId: String?, pids: [Int32]) -> Bool {
        var target: NSRunningApplication?
        if let live = pids.first(where: { kill($0, 0) == 0 }) {
            target = guiApp(above: live)
        }
        if target == nil, let id = bundleId, !id.isEmpty {
            target = NSRunningApplication.runningApplications(withBundleIdentifier: id).first
        }
        guard let app = target else { return false }
        return app.activate(options: [.activateAllWindows])
    }

    private static func guiApp(above pid: pid_t) -> NSRunningApplication? {
        var p = pid
        for _ in 0..<20 where p > 1 {
            if let app = NSRunningApplication(processIdentifier: p), app.activationPolicy == .regular { return app }
            guard let parent = parentPid(of: p) else { return nil }
            p = parent
        }
        return nil
    }

    private static func parentPid(of pid: pid_t) -> pid_t? {
        var info = kinfo_proc()
        var size = MemoryLayout<kinfo_proc>.stride
        var mib: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_PID, pid]
        guard sysctl(&mib, u_int(mib.count), &info, &size, nil, 0) == 0, size > 0 else { return nil }
        return info.kp_eproc.e_ppid
    }
}

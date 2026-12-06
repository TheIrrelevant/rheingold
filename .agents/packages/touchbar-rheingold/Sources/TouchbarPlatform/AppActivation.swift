// ---metadata---
// @file Sources/TouchbarPlatform/AppActivation.swift
// @description Reports every app switch (NSWorkspace didActivateApplication on the workspace notification centre), ignoring this app itself.
// @layer external
// @depends AppKit
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.2)
// ---metadata---

import AppKit

public final class AppActivation {
    private var token: NSObjectProtocol?

    public init() {}

    deinit {
        if let token { NSWorkspace.shared.notificationCenter.removeObserver(token) }
    }

    /// Calls `onActivate` on the main queue with the bundle id of the newly frontmost app.
    public func start(onActivate: @escaping (String?) -> Void) {
        let own = Bundle.main.bundleIdentifier
        token = NSWorkspace.shared.notificationCenter.addObserver(
            forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: .main
        ) { note in
            let app = note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication
            let id = app?.bundleIdentifier
            if id != nil, id == own { return }
            onActivate(id)
        }
    }
}

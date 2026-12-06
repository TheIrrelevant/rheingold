// ---metadata---
// @file Sources/TouchbarPlatform/PrivateTouchBar.swift
// @description The only file that touches the private DFRFoundation / NSTouchBar system modal API (tray item, Control Strip presence, present, minimize, close box); every call fails soft when a symbol is missing.
// @layer external
// @depends AppKit, ObjectiveC runtime, adr/0003-private-api-adapter.md
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.1)
// license: the dlsym / class-method call shapes follow nokzon/touchbar-claude, MIT License,
//          Copyright (c) 2026 Janelle Tan; full text in THIRD-PARTY-NOTICES.md
// ---metadata---

import AppKit
import ObjectiveC

public enum PrivateTouchBar {
    private static let dfr = dlopen("/System/Library/PrivateFrameworks/DFRFoundation.framework/DFRFoundation", RTLD_NOW)
    private static let presentSel = NSSelectorFromString("presentSystemModalTouchBar:systemTrayItemIdentifier:")
    private static let minimizeSel = NSSelectorFromString("minimizeSystemModalTouchBar:")
    private static let traySel = NSSelectorFromString("addSystemTrayItem:")

    /// False when this macOS no longer offers the system modal bar: the app then runs menu-bar-only.
    public static var isAvailable: Bool {
        dfr != nil
            && class_getClassMethod(NSTouchBar.self, presentSel) != nil
            && class_getClassMethod(NSTouchBarItem.self, traySel) != nil
    }

    public static func addTrayItem(_ item: NSTouchBarItem) {
        guard let m = class_getClassMethod(NSTouchBarItem.self, traySel) else { return }
        typealias F = @convention(c) (AnyClass, Selector, NSTouchBarItem) -> Void
        unsafeBitCast(method_getImplementation(m), to: F.self)(NSTouchBarItem.self, traySel, item)
    }

    public static func setControlStripPresence(_ id: NSTouchBarItem.Identifier, _ on: Bool) {
        guard let sym = dlsym(dfr, "DFRElementSetControlStripPresenceForIdentifier") else { return }
        typealias F = @convention(c) (CFString, Bool) -> Void
        unsafeBitCast(sym, to: F.self)(id.rawValue as CFString, on)
    }

    public static func showCloseBox(_ on: Bool) {
        guard let sym = dlsym(dfr, "DFRSystemModalShowsCloseBoxWhenFrontMost") else { return }
        typealias F = @convention(c) (Bool) -> Void
        unsafeBitCast(sym, to: F.self)(on)
    }

    public static func present(_ bar: NSTouchBar, trayId: NSTouchBarItem.Identifier) {
        guard let m = class_getClassMethod(NSTouchBar.self, presentSel) else { return }
        typealias F = @convention(c) (AnyClass, Selector, NSTouchBar, NSString) -> Void
        unsafeBitCast(method_getImplementation(m), to: F.self)(NSTouchBar.self, presentSel, bar, trayId.rawValue as NSString)
    }

    public static func minimize(_ bar: NSTouchBar) {
        guard let m = class_getClassMethod(NSTouchBar.self, minimizeSel) else { return }
        typealias F = @convention(c) (AnyClass, Selector, NSTouchBar) -> Void
        unsafeBitCast(method_getImplementation(m), to: F.self)(NSTouchBar.self, minimizeSel, bar)
    }
}

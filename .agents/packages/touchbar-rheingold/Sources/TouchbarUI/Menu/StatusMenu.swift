// ---metadata---
// @file Sources/TouchbarUI/Menu/StatusMenu.swift
// @description Menu bar item: an "R", a status line, Show / Hide bar, Keep on Touch Bar and Pop up on change toggles, Quit; a note when the private Touch Bar API is missing (menu-bar-only mode).
// @layer frontend
// @depends AppKit, TouchbarCore (Snapshot)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: Keep on Touch Bar and Pop up on change toggles (slice 1b.2)
// ---metadata---

import AppKit
import TouchbarCore

public final class StatusMenu: NSObject {
    public var onShow: (() -> Void)?
    public var onHide: (() -> Void)?
    public var onQuit: (() -> Void)?
    public var onKeepChanged: ((Bool) -> Void)?
    public var onPopUpChanged: ((Bool) -> Void)?

    private let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
    private let statusLine = NSMenuItem(title: "No agent sessions", action: nil, keyEquivalent: "")
    private var keepItem: NSMenuItem!
    private var popUpItem: NSMenuItem!

    public init(touchBarAvailable: Bool) {
        super.init()
        item.button?.image = RTrayView.menuBarImage()
        let menu = NSMenu()
        menu.autoenablesItems = false
        menu.addItem(statusLine)
        if !touchBarAvailable {
            menu.addItem(NSMenuItem(title: "Touch Bar API not available: menu bar only", action: nil, keyEquivalent: ""))
        }
        menu.addItem(.separator())
        menu.addItem(action("Show on Touch Bar", #selector(show)))
        menu.addItem(action("Hide from Touch Bar", #selector(hide)))
        menu.addItem(.separator())
        keepItem = action("Keep on Touch Bar", #selector(toggleKeep))
        popUpItem = action("Pop up on change", #selector(togglePopUp))
        menu.addItem(keepItem)
        menu.addItem(popUpItem)
        menu.addItem(.separator())
        menu.addItem(action("Quit Touchbar Rheingold", #selector(quit), key: "q"))
        item.menu = menu
    }

    /// Checkmarks for the two bar settings; Pop up on change only matters while Keep is off.
    public func setToggles(keep: Bool, popUp: Bool) {
        keepItem.state = keep ? .on : .off
        popUpItem.state = popUp ? .on : .off
        popUpItem.isEnabled = !keep
    }

    public func update(_ snapshot: Snapshot) {
        statusLine.title = snapshot.isEmpty
            ? "No agent sessions"
            : snapshot.hosts.map { "\($0.host.displayName): \($0.state.label)" }.joined(separator: ", ")
    }

    private func action(_ title: String, _ sel: Selector, key: String = "") -> NSMenuItem {
        let m = NSMenuItem(title: title, action: sel, keyEquivalent: key)
        m.target = self
        return m
    }

    @objc private func show() { onShow?() }
    @objc private func hide() { onHide?() }
    @objc private func quit() { onQuit?() }
    @objc private func toggleKeep() { onKeepChanged?(keepItem.state != .on) }
    @objc private func togglePopUp() { onPopUpChanged?(popUpItem.state != .on) }
}

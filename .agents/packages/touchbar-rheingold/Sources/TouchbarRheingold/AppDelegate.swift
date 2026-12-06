// ---metadata---
// @file Sources/TouchbarRheingold/AppDelegate.swift
// @description Composition root: wires the session source, the R tray item, the system modal bar, the menu and the redraw timers; every bar show / hide goes through BarCoordinator; pid file, quit request and idle quit (ADR 0007); Level 2 details on long-press through DetailsLoader (ADR 0008).
// @layer entry
// @depends TouchbarCore, TouchbarData, TouchbarPlatform, TouchbarUI, BarCoordinator.swift, DetailsLoader.swift, ARCHITECTURE.md sections 5 and 10
// last-updated: 2026-12-06
// last-model: example-engineer(claude-opus-5-5)
// last-change: long-press details, 8 s close, reads follow record changes (slice L2a)
// ---metadata---

import AppKit
import QuartzCore
import TouchbarCore
import TouchbarData
import TouchbarPlatform
import TouchbarUI

final class AppDelegate: NSObject, NSApplicationDelegate, NSTouchBarDelegate {
    private let trayId = NSTouchBarItem.Identifier("com.kraftreich.TouchbarRheingold.tray")
    private let mainId = NSTouchBarItem.Identifier("com.kraftreich.TouchbarRheingold.main")
    private let source: SessionSource = SessionDirectory()
    private let barView = BarView()
    private let trayView = RTrayView()
    private let started = CACurrentMediaTime()
    private var bar: NSTouchBar!
    private var menu: StatusMenu!
    private var coordinator: BarCoordinator!
    private var snapshot = Snapshot.empty
    private var tick: Timer?
    private var animation: Timer?
    private var quitObserver: NSObjectProtocol?
    private var idle = IdleClock()
    private let details = DetailsLoader()
    private var detailsClose: Timer?

    func applicationDidFinishLaunching(_ notification: Notification) {
        Lifecycle.writePid()
        if let url = Bundle.main.url(forResource: "r-glyph", withExtension: "json"),
           let data = try? Data(contentsOf: url) {
            RTrayView.glyph = GlyphPath.decode(data)
        }
        if let url = Bundle.main.url(forResource: "mascots", withExtension: "json"),
           let data = try? Data(contentsOf: url) {
            barView.mascots = MascotArt.decodeAll(data)
        }
        quitObserver = Lifecycle.observeQuit { NSApp.terminate(nil) }

        bar = NSTouchBar()
        bar.delegate = self
        bar.defaultItemIdentifiers = [mainId]

        let available = PrivateTouchBar.isAvailable
        coordinator = BarCoordinator(
            present: { [weak self] in
                guard let self, available else { return }
                PrivateTouchBar.present(self.bar, trayId: self.trayId)
            },
            minimize: { [weak self] in
                guard let self, available else { return }
                PrivateTouchBar.minimize(self.bar)
            }
        )

        menu = StatusMenu(touchBarAvailable: available)
        menu.onShow = { [weak self] in self?.coordinator.send(.userShow) }
        menu.onHide = { [weak self] in self?.coordinator.send(.userHide) }
        menu.onQuit = { NSApp.terminate(nil) }
        menu.onKeepChanged = { [weak self] on in self?.coordinator.setKeep(on); self?.syncToggles() }
        menu.onPopUpChanged = { [weak self] on in self?.coordinator.setPopUp(on); self?.syncToggles() }
        syncToggles()

        trayView.onTap = { [weak self] in self?.coordinator.send(.userShow) }
        barView.onTapHost = { h in
            AppFocus.activate(bundleId: h.focus.origin?.bundleId, pids: h.focus.origin?.pids ?? [])
        }
        barView.detailsFor = { [weak self] h in self?.details.cached(h.focus) }
        barView.onLongPressHost = { [weak self] h in self?.openDetails(h) }
        barView.onCloseDetails = { [weak self] in self?.closeDetails() }
        details.onUpdate = { [weak self] in self?.redraw() }
        if available {
            let tray = NSCustomTouchBarItem(identifier: trayId)
            tray.view = trayView
            PrivateTouchBar.addTrayItem(tray)
            PrivateTouchBar.setControlStripPresence(trayId, true)
            PrivateTouchBar.showCloseBox(false)
        }

        source.watch { [weak self] in self?.refresh() }
        refresh()
        coordinator.start()
        // Once a second: turn durations and time-based decay (done -> ready, stale).
        let t = Timer(timeInterval: 1, repeats: true) { [weak self] _ in self?.refresh() }
        RunLoop.main.add(t, forMode: .common)
        tick = t
    }

    func applicationWillTerminate(_ notification: Notification) {
        Lifecycle.removePid()
        guard PrivateTouchBar.isAvailable else { return }
        PrivateTouchBar.minimize(bar)
        PrivateTouchBar.setControlStripPresence(trayId, false)
    }

    func touchBar(_ touchBar: NSTouchBar, makeItemForIdentifier id: NSTouchBarItem.Identifier) -> NSTouchBarItem? {
        guard id == mainId else { return nil }
        let item = NSCustomTouchBarItem(identifier: id)
        item.view = barView
        return item
    }

    private func syncToggles() {
        menu.setToggles(keep: coordinator.settings.keepOnTouchBar, popUp: coordinator.settings.popUpOnChange)
    }

    // MARK: State

    private func refresh() {
        let next = Aggregator.summarize(source.load(), now: Clock.nowMs())
        let stateChanged = next.hosts.map(\.state) != snapshot.hosts.map(\.state)
            || next.hosts.map(\.host) != snapshot.hosts.map(\.host)
        if next != snapshot {
            snapshot = next
            barView.snapshot = next
            menu.update(next)
        }
        // Before start() the coordinator has not presented yet; launch does that.
        if stateChanged, tick != nil { coordinator.send(.stateChanged(mostUrgent: next.mostUrgent)) }
        refreshDetails()
        updateAnimation()
        redraw()
        // Info bar, not a resident app (ADR 0007): no live session for 10 minutes ends it.
        if idle.update(isEmpty: next.isEmpty) { NSApp.terminate(nil) }
    }

    private func redraw() {
        barView.clock = (CACurrentMediaTime() - started, Clock.nowMs())
        barView.needsDisplay = true
    }

    /// The 15 fps timer runs only while a host is on the bar.
    private func updateAnimation() {
        // Mascots move in every state (idle walks too), so animate while any host is on the bar.
        let animated = !snapshot.isEmpty
        if animated, animation == nil {
            let t = Timer(timeInterval: 1.0 / 15, repeats: true) { [weak self] _ in self?.redraw() }
            RunLoop.main.add(t, forMode: .common)
            animation = t
        } else if !animated, let t = animation {
            t.invalidate()
            animation = nil
        }
    }
}

// MARK: Level 2 details (ADR 0008)

extension AppDelegate {
    func openDetails(_ h: HostSummary) {
        details.refresh(h.focus, force: true, now: Clock.nowMs())
        barView.detailsHost = h.host
        detailsClose?.invalidate()
        // Tap, another long-press or 15 s closes the details (as upstream).
        let t = Timer(timeInterval: 15, repeats: false) { [weak self] _ in self?.closeDetails() }
        RunLoop.main.add(t, forMode: .common)
        detailsClose = t
    }

    func closeDetails() {
        detailsClose?.invalidate()
        detailsClose = nil
        barView.detailsHost = nil
    }

    /// Reads follow record changes only where details are visible: the open details, or the one-host wide slot.
    func refreshDetails() {
        let now = Clock.nowMs()
        if let id = barView.detailsHost {
            guard let h = snapshot.hosts.first(where: { $0.host == id }) else { closeDetails(); return }
            details.refresh(h.focus, force: false, now: now)
        } else if snapshot.hosts.count == 1, let h = snapshot.hosts.first {
            details.refresh(h.focus, force: false, now: now)
        }
    }
}

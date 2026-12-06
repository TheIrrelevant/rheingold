// ---metadata---
// @file Sources/TouchbarRheingold/BarCoordinator.swift
// @description The one path to the bar: feeds every event (launch, state change, app switch, screenshot UI, Show / Hide, settings) through BarPolicy and runs its command; owns the app-switch delay and the persisted settings.
// @layer entry
// @depends TouchbarCore (BarPolicy), TouchbarPlatform (AppActivation, ScreenshotWatcher), ARCHITECTURE.md section 10 (flows 2 and 5)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.2)
// ---metadata---

import Foundation
import TouchbarCore
import TouchbarPlatform

final class BarCoordinator {
    /// Wait after an app switch so the new frontmost app has installed its own bar first.
    static let activationDelay: TimeInterval = 0.15

    private enum Key {
        static let keep = "keepOnTouchBar"
        static let popUp = "popUpOnChange"
    }

    private var policy: BarPolicy
    private let present: () -> Void
    private let minimize: () -> Void
    private let activation = AppActivation()
    private let screenshot = ScreenshotWatcher()
    private var pending: DispatchWorkItem?

    init(present: @escaping () -> Void, minimize: @escaping () -> Void) {
        let d = UserDefaults.standard
        let settings = BarSettings(
            keepOnTouchBar: d.object(forKey: Key.keep) as? Bool ?? true,
            popUpOnChange: d.object(forKey: Key.popUp) as? Bool ?? true
        )
        policy = BarPolicy(settings: settings)
        self.present = present
        self.minimize = minimize
    }

    var settings: BarSettings { policy.settings }

    func start() {
        activation.start { [weak self] _ in self?.appActivated() }
        screenshot.start { [weak self] up in self?.send(up ? .screenshotStarted : .screenshotEnded) }
        send(.launched)
    }

    func send(_ event: BarEvent) {
        switch policy.handle(event) {
        case .present: present()
        case .minimize: minimize()
        case .none: break
        }
        // No screenshot poll while the user has hidden the bar.
        screenshot.setActive(!policy.userHidden)
    }

    func setKeep(_ on: Bool) {
        policy.settings.keepOnTouchBar = on
        UserDefaults.standard.set(on, forKey: Key.keep)
        send(.settingsChanged)
    }

    func setPopUp(_ on: Bool) {
        policy.settings.popUpOnChange = on
        UserDefaults.standard.set(on, forKey: Key.popUp)
        send(.settingsChanged)
    }

    /// Decides when the delay fires, not when the event arrives: a newer switch cancels the older one,
    /// and the screenshot state is checked right before presenting (its UI can activate before the poll sees it).
    private func appActivated() {
        pending?.cancel()
        let work = DispatchWorkItem { [weak self] in
            guard let self else { return }
            if self.screenshot.checkNow() { return }
            self.send(.appActivated)
        }
        pending = work
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.activationDelay, execute: work)
    }
}

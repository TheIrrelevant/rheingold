// ---metadata---
// @file Sources/TouchbarCore/Bar/BarPolicy.swift
// @description Pure bar policy: turns bar events (launch, state change, app switch, screenshot UI, Show / Hide, settings) into present / minimize / nothing; Keep on Touch Bar and Pop up on change; time-free.
// @layer business
// @depends Status/Snapshot.swift (MascotState), ARCHITECTURE.md section 10 (flows 2, 3, 5)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.2)
// ---metadata---

import Foundation

public struct BarSettings: Equatable, Sendable {
    /// Bring the bar back on every app switch and state change.
    public var keepOnTouchBar: Bool
    /// Without Keep: bring the bar up when an agent starts working, needs the user or is done.
    public var popUpOnChange: Bool

    public init(keepOnTouchBar: Bool = true, popUpOnChange: Bool = true) {
        self.keepOnTouchBar = keepOnTouchBar
        self.popUpOnChange = popUpOnChange
    }
}

public enum BarEvent: Equatable, Sendable {
    case launched
    case stateChanged(mostUrgent: MascotState)
    case appActivated
    case screenshotStarted
    case screenshotEnded
    case userShow
    case userHide
    case settingsChanged
}

public enum BarCommand: Equatable, Sendable {
    case present, minimize, none
}

public struct BarPolicy: Sendable {
    public var settings: BarSettings
    /// the user hid the bar (menu Hide); only R or Show brings it back. Not persisted across launches.
    public private(set) var userHidden = false
    /// Screenshot UI is on screen; the bar steps aside for its controls.
    public private(set) var screenshotUp = false

    public init(settings: BarSettings = BarSettings()) {
        self.settings = settings
    }

    private var mayShow: Bool { !userHidden && !screenshotUp }

    public mutating func handle(_ event: BarEvent) -> BarCommand {
        switch event {
        case .userHide:
            userHidden = true
            return .minimize
        case .userShow:
            userHidden = false
            return screenshotUp ? .none : .present
        case .screenshotStarted:
            guard !screenshotUp else { return .none }
            screenshotUp = true
            return userHidden ? .none : .minimize
        case .screenshotEnded:
            guard screenshotUp else { return .none }
            screenshotUp = false
            return mayShow && settings.keepOnTouchBar ? .present : .none
        case .launched:
            return mayShow ? .present : .none
        case .appActivated, .settingsChanged:
            return mayShow && settings.keepOnTouchBar ? .present : .none
        case .stateChanged(let urgent):
            guard mayShow else { return .none }
            if settings.keepOnTouchBar { return .present }
            // Pop-up only: a decay to ready (done -> ready after a minute) must not pop the bar up.
            return settings.popUpOnChange && urgent != .ready ? .present : .none
        }
    }
}

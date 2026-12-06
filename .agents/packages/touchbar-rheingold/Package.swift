// swift-tools-version:5.10
// ---metadata---
// @file Package.swift
// @description SwiftPM manifest: five layer targets (Core, Data, Platform, UI, entry) and two test targets; target dependencies enforce the layer direction.
// @layer entry
// @depends ARCHITECTURE.md (sections 4, 6), adr/0004-build-tool-swiftpm.md
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: Swift Testing search path for Command Line Tools (slice 1b.2)
// ---metadata---

import PackageDescription

/// Command Line Tools ship Swift Testing outside the default search path (no Xcode on this Mac), and its
/// Foundation cross-import overlay has no module file, so cross-import overlays are switched off for tests.
let cltFrameworks = "/Library/Developer/CommandLineTools/Library/Developer/Frameworks"
let cltTesting = (
    swift: [SwiftSetting.unsafeFlags(["-F", cltFrameworks, "-Xfrontend", "-disable-cross-import-overlays"])],
    linker: [LinkerSetting.unsafeFlags(["-F", cltFrameworks])]
)

let package = Package(
    name: "TouchbarRheingold",
    platforms: [.macOS(.v14)],
    products: [
        .executable(name: "TouchbarRheingold", targets: ["TouchbarRheingold"]),
    ],
    targets: [
        .target(name: "TouchbarCore"),
        .target(name: "TouchbarData", dependencies: ["TouchbarCore"]),
        .target(name: "TouchbarPlatform"),
        .target(name: "TouchbarUI", dependencies: ["TouchbarCore"]),
        .executableTarget(
            name: "TouchbarRheingold",
            dependencies: ["TouchbarCore", "TouchbarData", "TouchbarPlatform", "TouchbarUI"]
        ),
        .testTarget(
            name: "TouchbarCoreTests", dependencies: ["TouchbarCore"],
            swiftSettings: cltTesting.swift, linkerSettings: cltTesting.linker
        ),
        .testTarget(
            name: "TouchbarDataTests", dependencies: ["TouchbarCore", "TouchbarData"],
            swiftSettings: cltTesting.swift, linkerSettings: cltTesting.linker
        ),
    ]
)

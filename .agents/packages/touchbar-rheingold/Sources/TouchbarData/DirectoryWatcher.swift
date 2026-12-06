// ---metadata---
// @file Sources/TouchbarData/DirectoryWatcher.swift
// @description Watches one folder for changes (DispatchSource on the folder, which sees atomic renames) with a 2 s poll fallback for a folder that does not exist yet or is replaced; reports on the main queue.
// @layer data
// @depends Foundation (Dispatch)
// last-updated: 2026-12-05
// last-model: example-engineer(claude-opus-5-5)
// last-change: create (slice 1b.1)
// ---metadata---

import Foundation

final class DirectoryWatcher {
    private let url: URL
    private let onChange: () -> Void
    private var source: DispatchSourceFileSystemObject?
    private var poll: DispatchSourceTimer?

    init(url: URL, pollEvery seconds: Double = 2, onChange: @escaping () -> Void) {
        self.url = url
        self.onChange = onChange
        attach()
        let timer = DispatchSource.makeTimerSource(queue: .main)
        timer.schedule(deadline: .now() + seconds, repeating: seconds)
        timer.setEventHandler { [weak self] in
            guard let self else { return }
            if self.source == nil { self.attach() }
            self.onChange()
        }
        timer.resume()
        poll = timer
    }

    deinit {
        source?.cancel()
        poll?.cancel()
    }

    /// Opens the folder for events; a missing folder is retried by the poll timer.
    private func attach() {
        let fd = open(url.path, O_EVTONLY)
        guard fd >= 0 else { return }
        let src = DispatchSource.makeFileSystemObjectSource(
            fileDescriptor: fd, eventMask: [.write, .rename, .delete], queue: .main
        )
        src.setEventHandler { [weak self] in
            guard let self else { return }
            if src.data.contains(.delete) || src.data.contains(.rename) {
                src.cancel()
                self.source = nil
            }
            self.onChange()
        }
        src.setCancelHandler { close(fd) }
        src.resume()
        source = src
    }
}
